/**
 * Free Google-Maps-style Turn-by-Turn Routing & Live Navigation Helper using OpenStreetMap OSRM
 * Supports alternative routes, motorbike/car/walking modes, bearing math, live route progress,
 * and Vietnamese voice guidance via Web Speech API.
 */

import { calculateDistanceNum } from './helpers';

export const formatRouteDistance = (meters = 0) => {
  if (meters < 1000) return `${Math.max(0, Math.round(meters))} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
};

export const formatRouteDuration = (seconds = 0) => {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} phút`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours} giờ ${rem} phút` : `${hours} giờ`;
};

export const formatEtaClock = (durationSeconds = 0) => {
  const arrival = new Date(Date.now() + Math.max(60, durationSeconds) * 1000);
  return arrival.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

/**
 * Compute compass bearing (0° = North, 90° = East, 180° = South, 270° = West)
 */
export const calculateBearing = (from, to) => {
  if (!from || !to) return 0;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const lat1 = toRad(from[0]);
  const lat2 = toRad(to[0]);
  const dLng = toRad(to[1] - from[1]);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
};

const COMPASS_VI = [
  'hướng Bắc',
  'hướng Đông Bắc',
  'hướng Đông',
  'hướng Đông Nam',
  'hướng Nam',
  'hướng Tây Nam',
  'hướng Tây',
  'hướng Tây Bắc',
];

export const getCompassDirectionVi = (bearing = 0) => {
  const idx = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return COMPASS_VI[idx];
};

const MODIFIER_VI = {
  left: 'Rẽ trái',
  right: 'Rẽ phải',
  'sharp left': 'Rẽ ngoặt sang trái',
  'sharp right': 'Rẽ ngoặt sang phải',
  'slight left': 'Chếch sang trái',
  'slight right': 'Chếch sang phải',
  straight: 'Đi thẳng',
  uturn: 'Quay đầu xe',
};

const buildVietnameseInstruction = (step, destinationName = 'điểm đến') => {
  const type = step?.maneuver?.type || 'continue';
  const modifier = step?.maneuver?.modifier || 'straight';
  const exit = step?.maneuver?.exit;
  const street = step?.name ? step.name.trim() : '';
  const intoStreet = street ? ` vào ${street}` : '';

  switch (type) {
    case 'depart': {
      const dir = getCompassDirectionVi(step?.maneuver?.bearing_after || 0);
      return street ? `Đi về ${dir} theo ${street}` : `Đi về ${dir}`;
    }
    case 'arrive':
      if (modifier === 'left') return `Đến nơi: ${destinationName} (ở bên trái)`;
      if (modifier === 'right') return `Đến nơi: ${destinationName} (ở bên phải)`;
      return `Bạn đã đến ${destinationName}`;
    case 'roundabout':
    case 'rotary':
      return `Đi vào vòng xuyến${exit ? `, chọn lối ra thứ ${exit}` : ''}${intoStreet}`;
    case 'end of road':
      return `${MODIFIER_VI[modifier] || 'Rẽ'} ở cuối đường${intoStreet}`;
    case 'fork':
      return `Tại ngã rẽ, đi theo nhánh ${modifier.includes('left') ? 'bên trái' : 'bên phải'}${intoStreet}`;
    case 'merge':
      return `Nhập làn${intoStreet}`;
    case 'new name':
    case 'continue':
      return street ? `Tiếp tục đi thẳng vào ${street}` : 'Tiếp tục đi thẳng';
    case 'turn':
    case 'on ramp':
    case 'off ramp':
    default:
      return `${MODIFIER_VI[modifier] || 'Tiếp tục'}${intoStreet}`;
  }
};

const parseOsrmRoute = (route, origin, destination, mode, routeIndex = 0) => {
  const coordinates = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);

  let minLat = origin.lat;
  let maxLat = origin.lat;
  let minLng = origin.lng;
  let maxLng = origin.lng;

  for (const [lat, lng] of coordinates) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  const distanceMeters = route.distance || 0;
  const rawDuration = route.duration || 0;
  const durationSeconds =
    mode === 'motorbike'
      ? Math.max(60, Math.round((distanceMeters / 1000 / 26) * 3600))
      : mode === 'foot'
      ? Math.max(60, Math.round((distanceMeters / 1000 / 4.8) * 3600))
      : Math.max(60, Math.round(rawDuration * 1.15));

  const rawSteps = route.legs?.[0]?.steps || [];
  const steps = rawSteps.map((st, idx) => {
    const loc = st.maneuver?.location;
    const stepPoint = loc ? [loc[1], loc[0]] : null;
    // Find nearest coordinate index along polyline for live step tracking
    let coordIndex = 0;
    if (stepPoint && coordinates.length > 0) {
      let bestDist = Infinity;
      for (let i = 0; i < coordinates.length; i++) {
        const d =
          Math.abs(coordinates[i][0] - stepPoint[0]) +
          Math.abs(coordinates[i][1] - stepPoint[1]);
        if (d < bestDist) {
          bestDist = d;
          coordIndex = i;
        }
      }
    }

    return {
      id: `r${routeIndex}-step-${idx}`,
      instruction: buildVietnameseInstruction(st, destination.name || 'điểm đến'),
      streetName: st.name || '',
      distanceMeters: st.distance || 0,
      distanceText: formatRouteDistance(st.distance || 0),
      maneuverType: st.maneuver?.type || 'continue',
      modifier: st.maneuver?.modifier || 'straight',
      location: stepPoint,
      coordIndex,
    };
  });

  // Midpoint of route for floating ETA label pill on the map
  const midPoint =
    coordinates.length > 0
      ? coordinates[Math.floor(coordinates.length / 2)]
      : [origin.lat, origin.lng];

  return {
    id: `route-${routeIndex}`,
    index: routeIndex,
    mode,
    coordinates,
    midPoint,
    bounds: [
      [minLat, minLng],
      [maxLat, maxLng],
    ],
    distanceMeters,
    distanceText: formatRouteDistance(distanceMeters),
    durationSeconds,
    durationText: formatRouteDuration(durationSeconds),
    etaClock: formatEtaClock(durationSeconds),
    steps,
  };
};

/**
 * Fetch primary + alternative street routes between two points
 */
export const fetchDirectionsRoute = async (origin, destination, mode = 'motorbike') => {
  const from = `${origin.lng},${origin.lat}`;
  const to = `${destination.lng},${destination.lat}`;
  const query = `overview=full&geometries=geojson&steps=true&alternatives=true`;

  const endpoints =
    mode === 'foot'
      ? [
          `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${from};${to}?${query}`,
          `https://router.project-osrm.org/route/v1/foot/${from};${to}?${query}`,
        ]
      : mode === 'motorbike'
      ? [
          `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${from};${to}?${query}`,
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from};${to}?${query}`,
          `https://router.project-osrm.org/route/v1/driving/${from};${to}?${query}`,
        ]
      : [
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from};${to}?${query}`,
          `https://router.project-osrm.org/route/v1/driving/${from};${to}?${query}`,
        ];

  let rawRoutes = null;

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!res.ok) continue;
      const data = await res.json();
      if (data?.code === 'Ok' && data.routes && data.routes.length > 0) {
        rawRoutes = data.routes.slice(0, 2); // Primary + up to 1 alternative like Google Maps
        break;
      }
    } catch {
      // Try next fallback endpoint
    }
  }

  if (!rawRoutes) {
    throw new Error('Không thể tải tuyến đường lúc này. Vui lòng thử lại sau giây lát.');
  }

  const parsedRoutes = rawRoutes.map((rt, idx) =>
    parseOsrmRoute(rt, origin, destination, mode, idx)
  );

  return {
    primary: parsedRoutes[0],
    routes: parsedRoutes,
  };
};

