import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { REAL_HANOI_PET_PLACES } from '../src/data/realHanoiPetPlaces.js';

// Load optional .env entries into process.env without external dependencies
try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim();
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  }
} catch {
  // ignore
}

const PORT = Number(process.env.CHECKOUT_API_PORT || 4000);
const SEPAY_WEBHOOK_API_KEY = String(process.env.SEPAY_WEBHOOK_API_KEY || '').trim();
const processedSepayTxIds = new Set();
const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://fzmdekhwplkdhnzgnbuz.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_5Uz7RTRgbGafFlt1HBfyBw_Ae6eK-WQ';

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const OPTIONAL_ORDER_COLUMNS = [
  'shipping_info',
  'shop_name',
  'dispute_info',
  'refund_info',
  'return_info',
  'admin_note',
];
const OPTIONAL_PRODUCT_COLUMNS = ['moderation_status', 'violation_reason', 'moderated_at'];

// Shipping fee matrix (TC16)
export const SHIPPING_REGIONS = {
  hanoi_inner: { id: 'hanoi_inner', label: 'Nội thành Hà Nội', fee: 25000, freeThreshold: 500000 },
  hanoi_outer: { id: 'hanoi_outer', label: 'Ngoại thành Hà Nội', fee: 35000, freeThreshold: 700000 },
  other_province: { id: 'other_province', label: 'Ngoại tỉnh (TP.HCM, Đà Nẵng, tỉnh khác)', fee: 45000, freeThreshold: null },
  remote: { id: 'remote', label: 'Vùng xa / Miền núi / Hải đảo', fee: 60000, freeThreshold: null },
};

