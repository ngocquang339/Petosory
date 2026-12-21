import { storage } from '../utils/storage';
import { INITIAL_SPAS } from '../utils/constants';
import { assignSpaBookingCodes } from '../utils/helpers';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const delay = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms));

const mapDbToBooking = (row) => ({
  id: row.id,
  spaId: row.spa_id,
  spaName: row.spa_name,
  spaAddress: row.spa_address,
  spaPhone: row.spa_phone,
  serviceName: row.service_name,
  price: row.price ? Number(row.price) : 0,
  petName: row.pet_name,
  petType: row.pet_type,
  bookingDate: row.booking_date,
  bookingTime: row.booking_time,
  contactName: row.contact_name,
  contactPhone: row.contact_phone,
  note: row.note || '',
  status: row.status,
  createdAt: row.created_at,
  confirmedAt: row.confirmed_at,
  cancelledAt: row.cancelled_at,
  cancelReason: row.cancel_reason,
  cancelledBy: row.cancelled_by,
  rejectedBySpa: Boolean(row.rejected_by_spa),
});

const mapBookingToDb = (b) => ({
  id: b.id,
  spa_id: b.spaId,
  spa_name: b.spaName,
  spa_address: b.spaAddress || '',
  spa_phone: b.spaPhone || '',
  service_name: b.serviceName,
  price: b.price || 0,
  pet_name: b.petName,
  pet_type: b.petType,
  booking_date: b.bookingDate,
  booking_time: b.bookingTime,
  contact_name: b.contactName,
  contact_phone: b.contactPhone,
  note: b.note || '',
  status: b.status || 'PENDING',
  created_at: b.createdAt || new Date().toISOString(),
  confirmed_at: b.confirmedAt || null,
  cancelled_at: b.cancelledAt || null,
  cancel_reason: b.cancelReason || null,
  cancelled_by: b.cancelledBy || null,
  rejected_by_spa: Boolean(b.rejectedBySpa),
});

const OLD_MOCK_SPA_IDS = new Set([
  'spa-1',
  'spa-2',
  'spa-3',
  'spa-4',
  'spa-5',
  'spa-6',
  'spa-7',
  'spa-8',
  'spa-9',
  'spa-10',
  'spa-11',
  'spa-12',
  'spa-13',
  'vet-1',
  'vet-2',
  'vet-3',
]);

const SPAS_DATA_VERSION_KEY = 'petosory_spas_data_version';
const SPAS_DATA_VERSION = 'hanoi_real_v1';
const OSM_CACHE_KEY = 'petosory_osm_hanoi_places_v1';
const OSM_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const SAMPLE_PENDING_SPAS = [
  {
    id: 'spa-pending-1',
    name: 'Happy Paws Spa & Grooming Mỹ Đình',
    category: 'spa',
    address: 'Số 24 Lê Đức Thọ, P. Mỹ Đình 2, Q. Nam Từ Liêm, Hà Nội',
    city: 'hanoi',
    district: 'Nam Từ Liêm',
    phone: '0936 772 889',
    ownerName: 'Lê Hoàng Nam',
    ownerEmail: 'hoangnam.spa@gmail.com',
    businessLicense: 'GPKD-0109823412-HN',
    lat: 21.0289,
    lng: 105.7785,
    rating: 0,
    reviewCount: 0,
    openTime: '08:30 - 21:00',
    isOpen: true,
    isRealPlace: true,
    verified: false,
    approvalStatus: 'PENDING',
    submittedAt: '13/12/2026 14:15',
    image: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=600&auto=format&fit=crop&q=80',
    services: [
      { name: 'Tắm sục Ozon & Dưỡng lông Organic', price: 190000, duration: '60 phút' },
      { name: 'Cắt tỉa tạo kiểu Poodle / Pomeranian', price: 290000, duration: '90 phút' },
    ],
  },
  {
    id: 'spa-pending-2',
    name: 'Mèo Béo Pet Clinic & Spa Long Biên',
    category: 'vet',
    address: 'Số 118 Nguyễn Văn Cừ, P. Bồ Đề, Q. Long Biên, Hà Nội',
    city: 'hanoi',
    district: 'Long Biên',
    phone: '0918 554 201',
    ownerName: 'BS. Phạm Minh Anh',
    ownerEmail: 'minhanh.vet@gmail.com',
    businessLicense: 'CCHN-TY-2026-0418',
    lat: 21.0456,
    lng: 105.8742,
    rating: 0,
    reviewCount: 0,
    openTime: '08:00 - 20:00',
    isOpen: true,
    isRealPlace: true,
    verified: false,
    approvalStatus: 'PENDING',
    submittedAt: '13/12/2026 18:40',
    image: 'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=600&auto=format&fit=crop&q=80',
    services: [
      { name: 'Khám nội tổng quát & Siêu âm thú cưng', price: 200000, duration: '40 phút' },
      { name: 'Tắm trị liệu nấm da & Vệ sinh tai', price: 220000, duration: '60 phút' },
    ],
  },
];

const notifySpasUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spas-updated'));
  }
};

