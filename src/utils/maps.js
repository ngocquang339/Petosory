import L from 'leaflet';

// Fix for default Leaflet marker icon missing in bundled apps
delete L.Icon.Default.prototype._getIconUrl;

// Phạm vi hoạt động chính thức của Petosory: Thành phố Hà Nội
export const HANOI_DEFAULT_COORDS = { lat: 21.0182, lng: 105.8245 };

export const HANOI_BOUNDS = {
  minLat: 20.56,
  maxLat: 21.39,
  minLng: 105.28,
  maxLng: 106.03,
};

// Leaflet maxBounds [SouthWest, NorthEast] khóa khung nhìn bản đồ trong khu vực Hà Nội
export const HANOI_MAX_BOUNDS = [
  [20.52, 105.24],
  [21.44, 106.08],
];

/**
 * Kiểm tra tọa độ (lat, lng) có nằm trong phạm vi thành phố Hà Nội hay không
 */
export const isInsideHanoi = (lat, lng) => {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return false;
  return (
    numLat >= HANOI_BOUNDS.minLat &&
    numLat <= HANOI_BOUNDS.maxLat &&
    numLng >= HANOI_BOUNDS.minLng &&
    numLng <= HANOI_BOUNDS.maxLng
  );
};

export const defaultMarkerIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

/**
 * Determine if a location is a Veterinary Clinic (Phòng khám / Bệnh viện Thú y)
 */