/**
 * Sample dense points along a polyline so live simulated movement glides smoothly meter-by-meter
 */
export const densifyRouteCoordinates = (coordinates = [], stepMeters = 18) => {
  if (!coordinates || coordinates.length < 2) return coordinates || [];
  const dense = [coordinates[0]];

  for (let i = 0; i < coordinates.length - 1; i++) {
    const a = coordinates[i];
    const b = coordinates[i + 1];
    const segMeters = calculateDistanceNum(a[0], a[1], b[0], b[1]) * 1000;
    const subdivisions = Math.max(1, Math.ceil(segMeters / stepMeters));
    for (let s = 1; s <= subdivisions; s++) {
      const ratio = s / subdivisions;
      dense.push([
        a[0] + (b[0] - a[0]) * ratio,
        a[1] + (b[1] - a[1]) * ratio,
      ]);
    }
  }
  return dense;
};

/**
 * Project point P onto line segment A->B using local equirectangular approximation (accurate at city scale).
 * Returns distance in meters and the closest projected point [lat, lng].
 */
const projectPointToSegmentMeters = (pLat, pLng, a, b) => {
  const cosLat = Math.cos((pLat * Math.PI) / 180);
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * cosLat;

  const ax = (a[1] - pLng) * metersPerDegLng;
  const ay = (a[0] - pLat) * metersPerDegLat;
  const bx = (b[1] - pLng) * metersPerDegLng;
  const by = (b[0] - pLat) * metersPerDegLat;

  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = 0;
  if (lenSq > 0) {
    t = Math.max(0, Math.min(1, -(ax * abx + ay * aby) / lenSq));
  }
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  const distMeters = Math.hypot(cx, cy);
  const projected = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { distMeters, projected, t };
};