const initSpasStorage = () => {
  const currentVersion = storage.get(SPAS_DATA_VERSION_KEY);
  let spas = storage.get('spas');

  if (!spas || !spas.length || currentVersion !== SPAS_DATA_VERSION) {
    // Giữ lại các cơ sở do Chủ Spa tự đăng ký (không phải mock cũ), gộp cùng 20 cơ sở thật tại Hà Nội
    const customOwnerSpas = Array.isArray(spas)
      ? spas.filter((s) => s?.id && !OLD_MOCK_SPA_IDS.has(s.id) && !s.id.startsWith('real-'))
      : [];
    const approvedDefaults = INITIAL_SPAS.map((s) => ({
      ...s,
      approvalStatus: s.approvalStatus || 'APPROVED',
    }));
    const nextSpas = [...SAMPLE_PENDING_SPAS, ...approvedDefaults, ...customOwnerSpas];
    storage.set('spas', nextSpas);
    storage.set(SPAS_DATA_VERSION_KEY, SPAS_DATA_VERSION);
    storage.set('spas_admin_pending_seeded', true);
    return nextSpas;
  }

  let changed = false;
  const existingIds = new Set(spas.map((s) => s.id));
  const missingSeeds = INITIAL_SPAS.filter((seed) => !existingIds.has(seed.id)).map((s) => ({
    ...s,
    approvalStatus: 'APPROVED',
  }));
  if (missingSeeds.length > 0) {
    spas = [...spas, ...missingSeeds];
    changed = true;
  }

  if (!storage.get('spas_admin_pending_seeded')) {
    const newPending = SAMPLE_PENDING_SPAS.filter((s) => !existingIds.has(s.id));
    if (newPending.length > 0) {
      spas = [...newPending, ...spas];
      changed = true;
    }
    storage.set('spas_admin_pending_seeded', true);
  }

  if (changed) {
    storage.set('spas', spas);
  }
  return spas;
};

/**
 * Tải thêm các địa điểm Pet Shop / Phòng khám Thú y có thật tại Hà Nội trực tiếp từ OpenStreetMap Overpass API
 * Có cache 12h để đảm bảo tốc độ nhanh và tránh quá tải máy chủ công cộng.
 */
export const fetchLiveOsmHanoiPlaces = async () => {
  try {
    const cached = storage.get(OSM_CACHE_KEY);
    if (cached && Date.now() - cached.savedAt < OSM_CACHE_TTL_MS && Array.isArray(cached.items)) {
      return cached.items;
    }
  } catch {
    // ignore cache error
  }

  const query = `[out:json][timeout:12];(node["amenity"="veterinary"](20.96,105.75,21.09,105.90);node["shop"="pet"](20.96,105.75,21.09,105.90);node["shop"="pet_grooming"](20.96,105.75,21.09,105.90););out body 40;`;
  const endpoints = [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
  ];

  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(ep, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const data = await res.json();
      const elements = (data?.elements || []).filter((e) => e?.tags?.name && e.lat && e.lon);
      if (elements.length === 0) continue;

      const items = elements.map((e) => {
        const isVet = e.tags.amenity === 'veterinary';
        const addrParts = [
          e.tags['addr:housenumber'],
          e.tags['addr:street'],
          e.tags['addr:suburb'] || e.tags['addr:district'],
          'Hà Nội',
        ].filter(Boolean);
        return {
          id: `osm-${e.id}`,
          name: e.tags.name,
          category: isVet ? 'vet' : 'spa',
          city: 'hanoi',
          district: e.tags['addr:district'] || 'Hà Nội',
          address: addrParts.length > 1 ? addrParts.join(', ') : `${e.tags.name}, Hà Nội`,
          phone: e.tags.phone || e.tags['contact:phone'] || 'Liên hệ trực tiếp',
          lat: Number(e.lat),
          lng: Number(e.lon),
          rating: 0,
          reviewCount: 0,
          openTime: e.tags.opening_hours || '08:00 - 20:30',
          isOpen: true,
          isRealPlace: true,
          isOsmLive: true,
          tag: isVet ? 'Phòng khám Thú y (OpenStreetMap)' : 'Pet Shop & Spa (OpenStreetMap)',
          image: isVet
            ? 'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=600&auto=format&fit=crop&q=80'
            : 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
          services: isVet
            ? [
                { name: 'Khám thú y tổng quát & Tư vấn sức khỏe', price: 150000, duration: '30 phút' },
                { name: 'Tiêm phòng vắc-xin & Tẩy ký sinh trùng', price: 200000, duration: '25 phút' },
              ]
            : [
                { name: 'Tắm spa & Vệ sinh tai móng', price: 170000, duration: '55 phút' },
                { name: 'Cắt tỉa lông & Chăm sóc thú cưng', price: 240000, duration: '80 phút' },
              ],
          verified: true,
        };
      });

      storage.set(OSM_CACHE_KEY, { savedAt: Date.now(), items });
      return items;
    } catch {
      // try next mirror
    }
  }
  return [];
};

export const CANCEL_WINDOW_HOURS = 24;

export const parseServiceDurationMinutes = (durationStr = '60 phút') => {
  const s = String(durationStr || '').toLowerCase();
  const num = parseInt(s, 10);
  if (s.includes('đêm')) return 60;
  if (s.includes('giờ')) return (Number.isFinite(num) ? num : 1) * 60;
  return Number.isFinite(num) && num > 0 ? num : 60;
};