const SEED_PRODUCTS = [
  {
    id: 'prod-1',
    name: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    category: 'food',
    petType: 'dog',
    price: 385000,
    originalPrice: 420000,
    rating: 4.9,
    reviewCount: 142,
    stock: 45,
    image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
    brand: 'Royal Canin',
    shopName: 'Petosory Flagship Store',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-2',
    name: 'Pate Me-O vị cá hồi thơm ngon cho mèo',
    category: 'treats',
    petType: 'cat',
    price: 22000,
    originalPrice: 28000,
    rating: 4.8,
    reviewCount: 96,
    stock: 120,
    image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
    brand: 'Me-O',
    shopName: 'Petosory Flagship Store',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-3',
    name: 'Cây cào móng tích hợp nhà cây Cat Tree cao cấp 3 tầng',
    category: 'accessories',
    petType: 'cat',
    price: 650000,
    originalPrice: 790000,
    rating: 4.9,
    reviewCount: 58,
    stock: 15,
    image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600&auto=format&fit=crop&q=80',
    brand: 'Petosory Home',
    shopName: 'Paws & Whiskers Cầu Giấy',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-4',
    name: 'Sữa tắm SOS chuyên dụng làm mềm mượt lông chó mèo',
    category: 'hygiene',
    petType: 'both',
    price: 145000,
    originalPrice: 170000,
    rating: 4.7,
    reviewCount: 215,
    stock: 80,
    image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600&auto=format&fit=crop&q=80',
    brand: 'SOS',
    shopName: 'Petosory Flagship Store',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-5',
    name: 'Gel dinh dưỡng Nourse 21 tăng cân hồi sức cho chó mèo',
    category: 'health',
    petType: 'both',
    price: 165000,
    originalPrice: 195000,
    rating: 4.9,
    reviewCount: 88,
    stock: 60,
    image: 'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=600&auto=format&fit=crop&q=80',
    brand: 'Nourse',
    shopName: 'Petosory Flagship Store',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-6',
    name: 'Đồ chơi gặm nhấm hình xương cao su phát tiếng kêu',
    category: 'accessories',
    petType: 'dog',
    price: 49000,
    originalPrice: 65000,
    rating: 4.6,
    reviewCount: 42,
    stock: 95,
    image: 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=600&auto=format&fit=crop&q=80',
    brand: 'PetToy',
    shopName: 'Petosory Flagship Store',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-7',
    name: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
    category: 'hygiene',
    petType: 'cat',
    price: 135000,
    originalPrice: 155000,
    rating: 4.8,
    reviewCount: 310,
    stock: 150,
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=80',
    brand: 'Cature',
    shopName: 'Meow House Tây Hồ',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
  {
    id: 'prod-8',
    name: 'Dây dắt kèm yếm ngực phản quang dạ quang an toàn ban đêm',
    category: 'accessories',
    petType: 'dog',
    price: 120000,
    originalPrice: 150000,
    rating: 4.7,
    reviewCount: 77,
    stock: 50,
    image: 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=600&auto=format&fit=crop&q=80',
    brand: 'Petosory Safe',
    shopName: 'Petosory Flagship Store',
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
  },
];

const SEED_VOUCHERS = [
  {
    id: 'vch-petosory20',
    code: 'PETOSORY20',
    title: 'Giảm 20.000₫ toàn sàn Petosory',
    type: 'fixed',
    value: 20000,
    maxDiscount: 20000,
    minOrderValue: 100000,
    usageLimit: 500,
    usedCount: 0,
    startsAt: '2025-01-01T00:00:00Z',
    expiresAt: '2027-12-31T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
  {
    id: 'vch-freeship',
    code: 'FREESHIP',
    title: 'Miễn phí vận chuyển (tối đa 25.000₫)',
    type: 'fixed',
    value: 25000,
    maxDiscount: 25000,
    minOrderValue: 0,
    usageLimit: 1000,
    usedCount: 0,
    startsAt: '2025-01-01T00:00:00Z',
    expiresAt: '2027-12-31T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
  {
    id: 'vch-petcare10',
    code: 'PETCARE10',
    title: 'Giảm 10% (tối đa 60.000₫) cho đơn từ 300K',
    type: 'percent',
    value: 10,
    maxDiscount: 60000,
    minOrderValue: 300000,
    usageLimit: 300,
    usedCount: 0,
    startsAt: '2025-01-01T00:00:00Z',
    expiresAt: '2027-12-31T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
  {
    id: 'vch-expired',
    code: 'EXPIRED2025',
    title: 'Mã ưu đãi đã hết hạn',
    type: 'fixed',
    value: 50000,
    maxDiscount: 50000,
    minOrderValue: 0,
    usageLimit: 100,
    usedCount: 0,
    startsAt: '2024-01-01T00:00:00Z',
    expiresAt: '2025-01-01T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
  {
    id: 'vch-future',
    code: 'FUTURE2099',
    title: 'Mã ưu đãi chưa đến thời gian áp dụng',
    type: 'fixed',
    value: 50000,
    maxDiscount: 50000,
    minOrderValue: 0,
    usageLimit: 100,
    usedCount: 0,
    startsAt: '2099-01-01T00:00:00Z',
    expiresAt: '2099-12-31T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
  {
    id: 'vch-viponly',
    code: 'VIPONLY',
    title: 'Mã riêng dành cho tài khoản VIP',
    type: 'fixed',
    value: 100000,
    maxDiscount: 100000,
    minOrderValue: 0,
    usageLimit: 10,
    usedCount: 0,
    startsAt: '2025-01-01T00:00:00Z',
    expiresAt: '2027-12-31T23:59:59Z',
    assignedEmail: 'vip@petosory.vn',
    isActive: true,
  },
  {
    id: 'vch-lastone',
    code: 'LASTONE',
    title: 'Mã Flash Sale chỉ còn 1 lượt cuối',
    type: 'fixed',
    value: 30000,
    maxDiscount: 30000,
    minOrderValue: 50000,
    usageLimit: 1,
    usedCount: 0,
    startsAt: '2025-01-01T00:00:00Z',
    expiresAt: '2027-12-31T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 32);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

const DEFAULT_DEMO_PASS_HASH = hashPassword('Petosory@123');

const normalizePhoneServer = (phone) => String(phone || '').replace(/[\s.-]/g, '').trim();
const isValidEmailServer = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
const isValidHumanNameServer = (name) => /^[\p{L}\s'.-]{2,80}$/u.test(String(name || '').trim());

function validatePasswordPolicyServer(password) {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Vui lòng nhập mật khẩu.';
  }
  if (password.trim().length === 0) {
    return 'Mật khẩu không được chỉ chứa khoảng trắng.';
  }
  if (password.length > 128) {
    return 'Mật khẩu không được vượt quá 128 ký tự.';
  }
  if (password.length < 8) {
    return 'Mật khẩu phải có ít nhất 8 ký tự.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9\s]/.test(password)) {
    return 'Mật khẩu phải gồm ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.';
  }
  return null;
}

const stripSensitiveUser = (u) => {
  if (!u) return null;
  const { passwordHash: _ph, ...safe } = u;
  return safe;
};

const SEED_USERS = [
  {
    id: 'usr-101',
    email: 'customer@petosory.vn',
    phone: '0912345678',
    fullName: 'Nguyễn Thị Hương',
    role: 'customer',
    token: 'mock-jwt-demo-customer',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: true,
    banned: false,
  },
  {
    id: 'usr-102',
    email: 'minh.tran@gmail.com',
    phone: '0966882314',
    fullName: 'Trần Quang Minh',
    role: 'customer',
    token: 'mock-jwt-demo-customer-2',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: true,
    banned: false,
  },
  {
    id: 'usr-spa-owner-1',
    email: 'spa-owner@petosory.vn',
    phone: '0988123456',
    fullName: 'Trần Văn Quản Lý (Chủ Spa)',
    role: 'spa_owner',
    token: 'mock-jwt-demo-spa_owner',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: true,
    banned: false,
  },
  {
    id: 'usr-shop-owner-1',
    email: 'shop-owner@petosory.vn',
    phone: '0977889900',
    fullName: 'Nguyễn Minh Khôi (Chủ Pet Shop)',
    role: 'shop_owner',
    token: 'mock-jwt-demo-shop_owner',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: true,
    banned: false,
  },
  {
    id: 'usr-admin-1',
    email: 'admin@petosory.vn',
    phone: '0901900686',
    fullName: 'Quản trị viên Petosory',
    role: 'admin',
    token: 'mock-jwt-demo-admin',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: true,
    banned: false,
  },
  {
    id: 'usr-banned',
    email: 'banned@petosory.vn',
    phone: '0900000001',
    fullName: 'Tài khoản vi phạm',
    role: 'customer',
    token: 'mock-jwt-banned',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: true,
    banned: true,
  },
  {
    id: 'usr-unverified',
    email: 'unverified@petosory.vn',
    phone: '0900000002',
    fullName: 'Tài khoản chưa xác thực',
    role: 'customer',
    token: 'mock-jwt-unverified',
    passwordHash: DEFAULT_DEMO_PASS_HASH,
    verified: false,
    banned: false,
  },
];

const SEED_ADDRESSES = [
  {
    id: 'addr-101',
    userId: 'usr-101',
    fullName: 'Nguyễn Thị Hương',
    phone: '0912345678',
    address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
  },
  {
    id: 'addr-102',
    userId: 'usr-102',
    fullName: 'Trần Quang Minh',
    phone: '0966882314',
    address: '69B Thụy Khuê, Tây Hồ, Hà Nội',
  },
];

const SEED_PETS = [
  {
    id: 'pet-1',
    userId: 'usr-101',
    name: 'Mochi',
    type: 'cat',
    breed: 'Mèo Anh Lông Ngắn',
    weightKg: 4.2,
    weight: '4.2 kg',
  },
  {
    id: 'pet-2',
    userId: 'usr-101',
    name: 'Lucky',
    type: 'dog',
    breed: 'Corgi Pembroke',
    weightKg: 8.5,
    weight: '8.5 kg',
  },
  {
    id: 'pet-3',
    userId: 'usr-101',
    name: 'Rex',
    type: 'dog',
    breed: 'Golden Retriever',
    weightKg: 18.0,
    weight: '18 kg',
  },
  {
    id: 'pet-201',
    userId: 'usr-102',
    name: 'Kiki',
    type: 'dog',
    breed: 'Poodle Tiny',
    weightKg: 5.0,
    weight: '5 kg',
  },
];

const STANDARD_SLOTS = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
const MAX_BOOKING_RADIUS_KM = 20;
const FREE_CANCEL_HOURS_BEFORE = 24;

const parseWorkingHours = (openTime = '08:00 - 20:00') => {
  const m = String(openTime || '').match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
  if (!m) return { openMin: 8 * 60, closeMin: 20 * 60 };
  return {
    openMin: Number(m[1]) * 60 + Number(m[2]),
    closeMin: Number(m[3]) * 60 + Number(m[4]),
  };
};

const timeToMinutes = (hhmm) => {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};

const haversineKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const parseDurationMinutes = (durationStr = '60 phút') => {
  const s = String(durationStr || '').toLowerCase();
  const num = parseInt(s, 10);
  if (s.includes('đêm')) return 60;
  if (s.includes('giờ')) return (Number.isFinite(num) ? num : 1) * 60;
  return Number.isFinite(num) && num > 0 ? num : 60;
};

const calculateBookingEstimateServer = (service, pets = []) => {
  const basePrice = Number(service?.price) || 180000;
  const baseDuration = parseDurationMinutes(service?.duration || '60 phút');
  const list = pets.length > 0 ? pets : [{ type: 'cat', weightKg: 4 }];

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

const getNowDate = () => (state.nowOverride ? new Date(state.nowOverride) : new Date());

const getTodayIso = () => {
  const d = getNowDate();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getSpaSlotsForDate = (spa, dateStr) => {
  const { openMin, closeMin } = parseWorkingHours(spa.openTime);
  const now = getNowDate();
  const todayStr = getTodayIso();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const capacity = Number(spa.slotCapacity) || 1;
  const forceFullToday = dateStr === todayStr && spa.hasSlotsToday === false;

  return STANDARD_SLOTS.map((time) => {
    const mins = timeToMinutes(time);
    const inHours = mins !== null && mins >= openMin && mins + 60 <= closeMin;
    const isPast =
      dateStr < todayStr || (dateStr === todayStr && mins !== null && mins <= nowMinutes);
    let bookedCount = 0;
    for (const b of state.bookings.values()) {
      if (
        b.spaId === spa.id &&
        b.bookingDate === dateStr &&
        b.bookingTime === time &&
        b.status !== 'CANCELLED'
      ) {
        bookedCount += 1;
      }
    }
    const isBooked = forceFullToday || bookedCount >= capacity;
    const endHour = String(Math.floor((mins + 60) / 60)).padStart(2, '0');
    const endMin = String((mins + 60) % 60).padStart(2, '0');
    const available =
      Boolean(spa.isOpen) && Boolean(spa.acceptingBookings) && inHours && !isPast && !isBooked;

    return {
      time,
      label: `${time} - ${endHour}:${endMin}`,
      inWorkingHours: inHours,
      isPast,
      isBooked,
      bookedCount,
      remainingCapacity: available ? Math.max(0, capacity - bookedCount) : 0,
      available,
    };
  }).filter((s) => s.inWorkingHours);
};

// Mutable state with atomic transaction lock + Supabase Cloud persistence
let state = createFreshState();
let lockChain = Promise.resolve();
let sandboxMode = false; // switches to true only when /api/test/reset is called by Playwright/Postman
let supabaseHydrated = false;

const mapDbRowToProduct = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category || 'food',
  petType: row.pet_type || 'all',
  price: Number(row.price) || 0,
  originalPrice: row.original_price ? Number(row.original_price) : null,
  rating: Number(row.rating) || 5.0,
  reviewCount: Number(row.review_count) || 0,
  stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
  image:
    row.image_url ||
    'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
  brand: row.brand || 'Petosory',
  shopName: row.shop_name || 'Petosory Flagship Store',
  isHidden: Boolean(row.is_hidden),
  isDeleted: false,
  moderationStatus: row.moderation_status || 'APPROVED',
});

const mapProductToDbRow = (p) => ({
  id: p.id,
  name: p.name,
  category: p.category || 'food',
  pet_type: p.petType || 'all',
  brand: p.brand || 'Petosory',
  price: Number(p.price) || 0,
  original_price: p.originalPrice ? Number(p.originalPrice) : null,
  stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
  rating: Number(p.rating) || 5.0,
  review_count: Number(p.reviewCount) || 0,
  image_url: p.image || '',
  is_hidden: Boolean(p.isHidden),
  moderation_status: p.moderationStatus || 'APPROVED',
  updated_at: new Date().toISOString(),
});

const mapDbRowToOrder = (row) => ({
  id: row.id,
  shopName: row.shop_name || 'Petosory Flagship Store',
  customerId: row.customer_id || null,
  customerEmail: row.customer_email || null,
  orderDate: row.order_date,
  status: row.status || 'PENDING',
  subtotal: Number(row.subtotal) || 0,
  shippingFee: Number(row.shipping_fee) || 0,
  discountAmount: Number(row.discount_amount) || 0,
  totalAmount: Number(row.total_amount) || 0,
  paymentMethod: row.payment_method || 'COD',
  paymentStatus: row.payment_status || 'Chưa thanh toán (COD)',
  receiver: row.receiver || {},
  items: Array.isArray(row.items) ? row.items : [],
  timeline: Array.isArray(row.timeline) ? row.timeline : [],
  cancelReason: row.cancel_reason || null,
  createdAt: row.created_at || new Date().toISOString(),
});

const mapOrderToDbRow = (o) => ({
  id: o.id,
  shop_name: o.shopName || 'Petosory Flagship Store',
  customer_id: o.customerId ? String(o.customerId) : null,
  customer_email: o.customerEmail ? String(o.customerEmail).trim().toLowerCase() : null,
  order_date: o.orderDate || formatNowVi(),
  status: o.status || 'PENDING',
  subtotal: Number(o.subtotal) || 0,
  shipping_fee: Number(o.shippingFee) || 0,
  discount_amount: Number(o.discountAmount) || 0,
  total_amount: Number(o.totalAmount) || 0,
  payment_method: o.paymentMethod || 'COD',
  payment_status: o.paymentStatus || 'Chưa thanh toán (COD)',
  receiver: o.receiver || {},
  items: Array.isArray(o.items) ? o.items : [],
  timeline: Array.isArray(o.timeline) ? o.timeline : [],
  cancel_reason: o.cancelReason || null,
  updated_at: new Date().toISOString(),
});

async function safeSupabaseUpsert(table, payload) {
  let current = { ...payload };
  for (let attempt = 0; attempt < 12; attempt++) {
    const { error } = await supabase.from(table).upsert(current, { onConflict: 'id' });
    if (!error) return { ok: true };
    const msg = error.message || '';
    const match =
      msg.match(/Could not find the '([^']+)' column/i) ||
      msg.match(/column "([^"]+)" of relation/i);
    if (match && match[1] && current[match[1]] !== undefined) {
      delete current[match[1]];
      continue;
    }
    return { ok: false, error: msg };
  }
  return { ok: false, error: 'Too many missing columns' };
}

async function persistProductToSupabase(product) {
  if (!supabase || sandboxMode || !product?.id) return;
  try {
    const res = await safeSupabaseUpsert('products', mapProductToDbRow(product));
    if (!res.ok) console.warn('[Supabase products upsert warning]:', res.error);
  } catch (err) {
    console.warn('[Supabase products upsert skipped]:', err?.message || err);
  }
}

async function persistOrderToSupabase(order) {
  if (!supabase || sandboxMode || !order?.id) return;
  try {
    const res = await safeSupabaseUpsert('orders', mapOrderToDbRow(order));
    if (!res.ok) console.warn('[Supabase orders upsert warning]:', res.error);
  } catch (err) {
    console.warn('[Supabase orders upsert skipped]:', err?.message || err);
  }
}

async function hydrateFromSupabase() {
  if (!supabase) return;
  try {
    const [{ data: prodRows, error: prodErr }, { data: ordRows, error: ordErr }] =
      await Promise.all([
        supabase.from('products').select('*'),
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
      ]);

    if (!prodErr && Array.isArray(prodRows)) {
      if (prodRows.length > 0) {
        prodRows.forEach((row) => {
          const prev = state.products.get(row.id) || {};
          state.products.set(row.id, { ...prev, ...mapDbRowToProduct(row) });
        });
      } else {
        // Auto-seed initial products into public.products if table exists & is empty
        await Promise.all(
          Array.from(state.products.values()).map((p) => persistProductToSupabase(p))
        );
      }
      supabaseHydrated = true;
    } else if (prodErr) {
      console.warn(
        '[Supabase products load warning — hãy chạy supabase_products.sql nếu chưa tạo bảng]:',
        prodErr.message
      );
    }

    if (!ordErr && Array.isArray(ordRows)) {
      ordRows.forEach((row) => {
        if (row?.id) state.orders.set(row.id, mapDbRowToOrder(row));
      });
      supabaseHydrated = true;
    } else if (ordErr) {
      console.warn('[Supabase orders load warning]:', ordErr.message);
    }

    console.log(
      `[Petosory Checkout API] Supabase hydrated: ${state.products.size} products, ${state.orders.size} orders`
    );
  } catch (err) {
    console.warn('[Supabase hydrate skipped]:', err?.message || err);
  }
}

function getDefaultGalleryExtras(category) {
  if (category === 'vet') {
    return [
      'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=800&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=800&auto=format&fit=crop&q=80',
    ];
  }
  return [
    'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=800&auto=format&fit=crop&q=80',
  ];
}

function buildDefaultGallery(spa) {
  if (Array.isArray(spa.gallery) && spa.gallery.length > 0) return spa.gallery;
  return [spa.image].filter(Boolean);
}

function buildSeedReviewsForSpa() {
  return [];
}

function computeReviewStats(spa, reviews = []) {
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((r) => {
    const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
    if (star >= 1 && star <= 5) distribution[star] += 1;
  });
  return {
    spaId: spa.id,
    rating: Number(spa.rating) || 0,
    reviewCount: Number(spa.reviewCount) || reviews.length,
    distribution,
    reviews,
  };
}

function createFreshState() {
  const spasMap = new Map();
  const spaReviewsMap = new Map();
  for (const s of REAL_HANOI_PET_PLACES) {
    const cloned = {
      ...structuredClone(s),
      isOpen: s.isOpen !== false,
      acceptingBookings: s.acceptingBookings !== false,
      slotCapacity: Number(s.slotCapacity) || 1,
      gallery: buildDefaultGallery(s),
      services: (s.services || []).map((srv, idx) => ({
        ...srv,
        featured: srv.featured !== undefined ? Boolean(srv.featured) : idx < 2,
      })),
    };
    spasMap.set(s.id, cloned);
    spaReviewsMap.set(s.id, buildSeedReviewsForSpa(cloned));
  }
  return {
    products: new Map(SEED_PRODUCTS.map((p) => [p.id, structuredClone(p)])),
    vouchers: new Map(SEED_VOUCHERS.map((v) => [v.code, structuredClone(v)])),
    users: new Map(SEED_USERS.map((u) => [u.id, structuredClone(u)])),
    addresses: new Map(SEED_ADDRESSES.map((a) => [a.id, structuredClone(a)])),
    pets: new Map(SEED_PETS.map((p) => [p.id, structuredClone(p)])),
    spas: spasMap,
    spaReviews: spaReviewsMap,
    bookings: new Map(),
    bookingIdempotency: new Map(),
    loginAttempts: new Map(),
    authOtps: new Map(),
    nowOverride: null,
    orders: new Map(),
    idempotency: new Map(),
    returns: new Map(),
    returnNotifications: [],
    returnIdempotency: new Map(),
    returnPolicy: {
      enabled: true,
      windowDays: 7,
      returnAddress: 'Số 142 Hoàng Cầu, P. Ô Chợ Dừa, Q. Đống Đa, Hà Nội (Kho Petosory)',
      policyNote:
        'Sản phẩm còn nguyên tem mác, chưa qua sử dụng hoặc có ảnh/video mở hộp chứng minh lỗi từ Shop/vận chuyển.',
    },
  };
}

const NON_RETURNABLE_CATEGORIES = new Set([
  'fresh_food',
  'opened_medicine',
  'spa_service',
  'fresh',
  'medicine_opened',
]);
const ALLOWED_ATTACHMENT_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
  '.mov',
]);
const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENTS_COUNT = 5;
const MAX_RETURN_DETAIL_LEN = 1000;

const RETURN_STATUS_LABELS = {
  PENDING_APPROVAL: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
  RECEIVED: 'Đã nhận hàng hoàn',
  REFUNDED: 'Hoàn tiền thành công',
};

function isStaffOrAdminUser(user) {
  const r = String(user?.role || '').toLowerCase();
  return r === 'admin' || r === 'shop_owner' || r === 'staff';
}

function isOrderItemNonReturnable(orderItem, dbProd) {
  if (orderItem?.nonReturnable || dbProd?.nonReturnable) return true;
  const cat = String(orderItem?.category || dbProd?.category || '').toLowerCase();
  return NON_RETURNABLE_CATEGORIES.has(cat);
}

function validateReturnAttachmentsServer(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) {
    return {
      valid: false,
      code: 'MISSING_EVIDENCE',
      message: 'Vui lòng tải lên ít nhất 1 ảnh hoặc video bằng chứng.',
    };
  }
  if (attachments.length > MAX_ATTACHMENTS_COUNT) {
    return {
      valid: false,
      code: 'TOO_MANY_ATTACHMENTS',
      message: `Chỉ được tải lên tối đa ${MAX_ATTACHMENTS_COUNT} tệp ảnh/video bằng chứng.`,
    };
  }
  const sanitized = [];
  for (const file of attachments) {
    if (!file || typeof file !== 'object') {
      return { valid: false, code: 'INVALID_ATTACHMENT', message: 'Tệp đính kèm không hợp lệ.' };
    }
    const name = sanitizeText(file.name || '', 160);
    const extMatch = name.toLowerCase().match(/(\.[a-z0-9]+)$/);
    const ext = extMatch ? extMatch[1] : '';
    const mime = String(file.type || '').trim().toLowerCase();
    const size = Number(file.size);

    if (!ext || !ALLOWED_ATTACHMENT_EXTS.has(ext)) {
      return {
        valid: false,
        code: 'INVALID_FILE_TYPE',
        message: `Định dạng tệp "${name || 'không xác định'}" không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP, GIF) hoặc video (MP4, WEBM, MOV).`,
      };
    }
    if (mime && !ALLOWED_ATTACHMENT_MIMES.has(mime)) {
      return {
        valid: false,
        code: 'INVALID_FILE_TYPE',
        message: `Định dạng MIME "${mime}" không hợp lệ. Chỉ chấp nhận ảnh hoặc video.`,
      };
    }
    if (!Number.isFinite(size) || size <= 0) {
      return {
        valid: false,
        code: 'INVALID_FILE_SIZE',
        message: `Dung lượng tệp "${name}" không hợp lệ.`,
      };
    }
    if (size > MAX_ATTACHMENT_BYTES) {
      return {
        valid: false,
        code: 'FILE_TOO_LARGE',
        message: `Tệp "${name}" vượt quá dung lượng tối đa 20MB.`,
      };
    }
    const url = typeof file.url === 'string' && file.url.length <= 2 * 1024 * 1024 ? file.url : '';
    sanitized.push({
      id: `att-${crypto.randomInt(100000, 999999)}`,
      name,
      type: mime || (ext === '.mp4' || ext === '.webm' || ext === '.mov' ? 'video/mp4' : 'image/jpeg'),
      size: Math.floor(size),
      url,
    });
  }
  return { valid: true, sanitized };
}

function getActiveReturnedQtyMap(orderId) {
  const map = new Map();
  const activeStatuses = new Set(['PENDING_APPROVAL', 'APPROVED', 'RECEIVED', 'REFUNDED']);
  for (const ret of state.returns.values()) {
    if (ret.orderId !== orderId || !activeStatuses.has(ret.status)) continue;
    for (const it of ret.items || []) {
      map.set(it.productId, (map.get(it.productId) || 0) + Number(it.quantity || 0));
    }
  }
  return map;
}

function calculateAuthoritativeRefundServer(order, resolvedItems) {
  const subtotal =
    Number(order.subtotal) > 0
      ? Number(order.subtotal)
      : (order.items || []).reduce(
          (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 0),
          0
        );
  const discountAmount = Math.min(subtotal, Math.max(0, Number(order.discountAmount) || 0));
  const paidMerchandise = Math.max(0, subtotal - discountAmount);
  const orderTotalCap = Math.max(0, Number(order.totalAmount) || paidMerchandise);

  let alreadyRefunded = 0;
  for (const ret of state.returns.values()) {
    if (ret.orderId === order.id && ret.status === 'REFUNDED') {
      alreadyRefunded += Number(ret.refundAmount) || 0;
    }
  }

  const returnedGross = resolvedItems.reduce(
    (sum, it) => sum + Number(it.unitPrice) * Number(it.quantity),
    0
  );
  const discountShare =
    subtotal > 0 ? Math.min(returnedGross, Math.round((returnedGross / subtotal) * discountAmount)) : 0;
  const netRefund = Math.max(0, returnedGross - discountShare);
  const maxRemaining = Math.max(0, Math.min(paidMerchandise, orderTotalCap) - alreadyRefunded);
  const refundAmount = Math.min(netRefund, maxRemaining);

  const totalOrderedUnits = (order.items || []).reduce((s, i) => s + (Number(i.quantity) || 0), 0);
  const returnedUnits = resolvedItems.reduce((s, i) => s + (Number(i.quantity) || 0), 0);

  return {
    subtotal,
    discountAmount,
    shippingFee: Number(order.shippingFee) || 0,
    paidMerchandise,
    returnedGross,
    discountShare,
    refundAmount,
    isFullReturn: returnedUnits >= totalOrderedUnits,
  };
}

function pushReturnNotification({ targetRole = null, targetUserId = null, returnId, orderId, title, message, type = 'RETURN_EVENT' }) {
  state.returnNotifications.unshift({
    id: `notif-${Date.now()}-${crypto.randomInt(1000, 9999)}`,
    targetRole,
    targetUserId,
    returnId,
    orderId,
    title,
    message,
    type,
    read: false,
    createdAt: new Date().toISOString(),
    createdAtVi: formatNowVi(),
  });
}

function getReturnsForOrder(orderId) {
  return Array.from(state.returns.values())
    .filter((r) => r.orderId === orderId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/**
 * Serializes critical DB mutations (stock deduction, voucher usage, idempotency commit)
 * so concurrent requests arriving at the same millisecond never oversell or double-create.
 */
function withTransactionLock(fn) {
  const next = lockChain.then(() => fn());
  lockChain = next.catch(() => {});
  return next;
}

const formatNowVi = () => {
  const now = new Date();
  return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
};

const sanitizeText = (val, maxLen = 300) => {
  const str = String(val ?? '')
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/\bon\w+\s*=/gi, '')
    .trim();
  return str.slice(0, maxLen);
};

const isValidVnPhone = (phone) => {
  const clean = String(phone || '').replace(/[\s.-]/g, '');
  return /^(0|\+?84)(3|5|7|8|9)\d{8}$/.test(clean);
};

const calculateShippingFee = (regionId, subtotal) => {
  const region = SHIPPING_REGIONS[regionId] || SHIPPING_REGIONS.hanoi_inner;
  if (subtotal <= 0) return 0;
  if (region.freeThreshold !== null && subtotal >= region.freeThreshold) return 0;
  return region.fee;
};

const validateVoucherLogic = (code, subtotal, userEmail = '') => {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { valid: true, discount: 0, voucher: null };

  const voucher = state.vouchers.get(clean);
  if (!voucher) {
    return {
      valid: false,
      code: 'VOUCHER_INVALID',
      message: `Mã giảm giá "${clean}" không tồn tại.`,
    };
  }
  if (!voucher.isActive) {
    return {
      valid: false,
      code: 'VOUCHER_INACTIVE',
      message: `Mã giảm giá "${clean}" hiện đang tạm ngưng.`,
    };
  }
  const now = Date.now();
  if (voucher.startsAt && new Date(voucher.startsAt).getTime() > now) {
    return {
      valid: false,
      code: 'VOUCHER_NOT_STARTED',
      message: `Mã giảm giá "${clean}" chưa đến thời gian hiệu lực.`,
    };
  }
  if (voucher.expiresAt && new Date(voucher.expiresAt).getTime() < now) {
    return {
      valid: false,
      code: 'VOUCHER_EXPIRED',
      message: `Mã giảm giá "${clean}" đã hết hạn sử dụng.`,
    };
  }
  if (
    voucher.assignedEmail &&
    String(userEmail || '').trim().toLowerCase() !== voucher.assignedEmail.toLowerCase()
  ) {
    return {
      valid: false,
      code: 'VOUCHER_FORBIDDEN',
      message: `Mã giảm giá "${clean}" chỉ dành riêng cho tài khoản khác.`,
    };
  }
  if (voucher.usageLimit > 0 && voucher.usedCount >= voucher.usageLimit) {
    return {
      valid: false,
      code: 'VOUCHER_EXHAUSTED',
      message: `Mã giảm giá "${clean}" đã hết lượt sử dụng.`,
    };
  }
  if (subtotal < (voucher.minOrderValue || 0)) {
    return {
      valid: false,
      code: 'VOUCHER_MIN_ORDER',
      message: `Mã "${clean}" chỉ áp dụng cho đơn từ ${voucher.minOrderValue.toLocaleString('vi-VN')}₫.`,
    };
  }

  const discount =
    voucher.type === 'percent'
      ? Math.min(voucher.maxDiscount || Infinity, Math.round((subtotal * voucher.value) / 100))
      : voucher.value;

  return { valid: true, discount: Math.min(discount, subtotal), voucher };
};

const authenticateRequest = (req) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Vui lòng đăng nhập để thực hiện thao tác này.',
    };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token === 'expired-token' || token.startsWith('expired')) {
    return {
      ok: false,
      status: 401,
      code: 'TOKEN_EXPIRED',
      message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  // Match known user by token
  for (const u of state.users.values()) {
    if (u.token === token) {
      if (u.banned) {
        return {
          ok: false,
          status: 403,
          code: 'ACCOUNT_BANNED',
          message: 'Tài khoản của bạn đã bị khóa. Không thể đặt hàng.',
        };
      }
      return { ok: true, user: u };
    }
  }

  // Accept Supabase or custom signed-in tokens if header carries x-user-email / x-user-id
  const emailHeader = String(req.headers['x-user-email'] || '').trim().toLowerCase();
  const idHeader = String(req.headers['x-user-id'] || '').trim();
  if (emailHeader) {
    for (const u of state.users.values()) {
      if (u.email.toLowerCase() === emailHeader) {
        if (u.banned) {
          return {
            ok: false,
            status: 403,
            code: 'ACCOUNT_BANNED',
            message: 'Tài khoản của bạn đã bị khóa. Không thể đặt hàng.',
          };
        }
        return { ok: true, user: u };
      }
    }
    return {
      ok: true,
      user: {
        id: idHeader || `usr-${crypto.createHash('md5').update(emailHeader).digest('hex').slice(0, 8)}`,
        email: emailHeader,
        fullName: emailHeader.split('@')[0],
        role: 'customer',
        banned: false,
      },
    };
  }

  return {
    ok: false,
    status: 401,
    code: 'TOKEN_INVALID',
    message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
  };
};

const sendJson = (res, statusCode, payload) => {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, Idempotency-Key, x-user-email, x-user-id',
  });
  res.end(JSON.stringify(payload));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 6 * 1024 * 1024) {
        reject(new Error('Payload quá lớn'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON không hợp lệ'));
      }
    });
    req.on('error', reject);
  });