export const isVetLocation = (spa) => {
  if (!spa) return false;
  if (spa.category === 'vet') return true;
  const nameLower = (spa.name || '').toLowerCase();
  if (
    nameLower.includes('thú y') ||
    nameLower.includes('clinic') ||
    nameLower.includes('vet') ||
    nameLower.includes('bệnh viện')
  ) {
    return true;
  }
  return false;
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * High-contrast Pet Spa (Orange Paw) & Veterinary Clinic (Emerald Medical Cross) pin
 * Designed to visually stand out above muted background map tiles so users aren't distracted by irrelevant POIs.
 */
export const createPetPinIcon = (options = false) => {
  const opts =
    typeof options === 'boolean'
      ? { isSelected: options, isVet: false, label: '', rating: '', showLabel: false }
      : options || {};

  const {
    isSelected = false,
    isVet = false,
    label = '',
    rating = '',
    showLabel = true,
    spaId = '',
  } = opts;

  const primaryColor = isVet
    ? isSelected
      ? '#047857'
      : '#10b981'
    : isSelected
    ? '#c2410c'
    : '#f97316';

  const glowColor = isVet
    ? isSelected
      ? 'rgba(16, 185, 129, 0.72)'
      : 'rgba(16, 185, 129, 0.45)'
    : isSelected
    ? 'rgba(249, 115, 22, 0.75)'
    : 'rgba(249, 115, 22, 0.48)';

  const badgeBg = isVet ? '#065f46' : '#9a3412';
  const badgeTag = isVet ? 'Thú y' : 'Spa';
  const scale = isSelected ? 1.18 : 1.0;

  // White crisp Paw SVG for Pet Spa, White crisp Medical Cross SVG for Veterinary Clinic
  const innerSvg = isVet
    ? `<svg style="transform:rotate(45deg);width:18px;height:18px;fill:#ffffff;" viewBox="0 0 24 24">
         <path d="M9 3a1 1 0 0 0-1 1v4H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h4v4a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-4h4a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-4V4a1 1 0 0 0-1-1H9z"/>
       </svg>`
    : `<svg style="transform:rotate(45deg);width:18px;height:18px;fill:#ffffff;" viewBox="0 0 512 512">
         <path d="M226.5 92.9c14.3 42.9-.3 86.2-32.6 96.8s-70.1-15.6-84.4-58.5s.3-86.2 32.6-96.8s70.1 15.6 84.4 58.5zM100.4 198.6c18.9 32.4 14.3 70.1-10.2 84.1s-59.7-.9-78.5-33.3S-2.7 179.3 21.8 165.3s59.7.9 78.6 33.3zM69.2 401.2C121.6 259.9 214.7 224 256 224s134.4 35.9 186.8 177.2c3.6 9.7 5.2 20.1 5.2 30.8c0 44.2-35.8 80-80 80c-28.8 0-54.6-15.3-69-38.4l-21.7-34.7c-7.9-12.6-26.2-12.6-34.1 0l-21.7 34.7c-14.4 23.1-40.2 38.4-69 38.4c-44.2 0-80-35.8-80-80c0-10.7 1.6-21.1 5.2-30.8zM411.6 198.6c-18.9 32.4-54.1 47.3-78.5 33.3s-29.1-51.7-10.2-84.1s54.1-47.3 78.5-33.3s29.1 51.7 10.2 84.1zM285.5 92.9c14.3-42.9 52.1-69.1 84.4-58.5s46.9 53.9 32.6 96.8s-52.1 69.1-84.4 58.5s-46.9-53.9-32.6-96.8z"/>
       </svg>`;

  const shortName = label ? label.split(' - ')[0] : '';
  const trimmedName = shortName.length > 22 ? shortName.slice(0, 21) + '…' : shortName;

  const labelHtml =
    showLabel && trimmedName
      ? `<div style="
          margin-top: 6px;
          background: ${isSelected ? primaryColor : 'rgba(15, 23, 42, 0.94)'};
          color: #ffffff;
          border: 1.5px solid ${isSelected ? '#ffffff' : primaryColor};
          border-radius: 999px;
          padding: 2px 8px;
          font-size: 10.5px;
          font-weight: 700;
          line-height: 1.3;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.35);
          display: inline-flex;
          align-items: center;
          gap: 4px;
          pointer-events: auto;
        ">
          <span style="
            background: ${isSelected ? 'rgba(255,255,255,0.22)' : badgeBg};
            color: #ffffff;
            padding: 0 5px;
            border-radius: 999px;
            font-size: 9px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.03em;
          ">${badgeTag}</span>
          <span>${escapeHtml(trimmedName)}</span>
          ${rating ? `<span style="color:#fbbf24;font-weight:800;">★${escapeHtml(rating)}</span>` : ''}
        </div>`
      : '';

  const pulseRingHtml = isSelected
    ? `<div class="petosory-pin-halo" style="
        position: absolute;
        top: 2px;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: ${glowColor};
        pointer-events: none;
      "></div>`
    : '';

  return L.divIcon({
    className: `custom-spa-pin ${isVet ? 'petosory-vet-pin' : 'petosory-spa-pin'}`,
    html: `
      <div data-testid="pet-marker-${escapeHtml(spaId || 'item')}" data-pin-type="${isVet ? 'vet' : 'spa'}" style="
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        transform: translate(-50%, -40px);
        width: max-content;
      ">
        ${pulseRingHtml}
        <div style="
          position: relative;
          width: 38px;
          height: 38px;
          background: ${primaryColor};
          border: 2.5px solid #ffffff;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg) scale(${scale});
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 6px 16px ${glowColor}, 0 2px 6px rgba(0,0,0,0.35);
          transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          z-index: 2;
        ">
          ${innerSvg}
        </div>
        ${labelHtml}
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -44],
  });
};

export const createUserLocationIcon = (isLiveTracking = false) =>
  L.divIcon({
    className: 'user-location-marker',
    html: `
      <div style="
        position: relative;
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div class="${isLiveTracking ? 'petosory-radar-live' : 'petosory-radar-idle'}" style="
          position: absolute;
          width: 36px;
          height: 36px;
          background: ${isLiveTracking ? 'rgba(16, 185, 129, 0.35)' : 'rgba(14, 165, 233, 0.35)'};
          border: 1.5px solid ${isLiveTracking ? 'rgba(16, 185, 129, 0.7)' : 'rgba(14, 165, 233, 0.6)'};
          border-radius: 50%;
        "></div>
        <div style="
          position: relative;
          width: 16px;
          height: 16px;
          background: ${isLiveTracking ? '#10b981' : '#0ea5e9'};
          border: 3px solid #ffffff;
          border-radius: 50%;
          box-shadow: 0 0 12px ${isLiveTracking ? 'rgba(16, 185, 129, 0.95)' : 'rgba(14, 165, 233, 0.95)'};
          z-index: 2;
        "></div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

export const userLocationIcon = createUserLocationIcon(false);

/**
 * Google-Maps-style rotating blue directional navigation arrow inside a glowing white disc
 */
export const createNavigationArrowIcon = (bearing = 0) =>
  L.divIcon({
    className: 'petosory-nav-arrow-marker',
    html: `
      <div data-testid="nav-arrow-icon" data-heading="${Math.round(((bearing % 360) + 360) % 360)}" style="
        position: relative;
        width: 48px;
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div class="petosory-radar-live" style="
          position: absolute;
          width: 46px;
          height: 46px;
          background: rgba(37, 99, 235, 0.25);
          border: 1.5px solid rgba(59, 130, 246, 0.55);
          border-radius: 50%;
        "></div>
        <div style="
          position: relative;
          width: 36px;
          height: 36px;
          background: rgba(255, 255, 255, 0.96);
          border-radius: 50%;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.32), 0 0 0 2px rgba(37, 99, 235, 0.25);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 2;
        ">
          <svg
            style="width: 22px; height: 22px; transform: rotate(${Math.round(bearing)}deg); transition: transform 0.25s linear;"
            viewBox="0 0 24 24"
          >
            <path
              d="M12 2L4.5 20.5L12 16.5L19.5 20.5L12 2Z"
              fill="#2563eb"
              stroke="#1d4ed8"
              stroke-width="1.2"
              stroke-linejoin="round"
            />
          </svg>
        </div>
      </div>
    `,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  });

/**
 * Google-Maps-style floating route ETA pill ("8 phút" / "9 phút") directly on the route polyline
 */
export const createRouteEtaLabelIcon = (text = '', isSelected = true) =>
  L.divIcon({
    className: 'petosory-route-eta-pill',
    html: `
      <div style="
        transform: translate(-50%, -50%);
        background: ${isSelected ? '#1d4ed8' : 'rgba(255,255,255,0.96)'};
        color: ${isSelected ? '#ffffff' : '#1e293b'};
        border: 1.5px solid ${isSelected ? '#60a5fa' : '#94a3b8'};
        border-radius: 10px;
        padding: 3px 9px;
        font-size: 11px;
        font-weight: 800;
        white-space: nowrap;
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.28);
        cursor: pointer;
        width: max-content;
      ">${escapeHtml(text)}</div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });

export const UNRELATED_HANOI_POIS = [
  {
    id: 'poi-cafe-hoangcau',
    name: 'Highlands Coffee Hoàng Cầu',
    categoryLabel: 'Quán cà phê',
    iconEmoji: '☕',
    address: '36 Hoàng Cầu, Ô Chợ Dừa, Đống Đa, Hà Nội',
    lat: 21.0169,
    lng: 105.8229,
  },
  {
    id: 'poi-park-thongnhat',
    name: 'Công viên Thống Nhất',
    categoryLabel: 'Công viên',
    iconEmoji: '🌳',
    address: '354A Lê Duẩn, Đống Đa, Hà Nội',
    lat: 21.0132,
    lng: 105.8428,
  },
  {
    id: 'poi-restaurant-langha',
    name: 'Nhà hàng Phở Lý Quốc Sư',
    categoryLabel: 'Nhà hàng',
    iconEmoji: '🍜',
    address: '87 Láng Hạ, Thành Công, Ba Đình, Hà Nội',
    lat: 21.0195,
    lng: 105.8145,
  },
  {
    id: 'poi-cafe-thaiha',
    name: 'Cộng Cà Phê Thái Hà',
    categoryLabel: 'Quán cà phê',
    iconEmoji: '☕',
    address: '101 Thái Hà, Trung Liệt, Đống Đa, Hà Nội',
    lat: 21.0112,
    lng: 105.8221,
  },
];

/**
 * Muted, smaller non-pet POI marker placed strictly on a lower layer (zIndexOffset < 0)
 * so Pet Spa & Vet pins remain visually dominant at all times (MP01, MP03).
 */
export const createUnrelatedPoiIcon = (poi) =>
  L.divIcon({
    className: 'unrelated-poi-pin',
    html: `
      <div data-testid="unrelated-poi-${escapeHtml(poi.id)}" data-pin-type="unrelated" style="
        transform: translate(-50%, -50%);
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: rgba(100, 116, 139, 0.78);
        border: 1.5px solid rgba(255, 255, 255, 0.85);
        color: #ffffff;
        font-size: 11px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.2);
        opacity: 0.82;
        cursor: pointer;
      " title="${escapeHtml(poi.name)} (${escapeHtml(poi.categoryLabel)})">${poi.iconEmoji || '📍'}</div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

/**
 * Smart cluster badge for high-density areas at far zoom levels (MP06)
 */
export const createClusterIcon = (count = 2, spaCount = 0, vetCount = 0) =>
  L.divIcon({
    className: 'petosory-cluster-pin',
    html: `
      <div data-testid="map-cluster-marker" data-cluster-count="${count}" style="
        transform: translate(-50%, -50%);
        min-width: 44px;
        height: 44px;
        padding: 0 10px;
        border-radius: 999px;
        background: linear-gradient(135deg, #f97316 0%, #10b981 100%);
        border: 3px solid #ffffff;
        color: #ffffff;
        font-size: 13px;
        font-weight: 900;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        line-height: 1;
        box-shadow: 0 6px 18px rgba(15, 23, 42, 0.35);
        cursor: pointer;
      ">
        <span>${count}</span>
        <span style="font-size:8px;font-weight:700;opacity:0.92;margin-top:2px;">${spaCount}S·${vetCount}Y</span>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });

export const getCurrentPosition = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Trình duyệt không hỗ trợ định vị GPS'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        }),
      (err) => reject(err),
      { timeout: 10000, enableHighAccuracy: true, maximumAge: 0 }
    );
  });
};

/**
 * Subscribe to real-time user geolocation updates using navigator.geolocation.watchPosition.
 * Checks Secure Context (HTTPS/localhost) upfront and forwards GPS heading & speed.
 * Returns a stop() cleanup function.
 */
export const watchUserPosition = (onUpdate, onError) => {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    if (onError) {
      const err = new Error(
        'Trình duyệt yêu cầu kết nối HTTPS (hoặc localhost) để đọc GPS thực tế trên điện thoại.'
      );
      err.code = 'INSECURE_CONTEXT';
      onError(err);
    }
    return () => {};
  }

  if (!navigator.geolocation) {
    if (onError) {
      const err = new Error('Trình duyệt không hỗ trợ định vị GPS thời gian thực');
      err.code = 'UNSUPPORTED';
      onError(err);
    }
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onUpdate({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speed: pos.coords.speed,
        heading: Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
        timestamp: pos.timestamp || Date.now(),
      });
    },
    (err) => {
      if (onError) onError(err);
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 2000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
};

/**
 * Request hardware compass permission (required inside user click gesture on iOS 13+ Safari).
 * Resolves true if permitted or no explicit prompt is needed, false if explicitly denied.
 */
export const requestCompassPermission = async () => {
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
    return false;
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const state = await DeviceOrientationEvent.requestPermission();
      return state === 'granted';
    } catch {
      return false;
    }
  }
  return true;
};

/**
 * Subscribe to live device compass heading (0..360 deg clockwise from North)
 * using deviceorientationabsolute (Android/Chrome) or webkitCompassHeading (iOS Safari),
 * with circular low-pass smoothing so the navigation arrow doesn't jitter around 0°/360°.
 */
export const watchDeviceCompass = (onHeading) => {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return () => {};
  }

  let smoothed = null;
  let receivedAbsolute = false;

  const getScreenAngle = () => {
    if (typeof window.screen?.orientation?.angle === 'number') {
      return window.screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return 0;
  };

  const emitHeading = (rawDeg) => {
    if (!Number.isFinite(rawDeg)) return;
    const normalized = ((rawDeg % 360) + 360) % 360;
    if (smoothed === null) {
      smoothed = normalized;
    } else {
      const delta = ((normalized - smoothed + 540) % 360) - 180;
      if (Math.abs(delta) < 1.5) return;
      smoothed = ((smoothed + delta * 0.35) % 360 + 360) % 360;
    }
    onHeading(Math.round(smoothed));
  };

  const handleAbsolute = (e) => {
    if (typeof e.alpha !== 'number') return;
    receivedAbsolute = true;
    emitHeading(360 - e.alpha + getScreenAngle());
  };

  const handleOrientation = (e) => {
    if (receivedAbsolute) return;
    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
      emitHeading(e.webkitCompassHeading);
      return;
    }
    if (typeof e.alpha === 'number') {
      emitHeading(360 - e.alpha + getScreenAngle());
    }
  };

  window.addEventListener('deviceorientationabsolute', handleAbsolute, true);
  window.addEventListener('deviceorientation', handleOrientation, true);

  return () => {
    window.removeEventListener('deviceorientationabsolute', handleAbsolute, true);
    window.removeEventListener('deviceorientation', handleOrientation, true);
  };
};

/**
 * Keep the screen awake during active turn-by-turn navigation via Screen Wake Lock API,
 * preventing mobile auto-lock from pausing web GPS. Auto-reacquires on tab resume.
 */
export const acquireNavigationWakeLock = (onChange) => {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator) || !navigator.wakeLock?.request) {
    if (onChange) onChange(false);
    return { supported: false, release: () => {} };
  }

  let sentinel = null;
  let releasedByCaller = false;

  const requestLock = async () => {
    if (releasedByCaller || document.visibilityState !== 'visible') return;
    try {
      sentinel = await navigator.wakeLock.request('screen');
      if (onChange) onChange(true);
      sentinel.addEventListener('release', () => {
        sentinel = null;
        if (onChange && !releasedByCaller) onChange(false);
      });
    } catch {
      if (onChange) onChange(false);
    }
  };

  const handleVisibility = () => {
    if (document.visibilityState === 'visible' && !releasedByCaller && !sentinel) {
      requestLock();
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  requestLock();

  return {
    supported: true,
    release: () => {
      releasedByCaller = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        sentinel.release().catch(() => {});
        sentinel = null;
      }
      if (onChange) onChange(false);
    },
  };
};

const IP_LOC_CACHE_KEY = 'petosory_ip_location_cache_v1';
const IP_LOC_TTL_MS = 10 * 60 * 1000;

/**
 * Detect approximate real location via free CORS-friendly IP geolocation providers
 * (ipinfo.io -> freeipapi.com -> ipwho.is) with sessionStorage caching to avoid rate limits.
 */
export const detectLocationByIP = async () => {
  try {
    const cachedRaw = sessionStorage.getItem(IP_LOC_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached && Date.now() - cached.savedAt < IP_LOC_TTL_MS && cached.data) {
        return cached.data;
      }
    }
  } catch {
    // ignore storage errors
  }

  const saveCache = (data) => {
    try {
      sessionStorage.setItem(
        IP_LOC_CACHE_KEY,
        JSON.stringify({ savedAt: Date.now(), data })
      );
    } catch {
      // ignore
    }
  };

  // Provider 1: ipinfo.io (clean Vietnamese city/region names, CORS *)
  try {
    const res = await fetch('https://ipinfo.io/json');
    if (res.ok) {
      const d = await res.json();
      if (d?.loc && d.loc.includes(',')) {
        const [latStr, lngStr] = d.loc.split(',');
        const lat = parseFloat(latStr);
        const lng = parseFloat(lngStr);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          const regionClean = (d.region || '').replace(/\s*Province$/i, '').trim();
          const label = [d.city, regionClean]
            .filter((v, i, arr) => v && arr.indexOf(v) === i)
            .join(', ');
          const result = {
            lat,
            lng,
            city: d.city || regionClean || '',
            region: regionClean || d.city || '',
            label: label || 'Việt Nam',
            source: 'ipinfo',
          };
          saveCache(result);
          return result;
        }
      }
    }
  } catch {
    // try next provider
  }

  // Provider 2: freeipapi.com (CORS *)
  try {
    const res = await fetch('https://freeipapi.com/api/json');
    if (res.ok) {
      const d = await res.json();
      const lat = Number(d?.latitude);
      const lng = Number(d?.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
        const label = [d.cityName, d.regionName]
          .filter((v, i, arr) => v && v !== '-' && arr.indexOf(v) === i)
          .join(', ');
        const result = {
          lat,
          lng,
          city: d.cityName || '',
          region: d.regionName || '',
          label: label || 'Việt Nam',
          source: 'freeipapi',
        };
        saveCache(result);
        return result;
      }
    }
  } catch {
    // try next provider
  }

  // Provider 3: ipwho.is (CORS *)
  try {
    const res = await fetch('https://ipwho.is/');
    if (res.ok) {
      const d = await res.json();
      const lat = Number(d?.latitude);
      const lng = Number(d?.longitude);
      if (d?.success !== false && Number.isFinite(lat) && Number.isFinite(lng)) {
        const label = [d.city, d.region]
          .filter((v, i, arr) => v && arr.indexOf(v) === i)
          .join(', ');
        const result = {
          lat,
          lng,
          city: d.city || '',
          region: d.region || '',
          label: label || 'Việt Nam',
          source: 'ipwho',
        };
        saveCache(result);
        return result;
      }
    }
  } catch {
    // ignore
  }

  return null;
};

/**
 * Reverse geocode coordinates to a human-readable Vietnamese city/province name
 */
export const reverseGeocodeProvince = async (lat, lng) => {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=10`,
      { headers: { 'Accept-Language': 'vi' } }
    );
    if (!res.ok) return null;
    const d = await res.json();
    const addr = d?.address || {};
    const parts = [
      addr.city_district || addr.county || addr.town || addr.suburb,
      addr.city || addr.state || addr.province,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : d?.display_name?.split(',').slice(0, 2).join(', ') || null;
  } catch {
    return null;
  }
};