export const calculateBookingEstimate = (service, pets = []) => {
  const basePrice = Number(service?.price) || 180000;
  const baseDuration = parseServiceDurationMinutes(service?.duration || '60 phút');
  const list = Array.isArray(pets) && pets.length > 0 ? pets : [{ type: 'cat', weightKg: 4 }];

  let totalPrice = 0;
  let totalDuration = 0;
  const breakdown = list.map((pet) => {
    const w = Number(pet.weightKg ?? parseFloat(String(pet.weight || '4'))) || 4;
    let multiplier = 1.0;
    let extraMin = 0;
    if (w > 15) {
      multiplier = 1.35;
      extraMin = 30;
    } else if (w > 5) {
      multiplier = 1.15;
      extraMin = 15;
    }
    const petPrice = Math.round((basePrice * multiplier) / 1000) * 1000;
    const petDuration = baseDuration + extraMin;
    totalPrice += petPrice;
    totalDuration += petDuration;
    return {
      petId: pet.id || null,
      petName: pet.name || 'Thú cưng',
      petType: pet.type || 'cat',
      weightKg: w,
      price: petPrice,
      durationMinutes: petDuration,
    };
  });

  return { price: totalPrice, estimatedDurationMinutes: totalDuration, breakdown };
};

const getBookingAuthHeaders = () => {
  const token = storage.get('auth_token');
  const user = storage.get('current_user');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = user.id;
  if (user?.role) headers['x-user-role'] = user.role;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const rawSub = sessionStorage.getItem('petosory_active_spa_sub_account');
      if (rawSub) {
        const sub = JSON.parse(rawSub);
        if (sub?.id) {
          headers['x-spa-sub-account-id'] = String(sub.id);
          headers['x-spa-sub-account-name'] = encodeURIComponent(sub.fullName || '');
          headers['x-spa-sub-account-role'] = String(sub.staffRole || '');
        }
      }
    }
  } catch {
    // ignore
  }
  return headers;
};

const createApiError = (resStatus, data, fallbackMsg) => {
  const err = new Error(data?.message || fallbackMsg || 'Lỗi xử lý yêu cầu đặt lịch');
  err.status = resStatus;
  err.code = data?.code || 'API_ERROR';
  err.errors = data?.errors || null;
  err.details = data || null;
  return err;
};

const initSpaBookingsStorage = () => {
  let bookings = storage.get('spa_bookings');
  if (!bookings || !bookings.length) {
    const now = Date.now();
    const initialBookings = [
      {
        id: 'BK-892101',
        spaId: 'spa-1',
        spaName: 'Petosory Flagship Spa - 142 Hoàng Cầu',
        spaAddress: '142 Hoàng Cầu, Đống Đa, Hà Nội',
        spaPhone: '0988 123 456',
        serviceName: 'Tắm spa sục ozon & sấy tạo kiểu',
        price: 180000,
        petName: 'Miu Miu',
        petType: 'cat',
        bookingDate: new Date(now + 86400000).toISOString().split('T')[0], // Ngày mai
        bookingTime: '09:30',
        contactName: 'Nguyễn Thị Hương',
        contactPhone: '0912 345 678',
        note: 'Bé hơi nhát nước, nhờ các bạn nhẹ tay với bé.',
        createdAt: new Date(now - 15 * 60 * 1000).toISOString(), // Vừa đặt cách đây 15 phút (< 3h) -> CHỜ SPA XÁC NHẬN
        status: 'PENDING',
      },
      {
        id: 'BK-891942',
        spaId: 'spa-2',
        spaName: 'Paws Grooming & Spa - 75 Nguyễn Lương Bằng',
        spaAddress: '75 Nguyễn Lương Bằng, Đống Đa, Hà Nội',
        spaPhone: '0977 456 789',
        serviceName: 'Cắt tỉa tạo kiểu lông Poodle chuẩn Hàn Quốc',
        price: 250000,
        petName: 'Bông Bông',
        petType: 'dog',
        bookingDate: new Date(now + 2 * 86400000).toISOString().split('T')[0], // 2 ngày tới
        bookingTime: '14:00',
        contactName: 'Nguyễn Thị Hương',
        contactPhone: '0912 345 678',
        note: 'Cắt phom tròn đầu nấm cho bé cưng.',
        createdAt: new Date(now - 5 * 3600 * 1000).toISOString(), // Đặt cách đây 5 tiếng (> 3h) -> QUÁ HẠN HỦY
        status: 'CONFIRMED',
      },
      {
        id: 'BK-890514',
        spaId: 'spa-5',
        spaName: 'Pet House Spa & Clinic - 28 Thái Hà',
        spaAddress: '28 Thái Hà, Đống Đa, Hà Nội',
        spaPhone: '0903 112 233',
        serviceName: 'Khám thú y & Spa tắm dưỡng',
        price: 250000,
        petName: 'Miu Miu',
        petType: 'cat',
        bookingDate: new Date(now - 86400000).toISOString().split('T')[0],
        bookingTime: '10:30',
        contactName: 'Nguyễn Thị Hương',
        contactPhone: '0912 345 678',
        note: 'Khám định kỳ tai mũi họng',
        createdAt: new Date(now - 30 * 3600 * 1000).toISOString(),
        status: 'CANCELLED',
        cancelledAt: new Date(now - 28 * 3600 * 1000).toISOString(),
        cancelReason: 'Bận việc đột xuất không thể đưa bé qua đúng giờ',
      },
    ];
    storage.set('spa_bookings', initialBookings);
    return initialBookings;
  }
  return bookings;
};