const restoreOrderReservations = (order) => {
  if (!order || !order.reservedStock || order.stockRestored) return;
  for (const item of order.items || []) {
    const prod = state.products.get(item.id);
    if (prod) {
      prod.stock += Number(item.quantity) || 0;
    }
  }
  if (order.voucherCode) {
    const v = state.vouchers.get(order.voucherCode);
    if (v && v.usedCount > 0) v.usedCount -= 1;
  }
  order.stockRestored = true;
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization, Idempotency-Key, x-user-email, x-user-id',
    });
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;

  try {
    // Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'petosory-checkout-api',
        port: PORT,
        supabaseConnected: Boolean(supabase),
        supabaseHydrated,
        sandboxMode,
        productsCount: state.products.size,
        ordersCount: state.orders.size,
      });
    }

    // Exit test sandbox & reload live Supabase data
    if (req.method === 'POST' && pathname === '/api/test/exit-sandbox') {
      await withTransactionLock(async () => {
        sandboxMode = false;
        state = createFreshState();
        await hydrateFromSupabase();
      });
      return sendJson(res, 200, {
        ok: true,
        sandboxMode: false,
        message: 'Đã quay lại chế độ đồng bộ thật với Supabase PostgreSQL',
      });
    }

    // Shipping regions catalog
    if (req.method === 'GET' && pathname === '/api/shipping-regions') {
      return sendJson(res, 200, Object.values(SHIPPING_REGIONS));
    }

    // Test fixture reset endpoint (switches to isolated in-memory sandbox so Playwright/Postman never pollute Supabase)
    if (req.method === 'POST' && pathname === '/api/test/reset') {
      const body = await readBody(req);
      await withTransactionLock(async () => {
        sandboxMode = true;
        state = createFreshState();
        if (body.productOverrides && typeof body.productOverrides === 'object') {
          for (const [prodId, patch] of Object.entries(body.productOverrides)) {
            const p = state.products.get(prodId);
            if (p) Object.assign(p, patch);
          }
        }
        if (body.voucherOverrides && typeof body.voucherOverrides === 'object') {
          for (const [code, patch] of Object.entries(body.voucherOverrides)) {
            const v = state.vouchers.get(code.toUpperCase());
            if (v) Object.assign(v, patch);
          }
        }
        if (body.userOverrides && typeof body.userOverrides === 'object') {
          for (const [uid, patch] of Object.entries(body.userOverrides)) {
            const u = state.users.get(uid);
            if (u) Object.assign(u, patch);
          }
        }
        if (body.spaOverrides && typeof body.spaOverrides === 'object') {
          for (const [sid, patch] of Object.entries(body.spaOverrides)) {
            const s = state.spas.get(sid);
            if (s) Object.assign(s, patch);
          }
        }
        if (Array.isArray(body.seedBookings)) {
          for (const b of body.seedBookings) {
            if (b?.id) state.bookings.set(b.id, structuredClone(b));
          }
        }
        if (Array.isArray(body.seedOrders)) {
          for (const o of body.seedOrders) {
            if (!o?.id) continue;
            const cloned = structuredClone(o);
            const items = Array.isArray(cloned.items) ? cloned.items : [];
            const calcSubtotal = items.reduce(
              (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
              0
            );
            cloned.subtotal = cloned.subtotal !== undefined ? Number(cloned.subtotal) : calcSubtotal;
            cloned.shippingFee = cloned.shippingFee !== undefined ? Number(cloned.shippingFee) : 0;
            cloned.discountAmount =
              cloned.discountAmount !== undefined ? Number(cloned.discountAmount) : 0;
            cloned.totalAmount =
              cloned.totalAmount !== undefined
                ? Number(cloned.totalAmount)
                : Math.max(0, cloned.subtotal + cloned.shippingFee - cloned.discountAmount);
            cloned.paymentMethod = cloned.paymentMethod || 'COD';
            cloned.paymentStatus =
              cloned.paymentStatus ||
              (cloned.status === 'DELIVERED'
                ? cloned.paymentMethod === 'COD'
                  ? 'Đã thanh toán (COD)'
                  : `Đã thanh toán Online (${cloned.paymentMethod})`
                : 'Chưa thanh toán (COD)');
            cloned.receiver = cloned.receiver || {
              fullName: 'Nguyễn Thị Hương',
              phone: '0912345678',
              address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
              note: '',
            };
            cloned.orderDate = cloned.orderDate || formatNowVi();
            cloned.createdAt = cloned.createdAt || new Date().toISOString();
            cloned.timeline = Array.isArray(cloned.timeline)
              ? cloned.timeline
              : [{ status: 'Đặt hàng thành công', time: cloned.orderDate, done: true }];
            state.orders.set(cloned.id, cloned);
          }
        }
        if (Array.isArray(body.seedReturns)) {
          for (const r of body.seedReturns) {
            if (r?.id) state.returns.set(r.id, structuredClone(r));
          }
        }
        if (body.returnPolicyOverride && typeof body.returnPolicyOverride === 'object') {
          Object.assign(state.returnPolicy, body.returnPolicyOverride);
        }
        if (body.nowIso) {
          state.nowOverride = body.nowIso;
        }
      });
      return sendJson(res, 200, { ok: true, message: 'Đã reset dữ liệu kiểm thử' });
    }

    // ==================== AUTH ENDPOINTS (RG01-RG09, LG01-LG08) ====================

    // POST /api/auth/register
    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readBody(req);

      // Strict primitive string type checks (blocks NoSQL object injection like { $ne: "" })
      if (
        (body.fullName !== undefined && typeof body.fullName !== 'string') ||
        (body.email !== undefined && typeof body.email !== 'string') ||
        (body.phone !== undefined && typeof body.phone !== 'string') ||
        (body.password !== undefined && typeof body.password !== 'string') ||
        (body.confirmPassword !== undefined && typeof body.confirmPassword !== 'string')
      ) {
        return sendJson(res, 400, {
          code: 'VALIDATION_ERROR',
          message: 'Dữ liệu đầu vào không hợp lệ.',
        });
      }

      const rawFullName = body.fullName ?? '';
      const rawEmail = body.email ?? '';
      const rawPhone = body.phone ?? '';
      const rawPassword = body.password ?? '';
      const rawConfirm = body.confirmPassword;
      const acceptedTerms = body.acceptedTerms;

      // RG09: Auto-trim whitespace & lowercase email
      const fullName = rawFullName.trim();
      const email = rawEmail.trim().toLowerCase();
      const phone = normalizePhoneServer(rawPhone);

      const errors = {};

      // RG01 & RG07: Full name validation + XSS / special char protection
      if (!fullName) {
        errors.fullName = 'Vui lòng nhập họ và tên.';
      } else if (/<[^>]*>|script|javascript:|on\w+=/i.test(rawFullName) || !isValidHumanNameServer(fullName)) {
        errors.fullName =
          'Họ và tên chỉ được chứa chữ cái, khoảng trắng và dấu cơ bản (không chứa ký tự đặc biệt, emoji hoặc thẻ HTML).';
      }

      // RG01 & RG02: Email format
      if (!email) {
        errors.email = 'Vui lòng nhập địa chỉ email.';
      } else if (!isValidEmailServer(email)) {
        errors.email = 'Địa chỉ email không hợp lệ.';
      }

      // RG01 & RG02: Phone format
      if (!phone) {
        errors.phone = 'Vui lòng nhập số điện thoại.';
      } else if (!isValidVnPhone(phone)) {
        errors.phone = 'Số điện thoại không hợp lệ (gồm 10 chữ số đầu 03/05/07/08/09).';
      }

      // RG01, RG04 & RG05: Password strength + length cap (8-128) + no whitespace-only
      const passErr = validatePasswordPolicyServer(rawPassword);
      if (passErr) {
        errors.password = passErr;
      }

      // RG01 & RG06: Confirm password strict match
      if (rawConfirm === undefined || rawConfirm === '') {
        errors.confirmPassword = 'Vui lòng xác nhận lại mật khẩu.';
      } else if (rawPassword !== rawConfirm) {
        errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
      }

      // RG08: Terms of Service agreement required
      if (acceptedTerms !== true) {
        errors.terms = 'Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật trước khi tiếp tục.';
      }

      if (Object.keys(errors).length > 0) {
        return sendJson(res, 400, {
          code: 'VALIDATION_ERROR',
          message: Object.values(errors)[0],
          errors,
        });
      }

      const txResult = await withTransactionLock(async () => {
        // RG03: Duplicate Email (case-insensitive) or Phone check
        for (const existing of state.users.values()) {
          if (existing.email && existing.email.toLowerCase() === email) {
            return {
              status: 409,
              body: {
                code: 'EMAIL_ALREADY_EXISTS',
                field: 'email',
                message: 'Email này đã được sử dụng. Vui lòng dùng email khác hoặc chuyển sang Đăng nhập.',
              },
            };
          }
          if (existing.phone && normalizePhoneServer(existing.phone) === phone) {
            return {
              status: 409,
              body: {
                code: 'PHONE_ALREADY_EXISTS',
                field: 'phone',
                message: 'Số điện thoại này đã được đăng ký cho tài khoản khác.',
              },
            };
          }
        }

        const userId = 'usr-' + crypto.randomInt(100000, 999999);
        const token = 'jwt-petosory-' + crypto.randomBytes(16).toString('hex');
        const otp = String(crypto.randomInt(100000, 999999));

        const newUser = {
          id: userId,
          email,
          phone,
          fullName: sanitizeText(fullName, 80),
          role: 'customer',
          token,
          passwordHash: hashPassword(rawPassword),
          verified: false,
          banned: false,
          pets: [],
          createdAt: new Date().toISOString(),
        };

        state.users.set(userId, newUser);
        state.authOtps.set(email, { code: otp, expiresAt: Date.now() + 10 * 60 * 1000, userId });

        return {
          status: 201,
          body: {
            user: stripSensitiveUser(newUser),
            email,
            requiresVerification: true,
            sandboxMode,
            message: `Đăng ký thành công! Mã xác thực OTP đã được gửi tới ${email}.`,
          },
        };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/auth/verify-otp
    if (req.method === 'POST' && pathname === '/api/auth/verify-otp') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const otp = String(body.otp || '').trim();
      const rec = state.authOtps.get(email);
      if (!rec || rec.code !== otp || Date.now() > rec.expiresAt) {
        return sendJson(res, 400, {
          code: 'INVALID_OTP',
          message: 'Mã OTP không chính xác hoặc đã hết hạn.',
        });
      }
      const user = state.users.get(rec.userId);
      if (!user) return sendJson(res, 404, { code: 'USER_NOT_FOUND', message: 'Không tìm thấy tài khoản.' });
      user.verified = true;
      state.authOtps.delete(email);
      return sendJson(res, 200, { token: user.token, user: stripSensitiveUser(user) });
    }

    // POST /api/auth/login (LG01-LG07)
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);

      // LG06: Guard against NoSQL/JSON object payloads (e.g. { "$ne": "" }) without crashing 500
      const rawIdentifier = body.identifier ?? body.email ?? '';
      const rawPassword = body.password ?? '';
      if (typeof rawIdentifier !== 'string' || typeof rawPassword !== 'string') {
        return sendJson(res, 400, {
          code: 'INVALID_CREDENTIALS',
          message: 'Email/SĐT hoặc mật khẩu không chính xác.',
        });
      }

      const identifier = rawIdentifier.trim();
      const errors = {};
      if (!identifier) errors.identifier = 'Vui lòng nhập email hoặc số điện thoại.';
      if (!rawPassword) errors.password = 'Vui lòng nhập mật khẩu.';
      if (Object.keys(errors).length > 0) {
        return sendJson(res, 400, {
          code: 'VALIDATION_ERROR',
          message: Object.values(errors)[0],
          errors,
        });
      }

      if (identifier.length > 150 || rawPassword.length > 128) {
        return sendJson(res, 400, {
          code: 'INVALID_CREDENTIALS',
          message: 'Email/SĐT hoặc mật khẩu không chính xác.',
        });
      }

      // LG07: Brute-force rate limiter (5 failed attempts -> 15 min temporary lockout, 429)
      const MAX_FAILED_ATTEMPTS = 5;
      const LOCKOUT_MS = 15 * 60 * 1000;
      const attemptKey = identifier.toLowerCase();
      const nowMs = Date.now();
      const attemptRec = state.loginAttempts.get(attemptKey);
      if (attemptRec && attemptRec.lockedUntil && nowMs < attemptRec.lockedUntil) {
        const retryAfterSeconds = Math.ceil((attemptRec.lockedUntil - nowMs) / 1000);
        return sendJson(res, 429, {
          code: 'RATE_LIMITED',
          locked: true,
          retryAfterSeconds,
          message:
            'Bạn đã nhập sai mật khẩu quá 5 lần liên tiếp. Tài khoản tạm khóa 15 phút để bảo vệ an toàn (hoặc yêu cầu xác minh bảo mật).',
        });
      }

      const recordFailedAttempt = () => {
        const prev = state.loginAttempts.get(attemptKey);
        const count = prev && nowMs - prev.firstAt < LOCKOUT_MS ? prev.count + 1 : 1;
        const firstAt = prev && nowMs - prev.firstAt < LOCKOUT_MS ? prev.firstAt : nowMs;
        const lockedUntil = count >= MAX_FAILED_ATTEMPTS ? nowMs + LOCKOUT_MS : null;
        state.loginAttempts.set(attemptKey, { count, firstAt, lockedUntil });
        return { count, lockedUntil };
      };

      // LG06: Detect SQLi/XSS payloads cleanly — treat as failed auth with generic error, never 500
      const hasInjectionChars = /['";<>]|--\s|\/\*|\*\//.test(identifier);
      const isEmail = !hasInjectionChars && isValidEmailServer(identifier);
      const isPhone = !hasInjectionChars && isValidVnPhone(identifier);

      if (hasInjectionChars) {
        const resAttempt = recordFailedAttempt();
        if (resAttempt.lockedUntil) {
          return sendJson(res, 429, {
            code: 'RATE_LIMITED',
            locked: true,
            retryAfterSeconds: 900,
            message:
              'Bạn đã nhập sai mật khẩu quá 5 lần liên tiếp. Tài khoản tạm khóa 15 phút để bảo vệ an toàn.',
          });
        }
        return sendJson(res, 401, {
          code: 'INVALID_CREDENTIALS',
          message: 'Email/SĐT hoặc mật khẩu không chính xác.',
        });
      }

      // LG02: Clearly invalid format (neither valid email nor valid VN phone)
      if (!isEmail && !isPhone) {
        return sendJson(res, 400, {
          code: 'INVALID_IDENTIFIER_FORMAT',
          errors: { identifier: 'Định dạng email hoặc số điện thoại không hợp lệ.' },
          message: 'Định dạng email hoặc số điện thoại không hợp lệ.',
        });
      }

      // Parameterized in-memory lookup (zero SQL concatenation)
      const normalizedEmail = isEmail ? identifier.toLowerCase() : null;
      const normalizedPhone = isPhone ? normalizePhoneServer(identifier) : null;
      let matchedUser = null;
      for (const u of state.users.values()) {
        if (normalizedEmail && u.email && u.email.toLowerCase() === normalizedEmail) {
          matchedUser = u;
          break;
        }
        if (normalizedPhone && u.phone && normalizePhoneServer(u.phone) === normalizedPhone) {
          matchedUser = u;
          break;
        }
      }

      // LG04 & LG03: Anti-enumeration generic error if user not found OR wrong password
      if (!matchedUser || !verifyPassword(rawPassword, matchedUser.passwordHash)) {
        const resAttempt = recordFailedAttempt();
        if (resAttempt.lockedUntil) {
          return sendJson(res, 429, {
            code: 'RATE_LIMITED',
            locked: true,
            retryAfterSeconds: 900,
            attemptsRemaining: 0,
            message:
              'Bạn đã nhập sai mật khẩu quá 5 lần liên tiếp. Tài khoản tạm khóa 15 phút để bảo vệ an toàn.',
          });
        }
        return sendJson(res, 401, {
          code: 'INVALID_CREDENTIALS',
          attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - resAttempt.count),
          message: 'Email/SĐT hoặc mật khẩu không chính xác.',
        });
      }

      // LG05: Account status checks (banned or unverified)
      if (matchedUser.banned) {
        return sendJson(res, 403, {
          code: 'ACCOUNT_BANNED',
          message: 'Tài khoản của bạn đã bị khóa do vi phạm chính sách. Vui lòng liên hệ hỗ trợ Petosory.',
        });
      }
      if (matchedUser.verified === false) {
        return sendJson(res, 403, {
          code: 'ACCOUNT_UNVERIFIED',
          message: 'Tài khoản chưa được xác thực Email/OTP. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản.',
        });
      }

      // Clear failed login attempts on success
      state.loginAttempts.delete(attemptKey);
      return sendJson(res, 200, {
        token: matchedUser.token,
        user: stripSensitiveUser(matchedUser),
      });
    }

    // ==================== MAP & SPA/VET BOOKING ENDPOINTS ====================

    // GET /api/spas (FL01-FL05, MP07)
    if (req.method === 'GET' && pathname === '/api/spas') {
      const latParam = url.searchParams.get('lat');
      const lngParam = url.searchParams.get('lng');
      const userLat = latParam !== null && latParam !== '' ? Number(latParam) : 21.0182;
      const userLng = lngParam !== null && lngParam !== '' ? Number(lngParam) : 105.8245;
      const radiusKmParam = url.searchParams.get('radiusKm');
      const radiusKm =
        radiusKmParam !== null && radiusKmParam !== '' ? Number(radiusKmParam) : null;
      const type = String(url.searchParams.get('type') || 'all').toLowerCase();
      const openOnly =
        url.searchParams.get('openOnly') === 'true' || url.searchParams.get('openOnly') === '1';
      const hasSlotsTodayOnly =
        url.searchParams.get('hasSlotsToday') === 'true' ||
        url.searchParams.get('hasSlotsToday') === '1';
      const minRating = Number(url.searchParams.get('minRating') || 0);
      const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
      const sort = String(url.searchParams.get('sort') || 'distance').toLowerCase();
      const dateStr = url.searchParams.get('date') || getTodayIso();

      let list = Array.from(state.spas.values()).map((spa) => {
        const distanceKm = Number(haversineKm(userLat, userLng, spa.lat, spa.lng).toFixed(2));
        const slotsToday = getSpaSlotsForDate(spa, dateStr);
        const availableSlotsCount = slotsToday.filter((s) => s.available).length;
        return {
          ...spa,
          distanceKm,
          distanceText:
            distanceKm < 1 ? `Cách ${Math.round(distanceKm * 1000)}m` : `Cách ${distanceKm.toFixed(1)}km`,
          hasSlotsToday: spa.hasSlotsToday === false ? false : availableSlotsCount > 0,
          availableSlotsCount,
        };
      });

      if (radiusKm !== null && Number.isFinite(radiusKm)) {
        list = list.filter((s) => s.distanceKm <= radiusKm);
      }
      if (type === 'spa' || type === 'vet') {
        list = list.filter((s) => s.category === type);
      }
      if (openOnly) {
        list = list.filter((s) => s.isOpen && s.acceptingBookings);
      }
      if (hasSlotsTodayOnly) {
        list = list.filter((s) => s.hasSlotsToday);
      }
      if (minRating > 0) {
        list = list.filter((s) => Number(s.rating || 0) >= minRating);
      }
      if (q) {
        list = list.filter(
          (s) =>
            String(s.name || '').toLowerCase().includes(q) ||
            String(s.address || '').toLowerCase().includes(q) ||
            String(s.district || '').toLowerCase().includes(q) ||
            (Array.isArray(s.services) &&
              s.services.some((srv) => String(srv.name || '').toLowerCase().includes(q)))
        );
      }

      if (sort === 'rating') {
        list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || a.distanceKm - b.distanceKm);
      } else {
        list.sort((a, b) => a.distanceKm - b.distanceKm);
      }

      return sendJson(res, 200, {
        items: list,
        total: list.length,
        emptyMessage:
          list.length === 0 ? 'Chưa có tiệm spa hoặc thú y nào trong phạm vi này' : null,
      });
    }

    // GET /api/spas/:id/slots?date=YYYY-MM-DD (BK04)
    const spaSlotsMatch = pathname.match(/^\/api\/spas\/([^/]+)\/slots$/);
    if (req.method === 'GET' && spaSlotsMatch) {
      const spaId = decodeURIComponent(spaSlotsMatch[1]);
      const spa = state.spas.get(spaId);
      if (!spa) return sendJson(res, 404, { code: 'SPA_NOT_FOUND', message: 'Không tìm thấy cơ sở Spa/Thú y' });
      const dateStr = url.searchParams.get('date') || getTodayIso();
      const slots = getSpaSlotsForDate(spa, dateStr);
      return sendJson(res, 200, {
        spaId: spa.id,
        spaName: spa.name,
        date: dateStr,
        isOpen: Boolean(spa.isOpen),
        acceptingBookings: Boolean(spa.acceptingBookings),
        openTime: spa.openTime,
        slots,
      });
    }

    // POST /api/spas (Register new Spa/Vet by SPA_OWNER)
    if (req.method === 'POST' && pathname === '/api/spas') {
      const body = await readBody(req);
      const created = await withTransactionLock(async () => {
        const id = body.id ? String(body.id) : `spa-owner-${Date.now().toString().slice(-6)}`;
        const category = body.category === 'vet' ? 'vet' : 'spa';
        const rawGallery = Array.isArray(body.gallery)
          ? body.gallery.filter((u) => typeof u === 'string' && u.trim()).slice(0, 6)
          : [];
        const coverImg =
          (typeof body.image === 'string' && body.image.trim()) ||
          rawGallery[0] ||
          getDefaultGalleryExtras(category)[0];
        const newSpa = {
          id,
          name: sanitizeText(body.name || 'Cơ sở Pet Spa mới', 140),
          category,
          city: 'hanoi',
          district: sanitizeText(body.district || 'Đống Đa', 60),
          address: sanitizeText(body.address || 'Hà Nội', 240),
          phone: sanitizeText(body.phone || '0988 123 456', 40),
          lat: Number(body.lat) || 21.0182,
          lng: Number(body.lng) || 105.8245,
          rating: Number(body.rating) || 0,
          reviewCount: Number(body.reviewCount) || 0,
          openTime: sanitizeText(body.openTime || '08:00 - 20:30', 40),
          tag: sanitizeText(body.tag || (category === 'vet' ? 'Phòng khám thú y uy tín' : 'Pet Spa & Grooming'), 100),
          description: sanitizeText(body.description || '', 800),
          image: coverImg,
          gallery: rawGallery.length > 0 ? Array.from(new Set([coverImg, ...rawGallery])) : [coverImg],
          isOpen: body.isOpen !== false,
          acceptingBookings: body.acceptingBookings !== false,
          slotCapacity: Math.max(1, Number(body.slotCapacity) || 1),
          isRealPlace: true,
          verified: true,
          approvalStatus: 'APPROVED',
          services:
            Array.isArray(body.services) && body.services.length > 0
              ? body.services.map((s) => ({
                  name: sanitizeText(s.name, 120),
                  price: Math.max(0, Number(s.price) || 0),
                  duration: sanitizeText(s.duration || '60 phút', 30),
                  featured: Boolean(s.featured),
                }))
              : [
                  { name: 'Tắm spa sục ozon & Sấy tạo kiểu', price: 180000, duration: '60 phút', featured: true },
                ],
        };
        state.spas.set(id, newSpa);
        if (!state.spaReviews.has(id)) {
          state.spaReviews.set(id, []);
        }
        if (!sandboxMode && supabase) {
          await safeSupabaseUpsert('spas', {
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
          });
        }
        return newSpa;
      });
      return sendJson(res, 201, created);
    }

    // GET & POST /api/spas/:id/reviews (Customer Ratings & Reviews for Spa Detail Panel)
    const spaReviewsMatch = pathname.match(/^\/api\/spas\/([^/]+)\/reviews$/);
    if (spaReviewsMatch) {
      const spaId = decodeURIComponent(spaReviewsMatch[1]);
      const spa = state.spas.get(spaId);
      if (!spa) return sendJson(res, 404, { code: 'SPA_NOT_FOUND', message: 'Không tìm thấy cơ sở Spa/Thú y' });

      if (req.method === 'GET') {
        const reviews = state.spaReviews.get(spaId) || [];
        return sendJson(res, 200, computeReviewStats(spa, reviews));
      }

      if (req.method === 'POST') {
        const auth = authenticateRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
        const body = await readBody(req);
        const ratingNum = Number(body.rating);
        const cleanComment = sanitizeText(body.comment || '', 500);
        const cleanPetName = sanitizeText(body.petName || '', 60);

        if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
          return sendJson(res, 400, {
            code: 'INVALID_RATING',
            message: 'Vui lòng chọn số sao đánh giá từ 1 đến 5.',
          });
        }
        if (cleanComment.length < 5) {
          return sendJson(res, 400, {
            code: 'INVALID_COMMENT',
            message: 'Vui lòng viết nhận xét tối thiểu 5 ký tự để chia sẻ trải nghiệm thực tế.',
          });
        }

        const result = await withTransactionLock(async () => {
          const list = state.spaReviews.get(spaId) || [];
          const newReview = {
            id: `rev-${Date.now()}-${crypto.randomInt(100, 999)}`,
            spaId,
            userId: auth.user.id,
            authorName: sanitizeText(body.authorName || auth.user.fullName || 'Khách hàng Petosory', 80),
            petName: cleanPetName || 'Khách hàng đã trải nghiệm',
            rating: ratingNum,
            comment: cleanComment,
            createdAt: new Date().toISOString(),
            verifiedVisit: true,
          };
          list.unshift(newReview);
          state.spaReviews.set(spaId, list);

          // Recalculate exact average strictly from real submitted reviews
          const sumStars = list.reduce((sum, item) => sum + Number(item.rating || 0), 0);
          spa.reviewCount = list.length;
          spa.rating = list.length > 0 ? Number((sumStars / list.length).toFixed(1)) : 0;

          return {
            review: newReview,
            ...computeReviewStats(spa, list),
          };
        });

        return sendJson(res, 201, result);
      }
    }

    // GET & PATCH /api/spas/:id (CC03 + Full Spa Owner Detail Setup)
    const spaMatch = pathname.match(/^\/api\/spas\/([^/]+)$/);
    if (spaMatch) {
      const spaId = decodeURIComponent(spaMatch[1]);
      const spa = state.spas.get(spaId);
      if (!spa) return sendJson(res, 404, { code: 'SPA_NOT_FOUND', message: 'Không tìm thấy cơ sở Spa/Thú y' });
      if (req.method === 'GET') {
        const reviews = state.spaReviews.get(spaId) || [];
        return sendJson(res, 200, {
          ...spa,
          gallery: buildDefaultGallery(spa),
          reviews,
        });
      }
      if (req.method === 'PATCH') {
        const body = await readBody(req);
        await withTransactionLock(async () => {
          if (body.isOpen !== undefined) spa.isOpen = Boolean(body.isOpen);
          if (body.acceptingBookings !== undefined) spa.acceptingBookings = Boolean(body.acceptingBookings);
          if (body.openTime !== undefined) spa.openTime = sanitizeText(body.openTime, 40);
          if (body.slotCapacity !== undefined) spa.slotCapacity = Math.max(1, Number(body.slotCapacity) || 1);
          if (body.hasSlotsToday !== undefined) spa.hasSlotsToday = Boolean(body.hasSlotsToday);
          if (body.name !== undefined && String(body.name).trim()) spa.name = sanitizeText(body.name, 140);
          if (body.category === 'spa' || body.category === 'vet') spa.category = body.category;
          if (body.address !== undefined && String(body.address).trim()) spa.address = sanitizeText(body.address, 240);
          if (body.district !== undefined && String(body.district).trim()) spa.district = sanitizeText(body.district, 60);
          if (body.phone !== undefined) spa.phone = sanitizeText(body.phone, 40);
          if (body.tag !== undefined) spa.tag = sanitizeText(body.tag, 120);
          if (body.description !== undefined) spa.description = sanitizeText(body.description, 800);
          if (body.lat !== undefined && Number.isFinite(Number(body.lat))) spa.lat = Number(body.lat);
          if (body.lng !== undefined && Number.isFinite(Number(body.lng))) spa.lng = Number(body.lng);
          if (typeof body.image === 'string' && body.image.trim()) spa.image = body.image.trim();
          if (Array.isArray(body.gallery)) {
            const cleanGallery = body.gallery
              .filter((u) => typeof u === 'string' && u.trim())
              .map((u) => u.trim())
              .slice(0, 6);
            if (cleanGallery.length > 0) {
              spa.gallery = cleanGallery;
              if (!body.image) spa.image = cleanGallery[0];
            }
          }
          if (Array.isArray(body.services) && body.services.length > 0) {
            spa.services = body.services
              .filter((s) => s && String(s.name || '').trim())
              .map((s) => ({
                name: sanitizeText(s.name, 120),
                price: Math.max(0, Number(s.price) || 0),
                duration: sanitizeText(s.duration || '60 phút', 30),
                featured: Boolean(s.featured),
              }));
          }
          if (!sandboxMode && supabase) {
            await safeSupabaseUpsert('spas', {
              id: spa.id,
              name: spa.name,
              address: spa.address,
              city: spa.city || 'hanoi',
              phone: spa.phone || '',
              lat: spa.lat,
              lng: spa.lng,
              rating: spa.rating,
              review_count: spa.reviewCount,
              open_time: spa.openTime,
              image_url: spa.image,
            });
          }
        });
        return sendJson(res, 200, { ...spa, gallery: buildDefaultGallery(spa) });
      }
    }

    // GET /api/pets (BK03)
    if (req.method === 'GET' && pathname === '/api/pets') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const pets = Array.from(state.pets.values()).filter((p) => p.userId === auth.user.id);
      return sendJson(res, 200, pets);
    }

    // GET /api/bookings
    if (req.method === 'GET' && pathname === '/api/bookings') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      let list = Array.from(state.bookings.values());
      if (auth.user.role !== 'admin' && auth.user.role !== 'spa_owner') {
        list = list.filter(
          (b) => b.userId === auth.user.id || (b.customerEmail && b.customerEmail === auth.user.email)
        );
      }
      list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return sendJson(res, 200, list);
    }

    // GET /api/bookings/:id (SC02)
    const bookingGetMatch = pathname.match(/^\/api\/bookings\/([^/]+)$/);
    if (req.method === 'GET' && bookingGetMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const booking = state.bookings.get(decodeURIComponent(bookingGetMatch[1]));
      if (!booking) return sendJson(res, 404, { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn' });
      if (booking.userId !== auth.user.id && auth.user.role !== 'admin' && auth.user.role !== 'spa_owner') {
        return sendJson(res, 403, { code: 'FORBIDDEN_BOOKING', message: 'Không có quyền truy cập lịch hẹn của tài khoản khác.' });
      }
      return sendJson(res, 200, booking);
    }

    // POST /api/bookings — AUTHORITATIVE ATOMIC SPA/VET BOOKING (BK01-BK07, CC01-CC03, SC01-SC04)
    if (req.method === 'POST' && pathname === '/api/bookings') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const authedUser = auth.user;
      const body = await readBody(req);

      // SC02: IDOR guard on userId
      if (body.userId && String(body.userId) !== String(authedUser.id)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_USER_MISMATCH',
          message: 'Không được phép đặt lịch dưới ID tài khoản khác.',
        });
      }

      // BK06: Required fields check
      const fieldErrors = {};
      const spaId = String(body.spaId || '').trim();
      const serviceName = String(body.serviceName || '').trim();
      const bookingDate = String(body.bookingDate || '').trim();
      const bookingTime = String(body.bookingTime || '').trim();
      if (!spaId) fieldErrors.spa = 'Vui lòng chọn cơ sở Spa hoặc Thú y.';
      if (!serviceName) fieldErrors.service = 'Vui lòng chọn dịch vụ chăm sóc/khám.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) fieldErrors.date = 'Vui lòng chọn ngày hẹn hợp lệ.';
      if (!/^\d{2}:\d{2}$/.test(bookingTime)) fieldErrors.slot = 'Vui lòng chọn khung giờ trống.';

      // Resolve & verify pets ownership (BK03 + SC02)
      const requestedPetIds = Array.isArray(body.petIds)
        ? body.petIds.filter(Boolean).map(String)
        : body.petId
        ? [String(body.petId)]
        : [];
      const resolvedPets = [];

      for (const pid of requestedPetIds) {
        const dbPet = state.pets.get(pid);
        if (!dbPet) {
          return sendJson(res, 404, {
            code: 'PET_NOT_FOUND',
            message: `Không tìm thấy hồ sơ thú cưng (${pid}).`,
          });
        }
        if (dbPet.userId !== authedUser.id && authedUser.role !== 'admin') {
          return sendJson(res, 403, {
            code: 'FORBIDDEN_PET',
            message: 'Không được phép đặt lịch bằng hồ sơ thú cưng thuộc tài khoản khác.',
          });
        }
        resolvedPets.push(dbPet);
      }

      if (resolvedPets.length === 0) {
        if (Array.isArray(body.pets) && body.pets.length > 0) {
          for (const p of body.pets) {
            if (p?.id && state.pets.has(String(p.id))) {
              const dbPet = state.pets.get(String(p.id));
              if (dbPet.userId !== authedUser.id && authedUser.role !== 'admin') {
                return sendJson(res, 403, {
                  code: 'FORBIDDEN_PET',
                  message: 'Không được phép đặt lịch bằng hồ sơ thú cưng thuộc tài khoản khác.',
                });
              }
              resolvedPets.push(dbPet);
            } else if (p?.name) {
              resolvedPets.push({
                id: p.id || null,
                name: sanitizeText(p.name, 60),
                type: p.type === 'dog' ? 'dog' : 'cat',
                weightKg: Number(p.weightKg) || 4,
              });
            }
          }
        } else if (body.petName && String(body.petName).trim()) {
          resolvedPets.push({
            id: null,
            name: sanitizeText(body.petName, 60),
            type: body.petType === 'dog' ? 'dog' : 'cat',
            weightKg: Number(body.petWeightKg) || 4,
          });
        }
      }

      if (resolvedPets.length === 0) {
        fieldErrors.pet = 'Vui lòng chọn ít nhất 1 thú cưng.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        return sendJson(res, 400, {
          code: 'VALIDATION_ERROR',
          message: 'Vui lòng điền đầy đủ thông tin đặt lịch bắt buộc.',
          errors: fieldErrors,
        });
      }

      const spa = state.spas.get(spaId);
      if (!spa) {
        return sendJson(res, 404, { code: 'SPA_NOT_FOUND', message: 'Không tìm thấy cơ sở Spa/Thú y.' });
      }

      // BK05: Service area / booking radius guard
      if (body.userLat !== undefined && body.userLng !== undefined && body.userLat !== null && body.userLng !== null) {
        const distKm = haversineKm(Number(body.userLat), Number(body.userLng), spa.lat, spa.lng);
        if (!Number.isFinite(distKm) || distKm > MAX_BOOKING_RADIUS_KM) {
          return sendJson(res, 400, {
            code: 'OUT_OF_SERVICE_RANGE',
            distanceKm: Number.isFinite(distKm) ? Number(distKm.toFixed(1)) : null,
            maxRadiusKm: MAX_BOOKING_RADIUS_KM,
            message: `Địa điểm "${spa.name}" cách bạn ${
              Number.isFinite(distKm) ? distKm.toFixed(1) : '?'
            }km, nằm ngoài phạm vi đặt lịch cho phép (${MAX_BOOKING_RADIUS_KM}km).`,
          });
        }
      }

      const idempotencyKey = String(
        req.headers['idempotency-key'] || body.idempotencyKey || ''
      ).trim();

      const txResult = await withTransactionLock(async () => {
        if (body.simulateLatencyMs) {
          await new Promise((r) => setTimeout(r, Math.min(300, Number(body.simulateLatencyMs) || 0)));
        }

        // CC02 & SC01: Idempotency deduplication
        if (idempotencyKey && state.bookingIdempotency.has(idempotencyKey)) {
          const cached = state.bookingIdempotency.get(idempotencyKey);
          return { status: 200, body: { ...cached, deduplicated: true } };
        }

        const liveSpa = state.spas.get(spaId);
        // CC03: Re-check latest facility open / accepting status
        if (!liveSpa.isOpen || !liveSpa.acceptingBookings) {
          return {
            status: 409,
            body: {
              code: 'SPA_UNAVAILABLE',
              message: `Cơ sở "${liveSpa.name}" hiện đã tạm ngưng nhận lịch hoặc đóng cửa. Vui lòng chọn cơ sở khác.`,
            },
          };
        }

        // CC03: Re-check latest working hours
        const { openMin, closeMin } = parseWorkingHours(liveSpa.openTime);
        const slotMin = timeToMinutes(bookingTime);
        if (slotMin === null || slotMin < openMin || slotMin + 60 > closeMin) {
          return {
            status: 409,
            body: {
              code: 'OUTSIDE_WORKING_HOURS',
              openTime: liveSpa.openTime,
              message: `Khung giờ ${bookingTime} nằm ngoài giờ làm việc hiện tại (${liveSpa.openTime}) của cơ sở.`,
            },
          };
        }

        // BK04: Past slot check
        const todayStr = getTodayIso();
        const now = getNowDate();
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        if (bookingDate < todayStr || (bookingDate === todayStr && slotMin <= nowMinutes)) {
          return {
            status: 400,
            body: {
              code: 'SLOT_PAST',
              message: `Khung giờ ${bookingTime} ngày ${bookingDate} đã qua. Vui lòng chọn khung giờ khác.`,
            },
          };
        }

        // CC01 & BK04: Atomic slot capacity check
        let activeCount = 0;
        for (const existing of state.bookings.values()) {
          if (
            existing.spaId === liveSpa.id &&
            existing.bookingDate === bookingDate &&
            existing.bookingTime === bookingTime &&
            existing.status !== 'CANCELLED'
          ) {
            activeCount += 1;
          }
        }
        const capacity = Number(liveSpa.slotCapacity) || 1;
        if ((bookingDate === todayStr && liveSpa.hasSlotsToday === false) || activeCount >= capacity) {
          return {
            status: 409,
            body: {
              code: 'SLOT_FULL',
              message: `Khung giờ ${bookingTime} ngày ${bookingDate} vừa được đặt hết chỗ. Vui lòng chọn khung giờ khác.`,
            },
          };
        }

        // BK07 & BK03: Authoritative server-side price & duration calculation
        const matchedService =
          (liveSpa.services || []).find((s) => s.name === serviceName) ||
          liveSpa.services?.[0] || { name: serviceName, price: 180000, duration: '60 phút' };
        const estimate = calculateBookingEstimateServer(matchedService, resolvedPets);

        // SC04: Sanitize note & cap at 500 chars
        const cleanNote = sanitizeText(body.note || '', 500);
        const contactName = sanitizeText(body.contactName || authedUser.fullName, 100);
        const contactPhone = sanitizeText(body.contactPhone || '0912345678', 30);

        const bookingId = 'BK-' + crypto.randomInt(100000, 999999);
        const nowIso = new Date().toISOString();

        const newBooking = {
          id: bookingId,
          userId: authedUser.id,
          customerEmail: authedUser.email,
          spaId: liveSpa.id,
          spaName: liveSpa.name,
          spaCategory: liveSpa.category || 'spa',
          spaAddress: liveSpa.address,
          spaPhone: liveSpa.phone || '1900 6868',
          serviceName: matchedService.name,
          price: estimate.price,
          estimatedDurationMinutes: estimate.estimatedDurationMinutes,
          pricingBreakdown: estimate.breakdown,
          petIds: resolvedPets.map((p) => p.id).filter(Boolean),
          pets: resolvedPets.map((p) => ({
            id: p.id,
            name: p.name,
            type: p.type,
            weightKg: p.weightKg,
          })),
          petName: resolvedPets.map((p) => p.name).join(', '),
          petType: resolvedPets[0]?.type || 'cat',
          bookingDate,
          bookingTime,
          contactName,
          contactPhone,
          note: cleanNote,
          status: 'PENDING',
          createdAt: nowIso,
          history: [
            {
              action: 'CREATED',
              date: bookingDate,
              time: bookingTime,
              at: nowIso,
              summary: `Tạo lịch hẹn lúc ${bookingTime} ngày ${bookingDate}`,
            },
          ],
        };

        state.bookings.set(bookingId, newBooking);
        if (idempotencyKey) {
          state.bookingIdempotency.set(idempotencyKey, newBooking);
        }

        if (!sandboxMode && supabase) {
          await safeSupabaseUpsert('spa_bookings', {
            id: newBooking.id,
            spa_id: newBooking.spaId,
            spa_name: newBooking.spaName,
            spa_address: newBooking.spaAddress,
            spa_phone: newBooking.spaPhone,
            service_name: newBooking.serviceName,
            price: newBooking.price,
            pet_name: newBooking.petName,
            pet_type: newBooking.petType,
            booking_date: newBooking.bookingDate,
            booking_time: newBooking.bookingTime,
            contact_name: newBooking.contactName,
            contact_phone: newBooking.contactPhone,
            note: newBooking.note,
            status: newBooking.status,
            created_at: newBooking.createdAt,
          });
        }

        return { status: 201, body: newBooking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // PATCH /api/bookings/:id/reschedule (RS01, RS02, SC02)
    const rescheduleMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/reschedule$/);
    if (req.method === 'PATCH' && rescheduleMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const bookingId = decodeURIComponent(rescheduleMatch[1]);
      const body = await readBody(req);

      const txResult = await withTransactionLock(async () => {
        const booking = state.bookings.get(bookingId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.userId !== auth.user.id && auth.user.role !== 'admin') {
          return {
            status: 403,
            body: { code: 'FORBIDDEN_BOOKING', message: 'Không có quyền đổi lịch của tài khoản khác.' },
          };
        }
        if (booking.status === 'CANCELLED') {
          return { status: 400, body: { code: 'BOOKING_CANCELLED', message: 'Không thể đổi lịch đã bị hủy.' } };
        }

        const newDate = String(body.bookingDate || '').trim();
        const newTime = String(body.bookingTime || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !/^\d{2}:\d{2}$/.test(newTime)) {
          return { status: 400, body: { code: 'VALIDATION_ERROR', message: 'Ngày hoặc khung giờ mới không hợp lệ.' } };
        }

        const spa = state.spas.get(booking.spaId);
        if (!spa || !spa.isOpen || !spa.acceptingBookings) {
          return { status: 409, body: { code: 'SPA_UNAVAILABLE', message: 'Cơ sở hiện không nhận đặt lịch.' } };
        }

        const { openMin, closeMin } = parseWorkingHours(spa.openTime);
        const slotMin = timeToMinutes(newTime);
        if (slotMin === null || slotMin < openMin || slotMin + 60 > closeMin) {
          return {
            status: 409,
            body: { code: 'OUTSIDE_WORKING_HOURS', message: `Khung giờ ${newTime} ngoài giờ làm việc (${spa.openTime}).` },
          };
        }

        const todayStr = getTodayIso();
        const now = getNowDate();
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        if (newDate < todayStr || (newDate === todayStr && slotMin <= nowMinutes)) {
          return { status: 400, body: { code: 'SLOT_PAST', message: 'Khung giờ mới đã qua.' } };
        }

        let activeCount = 0;
        for (const other of state.bookings.values()) {
          if (
            other.id !== booking.id &&
            other.spaId === booking.spaId &&
            other.bookingDate === newDate &&
            other.bookingTime === newTime &&
            other.status !== 'CANCELLED'
          ) {
            activeCount += 1;
          }
        }
        const capacity = Number(spa.slotCapacity) || 1;
        if (activeCount >= capacity) {
          return {
            status: 409,
            body: {
              code: 'SLOT_FULL',
              message: `Khung giờ ${newTime} ngày ${newDate} đã hết chỗ. Khung giờ cũ (${booking.bookingTime} ngày ${booking.bookingDate}) vẫn được giữ nguyên.`,
            },
          };
        }

        const oldDate = booking.bookingDate;
        const oldTime = booking.bookingTime;
        const nowIso = new Date().toISOString();
        booking.bookingDate = newDate;
        booking.bookingTime = newTime;
        booking.rescheduledAt = nowIso;
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: 'RESCHEDULED',
          fromDate: oldDate,
          fromTime: oldTime,
          toDate: newDate,
          toTime: newTime,
          at: nowIso,
          summary: `Đổi lịch từ ${oldTime} (${oldDate}) sang ${newTime} (${newDate})`,
        });

        return { status: 200, body: booking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/bookings/:id/cancel (CN01, CN02, SC02)
    const cancelBookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
    if (req.method === 'POST' && cancelBookingMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const bookingId = decodeURIComponent(cancelBookingMatch[1]);
      const body = await readBody(req);

      const txResult = await withTransactionLock(async () => {
        const booking = state.bookings.get(bookingId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.userId !== auth.user.id && auth.user.role !== 'admin') {
          return {
            status: 403,
            body: { code: 'FORBIDDEN_BOOKING', message: 'Không có quyền hủy lịch hẹn của tài khoản khác.' },
          };
        }
        if (booking.status === 'CANCELLED') {
          return { status: 400, body: { code: 'ALREADY_CANCELLED', message: 'Lịch hẹn này đã bị hủy trước đó.' } };
        }

        const now = getNowDate();
        const apptTime = new Date(`${booking.bookingDate}T${booking.bookingTime}:00`);
        const hoursUntil = (apptTime.getTime() - now.getTime()) / (1000 * 60 * 60);
        const isLateCancel = hoursUntil < FREE_CANCEL_HOURS_BEFORE;
        const lateFee = isLateCancel ? Math.round(((booking.price || 0) * 0.2) / 1000) * 1000 : 0;
        const refundPolicy = isLateCancel
          ? `Hủy sát giờ (< ${FREE_CANCEL_HOURS_BEFORE}h trước giờ hẹn) — Áp dụng phí hủy trễ 20% (${lateFee.toLocaleString('vi-VN')}₫).`
          : `Hủy đúng hạn (trước ${FREE_CANCEL_HOURS_BEFORE}h) — Miễn phí hủy (0₫), hoàn 100% tiền cọc nếu có.`;

        if (isLateCancel && !body.confirmLateFee) {
          return {
            status: 409,
            body: {
              code: 'LATE_CANCEL_CONFIRM_REQUIRED',
              isLateCancel: true,
              hoursUntil: Number(hoursUntil.toFixed(1)),
              lateFee,
              refundPolicy,
              message: `Lịch hẹn chỉ còn dưới ${FREE_CANCEL_HOURS_BEFORE}h nữa. Hủy sát giờ áp dụng phí ${lateFee.toLocaleString('vi-VN')}₫ — vui lòng xác nhận đồng ý để tiếp tục.`,
            },
          };
        }

        const nowIso = new Date().toISOString();
        booking.status = 'CANCELLED';
        booking.cancelledAt = nowIso;
        booking.cancelReason = sanitizeText(body.reason || 'Khách hàng yêu cầu hủy lịch', 300);
        booking.cancelledBy = 'CUSTOMER';
        booking.isLateCancel = isLateCancel;
        booking.lateFee = lateFee;
        booking.refundPolicy = refundPolicy;
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: 'CANCELLED',
          isLateCancel,
          lateFee,
          at: nowIso,
          summary: isLateCancel
            ? `Hủy sát giờ (phí hủy trễ ${lateFee.toLocaleString('vi-VN')}₫)`
            : 'Hủy đúng hạn (miễn phí)',
        });

        return { status: 200, body: booking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // GET /api/products
    if (req.method === 'GET' && pathname === '/api/products') {
      const includeHidden = url.searchParams.get('includeHidden') === 'true';
      let list = Array.from(state.products.values());
      if (!includeHidden) {
        list = list.filter((p) => !p.isHidden && !p.isDeleted && p.moderationStatus !== 'VIOLATION');
      }
      return sendJson(res, 200, list);
    }

    // GET / PATCH /api/products/:id
    const prodMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
    if (prodMatch) {
      const prodId = decodeURIComponent(prodMatch[1]);
      const prod = state.products.get(prodId);
      if (!prod) return sendJson(res, 404, { code: 'NOT_FOUND', message: 'Không tìm thấy sản phẩm' });

      if (req.method === 'GET') {
        return sendJson(res, 200, prod);
      }

      if (req.method === 'PATCH') {
        const body = await readBody(req);
        await withTransactionLock(async () => {
          if (body.price !== undefined) prod.price = Math.max(0, Number(body.price));
          if (body.stock !== undefined) prod.stock = Math.max(0, Math.floor(Number(body.stock)));
          if (body.isHidden !== undefined) prod.isHidden = Boolean(body.isHidden);
          if (body.isDeleted !== undefined) prod.isDeleted = Boolean(body.isDeleted);
          if (body.moderationStatus !== undefined) prod.moderationStatus = String(body.moderationStatus);
          await persistProductToSupabase(prod);
        });
        return sendJson(res, 200, prod);
      }
    }

    // GET /api/vouchers & POST /api/vouchers/validate
    if (req.method === 'GET' && pathname === '/api/vouchers') {
      return sendJson(res, 200, Array.from(state.vouchers.values()));
    }

    if (req.method === 'POST' && pathname === '/api/vouchers/validate') {
      const body = await readBody(req);
      const resCheck = validateVoucherLogic(
        body.code,
        Number(body.subtotal) || 0,
        body.userEmail || ''
      );
      if (!resCheck.valid) {
        return sendJson(res, 400, {
          valid: false,
          code: resCheck.code,
          message: resCheck.message,
        });
      }
      return sendJson(res, 200, {
        valid: true,
        discount: resCheck.discount,
        voucher: resCheck.voucher,
        message: `Áp dụng ${resCheck.voucher?.title || body.code} (-${resCheck.discount.toLocaleString('vi-VN')}₫) thành công!`,
      });
    }

    // GET /api/orders (supports optional ?customerEmail=... filter)
    if (req.method === 'GET' && pathname === '/api/orders') {
      const emailFilter = String(url.searchParams.get('customerEmail') || '').trim().toLowerCase();
      let list = Array.from(state.orders.values());
      if (emailFilter) {
        list = list.filter(
          (o) => String(o.customerEmail || '').trim().toLowerCase() === emailFilter
        );
      }
      list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return sendJson(res, 200, list);
    }

    // GET /api/orders/:id
    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
    if (req.method === 'GET' && orderMatch) {
      const order = state.orders.get(decodeURIComponent(orderMatch[1]));
      if (!order) return sendJson(res, 404, { code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng' });
      const activeQtyMap = getActiveReturnedQtyMap(order.id);
      const enrichedItems = (order.items || []).map((it) => {
        const dbProd = state.products.get(it.id);
        const nonReturnable = isOrderItemNonReturnable(it, dbProd);
        const alreadyRequestedQty = activeQtyMap.get(it.id) || 0;
        return {
          ...it,
          nonReturnable,
          nonReturnableReason:
            it.nonReturnableReason ||
            dbProd?.nonReturnableReason ||
            (nonReturnable ? 'Sản phẩm thuộc danh mục không hỗ trợ đổi trả' : null),
          alreadyRequestedQty,
          remainingReturnableQty: Math.max(0, (Number(it.quantity) || 0) - alreadyRequestedQty),
        };
      });
      return sendJson(res, 200, {
        ...order,
        items: enrichedItems,
        returns: getReturnsForOrder(order.id),
        returnPolicy: state.returnPolicy,
      });
    }

    // ==================== RETURN / REFUND ENDPOINTS (RT01 - RT26) ====================

    // GET / PUT /api/return-policy
    if (pathname === '/api/return-policy') {
      if (req.method === 'GET') {
        return sendJson(res, 200, state.returnPolicy);
      }
      if (req.method === 'PUT') {
        const auth = authenticateRequest(req);
        if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
        if (!isStaffOrAdminUser(auth.user)) {
          return sendJson(res, 403, {
            code: 'FORBIDDEN_ROLE',
            message: 'Chỉ Chủ Shop hoặc Quản trị viên mới được cập nhật chính sách đổi trả.',
          });
        }
        const body = await readBody(req);
        const windowDays = Math.max(0, Math.min(60, Math.floor(Number(body.windowDays ?? state.returnPolicy.windowDays))));
        state.returnPolicy = {
          ...state.returnPolicy,
          enabled: body.enabled !== false && windowDays > 0,
          windowDays,
          returnAddress: sanitizeText(body.returnAddress || state.returnPolicy.returnAddress, 240),
          policyNote: sanitizeText(body.policyNote || state.returnPolicy.policyNote, 400),
          updatedAt: formatNowVi(),
        };
        return sendJson(res, 200, state.returnPolicy);
      }
    }

    // GET /api/returns/notifications (RT12, RT13)
    if (req.method === 'GET' && pathname === '/api/returns/notifications') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const u = auth.user;
      const role = String(u.role || '').toLowerCase();
      const filtered = state.returnNotifications.filter((n) => {
        if (role === 'admin') return n.targetRole === 'admin';
        if (role === 'shop_owner' || role === 'staff') {
          return n.targetRole === 'shop_owner' || n.targetRole === 'staff';
        }
        return n.targetUserId === u.id;
      });
      return sendJson(res, 200, {
        items: filtered,
        unreadCount: filtered.filter((n) => !n.read).length,
      });
    }

    // GET /api/returns (RT12, RT24)
    if (req.method === 'GET' && pathname === '/api/returns') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const u = auth.user;
      const statusFilter = String(url.searchParams.get('status') || '').trim().toUpperCase();
      const orderIdFilter = String(url.searchParams.get('orderId') || '').trim();

      let list = Array.from(state.returns.values());
      if (!isStaffOrAdminUser(u)) {
        // RT24: Customers can ONLY see their own return requests
        list = list.filter((r) => r.customerId === u.id);
      }
      if (statusFilter && statusFilter !== 'ALL') {
        list = list.filter((r) => r.status === statusFilter);
      }
      if (orderIdFilter) {
        list = list.filter((r) => r.orderId === orderIdFilter);
      }
      list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return sendJson(res, 200, { items: list, total: list.length });
    }

    // POST /api/returns — Create return request (RT01-RT12, RT17, RT22, RT24, RT26)
    if (req.method === 'POST' && pathname === '/api/returns') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const authedUser = auth.user;
      const body = await readBody(req);
      const idempotencyKey = String(
        req.headers['idempotency-key'] || body.idempotencyKey || ''
      ).trim();

      const txResult = await withTransactionLock(async () => {
        if (body.simulateLatencyMs) {
          await new Promise((r) =>
            setTimeout(r, Math.min(250, Math.max(0, Number(body.simulateLatencyMs) || 0)))
          );
        }

        // RT17: Idempotency deduplication
        if (idempotencyKey && state.returnIdempotency.has(idempotencyKey)) {
          const cached = state.returnIdempotency.get(idempotencyKey);
          return { status: 200, body: { ...cached, deduplicated: true } };
        }

        const orderId = String(body.orderId || body.order_id || '').trim();
        if (!orderId) {
          return {
            status: 400,
            body: { code: 'VALIDATION_ERROR', message: 'Vui lòng cung cấp mã đơn hàng.' },
          };
        }

        const order = state.orders.get(orderId);
        if (!order) {
          return {
            status: 404,
            body: { code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng.' },
          };
        }

        // RT24: Cross-account IDOR protection
        if (String(order.customerId) !== String(authedUser.id)) {
          return {
            status: 403,
            body: {
              code: 'FORBIDDEN_ORDER_ACCESS',
              message: 'Bạn không có quyền gửi yêu cầu trả hàng cho đơn hàng của tài khoản khác.',
            },
          };
        }

        // RT03: Order status MUST be DELIVERED
        if (order.status !== 'DELIVERED') {
          return {
            status: 400,
            body: {
              code: 'INVALID_ORDER_STATUS',
              message:
                'Chỉ đơn hàng ở trạng thái Đã giao thành công mới được phép gửi yêu cầu trả hàng.',
            },
          };
        }

        // RT04: Return time window validation (e.g. 7 days from deliveredAt)
        const policy = state.returnPolicy;
        if (!policy.enabled || policy.windowDays <= 0) {
          return {
            status: 400,
            body: {
              code: 'RETURN_POLICY_DISABLED',
              message: 'Cửa hàng hiện không áp dụng chính sách đổi trả.',
            },
          };
        }
        const deliveredMs = order.deliveredAt
          ? new Date(order.deliveredAt).getTime()
          : new Date(order.createdAt || Date.now()).getTime();
        const nowMs = getNowDate().getTime();
        if (nowMs - deliveredMs > policy.windowDays * 24 * 60 * 60 * 1000) {
          return {
            status: 400,
            body: {
              code: 'RETURN_WINDOW_EXPIRED',
              message: `Đơn hàng đã quá thời hạn yêu cầu trả hàng (${policy.windowDays} ngày kể từ khi giao).`,
            },
          };
        }

        // RT07 & RT11: Validate reason & sanitize detail (strip XSS/HTML, cap 1000 chars)
        const fieldErrors = {};
        const reason = sanitizeText(body.reason || '', 200);
        if (!reason) {
          fieldErrors.reason = 'Vui lòng chọn lý do trả hàng.';
        }

        const rawDetail = typeof body.detail === 'string' ? body.detail : '';
        const sanitizedDetail = sanitizeText(rawDetail, MAX_RETURN_DETAIL_LEN);
        if (sanitizedDetail.length < 5) {
          fieldErrors.detail = 'Vui lòng nhập mô tả chi tiết (tối thiểu 5 ký tự).';
        }

        // RT07 & RT09: Evidence attachments validation
        const attCheck = validateReturnAttachmentsServer(body.attachments);
        if (!attCheck.valid) {
          fieldErrors.attachments = attCheck.message;
        }

        // RT10: COD bank refund account validation
        let bankInfo = null;
        if (String(order.paymentMethod || '').toUpperCase() === 'COD') {
          const rawBank = body.bankInfo || body.bank_info || {};
          const bankName = sanitizeText(rawBank.bankName || '', 100);
          const accountNumber = String(rawBank.accountNumber || '').replace(/\s+/g, '').trim();
          const accountHolder = sanitizeText(rawBank.accountHolder || '', 100);
          if (!bankName || bankName.length < 2) {
            fieldErrors.bankName = 'Vui lòng nhập tên ngân hàng nhận tiền hoàn.';
          }
          if (!/^\d{6,20}$/.test(accountNumber)) {
            fieldErrors.accountNumber = 'Số tài khoản ngân hàng không hợp lệ (gồm 6–20 chữ số).';
          }
          if (!accountHolder || accountHolder.length < 2) {
            fieldErrors.accountHolder = 'Vui lòng nhập tên chủ tài khoản ngân hàng.';
          }
          if (!fieldErrors.bankName && !fieldErrors.accountNumber && !fieldErrors.accountHolder) {
            bankInfo = { bankName, accountNumber, accountHolder };
          }
        }

        // Validate items list (RT02, RT05, RT06, RT07, RT08)
        if (!Array.isArray(body.items) || body.items.length === 0) {
          fieldErrors.items = 'Vui lòng chọn ít nhất 1 sản phẩm cần trả.';
        }

        if (Object.keys(fieldErrors).length > 0 && (!Array.isArray(body.items) || body.items.length === 0)) {
          return {
            status: 400,
            body: {
              code: attCheck.valid ? 'VALIDATION_ERROR' : attCheck.code,
              message: Object.values(fieldErrors)[0],
              errors: fieldErrors,
            },
          };
        }

        const activeQtyMap = getActiveReturnedQtyMap(order.id);
        const orderItemById = new Map((order.items || []).map((i) => [String(i.id), i]));
        const mergedReqByProd = new Map();

        for (const reqItem of body.items || []) {
          const pid = String(reqItem?.productId || reqItem?.id || '').trim();
          const rawQty = reqItem?.quantity;
          if (!pid || !orderItemById.has(pid)) {
            return {
              status: 400,
              body: {
                code: 'INVALID_ITEM',
                message: `Sản phẩm "${pid}" không nằm trong đơn hàng #${order.id}.`,
              },
            };
          }
          const qtyNum = Number(rawQty);
          // RT08: Reject 0, negative, non-numeric ("abc"), floats
          if (
            rawQty === '' ||
            rawQty === null ||
            rawQty === undefined ||
            typeof rawQty === 'boolean' ||
            !Number.isInteger(qtyNum) ||
            qtyNum < 1
          ) {
            return {
              status: 400,
              body: {
                code: 'INVALID_RETURN_QUANTITY',
                message: 'Số lượng trả hàng phải là số nguyên lớn hơn hoặc bằng 1.',
                errors: { items: 'Số lượng trả hàng phải là số nguyên dương (≥ 1).' },
              },
            };
          }
          mergedReqByProd.set(pid, (mergedReqByProd.get(pid) || 0) + qtyNum);
        }

        const resolvedReturnItems = [];
        for (const [pid, reqQty] of mergedReqByProd.entries()) {
          const orderItem = orderItemById.get(pid);
          const dbProd = state.products.get(pid);

          // RT06: Non-returnable product check
          if (isOrderItemNonReturnable(orderItem, dbProd)) {
            return {
              status: 400,
              body: {
                code: 'NON_RETURNABLE_ITEM',
                productId: pid,
                message: `Sản phẩm "${orderItem.name}" thuộc danh mục không hỗ trợ đổi trả.`,
              },
            };
          }

          // RT08: Exceeds ordered quantity
          if (reqQty > Number(orderItem.quantity)) {
            return {
              status: 400,
              body: {
                code: 'INVALID_RETURN_QUANTITY',
                productId: pid,
                message: `Số lượng trả (${reqQty}) vượt quá số lượng đã mua (${orderItem.quantity}) của sản phẩm "${orderItem.name}".`,
              },
            };
          }

          // RT05: Duplicate return request check against active PENDING/APPROVED/RECEIVED/REFUNDED requests
          const alreadyRequested = activeQtyMap.get(pid) || 0;
          const remaining = Math.max(0, Number(orderItem.quantity) - alreadyRequested);
          if (reqQty > remaining) {
            return {
              status: 409,
              body: {
                code: 'DUPLICATE_RETURN_REQUEST',
                productId: pid,
                remainingReturnableQty: remaining,
                message:
                  remaining === 0
                    ? `Sản phẩm "${orderItem.name}" đã có yêu cầu trả hàng đang chờ duyệt hoặc đã được xử lý.`
                    : `Sản phẩm "${orderItem.name}" chỉ còn tối đa ${remaining} sản phẩm có thể yêu cầu trả thêm.`,
              },
            };
          }

          // RT26: ALWAYS take unitPrice from the original DB order item, NEVER from client payload!
          resolvedReturnItems.push({
            productId: pid,
            name: orderItem.name,
            image: orderItem.image || dbProd?.image || '',
            unitPrice: Number(orderItem.price) || 0,
            orderedQuantity: Number(orderItem.quantity) || 0,
            quantity: reqQty,
          });
        }

        if (Object.keys(fieldErrors).length > 0) {
          return {
            status: 400,
            body: {
              code: attCheck.valid
                ? fieldErrors.bankName || fieldErrors.accountNumber || fieldErrors.accountHolder
                  ? 'INVALID_BANK_INFO'
                  : 'VALIDATION_ERROR'
                : attCheck.code,
              message: Object.values(fieldErrors)[0],
              errors: fieldErrors,
            },
          };
        }

        // RT02, RT22, RT26: Server-side authoritative refund calculation (ignores any client refund_amount!)
        const refundBreakdown = calculateAuthoritativeRefundServer(order, resolvedReturnItems);

        const returnId = 'RT-' + crypto.randomInt(100000, 999999);
        const nowIso = getNowDate().toISOString();
        const nowVi = formatNowVi();
        const returnRecord = {
          id: returnId,
          orderId: order.id,
          shopName: order.shopName || 'Petosory Flagship Store',
          customerId: authedUser.id,
          customerEmail: authedUser.email,
          customerName: authedUser.fullName || order.receiver?.fullName || 'Khách hàng',
          paymentMethod: order.paymentMethod,
          status: 'PENDING_APPROVAL',
          statusLabel: RETURN_STATUS_LABELS.PENDING_APPROVAL,
          reason,
          detail: sanitizedDetail,
          items: resolvedReturnItems,
          attachments: attCheck.sanitized,
          bankInfo,
          refundAmount: refundBreakdown.refundAmount,
          refundBreakdown,
          returnAddress: policy.returnAddress,
          processedBy: null,
          approvedBy: null,
          rejectedBy: null,
          rejectedReason: null,
          receivedBy: null,
          itemCondition: null,
          stockRestored: false,
          stockUpdated: false,
          refundedBy: null,
          refundMethod: null,
          receiptUrl: null,
          receiptName: null,
          createdAt: nowIso,
          createdAtVi: nowVi,
          updatedAt: nowIso,
          history: [
            {
              status: 'PENDING_APPROVAL',
              label: 'Khách hàng gửi yêu cầu trả hàng',
              actorName: authedUser.fullName || 'Khách hàng',
              actorRole: 'customer',
              time: nowVi,
            },
          ],
        };

        state.returns.set(returnId, returnRecord);
        if (idempotencyKey) {
          state.returnIdempotency.set(idempotencyKey, returnRecord);
        }

        // RT12: Simultaneous notification to BOTH Staff (shop_owner) and Admin
        const notifMsg = `Khách ${returnRecord.customerName} gửi yêu cầu trả hàng #${returnId} cho đơn #${order.id} (dự kiến hoàn ${returnRecord.refundAmount.toLocaleString('vi-VN')}₫).`;
        pushReturnNotification({
          targetRole: 'shop_owner',
          returnId,
          orderId: order.id,
          title: `Yêu cầu trả hàng mới #${returnId}`,
          message: notifMsg,
          type: 'NEW_RETURN_REQUEST',
        });
        pushReturnNotification({
          targetRole: 'admin',
          returnId,
          orderId: order.id,
          title: `Yêu cầu trả hàng mới #${returnId}`,
          message: notifMsg,
          type: 'NEW_RETURN_REQUEST',
        });

        return { status: 201, body: returnRecord };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // GET /api/returns/:id (RT24 IDOR protection)
    const singleReturnMatch = pathname.match(/^\/api\/returns\/([^/]+)$/);
    if (req.method === 'GET' && singleReturnMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const retId = decodeURIComponent(singleReturnMatch[1]);
      const ret = state.returns.get(retId);
      if (!ret) {
        return sendJson(res, 404, { code: 'RETURN_NOT_FOUND', message: 'Không tìm thấy yêu cầu trả hàng.' });
      }
      if (!isStaffOrAdminUser(auth.user) && String(ret.customerId) !== String(auth.user.id)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_RETURN_ACCESS',
          message: 'Bạn không có quyền xem yêu cầu trả hàng của tài khoản khác.',
        });
      }
      return sendJson(res, 200, ret);
    }

    // POST /api/returns/:id/approve (RT13, RT14, RT16, RT17, RT25)
    const approveReturnMatch = pathname.match(/^\/api\/returns\/([^/]+)\/approve$/);
    if (req.method === 'POST' && approveReturnMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ROLE',
          message: 'Bạn không có quyền duyệt yêu cầu trả hàng.',
        });
      }
      const retId = decodeURIComponent(approveReturnMatch[1]);
      const body = await readBody(req);
      const idempotencyKey = String(
        req.headers['idempotency-key'] || body.idempotencyKey || ''
      ).trim();

      const txResult = await withTransactionLock(async () => {
        if (body.simulateLatencyMs) {
          await new Promise((r) =>
            setTimeout(r, Math.min(250, Math.max(0, Number(body.simulateLatencyMs) || 0)))
          );
        }
        if (idempotencyKey && state.returnIdempotency.has(idempotencyKey)) {
          const cached = state.returnIdempotency.get(idempotencyKey);
          return { status: 200, body: { ...cached, deduplicated: true } };
        }
        const ret = state.returns.get(retId);
        if (!ret) {
          return { status: 404, body: { code: 'RETURN_NOT_FOUND', message: 'Không tìm thấy yêu cầu trả hàng.' } };
        }

        // RT14: Admin can override a Staff-rejected request if adminOverride=true; otherwise must be PENDING_APPROVAL
        const canAdminOverride =
          auth.user.role === 'admin' && ret.status === 'REJECTED' && Boolean(body.adminOverride);

        if (ret.status !== 'PENDING_APPROVAL' && !canAdminOverride) {
          const actorName = ret.processedBy?.name || 'người xử lý trước đó';
          return {
            status: 409,
            body: {
              code: 'RETURN_ALREADY_PROCESSED',
              currentStatus: ret.status,
              processedBy: ret.processedBy,
              message: `Yêu cầu này đã được xử lý bởi ${actorName}`,
            },
          };
        }

        const nowIso = getNowDate().toISOString();
        const nowVi = formatNowVi();
        const actor = {
          id: auth.user.id,
          name: auth.user.fullName || auth.user.email,
          role: auth.user.role,
        };
        const note = sanitizeText(body.note || '', 400);
        ret.status = 'APPROVED';
        ret.statusLabel = RETURN_STATUS_LABELS.APPROVED;
        ret.approvedBy = actor;
        ret.processedBy = actor;
        ret.approvedAt = nowVi;
        ret.staffNote =
          note || 'Yêu cầu trả hàng đã được duyệt. Vui lòng gửi hoàn hàng về địa chỉ kho của Shop.';
        if (body.returnAddress) {
          ret.returnAddress = sanitizeText(body.returnAddress, 240);
        }
        ret.updatedAt = nowIso;
        ret.history.push({
          status: 'APPROVED',
          label: `${actor.role === 'admin' ? 'Admin' : 'Staff/Shop'} đã duyệt yêu cầu trả hàng`,
          actorName: actor.name,
          actorRole: actor.role,
          note: ret.staffNote,
          time: nowVi,
        });

        if (idempotencyKey) {
          state.returnIdempotency.set(idempotencyKey, structuredClone(ret));
        }

        pushReturnNotification({
          targetUserId: ret.customerId,
          returnId: ret.id,
          orderId: ret.orderId,
          title: `Yêu cầu trả hàng #${ret.id} đã được duyệt`,
          message: `Yêu cầu trả hàng cho đơn #${ret.orderId} đã được duyệt bởi ${actor.name}.`,
          type: 'RETURN_APPROVED',
        });

        return { status: 200, body: ret };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/returns/:id/reject (RT15, RT16, RT17, RT25)
    const rejectReturnMatch = pathname.match(/^\/api\/returns\/([^/]+)\/reject$/);
    if (req.method === 'POST' && rejectReturnMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ROLE',
          message: 'Bạn không có quyền từ chối yêu cầu trả hàng.',
        });
      }
      const retId = decodeURIComponent(rejectReturnMatch[1]);
      const body = await readBody(req);
      const idempotencyKey = String(
        req.headers['idempotency-key'] || body.idempotencyKey || ''
      ).trim();

      const rejectReason = sanitizeText(body.reason || body.note || '', 400);
      if (rejectReason.length < 3) {
        return sendJson(res, 400, {
          code: 'REJECT_REASON_REQUIRED',
          message: 'Vui lòng nhập lý do từ chối yêu cầu trả hàng (tối thiểu 3 ký tự).',
        });
      }

      const txResult = await withTransactionLock(async () => {
        if (body.simulateLatencyMs) {
          await new Promise((r) =>
            setTimeout(r, Math.min(250, Math.max(0, Number(body.simulateLatencyMs) || 0)))
          );
        }
        if (idempotencyKey && state.returnIdempotency.has(idempotencyKey)) {
          const cached = state.returnIdempotency.get(idempotencyKey);
          return { status: 200, body: { ...cached, deduplicated: true } };
        }
        const ret = state.returns.get(retId);
        if (!ret) {
          return { status: 404, body: { code: 'RETURN_NOT_FOUND', message: 'Không tìm thấy yêu cầu trả hàng.' } };
        }
        if (ret.status !== 'PENDING_APPROVAL') {
          const actorName = ret.processedBy?.name || 'người xử lý trước đó';
          return {
            status: 409,
            body: {
              code: 'RETURN_ALREADY_PROCESSED',
              currentStatus: ret.status,
              processedBy: ret.processedBy,
              message: `Yêu cầu này đã được xử lý bởi ${actorName}`,
            },
          };
        }

        const nowIso = getNowDate().toISOString();
        const nowVi = formatNowVi();
        const actor = {
          id: auth.user.id,
          name: auth.user.fullName || auth.user.email,
          role: auth.user.role,
        };
        ret.status = 'REJECTED';
        ret.statusLabel = RETURN_STATUS_LABELS.REJECTED;
        ret.rejectedBy = actor;
        ret.processedBy = actor;
        ret.rejectedReason = rejectReason;
        ret.rejectedAt = nowVi;
        ret.updatedAt = nowIso;
        ret.history.push({
          status: 'REJECTED',
          label: `${actor.role === 'admin' ? 'Admin' : 'Staff/Shop'} đã từ chối yêu cầu`,
          actorName: actor.name,
          actorRole: actor.role,
          note: rejectReason,
          time: nowVi,
        });

        if (idempotencyKey) {
          state.returnIdempotency.set(idempotencyKey, structuredClone(ret));
        }

        pushReturnNotification({
          targetUserId: ret.customerId,
          returnId: ret.id,
          orderId: ret.orderId,
          title: `Yêu cầu trả hàng #${ret.id} bị từ chối`,
          message: `Lý do từ chối: ${rejectReason}`,
          type: 'RETURN_REJECTED',
        });

        return { status: 200, body: ret };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/returns/:id/cancel — Customer cancels while PENDING_APPROVAL (RT18, RT19, RT24)
    const cancelReturnMatch = pathname.match(/^\/api\/returns\/([^/]+)\/cancel$/);
    if (req.method === 'POST' && cancelReturnMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const retId = decodeURIComponent(cancelReturnMatch[1]);

      const txResult = await withTransactionLock(async () => {
        const ret = state.returns.get(retId);
        if (!ret) {
          return { status: 404, body: { code: 'RETURN_NOT_FOUND', message: 'Không tìm thấy yêu cầu trả hàng.' } };
        }
        // RT24: Ownership check
        if (String(ret.customerId) !== String(auth.user.id)) {
          return {
            status: 403,
            body: {
              code: 'FORBIDDEN_RETURN_ACCESS',
              message: 'Bạn không có quyền hủy yêu cầu trả hàng của tài khoản khác.',
            },
          };
        }
        // RT19: Block cancel once approved/received/refunded
        if (ret.status !== 'PENDING_APPROVAL') {
          return {
            status: 409,
            body: {
              code: 'CANNOT_CANCEL_APPROVED_RETURN',
              currentStatus: ret.status,
              message:
                'Không thể tự hủy yêu cầu khi quy trình hoàn trả đã được duyệt hoặc xử lý. Vui lòng liên hệ bộ phận hỗ trợ Petosory.',
            },
          };
        }

        const nowIso = getNowDate().toISOString();
        const nowVi = formatNowVi();
        const actor = {
          id: auth.user.id,
          name: auth.user.fullName || auth.user.email,
          role: 'customer',
        };
        ret.status = 'CANCELLED';
        ret.statusLabel = RETURN_STATUS_LABELS.CANCELLED;
        ret.cancelledAt = nowVi;
        ret.processedBy = actor;
        ret.updatedAt = nowIso;
        ret.history.push({
          status: 'CANCELLED',
          label: 'Khách hàng đã hủy yêu cầu trả hàng',
          actorName: actor.name,
          actorRole: 'customer',
          time: nowVi,
        });

        return { status: 200, body: ret };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/returns/:id/receive — Confirm returned items received + inventory update (RT20, RT21, RT25)
    const receiveReturnMatch = pathname.match(/^\/api\/returns\/([^/]+)\/receive$/);
    if (req.method === 'POST' && receiveReturnMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ROLE',
          message: 'Chỉ Nhân viên Shop hoặc Quản trị viên mới được xác nhận nhận hàng hoàn.',
        });
      }
      const retId = decodeURIComponent(receiveReturnMatch[1]);
      const body = await readBody(req);
      const itemCondition = String(body.itemCondition || 'RESTOCK').toUpperCase();
      if (itemCondition !== 'RESTOCK' && itemCondition !== 'DAMAGED') {
        return sendJson(res, 400, {
          code: 'INVALID_CONDITION',
          message: 'Tình trạng hàng hoàn phải là RESTOCK (Nhập lại kho bán) hoặc DAMAGED (Hàng lỗi/hỏng).',
        });
      }

      const txResult = await withTransactionLock(async () => {
        const ret = state.returns.get(retId);
        if (!ret) {
          return { status: 404, body: { code: 'RETURN_NOT_FOUND', message: 'Không tìm thấy yêu cầu trả hàng.' } };
        }
        if (ret.status !== 'APPROVED') {
          return {
            status: 409,
            body: {
              code: 'INVALID_RETURN_STATE',
              message: 'Chỉ có thể xác nhận nhận hàng hoàn cho yêu cầu ở trạng thái Đã duyệt.',
            },
          };
        }

        const updatedStocks = {};
        // RT21: Restock ONLY if RESTOCK ("Nhập lại kho bán"), NEVER if DAMAGED ("Hàng lỗi/hỏng")
        if (!ret.stockUpdated) {
          if (itemCondition === 'RESTOCK') {
            for (const item of ret.items || []) {
              const prod = state.products.get(item.productId);
              if (prod) {
                prod.stock = (Number(prod.stock) || 0) + Number(item.quantity || 0);
                updatedStocks[prod.id] = prod.stock;
                if (!sandboxMode) await persistProductToSupabase(prod);
              }
            }
            ret.stockRestored = true;
          } else {
            for (const item of ret.items || []) {
              const prod = state.products.get(item.productId);
              if (prod) updatedStocks[prod.id] = prod.stock;
            }
            ret.stockRestored = false;
          }
          ret.stockUpdated = true;
        }

        const nowIso = getNowDate().toISOString();
        const nowVi = formatNowVi();
        const actor = {
          id: auth.user.id,
          name: auth.user.fullName || auth.user.email,
          role: auth.user.role,
        };
        const receiveNote = sanitizeText(body.note || '', 300);

        ret.status = 'RECEIVED';
        ret.statusLabel = RETURN_STATUS_LABELS.RECEIVED;
        ret.itemCondition = itemCondition;
        ret.itemConditionLabel =
          itemCondition === 'RESTOCK' ? 'Nhập lại kho bán (Còn nguyên vẹn)' : 'Hàng lỗi/hỏng (Không nhập kho)';
        ret.receivedBy = actor;
        ret.receivedAt = nowVi;
        ret.receiveNote = receiveNote;
        ret.updatedAt = nowIso;
        ret.history.push({
          status: 'RECEIVED',
          label: `Đã nhận hàng hoàn (${ret.itemConditionLabel})`,
          actorName: actor.name,
          actorRole: actor.role,
          note: receiveNote,
          time: nowVi,
        });

        return { status: 200, body: { ...ret, updatedStocks } };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/returns/:id/refund — Confirm refund & close request (RT22, RT23, RT25, RT26)
    const refundReturnMatch = pathname.match(/^\/api\/returns\/([^/]+)\/refund$/);
    if (req.method === 'POST' && refundReturnMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ROLE',
          message: 'Chỉ Nhân viên Shop hoặc Quản trị viên mới được xác nhận hoàn tiền.',
        });
      }
      const retId = decodeURIComponent(refundReturnMatch[1]);
      const body = await readBody(req);

      const txResult = await withTransactionLock(async () => {
        const ret = state.returns.get(retId);
        if (!ret) {
          return { status: 404, body: { code: 'RETURN_NOT_FOUND', message: 'Không tìm thấy yêu cầu trả hàng.' } };
        }
        if (ret.status !== 'RECEIVED') {
          return {
            status: 409,
            body: {
              code: 'INVALID_RETURN_STATE',
              message: 'Cần xác nhận Đã nhận hàng hoàn trước khi thực hiện hoàn tiền.',
            },
          };
        }
        const order = state.orders.get(ret.orderId);
        if (!order) {
          return { status: 404, body: { code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng gốc.' } };
        }

        // RT26: NEVER trust client refund_amount — always use authoritative server-computed ret.refundAmount
        const finalRefundAmount = Number(ret.refundAmount) || 0;
        const nowIso = getNowDate().toISOString();
        const nowVi = formatNowVi();
        const actor = {
          id: auth.user.id,
          name: auth.user.fullName || auth.user.email,
          role: auth.user.role,
        };

        const refundMethod = sanitizeText(
          body.refundMethod ||
            (order.paymentMethod === 'COD'
              ? 'Chuyển khoản ngân hàng (24/7)'
              : `Hoàn về cổng thanh toán (${order.paymentMethod})`),
          120
        );
        const receiptName = sanitizeText(body.receiptName || '', 160);
        const receiptUrl =
          typeof body.receiptUrl === 'string' && body.receiptUrl.length <= 2 * 1024 * 1024
            ? body.receiptUrl
            : '';
        const refundNote = sanitizeText(body.note || '', 400);

        ret.status = 'REFUNDED';
        ret.statusLabel = RETURN_STATUS_LABELS.REFUNDED;
        ret.refundMethod = refundMethod;
        ret.receiptName = receiptName || null;
        ret.receiptUrl = receiptUrl || null;
        ret.refundNote = refundNote;
        ret.refundedBy = actor;
        ret.refundedAt = nowVi;
        ret.updatedAt = nowIso;
        ret.history.push({
          status: 'REFUNDED',
          label: `Hoàn tiền thành công ${finalRefundAmount.toLocaleString('vi-VN')}₫ (${refundMethod})`,
          actorName: actor.name,
          actorRole: actor.role,
          note: refundNote,
          time: nowVi,
        });

        // RT23: Update order paymentStatus -> "Đã hoàn tiền" (full) or "Hoàn tiền một phần" (partial)
        const totalOrderedUnits = (order.items || []).reduce(
          (s, i) => s + (Number(i.quantity) || 0),
          0
        );
        let totalRefundedUnits = 0;
        let totalRefundedMoney = 0;
        for (const r of state.returns.values()) {
          if (r.orderId === order.id && r.status === 'REFUNDED') {
            totalRefundedMoney += Number(r.refundAmount) || 0;
            for (const it of r.items || []) {
              totalRefundedUnits += Number(it.quantity) || 0;
            }
          }
        }
        const isFullOrderRefunded = totalRefundedUnits >= totalOrderedUnits;
        order.paymentStatus = isFullOrderRefunded ? 'Đã hoàn tiền' : 'Hoàn tiền một phần';
        if (isFullOrderRefunded) {
          order.status = 'REFUNDED';
        }
        order.refundInfo = {
          amount: totalRefundedMoney,
          isFullRefund: isFullOrderRefunded,
          method: refundMethod,
          receiptName: receiptName || null,
          processedAt: nowVi,
          adminNote: refundNote || `Hoàn tiền theo yêu cầu #${ret.id}`,
          stockRestored: Boolean(ret.stockRestored),
        };
        order.timeline = [
          ...(order.timeline || []),
          {
            status: `Hoàn tiền thành công ${finalRefundAmount.toLocaleString('vi-VN')}₫ (${order.paymentStatus})`,
            time: nowVi,
            done: true,
          },
        ];

        if (!sandboxMode) {
          await persistOrderToSupabase(order);
        }

        pushReturnNotification({
          targetUserId: ret.customerId,
          returnId: ret.id,
          orderId: order.id,
          title: `Đã hoàn tiền ${finalRefundAmount.toLocaleString('vi-VN')}₫ cho đơn #${order.id}`,
          message: `Yêu cầu trả hàng #${ret.id} đã hoàn tất (${order.paymentStatus}).`,
          type: 'RETURN_REFUNDED',
        });

        return { status: 200, body: { returnRequest: ret, order } };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/orders/:id/switch-cod (TC22: switch failed online payment order to COD without losing data)
    const switchCodMatch = pathname.match(/^\/api\/orders\/([^/]+)\/switch-cod$/);
    if (req.method === 'POST' && switchCodMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const orderId = decodeURIComponent(switchCodMatch[1]);
      const result = await withTransactionLock(async () => {
        const order = state.orders.get(orderId);
        if (!order) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng' } };
        if (order.customerId && order.customerId !== auth.user.id && auth.user.role !== 'admin') {
          return { status: 403, body: { code: 'FORBIDDEN', message: 'Không có quyền thao tác đơn hàng này' } };
        }
        order.paymentMethod = 'COD';
        order.status = 'PENDING';
        order.paymentStatus = 'Chưa thanh toán (COD — Đã chuyển từ thanh toán online)';
        order.lastPaymentError = null;
        order.timeline.push({
          status: 'Khách chuyển sang Thanh toán khi nhận hàng (COD)',
          time: formatNowVi(),
          done: true,
        });
        await persistOrderToSupabase(order);
        return { status: 200, body: order };
      });
      return sendJson(res, result.status, result.body);
    }

    // POST /api/orders — AUTHORITATIVE ATOMIC CHECKOUT (TC01, TC02, TC03, TC06, TC08–TC19, TC23, TC26–TC29)
    if (req.method === 'POST' && pathname === '/api/orders') {
      const auth = authenticateRequest(req);
      if (!auth.ok) {
        return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      }
      const authedUser = auth.user;
      const body = await readBody(req);

      // TC27: Ownership / IDOR protection on userId & addressId
      if (body.userId && String(body.userId) !== String(authedUser.id)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_USER_MISMATCH',
          message: 'Không được phép tạo đơn hàng dưới ID tài khoản khác.',
        });
      }
      if (body.addressId) {
        const savedAddr = state.addresses.get(String(body.addressId));
        if (!savedAddr) {
          return sendJson(res, 404, {
            code: 'ADDRESS_NOT_FOUND',
            message: 'Không tìm thấy địa chỉ đã chọn.',
          });
        }
        if (savedAddr.userId !== authedUser.id) {
          return sendJson(res, 403, {
            code: 'FORBIDDEN_ADDRESS',
            message: 'Không được phép sử dụng địa chỉ thuộc tài khoản khác.',
          });
        }
      }

      // TC28: Validate items & positive integer quantities
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return sendJson(res, 400, {
          code: 'EMPTY_ITEMS',
          message: 'Danh sách sản phẩm đặt hàng không được trống.',
        });
      }
      for (const item of body.items) {
        const qty = Number(item.quantity);
        if (!item.id || !Number.isInteger(qty) || qty < 1) {
          return sendJson(res, 400, {
            code: 'INVALID_QUANTITY',
            message: 'Số lượng sản phẩm phải là số nguyên lớn hơn hoặc bằng 1.',
          });
        }
      }

      // TC14 & TC15: Receiver field validation + safe sanitization + length caps
      const receiver = body.receiver || {};
      const fullName = sanitizeText(receiver.fullName, 100);
      const phone = String(receiver.phone || '').trim();
      const address = sanitizeText(receiver.address, 300);
      const note = sanitizeText(receiver.note || '', 500);

      const fieldErrors = {};
      if (fullName.length < 2) {
        fieldErrors.fullName = 'Vui lòng nhập họ tên người nhận (tối thiểu 2 ký tự).';
      }
      if (!isValidVnPhone(phone)) {
        fieldErrors.phone = 'Số điện thoại không hợp lệ (gồm 10 chữ số đầu 03/05/07/08/09).';
      }
      if (address.length < 5) {
        fieldErrors.address = 'Vui lòng nhập địa chỉ giao hàng chi tiết (tối thiểu 5 ký tự).';
      }
      if (Object.keys(fieldErrors).length > 0) {
        return sendJson(res, 400, {
          code: 'VALIDATION_ERROR',
          message: 'Thông tin người nhận chưa hợp lệ.',
          errors: fieldErrors,
        });
      }

      const idempotencyKey = String(
        req.headers['idempotency-key'] || body.idempotencyKey || ''
      ).trim();

      const txResult = await withTransactionLock(async () => {
        // Optional tiny delay for stress testing concurrency if client asks
        if (body.simulateLatencyMs) {
          await new Promise((r) => setTimeout(r, Math.min(300, Number(body.simulateLatencyMs) || 0)));
        }

        // TC10 & TC23: Idempotency deduplication
        if (idempotencyKey && state.idempotency.has(idempotencyKey)) {
          const cached = state.idempotency.get(idempotencyKey);
          return {
            status: 200,
            body: { ...cached, deduplicated: true },
          };
        }

        // Aggregate requested qty per SKU (handles duplicate SKUs safely)
        const qtyBySku = new Map();
        const expectedPriceBySku = new Map();
        for (const item of body.items) {
          const sku = String(item.id);
          qtyBySku.set(sku, (qtyBySku.get(sku) || 0) + Number(item.quantity));
          if (item.expectedPrice !== undefined && item.expectedPrice !== null) {
            expectedPriceBySku.set(sku, Number(item.expectedPrice));
          }
        }

        // TC08, TC09, TC11, TC12, TC13, TC26: Availability, Stock & DB Price checks
        const resolvedItems = [];
        const priceChanges = [];

        for (const [sku, totalQty] of qtyBySku.entries()) {
          const dbProd = state.products.get(sku);
          if (
            !dbProd ||
            dbProd.isDeleted ||
            dbProd.isHidden ||
            dbProd.moderationStatus === 'VIOLATION'
          ) {
            return {
              status: 409,
              body: {
                code: 'PRODUCT_UNAVAILABLE',
                productId: sku,
                message: `Sản phẩm "${dbProd?.name || sku}" không còn khả dụng.`,
              },
            };
          }

          if (dbProd.stock <= 0) {
            return {
              status: 409,
              body: {
                code: 'OUT_OF_STOCK',
                productId: sku,
                availableStock: 0,
                message: `Sản phẩm "${dbProd.name}" vừa hết hàng.`,
              },
            };
          }

          if (totalQty > dbProd.stock) {
            return {
              status: 409,
              body: {
                code: 'INSUFFICIENT_STOCK',
                productId: sku,
                availableStock: dbProd.stock,
                message: `Sản phẩm chỉ còn ${dbProd.stock} trong kho.`,
              },
            };
          }

          // TC13: Price changed between Checkout load and submit
          if (
            expectedPriceBySku.has(sku) &&
            expectedPriceBySku.get(sku) !== dbProd.price &&
            !body.confirmPriceChange
          ) {
            priceChanges.push({
              id: dbProd.id,
              name: dbProd.name,
              oldPrice: expectedPriceBySku.get(sku),
              newPrice: dbProd.price,
            });
          }

          // TC26: ALWAYS use authoritative dbProd.price, NEVER trust client item.price!
          resolvedItems.push({
            id: dbProd.id,
            name: dbProd.name,
            price: dbProd.price,
            quantity: totalQty,
            image: dbProd.image,
            brand: dbProd.brand || '',
          });
        }

        if (priceChanges.length > 0) {
          return {
            status: 409,
            body: {
              code: 'PRICE_CHANGED',
              message: 'Giá sản phẩm vừa thay đổi. Vui lòng xác nhận lại giá mới trước khi đặt hàng.',
              changedItems: priceChanges,
            },
          };
        }

        const subtotal = resolvedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
        const shippingRegion = SHIPPING_REGIONS[body.shippingRegion]
          ? body.shippingRegion
          : 'hanoi_inner';
        const shippingFee = calculateShippingFee(shippingRegion, subtotal);

        // TC17, TC18, TC19: Authoritative voucher validation inside lock
        const voucherCode = String(body.voucherCode || '').trim().toUpperCase();
        const vCheck = validateVoucherLogic(voucherCode, subtotal, authedUser.email);
        if (!vCheck.valid) {
          return {
            status: vCheck.code === 'VOUCHER_EXHAUSTED' ? 409 : 400,
            body: { code: vCheck.code, message: vCheck.message },
          };
        }

        const coinsDiscount = Math.max(0, Math.min(subtotal, Math.floor(Number(body.coinsDiscount) || 0)));
        const discountAmount = Math.min(subtotal + shippingFee, (vCheck.discount || 0) + coinsDiscount);
        const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);

        // COMMIT: Deduct stock atomically + consume voucher
        for (const item of resolvedItems) {
          const dbProd = state.products.get(item.id);
          dbProd.stock = Math.max(0, dbProd.stock - item.quantity);
        }
        if (vCheck.voucher) {
          vCheck.voucher.usedCount += 1;
        }

        const paymentMethod = ['COD', 'VNPAY', 'MOMO', 'CARD'].includes(body.paymentMethod)
          ? body.paymentMethod
          : 'COD';
        const isOnline = paymentMethod !== 'COD';
        const nowText = formatNowVi();
        const orderId = 'ORD-' + crypto.randomInt(100000, 999999);

        const newOrder = {
          id: orderId,
          shopName: state.products.get(resolvedItems[0].id)?.shopName || 'Petosory Flagship Store',
          customerId: authedUser.id,
          customerEmail: authedUser.email,
          orderDate: nowText,
          status: isOnline ? 'PENDING_PAYMENT' : 'PENDING',
          subtotal,
          shippingFee,
          shippingRegion,
          discountAmount,
          voucherCode: vCheck.voucher ? vCheck.voucher.code : null,
          totalAmount,
          receiver: { fullName, phone, address, note },
          paymentMethod,
          paymentStatus: isOnline ? 'Chờ thanh toán Online' : 'Chưa thanh toán (COD)',
          reservedStock: true,
          stockDeducted: true,
          stockRestored: false,
          reservationExpiresAt: isOnline ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null,
          idempotencyKey: idempotencyKey || null,
          timeline: [
            { status: 'Đặt hàng thành công', time: nowText, done: true },
            isOnline
              ? { status: `Chờ xác nhận thanh toán qua ${paymentMethod}`, time: 'Đang giữ chỗ tồn kho', done: false }
              : { status: 'Chờ người bán xác nhận', time: 'Đang xử lý', done: false },
          ],
          items: resolvedItems,
          createdAt: new Date().toISOString(),
        };

        state.orders.set(orderId, newOrder);
        if (idempotencyKey) {
          state.idempotency.set(idempotencyKey, newOrder);
        }

        // Persist order & every deducted product stock directly to Supabase PostgreSQL (when not in test sandbox)
        if (!sandboxMode) {
          await Promise.all([
            persistOrderToSupabase(newOrder),
            ...resolvedItems.map((it) => persistProductToSupabase(state.products.get(it.id))),
          ]);
        }

        return { status: 201, body: newOrder };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/payments/webhook — Online Payment Gateway Webhook (TC20, TC21, TC22)
    if (req.method === 'POST' && pathname === '/api/payments/webhook') {
      const body = await readBody(req);
      const orderId = String(body.orderId || '').trim();
      const eventStatus = String(body.status || '').toUpperCase();

      const result = await withTransactionLock(async () => {
        const order = state.orders.get(orderId);
        if (!order) {
          return { status: 404, body: { code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng' } };
        }

        const nowText = formatNowVi();

        if (eventStatus === 'SUCCESS') {
          order.status = 'PENDING';
          order.paymentStatus = `Đã thanh toán Online (${order.paymentMethod})`;
          order.paidAt = new Date().toISOString();
          order.transactionId = body.transactionId || `TXN-${Date.now()}`;
          order.lastPaymentError = null;
          const pendingStepIdx = (order.timeline || []).findIndex(
            (s) => !s.done && String(s.status || '').toLowerCase().includes('chờ xác nhận thanh toán')
          );
          if (pendingStepIdx !== -1) {
            order.timeline[pendingStepIdx] = {
              status: `Đã thanh toán qua ${order.paymentMethod}`,
              time: nowText,
              done: true,
            };
          } else {
            order.timeline.push({
              status: `Đã thanh toán qua ${order.paymentMethod}`,
              time: nowText,
              done: true,
            });
          }
          await persistOrderToSupabase(order);
          return { status: 200, body: { ok: true, order } };
        }

        if (eventStatus === 'CANCELLED' || eventStatus === 'TIMEOUT') {
          restoreOrderReservations(order);
          order.status = 'CANCELLED';
          order.paymentStatus =
            eventStatus === 'TIMEOUT'
              ? 'Quá hạn thanh toán — Đã hoàn tồn kho'
              : 'Khách hủy thanh toán — Đã hoàn tồn kho';
          order.cancelReason =
            eventStatus === 'TIMEOUT'
              ? 'Quá hạn thanh toán trực tuyến, hệ thống tự hủy và hoàn tồn kho'
              : 'Khách hàng hủy giao dịch thanh toán giữa chừng';
          order.timeline.push({
            status: `${order.cancelReason}`,
            time: nowText,
            done: true,
          });
          if (!sandboxMode) {
            await Promise.all([
              persistOrderToSupabase(order),
              ...(order.items || []).map((it) => persistProductToSupabase(state.products.get(it.id))),
            ]);
          }
          return { status: 200, body: { ok: true, stockRestored: true, order } };
        }

        if (eventStatus === 'FAILED') {
          const reason = sanitizeText(
            body.failureReason || 'Giao dịch thất bại (Không đủ số dư / Sai OTP / Timeout)',
            200
          );
          order.status = 'PENDING_PAYMENT';
          order.paymentStatus = `Thanh toán thất bại: ${reason}`;
          order.lastPaymentError = reason;
          order.timeline.push({
            status: `Thanh toán thất bại (${reason}) — Có thể thử lại hoặc đổi phương thức`,
            time: nowText,
            done: true,
          });
          await persistOrderToSupabase(order);
          return { status: 200, body: { ok: false, retryable: true, message: reason, order } };
        }

        return { status: 400, body: { code: 'INVALID_WEBHOOK_STATUS', message: 'Trạng thái webhook không hợp lệ' } };
      });

      return sendJson(res, result.status, result.body);
    }

    // GET /api/orders/:id/payment-status — Lightweight auto-polling endpoint for VietQR / VNPAY modal
    const paymentStatusMatch = pathname.match(/^\/api\/orders\/([^/]+)\/payment-status$/);
    if (req.method === 'GET' && paymentStatusMatch) {
      const orderId = decodeURIComponent(paymentStatusMatch[1]);
      const order = state.orders.get(orderId);
      if (!order) {
        return sendJson(res, 404, {
          code: 'ORDER_NOT_FOUND',
          message: 'Không tìm thấy đơn hàng',
        });
      }
      const isPaid = Boolean(order.paidAt) || (order.status !== 'PENDING_PAYMENT' && order.status !== 'CANCELLED');
      return sendJson(res, 200, {
        orderId: order.id,
        status: order.status,
        paid: isPaid,
        cancelled: order.status === 'CANCELLED',
        paymentStatus: order.paymentStatus || '',
        paidAt: order.paidAt || null,
        paidAmount: order.paidAmount || (isPaid ? order.totalAmount : 0),
        totalAmount: order.totalAmount,
        transactionId: order.transactionId || null,
        lastPaymentError: order.lastPaymentError || null,
        order,
      });
    }

    // POST /api/webhooks/sepay — Official SePay / MB Bank incoming transfer webhook
    if (req.method === 'POST' && pathname === '/api/webhooks/sepay') {
      // Optional API Key authentication (Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>)
      if (SEPAY_WEBHOOK_API_KEY) {
        const authHeader = String(req.headers.authorization || '').trim();
        const providedKey = authHeader.replace(/^(Apikey|Bearer)\s+/i, '').trim();
        if (providedKey !== SEPAY_WEBHOOK_API_KEY) {
          return sendJson(res, 401, {
            success: false,
            code: 'INVALID_WEBHOOK_API_KEY',
            message: 'Sai khóa xác thực SePay Webhook API Key',
          });
        }
      }

      const body = await readBody(req);
      const transferType = String(body.transferType || 'in').toLowerCase();
      if (transferType !== 'in') {
        return sendJson(res, 200, { success: true, ignored: 'outgoing_transfer' });
      }

      const txKey = String(body.referenceCode || body.id || '').trim();
      if (txKey && processedSepayTxIds.has(txKey)) {
        return sendJson(res, 200, { success: true, duplicate: true, transactionId: txKey });
      }

      const transferAmount = Math.round(Number(body.transferAmount || body.amount || 0));
      const rawText = `${body.code || ''} ${body.content || ''} ${body.description || ''}`.toUpperCase();

      // Match ORD-123456, ORD123456, ORD 123456 (banks sometimes strip hyphens from transfer reference)
      const orderIdMatch = rawText.match(/ORD[\s-]?(\d{4,})/);
      const candidateOrderId = orderIdMatch ? `ORD-${orderIdMatch[1]}` : null;

      const result = await withTransactionLock(async () => {
        let targetOrder = candidateOrderId ? state.orders.get(candidateOrderId) : null;

        // Fallback: check normalized IDs across pending orders in case custom order prefix was used
        if (!targetOrder && candidateOrderId) {
          const compactNeedle = candidateOrderId.replace(/[^A-Z0-9]/g, '');
          for (const ord of state.orders.values()) {
            if (ord.id.replace(/[^A-Z0-9]/g, '').toUpperCase() === compactNeedle) {
              targetOrder = ord;
              break;
            }
          }
        }

        if (!targetOrder) {
          return {
            status: 200,
            body: {
              success: true,
              matched: false,
              message: 'Không tìm thấy mã đơn hàng khớp trong nội dung chuyển khoản',
            },
          };
        }

        if (targetOrder.paidAt || targetOrder.status !== 'PENDING_PAYMENT') {
          if (txKey) processedSepayTxIds.add(txKey);
          return {
            status: 200,
            body: {
              success: true,
              matched: true,
              alreadyPaid: true,
              orderId: targetOrder.id,
              order: targetOrder,
            },
          };
        }

        const nowText = formatNowVi();
        const gatewayLabel = sanitizeText(body.gateway || 'MB Bank', 40);
        const refId = txKey || `SEPAY-${Date.now()}`;

        if (transferAmount < targetOrder.totalAmount) {
          const deficit = targetOrder.totalAmount - transferAmount;
          const warnMsg = `Đã nhận ${transferAmount.toLocaleString('vi-VN')}₫ qua ${gatewayLabel}, còn thiếu ${deficit.toLocaleString('vi-VN')}₫ để hoàn tất đơn hàng.`;
          targetOrder.lastPaymentError = warnMsg;
          targetOrder.timeline.push({
            status: warnMsg,
            time: nowText,
            done: true,
          });
          await persistOrderToSupabase(targetOrder);
          return {
            status: 200,
            body: {
              success: true,
              matched: true,
              underpaid: true,
              orderId: targetOrder.id,
              required: targetOrder.totalAmount,
              received: transferAmount,
              message: warnMsg,
            },
          };
        }

        targetOrder.status = 'PENDING';
        targetOrder.paymentStatus = `Đã thanh toán VietQR (${gatewayLabel})`;
        targetOrder.paidAt = new Date().toISOString();
        targetOrder.paidAmount = transferAmount;
        targetOrder.transactionId = refId;
        targetOrder.lastPaymentError = null;
        const pendingPayIdx = (targetOrder.timeline || []).findIndex(
          (s) => !s.done && String(s.status || '').toLowerCase().includes('chờ xác nhận thanh toán')
        );
        if (pendingPayIdx !== -1) {
          targetOrder.timeline[pendingPayIdx] = {
            status: `Đã thanh toán thành công (${transferAmount.toLocaleString('vi-VN')}₫)`,
            time: nowText,
            done: true,
          };
        } else {
          targetOrder.timeline.push({
            status: `Đã thanh toán thành công (${transferAmount.toLocaleString('vi-VN')}₫)`,
            time: nowText,
            done: true,
          });
        }
        if (txKey) processedSepayTxIds.add(txKey);
        await persistOrderToSupabase(targetOrder);

        return {
          status: 200,
          body: {
            success: true,
            matched: true,
            paid: true,
            orderId: targetOrder.id,
            transactionId: refId,
            order: targetOrder,
          },
        };
      });

      return sendJson(res, result.status, result.body);
    }

    return sendJson(res, 404, { code: 'NOT_FOUND', message: `Không tìm thấy endpoint ${pathname}` });
  } catch (err) {
    return sendJson(res, 400, { code: 'BAD_REQUEST', message: err?.message || 'Lỗi xử lý yêu cầu' });
  }
});

server.listen(PORT, '127.0.0.1', async () => {
  console.log(`[Petosory Checkout API] Listening on http://127.0.0.1:${PORT}`);
  await hydrateFromSupabase();
});