/**
 * Project current user position onto the active route to compute remaining path,
 * exact off-route distance (meters), active turn step, distance to next turn, remaining ETA, and heading.
 */
export const computeNavigationProgress = (currentPos, route, headingOverride = null) => {
  if (!currentPos || !route || !route.coordinates || route.coordinates.length < 2) {
    return null;
  }

  const coords = route.coordinates;
  let closestSegIdx = 0;
  let bestDistMeters = Infinity;
  let bestProjected = coords[0];

  for (let i = 0; i < coords.length - 1; i++) {
    const res = projectPointToSegmentMeters(
      currentPos.lat,
      currentPos.lng,
      coords[i],
      coords[i + 1]
    );
    if (res.distMeters < bestDistMeters) {
      bestDistMeters = res.distMeters;
      closestSegIdx = i;
      bestProjected = res.projected;
    }
  }

  const closestIdx = closestSegIdx;

  // Remaining distance from projected point along the rest of the polyline
  let remainingMeters =
    calculateDistanceNum(
      bestProjected[0],
      bestProjected[1],
      coords[closestIdx + 1][0],
      coords[closestIdx + 1][1]
    ) * 1000;
  for (let i = closestIdx + 1; i < coords.length - 1; i++) {
    remainingMeters +=
      calculateDistanceNum(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]) * 1000;
  }

  const ratioRemaining =
    route.distanceMeters > 0 ? Math.min(1, remainingMeters / route.distanceMeters) : 0;
  const remainingDuration = Math.max(0, Math.round(route.durationSeconds * ratioRemaining));

  // Bearing along the upcoming road segment (or override from live GPS / hardware compass)
  const routeBearing = calculateBearing(coords[closestIdx], coords[closestIdx + 1]);
  const heading = Number.isFinite(headingOverride)
    ? ((headingOverride % 360) + 360) % 360
    : routeBearing;

  // Determine upcoming maneuver step
  const steps = route.steps || [];
  let upcomingStepIdx = steps.findIndex((st, idx) => idx > 0 && st.coordIndex > closestIdx);
  if (upcomingStepIdx === -1) {
    upcomingStepIdx = Math.max(0, steps.length - 1);
  }

  const currentStep = steps[upcomingStepIdx] || steps[0];
  const nextStep = steps[upcomingStepIdx + 1] || null;

  let distanceToTurnMeters = 0;
  if (currentStep && currentStep.coordIndex > closestIdx) {
    const endIdx = Math.min(coords.length - 1, currentStep.coordIndex);
    distanceToTurnMeters +=
      calculateDistanceNum(
        bestProjected[0],
        bestProjected[1],
        coords[closestIdx + 1][0],
        coords[closestIdx + 1][1]
      ) * 1000;
    for (let i = closestIdx + 1; i < endIdx; i++) {
      distanceToTurnMeters +=
        calculateDistanceNum(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]) * 1000;
    }
  } else {
    distanceToTurnMeters = remainingMeters;
  }

  const dest = coords[coords.length - 1];
  const directDistToDestMeters =
    calculateDistanceNum(currentPos.lat, currentPos.lng, dest[0], dest[1]) * 1000;
  const arrived =
    (remainingMeters <= 25 && directDistToDestMeters <= 45) ||
    directDistToDestMeters <= 25;

  return {
    closestIdx,
    heading,
    routeBearing,
    offRouteMeters: Math.round(bestDistMeters),
    traveledCoords: [...coords.slice(0, closestIdx + 1), bestProjected],
    remainingCoords: [[currentPos.lat, currentPos.lng], ...coords.slice(closestIdx + 1)],
    remainingMeters,
    remainingDistanceText: formatRouteDistance(remainingMeters),
    remainingDuration,
    remainingDurationText: arrived ? 'Đã đến nơi' : formatRouteDuration(remainingDuration),
    etaClock: formatEtaClock(remainingDuration),
    currentStep,
    nextStep,
    distanceToTurnMeters,
    distanceToTurnText: formatRouteDistance(distanceToTurnMeters),
    arrived,
  };
};

/**
 * Vietnamese Voice Navigation announcement via Web Speech API
 */
export const speakVietnameseNav = (text, enabled = true) => {
  if (!enabled || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech errors
  }
};

export const getGoogleMapsDirectionsUrl = (origin, destination, mode = 'motorbike') => {
  const travelmode = mode === 'foot' ? 'walking' : 'driving';
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&travelmode=${travelmode}`;
};