export const spaService = {
  async getSpas({ city = 'all', search = '', includePending = false } = {}) {
    let spas = initSpasStorage();

    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('spas').select('*');
        if (city && city !== 'all') {
          query = query.eq('city', city);
        }
        const { data, error } = await query;
        if (!error && Array.isArray(data) && data.length > 0) {
          const localById = new Map(spas.map((s) => [s.id, s]));
          const customCloudSpas = data
            .filter((row) => row?.id && !OLD_MOCK_SPA_IDS.has(row.id) && !row.id.startsWith('real-'))
            .map((row) => {
              const localMatch = localById.get(row.id);
              return {
                ...(localMatch || {}),
                id: row.id,
                name: row.name,
                address: row.address,
                city: row.city || 'hanoi',
                phone: row.phone,
                lat: Number(row.lat),
                lng: Number(row.lng),
                rating: Number(row.rating) || 0,
                reviewCount: Number(row.review_count) || 0,
                openTime: row.open_time || '08:00 - 20:30',
                isRealPlace: true,
                approvalStatus:
                  localMatch?.approvalStatus || row.approval_status || 'APPROVED',
                image:
                  row.image_url ||
                  localMatch?.image ||
                  'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
                services:
                  localMatch?.services?.length
                    ? localMatch.services
                    : [
                        { name: 'Tắm spa sục ozon & sấy tạo kiểu', price: 180000, duration: '60 phút' },
                        { name: 'Cắt tỉa tạo kiểu lông Poodle chuẩn Hàn Quốc', price: 250000, duration: '90 phút' },
                      ],
              };
            });

          const byId = new Map();
          spas.forEach((s) => byId.set(s.id, s));
          customCloudSpas.forEach((s) => byId.set(s.id, s));
          spas = Array.from(byId.values());
          storage.set('spas', spas);
          storage.set(SPAS_DATA_VERSION_KEY, SPAS_DATA_VERSION);
        }
      } catch (err) {
        console.warn('Supabase getSpas error:', err);
      }
    }

    let result = [...spas];

    if (!includePending) {
      result = result.filter(
        (s) => !s.approvalStatus || s.approvalStatus === 'APPROVED'
      );
    }

    if (city && city !== 'all') {
      result = result.filter((s) => s.city === city);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          String(s.name || '').toLowerCase().includes(q) ||
          String(s.address || '').toLowerCase().includes(q) ||
          (Array.isArray(s.services) &&
            s.services.some((srv) => String(srv.name || '').toLowerCase().includes(q)))
      );
    }

    return result;
  },

  async getSpaById(id) {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('spas')
          .select('*')
          .eq('id', id)
          .single();
        if (!error && data) {
          return {
            id: data.id,
            name: data.name,
            address: data.address,
            city: data.city || 'hanoi',
            phone: data.phone,
            lat: Number(data.lat),
            lng: Number(data.lng),
            rating: Number(data.rating) || 0,
            reviewCount: Number(data.review_count) || 0,
            openTime: data.open_time || '08:00 - 20:30',
            image:
              data.image_url ||
              'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
            services: [
              { name: 'Tắm spa sục ozon & sấy tạo kiểu', price: 180000, duration: '60 phút' },
              { name: 'Cắt tỉa tạo kiểu lông Poodle chuẩn Hàn Quốc', price: 250000, duration: '90 phút' },
            ],
          };
        }
      } catch (err) {
        console.warn('Supabase getSpaById error:', err);
      }
    }

    await delay(100);
    const spas = initSpasStorage();
    const spa = spas.find((s) => s.id === id);
    if (!spa) throw new Error('Không tìm thấy cơ sở Spa');
    return spa;
  },

  async saveSpa(spaData) {
    const spas = initSpasStorage();
    const isNew = !spaData.id;
    let id = spaData.id;
    if (!id) {
      id = 'spa-' + Date.now().toString().slice(-5);
    }
    const existing = spas.find((s) => s.id === id);

    const newSpa = {
      ...(existing || {}),
      id,
      name: spaData.name || 'Cơ sở Spa mới',
      category: spaData.category === 'vet' ? 'vet' : existing?.category || 'spa',
      address: spaData.address || '',
      city: spaData.city || 'hanoi',
      district: spaData.district || existing?.district || 'Đống Đa',
      phone: spaData.phone || '',
      tag: spaData.tag ?? existing?.tag ?? '',
      description: spaData.description ?? existing?.description ?? '',
      ownerName: spaData.ownerName || existing?.ownerName || 'Chủ Spa Petosory',
      ownerEmail: spaData.ownerEmail || existing?.ownerEmail || 'owner@petosory.vn',
      lat: Number(spaData.lat) || 21.0182,
      lng: Number(spaData.lng) || 105.8245,
      rating: Number(spaData.rating ?? existing?.rating) || 0,
      reviewCount: Number(spaData.reviewCount ?? existing?.reviewCount) || 0,
      openTime: spaData.openTime || '08:00 - 20:30',
      isOpen: spaData.isOpen !== undefined ? Boolean(spaData.isOpen) : existing?.isOpen !== false,
      approvalStatus:
        spaData.approvalStatus ||
        existing?.approvalStatus ||
        (isNew ? 'APPROVED' : 'APPROVED'),
      verified: true,
      submittedAt: existing?.submittedAt || new Date().toLocaleString('vi-VN'),
      image:
        spaData.image ||
        (Array.isArray(spaData.gallery) && spaData.gallery[0]) ||
        existing?.image ||
        'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
      gallery:
        Array.isArray(spaData.gallery) && spaData.gallery.length > 0
          ? spaData.gallery.filter(Boolean)
          : existing?.gallery?.length
          ? existing.gallery
          : [
              spaData.image ||
                existing?.image ||
                'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
            ],
      services:
        spaData.services && spaData.services.length > 0
          ? spaData.services
          : [
              { name: 'Tắm spa sục ozon & sấy tạo kiểu', price: 180000, duration: '60 phút', featured: true },
              { name: 'Cắt tỉa tạo kiểu lông Poodle chuẩn Hàn Quốc', price: 250000, duration: '90 phút', featured: true },
            ],
    };

    // Sync directly to authoritative Backend API (/api/spas) so Map & Customer Detail Modal update immediately
    let syncedSpa = newSpa;
    try {
      const apiUrl = isNew ? '/api/spas' : `/api/spas/${encodeURIComponent(id)}`;
      const res = await fetch(apiUrl, {
        method: isNew ? 'POST' : 'PATCH',
        headers: getBookingAuthHeaders(),
        body: JSON.stringify(newSpa),
      });
      if (res.ok) {
        const apiData = await res.json();
        syncedSpa = { ...newSpa, ...apiData };
      } else if (!isNew && res.status === 404) {
        const createRes = await fetch('/api/spas', {
          method: 'POST',
          headers: getBookingAuthHeaders(),
          body: JSON.stringify(newSpa),
        });
        if (createRes.ok) {
          const apiData = await createRes.json();
          syncedSpa = { ...newSpa, ...apiData };
        }
      }
    } catch (err) {
      console.warn('Backend saveSpa sync skipped:', err?.message || err);
    }

    if (isSupabaseConfigured) {
      try {
        const dbPayload = {
          id: newSpa.id,
          name: newSpa.name,
          address: newSpa.address,
          city: newSpa.city,
          phone: newSpa.phone,
          lat: newSpa.lat,
          lng: newSpa.lng,
          rating: newSpa.rating,
          review_count: newSpa.reviewCount,
          open_time: newSpa.openTime,
          image_url: newSpa.image,
        };
        const { error } = await supabase.from('spas').upsert(dbPayload);
        if (error) console.warn('Supabase upsert spa error:', error);
      } catch (err) {
        console.warn('Supabase saveSpa failed:', err);
      }
    }

    const index = spas.findIndex((s) => s.id === syncedSpa.id);
    if (index !== -1) {
      spas[index] = syncedSpa;
    } else {
      spas.unshift(syncedSpa);
    }
    storage.set('spas', spas);
    notifySpasUpdated();
    return syncedSpa;
  },

  async getSpaReviews(spaId) {
    const res = await fetch(`/api/spas/${encodeURIComponent(spaId)}/reviews`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw createApiError(res.status, data, 'Không thể tải danh sách đánh giá');
    return data;
  },

  async addSpaReview(spaId, { rating, comment, petName = '' }) {
    const res = await fetch(`/api/spas/${encodeURIComponent(spaId)}/reviews`, {
      method: 'POST',
      headers: getBookingAuthHeaders(),
      body: JSON.stringify({ rating, comment, petName }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw createApiError(res.status, data, 'Không thể gửi đánh giá lúc này');
    notifySpasUpdated();
    return data;
  },

  /**
   * Admin Moderation: Approve a pending/rejected Spa facility so it goes live on Hanoi Map
   */
  async approveSpa(spaId) {
    const spas = initSpasStorage();
    const idx = spas.findIndex((s) => s.id === spaId);
    if (idx === -1) throw new Error('Không tìm thấy cơ sở Spa cần phê duyệt');

    const updated = {
      ...spas[idx],
      approvalStatus: 'APPROVED',
      verified: true,
      rejectionReason: null,
      reviewedAt: new Date().toLocaleString('vi-VN'),
    };
    spas[idx] = updated;
    storage.set('spas', spas);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('spas').upsert({
          id: updated.id,
          name: updated.name,
          address: updated.address,
          city: updated.city || 'hanoi',
          phone: updated.phone || '',
          lat: Number(updated.lat) || 21.0285,
          lng: Number(updated.lng) || 105.8542,
          rating: Number(updated.rating) || 0,
          review_count: Number(updated.reviewCount) || 0,
          open_time: updated.openTime || '08:00 - 20:30',
          image_url: updated.image,
        });
      } catch (err) {
        console.warn('Supabase approveSpa sync skipped:', err?.message || err);
      }
    }

    notifySpasUpdated();
    return updated;
  },

  /**
   * Admin Moderation: Reject a new Spa registration or suspend an existing Spa with reason
   */
  async rejectSpa(spaId, reason) {
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new Error('Vui lòng nhập lý do từ chối hoặc tạm ẩn cơ sở Spa');
    }

    const spas = initSpasStorage();
    const idx = spas.findIndex((s) => s.id === spaId);
    if (idx === -1) throw new Error('Không tìm thấy cơ sở Spa');

    const updated = {
      ...spas[idx],
      approvalStatus: 'REJECTED',
      verified: false,
      rejectionReason: cleanReason,
      reviewedAt: new Date().toLocaleString('vi-VN'),
    };
    spas[idx] = updated;
    storage.set('spas', spas);
    notifySpasUpdated();
    return updated;
  },

  async getSpaSlots(spaId, date, options = {}) {
    const params = new URLSearchParams({ date });
    if (options?.durationMinutes) params.set('durationMinutes', String(options.durationMinutes));
    if (options?.bufferMinutes !== undefined && options?.bufferMinutes !== null) {
      params.set('bufferMinutes', String(options.bufferMinutes));
    }
    const res = await fetch(
      `/api/spas/${encodeURIComponent(spaId)}/slots?${params.toString()}`
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw createApiError(res.status, data, 'Không thể tải khung giờ trống');
    return data;
  },

  async bookSpaService(booking, options = {}) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineErr = new Error(
        'Mất kết nối mạng. Không thể gửi yêu cầu đặt lịch — vui lòng kiểm tra lại kết nối và thử gửi lại thủ công.'
      );
      offlineErr.code = 'NETWORK_OFFLINE';
      throw offlineErr;
    }

    const headers = getBookingAuthHeaders();
    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    let res;
    try {
      res = await fetch('/api/bookings', {
        method: 'POST',
        headers,
        body: JSON.stringify(booking),
      });
    } catch {
      const netErr = new Error(
        'Không thể kết nối tới máy chủ đặt lịch (mất mạng hoặc kết nối bị gián đoạn). Vui lòng kiểm tra mạng và bấm gửi lại thủ công.'
      );
      netErr.code = 'NETWORK_ERROR';
      throw netErr;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw createApiError(res.status, data, 'Không thể đặt lịch hẹn');
    }

    const bookings = initSpaBookingsStorage();
    const existingIdx = bookings.findIndex((b) => b.id === data.id);
    if (existingIdx !== -1) {
      bookings[existingIdx] = data;
    } else {
      bookings.unshift(data);
    }
    storage.set('spa_bookings', bookings);
    return data;
  },

  async rescheduleSpaBooking(bookingId, { bookingDate, bookingTime }) {
    const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
      method: 'PATCH',
      headers: getBookingAuthHeaders(),
      body: JSON.stringify({ bookingDate, bookingTime }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw createApiError(res.status, data, 'Không thể đổi lịch hẹn');
    }
    const bookings = initSpaBookingsStorage();
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx !== -1) {
      bookings[idx] = data;
      storage.set('spa_bookings', bookings);
    }
    return data;
  },

  async confirmSpaBooking(bookingId) {
    let apiUpdated = null;
    const token = storage.get('auth_token');
    if (token) {
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/confirm`, {
          method: 'POST',
          headers: getBookingAuthHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          apiUpdated = data;
        } else if (res.status !== 404) {
          throw createApiError(res.status, data, 'Không thể xác nhận lịch hẹn');
        }
      } catch (err) {
        if (err?.status && err.status !== 404) throw err;
        console.warn('Booking API confirm fallback:', err);
      }
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('spa_bookings')
          .update({
            status: 'CONFIRMED',
            confirmed_at: apiUpdated?.confirmedAt || new Date().toISOString(),
          })
          .eq('id', bookingId);
        if (error) console.warn('Supabase confirm warning:', error);
      } catch (err) {
        console.warn('Supabase confirm error:', err);
      }
    }

    const bookings = initSpaBookingsStorage();
    const index = bookings.findIndex((b) => b.id === bookingId);
    if (index !== -1) {
      bookings[index] = {
        ...bookings[index],
        ...(apiUpdated || {}),
        status: 'CONFIRMED',
        visitStatus: apiUpdated?.visitStatus || bookings[index].visitStatus || 'NOT_ARRIVED',
        confirmedAt: apiUpdated?.confirmedAt || new Date().toISOString(),
      };
      storage.set('spa_bookings', bookings);
      return bookings[index];
    }
    return apiUpdated || { id: bookingId, status: 'CONFIRMED', visitStatus: 'NOT_ARRIVED' };
  },

  async updateVisitStatus(bookingId, visitStatus) {
    let apiUpdated = null;
    const token = storage.get('auth_token');
    if (token) {
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/visit-status`, {
          method: 'PATCH',
          headers: getBookingAuthHeaders(),
          body: JSON.stringify({ visitStatus }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          apiUpdated = data;
        } else if (res.status !== 404) {
          throw createApiError(res.status, data, 'Không thể cập nhật tiến trình ca khám');
        }
      } catch (err) {
        if (err?.status && err.status !== 404) throw err;
        console.warn('Booking API visit-status fallback:', err);
      }
    }

    const bookings = initSpaBookingsStorage();
    const index = bookings.findIndex((b) => b.id === bookingId);
    const nowIso = new Date().toISOString();
    if (index !== -1) {
      bookings[index] = {
        ...bookings[index],
        ...(apiUpdated || {}),
        visitStatus: apiUpdated?.visitStatus || visitStatus,
        ...(visitStatus === 'IN_PROGRESS' ? { startedAt: apiUpdated?.startedAt || nowIso } : {}),
        ...(visitStatus === 'RETURNED'
          ? {
              returnedAt: apiUpdated?.returnedAt || nowIso,
              settlementStatus: apiUpdated?.settlementStatus || 'READY_FOR_PAYOUT',
            }
          : {}),
      };
      storage.set('spa_bookings', bookings);
      return bookings[index];
    }
    return apiUpdated || { id: bookingId, visitStatus };
  },

  async getBookingPaymentStatus(bookingId) {
    const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/payment-status`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return null;
    return data;
  },

  async confirmBookingVietQrPayment(bookingId, { referenceCode, gateway = 'MB Bank VietQR' } = {}) {
    const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/pay-vietqr`, {
      method: 'POST',
      headers: getBookingAuthHeaders(),
      body: JSON.stringify({ referenceCode, gateway }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw createApiError(res.status, data, 'Không thể xác nhận thanh toán VietQR cho lịch hẹn');
    }
    const bookings = initSpaBookingsStorage();
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx !== -1) {
      bookings[idx] = { ...bookings[idx], ...data };
      storage.set('spa_bookings', bookings);
    }
    return data;
  },

  async updateSpaCommissionTier(spaId, commissionTier) {
    const res = await fetch(`/api/admin/spas/${encodeURIComponent(spaId)}/commission-tier`, {
      method: 'PATCH',
      headers: getBookingAuthHeaders(),
      body: JSON.stringify({ commissionTier }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw createApiError(res.status, data, 'Không thể cập nhật bậc hoa hồng cơ sở');
    }
    const spas = initSpasStorage();
    const idx = spas.findIndex((s) => s.id === spaId);
    if (idx !== -1) {
      spas[idx] = {
        ...spas[idx],
        commissionTier: data.commissionTier,
        sponsoredPin: data.sponsoredPin,
      };
      storage.set('spas', spas);
    }
    notifySpasUpdated();
    return data;
  },

  async settlePartnerPayout({ type = 'booking', id, settlementRef = '' }) {
    const res = await fetch('/api/admin/settlements/settle', {
      method: 'POST',
      headers: getBookingAuthHeaders(),
      body: JSON.stringify({ type, id, settlementRef }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw createApiError(res.status, data, 'Không thể xác nhận đối soát chi trả đối tác');
    }
    if (type === 'booking' && data?.record) {
      const bookings = initSpaBookingsStorage();
      const idx = bookings.findIndex((b) => b.id === id);
      if (idx !== -1) {
        bookings[idx] = { ...bookings[idx], ...data.record };
        storage.set('spa_bookings', bookings);
      }
    }
    return data;
  },

  async rejectSpaBooking(bookingId, reason = 'Quán có việc bận nên đóng cửa') {
    let apiUpdated = null;
    const token = storage.get('auth_token');
    if (token) {
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/reject`, {
          method: 'POST',
          headers: getBookingAuthHeaders(),
          body: JSON.stringify({ reason }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          apiUpdated = data;
        } else if (res.status !== 404) {
          throw createApiError(res.status, data, 'Không thể từ chối lịch hẹn');
        }
      } catch (err) {
        if (err?.status && err.status !== 404) throw err;
        console.warn('Booking API reject fallback:', err);
      }
    }

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase
          .from('spa_bookings')
          .update({
            status: 'CANCELLED',
            cancelled_at: apiUpdated?.cancelledAt || new Date().toISOString(),
            cancel_reason: reason,
            cancelled_by: 'SPA_OWNER',
            rejected_by_spa: true,
          })
          .eq('id', bookingId);
        if (error) console.warn('Supabase reject warning:', error);
      } catch (err) {
        console.warn('Supabase reject error:', err);
      }
    }

    const bookings = initSpaBookingsStorage();
    const index = bookings.findIndex((b) => b.id === bookingId);
    if (index !== -1) {
      bookings[index] = {
        ...bookings[index],
        ...(apiUpdated || {}),
        status: 'CANCELLED',
        cancelledAt: apiUpdated?.cancelledAt || new Date().toISOString(),
        cancelReason: reason,
        cancelledBy: 'SPA_OWNER',
        rejectedBySpa: true,
      };
      storage.set('spa_bookings', bookings);
      return bookings[index];
    }
    return apiUpdated || { id: bookingId, status: 'CANCELLED', cancelReason: reason };
  },

  async getSpaBookings(status = 'ALL') {
    const token = storage.get('auth_token');
    if (token) {
      try {
        const res = await fetch('/api/bookings', {
          headers: getBookingAuthHeaders(),
        });
        if (res.ok) {
          const apiList = await res.json();
          if (Array.isArray(apiList)) {
            const coded = assignSpaBookingCodes(apiList);
            storage.set('spa_bookings', coded);
            if (!status || status === 'ALL') return coded;
            return coded.filter((b) => b.status === status);
          }
        }
      } catch (err) {
        console.warn('Booking API fetch fallback:', err);
      }
    }

    if (isSupabaseConfigured) {
      try {
        let query = supabase
          .from('spa_bookings')
          .select('*')
          .order('created_at', { ascending: false });

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          if (data.length > 0) {
            const mapped = assignSpaBookingCodes(data.map(mapDbToBooking));
            storage.set('spa_bookings', mapped);
            if (!status || status === 'ALL') return mapped;
            return mapped.filter((b) => b.status === status);
          } else {
            // Seed initial sample bookings to Supabase so owner has data right away
            const localInitial = assignSpaBookingCodes(initSpaBookingsStorage());
            for (const item of localInitial) {
              await supabase.from('spa_bookings').insert(mapBookingToDb(item));
            }
            return !status || status === 'ALL'
              ? localInitial
              : localInitial.filter((b) => b.status === status);
          }
        }
      } catch (err) {
        console.warn('Supabase fetch error, fallback to local storage:', err);
      }
    }

    await delay(100);
    const bookings = assignSpaBookingCodes(initSpaBookingsStorage());
    if (!status || status === 'ALL') {
      return bookings;
    }
    return bookings.filter((b) => b.status === status);
  },

  async getBookingById(id) {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('spa_bookings')
          .select('*')
          .eq('id', id)
          .single();
        if (!error && data) {
          return mapDbToBooking(data);
        }
      } catch (err) {
        console.warn('Supabase getBookingById error:', err);
      }
    }

    await delay(100);
    const bookings = initSpaBookingsStorage();
    const booking = bookings.find((b) => b.id === id);
    if (!booking) throw new Error('Không tìm thấy thông tin lịch hẹn');
    return booking;
  },

  checkBookingCancelable(booking) {
    if (!booking) return { canCancel: false, message: 'Lịch hẹn không tồn tại' };
    if (booking.status === 'CANCELLED') {
      return { canCancel: false, message: 'Lịch hẹn này đã bị hủy trước đó' };
    }
    const apptTime = new Date(`${booking.bookingDate}T${booking.bookingTime || '09:00'}:00`);
    const hoursUntil = (apptTime.getTime() - Date.now()) / (1000 * 60 * 60);
    const isLateCancel = Number.isFinite(hoursUntil) ? hoursUntil < CANCEL_WINDOW_HOURS : false;
    const lateFee = isLateCancel ? Math.round(((Number(booking.price) || 0) * 0.2) / 1000) * 1000 : 0;

    if (isLateCancel) {
      return {
        canCancel: true,
        isLateCancel: true,
        hoursUntil: Number(hoursUntil.toFixed(1)),
        lateFee,
        remainingText: `${Math.max(0, Math.round(hoursUntil))} giờ tới lịch hẹn`,
        message: `Hủy sát giờ (< ${CANCEL_WINDOW_HOURS}h trước lịch hẹn) — Phí hủy trễ 20% (${lateFee.toLocaleString('vi-VN')}₫)`,
      };
    }

    return {
      canCancel: true,
      isLateCancel: false,
      hoursUntil: Number(hoursUntil.toFixed(1)),
      lateFee: 0,
      remainingText: `${Math.floor(hoursUntil)} giờ tới lịch hẹn`,
      message: `Hủy đúng hạn (trước ${CANCEL_WINDOW_HOURS}h) — Miễn phí hủy 0₫`,
    };
  },

  async cancelSpaBooking(bookingId, cancelReason = 'Khách hàng hủy trực tuyến', options = {}) {
    const token = storage.get('auth_token');
    if (token) {
      const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
        method: 'POST',
        headers: getBookingAuthHeaders(),
        body: JSON.stringify({
          reason: cancelReason,
          confirmLateFee: Boolean(options.confirmLateFee),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw createApiError(res.status, data, 'Không thể hủy lịch hẹn');
      }
      const bookings = initSpaBookingsStorage();
      const idx = bookings.findIndex((b) => b.id === bookingId);
      if (idx !== -1) {
        bookings[idx] = data;
        storage.set('spa_bookings', bookings);
      }
      return data;
    }

    const bookings = initSpaBookingsStorage();
    const index = bookings.findIndex((b) => b.id === bookingId);
    if (index !== -1) {
      const policy = this.checkBookingCancelable(bookings[index]);
      const updatedBooking = {
        ...bookings[index],
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString(),
        cancelReason,
        cancelledBy: 'CUSTOMER',
        rejectedBySpa: false,
        isLateCancel: policy.isLateCancel,
        lateFee: policy.lateFee,
        refundPolicy: policy.message,
      };
      bookings[index] = updatedBooking;
      storage.set('spa_bookings', bookings);
      return updatedBooking;
    }
    return { id: bookingId, status: 'CANCELLED' };
  },

  subscribeToBookings(callback) {
    if (!isSupabaseConfigured) return () => {};
    const channel = supabase
      .channel('realtime:spa_bookings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'spa_bookings' },
        (payload) => {
          if (callback) callback(payload);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};


