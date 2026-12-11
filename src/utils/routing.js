/**
 * Free Google-Maps-style Turn-by-Turn Routing Helper using OpenStreetMap OSRM
 * Supports motorbike, car, and walking routes with natural Vietnamese instructions.
 */

export const formatRouteDistance = (meters = 0) => {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
};

export const formatRouteDuration = (seconds = 0) => {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} phút`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours} giờ ${rem} phút` : `${hours} giờ`;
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
    case 'depart':
      return street ? `Xuất phát đi theo ${street}` : 'Xuất phát theo tuyến đường chỉ dẫn';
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

/**
 * Fetch real street route and turn-by-turn instructions between two points
 * @param {{ lat: number, lng: number }} origin
 * @param {{ lat: number, lng: number, name?: string }} destination
 * @param {'motorbike' | 'car' | 'foot'} mode
 */
export const fetchDirectionsRoute = async (origin, destination, mode = 'motorbike') => {
  const from = `${origin.lng},${origin.lat}`;
  const to = `${destination.lng},${destination.lat}`;

  // Select best OSRM profile endpoints (with reliable fallback)
  const endpoints =
    mode === 'foot'
      ? [
          `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${from};${to}?overview=full&geometries=geojson&steps=true`,
          `https://router.project-osrm.org/route/v1/foot/${from};${to}?overview=full&geometries=geojson&steps=true`,
        ]
      : mode === 'motorbike'
      ? [
          `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${from};${to}?overview=full&geometries=geojson&steps=true`,
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from};${to}?overview=full&geometries=geojson&steps=true`,
          `https://router.project-osrm.org/route/v1/driving/${from};${to}?overview=full&geometries=geojson&steps=true`,
        ]
      : [
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from};${to}?overview=full&geometries=geojson&steps=true`,
          `https://router.project-osrm.org/route/v1/driving/${from};${to}?overview=full&geometries=geojson&steps=true`,
        ];

  let route = null;

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!res.ok) continue;
      const data = await res.json();
      if (data?.code === 'Ok' && data.routes && data.routes.length > 0) {
        route = data.routes[0];
        break;
      }
    } catch {
      // Try next fallback endpoint
    }
  }

  if (!route) {
    throw new Error('Không thể tải tuyến đường lúc này. Vui lòng thử lại sau giây lát.');
  }

  // Convert GeoJSON [lng, lat] -> Leaflet [lat, lng]
  const coordinates = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);

  // Calculate bounding box for smooth map.fitBounds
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
  // Adjust realistic Hanoi urban travel duration for motorbike (~26 km/h avg)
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
    return {
      id: `step-${idx}`,
      instruction: buildVietnameseInstruction(st, destination.name || 'điểm đến'),
      streetName: st.name || '',
      distanceMeters: st.distance || 0,
      distanceText: formatRouteDistance(st.distance || 0),
      maneuverType: st.maneuver?.type || 'continue',
      modifier: st.maneuver?.modifier || 'straight',
      location: loc ? [loc[1], loc[0]] : null,
    };
  });

  return {
    mode,
    coordinates,
    bounds: [
      [minLat, minLng],
      [maxLat, maxLng],
    ],
    distanceMeters,
    distanceText: formatRouteDistance(distanceMeters),
    durationSeconds,
    durationText: formatRouteDuration(durationSeconds),
    steps,
  };
};

/**
 * Build external Google Maps deep-link URL for native mobile turn-by-turn voice navigation
 */
export const getGoogleMapsDirectionsUrl = (origin, destination, mode = 'motorbike') => {
  const travelmode = mode === 'foot' ? 'walking' : 'driving';
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&travelmode=${travelmode}`;
};
