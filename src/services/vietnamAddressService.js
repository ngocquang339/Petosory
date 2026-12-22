// Vietnam 3-Level Administrative Address API Service (63 Provinces -> Districts -> Wards)
// Primary source: Vietnam Open API (https://provinces.open-api.vn/api/) with in-memory cache & offline fallback.

const OPEN_API_BASE = 'https://provinces.open-api.vn/api';

const FALLBACK_TREE = [
  {
    code: 1,
    name: 'Thành phố Hà Nội',
    districts: [
      {
        code: 6,
        name: 'Quận Đống Đa',
        wards: [
          { code: 199, name: 'Phường Láng Hạ' },
          { code: 202, name: 'Phường Ô Chợ Dừa' },
          { code: 205, name: 'Phường Trung Liệt' },
          { code: 211, name: 'Phường Thịnh Quang' },
        ],
      },
      {
        code: 5,
        name: 'Quận Cầu Giấy',
        wards: [
          { code: 166, name: 'Phường Dịch Vọng' },
          { code: 167, name: 'Phường Dịch Vọng Hậu' },
          { code: 172, name: 'Phường Quan Hoa' },
          { code: 175, name: 'Phường Trung Hòa' },
        ],
      },
      {
        code: 1,
        name: 'Quận Ba Đình',
        wards: [
          { code: 1, name: 'Phường Phúc Xá' },
          { code: 19, name: 'Phường Ngọc Khánh' },
          { code: 25, name: 'Phường Giảng Võ' },
        ],
      },
      {
        code: 268,
        name: 'Quận Hà Đông',
        wards: [
          { code: 9538, name: 'Phường Mộ Lao' },
          { code: 9541, name: 'Phường Văn Quán' },
          { code: 9556, name: 'Phường Phú La' },
        ],
      },
      {
        code: 17,
        name: 'Huyện Đông Anh',
        wards: [
          { code: 454, name: 'Thị trấn Đông Anh' },
          { code: 481, name: 'Xã Vĩnh Ngọc' },
        ],
      },
    ],
  },
  {
    code: 79,
    name: 'Thành phố Hồ Chí Minh',
    districts: [
      {
        code: 760,
        name: 'Quận 1',
        wards: [
          { code: 26734, name: 'Phường Tân Định' },
          { code: 26740, name: 'Phường Bến Nghé' },
          { code: 26743, name: 'Phường Bến Thành' },
        ],
      },
      {
        code: 769,
        name: 'Thành phố Thủ Đức',
        wards: [
          { code: 27088, name: 'Phường Thảo Điền' },
          { code: 27091, name: 'Phường An Phú' },
        ],
      },
    ],
  },
  {
    code: 48,
    name: 'Thành phố Đà Nẵng',
    districts: [
      {
        code: 492,
        name: 'Quận Hải Châu',
        wards: [
          { code: 20230, name: 'Phường Hải Châu I' },
          { code: 20245, name: 'Phường Hòa Thuận Đông' },
        ],
      },
    ],
  },
];

let provincesCache = null;
const districtsCache = new Map();
const wardsCache = new Map();

async function fetchJsonWithTimeout(url, timeoutMs = 5500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export const vietnamAddressService = {
  async getProvinces() {
    if (provincesCache) return provincesCache;
    try {
      const data = await fetchJsonWithTimeout(`${OPEN_API_BASE}/p/`);
      if (Array.isArray(data) && data.length > 0) {
        provincesCache = data.map((p) => ({ code: Number(p.code), name: p.name }));
        return provincesCache;
      }
    } catch {
      // Fall back gracefully if offline / API unreachable
    }
    provincesCache = FALLBACK_TREE.map((p) => ({ code: p.code, name: p.name }));
    return provincesCache;
  },

  async getDistricts(provinceCode) {
    const pCode = Number(provinceCode);
    if (!pCode) return [];
    if (districtsCache.has(pCode)) return districtsCache.get(pCode);
    try {
      const data = await fetchJsonWithTimeout(`${OPEN_API_BASE}/p/${pCode}?depth=2`);
      if (Array.isArray(data?.districts)) {
        const list = data.districts.map((d) => ({ code: Number(d.code), name: d.name }));
        districtsCache.set(pCode, list);
        return list;
      }
    } catch {
      // Fallback
    }
    const fbProv = FALLBACK_TREE.find((p) => p.code === pCode);
    const list = fbProv ? fbProv.districts.map((d) => ({ code: d.code, name: d.name })) : [];
    districtsCache.set(pCode, list);
    return list;
  },

  async getWards(districtCode) {
    const dCode = Number(districtCode);
    if (!dCode) return [];
    if (wardsCache.has(dCode)) return wardsCache.get(dCode);
    try {
      const data = await fetchJsonWithTimeout(`${OPEN_API_BASE}/d/${dCode}?depth=2`);
      if (Array.isArray(data?.wards)) {
        const list = data.wards.map((w) => ({ code: Number(w.code), name: w.name }));
        wardsCache.set(dCode, list);
        return list;
      }
    } catch {
      // Fallback
    }
    for (const p of FALLBACK_TREE) {
      const fbDist = p.districts.find((d) => d.code === dCode);
      if (fbDist) {
        const list = fbDist.wards.map((w) => ({ code: w.code, name: w.name }));
        wardsCache.set(dCode, list);
        return list;
      }
    }
    return [];
  },
};

const HANOI_INNER_DISTRICTS = [
  'ba đình',
  'hoàn kiếm',
  'tây hồ',
  'long biên',
  'cầu giấy',
  'đống đa',
  'hai bà trưng',
  'hoàng mai',
  'thanh xuân',
  'nam từ liêm',
  'bắc từ liêm',
  'hà đông',
];

const REMOTE_PROVINCES = [
  'hà giang',
  'cao bằng',
  'bắc kạn',
  'tuyên quang',
  'lào cai',
  'điện biên',
  'lai châu',
  'sơn la',
  'yên bái',
  'hòa bình',
  'lạng sơn',
  'kon tum',
  'gia lai',
  'đắk lắk',
  'đắk nông',
  'cà mau',
  'kiên giang',
];

/**
 * Automatically maps Vietnam Province + District to Petosory's shipping fee region.
 */
export function inferShippingRegionFromLocation(provinceName = '', districtName = '') {
  const p = String(provinceName || '').toLowerCase();
  const d = String(districtName || '').toLowerCase();
  if (!p) return null;
  if (p.includes('hà nội')) {
    if (!d) return 'hanoi_inner';
    const isInner = HANOI_INNER_DISTRICTS.some((name) => d.includes(name));
    return isInner ? 'hanoi_inner' : 'hanoi_outer';
  }
  if (REMOTE_PROVINCES.some((rp) => p.includes(rp))) {
    return 'remote';
  }
  return 'other_province';
}

export function composeVietnamAddress({ street = '', ward = '', district = '', province = '' }) {
  return [street, ward, district, province]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ');
}
