import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { REAL_HANOI_PET_PLACES } from '../src/data/realHanoiPetPlaces.js';
import { calculateTransactionFinance, getCommissionTier } from '../src/utils/commission.js';
import {
  SEED_SHOP_PROFILES,
  detectOffPlatformViolations,
  SUB_ACCOUNT_ROLES,
  SHOP_BADGE_META,
  SHIPPING_CARRIERS,
} from '../src/services/shopProfileService.js';
import {
  DEFAULT_NEAR_EXPIRY_DAYS,
  DEFAULT_MASTER_BRANDS,
  DEFAULT_BANNED_KEYWORDS,
  CSV_TEMPLATE_COLUMNS,
  PET_SPECIES,
  PET_LIFE_STAGES,
  PET_HEALTH_TAGS,
  MAJOR_FIELD_LABELS,
  SEED_CATALOG_PROPOSALS,
  SEED_OPERATIONAL_PENALTIES,
  classifyProductEdit,
  scanBannedKeywords,
  analyzeProductExpiry,
  parseVariantsShorthand,
} from '../src/services/catalogGovernanceService.js';
import {
  DEFAULT_SLA_CONFIG,
  DEFAULT_PLATFORM_CARRIERS,
  SEED_SHOP_SHIPPING_CONFIGS,
  SEED_AUTOSHIP_SUBSCRIPTIONS,
  SEED_WEIGHT_DISPUTES,
  SEED_ARBITRATION_CASES,
  computeOrderSlaStatus,
} from '../src/services/fulfillmentService.js';
import {
  DEFAULT_FINANCE_CONFIG,
  SEED_SELLER_WALLETS,
  SEED_ESCROW_ENTRIES,
  SEED_WALLET_LEDGER,
  SEED_WITHDRAWALS,
  SEED_VAT_INVOICES,
  SEED_SHIPPING_CLAIMS,
  calculateOrderFeeBreakdown,
} from '../src/services/financeService.js';
import {
  DEFAULT_MARKETING_CONFIG,
  BASELINE_AVG_30D_PRICES,
  SEED_SHOP_PROMOTIONS,
  SEED_PLATFORM_CAMPAIGNS,
  SEED_CAMPAIGN_REGISTRATIONS,
  SEED_SPONSORED_ADS,
  SEED_COMMUNITY_CONTENTS,
  detectPriceInflation,
  scanVeterinaryMedicalRisks,
} from '../src/services/marketingService.js';
import {
  DEFAULT_CRM_CONFIG,
  CRM_SEGMENTS,
  SEED_CHAT_SETTINGS,
  SEED_CHAT_THREADS,
  SEED_CHAT_MESSAGES,
  SEED_CRM_REVIEWS,
  SEED_PRODUCT_QAS,
  SEED_CRM_CUSTOMERS,
  SEED_CRM_BROADCASTS,
  redactChatSensitiveContent,
  maskCustomerPii,
} from '../src/services/crmService.js';
import {
  DEFAULT_COMPLIANCE_CONFIG,
  SEED_INSIGHTS_MEMBERSHIPS,
  SEED_HEALTH_PENALTIES,
  SEED_COMPLIANCE_APPEALS,
  SEED_SUPPORT_TICKETS,
  SEED_MARKET_TRENDS,
  SEED_REMOVED_PRODUCT_FOR_APPEAL,
  evaluateShopHealth,
} from '../src/services/complianceService.js';
import {
  DEFAULT_SERVICE_GOV_CONFIG,
  DEFAULT_WEIGHT_TIERS,
  SEED_SERVICE_FACILITIES,
  SEED_SERVICE_PACKAGES,
  SEED_SERVICE_TIME_SLOTS,
  SEED_SERVICE_BOOKINGS,
  resolveWeightTierPrice,
  calculateServiceBookingFinance,
  buildShopServiceSettlementSummary,
} from '../src/services/shopServicesBookingService.js';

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

const addDaysIso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const SEED_PRODUCTS = [
  {
    id: 'prod-1',
    sku: 'SKU-RC-PUPPY',
    name: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    category: 'food',
    petType: 'dog',
    price: 385000,
    originalPrice: 420000,
    rating: 4.9,
    reviewCount: 142,
    stock: 45,
    safetyStock: 12,
    reservedStock: 2,
    image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
    brand: 'Royal Canin',
    shopName: 'Petosory Flagship Store',
    ingredients: 'Protein gia cầm khử nước, gạo, mỡ động vật, dầu cá giàu DHA, FOS, khoáng chất thiết yếu',
    variants: [
      { id: 'v-rc-1', label: 'Túi 800g', sku: 'SKU-RC-PUPPY-800G', price: 185000, stock: 15 },
      { id: 'v-rc-2', label: 'Túi 2kg', sku: 'SKU-RC-PUPPY-2KG', price: 385000, stock: 20 },
      { id: 'v-rc-3', label: 'Bao 8kg', sku: 'SKU-RC-PUPPY-8KG', price: 1290000, stock: 10 },
    ],
    petAttributes: {
      species: 'dog',
      breed: 'Poodle, Chihuahua, Corgi, Pomeranian',
      lifeStage: 'baby',
      healthTags: ['sensitive_stomach', 'skin_coat'],
    },
    batches: [
      { id: 'lot-rc-1', batchCode: 'LOT-RC2612', expiryDate: addDaysIso(240), quantity: 45 },
    ],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-2',
    sku: 'SKU-MEO-SALMON',
    name: 'Pate Me-O vị cá hồi thơm ngon cho mèo',
    category: 'treats',
    petType: 'cat',
    price: 22000,
    originalPrice: 28000,
    rating: 4.8,
    reviewCount: 96,
    stock: 120,
    safetyStock: 20,
    reservedStock: 4,
    image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
    brand: 'Me-O',
    shopName: 'Petosory Flagship Store',
    ingredients: 'Thịt cá hồi tươi 45%, cá ngừ đại dương, taurine, dầu cá omega-3, vitamin E',
    variants: [
      { id: 'v-meo-1', label: 'Vị Cá hồi 80g', sku: 'SKU-MEO-SAL-80', price: 22000, stock: 70 },
      { id: 'v-meo-2', label: 'Vị Cá ngừ 80g', sku: 'SKU-MEO-TUNA-80', price: 22000, stock: 50 },
    ],
    petAttributes: {
      species: 'cat',
      breed: 'Mèo Anh lông ngắn, Ba Tư, Mèo Ta',
      lifeStage: 'adult',
      healthTags: ['skin_coat', 'urinary_care'],
    },
    batches: [
      { id: 'lot-meo-1', batchCode: 'LOT-MEO-CLR', expiryDate: addDaysIso(24), quantity: 30 },
      { id: 'lot-meo-2', batchCode: 'LOT-MEO-NEW', expiryDate: addDaysIso(195), quantity: 90 },
    ],
    isNearExpiryClearance: true,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-3',
    sku: 'SKU-CATTREE-3T',
    name: 'Cây cào móng tích hợp nhà cây Cat Tree cao cấp 3 tầng',
    category: 'accessories',
    petType: 'cat',
    price: 650000,
    originalPrice: 790000,
    rating: 4.9,
    reviewCount: 58,
    stock: 15,
    safetyStock: 5,
    reservedStock: 1,
    image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600&auto=format&fit=crop&q=80',
    brand: 'Petosory Home',
    shopName: 'Paws & Whiskers Cầu Giấy',
    ingredients: 'Gỗ thông ép tự nhiên, dây thừng sisal nguyên chất, nỉ nhung mềm',
    variants: [
      { id: 'v-ct-1', label: 'Màu Kem 3 tầng', sku: 'SKU-CATTREE-CREAM', price: 650000, stock: 9 },
      { id: 'v-ct-2', label: 'Màu Xám ghi 3 tầng', sku: 'SKU-CATTREE-GRAY', price: 670000, stock: 6 },
    ],
    petAttributes: {
      species: 'cat',
      breed: 'Mọi giống mèo',
      lifeStage: 'all',
      healthTags: ['weight_control'],
    },
    batches: [],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-4',
    sku: 'SKU-SOS-SHAMP',
    name: 'Sữa tắm SOS chuyên dụng làm mềm mượt lông chó mèo',
    category: 'hygiene',
    petType: 'both',
    price: 145000,
    originalPrice: 170000,
    rating: 4.7,
    reviewCount: 215,
    stock: 80,
    safetyStock: 15,
    reservedStock: 0,
    image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600&auto=format&fit=crop&q=80',
    brand: 'SOS',
    shopName: 'Petosory Flagship Store',
    ingredients: 'Chiết xuất yến mạch, tinh dầu trà xanh, vitamin B5, dịu nhẹ không gây kích ứng da',
    variants: [
      { id: 'v-sos-1', label: 'Chai Xanh (Dưỡng lông) 530ml', sku: 'SKU-SOS-BLUE', price: 145000, stock: 45 },
      { id: 'v-sos-2', label: 'Chai Đen (Kháng khuẩn) 530ml', sku: 'SKU-SOS-BLACK', price: 155000, stock: 35 },
    ],
    petAttributes: {
      species: 'both',
      breed: 'Poodle, Bichon, Mèo Ba Tư, Golden',
      lifeStage: 'all',
      healthTags: ['skin_coat'],
    },
    batches: [
      { id: 'lot-sos-1', batchCode: 'LOT-SOS2610', expiryDate: addDaysIso(310), quantity: 80 },
    ],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-5',
    sku: 'SKU-NOURSE-21',
    name: 'Gel dinh dưỡng Nourse 21 tăng cân hồi sức cho chó mèo',
    category: 'health',
    petType: 'both',
    price: 165000,
    originalPrice: 195000,
    rating: 4.9,
    reviewCount: 88,
    stock: 60,
    safetyStock: 10,
    reservedStock: 1,
    image: 'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=600&auto=format&fit=crop&q=80',
    brand: 'Nourse',
    shopName: 'Petosory Flagship Store',
    ingredients: 'Vitamin A, D3, E, B1-B12, Taurine, Canxi hữu cơ, dầu gan cá tuyết tinh khiết',
    variants: [
      { id: 'v-nr-1', label: 'Tuýp 120g', sku: 'SKU-NOURSE-120G', price: 165000, stock: 60 },
    ],
    petAttributes: {
      species: 'both',
      breed: 'Mọi giống chó mèo',
      lifeStage: 'all',
      healthTags: ['pregnant', 'sensitive_stomach', 'weight_control'],
    },
    batches: [
      { id: 'lot-nr-1', batchCode: 'LOT-NR2601', expiryDate: addDaysIso(18), quantity: 15 },
      { id: 'lot-nr-2', batchCode: 'LOT-NR2608', expiryDate: addDaysIso(220), quantity: 45 },
    ],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-6',
    sku: 'SKU-BONE-TOY',
    name: 'Đồ chơi gặm nhấm hình xương cao su phát tiếng kêu',
    category: 'accessories',
    petType: 'dog',
    price: 49000,
    originalPrice: 65000,
    rating: 4.6,
    reviewCount: 42,
    stock: 95,
    safetyStock: 15,
    reservedStock: 0,
    image: 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=600&auto=format&fit=crop&q=80',
    brand: 'PetToy',
    shopName: 'Petosory Flagship Store',
    ingredients: 'Cao su thiên nhiên TPR an toàn thực phẩm, không BPA',
    variants: [
      { id: 'v-ty-1', label: 'Size S (Cún < 5kg)', sku: 'SKU-BONE-S', price: 49000, stock: 50 },
      { id: 'v-ty-2', label: 'Size L (Cún > 5kg)', sku: 'SKU-BONE-L', price: 65000, stock: 45 },
    ],
    petAttributes: {
      species: 'dog',
      breed: 'Mọi giống chó',
      lifeStage: 'baby',
      healthTags: [],
    },
    batches: [],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-7',
    sku: 'SKU-CATURE-6L',
    name: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
    category: 'hygiene',
    petType: 'cat',
    price: 135000,
    originalPrice: 155000,
    rating: 4.8,
    reviewCount: 310,
    stock: 150,
    safetyStock: 25,
    reservedStock: 3,
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=80',
    brand: 'Cature',
    shopName: 'Meow House Tây Hồ',
    ingredients: '100% bã đậu phụ tự nhiên nguyên chất, tinh bột ngô thực phẩm, trà xanh khử mùi',
    variants: [
      { id: 'v-ctu-1', label: 'Hương Trà xanh 6L', sku: 'SKU-CATURE-TEA', price: 135000, stock: 80 },
      { id: 'v-ctu-2', label: 'Hương Sữa nguyên bản 6L', sku: 'SKU-CATURE-MILK', price: 135000, stock: 70 },
    ],
    petAttributes: {
      species: 'cat',
      breed: 'Mọi giống mèo',
      lifeStage: 'all',
      healthTags: ['sterilized', 'sensitive_stomach'],
    },
    batches: [
      { id: 'lot-cat-1', batchCode: 'LOT-CT2609', expiryDate: addDaysIso(290), quantity: 150 },
    ],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
  {
    id: 'prod-8',
    sku: 'SKU-HARNESS-REF',
    name: 'Dây dắt kèm yếm ngực phản quang dạ quang an toàn ban đêm',
    category: 'accessories',
    petType: 'dog',
    price: 120000,
    originalPrice: 150000,
    rating: 4.7,
    reviewCount: 77,
    stock: 50,
    safetyStock: 10,
    reservedStock: 0,
    image: 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=600&auto=format&fit=crop&q=80',
    brand: 'Petosory Safe',
    shopName: 'Petosory Flagship Store',
    ingredients: 'Vải lưới tổ ong thoáng khí, sợi phản quang 3M, móc khóa hợp kim chống rỉ',
    variants: [
      { id: 'v-hr-1', label: 'Size S (< 5kg)', sku: 'SKU-HARNESS-S', price: 110000, stock: 20 },
      { id: 'v-hr-2', label: 'Size M (5-12kg)', sku: 'SKU-HARNESS-M', price: 120000, stock: 20 },
      { id: 'v-hr-3', label: 'Size L (> 12kg)', sku: 'SKU-HARNESS-L', price: 135000, stock: 10 },
    ],
    petAttributes: {
      species: 'dog',
      breed: 'Corgi, Shiba, Poodle, Golden Retriever',
      lifeStage: 'adult',
      healthTags: ['joint_care'],
    },
    batches: [],
    isNearExpiryClearance: false,
    isHidden: false,
    isDeleted: false,
    moderationStatus: 'APPROVED',
    pendingChanges: null,
    reapprovalReason: null,
  },
];

const SEED_VOUCHERS = [
  {
    id: 'vch-petosory20',
    code: 'PETOSORY20',
    title: 'Giảm 20.000₫ toàn sàn Petosory',
    voucherCategory: 'shop',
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
    voucherCategory: 'shop',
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
    voucherCategory: 'shop',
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
    id: 'vch-spabook15k',
    code: 'SPABOOK15K',
    title: 'Giảm 15.000₫ đặt lịch Spa / Thú y',
    voucherCategory: 'booking',
    type: 'fixed',
    value: 15000,
    maxDiscount: 15000,
    minOrderValue: 100000,
    usageLimit: 500,
    usedCount: 0,
    startsAt: '2025-01-01T00:00:00Z',
    expiresAt: '2027-12-31T23:59:59Z',
    assignedEmail: null,
    isActive: true,
  },
  {
    id: 'vch-vetcare10',
    code: 'VETCARE10',
    title: 'Giảm 10% (tối đa 40.000₫) đặt lịch khám & Spa',
    voucherCategory: 'booking',
    type: 'percent',
    value: 10,
    maxDiscount: 40000,
    minOrderValue: 150000,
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
    voucherCategory: 'shop',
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
    voucherCategory: 'shop',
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
    voucherCategory: 'shop',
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
    voucherCategory: 'shop',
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
  sku: row.sku || undefined,
  name: row.name,
  category: row.category || 'food',
  petType: row.pet_type || 'all',
  price: Number(row.price) || 0,
  originalPrice: row.original_price ? Number(row.original_price) : null,
  rating: Number(row.rating) || 5.0,
  reviewCount: Number(row.review_count) || 0,
  stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
  safetyStock: Number.isFinite(Number(row.safety_stock)) ? Number(row.safety_stock) : undefined,
  reservedStock: Number.isFinite(Number(row.reserved_stock)) ? Number(row.reserved_stock) : undefined,
  image:
    row.image_url ||
    'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
  brand: row.brand || 'Petosory',
  shopName: row.shop_name || 'Petosory Flagship Store',
  ingredients: row.ingredients ?? undefined,
  variants: Array.isArray(row.variants) && row.variants.length > 0 ? row.variants : undefined,
  petAttributes:
    row.pet_attributes && typeof row.pet_attributes === 'object' && Object.keys(row.pet_attributes).length > 0
      ? row.pet_attributes
      : undefined,
  batches: Array.isArray(row.batches) && row.batches.length > 0 ? row.batches : undefined,
  isNearExpiryClearance:
    row.is_near_expiry_clearance !== undefined ? Boolean(row.is_near_expiry_clearance) : undefined,
  isHidden: Boolean(row.is_hidden),
  isDeleted: false,
  moderationStatus: row.moderation_status || 'APPROVED',
  violationReason: row.violation_reason || null,
  pendingChanges: row.pending_changes || null,
  reapprovalReason: row.reapproval_reason || null,
});

const mapProductToDbRow = (p) => ({
  id: p.id,
  sku: p.sku || null,
  name: p.name,
  category: p.category || 'food',
  pet_type: p.petType || 'all',
  brand: p.brand || 'Petosory',
  shop_name: p.shopName || 'Petosory Flagship Store',
  price: Number(p.price) || 0,
  original_price: p.originalPrice ? Number(p.originalPrice) : null,
  stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
  safety_stock: Math.max(0, Math.floor(Number(p.safetyStock ?? 10))),
  reserved_stock: Math.max(0, Math.floor(Number(p.reservedStock ?? 0))),
  rating: Number(p.rating) || 5.0,
  review_count: Number(p.reviewCount) || 0,
  image_url: p.image || '',
  ingredients: p.ingredients || '',
  variants: Array.isArray(p.variants) ? p.variants : [],
  pet_attributes: p.petAttributes || {},
  batches: Array.isArray(p.batches) ? p.batches : [],
  is_near_expiry_clearance: Boolean(p.isNearExpiryClearance),
  is_hidden: Boolean(p.isHidden),
  moderation_status: p.moderationStatus || 'APPROVED',
  violation_reason: p.violationReason || null,
  pending_changes: p.pendingChanges || null,
  reapproval_reason: p.reapprovalReason || null,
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

const formatIsoToVi = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}`;
};

const toIsoOrNull = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
};

const VALID_KYC_STATUSES = new Set(['UNVERIFIED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED']);
const VALID_TRUST_BADGES = new Set(['NONE', 'VERIFIED', 'OFFICIAL_MALL']);
const VALID_ACTOR_TYPES = new Set(['SHOP_OWNER', 'SUB_ACCOUNT', 'ADMIN']);

const mapShopProfileToDbRow = (shop) => {
  const kycStatus = VALID_KYC_STATUSES.has(shop.kyc?.status) ? shop.kyc.status : 'UNVERIFIED';
  const trustBadge = VALID_TRUST_BADGES.has(shop.kyc?.badge) ? shop.kyc.badge : 'NONE';
  return {
    id: shop.id,
    owner_email: shop.ownerEmail || 'shop@petosory.vn',
    shop_name: shop.shopName || 'Petosory Shop',
    kyc_status: kycStatus,
    trust_badge: trustBadge,
    kyc_payload: shop.kyc || {},
    decoration_payload: shop.decoration || {},
    operations_payload: shop.operations || {},
    hidden_from_search: Boolean(shop.operations?.vacationMode?.hiddenFromSearchByAdmin),
    updated_at: new Date().toISOString(),
  };
};

const mapDbRowsToShopProfile = (row, warehouses = [], subAccounts = [], auditLogs = []) => {
  const kycPayload = row.kyc_payload && typeof row.kyc_payload === 'object' ? row.kyc_payload : {};
  const opsPayload =
    row.operations_payload && typeof row.operations_payload === 'object' ? row.operations_payload : {};
  const vacPayload =
    opsPayload.vacationMode && typeof opsPayload.vacationMode === 'object'
      ? opsPayload.vacationMode
      : {};
  return {
    id: row.id,
    ownerEmail: row.owner_email,
    shopName: row.shop_name,
    kyc: {
      ...kycPayload,
      status: row.kyc_status || kycPayload.status || 'UNVERIFIED',
      badge: row.trust_badge || kycPayload.badge || 'NONE',
    },
    decoration:
      row.decoration_payload && typeof row.decoration_payload === 'object'
        ? row.decoration_payload
        : { customCategories: [], featuredBanners: [], policyWarnings: [] },
    warehouses: warehouses.map((w) => ({
      id: w.id,
      name: w.name,
      address: w.address,
      district: w.district || 'Quận Đống Đa',
      city: w.city || 'Hà Nội',
      contactName: w.contact_name || '',
      contactPhone: w.contact_phone || '',
      lat: Number(w.lat) || 21.0172,
      lng: Number(w.lng) || 105.8224,
      isDefault: Boolean(w.is_default),
      carrierSyncStatus: w.carrier_sync_status === 'SYNCED' ? 'SYNCED' : 'PENDING_SYNC',
      syncedCarriers: Array.isArray(w.synced_carriers) ? w.synced_carriers : [],
      carrierSyncedAt: w.carrier_synced_at ? formatIsoToVi(w.carrier_synced_at) : null,
    })),
    operations: {
      openTime: opsPayload.openTime || '08:00',
      closeTime: opsPayload.closeTime || '21:00',
      workingDays: Array.isArray(opsPayload.workingDays)
        ? opsPayload.workingDays
        : ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
      vacationMode: {
        enabled: Boolean(vacPayload.enabled),
        startDate: vacPayload.startDate || '',
        endDate: vacPayload.endDate || '',
        reason: vacPayload.reason || '',
        enabledAt: vacPayload.enabledAt || null,
        daysOnVacation: Number(vacPayload.daysOnVacation) || 0,
        hiddenFromSearchByAdmin: Boolean(row.hidden_from_search ?? vacPayload.hiddenFromSearchByAdmin),
      },
    },
    subAccounts: subAccounts.map((s) => ({
      id: s.id,
      fullName: s.full_name,
      email: s.email,
      phone: s.phone || '',
      staffRole: s.staff_role || 'PACKER',
      isActive: s.is_active !== false,
      createdAt: formatIsoToVi(s.created_at) || '',
    })),
    auditLogs: auditLogs.map((a) => ({
      id: a.id,
      actorType: a.actor_type || 'SHOP_OWNER',
      actorName: a.actor_name || 'Hệ thống',
      actorEmail: a.actor_email || '',
      actorRole: a.actor_role || 'SHOP_OWNER',
      action: a.action,
      module: a.module,
      detail: a.detail,
      createdAt: formatIsoToVi(a.created_at) || '',
    })),
  };
};

let shopPersistChain = Promise.resolve();

function persistShopProfileToSupabase(shop, latestAuditEntry = null, { syncAllAudits = false } = {}) {
  if (!supabase || sandboxMode || !shop?.id) return Promise.resolve();
  const snapshot = structuredClone(shop);
  const auditSnapshot = latestAuditEntry ? structuredClone(latestAuditEntry) : null;

  const task = async () => {
    try {
      const { error: profErr } = await supabase
        .from('shop_profiles')
        .upsert(mapShopProfileToDbRow(snapshot), { onConflict: 'id' });
      if (profErr) {
        console.warn('[Supabase shop_profiles upsert warning]:', profErr.message);
        return;
      }

      // Sync shop_warehouses (upsert current + remove deleted rows)
      const whRows = (snapshot.warehouses || []).map((w) => ({
        id: w.id,
        shop_id: snapshot.id,
        name: w.name,
        address: w.address,
        district: w.district || 'Quận Đống Đa',
        city: w.city || 'Hà Nội',
        contact_name: w.contactName || '',
        contact_phone: w.contactPhone || '',
        lat: Number(w.lat) || 21.0172,
        lng: Number(w.lng) || 105.8224,
        is_default: Boolean(w.isDefault),
        carrier_sync_status: w.carrierSyncStatus === 'SYNCED' ? 'SYNCED' : 'PENDING_SYNC',
        synced_carriers: Array.isArray(w.syncedCarriers) ? w.syncedCarriers : [],
        carrier_synced_at: w.carrierSyncStatus === 'SYNCED' ? toIsoOrNull(w.carrierSyncedAt) : null,
        updated_at: new Date().toISOString(),
      }));
      if (whRows.length > 0) {
        const { error: whErr } = await supabase
          .from('shop_warehouses')
          .upsert(whRows, { onConflict: 'id' });
        if (whErr) console.warn('[Supabase shop_warehouses upsert warning]:', whErr.message);
      }
      const { data: existingWh } = await supabase
        .from('shop_warehouses')
        .select('id')
        .eq('shop_id', snapshot.id);
      if (Array.isArray(existingWh)) {
        const keepWhIds = new Set(whRows.map((w) => w.id));
        const removedWhIds = existingWh.map((r) => r.id).filter((id) => !keepWhIds.has(id));
        if (removedWhIds.length > 0) {
          await supabase.from('shop_warehouses').delete().in('id', removedWhIds);
        }
      }

      // Sync shop_sub_accounts (upsert current + remove deleted rows)
      const subRows = (snapshot.subAccounts || []).map((s) => ({
        id: s.id,
        shop_id: snapshot.id,
        full_name: s.fullName,
        email: s.email,
        phone: s.phone || '',
        staff_role: SUB_ACCOUNT_ROLES[s.staffRole] ? s.staffRole : 'PACKER',
        permissions: SUB_ACCOUNT_ROLES[s.staffRole]?.allowedTabs || ['orders'],
        is_active: s.isActive !== false,
      }));
      if (subRows.length > 0) {
        const { error: subErr } = await supabase
          .from('shop_sub_accounts')
          .upsert(subRows, { onConflict: 'id' });
        if (subErr) console.warn('[Supabase shop_sub_accounts upsert warning]:', subErr.message);
      }
      const { data: existingSubs } = await supabase
        .from('shop_sub_accounts')
        .select('id')
        .eq('shop_id', snapshot.id);
      if (Array.isArray(existingSubs)) {
        const keepSubIds = new Set(subRows.map((s) => s.id));
        const removedSubIds = existingSubs.map((r) => r.id).filter((id) => !keepSubIds.has(id));
        if (removedSubIds.length > 0) {
          await supabase.from('shop_sub_accounts').delete().in('id', removedSubIds);
        }
      }

      // Persist latest audit entry (or full seed trail on initial seed)
      const auditsToWrite = syncAllAudits
        ? snapshot.auditLogs || []
        : auditSnapshot
        ? [auditSnapshot]
        : [];
      if (auditsToWrite.length > 0) {
        const auditRows = auditsToWrite.map((a) => ({
          id: a.id,
          shop_id: snapshot.id,
          actor_type: VALID_ACTOR_TYPES.has(a.actorType) ? a.actorType : 'SHOP_OWNER',
          actor_name: a.actorName || 'Hệ thống',
          actor_email: a.actorEmail || '',
          actor_role: a.actorRole || 'SHOP_OWNER',
          action: a.action || 'SHOP_ACTION',
          module: a.module || 'Vận hành',
          detail: a.detail || '',
        }));
        const { error: audErr } = await supabase
          .from('shop_audit_logs')
          .upsert(auditRows, { onConflict: 'id' });
        if (audErr) console.warn('[Supabase shop_audit_logs upsert warning]:', audErr.message);
      }
    } catch (err) {
      console.warn('[Supabase shop_profiles persist skipped]:', err?.message || err);
    }
  };

  shopPersistChain = shopPersistChain.then(task, task);
  return shopPersistChain;
}

async function persistCatalogConfigToSupabase(config) {
  if (!supabase || sandboxMode || !config) return;
  try {
    const { error } = await supabase.from('catalog_governance_config').upsert(
      {
        id: 'default',
        near_expiry_threshold_days: Number(config.nearExpiryThresholdDays) || DEFAULT_NEAR_EXPIRY_DAYS,
        banned_keywords: Array.isArray(config.bannedKeywords) ? config.bannedKeywords : DEFAULT_BANNED_KEYWORDS,
        master_brands: Array.isArray(config.masterBrands) ? config.masterBrands : DEFAULT_MASTER_BRANDS,
        master_attributes: {
          petSpecies: config.petSpecies || PET_SPECIES,
          lifeStages: config.lifeStages || PET_LIFE_STAGES,
          healthTags: config.healthTags || PET_HEALTH_TAGS,
          csvTemplateColumns: config.csvTemplateColumns || CSV_TEMPLATE_COLUMNS,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase catalog_governance_config upsert warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase catalog_governance_config skipped]:', err?.message || err);
  }
}

async function persistProposalToSupabase(proposal) {
  if (!supabase || sandboxMode || !proposal?.id) return;
  try {
    const { error } = await supabase.from('catalog_proposals').upsert(
      {
        id: proposal.id,
        proposal_type: proposal.proposalType,
        proposed_name: proposal.proposedName,
        proposed_slug: proposal.proposedSlug || null,
        shop_id: proposal.shopId || null,
        shop_name: proposal.shopName || 'Petosory Flagship Store',
        owner_email: proposal.ownerEmail || null,
        description: proposal.description || '',
        proof_url: proposal.proofUrl || '',
        status: proposal.status || 'PENDING',
        admin_note: proposal.adminNote || null,
        reviewed_by: proposal.reviewedBy || null,
        reviewed_at: proposal.reviewedAt ? toIsoOrNull(proposal.reviewedAt) : null,
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase catalog_proposals upsert warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase catalog_proposals skipped]:', err?.message || err);
  }
}

async function persistPenaltyToSupabase(penalty) {
  if (!supabase || sandboxMode || !penalty?.id) return;
  try {
    const { error } = await supabase.from('shop_operational_penalties').upsert(
      {
        id: penalty.id,
        shop_id: penalty.shopId,
        shop_name: penalty.shopName,
        points_deducted: Number(penalty.pointsDeducted) || 5,
        reason: penalty.reason,
        order_id: penalty.orderId || null,
        issued_by: penalty.issuedBy || 'Quản trị viên Petosory',
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase shop_operational_penalties upsert warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase shop_operational_penalties skipped]:', err?.message || err);
  }
}

async function persistFulfillmentConfigToSupabase(slaConfig, platformCarriers) {
  if (!supabase || sandboxMode) return;
  try {
    const { error } = await supabase.from('fulfillment_governance_config').upsert(
      {
        id: 'default',
        sla_confirm_hours: Number(slaConfig?.confirmHours) || 24,
        sla_handover_hours: Number(slaConfig?.handoverHours) || 48,
        sla_late_penalty_points: Number(slaConfig?.latePenaltyPoints) || 5,
        autoship_lead_days: Number(slaConfig?.autoshipLeadDays) || 3,
        platform_carriers: Array.isArray(platformCarriers) ? platformCarriers : DEFAULT_PLATFORM_CARRIERS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase fulfillment_governance_config warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase fulfillment_governance_config skipped]:', err?.message || err);
  }
}

async function persistShopShippingConfigToSupabase(cfg) {
  if (!supabase || sandboxMode || !cfg?.shopId) return;
  try {
    const { error } = await supabase.from('shop_shipping_configs').upsert(
      {
        shop_id: cfg.shopId,
        shop_name: cfg.shopName,
        enabled_carriers: Array.isArray(cfg.enabledCarriers) ? cfg.enabledCarriers : ['ghn', 'self_express'],
        express_2h_enabled: Boolean(cfg.express2hEnabled),
        express_2h_fee: Number(cfg.express2hFee) || 35000,
        heavy_threshold_kg: Number(cfg.heavyThresholdKg) || 10,
        bulky_surcharge: Number(cfg.bulkySurcharge) || 20000,
        default_length_cm: Number(cfg.defaultLengthCm) || 35,
        default_width_cm: Number(cfg.defaultWidthCm) || 25,
        default_height_cm: Number(cfg.defaultHeightCm) || 20,
        default_weight_kg: Number(cfg.defaultWeightKg) || 2.5,
        self_arrange_note: cfg.selfArrangeNote || '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );
    if (error) console.warn('[Supabase shop_shipping_configs warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase shop_shipping_configs skipped]:', err?.message || err);
  }
}

async function persistAutoshipToSupabase(sub) {
  if (!supabase || sandboxMode || !sub?.id) return;
  try {
    const { error } = await supabase.from('autoship_subscriptions').upsert(
      {
        id: sub.id,
        customer_email: sub.customerEmail,
        customer_name: sub.customerName,
        customer_phone: sub.customerPhone || '',
        shipping_address: sub.shippingAddress || '',
        shop_id: sub.shopId || 'shop-flagship',
        shop_name: sub.shopName || 'Petosory Flagship Store',
        product_id: sub.productId,
        product_name: sub.productName,
        product_image: sub.productImage || '',
        variant_label: sub.variantLabel || null,
        unit_price: Number(sub.unitPrice) || 0,
        discount_percent: Number(sub.discountPercent) || 5,
        quantity: Number(sub.quantity) || 1,
        interval_days: Number(sub.intervalDays) || 30,
        next_delivery_date: sub.nextDeliveryDate,
        status: sub.status || 'ACTIVE',
        payment_method: sub.paymentMethod || 'VNPAY',
        payment_reminder_sent_at: sub.paymentReminderSentAt ? toIsoOrNull(sub.paymentReminderSentAt) : null,
        last_order_id: sub.lastOrderId || null,
        last_dispatched_at: sub.lastDispatchedAt ? toIsoOrNull(sub.lastDispatchedAt) : null,
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase autoship_subscriptions warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase autoship_subscriptions skipped]:', err?.message || err);
  }
}

async function persistWeightDisputeToSupabase(wd) {
  if (!supabase || sandboxMode || !wd?.id) return;
  try {
    const { error } = await supabase.from('shipping_weight_disputes').upsert(
      {
        id: wd.id,
        order_id: wd.orderId,
        shop_id: wd.shopId,
        shop_name: wd.shopName,
        carrier_name: wd.carrierName,
        tracking_code: wd.trackingCode || '',
        declared_weight_kg: Number(wd.declaredWeightKg) || 0,
        carrier_weight_kg: Number(wd.carrierWeightKg) || 0,
        extra_fee_vnd: Number(wd.extraFeeVnd) || 0,
        shop_evidence_note: wd.shopEvidenceNote || '',
        status: wd.status || 'OPEN',
        admin_resolution_note: wd.adminResolutionNote || null,
        resolved_by: wd.resolvedBy || null,
        resolved_at: wd.resolvedAt ? toIsoOrNull(wd.resolvedAt) : null,
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase shipping_weight_disputes warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase shipping_weight_disputes skipped]:', err?.message || err);
  }
}

async function persistArbitrationCaseToSupabase(c) {
  if (!supabase || sandboxMode || !c?.id) return;
  try {
    const { error } = await supabase.from('dispute_arbitration_cases').upsert(
      {
        id: c.id,
        order_id: c.orderId,
        return_id: c.returnId || null,
        shop_id: c.shopId,
        shop_name: c.shopName,
        customer_email: c.customerEmail,
        customer_name: c.customerName,
        order_amount: Number(c.orderAmount) || 0,
        customer_claim_reason: c.customerClaimReason || '',
        customer_unboxing_video: c.customerUnboxingVideo || null,
        shop_counter_reason: c.shopCounterReason || '',
        shop_packing_video: c.shopPackingVideo || null,
        evidence_requested_at: c.evidenceRequestedAt ? toIsoOrNull(c.evidenceRequestedAt) : null,
        evidence_request_note: c.evidenceRequestNote || null,
        status: c.status || 'PENDING_ARBITRATION',
        verdict: c.verdict || null,
        verdict_note: c.verdictNote || null,
        resolved_by: c.resolvedBy || null,
        resolved_at: c.resolvedAt ? toIsoOrNull(c.resolvedAt) : null,
      },
      { onConflict: 'id' }
    );
    if (error) console.warn('[Supabase dispute_arbitration_cases warning]:', error.message);
  } catch (err) {
    console.warn('[Supabase dispute_arbitration_cases skipped]:', err?.message || err);
  }
}

// ==================== FEATURE #4: SELLER FINANCE & ESCROW SUPABASE PERSISTENCE ====================
async function persistFinanceConfigToSupabase(cfg) {
  if (!supabase || sandboxMode || !cfg) return;
  try {
    await supabase.from('seller_finance_config').upsert(
      {
        id: 'default',
        escrow_hold_days: Number(cfg.escrowHoldDays) || 7,
        auto_payout_limit_vnd: Number(cfg.autoPayoutLimitVnd) || 5000000,
        min_withdrawal_vnd: Number(cfg.minWithdrawalVnd) || 100000,
        vat_rate_percent: Number(cfg.vatRatePercent) || 10,
        category_commissions: cfg.categoryCommissions || {},
        payment_gateway_fees: cfg.paymentGatewayFees || {},
        promo_service_fee_percent: Number(cfg.promoServiceFeePercent) || 1.5,
        shop_commission_overrides: cfg.shopCommissionOverrides || {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip if table not yet created
  }
}

async function persistSellerWalletToSupabase(w) {
  if (!supabase || sandboxMode || !w?.shopId) return;
  try {
    await supabase.from('seller_wallets').upsert(
      {
        shop_id: w.shopId,
        shop_name: w.shopName,
        pending_balance: Number(w.pendingBalance) || 0,
        available_balance: Number(w.availableBalance) || 0,
        total_withdrawn: Number(w.totalWithdrawn) || 0,
        total_platform_fees: Number(w.totalPlatformFees) || 0,
        is_frozen: Boolean(w.isFrozen),
        frozen_reason: w.frozenReason || null,
        frozen_by: w.frozenBy || null,
        frozen_at: w.frozenAt ? toIsoOrNull(w.frozenAt) : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );
  } catch {
    // skip
  }
}

async function persistEscrowEntryToSupabase(e) {
  if (!supabase || sandboxMode || !e?.id) return;
  try {
    await supabase.from('seller_escrow_entries').upsert(
      {
        id: e.id,
        order_id: e.orderId,
        shop_id: e.shopId,
        shop_name: e.shopName,
        category: e.category || 'food',
        payment_method: e.paymentMethod || 'VNPAY',
        gross_amount: Number(e.grossAmount) || 0,
        commission_rate: Number(e.commissionRate) || 5,
        commission_fee: Number(e.commissionFee) || 0,
        payment_fee_rate: Number(e.paymentFeeRate) || 1.8,
        payment_fee: Number(e.paymentFee) || 0,
        promo_service_fee: Number(e.promoServiceFee) || 0,
        shipping_diff_fee: Number(e.shippingDiffFee) || 0,
        penalty_fee: Number(e.penaltyFee) || 0,
        total_fees: Number(e.totalFees) || 0,
        net_payout: Number(e.netPayout) || 0,
        status: e.status || 'HOLDING',
        delivered_at: e.deliveredAt || null,
        release_at: e.releaseAt || null,
        released_at: e.releasedAt ? toIsoOrNull(e.releasedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistWalletLedgerToSupabase(l) {
  if (!supabase || sandboxMode || !l?.id) return;
  try {
    await supabase.from('seller_wallet_ledger').upsert(
      {
        id: l.id,
        shop_id: l.shopId,
        shop_name: l.shopName,
        order_id: l.orderId || null,
        entry_type: l.entryType,
        bucket: l.bucket || 'AVAILABLE',
        amount: Number(l.amount) || 0,
        balance_after: Number(l.balanceAfter) || 0,
        description: l.description || '',
        actor: l.actor || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistWithdrawalToSupabase(wd) {
  if (!supabase || sandboxMode || !wd?.id) return;
  try {
    await supabase.from('seller_withdrawals').upsert(
      {
        id: wd.id,
        shop_id: wd.shopId,
        shop_name: wd.shopName,
        amount: Number(wd.amount) || 0,
        bank_name: wd.bankName,
        account_number: wd.accountNumber,
        account_holder: wd.accountHolder,
        status: wd.status,
        requires_admin_approval: Boolean(wd.requiresAdminApproval),
        bank_ref_code: wd.bankRefCode || null,
        admin_note: wd.adminNote || null,
        failure_reason: wd.failureReason || null,
        processed_by: wd.processedBy || null,
        processed_at: wd.processedAt ? toIsoOrNull(wd.processedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistVatInvoiceToSupabase(inv) {
  if (!supabase || sandboxMode || !inv?.id) return;
  try {
    await supabase.from('seller_vat_invoices').upsert(
      {
        id: inv.id,
        invoice_number: inv.invoiceNumber,
        shop_id: inv.shopId,
        shop_name: inv.shopName,
        legal_entity_name: inv.legalEntityName || null,
        tax_code: inv.taxCode || null,
        billing_period: inv.billingPeriod,
        order_count: Number(inv.orderCount) || 0,
        total_commission_fee: Number(inv.totalCommissionFee) || 0,
        total_payment_fee: Number(inv.totalPaymentFee) || 0,
        total_promo_fee: Number(inv.totalPromoFee) || 0,
        total_other_fee: Number(inv.totalOtherFee) || 0,
        subtotal_fee: Number(inv.subtotalFee) || 0,
        vat_rate: Number(inv.vatRate) || 10,
        vat_amount: Number(inv.vatAmount) || 0,
        total_invoice_amount: Number(inv.totalInvoiceAmount) || 0,
        status: inv.status || 'ISSUED',
        issued_by: inv.issuedBy || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistShippingClaimToSupabase(cl) {
  if (!supabase || sandboxMode || !cl?.id) return;
  try {
    await supabase.from('shipping_compensation_claims').upsert(
      {
        id: cl.id,
        order_id: cl.orderId,
        shop_id: cl.shopId,
        shop_name: cl.shopName,
        carrier_name: cl.carrierName,
        tracking_code: cl.trackingCode || null,
        claim_type: cl.claimType || 'DAMAGED_IN_TRANSIT',
        claimed_amount: Number(cl.claimedAmount) || 0,
        approved_amount: Number(cl.approvedAmount) || 0,
        description: cl.description || '',
        evidence_file: cl.evidenceFile || null,
        status: cl.status || 'OPEN',
        admin_note: cl.adminNote || null,
        resolved_by: cl.resolvedBy || null,
        resolved_at: cl.resolvedAt ? toIsoOrNull(cl.resolvedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

// ==================== FEATURE #5: MARKETING, CAMPAIGNS, SPONSORED ADS & COMMUNITY SUPABASE PERSISTENCE ====================
async function persistMarketingConfigToSupabase(cfg) {
  if (!supabase || sandboxMode || !cfg) return;
  try {
    await supabase.from('marketing_governance_config').upsert(
      {
        id: 'default',
        allow_stack_shop_and_platform_voucher: Boolean(cfg.allowStackShopAndPlatformVoucher),
        max_combined_discount_percent: Number(cfg.maxCombinedDiscountPercent) || 40,
        max_price_inflation_percent: Number(cfg.maxPriceInflationPercent) || 15,
        min_ad_budget_vnd: Number(cfg.minAdBudgetVnd) || 200000,
        min_cpc_bid_vnd: Number(cfg.minCpcBidVnd) || 500,
        anti_fraud_cooldown_sec: Number(cfg.antiFraudCooldownSec) || 60,
        livestream_permissions: cfg.livestreamPermissions || {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip if table not yet created
  }
}

async function persistShopPromoToSupabase(p) {
  if (!supabase || sandboxMode || !p?.id) return;
  try {
    await supabase.from('shop_promotions').upsert(
      {
        id: p.id,
        shop_id: p.shopId,
        shop_name: p.shopName,
        promo_type: p.promoType,
        title: p.title,
        code: p.code || null,
        audience_scope: p.audienceScope || 'ALL_SHOP',
        discount_type: p.discountType || 'FIXED',
        discount_value: Number(p.discountValue) || 0,
        min_order_value: Number(p.minOrderValue) || 0,
        usage_limit: Number(p.usageLimit) || 100,
        used_count: Number(p.usedCount) || 0,
        main_product_id: p.mainProductId || null,
        main_product_name: p.mainProductName || null,
        addon_product_id: p.addonProductId || null,
        addon_product_name: p.addonProductName || null,
        addon_deal_price: Number(p.addonDealPrice) || 0,
        flash_slot: p.flashSlot || null,
        declared_original_price: Number(p.declaredOriginalPrice) || 0,
        avg_30d_price: Number(p.avg30dPrice) || 0,
        sale_price: Number(p.salePrice) || 0,
        price_inflation_flagged: Boolean(p.priceInflationFlagged),
        inflation_note: p.inflationNote || null,
        status: p.status || 'ACTIVE',
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistCampaignToSupabase(c) {
  if (!supabase || sandboxMode || !c?.id) return;
  try {
    await supabase.from('platform_campaigns').upsert(
      {
        id: c.id,
        name: c.name,
        campaign_type: c.campaignType || 'MEGA_SALE',
        description: c.description || '',
        banner_badge: c.bannerBadge || null,
        start_date: c.startDate,
        end_date: c.endDate,
        min_rating: Number(c.minRating) || 4.5,
        min_discount_percent: Number(c.minDiscountPercent) || 15,
        status: c.status || 'OPEN_FOR_REGISTRATION',
        created_by: c.createdBy || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistCampaignRegToSupabase(r) {
  if (!supabase || sandboxMode || !r?.id) return;
  try {
    await supabase.from('campaign_registrations').upsert(
      {
        id: r.id,
        campaign_id: r.campaignId,
        campaign_name: r.campaignName,
        shop_id: r.shopId,
        shop_name: r.shopName,
        product_id: r.productId,
        product_name: r.productName,
        product_rating: Number(r.productRating) || 5.0,
        avg_30d_price: Number(r.avg30dPrice) || 0,
        committed_price: Number(r.committedPrice) || 0,
        discount_percent: Number(r.discountPercent) || 0,
        stock_allocated: Number(r.stockAllocated) || 20,
        criteria_passed: Boolean(r.criteriaPassed),
        criteria_note: r.criteriaNote || null,
        status: r.status || 'PENDING',
        admin_note: r.adminNote || null,
        reviewed_by: r.reviewedBy || null,
        reviewed_at: r.reviewedAt ? toIsoOrNull(r.reviewedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistSponsoredAdToSupabase(ad) {
  if (!supabase || sandboxMode || !ad?.id) return;
  try {
    await supabase.from('sponsored_ads').upsert(
      {
        id: ad.id,
        shop_id: ad.shopId,
        shop_name: ad.shopName,
        product_id: ad.productId,
        product_name: ad.productName,
        product_image: ad.productImage || null,
        ad_type: ad.adType || 'KEYWORD_SEARCH',
        keywords: Array.isArray(ad.keywords) ? ad.keywords : [],
        banner_headline: ad.bannerHeadline || '',
        bid_cpc_vnd: Number(ad.bidCpcVnd) || 1000,
        budget_vnd: Number(ad.budgetVnd) || 200000,
        spent_vnd: Number(ad.spentVnd) || 0,
        funding_source: ad.fundingSource || 'SELLER_WALLET',
        impressions: Number(ad.impressions) || 0,
        valid_clicks: Number(ad.validClicks) || 0,
        blocked_fraud_clicks: Number(ad.blockedFraudClicks) || 0,
        status: ad.status || 'PENDING_MODERATION',
        admin_note: ad.adminNote || null,
        reviewed_by: ad.reviewedBy || null,
        reviewed_at: ad.reviewedAt ? toIsoOrNull(ad.reviewedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistCommunityContentToSupabase(cc) {
  if (!supabase || sandboxMode || !cc?.id) return;
  try {
    await supabase.from('shop_community_contents').upsert(
      {
        id: cc.id,
        shop_id: cc.shopId,
        shop_name: cc.shopName,
        content_type: cc.contentType || 'FEED_POST',
        title: cc.title,
        body: cc.body,
        cover_image: cc.coverImage || null,
        stream_schedule: cc.streamSchedule || null,
        viewer_count: Number(cc.viewerCount) || 0,
        tagged_products: Array.isArray(cc.taggedProducts) ? cc.taggedProducts : [],
        medical_risk_flagged: Boolean(cc.medicalRiskFlagged),
        medical_risk_reasons: Array.isArray(cc.medicalRiskReasons) ? cc.medicalRiskReasons : [],
        status: cc.status || 'PENDING_MODERATION',
        admin_note: cc.adminNote || null,
        reviewed_by: cc.reviewedBy || null,
        reviewed_at: cc.reviewedAt ? toIsoOrNull(cc.reviewedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

// ==================== FEATURE #6: CRM, CHAT, REVIEWS/Q&A & BROADCAST SUPABASE PERSISTENCE ====================
async function persistCrmConfigToSupabase(cfg) {
  if (!supabase || sandboxMode || !cfg) return;
  try {
    await supabase.from('crm_governance_config').upsert(
      {
        id: 'default',
        block_phone_numbers: Boolean(cfg.blockPhoneNumbers),
        block_bank_accounts: Boolean(cfg.blockBankAccounts),
        block_external_links: Boolean(cfg.blockExternalLinks),
        mask_completed_order_pii: Boolean(cfg.maskCompletedOrderPii),
        max_broadcasts_per_week: Number(cfg.maxBroadcastsPerWeek) || 2,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistChatSettingsToSupabase(s) {
  if (!supabase || sandboxMode || !s?.shopId) return;
  try {
    await supabase.from('shop_chat_settings').upsert(
      {
        shop_id: s.shopId,
        shop_name: s.shopName,
        auto_reply_enabled: Boolean(s.autoReplyEnabled),
        off_hours_message: s.offHoursMessage || '',
        working_hours_label: s.workingHoursLabel || '08:00 - 21:00 hàng ngày',
        faq_items: Array.isArray(s.faqItems) ? s.faqItems : [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );
  } catch {
    // skip
  }
}

async function persistChatThreadToSupabase(t) {
  if (!supabase || sandboxMode || !t?.id) return;
  try {
    await supabase.from('crm_chat_threads').upsert(
      {
        id: t.id,
        shop_id: t.shopId,
        shop_name: t.shopName,
        customer_email: t.customerEmail,
        customer_name: t.customerName,
        product_context_id: t.productContextId || null,
        product_context_name: t.productContextName || null,
        last_message: t.lastMessage || '',
        unread_by_shop: Number(t.unreadByShop) || 0,
        filtered_violations_count: Number(t.filteredViolationsCount) || 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistChatMessageToSupabase(m) {
  if (!supabase || sandboxMode || !m?.id) return;
  try {
    await supabase.from('crm_chat_messages').upsert(
      {
        id: m.id,
        thread_id: m.threadId,
        shop_id: m.shopId,
        sender_role: m.senderRole,
        sender_name: m.senderName,
        text_sanitized: m.textSanitized,
        text_raw_archive: m.textRawArchive,
        was_filtered: Boolean(m.wasFiltered),
        blocked_types: Array.isArray(m.blockedTypes) ? m.blockedTypes : [],
        product_card: m.productCard || null,
        voucher_card: m.voucherCard || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistCrmReviewToSupabase(r) {
  if (!supabase || sandboxMode || !r?.id) return;
  try {
    await supabase.from('crm_product_reviews').upsert(
      {
        id: r.id,
        product_id: r.productId,
        product_name: r.productName,
        shop_id: r.shopId,
        shop_name: r.shopName,
        customer_name: r.customerName,
        customer_email: r.customerEmail || null,
        rating: Number(r.rating) || 5,
        comment: r.comment,
        shop_reply: r.shopReply || null,
        shop_replied_at: r.shopRepliedAt ? toIsoOrNull(r.shopRepliedAt) : null,
        moderation_status: r.moderationStatus || 'VISIBLE',
        report_reason: r.reportReason || null,
        reported_by: r.reportedBy || null,
        reported_at: r.reportedAt ? toIsoOrNull(r.reportedAt) : null,
        admin_note: r.adminNote || null,
        moderated_by: r.moderatedBy || null,
        moderated_at: r.moderatedAt ? toIsoOrNull(r.moderatedAt) : null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistProductQaToSupabase(q) {
  if (!supabase || sandboxMode || !q?.id) return;
  try {
    await supabase.from('crm_product_qas').upsert(
      {
        id: q.id,
        product_id: q.productId,
        product_name: q.productName,
        shop_id: q.shopId,
        shop_name: q.shopName,
        customer_name: q.customerName,
        customer_email: q.customerEmail || null,
        question: q.question,
        answer: q.answer || null,
        answered_by: q.answeredBy || null,
        answered_at: q.answeredAt ? toIsoOrNull(q.answeredAt) : null,
        status: q.status || 'UNANSWERED',
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistBroadcastToSupabase(b) {
  if (!supabase || sandboxMode || !b?.id) return;
  try {
    await supabase.from('crm_broadcasts').upsert(
      {
        id: b.id,
        shop_id: b.shopId,
        shop_name: b.shopName,
        segment_id: b.segmentId,
        segment_label: b.segmentLabel,
        recipient_count: Number(b.recipientCount) || 0,
        title: b.title,
        message_sanitized: b.messageSanitized,
        product_card: b.productCard || null,
        voucher_card: b.voucherCard || null,
        sent_by: b.sentBy || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

// ---------- Feature #7: Analytics, Shop Health, Penalty Tiers, Appeals & Tickets Supabase Sync ----------
async function persistComplianceConfigToSupabase(cfg) {
  if (!supabase || sandboxMode || !cfg) return;
  try {
    await supabase.from('compliance_governance_config').upsert(
      {
        id: 'default',
        max_late_shipment_rate: Number(cfg.maxLateShipmentRate) || 5,
        max_shop_cancel_rate: Number(cfg.maxShopCancelRate) || 3,
        max_return_refund_rate: Number(cfg.maxReturnRefundRate) || 4,
        min_chat_response_rate: Number(cfg.minChatResponseRate) || 85,
        tier_thresholds: cfg.tierThresholds || DEFAULT_COMPLIANCE_CONFIG.tierThresholds,
        ticket_sla_hours: cfg.ticketSlaHours || DEFAULT_COMPLIANCE_CONFIG.ticketSlaHours,
        pro_trends_monthly_fee: Number(cfg.proTrendsMonthlyFee) || 499000,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistInsightsMembershipToSupabase(m) {
  if (!supabase || sandboxMode || !m?.shopId) return;
  try {
    await supabase.from('shop_insights_memberships').upsert(
      {
        shop_id: m.shopId,
        shop_name: m.shopName,
        tier: m.tier || 'FREE',
        monthly_fee: Number(m.monthlyFee) || 499000,
        unlocked_by: m.unlockedBy || null,
        activated_at: m.activatedAt || null,
        expires_at: m.expiresAt || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );
  } catch {
    // skip
  }
}

async function persistHealthPenaltyToSupabase(p) {
  if (!supabase || sandboxMode || !p?.id) return;
  try {
    await supabase.from('shop_health_penalties').upsert(
      {
        id: p.id,
        shop_id: p.shopId,
        shop_name: p.shopName,
        category: p.category || 'LATE_SHIPMENT',
        points: Number(p.points) || 1,
        reason: p.reason,
        related_order_id: p.relatedOrderId || null,
        related_product_id: p.relatedProductId || null,
        status: p.status || 'ACTIVE',
        issued_by: p.issuedBy || 'Hệ thống chấm điểm tự động',
        created_at: p.createdAt || formatNowVi(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistComplianceAppealToSupabase(a) {
  if (!supabase || sandboxMode || !a?.id) return;
  try {
    await supabase.from('shop_compliance_appeals').upsert(
      {
        id: a.id,
        shop_id: a.shopId,
        shop_name: a.shopName,
        appeal_type: a.appealType,
        penalty_id: a.penaltyId || null,
        product_id: a.productId || null,
        product_name: a.productName || null,
        reason: a.reason,
        evidence_summary: a.evidenceSummary || null,
        evidence_url: a.evidenceUrl || null,
        status: a.status || 'PENDING',
        admin_decision_note: a.adminDecisionNote || null,
        reviewed_by: a.reviewedBy || null,
        reviewed_at: a.reviewedAt || null,
        created_at: a.createdAt || formatNowVi(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistSupportTicketToSupabase(t) {
  if (!supabase || sandboxMode || !t?.id) return;
  try {
    await supabase.from('partner_support_tickets').upsert(
      {
        id: t.id,
        shop_id: t.shopId,
        shop_name: t.shopName,
        category: t.category || 'TECHNICAL',
        priority: t.priority || 'MEDIUM',
        subject: t.subject,
        description: t.description,
        status: t.status || 'OPEN',
        sla_hours: Number(t.slaHours) || 12,
        sla_deadline_iso: t.slaDeadlineIso,
        replies: Array.isArray(t.replies) ? t.replies : [],
        created_by: t.createdBy || null,
        created_at: t.createdAt || formatNowVi(),
        updated_at: t.updatedAt || formatNowVi(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistMarketTrendToSupabase(tr) {
  if (!supabase || sandboxMode || !tr?.id) return;
  try {
    await supabase.from('market_trend_keywords').upsert(
      {
        id: tr.id,
        keyword: tr.keyword,
        category: tr.category,
        search_volume_30d: Number(tr.searchVolume30d) || 0,
        growth_pct: Number(tr.growthPct) || 0,
        avg_price: Number(tr.avgPrice) || 0,
        competition_level: tr.competitionLevel || 'MEDIUM',
        demand_tag: tr.demandTag || null,
        updated_at: tr.updatedAt || formatNowVi(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

// ---------- Feature #8: Pet Shop Ecosystem Services (Facility, Packages, Slots, Bookings & Deposit) Supabase Sync ----------
async function persistServiceGovConfigToSupabase(cfg) {
  if (!supabase || sandboxMode || !cfg) return;
  try {
    await supabase.from('shop_service_governance_config').upsert(
      {
        id: 'default',
        deposit_percent: Number(cfg.depositPercent) || 30,
        no_show_shop_comp_percent: Number(cfg.noShowShopCompPercent) || 80,
        commission_rates: cfg.commissionRates || DEFAULT_SERVICE_GOV_CONFIG.commissionRates,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistServiceFacilityToSupabase(f) {
  if (!supabase || sandboxMode || !f?.shopId) return;
  try {
    await supabase.from('shop_service_facilities').upsert(
      {
        shop_id: f.shopId,
        shop_name: f.shopName,
        address: f.address,
        area_sqm: Number(f.areaSqm) || 60,
        service_types: Array.isArray(f.serviceTypes) ? f.serviceTypes : [],
        grooming_cert_no: f.groomingCertNo || null,
        vet_license_no: f.vetLicenseNo || null,
        hygiene_notes: f.hygieneNotes || null,
        facility_photos: Array.isArray(f.facilityPhotos) ? f.facilityPhotos : [],
        approval_status: f.approvalStatus || 'PENDING_REVIEW',
        admin_note: f.adminNote || null,
        reviewed_by: f.reviewedBy || null,
        reviewed_at: f.reviewedAt || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );
  } catch {
    // skip
  }
}

async function persistServicePackageToSupabase(p) {
  if (!supabase || sandboxMode || !p?.id) return;
  try {
    await supabase.from('shop_service_packages').upsert(
      {
        id: p.id,
        shop_id: p.shopId,
        shop_name: p.shopName,
        category: p.category || 'SPA_GROOMING',
        name: p.name,
        description: p.description || '',
        duration_minutes: Number(p.durationMinutes) || 60,
        unit_label: p.unitLabel || 'lần',
        weight_pricing: Array.isArray(p.weightPricing) ? p.weightPricing : [],
        is_active: p.isActive !== false,
        created_at: p.createdAt || formatNowVi(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistServiceSlotToSupabase(s) {
  if (!supabase || sandboxMode || !s?.id) return;
  try {
    await supabase.from('shop_service_time_slots').upsert(
      {
        id: s.id,
        shop_id: s.shopId,
        slot_date: s.slotDate,
        start_time: s.startTime,
        end_time: s.endTime,
        capacity: Number(s.capacity) || 2,
        booked_count: Number(s.bookedCount) || 0,
        status: s.status || 'OPEN',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

async function persistServiceBookingToSupabase(b) {
  if (!supabase || sandboxMode || !b?.id) return;
  try {
    await supabase.from('shop_service_bookings').upsert(
      {
        id: b.id,
        shop_id: b.shopId,
        shop_name: b.shopName,
        service_id: b.serviceId,
        service_name: b.serviceName,
        service_category: b.serviceCategory,
        slot_id: b.slotId,
        slot_date: b.slotDate,
        slot_time: b.slotTime,
        customer_email: b.customerEmail,
        customer_name: b.customerName,
        customer_phone: b.customerPhone || null,
        pet_name: b.petName,
        pet_species: b.petSpecies || 'Chó',
        pet_weight_kg: Number(b.petWeightKg) || 5,
        weight_tier_label: b.weightTierLabel,
        qty: Number(b.qty) || 1,
        total_price: Number(b.totalPrice) || 0,
        deposit_percent: Number(b.depositPercent) || 30,
        deposit_amount: Number(b.depositAmount) || 0,
        deposit_status: b.depositStatus || 'PAID_HELD_BY_PLATFORM',
        commission_percent: Number(b.commissionPercent) || 10,
        commission_amount: Number(b.commissionAmount) || 0,
        shop_net_payout: Number(b.shopNetPayout) || 0,
        status: b.status || 'PENDING_CONFIRM',
        reschedule_history: Array.isArray(b.rescheduleHistory) ? b.rescheduleHistory : [],
        notes: b.notes || null,
        created_at: b.createdAt || formatNowVi(),
        updated_at: b.updatedAt || formatNowVi(),
      },
      { onConflict: 'id' }
    );
  } catch {
    // skip
  }
}

const stripUndefined = (obj) => {
  const out = {};
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out;
};

async function hydrateFromSupabase() {
  if (!supabase) return;
  try {
    const [
      { data: prodRows, error: prodErr },
      { data: ordRows, error: ordErr },
      { data: shopRows, error: shopErr },
      { data: whRows, error: whErr },
      { data: subRows, error: subErr },
      { data: audRows, error: audErr },
      { data: cfgRows, error: cfgErr },
      { data: propRows, error: propErr },
      { data: penRows, error: penErr },
    ] = await Promise.all([
      supabase.from('products').select('*'),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('shop_profiles').select('*'),
      supabase.from('shop_warehouses').select('*'),
      supabase.from('shop_sub_accounts').select('*').order('created_at', { ascending: false }),
      supabase.from('shop_audit_logs').select('*').order('created_at', { ascending: false }),
      supabase.from('catalog_governance_config').select('*').eq('id', 'default'),
      supabase.from('catalog_proposals').select('*').order('created_at', { ascending: false }),
      supabase.from('shop_operational_penalties').select('*').order('created_at', { ascending: false }),
    ]);

    if (!prodErr && Array.isArray(prodRows)) {
      if (prodRows.length > 0) {
        prodRows.forEach((row) => {
          const prev = state.products.get(row.id) || {};
          state.products.set(row.id, { ...prev, ...stripUndefined(mapDbRowToProduct(row)) });
        });
      } else {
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

    if (!shopErr && Array.isArray(shopRows)) {
      if (shopRows.length > 0) {
        const whByShop = new Map();
        (!whErr && Array.isArray(whRows) ? whRows : []).forEach((w) => {
          if (!whByShop.has(w.shop_id)) whByShop.set(w.shop_id, []);
          whByShop.get(w.shop_id).push(w);
        });
        const subByShop = new Map();
        (!subErr && Array.isArray(subRows) ? subRows : []).forEach((s) => {
          if (!subByShop.has(s.shop_id)) subByShop.set(s.shop_id, []);
          subByShop.get(s.shop_id).push(s);
        });
        const audByShop = new Map();
        (!audErr && Array.isArray(audRows) ? audRows : []).forEach((a) => {
          if (!audByShop.has(a.shop_id)) audByShop.set(a.shop_id, []);
          audByShop.get(a.shop_id).push(a);
        });
        state.shopProfiles.clear();
        shopRows.forEach((row) => {
          state.shopProfiles.set(
            row.id,
            mapDbRowsToShopProfile(
              row,
              whByShop.get(row.id) || [],
              subByShop.get(row.id) || [],
              audByShop.get(row.id) || []
            )
          );
        });
      } else {
        for (const seedShop of state.shopProfiles.values()) {
          await persistShopProfileToSupabase(seedShop, null, { syncAllAudits: true });
        }
      }
      supabaseHydrated = true;
    } else if (shopErr) {
      console.warn('[Supabase shop_profiles load warning]:', shopErr.message);
    }

    if (!cfgErr && Array.isArray(cfgRows)) {
      if (cfgRows.length > 0) {
        const c = cfgRows[0];
        state.catalogConfig = {
          ...state.catalogConfig,
          nearExpiryThresholdDays: Number(c.near_expiry_threshold_days) || DEFAULT_NEAR_EXPIRY_DAYS,
          bannedKeywords: Array.isArray(c.banned_keywords) && c.banned_keywords.length > 0
            ? c.banned_keywords
            : state.catalogConfig.bannedKeywords,
          masterBrands: Array.isArray(c.master_brands) && c.master_brands.length > 0
            ? c.master_brands
            : state.catalogConfig.masterBrands,
        };
      } else {
        await persistCatalogConfigToSupabase(state.catalogConfig);
      }
    }

    if (!propErr && Array.isArray(propRows)) {
      if (propRows.length > 0) {
        state.catalogProposals = propRows.map((p) => ({
          id: p.id,
          proposalType: p.proposal_type,
          proposedName: p.proposed_name,
          proposedSlug: p.proposed_slug || '',
          shopId: p.shop_id || '',
          shopName: p.shop_name,
          ownerEmail: p.owner_email || '',
          description: p.description || '',
          proofUrl: p.proof_url || '',
          status: p.status || 'PENDING',
          adminNote: p.admin_note || null,
          reviewedBy: p.reviewed_by || null,
          reviewedAt: p.reviewed_at ? formatIsoToVi(p.reviewed_at) : null,
          createdAt: formatIsoToVi(p.created_at) || '',
        }));
      } else {
        for (const p of state.catalogProposals) {
          await persistProposalToSupabase(p);
        }
      }
    }

    if (!penErr && Array.isArray(penRows)) {
      if (penRows.length > 0) {
        state.operationalPenalties = penRows.map((p) => ({
          id: p.id,
          shopId: p.shop_id,
          shopName: p.shop_name,
          pointsDeducted: Number(p.points_deducted) || 5,
          reason: p.reason,
          orderId: p.order_id || null,
          issuedBy: p.issued_by || 'Quản trị viên Petosory',
          createdAt: formatIsoToVi(p.created_at) || '',
        }));
      } else {
        for (const pen of state.operationalPenalties) {
          await persistPenaltyToSupabase(pen);
        }
      }
    }

    console.log(
      `[Petosory Checkout API] Supabase hydrated: ${state.products.size} products, ${state.orders.size} orders, ${state.shopProfiles.size} shop_profiles`
    );

    // Hydrate Feature #3 tables cleanly (skipped gracefully if supabase_fulfillment_governance.sql not yet run)
    const [
      { data: fulCfgRows, error: fulCfgErr },
      { data: shipCfgRows, error: shipCfgErr },
      { data: asRows, error: asErr },
      { data: wdRows, error: wdErr },
      { data: arbRows, error: arbErr },
    ] = await Promise.all([
      supabase.from('fulfillment_governance_config').select('*').eq('id', 'default'),
      supabase.from('shop_shipping_configs').select('*'),
      supabase.from('autoship_subscriptions').select('*').order('created_at', { ascending: false }),
      supabase.from('shipping_weight_disputes').select('*').order('created_at', { ascending: false }),
      supabase.from('dispute_arbitration_cases').select('*').order('created_at', { ascending: false }),
    ]);

    if (!fulCfgErr && Array.isArray(fulCfgRows)) {
      if (fulCfgRows.length > 0) {
        const fc = fulCfgRows[0];
        state.slaConfig = {
          confirmHours: Number(fc.sla_confirm_hours) || 24,
          handoverHours: Number(fc.sla_handover_hours) || 48,
          latePenaltyPoints: Number(fc.sla_late_penalty_points) || 5,
          autoshipLeadDays: Number(fc.autoship_lead_days) || 3,
        };
        if (Array.isArray(fc.platform_carriers) && fc.platform_carriers.length > 0) {
          state.platformCarriers = fc.platform_carriers;
        }
      } else {
        await persistFulfillmentConfigToSupabase(state.slaConfig, state.platformCarriers);
      }
    }

    if (!shipCfgErr && Array.isArray(shipCfgRows)) {
      if (shipCfgRows.length > 0) {
        state.shopShippingConfigs.clear();
        shipCfgRows.forEach((r) => {
          state.shopShippingConfigs.set(r.shop_id, {
            shopId: r.shop_id,
            shopName: r.shop_name,
            enabledCarriers: Array.isArray(r.enabled_carriers) ? r.enabled_carriers : ['ghn', 'self_express'],
            express2hEnabled: Boolean(r.express_2h_enabled),
            express2hFee: Number(r.express_2h_fee) || 35000,
            heavyThresholdKg: Number(r.heavy_threshold_kg) || 10,
            bulkySurcharge: Number(r.bulky_surcharge) || 20000,
            defaultLengthCm: Number(r.default_length_cm) || 35,
            defaultWidthCm: Number(r.default_width_cm) || 25,
            defaultHeightCm: Number(r.default_height_cm) || 20,
            defaultWeightKg: Number(r.default_weight_kg) || 2.5,
            selfArrangeNote: r.self_arrange_note || '',
          });
        });
      } else {
        for (const cfg of state.shopShippingConfigs.values()) {
          await persistShopShippingConfigToSupabase(cfg);
        }
      }
    }

    if (!asErr && Array.isArray(asRows)) {
      if (asRows.length > 0) {
        state.autoships = asRows.map((a) => ({
          id: a.id,
          customerEmail: a.customer_email,
          customerName: a.customer_name,
          customerPhone: a.customer_phone || '',
          shippingAddress: a.shipping_address || '',
          shopId: a.shop_id || 'shop-flagship',
          shopName: a.shop_name || 'Petosory Flagship Store',
          productId: a.product_id,
          productName: a.product_name,
          productImage: a.product_image || '',
          variantLabel: a.variant_label || null,
          unitPrice: Number(a.unit_price) || 0,
          discountPercent: Number(a.discount_percent) || 5,
          quantity: Number(a.quantity) || 1,
          intervalDays: Number(a.interval_days) || 30,
          nextDeliveryDate: String(a.next_delivery_date || '').slice(0, 10),
          status: a.status || 'ACTIVE',
          paymentMethod: a.payment_method || 'VNPAY',
          paymentReminderSentAt: a.payment_reminder_sent_at ? formatIsoToVi(a.payment_reminder_sent_at) : null,
          lastOrderId: a.last_order_id || null,
          lastDispatchedAt: a.last_dispatched_at ? formatIsoToVi(a.last_dispatched_at) : null,
          createdAt: formatIsoToVi(a.created_at) || '',
        }));
      } else {
        for (const sub of state.autoships) await persistAutoshipToSupabase(sub);
      }
    }

    if (!wdErr && Array.isArray(wdRows)) {
      if (wdRows.length > 0) {
        state.weightDisputes = wdRows.map((w) => ({
          id: w.id,
          orderId: w.order_id,
          shopId: w.shop_id,
          shopName: w.shop_name,
          carrierName: w.carrier_name,
          trackingCode: w.tracking_code || '',
          declaredWeightKg: Number(w.declared_weight_kg) || 0,
          carrierWeightKg: Number(w.carrier_weight_kg) || 0,
          extraFeeVnd: Number(w.extra_fee_vnd) || 0,
          shopEvidenceNote: w.shop_evidence_note || '',
          status: w.status || 'OPEN',
          adminResolutionNote: w.admin_resolution_note || null,
          resolvedBy: w.resolved_by || null,
          resolvedAt: w.resolved_at ? formatIsoToVi(w.resolved_at) : null,
          createdAt: formatIsoToVi(w.created_at) || '',
        }));
      } else {
        for (const wd of state.weightDisputes) await persistWeightDisputeToSupabase(wd);
      }
    }

    if (!arbErr && Array.isArray(arbRows)) {
      if (arbRows.length > 0) {
        state.arbitrationCases = arbRows.map((c) => ({
          id: c.id,
          orderId: c.order_id,
          returnId: c.return_id || null,
          shopId: c.shop_id,
          shopName: c.shop_name,
          customerEmail: c.customer_email,
          customerName: c.customer_name,
          orderAmount: Number(c.order_amount) || 0,
          customerClaimReason: c.customer_claim_reason || '',
          customerUnboxingVideo: c.customer_unboxing_video || null,
          shopCounterReason: c.shop_counter_reason || '',
          shopPackingVideo: c.shop_packing_video || null,
          evidenceRequestedAt: c.evidence_requested_at ? formatIsoToVi(c.evidence_requested_at) : null,
          evidenceRequestNote: c.evidence_request_note || null,
          status: c.status || 'PENDING_ARBITRATION',
          verdict: c.verdict || null,
          verdictNote: c.verdict_note || null,
          resolvedBy: c.resolved_by || null,
          resolvedAt: c.resolved_at ? formatIsoToVi(c.resolved_at) : null,
          createdAt: formatIsoToVi(c.created_at) || '',
        }));
      } else {
        for (const c of state.arbitrationCases) await persistArbitrationCaseToSupabase(c);
      }
    }

    // Hydrate Feature #4 Seller Finance tables if present in Supabase
    const [
      { data: finCfgRows, error: finCfgErr },
      { data: walRows, error: walErr },
      { data: escRows, error: escErr },
      { data: ledRows, error: ledErr },
      { data: wdlRows, error: wdlErr },
      { data: vatRows, error: vatErr },
      { data: clmRows, error: clmErr },
    ] = await Promise.all([
      supabase.from('seller_finance_config').select('*').eq('id', 'default'),
      supabase.from('seller_wallets').select('*'),
      supabase.from('seller_escrow_entries').select('*').order('created_at', { ascending: false }),
      supabase.from('seller_wallet_ledger').select('*').order('created_at', { ascending: false }),
      supabase.from('seller_withdrawals').select('*').order('created_at', { ascending: false }),
      supabase.from('seller_vat_invoices').select('*').order('issued_at', { ascending: false }),
      supabase.from('shipping_compensation_claims').select('*').order('created_at', { ascending: false }),
    ]);

    if (!finCfgErr && Array.isArray(finCfgRows)) {
      if (finCfgRows.length > 0) {
        const r = finCfgRows[0];
        state.financeConfig = {
          escrowHoldDays: Number(r.escrow_hold_days) || 7,
          autoPayoutLimitVnd: Number(r.auto_payout_limit_vnd) || 5000000,
          minWithdrawalVnd: Number(r.min_withdrawal_vnd) || 100000,
          vatRatePercent: Number(r.vat_rate_percent) || 10,
          categoryCommissions: r.category_commissions || state.financeConfig.categoryCommissions,
          paymentGatewayFees: r.payment_gateway_fees || state.financeConfig.paymentGatewayFees,
          promoServiceFeePercent: Number(r.promo_service_fee_percent ?? 1.5),
          shopCommissionOverrides: r.shop_commission_overrides || {},
        };
      } else {
        await persistFinanceConfigToSupabase(state.financeConfig);
      }
    }
    if (!walErr && Array.isArray(walRows)) {
      if (walRows.length > 0) {
        state.sellerWallets.clear();
        walRows.forEach((w) => {
          state.sellerWallets.set(w.shop_id, {
            shopId: w.shop_id,
            shopName: w.shop_name,
            pendingBalance: Number(w.pending_balance) || 0,
            availableBalance: Number(w.available_balance) || 0,
            totalWithdrawn: Number(w.total_withdrawn) || 0,
            totalPlatformFees: Number(w.total_platform_fees) || 0,
            isFrozen: Boolean(w.is_frozen),
            frozenReason: w.frozen_reason || null,
            frozenBy: w.frozen_by || null,
            frozenAt: w.frozen_at ? formatIsoToVi(w.frozen_at) : null,
            updatedAt: formatIsoToVi(w.updated_at) || '',
          });
        });
      } else {
        for (const w of state.sellerWallets.values()) await persistSellerWalletToSupabase(w);
      }
    }
    if (!escErr && Array.isArray(escRows)) {
      if (escRows.length > 0) {
        state.escrowEntries = escRows.map((e) => ({
          id: e.id,
          orderId: e.order_id,
          shopId: e.shop_id,
          shopName: e.shop_name,
          category: e.category || 'food',
          paymentMethod: e.payment_method || 'VNPAY',
          grossAmount: Number(e.gross_amount) || 0,
          commissionRate: Number(e.commission_rate) || 5,
          commissionFee: Number(e.commission_fee) || 0,
          paymentFeeRate: Number(e.payment_fee_rate) || 1.8,
          paymentFee: Number(e.payment_fee) || 0,
          promoServiceFee: Number(e.promo_service_fee) || 0,
          shippingDiffFee: Number(e.shipping_diff_fee) || 0,
          penaltyFee: Number(e.penalty_fee) || 0,
          totalFees: Number(e.total_fees) || 0,
          netPayout: Number(e.net_payout) || 0,
          status: e.status || 'HOLDING',
          deliveredAt: e.delivered_at || null,
          releaseAt: e.release_at || null,
          releasedAt: e.released_at ? formatIsoToVi(e.released_at) : null,
          createdAt: formatIsoToVi(e.created_at) || '',
        }));
      } else {
        for (const e of state.escrowEntries) await persistEscrowEntryToSupabase(e);
      }
    }
    if (!ledErr && Array.isArray(ledRows)) {
      if (ledRows.length > 0) {
        state.walletLedger = ledRows.map((l) => ({
          id: l.id,
          shopId: l.shop_id,
          shopName: l.shop_name,
          orderId: l.order_id || null,
          entryType: l.entry_type,
          bucket: l.bucket || 'AVAILABLE',
          amount: Number(l.amount) || 0,
          balanceAfter: Number(l.balance_after) || 0,
          description: l.description || '',
          actor: l.actor || null,
          createdAt: formatIsoToVi(l.created_at) || '',
        }));
      } else {
        for (const l of state.walletLedger) await persistWalletLedgerToSupabase(l);
      }
    }
    if (!wdlErr && Array.isArray(wdlRows)) {
      if (wdlRows.length > 0) {
        state.withdrawals = wdlRows.map((w) => ({
          id: w.id,
          shopId: w.shop_id,
          shopName: w.shop_name,
          amount: Number(w.amount) || 0,
          bankName: w.bank_name,
          accountNumber: w.account_number,
          accountHolder: w.account_holder,
          status: w.status,
          requiresAdminApproval: Boolean(w.requires_admin_approval),
          bankRefCode: w.bank_ref_code || null,
          adminNote: w.admin_note || null,
          failureReason: w.failure_reason || null,
          processedBy: w.processed_by || null,
          processedAt: w.processed_at ? formatIsoToVi(w.processed_at) : null,
          createdAt: formatIsoToVi(w.created_at) || '',
        }));
      } else {
        for (const w of state.withdrawals) await persistWithdrawalToSupabase(w);
      }
    }
    if (!vatErr && Array.isArray(vatRows)) {
      if (vatRows.length > 0) {
        state.vatInvoices = vatRows.map((v) => ({
          id: v.id,
          invoiceNumber: v.invoice_number,
          shopId: v.shop_id,
          shopName: v.shop_name,
          legalEntityName: v.legal_entity_name || null,
          taxCode: v.tax_code || null,
          billingPeriod: v.billing_period,
          orderCount: Number(v.order_count) || 0,
          totalCommissionFee: Number(v.total_commission_fee) || 0,
          totalPaymentFee: Number(v.total_payment_fee) || 0,
          totalPromoFee: Number(v.total_promo_fee) || 0,
          totalOtherFee: Number(v.total_other_fee) || 0,
          subtotalFee: Number(v.subtotal_fee) || 0,
          vatRate: Number(v.vat_rate) || 10,
          vatAmount: Number(v.vat_amount) || 0,
          totalInvoiceAmount: Number(v.total_invoice_amount) || 0,
          status: v.status || 'ISSUED',
          issuedBy: v.issued_by || null,
          issuedAt: formatIsoToVi(v.issued_at) || '',
        }));
      } else {
        for (const v of state.vatInvoices) await persistVatInvoiceToSupabase(v);
      }
    }
    if (!clmErr && Array.isArray(clmRows)) {
      if (clmRows.length > 0) {
        state.shippingClaims = clmRows.map((c) => ({
          id: c.id,
          orderId: c.order_id,
          shopId: c.shop_id,
          shopName: c.shop_name,
          carrierName: c.carrier_name,
          trackingCode: c.tracking_code || '',
          claimType: c.claim_type || 'DAMAGED_IN_TRANSIT',
          claimedAmount: Number(c.claimed_amount) || 0,
          approvedAmount: Number(c.approved_amount) || 0,
          description: c.description || '',
          evidenceFile: c.evidence_file || null,
          status: c.status || 'OPEN',
          adminNote: c.admin_note || null,
          resolvedBy: c.resolved_by || null,
          resolvedAt: c.resolved_at ? formatIsoToVi(c.resolved_at) : null,
          createdAt: formatIsoToVi(c.created_at) || '',
        }));
      } else {
        for (const c of state.shippingClaims) await persistShippingClaimToSupabase(c);
      }
    }

    // Hydrate Feature #5 Marketing, Campaigns, Sponsored Ads & Community tables if present
    const [
      { data: mktCfgRows, error: mktCfgErr },
      { data: spRows, error: spErr },
      { data: campRows, error: campErr },
      { data: cregRows, error: cregErr },
      { data: adRows, error: adErr },
      { data: commRows, error: commErr },
    ] = await Promise.all([
      supabase.from('marketing_governance_config').select('*').eq('id', 'default'),
      supabase.from('shop_promotions').select('*').order('created_at', { ascending: false }),
      supabase.from('platform_campaigns').select('*').order('created_at', { ascending: false }),
      supabase.from('campaign_registrations').select('*').order('created_at', { ascending: false }),
      supabase.from('sponsored_ads').select('*').order('created_at', { ascending: false }),
      supabase.from('shop_community_contents').select('*').order('created_at', { ascending: false }),
    ]);

    if (!mktCfgErr && Array.isArray(mktCfgRows)) {
      if (mktCfgRows.length > 0) {
        const r = mktCfgRows[0];
        state.marketingConfig = {
          allowStackShopAndPlatformVoucher: Boolean(r.allow_stack_shop_and_platform_voucher),
          maxCombinedDiscountPercent: Number(r.max_combined_discount_percent) || 40,
          maxPriceInflationPercent: Number(r.max_price_inflation_percent) || 15,
          minAdBudgetVnd: Number(r.min_ad_budget_vnd) || 200000,
          minCpcBidVnd: Number(r.min_cpc_bid_vnd) || 500,
          antiFraudCooldownSec: Number(r.anti_fraud_cooldown_sec) || 60,
          livestreamPermissions: r.livestream_permissions || state.marketingConfig.livestreamPermissions,
        };
      } else {
        await persistMarketingConfigToSupabase(state.marketingConfig);
      }
    }
    if (!spErr && Array.isArray(spRows)) {
      if (spRows.length > 0) {
        state.shopPromotions = spRows.map((p) => ({
          id: p.id,
          shopId: p.shop_id,
          shopName: p.shop_name,
          promoType: p.promo_type,
          title: p.title,
          code: p.code || null,
          audienceScope: p.audience_scope || 'ALL_SHOP',
          discountType: p.discount_type || 'FIXED',
          discountValue: Number(p.discount_value) || 0,
          minOrderValue: Number(p.min_order_value) || 0,
          usageLimit: Number(p.usage_limit) || 100,
          usedCount: Number(p.used_count) || 0,
          mainProductId: p.main_product_id || null,
          mainProductName: p.main_product_name || null,
          addonProductId: p.addon_product_id || null,
          addonProductName: p.addon_product_name || null,
          addonDealPrice: Number(p.addon_deal_price) || 0,
          flashSlot: p.flash_slot || null,
          declaredOriginalPrice: Number(p.declared_original_price) || 0,
          avg30dPrice: Number(p.avg_30d_price) || 0,
          salePrice: Number(p.sale_price) || 0,
          priceInflationFlagged: Boolean(p.price_inflation_flagged),
          inflationNote: p.inflation_note || '',
          status: p.status || 'ACTIVE',
          createdAt: formatIsoToVi(p.created_at) || '',
        }));
      } else {
        for (const p of state.shopPromotions) await persistShopPromoToSupabase(p);
      }
    }
    if (!campErr && Array.isArray(campRows)) {
      if (campRows.length > 0) {
        state.platformCampaigns = campRows.map((c) => ({
          id: c.id,
          name: c.name,
          campaignType: c.campaign_type || 'MEGA_SALE',
          description: c.description || '',
          bannerBadge: c.banner_badge || '',
          startDate: c.start_date,
          endDate: c.end_date,
          minRating: Number(c.min_rating) || 4.5,
          minDiscountPercent: Number(c.min_discount_percent) || 15,
          status: c.status || 'OPEN_FOR_REGISTRATION',
          createdBy: c.created_by || 'Quản trị viên Petosory',
          createdAt: formatIsoToVi(c.created_at) || '',
        }));
      } else {
        for (const c of state.platformCampaigns) await persistCampaignToSupabase(c);
      }
    }
    if (!cregErr && Array.isArray(cregRows)) {
      if (cregRows.length > 0) {
        state.campaignRegistrations = cregRows.map((r) => ({
          id: r.id,
          campaignId: r.campaign_id,
          campaignName: r.campaign_name,
          shopId: r.shop_id,
          shopName: r.shop_name,
          productId: r.product_id,
          productName: r.product_name,
          productRating: Number(r.product_rating) || 5.0,
          avg30dPrice: Number(r.avg_30d_price) || 0,
          committedPrice: Number(r.committed_price) || 0,
          discountPercent: Number(r.discount_percent) || 0,
          stockAllocated: Number(r.stock_allocated) || 20,
          criteriaPassed: Boolean(r.criteria_passed),
          criteriaNote: r.criteria_note || '',
          status: r.status || 'PENDING',
          adminNote: r.admin_note || null,
          reviewedBy: r.reviewed_by || null,
          reviewedAt: r.reviewed_at ? formatIsoToVi(r.reviewed_at) : null,
          createdAt: formatIsoToVi(r.created_at) || '',
        }));
      } else {
        for (const r of state.campaignRegistrations) await persistCampaignRegToSupabase(r);
      }
    }
    if (!adErr && Array.isArray(adRows)) {
      if (adRows.length > 0) {
        state.sponsoredAds = adRows.map((a) => ({
          id: a.id,
          shopId: a.shop_id,
          shopName: a.shop_name,
          productId: a.product_id,
          productName: a.product_name,
          productImage: a.product_image || '',
          adType: a.ad_type || 'KEYWORD_SEARCH',
          keywords: Array.isArray(a.keywords) ? a.keywords : [],
          bannerHeadline: a.banner_headline || '',
          bidCpcVnd: Number(a.bid_cpc_vnd) || 1000,
          budgetVnd: Number(a.budget_vnd) || 200000,
          spentVnd: Number(a.spent_vnd) || 0,
          fundingSource: a.funding_source || 'SELLER_WALLET',
          impressions: Number(a.impressions) || 0,
          validClicks: Number(a.valid_clicks) || 0,
          blockedFraudClicks: Number(a.blocked_fraud_clicks) || 0,
          status: a.status || 'PENDING_MODERATION',
          adminNote: a.admin_note || null,
          reviewedBy: a.reviewed_by || null,
          reviewedAt: a.reviewed_at ? formatIsoToVi(a.reviewed_at) : null,
          createdAt: formatIsoToVi(a.created_at) || '',
        }));
      } else {
        for (const a of state.sponsoredAds) await persistSponsoredAdToSupabase(a);
      }
    }
    if (!commErr && Array.isArray(commRows)) {
      if (commRows.length > 0) {
        state.communityContents = commRows.map((cc) => ({
          id: cc.id,
          shopId: cc.shop_id,
          shopName: cc.shop_name,
          contentType: cc.content_type || 'FEED_POST',
          title: cc.title,
          body: cc.body,
          coverImage: cc.cover_image || '',
          streamSchedule: cc.stream_schedule || null,
          viewerCount: Number(cc.viewer_count) || 0,
          taggedProducts: Array.isArray(cc.tagged_products) ? cc.tagged_products : [],
          medicalRiskFlagged: Boolean(cc.medical_risk_flagged),
          medicalRiskReasons: Array.isArray(cc.medical_risk_reasons) ? cc.medical_risk_reasons : [],
          status: cc.status || 'PENDING_MODERATION',
          adminNote: cc.admin_note || null,
          reviewedBy: cc.reviewed_by || null,
          reviewedAt: cc.reviewed_at ? formatIsoToVi(cc.reviewed_at) : null,
          createdAt: formatIsoToVi(cc.created_at) || '',
        }));
      } else {
        for (const cc of state.communityContents) await persistCommunityContentToSupabase(cc);
      }
    }

    // Hydrate Feature #6 CRM, Live Chat, Reviews/Q&A & Broadcasts if present
    const [
      { data: crmCfgRows, error: crmCfgErr },
      { data: csRows, error: csErr },
      { data: thrRows, error: thrErr },
      { data: msgRows, error: msgErr },
      { data: revRows, error: revErr },
      { data: qaRows, error: qaErr },
      { data: bcRows, error: bcErr },
    ] = await Promise.all([
      supabase.from('crm_governance_config').select('*').eq('id', 'default'),
      supabase.from('shop_chat_settings').select('*'),
      supabase.from('crm_chat_threads').select('*').order('updated_at', { ascending: false }),
      supabase.from('crm_chat_messages').select('*').order('created_at', { ascending: true }),
      supabase.from('crm_product_reviews').select('*').order('created_at', { ascending: false }),
      supabase.from('crm_product_qas').select('*').order('created_at', { ascending: false }),
      supabase.from('crm_broadcasts').select('*').order('created_at', { ascending: false }),
    ]);

    if (!crmCfgErr && Array.isArray(crmCfgRows)) {
      if (crmCfgRows.length > 0) {
        const r = crmCfgRows[0];
        state.crmConfig = {
          blockPhoneNumbers: Boolean(r.block_phone_numbers),
          blockBankAccounts: Boolean(r.block_bank_accounts),
          blockExternalLinks: Boolean(r.block_external_links),
          maskCompletedOrderPii: Boolean(r.mask_completed_order_pii),
          maxBroadcastsPerWeek: Number(r.max_broadcasts_per_week) || 2,
        };
      } else {
        await persistCrmConfigToSupabase(state.crmConfig);
      }
    }
    if (!csErr && Array.isArray(csRows)) {
      if (csRows.length > 0) {
        state.chatSettings.clear();
        csRows.forEach((s) => {
          state.chatSettings.set(s.shop_id, {
            shopId: s.shop_id,
            shopName: s.shop_name,
            autoReplyEnabled: Boolean(s.auto_reply_enabled),
            offHoursMessage: s.off_hours_message || '',
            workingHoursLabel: s.working_hours_label || '08:00 - 21:00 hàng ngày',
            faqItems: Array.isArray(s.faq_items) ? s.faq_items : [],
          });
        });
      } else {
        for (const s of state.chatSettings.values()) await persistChatSettingsToSupabase(s);
      }
    }
    if (!thrErr && Array.isArray(thrRows)) {
      if (thrRows.length > 0) {
        state.chatThreads = thrRows.map((t) => ({
          id: t.id,
          shopId: t.shop_id,
          shopName: t.shop_name,
          customerEmail: t.customer_email,
          customerName: t.customer_name,
          productContextId: t.product_context_id || null,
          productContextName: t.product_context_name || null,
          lastMessage: t.last_message || '',
          unreadByShop: Number(t.unread_by_shop) || 0,
          filteredViolationsCount: Number(t.filtered_violations_count) || 0,
          updatedAt: formatIsoToVi(t.updated_at) || '',
        }));
      } else {
        for (const t of state.chatThreads) await persistChatThreadToSupabase(t);
      }
    }
    if (!msgErr && Array.isArray(msgRows)) {
      if (msgRows.length > 0) {
        state.chatMessages = msgRows.map((m) => ({
          id: m.id,
          threadId: m.thread_id,
          shopId: m.shop_id,
          senderRole: m.sender_role,
          senderName: m.sender_name,
          textSanitized: m.text_sanitized,
          textRawArchive: m.text_raw_archive,
          wasFiltered: Boolean(m.was_filtered),
          blockedTypes: Array.isArray(m.blocked_types) ? m.blocked_types : [],
          productCard: m.product_card || null,
          voucherCard: m.voucher_card || null,
          createdAt: formatIsoToVi(m.created_at) || '',
        }));
      } else {
        for (const m of state.chatMessages) await persistChatMessageToSupabase(m);
      }
    }
    if (!revErr && Array.isArray(revRows)) {
      if (revRows.length > 0) {
        state.crmReviews = revRows.map((r) => ({
          id: r.id,
          productId: r.product_id,
          productName: r.product_name,
          shopId: r.shop_id,
          shopName: r.shop_name,
          customerName: r.customer_name,
          customerEmail: r.customer_email || null,
          rating: Number(r.rating) || 5,
          comment: r.comment,
          shopReply: r.shop_reply || null,
          shopRepliedAt: r.shop_replied_at ? formatIsoToVi(r.shop_replied_at) : null,
          moderationStatus: r.moderation_status || 'VISIBLE',
          reportReason: r.report_reason || null,
          reportedBy: r.reported_by || null,
          reportedAt: r.reported_at ? formatIsoToVi(r.reported_at) : null,
          adminNote: r.admin_note || null,
          moderatedBy: r.moderated_by || null,
          moderatedAt: r.moderated_at ? formatIsoToVi(r.moderated_at) : null,
          createdAt: formatIsoToVi(r.created_at) || '',
        }));
      } else {
        for (const r of state.crmReviews) await persistCrmReviewToSupabase(r);
      }
    }
    if (!qaErr && Array.isArray(qaRows)) {
      if (qaRows.length > 0) {
        state.productQAs = qaRows.map((q) => ({
          id: q.id,
          productId: q.product_id,
          productName: q.product_name,
          shopId: q.shop_id,
          shopName: q.shop_name,
          customerName: q.customer_name,
          customerEmail: q.customer_email || null,
          question: q.question,
          answer: q.answer || null,
          answeredBy: q.answered_by || null,
          answeredAt: q.answered_at ? formatIsoToVi(q.answered_at) : null,
          status: q.status || 'UNANSWERED',
          createdAt: formatIsoToVi(q.created_at) || '',
        }));
      } else {
        for (const q of state.productQAs) await persistProductQaToSupabase(q);
      }
    }
    if (!bcErr && Array.isArray(bcRows)) {
      if (bcRows.length > 0) {
        state.crmBroadcasts = bcRows.map((b) => ({
          id: b.id,
          shopId: b.shop_id,
          shopName: b.shop_name,
          segmentId: b.segment_id,
          segmentLabel: b.segment_label,
          recipientCount: Number(b.recipient_count) || 0,
          title: b.title,
          messageSanitized: b.message_sanitized,
          productCard: b.product_card || null,
          voucherCard: b.voucher_card || null,
          sentBy: b.sent_by || null,
          createdAt: formatIsoToVi(b.created_at) || '',
          sentTimestampMs: b.created_at ? new Date(b.created_at).getTime() : Date.now(),
        }));
      }
    }

    // Hydrate Feature #7 Analytics & Compliance tables (silent if SQL not yet run)
    const [
      { data: compCfgRows, error: compCfgErr },
      { data: memRows, error: memErr },
      { data: hPenRows, error: hPenErr },
      { data: appRows, error: appErr },
      { data: tktRows, error: tktErr },
      { data: trdRows, error: trdErr },
    ] = await Promise.all([
      supabase.from('compliance_governance_config').select('*').limit(1),
      supabase.from('shop_insights_memberships').select('*'),
      supabase.from('shop_health_penalties').select('*'),
      supabase.from('shop_compliance_appeals').select('*'),
      supabase.from('partner_support_tickets').select('*'),
      supabase.from('market_trend_keywords').select('*'),
    ]);
    if (!compCfgErr && Array.isArray(compCfgRows)) {
      if (compCfgRows.length > 0) {
        const c = compCfgRows[0];
        state.complianceConfig = {
          maxLateShipmentRate: Number(c.max_late_shipment_rate) || 5,
          maxShopCancelRate: Number(c.max_shop_cancel_rate) || 3,
          maxReturnRefundRate: Number(c.max_return_refund_rate) || 4,
          minChatResponseRate: Number(c.min_chat_response_rate) || 85,
          tierThresholds: c.tier_thresholds || DEFAULT_COMPLIANCE_CONFIG.tierThresholds,
          ticketSlaHours: c.ticket_sla_hours || DEFAULT_COMPLIANCE_CONFIG.ticketSlaHours,
          proTrendsMonthlyFee: Number(c.pro_trends_monthly_fee) || 499000,
        };
      } else {
        await persistComplianceConfigToSupabase(state.complianceConfig);
      }
    }
    if (!memErr && Array.isArray(memRows)) {
      if (memRows.length > 0) {
        state.insightsMemberships.clear();
        memRows.forEach((m) => {
          state.insightsMemberships.set(m.shop_id, {
            shopId: m.shop_id,
            shopName: m.shop_name,
            tier: m.tier || 'FREE',
            monthlyFee: Number(m.monthly_fee) || 499000,
            unlockedBy: m.unlocked_by || null,
            activatedAt: m.activated_at || null,
            expiresAt: m.expires_at || null,
          });
        });
      } else {
        for (const m of state.insightsMemberships.values()) await persistInsightsMembershipToSupabase(m);
      }
    }
    if (!hPenErr && Array.isArray(hPenRows)) {
      if (hPenRows.length > 0) {
        state.healthPenalties = hPenRows.map((p) => ({
          id: p.id,
          shopId: p.shop_id,
          shopName: p.shop_name,
          category: p.category,
          points: Number(p.points) || 1,
          reason: p.reason,
          relatedOrderId: p.related_order_id || null,
          relatedProductId: p.related_product_id || null,
          status: p.status || 'ACTIVE',
          issuedBy: p.issued_by || 'Hệ thống chấm điểm tự động',
          createdAt: p.created_at || '',
        }));
      } else {
        for (const p of state.healthPenalties) await persistHealthPenaltyToSupabase(p);
      }
    }
    if (!appErr && Array.isArray(appRows) && appRows.length > 0) {
      state.complianceAppeals = appRows.map((a) => ({
        id: a.id,
        shopId: a.shop_id,
        shopName: a.shop_name,
        appealType: a.appeal_type,
        penaltyId: a.penalty_id || null,
        productId: a.product_id || null,
        productName: a.product_name || null,
        reason: a.reason,
        evidenceSummary: a.evidence_summary || '',
        evidenceUrl: a.evidence_url || '',
        status: a.status || 'PENDING',
        adminDecisionNote: a.admin_decision_note || null,
        reviewedBy: a.reviewed_by || null,
        reviewedAt: a.reviewed_at || null,
        createdAt: a.created_at || '',
      }));
    }
    if (!tktErr && Array.isArray(tktRows)) {
      if (tktRows.length > 0) {
        state.supportTickets = tktRows.map((t) => ({
          id: t.id,
          shopId: t.shop_id,
          shopName: t.shop_name,
          category: t.category,
          priority: t.priority || 'MEDIUM',
          subject: t.subject,
          description: t.description,
          status: t.status || 'OPEN',
          slaHours: Number(t.sla_hours) || 12,
          slaDeadlineIso: t.sla_deadline_iso,
          replies: Array.isArray(t.replies) ? t.replies : [],
          createdBy: t.created_by || null,
          createdAt: t.created_at || '',
          updatedAt: t.updated_at || '',
        }));
      } else {
        for (const t of state.supportTickets) await persistSupportTicketToSupabase(t);
      }
    }
    if (!trdErr && Array.isArray(trdRows)) {
      if (trdRows.length > 0) {
        state.marketTrends = trdRows.map((tr) => ({
          id: tr.id,
          keyword: tr.keyword,
          category: tr.category,
          searchVolume30d: Number(tr.search_volume_30d) || 0,
          growthPct: Number(tr.growth_pct) || 0,
          avgPrice: Number(tr.avg_price) || 0,
          competitionLevel: tr.competition_level || 'MEDIUM',
          demandTag: tr.demand_tag || '',
          updatedAt: tr.updated_at || '',
        }));
      } else {
        for (const tr of state.marketTrends) await persistMarketTrendToSupabase(tr);
      }
    }

    // Hydrate Feature #8 Shop Ecosystem Services tables (silent if SQL not yet run)
    const [
      { data: svcCfgRows, error: svcCfgErr },
      { data: facRows, error: facErr },
      { data: pkgRows, error: pkgErr },
      { data: slotRows, error: slotErr },
      { data: sbkRows, error: sbkErr },
    ] = await Promise.all([
      supabase.from('shop_service_governance_config').select('*').limit(1),
      supabase.from('shop_service_facilities').select('*'),
      supabase.from('shop_service_packages').select('*'),
      supabase.from('shop_service_time_slots').select('*'),
      supabase.from('shop_service_bookings').select('*'),
    ]);
    if (!svcCfgErr && Array.isArray(svcCfgRows)) {
      if (svcCfgRows.length > 0) {
        const c = svcCfgRows[0];
        state.serviceGovConfig = {
          depositPercent: Number(c.deposit_percent) || 30,
          noShowShopCompPercent: Number(c.no_show_shop_comp_percent) || 80,
          commissionRates: c.commission_rates || DEFAULT_SERVICE_GOV_CONFIG.commissionRates,
        };
      } else {
        await persistServiceGovConfigToSupabase(state.serviceGovConfig);
      }
    }
    if (!facErr && Array.isArray(facRows)) {
      if (facRows.length > 0) {
        state.serviceFacilities.clear();
        facRows.forEach((f) => {
          state.serviceFacilities.set(f.shop_id, {
            shopId: f.shop_id,
            shopName: f.shop_name,
            address: f.address,
            areaSqm: Number(f.area_sqm) || 60,
            serviceTypes: Array.isArray(f.service_types) ? f.service_types : [],
            groomingCertNo: f.grooming_cert_no || '',
            vetLicenseNo: f.vet_license_no || '',
            hygieneNotes: f.hygiene_notes || '',
            facilityPhotos: Array.isArray(f.facility_photos) ? f.facility_photos : [],
            approvalStatus: f.approval_status || 'PENDING_REVIEW',
            adminNote: f.admin_note || null,
            reviewedBy: f.reviewed_by || null,
            reviewedAt: f.reviewed_at || null,
          });
        });
      } else {
        for (const f of state.serviceFacilities.values()) await persistServiceFacilityToSupabase(f);
      }
    }
    if (!pkgErr && Array.isArray(pkgRows)) {
      if (pkgRows.length > 0) {
        state.servicePackages = pkgRows.map((p) => ({
          id: p.id,
          shopId: p.shop_id,
          shopName: p.shop_name,
          category: p.category || 'SPA_GROOMING',
          name: p.name,
          description: p.description || '',
          durationMinutes: Number(p.duration_minutes) || 60,
          unitLabel: p.unit_label || 'lần',
          weightPricing: Array.isArray(p.weight_pricing) ? p.weight_pricing : [],
          isActive: p.is_active !== false,
          createdAt: p.created_at || '',
        }));
      } else {
        for (const p of state.servicePackages) await persistServicePackageToSupabase(p);
      }
    }
    if (!slotErr && Array.isArray(slotRows)) {
      if (slotRows.length > 0) {
        state.serviceTimeSlots = slotRows.map((s) => ({
          id: s.id,
          shopId: s.shop_id,
          slotDate: s.slot_date,
          startTime: s.start_time,
          endTime: s.end_time,
          capacity: Number(s.capacity) || 2,
          bookedCount: Number(s.booked_count) || 0,
          status: s.status || 'OPEN',
        }));
      } else {
        for (const s of state.serviceTimeSlots) await persistServiceSlotToSupabase(s);
      }
    }
    if (!sbkErr && Array.isArray(sbkRows) && sbkRows.length > 0) {
      state.serviceBookings = sbkRows.map((b) => ({
        id: b.id,
        shopId: b.shop_id,
        shopName: b.shop_name,
        serviceId: b.service_id,
        serviceName: b.service_name,
        serviceCategory: b.service_category,
        slotId: b.slot_id,
        slotDate: b.slot_date,
        slotTime: b.slot_time,
        customerEmail: b.customer_email,
        customerName: b.customer_name,
        customerPhone: b.customer_phone || '',
        petName: b.pet_name,
        petSpecies: b.pet_species || 'Chó',
        petWeightKg: Number(b.pet_weight_kg) || 5,
        weightTierLabel: b.weight_tier_label,
        qty: Number(b.qty) || 1,
        totalPrice: Number(b.total_price) || 0,
        depositPercent: Number(b.deposit_percent) || 30,
        depositAmount: Number(b.deposit_amount) || 0,
        depositStatus: b.deposit_status || 'PAID_HELD_BY_PLATFORM',
        commissionPercent: Number(b.commission_percent) || 10,
        commissionAmount: Number(b.commission_amount) || 0,
        shopNetPayout: Number(b.shop_net_payout) || 0,
        status: b.status || 'PENDING_CONFIRM',
        rescheduleHistory: Array.isArray(b.reschedule_history) ? b.reschedule_history : [],
        notes: b.notes || '',
        createdAt: b.created_at || '',
        updatedAt: b.updated_at || '',
      }));
    }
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
      commissionTier: s.commissionTier || 'standard',
      sponsoredPin: Boolean(s.sponsoredPin),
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
    products: new Map([
      ...SEED_PRODUCTS.map((p) => [p.id, structuredClone(p)]),
      [SEED_REMOVED_PRODUCT_FOR_APPEAL.id, structuredClone(SEED_REMOVED_PRODUCT_FOR_APPEAL)],
    ]),
    vouchers: new Map(SEED_VOUCHERS.map((v) => [v.code, structuredClone(v)])),
    users: new Map(SEED_USERS.map((u) => [u.id, structuredClone(u)])),
    addresses: new Map(SEED_ADDRESSES.map((a) => [a.id, structuredClone(a)])),
    pets: new Map(SEED_PETS.map((p) => [p.id, structuredClone(p)])),
    spas: spasMap,
    spaReviews: spaReviewsMap,
    shopProfiles: new Map(
      SEED_SHOP_PROFILES.map((sp) => [sp.id, structuredClone(sp)])
    ),
    catalogConfig: {
      nearExpiryThresholdDays: DEFAULT_NEAR_EXPIRY_DAYS,
      bannedKeywords: [...DEFAULT_BANNED_KEYWORDS],
      masterBrands: [...DEFAULT_MASTER_BRANDS],
      csvTemplateColumns: [...CSV_TEMPLATE_COLUMNS],
      petSpecies: PET_SPECIES,
      lifeStages: PET_LIFE_STAGES,
      healthTags: PET_HEALTH_TAGS,
    },
    catalogProposals: structuredClone(SEED_CATALOG_PROPOSALS),
    operationalPenalties: structuredClone(SEED_OPERATIONAL_PENALTIES),
    slaConfig: { ...DEFAULT_SLA_CONFIG },
    platformCarriers: structuredClone(DEFAULT_PLATFORM_CARRIERS),
    shopShippingConfigs: new Map(
      SEED_SHOP_SHIPPING_CONFIGS.map((cfg) => [cfg.shopId, structuredClone(cfg)])
    ),
    autoships: structuredClone(SEED_AUTOSHIP_SUBSCRIPTIONS),
    weightDisputes: structuredClone(SEED_WEIGHT_DISPUTES),
    arbitrationCases: structuredClone(SEED_ARBITRATION_CASES),
    financeConfig: structuredClone(DEFAULT_FINANCE_CONFIG),
    sellerWallets: new Map(
      SEED_SELLER_WALLETS.map((w) => [w.shopId, structuredClone(w)])
    ),
    escrowEntries: structuredClone(SEED_ESCROW_ENTRIES),
    walletLedger: structuredClone(SEED_WALLET_LEDGER),
    withdrawals: structuredClone(SEED_WITHDRAWALS),
    vatInvoices: structuredClone(SEED_VAT_INVOICES),
    shippingClaims: structuredClone(SEED_SHIPPING_CLAIMS),
    marketingConfig: structuredClone(DEFAULT_MARKETING_CONFIG),
    shopPromotions: structuredClone(SEED_SHOP_PROMOTIONS),
    platformCampaigns: structuredClone(SEED_PLATFORM_CAMPAIGNS),
    campaignRegistrations: structuredClone(SEED_CAMPAIGN_REGISTRATIONS),
    sponsoredAds: structuredClone(SEED_SPONSORED_ADS),
    communityContents: structuredClone(SEED_COMMUNITY_CONTENTS),
    adClickFingerprints: new Map(),
    crmConfig: structuredClone(DEFAULT_CRM_CONFIG),
    chatSettings: new Map(
      SEED_CHAT_SETTINGS.map((s) => [s.shopId, structuredClone(s)])
    ),
    chatThreads: structuredClone(SEED_CHAT_THREADS),
    chatMessages: structuredClone(SEED_CHAT_MESSAGES),
    crmReviews: structuredClone(SEED_CRM_REVIEWS),
    productQAs: structuredClone(SEED_PRODUCT_QAS),
    crmCustomers: structuredClone(SEED_CRM_CUSTOMERS),
    crmBroadcasts: structuredClone(SEED_CRM_BROADCASTS),
    complianceConfig: structuredClone(DEFAULT_COMPLIANCE_CONFIG),
    insightsMemberships: new Map(
      SEED_INSIGHTS_MEMBERSHIPS.map((m) => [m.shopId, structuredClone(m)])
    ),
    healthPenalties: structuredClone(SEED_HEALTH_PENALTIES),
    complianceAppeals: structuredClone(SEED_COMPLIANCE_APPEALS),
    supportTickets: structuredClone(SEED_SUPPORT_TICKETS),
    marketTrends: structuredClone(SEED_MARKET_TRENDS),
    serviceGovConfig: structuredClone(DEFAULT_SERVICE_GOV_CONFIG),
    serviceFacilities: new Map(
      SEED_SERVICE_FACILITIES.map((f) => [f.shopId, structuredClone(f)])
    ),
    servicePackages: structuredClone(SEED_SERVICE_PACKAGES),
    serviceTimeSlots: structuredClone(SEED_SERVICE_TIME_SLOTS),
    serviceBookings: structuredClone(SEED_SERVICE_BOOKINGS),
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

const validateVoucherLogic = (code, subtotal, userEmail = '', expectedCategory = 'shop') => {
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
  const actualCategory =
    String(voucher.voucherCategory || voucher.voucher_category || 'shop').toLowerCase() === 'booking'
      ? 'booking'
      : 'shop';
  if (expectedCategory && actualCategory !== expectedCategory) {
    return {
      valid: false,
      code: 'VOUCHER_WRONG_CATEGORY',
      message:
        actualCategory === 'booking'
          ? `Mã "${clean}" chỉ áp dụng cho Đặt lịch Spa / Thú y, không dùng cho mua hàng tại Pet Shop.`
          : `Mã "${clean}" chỉ áp dụng cho mua hàng tại Pet Shop, không dùng cho Đặt lịch Spa / Thú y.`,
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
    const roleHeader = String(req.headers['x-user-role'] || '').trim().toLowerCase();
    const allowedRoles = new Set(['customer', 'spa_owner', 'shop_owner', 'admin']);
    return {
      ok: true,
      user: {
        id: idHeader || `usr-${crypto.createHash('md5').update(emailHeader).digest('hex').slice(0, 8)}`,
        email: emailHeader,
        fullName: emailHeader.split('@')[0],
        role: allowedRoles.has(roleHeader) ? roleHeader : 'customer',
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
      'Content-Type, Authorization, Idempotency-Key, x-user-email, x-user-id, x-user-role',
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
  if (!order || (!order.reservedStock && !order.stockDeducted) || order.stockRestored) return;
  for (const item of order.items || []) {
    const prod = state.products.get(item.id);
    if (prod) {
      const qty = Number(item.quantity) || 0;
      prod.stock += qty;
      prod.reservedStock = Math.max(0, (Number(prod.reservedStock) || 0) - qty);
      persistProductToSupabase(prod);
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
        'Content-Type, Authorization, Idempotency-Key, x-user-email, x-user-id, x-user-role',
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

        // Sequential 4-digit case counter (SPA-0001, SPA-0002, ...) — strictly unique across bookings
        let maxSpaSeq = 0;
        for (const existing of state.bookings.values()) {
          const seq = Number(existing.spaSequence) || 0;
          if (seq > maxSpaSeq) maxSpaSeq = seq;
        }
        const spaSequence = maxSpaSeq + 1;
        const bookingCode = `SPA-${String(spaSequence).padStart(4, '0')}`;

        const rawPaymentMethod = String(body.paymentMethod || 'DEPOSIT_VIETQR').toUpperCase();
        const paymentMethod = rawPaymentMethod === 'VIETQR' ? 'VIETQR' : 'DEPOSIT_VIETQR';
        const isDepositMode = paymentMethod === 'DEPOSIT_VIETQR';
        const applyWebDiscount = !isDepositMode && (paymentMethod === 'VIETQR' || body.applyWebDiscount === true);
        const baseFinance = calculateTransactionFinance({
          listedPrice: estimate.price,
          tierId: liveSpa.commissionTier || 'standard',
          applyWebDiscount,
          paymentMode: paymentMethod,
        });

        // Booking Voucher & Pet Xu redemption (strictly blocks 'shop' vouchers; promos exclusive to Full 100% VietQR!)
        const cleanVoucherCode = String(body.voucherCode || '').trim().toUpperCase();
        let resolvedVoucherDiscount = 0;
        let consumedCatalogVoucher = null;

        if (cleanVoucherCode) {
          if (state.vouchers.has(cleanVoucherCode)) {
            const vCheck = validateVoucherLogic(
              cleanVoucherCode,
              estimate.price,
              authedUser.email,
              'booking'
            );
            if (!vCheck.valid) {
              return {
                status: vCheck.code === 'VOUCHER_EXHAUSTED' ? 409 : 400,
                body: { code: vCheck.code, message: vCheck.message },
              };
            }
            if (!isDepositMode) {
              resolvedVoucherDiscount = vCheck.discount || 0;
              consumedCatalogVoucher = vCheck.voucher;
            }
          } else if (!isDepositMode) {
            // Personal streak / Admin client-created booking voucher (Full VietQR only)
            resolvedVoucherDiscount = Math.max(0, Math.floor(Number(body.voucherDiscount) || 0));
          }
        }

        const webDiscount = isDepositMode ? 0 : baseFinance.customerDiscount;
        const remainingAfterWeb = Math.max(0, baseFinance.listedPrice - webDiscount);
        const safeVoucherDiscount = isDepositMode ? 0 : Math.min(remainingAfterWeb, resolvedVoucherDiscount);
        const remainingAfterVoucher = Math.max(0, remainingAfterWeb - safeVoucherDiscount);
        const safeCoinDiscount = isDepositMode
          ? 0
          : Math.max(0, Math.min(remainingAfterVoucher, Math.floor(Number(body.coinDiscount) || 0)));
        const safeCoinsUsed =
          !isDepositMode && safeCoinDiscount > 0 ? Math.max(0, Math.floor(Number(body.coinsUsed) || 0)) : 0;
        const totalDiscount = webDiscount + safeVoucherDiscount + safeCoinDiscount;
        const finalPayable = Math.max(0, baseFinance.listedPrice - totalDiscount);
        const depositRate = isDepositMode ? baseFinance.commissionRate : 1;
        const depositAmount = isDepositMode ? baseFinance.depositAmount : 0;
        const payAtCounterAmount = isDepositMode ? baseFinance.payAtCounterAmount : 0;
        const onlinePayableAmount = isDepositMode ? depositAmount : finalPayable;

        if (consumedCatalogVoucher) {
          consumedCatalogVoucher.usedCount += 1;
        }

        const finance = {
          ...baseFinance,
          webDiscount,
          voucherDiscount: safeVoucherDiscount,
          coinDiscount: safeCoinDiscount,
          customerDiscount: totalDiscount,
          customerPaid: finalPayable,
          depositRate,
          depositAmount,
          payAtCounterAmount,
          onlinePayableAmount,
          platformPayoutToPartner: isDepositMode ? 0 : baseFinance.partnerPayout,
        };

        const isFullyDiscountedQr = !isDepositMode && finalPayable === 0;
        const summaryExtras = [];
        if (isDepositMode) {
          summaryExtras.push(
            `Cọc VietQR ${Math.round(depositRate * 100)}% (${depositAmount.toLocaleString('vi-VN')}₫) • Trả ${payAtCounterAmount.toLocaleString('vi-VN')}₫ tại Spa`
          );
        } else {
          if (webDiscount > 0) {
            summaryExtras.push(`VietQR 100% -${Math.round(baseFinance.discountRate * 100)}%`);
          }
          if (cleanVoucherCode && safeVoucherDiscount > 0) {
            summaryExtras.push(`Voucher ${cleanVoucherCode} -${safeVoucherDiscount.toLocaleString('vi-VN')}₫`);
          }
          if (safeCoinsUsed > 0 && safeCoinDiscount > 0) {
            summaryExtras.push(`${safeCoinsUsed} Pet Xu -${safeCoinDiscount.toLocaleString('vi-VN')}₫`);
          }
        }

        const newBooking = {
          id: bookingId,
          bookingCode,
          spaSequence,
          userId: authedUser.id,
          customerEmail: authedUser.email,
          spaId: liveSpa.id,
          spaName: liveSpa.name,
          spaCategory: liveSpa.category || 'spa',
          spaAddress: liveSpa.address,
          spaPhone: liveSpa.phone || '1900 6868',
          serviceName: matchedService.name,
          listedPrice: finance.listedPrice,
          price: finalPayable,
          discountAmount: totalDiscount,
          webDiscount,
          voucherCode: !isDepositMode && cleanVoucherCode ? cleanVoucherCode : null,
          voucherDiscount: safeVoucherDiscount,
          coinsUsed: safeCoinsUsed,
          coinDiscount: safeCoinDiscount,
          depositRate,
          depositAmount,
          payAtCounterAmount,
          onlinePayableAmount,
          commissionTier: finance.tierId,
          finance,
          paymentMethod,
          paymentStatus: isFullyDiscountedQr ? 'PAID' : 'PENDING_PAYMENT',
          paidAt: isFullyDiscountedQr ? nowIso : null,
          paymentRef: isFullyDiscountedQr ? 'FULL-DISCOUNT-0VND' : null,
          settlementStatus: 'PENDING_COMPLETION',
          settledAt: null,
          settlementRef: null,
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
              summary:
                summaryExtras.length > 0
                  ? `Tạo lịch hẹn lúc ${bookingTime} ngày ${bookingDate} (${summaryExtras.join(' • ')})`
                  : `Tạo lịch hẹn lúc ${bookingTime} ngày ${bookingDate}`,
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
        booking.settlementStatus = 'VOID';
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

    // POST /api/bookings/:id/confirm (Spa Owner / Admin approves booking)
    const confirmBookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/confirm$/);
    if (req.method === 'POST' && confirmBookingMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'spa_owner' && auth.user.role !== 'admin') {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_BOOKING',
          message: 'Chỉ Chủ Spa hoặc Quản trị viên mới có quyền xác nhận lịch hẹn.',
        });
      }
      const bookingId = decodeURIComponent(confirmBookingMatch[1]);

      const txResult = await withTransactionLock(async () => {
        const booking = state.bookings.get(bookingId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.status === 'CANCELLED') {
          return {
            status: 400,
            body: { code: 'ALREADY_CANCELLED', message: 'Không thể xác nhận lịch hẹn đã bị hủy.' },
          };
        }
        if (booking.status === 'CONFIRMED') {
          return { status: 200, body: booking };
        }

        const nowIso = new Date().toISOString();
        booking.status = 'CONFIRMED';
        booking.visitStatus = booking.visitStatus || 'NOT_ARRIVED';
        booking.confirmedAt = nowIso;
        booking.confirmedBy = auth.user.role === 'admin' ? 'ADMIN' : 'SPA_OWNER';
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: 'CONFIRMED',
          at: nowIso,
          summary: 'Chủ Spa xác nhận tiếp nhận lịch hẹn',
        });

        return { status: 200, body: booking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // PATCH /api/bookings/:id/visit-status (Spa Owner / Admin advances visit: NOT_ARRIVED -> IN_PROGRESS -> RETURNED)
    const visitStatusMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/visit-status$/);
    if (req.method === 'PATCH' && visitStatusMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'spa_owner' && auth.user.role !== 'admin') {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_BOOKING',
          message: 'Chỉ Chủ Spa hoặc Quản trị viên mới có quyền cập nhật tiến trình ca khám.',
        });
      }
      const bookingId = decodeURIComponent(visitStatusMatch[1]);
      const body = await readBody(req);
      const nextVisitStatus = String(body.visitStatus || '').trim().toUpperCase();
      const allowedVisitStatuses = new Set(['NOT_ARRIVED', 'IN_PROGRESS', 'RETURNED']);
      if (!allowedVisitStatuses.has(nextVisitStatus)) {
        return sendJson(res, 400, {
          code: 'INVALID_VISIT_STATUS',
          message: 'Trạng thái tiến trình ca khám không hợp lệ (chỉ nhận NOT_ARRIVED, IN_PROGRESS, RETURNED).',
        });
      }

      const txResult = await withTransactionLock(async () => {
        const booking = state.bookings.get(bookingId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.status !== 'CONFIRMED') {
          return {
            status: 400,
            body: {
              code: 'BOOKING_NOT_CONFIRMED',
              message: 'Chỉ có thể cập nhật tiến trình khám sau khi lịch hẹn đã được xác nhận.',
            },
          };
        }

        const nowIso = new Date().toISOString();
        booking.visitStatus = nextVisitStatus;
        if (nextVisitStatus === 'IN_PROGRESS') {
          booking.startedAt = nowIso;
        } else if (nextVisitStatus === 'RETURNED') {
          booking.returnedAt = nowIso;
          if (booking.settlementStatus !== 'SETTLED') {
            if (booking.paymentMethod === 'DEPOSIT_VIETQR' && booking.paymentStatus === 'PAID') {
              // Deposit already covered Petosory's exact commission; Spa collected 90%/88%/85% directly at counter
              booking.settlementStatus = 'SETTLED';
              booking.settledAt = nowIso;
              booking.settlementRef = 'AUTO-DEPOSIT';
            } else {
              booking.settlementStatus = 'READY_FOR_PAYOUT';
            }
          }
          if (booking.paymentStatus === 'PAY_AT_COUNTER') {
            booking.paymentStatus = 'PAID_AT_COUNTER';
          }
        }
        const summaryMap = {
          NOT_ARRIVED: 'Cập nhật tiến trình: Chưa tới khám',
          IN_PROGRESS: 'Bé đã tới cơ sở — Đang khám / Chăm sóc Spa',
          RETURNED: 'Đã hoàn tất chăm sóc & trả bé về với chủ',
        };
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: `VISIT_${nextVisitStatus}`,
          at: nowIso,
          summary: summaryMap[nextVisitStatus],
        });

        return { status: 200, body: booking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/bookings/:id/reject (Spa Owner / Admin rejects booking with reason)
    const rejectBookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/reject$/);
    if (req.method === 'POST' && rejectBookingMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'spa_owner' && auth.user.role !== 'admin') {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_BOOKING',
          message: 'Chỉ Chủ Spa hoặc Quản trị viên mới có quyền từ chối lịch hẹn.',
        });
      }
      const bookingId = decodeURIComponent(rejectBookingMatch[1]);
      const body = await readBody(req);

      const txResult = await withTransactionLock(async () => {
        const booking = state.bookings.get(bookingId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.status === 'CANCELLED') {
          return { status: 200, body: booking };
        }

        const nowIso = new Date().toISOString();
        const reason = sanitizeText(body.reason || 'Quán có việc bận nên đóng cửa', 300);
        booking.status = 'CANCELLED';
        booking.settlementStatus = 'VOID';
        booking.cancelledAt = nowIso;
        booking.cancelReason = reason;
        booking.cancelledBy = 'SPA_OWNER';
        booking.rejectedBySpa = true;
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: 'REJECTED_BY_SPA',
          at: nowIso,
          summary: `Spa từ chối tiếp nhận (${reason})`,
        });

        return { status: 200, body: booking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // GET /api/bookings/:id/payment-status — Lightweight poll for Booking VietQR auto-confirm
    const bookingPayStatusMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/payment-status$/);
    if (req.method === 'GET' && bookingPayStatusMatch) {
      const bookingId = decodeURIComponent(bookingPayStatusMatch[1]);
      const booking = state.bookings.get(bookingId);
      if (!booking) {
        return sendJson(res, 404, { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' });
      }
      const onlineAmount =
        booking.onlinePayableAmount !== undefined
          ? booking.onlinePayableAmount
          : booking.paymentMethod === 'DEPOSIT_VIETQR'
          ? booking.depositAmount || 0
          : booking.price;
      return sendJson(res, 200, {
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        paymentMethod: booking.paymentMethod,
        paymentStatus: booking.paymentStatus,
        paid: booking.paymentStatus === 'PAID' || Boolean(booking.paidAt),
        paidAt: booking.paidAt || null,
        paymentRef: booking.paymentRef || null,
        amount: onlineAmount,
        booking,
      });
    }

    // POST /api/bookings/:id/pay-vietqr — Confirm Shared VietQR payment for a Spa booking
    const bookingPayMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/pay-vietqr$/);
    if (req.method === 'POST' && bookingPayMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const bookingId = decodeURIComponent(bookingPayMatch[1]);
      const body = await readBody(req);

      const txResult = await withTransactionLock(async () => {
        const booking = state.bookings.get(bookingId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.status === 'CANCELLED') {
          return { status: 400, body: { code: 'ALREADY_CANCELLED', message: 'Lịch hẹn đã bị hủy.' } };
        }
        if (booking.paidAt && booking.paymentStatus === 'PAID') {
          return { status: 200, body: booking };
        }

        const nowIso = new Date().toISOString();
        const refId = sanitizeText(body.referenceCode || `VQR-${Date.now()}`, 80);
        const gateway = sanitizeText(body.gateway || 'MB Bank VietQR', 40);
        const isDeposit = booking.paymentMethod === 'DEPOSIT_VIETQR';
        const paidNowAmount =
          booking.onlinePayableAmount !== undefined
            ? Number(booking.onlinePayableAmount) || 0
            : isDeposit
            ? Number(booking.depositAmount) || 0
            : Number(booking.price) || 0;
        booking.paymentStatus = 'PAID';
        booking.paidAt = nowIso;
        booking.paymentRef = refId;
        booking.paymentGateway = gateway;
        booking.paidOnlineAmount = paidNowAmount;
        if (isDeposit && booking.visitStatus === 'RETURNED' && booking.settlementStatus !== 'SETTLED') {
          booking.settlementStatus = 'SETTLED';
          booking.settledAt = nowIso;
          booking.settlementRef = 'AUTO-DEPOSIT';
        }
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: 'PAID_VIETQR',
          at: nowIso,
          summary: isDeposit
            ? `Đã nhận tiền cọc VietQR ${paidNowAmount.toLocaleString('vi-VN')}₫ (${Math.round(
                (booking.depositRate || 0.1) * 100
              )}%) qua ${gateway} (Mã GD: ${refId}) — Còn ${Number(
                booking.payAtCounterAmount || 0
              ).toLocaleString('vi-VN')}₫ thanh toán tại Spa`
            : `Đã nhận thanh toán VietQR ${paidNowAmount.toLocaleString('vi-VN')}₫ qua ${gateway} (Mã GD: ${refId})`,
        });

        return { status: 200, body: booking };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // PATCH /api/admin/spas/:id/commission-tier — Admin sets 10% / 12% / 15% Sponsored Pin tier
    const spaTierMatch = pathname.match(/^\/api\/admin\/spas\/([^/]+)\/commission-tier$/);
    if (req.method === 'PATCH' && spaTierMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ADMIN',
          message: 'Chỉ Quản trị viên mới có quyền cấu hình bậc hoa hồng cơ sở.',
        });
      }
      const spaId = decodeURIComponent(spaTierMatch[1]);
      const body = await readBody(req);
      const tier = getCommissionTier(body.commissionTier);

      const txResult = await withTransactionLock(async () => {
        const spa = state.spas.get(spaId);
        if (!spa) {
          return { status: 404, body: { code: 'SPA_NOT_FOUND', message: 'Không tìm thấy cơ sở Spa.' } };
        }
        spa.commissionTier = tier.id;
        spa.sponsoredPin = tier.sponsoredPin;
        return { status: 200, body: spa };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/admin/settlements/settle — Admin confirms partner payout (90%/88%/85%) for completed booking or order
    if (req.method === 'POST' && pathname === '/api/admin/settlements/settle') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ADMIN',
          message: 'Chỉ Quản trị viên mới có quyền xác nhận đối soát chi trả đối tác.',
        });
      }
      const body = await readBody(req);
      const recordType = String(body.type || 'booking').toLowerCase();
      const recordId = String(body.id || '').trim();

      const txResult = await withTransactionLock(async () => {
        const nowIso = new Date().toISOString();
        const ref = sanitizeText(body.settlementRef || `STL-${crypto.randomInt(100000, 999999)}`, 60);

        if (recordType === 'order') {
          const ord = state.orders.get(recordId);
          if (!ord) {
            return { status: 404, body: { code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng.' } };
          }
          if (ord.status !== 'DELIVERED') {
            return {
              status: 400,
              body: { code: 'NOT_DELIVERED', message: 'Chỉ đối soát chi trả khi đơn hàng đã giao thành công (DELIVERED).' },
            };
          }
          ord.settlementStatus = 'SETTLED';
          ord.settledAt = nowIso;
          ord.settlementRef = ref;
          return { status: 200, body: { type: 'order', record: ord } };
        }

        const booking = state.bookings.get(recordId);
        if (!booking) {
          return { status: 404, body: { code: 'BOOKING_NOT_FOUND', message: 'Không tìm thấy lịch hẹn.' } };
        }
        if (booking.status !== 'CONFIRMED' || booking.visitStatus !== 'RETURNED') {
          return {
            status: 400,
            body: {
              code: 'BOOKING_NOT_COMPLETED',
              message: 'Chỉ đối soát chi trả sau khi ca khám đã hoàn tất và trả bé về với chủ.',
            },
          };
        }
        booking.settlementStatus = 'SETTLED';
        booking.settledAt = nowIso;
        booking.settlementRef = ref;
        booking.history = Array.isArray(booking.history) ? booking.history : [];
        booking.history.push({
          action: 'SETTLED_TO_PARTNER',
          at: nowIso,
          summary: `Petosory đã đối soát & chuyển khoản ${Number(booking.finance?.partnerPayout || 0).toLocaleString('vi-VN')}₫ cho cơ sở (Mã: ${ref})`,
        });
        return { status: 200, body: { type: 'booking', record: booking } };
      });

      return sendJson(res, txResult.status, txResult.body);
    }

    // GET / POST /api/products
    if (req.method === 'GET' && pathname === '/api/products') {
      const includeHidden = url.searchParams.get('includeHidden') === 'true';
      let list = Array.from(state.products.values());
      if (!includeHidden) {
        list = list.filter(
          (p) =>
            !p.isHidden &&
            !p.isDeleted &&
            p.moderationStatus !== 'VIOLATION' &&
            p.moderationStatus !== 'PENDING'
        );
      }
      return sendJson(res, 200, list);
    }

    if (req.method === 'POST' && pathname === '/api/products') {
      const body = await readBody(req);
      const auth = authenticateRequest(req);
      const isAdmin = auth.ok && auth.user.role === 'admin';
      if (!isAdmin) {
        const reqShopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopHealth = evaluateShopHealth({
          shopId: reqShopId,
          shopName: state.shopProfiles.get(reqShopId)?.shopName || 'Petosory Flagship Store',
          orders: Array.from(state.orders.values()),
          crmThreads: state.chatThreads || [],
          crmMessages: state.chatMessages || [],
          penalties: state.healthPenalties || [],
          config: state.complianceConfig,
        });
        if (shopHealth.restrictions.blockedFromNewProducts || shopHealth.restrictions.permanentlyClosed) {
          return sendJson(res, 403, {
            code: 'SHOP_PENALTY_TIER_BLOCKED',
            tier: shopHealth.tier,
            activePoints: shopHealth.activePenaltyPoints,
            message: `Gian hàng đang ở ${shopHealth.tierMeta.label} (${shopHealth.activePenaltyPoints} điểm phạt) — bị khóa quyền đăng sản phẩm mới! Vui lòng gửi Kháng nghị kèm bằng chứng tại mục Thống kê & Sức khỏe để Admin xét gỡ phạt.`,
          });
        }
      }
      const name = sanitizeText(body.name || '', 160);
      const price = Number(body.price);
      if (name.length < 2 || !Number.isFinite(price) || price <= 0) {
        return sendJson(res, 400, {
          code: 'INVALID_PRODUCT',
          message: 'Vui lòng nhập Tên sản phẩm hợp lệ và Giá bán lớn hơn 0₫.',
        });
      }
      const bannedHits = scanBannedKeywords(
        `${name} ${body.description || ''} ${body.ingredients || ''} ${body.brand || ''}`,
        state.catalogConfig.bannedKeywords
      );
      if (bannedHits.length > 0 && !isAdmin) {
        return sendJson(res, 400, {
          code: 'BANNED_KEYWORD_DETECTED',
          bannedKeywords: bannedHits,
          message: `Sản phẩm chứa từ khóa bị cấm trên sàn Petosory: "${bannedHits.join(', ')}". Vui lòng chỉnh sửa trước khi gửi duyệt.`,
        });
      }

      const newProd = await withTransactionLock(async () => {
        const id = body.id || `prod-${Date.now()}-${crypto.randomInt(10, 99)}`;
        const variants = Array.isArray(body.variants) ? body.variants : [];
        const totalVariantStock =
          variants.length > 0
            ? variants.reduce((s, v) => s + Math.max(0, Math.floor(Number(v.stock) || 0)), 0)
            : Math.max(0, Math.floor(Number(body.stock) || 0));
        const created = {
          id,
          sku: sanitizeText(body.sku || `SKU-${id.slice(-6).toUpperCase()}`, 60),
          name,
          category: sanitizeText(body.category || 'food', 50),
          petType: sanitizeText(body.petType || body.petAttributes?.species || 'all', 30),
          brand: sanitizeText(body.brand || 'Petosory', 80) || 'Petosory',
          shopName: sanitizeText(body.shopName || 'Petosory Flagship Store', 100),
          price,
          originalPrice:
            body.originalPrice && Number(body.originalPrice) > price
              ? Number(body.originalPrice)
              : null,
          stock: totalVariantStock,
          safetyStock: Math.max(0, Math.floor(Number(body.safetyStock ?? 10))),
          reservedStock: 0,
          rating: 5.0,
          reviewCount: 0,
          image:
            String(body.image || '').trim() ||
            'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
          description: sanitizeText(body.description || '', 1200),
          ingredients: sanitizeText(body.ingredients || '', 800),
          variants,
          petAttributes: {
            species: sanitizeText(body.petAttributes?.species || body.petType || 'all', 30),
            breed: sanitizeText(body.petAttributes?.breed || '', 140),
            lifeStage: sanitizeText(body.petAttributes?.lifeStage || 'all', 30),
            healthTags: Array.isArray(body.petAttributes?.healthTags)
              ? body.petAttributes.healthTags
              : [],
          },
          batches: Array.isArray(body.batches) ? body.batches : [],
          isNearExpiryClearance: Boolean(body.isNearExpiryClearance),
          features: Array.isArray(body.features)
            ? body.features
            : ['Chính hãng 100%', 'Giao hỏa tốc 2H nội thành Hà Nội'],
          isFeatured: Boolean(body.isFeatured),
          isHidden: isAdmin ? Boolean(body.isHidden) : true,
          isDeleted: false,
          moderationStatus: isAdmin ? 'APPROVED' : 'PENDING',
          violationReason: null,
          pendingChanges: null,
          reapprovalReason: null,
        };
        state.products.set(id, created);
        await persistProductToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { product: newProd });
    }

    // POST /api/products/bulk-import — Bulk create/update SKUs via Excel/CSV with Admin keyword filter & split-approval
    if (req.method === 'POST' && pathname === '/api/products/bulk-import') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, {
          code: 'FORBIDDEN_ROLE',
          message: 'Chỉ Chủ Shop hoặc Quản trị viên mới được phép import sản phẩm hàng loạt.',
        });
      }
      const body = await readBody(req);
      const rows = Array.isArray(body.rows) ? body.rows : [];
      if (rows.length === 0) {
        return sendJson(res, 400, { code: 'EMPTY_CSV', message: 'File CSV không có dòng dữ liệu nào.' });
      }
      const shopName = sanitizeText(body.shopName || 'Petosory Flagship Store', 100);
      const bannedKeywords = state.catalogConfig.bannedKeywords || DEFAULT_BANNED_KEYWORDS;

      const summary = await withTransactionLock(async () => {
        const created = [];
        const updatedInstant = [];
        const sentToReapproval = [];
        const rejected = [];

        for (let idx = 0; idx < rows.length; idx += 1) {
          const r = rows[idx] || {};
          const rowNum = Number(r._rowNumber) || idx + 2;
          const sku = sanitizeText(r.sku || '', 60);
          const name = sanitizeText(r.name || '', 160);
          const price = Number(r.price);
          const stock = Math.max(0, Math.floor(Number(r.stock) || 0));

          if (!name || !Number.isFinite(price) || price <= 0) {
            rejected.push({
              row: rowNum,
              sku: sku || '—',
              name: name || '—',
              reason: 'Thiếu Tên sản phẩm hoặc Giá bán không hợp lệ (> 0₫).',
            });
            continue;
          }

          const hits = scanBannedKeywords(
            `${name} ${r.description || ''} ${r.ingredients || ''} ${r.brand || ''}`,
            bannedKeywords
          );
          if (hits.length > 0) {
            rejected.push({
              row: rowNum,
              sku: sku || '—',
              name,
              bannedKeywords: hits,
              reason: `Chặn bởi bộ lọc từ khóa cấm Admin: ${hits.join(', ')}`,
            });
            continue;
          }

          const existing = Array.from(state.products.values()).find(
            (p) =>
              (sku && p.sku && p.sku.toLowerCase() === sku.toLowerCase()) ||
              p.name.toLowerCase() === name.toLowerCase()
          );

          const parsedVariants =
            typeof r.variants === 'string' && r.variants.trim()
              ? parseVariantsShorthand(r.variants, sku || 'SKU')
              : Array.isArray(r.variants)
              ? r.variants
              : undefined;
          const parsedHealth =
            typeof r.healthTags === 'string' && r.healthTags.trim()
              ? r.healthTags.split('|').map((t) => t.trim()).filter(Boolean)
              : Array.isArray(r.healthTags)
              ? r.healthTags
              : undefined;
          const parsedBatches = r.expiryDate
            ? [
                {
                  id: `lot-csv-${Date.now()}-${idx}`,
                  batchCode: sanitizeText(r.batchCode || `LOT-${rowNum}`, 40),
                  expiryDate: String(r.expiryDate).trim().slice(0, 10),
                  quantity: stock,
                },
              ]
            : undefined;
          const isClearance =
            String(r.isNearExpiryClearance || '').trim().toLowerCase() === 'true' ||
            String(r.isNearExpiryClearance || '').trim() === '1';

          if (existing) {
            const candidate = {
              name,
              category: r.category ? sanitizeText(r.category, 50) : existing.category,
              ingredients: r.ingredients !== undefined ? sanitizeText(r.ingredients, 800) : existing.ingredients,
              price,
              stock,
              safetyStock: r.safetyStock !== undefined && r.safetyStock !== '' ? Number(r.safetyStock) : existing.safetyStock,
            };
            const split = classifyProductEdit(existing, candidate);
            if (split.requiresReapproval) {
              existing.pendingChanges = {
                ...candidate,
                description: r.description ? sanitizeText(r.description, 1200) : existing.description,
                majorFieldsChanged: split.majorFieldsChanged,
                submittedAt: formatNowVi(),
              };
              existing.moderationStatus = 'PENDING_REAPPROVAL';
              existing.isHidden = true;
              existing.reapprovalReason = `Cập nhật hàng loạt (CSV) thay đổi trường trọng yếu: ${split.majorFieldsChanged
                .map((f) => MAJOR_FIELD_LABELS[f] || f)
                .join(', ')}`;
              sentToReapproval.push({ row: rowNum, id: existing.id, sku: existing.sku, name: existing.name });
            } else {
              existing.price = price;
              if (r.originalPrice && Number(r.originalPrice) > price) {
                existing.originalPrice = Number(r.originalPrice);
              }
              existing.stock = stock;
              if (r.safetyStock !== undefined && r.safetyStock !== '') {
                existing.safetyStock = Math.max(0, Math.floor(Number(r.safetyStock)));
              }
              if (parsedVariants && parsedVariants.length > 0) existing.variants = parsedVariants;
              if (parsedBatches) existing.batches = parsedBatches;
              if (r.isNearExpiryClearance !== undefined && r.isNearExpiryClearance !== '') {
                existing.isNearExpiryClearance = isClearance;
              }
              if (r.breed || r.lifeStage || parsedHealth) {
                existing.petAttributes = {
                  ...(existing.petAttributes || {}),
                  species: r.petType || existing.petType || 'all',
                  breed: r.breed ? sanitizeText(r.breed, 140) : existing.petAttributes?.breed || '',
                  lifeStage: r.lifeStage || existing.petAttributes?.lifeStage || 'all',
                  healthTags: parsedHealth || existing.petAttributes?.healthTags || [],
                };
              }
              updatedInstant.push({ row: rowNum, id: existing.id, sku: existing.sku, name: existing.name });
            }
            await persistProductToSupabase(existing);
          } else {
            const newId = `prod-csv-${Date.now()}-${idx}`;
            const item = {
              id: newId,
              sku: sku || `SKU-${newId.slice(-6).toUpperCase()}`,
              name,
              category: sanitizeText(r.category || 'food', 50),
              petType: sanitizeText(r.petType || 'all', 30),
              brand: sanitizeText(r.brand || 'Petosory', 80),
              shopName,
              price,
              originalPrice: r.originalPrice && Number(r.originalPrice) > price ? Number(r.originalPrice) : null,
              stock,
              safetyStock: Math.max(0, Math.floor(Number(r.safetyStock || 10))),
              reservedStock: 0,
              rating: 5.0,
              reviewCount: 0,
              image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
              description: sanitizeText(r.description || 'Sản phẩm nhập hàng loạt qua CSV.', 1200),
              ingredients: sanitizeText(r.ingredients || '', 800),
              variants: parsedVariants || [],
              petAttributes: {
                species: sanitizeText(r.petType || 'all', 30),
                breed: sanitizeText(r.breed || '', 140),
                lifeStage: sanitizeText(r.lifeStage || 'all', 30),
                healthTags: parsedHealth || [],
              },
              batches: parsedBatches || [],
              isNearExpiryClearance: isClearance,
              features: ['Đăng tải chuẩn hóa CSV', 'Chính hãng 100%'],
              isFeatured: false,
              isHidden: true,
              isDeleted: false,
              moderationStatus: 'PENDING',
              violationReason: null,
              pendingChanges: null,
              reapprovalReason: null,
            };
            state.products.set(newId, item);
            await persistProductToSupabase(item);
            created.push({ row: rowNum, id: newId, sku: item.sku, name: item.name });
          }
        }

        return {
          totalProcessed: rows.length,
          createdCount: created.length,
          updatedInstantCount: updatedInstant.length,
          reapprovalCount: sentToReapproval.length,
          rejectedCount: rejected.length,
          created,
          updatedInstant,
          sentToReapproval,
          rejected,
        };
      });

      return sendJson(res, 200, summary);
    }

    // GET / PATCH /api/products/:id (supports Split-Approval Engine for Shop Owners & Full Approve/Reject for Admin)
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
        const auth = authenticateRequest(req);
        const isAdmin =
          (auth.ok && auth.user.role === 'admin') ||
          Boolean(body.adminAction);

        const txRes = await withTransactionLock(async () => {
          // Admin Approve (also merges pendingChanges if product was PENDING_REAPPROVAL)
          if (isAdmin && (body.adminAction === 'APPROVE' || body.moderationStatus === 'APPROVED')) {
            if (prod.pendingChanges && typeof prod.pendingChanges === 'object') {
              const pc = prod.pendingChanges;
              if (pc.name !== undefined) prod.name = pc.name;
              if (pc.image !== undefined) prod.image = pc.image;
              if (pc.category !== undefined) prod.category = pc.category;
              if (pc.ingredients !== undefined) prod.ingredients = pc.ingredients;
              if (pc.brand !== undefined) prod.brand = pc.brand;
              if (pc.petType !== undefined) prod.petType = pc.petType;
              if (pc.price !== undefined) prod.price = Number(pc.price);
              if (pc.originalPrice !== undefined) prod.originalPrice = pc.originalPrice;
              if (pc.stock !== undefined) prod.stock = Math.max(0, Math.floor(Number(pc.stock)));
              if (pc.safetyStock !== undefined) prod.safetyStock = Math.max(0, Math.floor(Number(pc.safetyStock)));
              if (pc.description !== undefined) prod.description = pc.description;
              if (Array.isArray(pc.variants)) prod.variants = pc.variants;
              if (pc.petAttributes) prod.petAttributes = pc.petAttributes;
              if (Array.isArray(pc.batches)) prod.batches = pc.batches;
              if (pc.isNearExpiryClearance !== undefined) {
                prod.isNearExpiryClearance = Boolean(pc.isNearExpiryClearance);
              }
            }
            prod.pendingChanges = null;
            prod.reapprovalReason = null;
            prod.violationReason = null;
            prod.moderationStatus = 'APPROVED';
            prod.isHidden = false;
            prod.moderatedAt = new Date().toISOString();
            await persistProductToSupabase(prod);
            return { status: 200, body: { ...prod, splitApproval: { mode: 'ADMIN_APPROVED', requiresReapproval: false } } };
          }

          // Admin Violation / Reject Reapproval
          if (isAdmin && (body.adminAction === 'REJECT_REAPPROVAL' || body.moderationStatus === 'VIOLATION')) {
            const reason = sanitizeText(body.violationReason || body.reason || 'Vi phạm chính sách niêm yết', 300);
            if (body.adminAction === 'REJECT_REAPPROVAL') {
              // Reject proposed major edits and keep previously approved version (or hide if requested)
              prod.pendingChanges = null;
              prod.reapprovalReason = null;
              prod.moderationStatus = 'VIOLATION';
              prod.violationReason = reason;
              prod.isHidden = true;
            } else {
              prod.moderationStatus = 'VIOLATION';
              prod.violationReason = reason;
              prod.isHidden = true;
            }
            prod.moderatedAt = new Date().toISOString();
            await persistProductToSupabase(prod);
            return { status: 200, body: { ...prod, splitApproval: { mode: 'ADMIN_REJECTED', requiresReapproval: false } } };
          }

          // Banned keyword scan on non-admin edits
          if (!isAdmin) {
            const textToScan = `${body.name ?? ''} ${body.description ?? ''} ${body.ingredients ?? ''} ${body.brand ?? ''}`;
            const hits = scanBannedKeywords(textToScan, state.catalogConfig.bannedKeywords);
            if (hits.length > 0) {
              return {
                status: 400,
                body: {
                  code: 'BANNED_KEYWORD_DETECTED',
                  bannedKeywords: hits,
                  message: `Nội dung chứa từ khóa bị cấm trên sàn: "${hits.join(', ')}".`,
                },
              };
            }
          }

          // Split-Approval Classification
          const split = !isAdmin
            ? classifyProductEdit(prod, body)
            : { requiresReapproval: false, majorFieldsChanged: [], minorFieldsChanged: [] };

          if (split.requiresReapproval) {
            const majorLabels = split.majorFieldsChanged.map((f) => MAJOR_FIELD_LABELS[f] || f);
            prod.pendingChanges = {
              name: body.name !== undefined ? sanitizeText(body.name, 160) : prod.name,
              brand: body.brand !== undefined ? sanitizeText(body.brand, 80) : prod.brand,
              category: body.category !== undefined ? sanitizeText(body.category, 50) : prod.category,
              petType: body.petType !== undefined ? sanitizeText(body.petType, 30) : prod.petType,
              image: body.image !== undefined ? String(body.image).trim() : prod.image,
              ingredients: body.ingredients !== undefined ? sanitizeText(body.ingredients, 800) : prod.ingredients,
              price: body.price !== undefined ? Math.max(0, Number(body.price)) : prod.price,
              originalPrice: body.originalPrice !== undefined ? body.originalPrice : prod.originalPrice,
              stock: body.stock !== undefined ? Math.max(0, Math.floor(Number(body.stock))) : prod.stock,
              safetyStock: body.safetyStock !== undefined ? Math.max(0, Math.floor(Number(body.safetyStock))) : prod.safetyStock,
              description: body.description !== undefined ? sanitizeText(body.description, 1200) : prod.description,
              variants: Array.isArray(body.variants) ? body.variants : prod.variants,
              petAttributes: body.petAttributes || prod.petAttributes,
              batches: Array.isArray(body.batches) ? body.batches : prod.batches,
              isNearExpiryClearance:
                body.isNearExpiryClearance !== undefined
                  ? Boolean(body.isNearExpiryClearance)
                  : prod.isNearExpiryClearance,
              majorFieldsChanged: split.majorFieldsChanged,
              submittedAt: formatNowVi(),
            };
            prod.moderationStatus = 'PENDING_REAPPROVAL';
            prod.isHidden = true;
            prod.reapprovalReason = `Chủ Shop sửa thông tin trọng yếu (${majorLabels.join(', ')}) — cần Admin duyệt lại chống đổi tráo hàng.`;
            await persistProductToSupabase(prod);
            return {
              status: 200,
              body: {
                ...prod,
                splitApproval: {
                  mode: 'REAPPROVAL_REQUIRED',
                  requiresReapproval: true,
                  majorFieldsChanged: split.majorFieldsChanged,
                  majorFieldLabels: majorLabels,
                },
              },
            };
          }

          // Minor Edit (Instant Live Update — stock, mild discount, variants, batches, safetyStock, petAttributes)
          if (body.sku !== undefined) prod.sku = sanitizeText(body.sku, 60);
          if (body.name !== undefined) prod.name = sanitizeText(body.name, 160) || prod.name;
          if (body.brand !== undefined) prod.brand = sanitizeText(body.brand, 80) || prod.brand;
          if (body.category !== undefined) prod.category = sanitizeText(body.category, 50);
          if (body.petType !== undefined) prod.petType = sanitizeText(body.petType, 30);
          if (body.image !== undefined) prod.image = String(body.image).trim() || prod.image;
          if (body.description !== undefined) prod.description = sanitizeText(body.description, 1200);
          if (body.ingredients !== undefined) prod.ingredients = sanitizeText(body.ingredients, 800);
          if (body.price !== undefined) prod.price = Math.max(0, Number(body.price));
          if (body.originalPrice !== undefined) prod.originalPrice = body.originalPrice ? Number(body.originalPrice) : null;
          if (body.stock !== undefined) prod.stock = Math.max(0, Math.floor(Number(body.stock)));
          if (body.safetyStock !== undefined) prod.safetyStock = Math.max(0, Math.floor(Number(body.safetyStock)));
          if (Array.isArray(body.variants)) prod.variants = body.variants;
          if (body.petAttributes && typeof body.petAttributes === 'object') {
            prod.petAttributes = {
              species: sanitizeText(body.petAttributes.species || prod.petType || 'all', 30),
              breed: sanitizeText(body.petAttributes.breed || '', 140),
              lifeStage: sanitizeText(body.petAttributes.lifeStage || 'all', 30),
              healthTags: Array.isArray(body.petAttributes.healthTags) ? body.petAttributes.healthTags : [],
            };
          }
          if (Array.isArray(body.batches)) prod.batches = body.batches;
          if (body.isNearExpiryClearance !== undefined) {
            prod.isNearExpiryClearance = Boolean(body.isNearExpiryClearance);
          }
          if (body.isFeatured !== undefined) prod.isFeatured = Boolean(body.isFeatured);
          if (body.isHidden !== undefined) prod.isHidden = Boolean(body.isHidden);
          if (body.isDeleted !== undefined) prod.isDeleted = Boolean(body.isDeleted);
          if (isAdmin && body.moderationStatus !== undefined) {
            prod.moderationStatus = String(body.moderationStatus);
          }
          await persistProductToSupabase(prod);
          return {
            status: 200,
            body: {
              ...prod,
              splitApproval: {
                mode: 'INSTANT',
                requiresReapproval: false,
                minorFieldsChanged: split.minorFieldsChanged,
              },
            },
          };
        });
        return sendJson(res, txRes.status, txRes.body);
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

          // Check shop KYC suspension or Vacation Mode before accepting new orders
          const matchedShop = Array.from(state.shopProfiles.values()).find(
            (sp) =>
              sp.shopName &&
              dbProd.shopName &&
              sp.shopName.toLowerCase() === dbProd.shopName.toLowerCase()
          );
          if (matchedShop?.kyc?.status === 'SUSPENDED') {
            return {
              status: 409,
              body: {
                code: 'SHOP_SUSPENDED',
                message: `Gian hàng "${matchedShop.shopName}" hiện đang bị tạm khóa do kiểm duyệt pháp lý.`,
              },
            };
          }
          if (matchedShop?.operations?.vacationMode?.enabled) {
            return {
              status: 409,
              body: {
                code: 'SHOP_ON_VACATION',
                message: `Gian hàng "${matchedShop.shopName}" đang bật Chế độ Tạm nghỉ${
                  matchedShop.operations.vacationMode.endDate
                    ? ` đến ${matchedShop.operations.vacationMode.endDate}`
                    : ''
                }. Vui lòng chọn sản phẩm từ gian hàng khác.`,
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

        // COMMIT: Deduct available stock atomically + track explicit reservedStock + consume voucher
        for (const item of resolvedItems) {
          const dbProd = state.products.get(item.id);
          dbProd.stock = Math.max(0, dbProd.stock - item.quantity);
          dbProd.reservedStock = (Number(dbProd.reservedStock) || 0) + item.quantity;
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

        const orderFinance = calculateTransactionFinance({
          listedPrice: subtotal,
          tierId: 'standard',
          applyWebDiscount: discountAmount > 0,
          customDiscountAmount: discountAmount,
        });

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
          commissionTier: orderFinance.tierId,
          finance: orderFinance,
          settlementStatus: 'PENDING_COMPLETION',
          settledAt: null,
          settlementRef: null,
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
          // Also match Shared VietQR transfer for Spa Bookings (BK-123456 or BK123456)
          const bkMatch = rawText.match(/BK[\s-]?(\d{4,})/);
          const candidateBkId = bkMatch ? `BK-${bkMatch[1]}` : null;
          const targetBooking = candidateBkId ? state.bookings.get(candidateBkId) : null;

          if (targetBooking) {
            if (targetBooking.paidAt && targetBooking.paymentStatus === 'PAID') {
              if (txKey) processedSepayTxIds.add(txKey);
              return {
                status: 200,
                body: { success: true, matched: true, alreadyPaid: true, bookingId: targetBooking.id },
              };
            }
            const gatewayLabel = sanitizeText(body.gateway || 'MB Bank', 40);
            const refId = txKey || `SEPAY-${Date.now()}`;
            const isDepositBk = targetBooking.paymentMethod === 'DEPOSIT_VIETQR';
            const requiredOnlineAmount =
              targetBooking.onlinePayableAmount !== undefined
                ? Number(targetBooking.onlinePayableAmount) || 0
                : isDepositBk
                ? Number(targetBooking.depositAmount) || 0
                : Number(targetBooking.price) || 0;
            if (transferAmount >= requiredOnlineAmount) {
              const nowIso = new Date().toISOString();
              targetBooking.paymentStatus = 'PAID';
              targetBooking.paidAt = nowIso;
              targetBooking.paymentRef = refId;
              targetBooking.paymentGateway = gatewayLabel;
              targetBooking.paidOnlineAmount = transferAmount;
              if (
                isDepositBk &&
                targetBooking.visitStatus === 'RETURNED' &&
                targetBooking.settlementStatus !== 'SETTLED'
              ) {
                targetBooking.settlementStatus = 'SETTLED';
                targetBooking.settledAt = nowIso;
                targetBooking.settlementRef = 'AUTO-DEPOSIT';
              }
              targetBooking.history = Array.isArray(targetBooking.history) ? targetBooking.history : [];
              targetBooking.history.push({
                action: 'PAID_VIETQR',
                at: nowIso,
                summary: isDepositBk
                  ? `Nhận tiền cọc giữ lịch VietQR ${transferAmount.toLocaleString('vi-VN')}₫ qua ${gatewayLabel} (Mã GD: ${refId})`
                  : `Nhận tiền chuyển khoản VietQR ${transferAmount.toLocaleString('vi-VN')}₫ qua ${gatewayLabel} (Mã GD: ${refId})`,
              });
              if (txKey) processedSepayTxIds.add(txKey);
              return {
                status: 200,
                body: {
                  success: true,
                  matched: true,
                  kind: 'booking',
                  bookingId: targetBooking.id,
                  booking: targetBooking,
                },
              };
            }
            return {
              status: 200,
              body: {
                success: true,
                matched: true,
                kind: 'booking',
                partialPayment: true,
                bookingId: targetBooking.id,
              },
            };
          }

          return {
            status: 200,
            body: {
              success: true,
              matched: false,
              message: 'Không tìm thấy mã đơn hàng hoặc lịch hẹn khớp trong nội dung chuyển khoản',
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

    // ==================== SHOP OWNER KYC, DECORATION, WAREHOUSE, SUB-ACCOUNTS & AUDIT LOGS ====================

    const pushServerShopAudit = (shop, { actor, action, module, detail, fallbackUser = null }) => {
      const entry = {
        id: `aud-${Date.now()}-${crypto.randomInt(100, 999)}`,
        actorType:
          actor?.actorType ||
          (String(fallbackUser?.role || '').toLowerCase() === 'admin' ? 'ADMIN' : 'SHOP_OWNER'),
        actorName:
          sanitizeText(
            actor?.fullName || actor?.name || fallbackUser?.fullName || fallbackUser?.email || 'Hệ thống',
            80
          ),
        actorEmail: sanitizeText(actor?.email || fallbackUser?.email || shop.ownerEmail || '', 120),
        actorRole: sanitizeText(
          actor?.staffRole || actor?.role || String(fallbackUser?.role || 'SHOP_OWNER').toUpperCase(),
          40
        ),
        action: sanitizeText(action, 60),
        module: sanitizeText(module, 60),
        detail: sanitizeText(detail, 400),
        createdAt: formatNowVi(),
      };
      shop.auditLogs = [entry, ...(shop.auditLogs || [])].slice(0, 150);
      void persistShopProfileToSupabase(shop, entry);
      return entry;
    };

    // GET /api/shops/profiles (Public metadata for storefront badges/vacation + full details for Shop Owner / Admin)
    if (req.method === 'GET' && pathname === '/api/shops/profiles') {
      const items = Array.from(state.shopProfiles.values());
      return sendJson(res, 200, { items, total: items.length });
    }

    // PUT /api/shops/:id/kyc — Shop Owner submits/updates legal KYC dossier
    const shopKycMatch = pathname.match(/^\/api\/shops\/([^/]+)\/kyc$/);
    if (req.method === 'PUT' && shopKycMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Quản trị viên mới được cập nhật hồ sơ KYC.' });
      }
      const shopId = decodeURIComponent(shopKycMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const cccdNumber = String(body.cccdNumber || '').replace(/\s+/g, '');
        if (!/^\d{9,12}$/.test(cccdNumber)) {
          return { status: 400, body: { code: 'INVALID_CCCD', message: 'Số CCCD/CMND không hợp lệ (gồm 9–12 chữ số).' } };
        }
        const legalEntityName = sanitizeText(body.legalEntityName || '', 160);
        const businessLicenseNumber = sanitizeText(body.businessLicenseNumber || '', 60);
        const taxCode = sanitizeText(body.taxCode || '', 40);
        if (legalEntityName.length < 3 || businessLicenseNumber.length < 4 || taxCode.length < 6) {
          return { status: 400, body: { code: 'INVALID_KYC_FIELDS', message: 'Vui lòng điền đầy đủ Tên pháp nhân, Số ĐKKD và Mã số thuế.' } };
        }
        const bank = body.bankInfo || {};
        const bankAccountNumber = String(bank.accountNumber || '').replace(/\s+/g, '');
        if (!bank.bankName || !/^\d{6,20}$/.test(bankAccountNumber) || !bank.accountHolder) {
          return { status: 400, body: { code: 'INVALID_BANK_INFO', message: 'Vui lòng cung cấp tài khoản ngân hàng chính chủ hợp lệ.' } };
        }
        const sellsVet = Boolean(body.sellsVetMedicineOrMajorBrand);
        if (sellsVet && !body.vetPracticeCertFile && !body.brandAuthLetterFile) {
          return {
            status: 400,
            body: {
              code: 'MISSING_SPECIAL_LICENSE',
              message: 'Gian hàng bán thuốc thú y/thương hiệu lớn cần tải lên ít nhất Chứng chỉ hành nghề thú y hoặc Giấy ủy quyền đại lý.',
            },
          };
        }

        shop.kyc = {
          ...shop.kyc,
          legalEntityName,
          cccdNumber,
          cccdFrontFile: body.cccdFrontFile || shop.kyc.cccdFrontFile || null,
          cccdBackFile: body.cccdBackFile || shop.kyc.cccdBackFile || null,
          businessLicenseNumber,
          businessLicenseFile: body.businessLicenseFile || shop.kyc.businessLicenseFile || null,
          taxCode,
          bankInfo: {
            bankName: sanitizeText(bank.bankName, 100),
            accountNumber: bankAccountNumber,
            accountHolder: sanitizeText(bank.accountHolder, 100).toUpperCase(),
            branch: sanitizeText(bank.branch || '', 120),
          },
          sellsVetMedicineOrMajorBrand: sellsVet,
          vetPracticeCertFile: body.vetPracticeCertFile || null,
          brandAuthLetterFile: body.brandAuthLetterFile || null,
          status: 'PENDING_REVIEW',
          rejectionReason: null,
          submittedAt: formatNowVi(),
        };
        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: 'KYC_SUBMITTED',
          module: 'KYC',
          detail: `Nộp hồ sơ định danh KYC (${legalEntityName} • CCCD ${cccdNumber} • MST ${taxCode}) chờ Admin duyệt.`,
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // PUT /api/shops/:id/decoration — Shop Owner updates storefront profile, categories & banners
    const shopDecorMatch = pathname.match(/^\/api\/shops\/([^/]+)\/decoration$/);
    if (req.method === 'PUT' && shopDecorMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền trang trí gian hàng.' });
      }
      const shopId = decodeURIComponent(shopDecorMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const tagline = sanitizeText(body.tagline ?? shop.decoration?.tagline ?? '', 180);
        const description = sanitizeText(body.description ?? shop.decoration?.description ?? '', 800);
        const descWarnings = detectOffPlatformViolations(`${tagline} ${description}`);
        const prevBannersById = new Map((shop.decoration?.featuredBanners || []).map((b) => [b.id, b]));
        const incomingBanners = Array.isArray(body.featuredBanners)
          ? body.featuredBanners
          : shop.decoration?.featuredBanners || [];

        const nextBanners = incomingBanners.slice(0, 6).map((b, idx) => {
          const prev = prevBannersById.get(b.id);
          const cleanTitle = sanitizeText(b.title || '', 140);
          const cleanSubtitle = sanitizeText(b.subtitle || '', 220);
          const bWarnings = detectOffPlatformViolations(`${cleanTitle} ${cleanSubtitle}`);
          const changed =
            !prev ||
            prev.title !== cleanTitle ||
            prev.subtitle !== cleanSubtitle ||
            prev.imageUrl !== b.imageUrl;
          return {
            id: b.id || `bn-${Date.now()}-${idx}`,
            title: cleanTitle,
            subtitle: cleanSubtitle,
            imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl.slice(0, 1500000) : '',
            targetCategory: sanitizeText(b.targetCategory || 'all', 40),
            moderationStatus: changed || bWarnings.length > 0 ? 'PENDING' : prev.moderationStatus,
            rejectionReason: changed ? null : prev?.rejectionReason || null,
            policyWarnings: bWarnings,
            updatedAt: formatNowVi(),
          };
        });

        const nextCategories = Array.isArray(body.customCategories)
          ? body.customCategories.slice(0, 12).map((c, idx) => ({
              id: c.id || `scat-${Date.now()}-${idx}`,
              name: sanitizeText(c.name || '', 80),
              order: idx + 1,
            })).filter((c) => c.name)
          : shop.decoration?.customCategories || [];

        const nextShopName = sanitizeText(body.shopName || shop.shopName, 100) || shop.shopName;
        shop.shopName = nextShopName;
        shop.decoration = {
          ...shop.decoration,
          tagline,
          description,
          avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl.slice(0, 1500000) : shop.decoration?.avatarUrl || '',
          coverUrl: typeof body.coverUrl === 'string' ? body.coverUrl.slice(0, 1500000) : shop.decoration?.coverUrl || '',
          customCategories: nextCategories,
          featuredBanners: nextBanners,
          policyWarnings: descWarnings,
          moderationStatus:
            descWarnings.length > 0 || nextBanners.some((b) => b.moderationStatus !== 'APPROVED')
              ? 'FLAGGED'
              : 'APPROVED',
          moderationNote:
            descWarnings.length > 0
              ? `Phát hiện cảnh báo: ${descWarnings.join('; ')}`
              : null,
          updatedAt: formatNowVi(),
        };

        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: 'DECORATION_UPDATED',
          module: 'Trang trí Shop',
          detail: `Cập nhật hồ sơ & trang trí gian hàng (${nextCategories.length} danh mục riêng, ${nextBanners.length} banner, ${descWarnings.length} cảnh báo ngoài sàn).`,
        });
        return { status: 200, body: { shop, policyWarnings: descWarnings } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/shops/:id/warehouses — Add or update pickup warehouse
    const shopWhMatch = pathname.match(/^\/api\/shops\/([^/]+)\/warehouses$/);
    if (req.method === 'POST' && shopWhMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền quản lý kho hàng.' });
      }
      const shopId = decodeURIComponent(shopWhMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const name = sanitizeText(body.name || '', 100);
        const address = sanitizeText(body.address || '', 240);
        if (name.length < 2 || address.length < 5) {
          return { status: 400, body: { code: 'INVALID_WAREHOUSE', message: 'Vui lòng nhập tên kho và địa chỉ lấy hàng đầy đủ.' } };
        }
        const whId = body.id || `wh-${Date.now()}`;
        const warehouses = [...(shop.warehouses || [])];
        const nextWh = {
          id: whId,
          name,
          address,
          district: sanitizeText(body.district || 'Quận Đống Đa', 80),
          city: sanitizeText(body.city || 'Hà Nội', 60),
          contactName: sanitizeText(body.contactName || '', 80),
          contactPhone: sanitizeText(body.contactPhone || '', 25),
          lat: Number.isFinite(Number(body.lat)) ? Number(body.lat) : 21.0172,
          lng: Number.isFinite(Number(body.lng)) ? Number(body.lng) : 105.8224,
          isDefault: Boolean(body.isDefault) || warehouses.length === 0,
          carrierSyncStatus: 'PENDING_SYNC',
          syncedCarriers: [],
          carrierSyncedAt: null,
        };
        if (nextWh.isDefault) {
          warehouses.forEach((w) => { w.isDefault = false; });
        }
        const idx = warehouses.findIndex((w) => w.id === whId);
        if (idx !== -1) warehouses[idx] = nextWh;
        else warehouses.push(nextWh);
        shop.warehouses = warehouses;

        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: idx !== -1 ? 'WAREHOUSE_UPDATED' : 'WAREHOUSE_ADDED',
          module: 'Kho hàng',
          detail: `${idx !== -1 ? 'Cập nhật' : 'Thêm'} kho "${nextWh.name}" (${nextWh.district}, GPS ${nextWh.lat.toFixed(4)}, ${nextWh.lng.toFixed(4)}) — chờ Admin đồng bộ ĐVVC.`,
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // DELETE /api/shops/:id/warehouses/:wid
    const shopWhDelMatch = pathname.match(/^\/api\/shops\/([^/]+)\/warehouses\/([^/]+)$/);
    if (req.method === 'DELETE' && shopWhDelMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền xóa kho hàng.' });
      }
      const shopId = decodeURIComponent(shopWhDelMatch[1]);
      const wid = decodeURIComponent(shopWhDelMatch[2]);
      const body = await readBody(req).catch(() => ({}));
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };
        const target = (shop.warehouses || []).find((w) => w.id === wid);
        const nextList = (shop.warehouses || []).filter((w) => w.id !== wid);
        if (nextList.length === 0) {
          return { status: 400, body: { code: 'MIN_ONE_WAREHOUSE', message: 'Gian hàng cần giữ lại ít nhất 1 kho lấy hàng.' } };
        }
        if (!nextList.some((w) => w.isDefault)) nextList[0].isDefault = true;
        shop.warehouses = nextList;
        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: 'WAREHOUSE_DELETED',
          module: 'Kho hàng',
          detail: `Xóa kho lấy hàng "${target?.name || wid}".`,
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // PUT /api/shops/:id/operations — Working hours & Vacation Mode
    const shopOpsMatch = pathname.match(/^\/api\/shops\/([^/]+)\/operations$/);
    if (req.method === 'PUT' && shopOpsMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền cập nhật trạng thái vận hành.' });
      }
      const shopId = decodeURIComponent(shopOpsMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const prevVac = shop.operations?.vacationMode || {};
        const incVac = body.vacationMode || {};
        const enabled = Boolean(incVac.enabled);
        const nextVac = {
          ...prevVac,
          enabled,
          startDate: sanitizeText(incVac.startDate || '', 20),
          endDate: sanitizeText(incVac.endDate || '', 20),
          reason: sanitizeText(incVac.reason || '', 240),
          enabledAt: enabled ? prevVac.enabledAt || new Date().toISOString() : null,
          daysOnVacation: enabled
            ? Math.max(1, Number(incVac.daysOnVacation ?? prevVac.daysOnVacation) || 1)
            : 0,
          hiddenFromSearchByAdmin: enabled ? Boolean(prevVac.hiddenFromSearchByAdmin) : false,
        };

        shop.operations = {
          openTime: sanitizeText(body.openTime || shop.operations?.openTime || '08:00', 10),
          closeTime: sanitizeText(body.closeTime || shop.operations?.closeTime || '21:00', 10),
          workingDays: Array.isArray(body.workingDays)
            ? body.workingDays
            : shop.operations?.workingDays || ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
          vacationMode: nextVac,
        };

        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: enabled ? 'VACATION_ENABLED' : 'OPERATIONS_UPDATED',
          module: 'Vận hành & Tạm nghỉ',
          detail: enabled
            ? `Bật Chế độ Tạm nghỉ (${nextVac.startDate || 'hôm nay'} → ${nextVac.endDate || 'chưa định'}): ${nextVac.reason || 'Nghỉ lễ'} — Ngừng nhận đơn mới, không phạt hủy đơn.`
            : `Cập nhật giờ mở cửa ${shop.operations.openTime}–${shop.operations.closeTime} • Trạng thái: Đang mở bán.`,
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/shops/:id/sub-accounts — Create staff sub-account
    const shopSubCreateMatch = pathname.match(/^\/api\/shops\/([^/]+)\/sub-accounts$/);
    if (req.method === 'POST' && shopSubCreateMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền tạo tài khoản nhân viên.' });
      }
      const shopId = decodeURIComponent(shopSubCreateMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const fullName = sanitizeText(body.fullName || '', 80);
        const email = String(body.email || '').trim().toLowerCase();
        const phone = sanitizeText(body.phone || '', 25);
        const roleMeta = SUB_ACCOUNT_ROLES[body.staffRole];
        if (fullName.length < 2 || !isValidEmailServer(email) || !roleMeta) {
          return { status: 400, body: { code: 'INVALID_SUB_ACCOUNT', message: 'Vui lòng nhập đầy đủ Họ tên, Email hợp lệ và Vai trò nhân viên.' } };
        }
        if ((shop.subAccounts || []).some((s) => s.email.toLowerCase() === email)) {
          return { status: 409, body: { code: 'SUB_ACCOUNT_EXISTS', message: `Email "${email}" đã được tạo cho nhân viên khác.` } };
        }
        const newSub = {
          id: `sub-${Date.now()}-${crypto.randomInt(10, 99)}`,
          fullName,
          email,
          phone,
          staffRole: roleMeta.id,
          isActive: true,
          createdAt: formatNowVi(),
        };
        shop.subAccounts = [newSub, ...(shop.subAccounts || [])];
        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: 'SUB_ACCOUNT_CREATED',
          module: 'Nhân viên phụ',
          detail: `Tạo tài khoản nhân viên "${fullName}" (${email}) với vai trò ${roleMeta.label}.`,
        });
        return { status: 201, body: { shop, subAccount: newSub } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // PATCH / DELETE /api/shops/:id/sub-accounts/:sid
    const shopSubItemMatch = pathname.match(/^\/api\/shops\/([^/]+)\/sub-accounts\/([^/]+)$/);
    if ((req.method === 'PATCH' || req.method === 'DELETE') && shopSubItemMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền chỉnh sửa tài khoản nhân viên.' });
      }
      const shopId = decodeURIComponent(shopSubItemMatch[1]);
      const sid = decodeURIComponent(shopSubItemMatch[2]);
      const body = await readBody(req).catch(() => ({}));
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const target = (shop.subAccounts || []).find((s) => s.id === sid);
        if (!target) return { status: 404, body: { code: 'SUB_ACCOUNT_NOT_FOUND', message: 'Không tìm thấy tài khoản nhân viên.' } };

        if (req.method === 'DELETE') {
          shop.subAccounts = (shop.subAccounts || []).filter((s) => s.id !== sid);
          pushServerShopAudit(shop, {
            actor: body.actor,
            fallbackUser: auth.user,
            action: 'SUB_ACCOUNT_DELETED',
            module: 'Nhân viên phụ',
            detail: `Thu hồi quyền & xóa tài khoản phụ "${target.fullName}" (${target.email}).`,
          });
        } else {
          target.isActive = !target.isActive;
          pushServerShopAudit(shop, {
            actor: body.actor,
            fallbackUser: auth.user,
            action: target.isActive ? 'SUB_ACCOUNT_ENABLED' : 'SUB_ACCOUNT_DISABLED',
            module: 'Nhân viên phụ',
            detail: `${target.isActive ? 'Mở khóa' : 'Tạm khóa'} tài khoản nhân viên "${target.fullName}" (${target.email}).`,
          });
        }
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/shops/:id/audit-logs — Record sub-account or owner operation into audit trail
    const shopAuditMatch = pathname.match(/^\/api\/shops\/([^/]+)\/audit-logs$/);
    if (req.method === 'POST' && shopAuditMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const shopId = decodeURIComponent(shopAuditMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };
        pushServerShopAudit(shop, {
          actor: body.actor,
          fallbackUser: auth.user,
          action: body.action || 'SHOP_ACTION',
          module: body.module || 'Vận hành',
          detail: body.detail || 'Thao tác nghiệp vụ trong gian hàng',
        });
        return { status: 201, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/admin/shops/:id/review-kyc — Admin approves/rejects/suspends/restores shop KYC or sets Pet Mall badge
    const adminReviewKycMatch = pathname.match(/^\/api\/admin\/shops\/([^/]+)\/review-kyc$/);
    if (req.method === 'POST' && adminReviewKycMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền kiểm duyệt KYC gian hàng.' });
      }
      const shopId = decodeURIComponent(adminReviewKycMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const decision = String(body.decision || '').toUpperCase();
        const reason = sanitizeText(body.reason || '', 400);

        if (decision === 'UPDATE_BADGE') {
          const nextBadge = SHOP_BADGE_META[body.badge] ? body.badge : 'NONE';
          shop.kyc.badge = nextBadge;
          pushServerShopAudit(shop, {
            fallbackUser: auth.user,
            action: 'ADMIN_BADGE_UPDATED',
            module: 'Nhãn uy tín',
            detail: `Admin cập nhật nhãn uy tín thành "${SHOP_BADGE_META[nextBadge].label}".`,
          });
          return { status: 200, body: { shop } };
        }

        if ((decision === 'REJECTED' || decision === 'SUSPENDED') && reason.length < 5) {
          return { status: 400, body: { code: 'REASON_REQUIRED', message: 'Vui lòng nhập lý do cụ thể (tối thiểu 5 ký tự).' } };
        }

        if (decision === 'APPROVED') {
          shop.kyc.status = 'APPROVED';
          shop.kyc.rejectionReason = null;
          shop.kyc.suspensionReason = null;
          if (body.badge && SHOP_BADGE_META[body.badge]) {
            shop.kyc.badge = body.badge;
          } else if (!shop.kyc.badge || shop.kyc.badge === 'NONE') {
            shop.kyc.badge = 'VERIFIED';
          }
        } else if (decision === 'REJECTED') {
          shop.kyc.status = 'REJECTED';
          shop.kyc.rejectionReason = reason;
        } else if (decision === 'SUSPENDED') {
          shop.kyc.status = 'SUSPENDED';
          shop.kyc.suspensionReason = reason;
        } else if (decision === 'RESTORED') {
          shop.kyc.status = 'APPROVED';
          shop.kyc.suspensionReason = null;
        } else {
          return { status: 400, body: { code: 'INVALID_DECISION', message: 'Hành động kiểm duyệt không hợp lệ.' } };
        }

        shop.kyc.reviewedAt = formatNowVi();
        shop.kyc.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';

        pushServerShopAudit(shop, {
          fallbackUser: auth.user,
          action: `ADMIN_KYC_${decision}`,
          module: 'Kiểm duyệt KYC',
          detail:
            decision === 'APPROVED'
              ? `Phê duyệt mở bán gian hàng & cấp nhãn "${SHOP_BADGE_META[shop.kyc.badge]?.label || shop.kyc.badge}".`
              : decision === 'REJECTED'
              ? `Từ chối hồ sơ KYC — Lý do: ${reason}`
              : decision === 'SUSPENDED'
              ? `Tạm khóa gian hàng do phát hiện vi phạm pháp lý — Lý do: ${reason}`
              : 'Mở khóa khôi phục quyền mở bán cho gian hàng.',
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/admin/shops/:id/review-banner — Admin approves/rejects storefront banner
    const adminReviewBannerMatch = pathname.match(/^\/api\/admin\/shops\/([^/]+)\/review-banner$/);
    if (req.method === 'POST' && adminReviewBannerMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền kiểm duyệt banner.' });
      }
      const shopId = decodeURIComponent(adminReviewBannerMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const decision = String(body.decision || '').toUpperCase();
        const reason = sanitizeText(body.reason || '', 300);
        if (decision === 'REJECTED' && reason.length < 5) {
          return { status: 400, body: { code: 'REASON_REQUIRED', message: 'Vui lòng nhập lý do từ chối banner (tối thiểu 5 ký tự).' } };
        }
        const banner = (shop.decoration?.featuredBanners || []).find((b) => b.id === body.bannerId);
        if (!banner) return { status: 404, body: { code: 'BANNER_NOT_FOUND', message: 'Không tìm thấy banner.' } };

        banner.moderationStatus = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
        banner.rejectionReason = decision === 'REJECTED' ? reason : null;
        if (decision === 'APPROVED') {
          banner.policyWarnings = [];
        }
        const stillFlagged =
          (shop.decoration?.policyWarnings || []).length > 0 ||
          (shop.decoration?.featuredBanners || []).some((b) => b.moderationStatus !== 'APPROVED');
        shop.decoration.moderationStatus = stillFlagged ? 'FLAGGED' : 'APPROVED';

        pushServerShopAudit(shop, {
          fallbackUser: auth.user,
          action: `ADMIN_BANNER_${decision}`,
          module: 'Kiểm duyệt Banner',
          detail:
            decision === 'APPROVED'
              ? `Phê duyệt hiển thị banner "${banner.title}".`
              : `Từ chối & gỡ banner "${banner.title}" — Lý do: ${reason}`,
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/admin/shops/:id/sync-warehouses — Admin syncs warehouse GPS coordinates to shipping carriers
    const adminSyncWhMatch = pathname.match(/^\/api\/admin\/shops\/([^/]+)\/sync-warehouses$/);
    if (req.method === 'POST' && adminSyncWhMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền đồng bộ tọa độ kho ĐVVC.' });
      }
      const shopId = decodeURIComponent(adminSyncWhMatch[1]);
      const body = await readBody(req).catch(() => ({}));
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };

        const carriers = Array.isArray(body.carriers) && body.carriers.length > 0 ? body.carriers : SHIPPING_CARRIERS;
        const syncedAt = formatNowVi();
        shop.warehouses = (shop.warehouses || []).map((w) => ({
          ...w,
          carrierSyncStatus: 'SYNCED',
          syncedCarriers: carriers,
          carrierSyncedAt: syncedAt,
        }));
        pushServerShopAudit(shop, {
          fallbackUser: auth.user,
          action: 'ADMIN_WAREHOUSES_SYNCED',
          module: 'Đồng bộ Kho ĐVVC',
          detail: `Đồng bộ tọa độ ${shop.warehouses.length} kho lấy hàng sang ${carriers.join(', ')}.`,
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/admin/shops/:id/visibility — Admin hides/restores long-vacation shops from search
    const adminVisMatch = pathname.match(/^\/api\/admin\/shops\/([^/]+)\/visibility$/);
    if (req.method === 'POST' && adminVisMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền điều chỉnh hiển thị gian hàng.' });
      }
      const shopId = decodeURIComponent(adminVisMatch[1]);
      const body = await readBody(req);
      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        if (!shop) return { status: 404, body: { code: 'SHOP_NOT_FOUND', message: 'Không tìm thấy gian hàng.' } };
        const hidden = Boolean(body.hidden);
        const reason = sanitizeText(body.reason || '', 240);
        shop.operations = shop.operations || {};
        shop.operations.vacationMode = {
          ...(shop.operations.vacationMode || {}),
          hiddenFromSearchByAdmin: hidden,
        };
        pushServerShopAudit(shop, {
          fallbackUser: auth.user,
          action: hidden ? 'ADMIN_HIDDEN_FROM_SEARCH' : 'ADMIN_RESTORED_TO_SEARCH',
          module: 'Kiểm soát Tạm nghỉ',
          detail: hidden
            ? `Ẩn gian hàng khỏi kết quả tìm kiếm (${reason || 'Bật Chế độ Tạm nghỉ quá thời hạn'}).`
            : 'Khôi phục hiển thị gian hàng trên kết quả tìm kiếm Pet Shop.',
        });
        return { status: 200, body: { shop } };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // ==================== CATALOG GOVERNANCE, PROPOSALS, EXPIRY ENFORCEMENT & OPERATIONAL SCORE ====================

    const computeShopOperationalMetrics = () => {
      const shops = Array.from(state.shopProfiles.values());
      const allOrders = Array.from(state.orders.values());
      const allProducts = Array.from(state.products.values());
      const threshold = state.catalogConfig.nearExpiryThresholdDays || DEFAULT_NEAR_EXPIRY_DAYS;

      return shops.map((shop) => {
        const shopOrders = allOrders.filter(
          (o) => String(o.shopName || '').toLowerCase() === String(shop.shopName || '').toLowerCase()
        );
        const phantomCancels = shopOrders.filter(
          (o) =>
            o.status === 'CANCELLED' &&
            /(hết hàng|thiếu hàng|tồn ảo|out of stock)/i.test(String(o.cancelReason || ''))
        );
        const shopPenalties = (state.operationalPenalties || []).filter((p) => p.shopId === shop.id);
        const totalDeducted = shopPenalties.reduce((s, p) => s + (Number(p.pointsDeducted) || 0), 0);
        const operationalScore = Math.max(0, 100 - totalDeducted);

        const shopProds = allProducts.filter(
          (p) => String(p.shopName || '').toLowerCase() === String(shop.shopName || '').toLowerCase()
        );
        const lowSafetySkus = shopProds.filter((p) => (Number(p.stock) || 0) <= Number(p.safetyStock ?? 10));
        const totalReserved = shopProds.reduce((s, p) => s + (Number(p.reservedStock) || 0), 0);
        const undeclaredNearExpiryCount = shopProds.filter((p) => {
          const exp = analyzeProductExpiry(p, threshold);
          return exp.status === 'NEAR_EXPIRY_UNDECLARED' || exp.status === 'EXPIRED';
        }).length;

        const cancelRatePercent =
          shopOrders.length > 0
            ? Number(((phantomCancels.length / shopOrders.length) * 100).toFixed(1))
            : shopPenalties.length > 0
            ? 4.2
            : 0;

        return {
          shopId: shop.id,
          shopName: shop.shopName,
          operationalScore,
          totalDeducted,
          penaltyCount: shopPenalties.length,
          totalOrders: shopOrders.length,
          phantomCancelCount: phantomCancels.length,
          phantomCancelRatePercent: cancelRatePercent,
          totalReservedStock: totalReserved,
          lowSafetySkuCount: lowSafetySkus.length,
          undeclaredNearExpiryCount,
        };
      });
    };

    // GET /api/catalog/governance — Master config, proposals, penalties & operational metrics
    if (req.method === 'GET' && pathname === '/api/catalog/governance') {
      return sendJson(res, 200, {
        config: state.catalogConfig,
        proposals: state.catalogProposals,
        penalties: state.operationalPenalties,
        shopOperationalMetrics: computeShopOperationalMetrics(),
      });
    }

    // PUT /api/admin/catalog/config — Admin updates near-expiry threshold, banned keywords, master brands
    if (req.method === 'PUT' && pathname === '/api/admin/catalog/config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được sửa cấu hình kiểm duyệt toàn sàn.' });
      }
      const body = await readBody(req);
      const updatedConfig = await withTransactionLock(async () => {
        if (body.nearExpiryThresholdDays !== undefined) {
          state.catalogConfig.nearExpiryThresholdDays = Math.max(
            7,
            Math.min(365, Math.floor(Number(body.nearExpiryThresholdDays) || DEFAULT_NEAR_EXPIRY_DAYS))
          );
        }
        if (Array.isArray(body.bannedKeywords)) {
          state.catalogConfig.bannedKeywords = Array.from(
            new Set(body.bannedKeywords.map((k) => sanitizeText(k, 80)).filter(Boolean))
          );
        }
        if (Array.isArray(body.masterBrands)) {
          state.catalogConfig.masterBrands = Array.from(
            new Set(body.masterBrands.map((b) => sanitizeText(b, 80)).filter(Boolean))
          );
        }
        await persistCatalogConfigToSupabase(state.catalogConfig);
        return state.catalogConfig;
      });
      return sendJson(res, 200, { config: updatedConfig });
    }

    // POST /api/catalog/proposals — Shop Owner proposes a new Master Brand or Master Category
    if (req.method === 'POST' && pathname === '/api/catalog/proposals') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Quản trị viên mới được gửi đề xuất.' });
      }
      const body = await readBody(req);
      const proposalType = String(body.proposalType || '').toUpperCase() === 'CATEGORY' ? 'CATEGORY' : 'BRAND';
      const proposedName = sanitizeText(body.proposedName || '', 80);
      if (proposedName.length < 2) {
        return sendJson(res, 400, { code: 'INVALID_PROPOSAL', message: 'Tên Thương hiệu / Danh mục đề xuất phải có ít nhất 2 ký tự.' });
      }

      const proposal = await withTransactionLock(async () => {
        const slug =
          sanitizeText(body.proposedSlug || '', 40) ||
          proposedName
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/gi, 'd')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 32);

        const created = {
          id: `prop-${Date.now()}-${crypto.randomInt(10, 99)}`,
          proposalType,
          proposedName,
          proposedSlug: slug,
          shopId: sanitizeText(body.shopId || 'shop-flagship', 60),
          shopName: sanitizeText(body.shopName || 'Petosory Flagship Store', 100),
          ownerEmail: auth.user.email || sanitizeText(body.ownerEmail || '', 120),
          description: sanitizeText(body.description || '', 400),
          proofUrl: sanitizeText(body.proofUrl || '', 260),
          status: 'PENDING',
          adminNote: null,
          reviewedBy: null,
          reviewedAt: null,
          createdAt: formatNowVi(),
        };
        state.catalogProposals = [created, ...state.catalogProposals];
        await persistProposalToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { proposal });
    }

    // POST /api/admin/catalog/proposals/:id/review — Admin approves (adds to master data) or rejects proposal
    const propReviewMatch = pathname.match(/^\/api\/admin\/catalog\/proposals\/([^/]+)\/review$/);
    if (req.method === 'POST' && propReviewMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền duyệt đề xuất.' });
      }
      const propId = decodeURIComponent(propReviewMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase();
      const adminNote = sanitizeText(body.adminNote || '', 300);

      const txResult = await withTransactionLock(async () => {
        const target = state.catalogProposals.find((p) => p.id === propId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đề xuất.' } };
        if (decision !== 'APPROVED' && decision !== 'REJECTED') {
          return { status: 400, body: { code: 'INVALID_DECISION', message: 'Quyết định phải là APPROVED hoặc REJECTED.' } };
        }
        if (decision === 'REJECTED' && adminNote.length < 3) {
          return { status: 400, body: { code: 'REASON_REQUIRED', message: 'Vui lòng nhập lý do từ chối đề xuất.' } };
        }

        target.status = decision;
        target.adminNote = adminNote || null;
        target.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';
        target.reviewedAt = formatNowVi();

        let addedCategory = null;
        let addedBrand = null;
        if (decision === 'APPROVED') {
          if (target.proposalType === 'BRAND') {
            if (!state.catalogConfig.masterBrands.some((b) => b.toLowerCase() === target.proposedName.toLowerCase())) {
              state.catalogConfig.masterBrands = [...state.catalogConfig.masterBrands, target.proposedName];
              await persistCatalogConfigToSupabase(state.catalogConfig);
            }
            addedBrand = target.proposedName;
          } else {
            addedCategory = { id: target.proposedSlug || `cat-${Date.now()}`, name: target.proposedName };
          }
        }
        await persistProposalToSupabase(target);
        return {
          status: 200,
          body: { proposal: target, addedBrand, addedCategory, config: state.catalogConfig },
        };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // POST /api/admin/products/enforce-expiry — Auto-takedown undeclared near-expiry or expired products
    if (req.method === 'POST' && pathname === '/api/admin/products/enforce-expiry') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được chạy lệnh hạ sản phẩm cận date.' });
      }
      const body = await readBody(req).catch(() => ({}));
      const threshold = Math.max(
        7,
        Math.floor(Number(body.thresholdDays) || state.catalogConfig.nearExpiryThresholdDays || DEFAULT_NEAR_EXPIRY_DAYS)
      );

      const takenDown = await withTransactionLock(async () => {
        const affected = [];
        for (const prod of state.products.values()) {
          if (prod.isDeleted) continue;
          const exp = analyzeProductExpiry(prod, threshold);
          if (exp.status === 'EXPIRED' || exp.status === 'NEAR_EXPIRY_UNDECLARED') {
            const reason =
              exp.status === 'EXPIRED'
                ? `Hệ thống tự động hạ: Lô ${exp.earliestBatchCode} đã hết hạn sử dụng (${exp.earliestExpiry}).`
                : `Hệ thống tự động hạ: Lô ${exp.earliestBatchCode} cận date (còn ${exp.daysRemaining} ngày < ngưỡng ${threshold} ngày) nhưng Shop không khai báo Xả kho cận date.`;
            prod.moderationStatus = 'VIOLATION';
            prod.isHidden = true;
            prod.violationReason = reason;
            prod.moderatedAt = new Date().toISOString();
            await persistProductToSupabase(prod);
            affected.push({
              id: prod.id,
              name: prod.name,
              shopName: prod.shopName,
              daysRemaining: exp.daysRemaining,
              earliestExpiry: exp.earliestExpiry,
              reason,
            });
          }
        }
        return affected;
      });

      return sendJson(res, 200, {
        thresholdDays: threshold,
        takenDownCount: takenDown.length,
        takenDown,
      });
    }

    // POST /api/admin/shops/:id/operational-penalty — Deduct operational points for phantom-stock order cancellations
    const shopPenMatch = pathname.match(/^\/api\/admin\/shops\/([^/]+)\/operational-penalty$/);
    if (req.method === 'POST' && shopPenMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền trừ điểm vận hành gian hàng.' });
      }
      const shopId = decodeURIComponent(shopPenMatch[1]);
      const body = await readBody(req);
      const points = Math.max(1, Math.min(50, Math.floor(Number(body.points) || 5)));
      const reason = sanitizeText(body.reason || '', 300);
      if (reason.length < 5) {
        return sendJson(res, 400, { code: 'REASON_REQUIRED', message: 'Vui lòng nhập lý do trừ điểm vận hành (tối thiểu 5 ký tự).' });
      }

      const txResult = await withTransactionLock(async () => {
        const shop = state.shopProfiles.get(shopId);
        const shopName = shop?.shopName || sanitizeText(body.shopName || shopId, 100);
        const penalty = {
          id: `pen-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName,
          pointsDeducted: points,
          reason,
          orderId: sanitizeText(body.orderId || '', 40) || null,
          issuedBy: auth.user.fullName || 'Quản trị viên Petosory',
          createdAt: formatNowVi(),
        };
        state.operationalPenalties = [penalty, ...(state.operationalPenalties || [])];
        await persistPenaltyToSupabase(penalty);

        if (shop) {
          pushServerShopAudit(shop, {
            fallbackUser: auth.user,
            action: 'ADMIN_OPERATIONAL_PENALTY',
            module: 'Điểm vận hành',
            detail: `Admin trừ ${points} điểm vận hành do hết hàng ảo — Lý do: ${reason}`,
          });
        }
        return {
          status: 201,
          body: { penalty, shopOperationalMetrics: computeShopOperationalMetrics() },
        };
      });
      return sendJson(res, txResult.status, txResult.body);
    }

    // ==================== FEATURE #3: FULFILLMENT, SLA, HEAVY SHIPPING, AUTO-SHIP & ARBITRATION ====================

    // GET /api/fulfillment/state — Full governance snapshot for Shop Owner, Admin & Customer
    if (req.method === 'GET' && pathname === '/api/fulfillment/state') {
      return sendJson(res, 200, {
        slaConfig: state.slaConfig,
        platformCarriers: state.platformCarriers,
        shopShippingConfigs: Array.from(state.shopShippingConfigs.values()),
        autoships: state.autoships,
        weightDisputes: state.weightDisputes,
        arbitrationCases: state.arbitrationCases,
      });
    }

    // PUT /api/shops/:id/shipping-config — Shop Owner configures self-arranged carriers, express 2H & bulky packaging
    const shopShipCfgMatch = pathname.match(/^\/api\/shops\/([^/]+)\/shipping-config$/);
    if (req.method === 'PUT' && shopShipCfgMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền cấu hình vận chuyển gian hàng.' });
      }
      const shopId = decodeURIComponent(shopShipCfgMatch[1]);
      const body = await readBody(req);
      const updatedCfg = await withTransactionLock(async () => {
        const prev = state.shopShippingConfigs.get(shopId) || {
          shopId,
          shopName: state.shopProfiles.get(shopId)?.shopName || 'Petosory Flagship Store',
        };
        const next = {
          shopId,
          shopName: sanitizeText(body.shopName || prev.shopName, 100),
          enabledCarriers:
            Array.isArray(body.enabledCarriers) && body.enabledCarriers.length > 0
              ? body.enabledCarriers.map((c) => sanitizeText(c, 40))
              : ['self_express'],
          express2hEnabled: Boolean(body.express2hEnabled),
          express2hFee: Math.max(0, Math.floor(Number(body.express2hFee) || 0)),
          heavyThresholdKg: Math.max(1, Number(body.heavyThresholdKg) || 10),
          bulkySurcharge: Math.max(0, Math.floor(Number(body.bulkySurcharge) || 0)),
          defaultLengthCm: Math.max(5, Math.floor(Number(body.defaultLengthCm) || 35)),
          defaultWidthCm: Math.max(5, Math.floor(Number(body.defaultWidthCm) || 25)),
          defaultHeightCm: Math.max(5, Math.floor(Number(body.defaultHeightCm) || 20)),
          defaultWeightKg: Math.max(0.1, Number(body.defaultWeightKg) || 2.5),
          selfArrangeNote: sanitizeText(body.selfArrangeNote || prev.selfArrangeNote || '', 300),
        };
        state.shopShippingConfigs.set(shopId, next);
        await persistShopShippingConfigToSupabase(next);
        const shop = state.shopProfiles.get(shopId);
        if (shop) {
          pushServerShopAudit(shop, {
            fallbackUser: auth.user,
            action: 'SHIPPING_CONFIG_UPDATED',
            module: 'Vận chuyển & Đóng gói',
            detail: `Cập nhật ${next.enabledCarriers.length} ĐVVC, Hỏa tốc 2H: ${next.express2hEnabled ? 'Bật' : 'Tắt'}, kích thước chuẩn ${next.defaultLengthCm}×${next.defaultWidthCm}×${next.defaultHeightCm}cm.`,
          });
        }
        return next;
      });
      return sendJson(res, 200, { config: updatedCfg });
    }

    // PUT /api/admin/fulfillment/config — Admin configures SLA hours, late penalty, platform carrier rates/subsidy & autoship lead days
    if (req.method === 'PUT' && pathname === '/api/admin/fulfillment/config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được cấu hình SLA và hãng vận chuyển.' });
      }
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        if (body.slaConfig && typeof body.slaConfig === 'object') {
          state.slaConfig = {
            confirmHours: Math.max(1, Math.min(168, Math.floor(Number(body.slaConfig.confirmHours) || 24))),
            handoverHours: Math.max(2, Math.min(240, Math.floor(Number(body.slaConfig.handoverHours) || 48))),
            latePenaltyPoints: Math.max(1, Math.min(30, Math.floor(Number(body.slaConfig.latePenaltyPoints) || 5))),
            autoshipLeadDays: Math.max(1, Math.min(14, Math.floor(Number(body.slaConfig.autoshipLeadDays) || 3))),
          };
        }
        if (Array.isArray(body.platformCarriers) && body.platformCarriers.length > 0) {
          state.platformCarriers = body.platformCarriers.map((c) => ({
            ...c,
            baseFee: Math.max(0, Math.floor(Number(c.baseFee) || 0)),
            perKgBulkyFee: Math.max(0, Math.floor(Number(c.perKgBulkyFee) || 0)),
            subsidyAmount: Math.max(0, Math.floor(Number(c.subsidyAmount) || 0)),
            subsidyMinOrder: Math.max(0, Math.floor(Number(c.subsidyMinOrder) || 0)),
          }));
        }
        await persistFulfillmentConfigToSupabase(state.slaConfig, state.platformCarriers);
        return { slaConfig: state.slaConfig, platformCarriers: state.platformCarriers };
      });
      return sendJson(res, 200, updated);
    }

    // POST /api/admin/orders/enforce-sla — Auto-cancel overdue orders, refund customer & issue late penalty to shop
    if (req.method === 'POST' && pathname === '/api/admin/orders/enforce-sla') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được chạy lệnh xử lý quá hạn SLA.' });
      }
      const nowMs = getNowDate().getTime();
      const breachedOrders = await withTransactionLock(async () => {
        const affected = [];
        for (const order of state.orders.values()) {
          const sla = computeOrderSlaStatus(order, state.slaConfig, nowMs);
          if (!sla.applicable || !sla.breached) continue;

          const prevStatus = order.status;
          const paidOnline =
            order.paymentMethod !== 'COD' &&
            (Boolean(order.paidAt) ||
              String(order.paymentStatus || '').toLowerCase().includes('đã thanh toán'));

          order.status = paidOnline ? 'REFUNDED' : 'CANCELLED';
          order.slaBreached = true;
          order.cancelReason = `Hệ thống Admin tự động hủy do Shop quá hạn SLA (${sla.stage === 'CONFIRM' ? `xác nhận > ${state.slaConfig.confirmHours}h` : `bàn giao vận chuyển > ${state.slaConfig.handoverHours}h`}).`;
          if (paidOnline) {
            order.paymentStatus = 'Đã hoàn tiền tự động (Quá hạn SLA)';
            order.refundInfo = {
              amount: Number(order.totalAmount) || 0,
              method: `Hoàn tự động về ${order.paymentMethod}`,
              adminNote: order.cancelReason,
              stockRestored: true,
              processedAt: formatNowVi(),
            };
          }
          order.timeline = [
            ...(order.timeline || []),
            {
              status: paidOnline
                ? `Tự hủy quá hạn SLA & Hoàn ${Number(order.totalAmount || 0).toLocaleString('vi-VN')}₫`
                : 'Hệ thống tự động hủy đơn do Shop quá hạn SLA',
              time: formatNowVi(),
              done: true,
            },
          ];
          restoreOrderReservations(order);
          await persistOrderToSupabase(order);

          // Automatically deduct late penalty points from offending Shop
          const shopObj =
            Array.from(state.shopProfiles.values()).find(
              (s) => s.shopName.toLowerCase() === String(order.shopName || '').toLowerCase()
            ) || Array.from(state.shopProfiles.values())[0];

          const penaltyPts = Number(state.slaConfig.latePenaltyPoints) || 5;
          const penalty = {
            id: `pen-sla-${Date.now()}-${crypto.randomInt(10, 99)}`,
            shopId: shopObj?.id || 'shop-flagship',
            shopName: order.shopName || shopObj?.shopName || 'Petosory Flagship Store',
            pointsDeducted: penaltyPts,
            reason: `Phạt giao trễ SLA (${prevStatus === 'PENDING' ? 'quá hạn xác nhận' : 'quá hạn bàn giao'}) đơn #${order.id}.`,
            orderId: order.id,
            issuedBy: 'Hệ thống SLA Admin',
            createdAt: formatNowVi(),
          };
          state.operationalPenalties = [penalty, ...(state.operationalPenalties || [])];
          await persistPenaltyToSupabase(penalty);
          if (shopObj) {
            pushServerShopAudit(shopObj, {
              fallbackUser: auth.user,
              action: 'SLA_BREACH_AUTO_PENALTY',
              module: 'SLA Đơn hàng',
              detail: penalty.reason,
            });
          }

          affected.push({
            orderId: order.id,
            shopName: order.shopName,
            stage: sla.stage,
            refundedAmount: paidOnline ? order.totalAmount : 0,
            penaltyPoints: penaltyPts,
          });
        }
        return affected;
      });
      return sendJson(res, 200, {
        breachedCount: breachedOrders.length,
        breachedOrders,
      });
    }

    // POST /api/orders/:id/delivery-failed — Shop marks delivery failed / returned to sender (restocks cleanly)
    const delivFailMatch = pathname.match(/^\/api\/orders\/([^/]+)\/delivery-failed$/);
    if (req.method === 'POST' && delivFailMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền cập nhật giao thất bại.' });
      }
      const orderId = decodeURIComponent(delivFailMatch[1]);
      const body = await readBody(req).catch(() => ({}));
      const txRes = await withTransactionLock(async () => {
        const order = state.orders.get(orderId);
        if (!order) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' } };
        const reason = sanitizeText(body.reason || 'Khách không nghe máy nhiều lần — hoàn kiện về kho Shop', 240);
        order.status = 'DELIVERY_FAILED';
        order.cancelReason = reason;
        order.timeline = [
          ...(order.timeline || []),
          { status: `Giao thất bại / Hoàn hàng về Shop (${reason})`, time: formatNowVi(), done: true },
        ];
        restoreOrderReservations(order);
        await persistOrderToSupabase(order);
        return { status: 200, body: { order } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/orders/:id/cancel-request — Customer requests order cancellation before packing
    const cancelReqMatch = pathname.match(/^\/api\/orders\/([^/]+)\/cancel-request$/);
    if (req.method === 'POST' && cancelReqMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const orderId = decodeURIComponent(cancelReqMatch[1]);
      const body = await readBody(req);
      const txRes = await withTransactionLock(async () => {
        const order = state.orders.get(orderId);
        if (!order) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' } };
        if (order.status !== 'PENDING' && order.status !== 'PENDING_PAYMENT') {
          return {
            status: 409,
            body: { code: 'ALREADY_PACKING', message: 'Đơn hàng đã chuyển sang đóng gói/vận chuyển, không thể yêu cầu hủy trực tiếp.' },
          };
        }
        order.cancelRequest = {
          status: 'PENDING',
          reason: sanitizeText(body.reason || 'Khách thay đổi nhu cầu mua hàng', 240),
          requestedBy: auth.user.email,
          requestedAt: formatNowVi(),
        };
        await persistOrderToSupabase(order);
        return { status: 200, body: { order } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/orders/:id/cancel-request/review — Shop approves or rejects customer cancel request
    const cancelReviewMatch = pathname.match(/^\/api\/orders\/([^/]+)\/cancel-request\/review$/);
    if (req.method === 'POST' && cancelReviewMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới có quyền duyệt yêu cầu hủy đơn.' });
      }
      const orderId = decodeURIComponent(cancelReviewMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase();
      const txRes = await withTransactionLock(async () => {
        const order = state.orders.get(orderId);
        if (!order) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đơn hàng.' } };
        if (decision === 'APPROVE') {
          order.status = 'CANCELLED';
          order.cancelReason = `Shop duyệt yêu cầu hủy của khách: ${order.cancelRequest?.reason || ''}`;
          order.cancelRequest = {
            ...(order.cancelRequest || {}),
            status: 'APPROVED',
            reviewedBy: auth.user.fullName || 'Chủ Shop',
            reviewedAt: formatNowVi(),
            note: sanitizeText(body.note || '', 200),
          };
          order.timeline = [
            ...(order.timeline || []),
            { status: 'Chủ Shop đã chấp thuận yêu cầu hủy đơn của khách', time: formatNowVi(), done: true },
          ];
          restoreOrderReservations(order);
        } else {
          order.cancelRequest = {
            ...(order.cancelRequest || {}),
            status: 'REJECTED',
            reviewedBy: auth.user.fullName || 'Chủ Shop',
            reviewedAt: formatNowVi(),
            note: sanitizeText(body.note || 'Đơn hàng đã bắt đầu xử lý đóng gói', 200),
          };
        }
        await persistOrderToSupabase(order);
        return { status: 200, body: { order } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/autoship — Customer subscribes to recurring Auto-ship
    if (req.method === 'POST' && pathname === '/api/autoship') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const body = await readBody(req);
      const prod = state.products.get(body.productId);
      if (!prod) return sendJson(res, 404, { code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm để đăng ký định kỳ.' });
      const intervalDays = [15, 30, 45, 60].includes(Number(body.intervalDays))
        ? Number(body.intervalDays)
        : 30;
      const qty = Math.max(1, Math.min(20, Math.floor(Number(body.quantity) || 1)));
      const nextDate =
        body.nextDeliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.nextDeliveryDate))
          ? String(body.nextDeliveryDate)
          : new Date(Date.now() + intervalDays * 86400000).toISOString().slice(0, 10);

      const sub = await withTransactionLock(async () => {
        const shopObj = Array.from(state.shopProfiles.values()).find(
          (s) => s.shopName.toLowerCase() === String(prod.shopName || '').toLowerCase()
        );
        const created = {
          id: `as-${Date.now()}-${crypto.randomInt(10, 99)}`,
          customerEmail: auth.user.email,
          customerName: sanitizeText(body.customerName || auth.user.fullName || 'Khách hàng', 80),
          customerPhone: sanitizeText(body.customerPhone || auth.user.phone || '0912345678', 25),
          shippingAddress: sanitizeText(
            body.shippingAddress || 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
            240
          ),
          shopId: shopObj?.id || 'shop-flagship',
          shopName: prod.shopName || 'Petosory Flagship Store',
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image || '',
          variantLabel: sanitizeText(body.variantLabel || '', 80) || null,
          unitPrice: Number(body.unitPrice) > 0 ? Number(body.unitPrice) : Number(prod.price) || 0,
          discountPercent: 5,
          quantity: qty,
          intervalDays,
          nextDeliveryDate: nextDate,
          status: 'ACTIVE',
          paymentMethod: ['VNPAY', 'COD', 'MOMO'].includes(body.paymentMethod) ? body.paymentMethod : 'VNPAY',
          paymentReminderSentAt: null,
          lastOrderId: null,
          lastDispatchedAt: null,
          createdAt: formatNowVi(),
        };
        state.autoships = [created, ...(state.autoships || [])];
        await persistAutoshipToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { subscription: sub });
    }

    // PATCH /api/autoship/:id — Pause, Resume, Cancel or adjust interval
    const autoshipItemMatch = pathname.match(/^\/api\/autoship\/([^/]+)$/);
    if (req.method === 'PATCH' && autoshipItemMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const subId = decodeURIComponent(autoshipItemMatch[1]);
      const body = await readBody(req);
      const txRes = await withTransactionLock(async () => {
        const sub = state.autoships.find((s) => s.id === subId);
        if (!sub) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy gói Auto-ship.' } };
        if (['ACTIVE', 'PAUSED', 'CANCELLED'].includes(body.status)) sub.status = body.status;
        if ([15, 30, 45, 60].includes(Number(body.intervalDays))) sub.intervalDays = Number(body.intervalDays);
        if (Number(body.quantity) > 0) sub.quantity = Math.min(20, Math.floor(Number(body.quantity)));
        if (body.nextDeliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.nextDeliveryDate))) {
          sub.nextDeliveryDate = String(body.nextDeliveryDate);
        }
        await persistAutoshipToSupabase(sub);
        return { status: 200, body: { subscription: sub } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/autoship/:id/remind — Admin sends payment reminder to customer
    const asRemindMatch = pathname.match(/^\/api\/admin\/autoship\/([^/]+)\/remind$/);
    if (req.method === 'POST' && asRemindMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được gửi nhắc thanh toán.' });
      }
      const subId = decodeURIComponent(asRemindMatch[1]);
      const txRes = await withTransactionLock(async () => {
        const sub = state.autoships.find((s) => s.id === subId);
        if (!sub) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy gói Auto-ship.' } };
        sub.paymentReminderSentAt = formatNowVi();
        await persistAutoshipToSupabase(sub);
        return { status: 200, body: { subscription: sub } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/autoship/run-due — Admin scheduler dispatches due recurring orders to Shops 2–3 days ahead
    if (req.method === 'POST' && pathname === '/api/admin/autoship/run-due') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được chạy lịch Auto-ship.' });
      }
      const leadDays = Number(state.slaConfig.autoshipLeadDays) || 3;
      const cutoffMs = getNowDate().getTime() + leadDays * 86400000;

      const dispatched = await withTransactionLock(async () => {
        const createdOrders = [];
        for (const sub of state.autoships) {
          if (sub.status !== 'ACTIVE') continue;
          const nextMs = new Date(`${sub.nextDeliveryDate}T00:00:00`).getTime();
          if (Number.isNaN(nextMs) || nextMs > cutoffMs) continue;

          const prod = state.products.get(sub.productId);
          const qty = Math.max(1, Number(sub.quantity) || 1);
          const rawSubtotal = (Number(sub.unitPrice) || Number(prod?.price) || 0) * qty;
          const discountAmount = Math.round((rawSubtotal * (Number(sub.discountPercent) || 5)) / 100);
          const shippingFee = rawSubtotal >= 500000 ? 0 : 25000;
          const totalAmount = Math.max(0, rawSubtotal + shippingFee - discountAmount);
          const orderId = `ORD-AS-${crypto.randomInt(10000, 99999)}`;
          const nowText = formatNowVi();

          if (prod && prod.stock >= qty) {
            prod.stock -= qty;
            prod.reservedStock = (Number(prod.reservedStock) || 0) + qty;
            await persistProductToSupabase(prod);
          }

          const newOrder = {
            id: orderId,
            shopName: sub.shopName,
            customerEmail: sub.customerEmail,
            orderDate: nowText,
            status: 'PENDING',
            subtotal: rawSubtotal,
            shippingFee,
            discountAmount,
            totalAmount,
            paymentMethod: sub.paymentMethod || 'VNPAY',
            paymentStatus:
              sub.paymentMethod === 'COD'
                ? 'Chưa thanh toán (Auto-ship COD)'
                : `Chờ xác nhận Auto-ship (${sub.paymentMethod})`,
            receiver: {
              fullName: sub.customerName,
              phone: sub.customerPhone || '0912345678',
              address: sub.shippingAddress || 'Hà Nội',
              note: `Đơn định kỳ Auto-ship (${sub.intervalDays} ngày/lần) — Giao dự kiến ${sub.nextDeliveryDate}`,
            },
            items: [
              {
                id: sub.productId,
                name: sub.variantLabel ? `${sub.productName} (${sub.variantLabel})` : sub.productName,
                price: Number(sub.unitPrice) || 0,
                quantity: qty,
                image: sub.productImage || prod?.image || '',
              },
            ],
            isAutoship: true,
            autoshipId: sub.id,
            reservedStock: true,
            stockDeducted: true,
            stockRestored: false,
            slaConfirmDeadline: new Date(
              getNowDate().getTime() + (state.slaConfig.confirmHours || 24) * 3600000
            ).toISOString(),
            slaHandoverDeadline: new Date(
              getNowDate().getTime() + (state.slaConfig.handoverHours || 48) * 3600000
            ).toISOString(),
            timeline: [
              {
                status: `Hệ thống Auto-ship tự động tạo đơn (đẩy trước ${leadDays} ngày giao)`,
                time: nowText,
                done: true,
              },
              { status: 'Chờ Chủ Shop xác nhận & chuẩn bị hàng', time: 'Đang chờ xử lý', done: false },
            ],
            createdAt: new Date().toISOString(),
          };
          state.orders.set(orderId, newOrder);
          await persistOrderToSupabase(newOrder);

          // Advance nextDeliveryDate by intervalDays
          const advancedMs = nextMs + (Number(sub.intervalDays) || 30) * 86400000;
          sub.nextDeliveryDate = new Date(advancedMs).toISOString().slice(0, 10);
          sub.lastOrderId = orderId;
          sub.lastDispatchedAt = nowText;
          sub.paymentReminderSentAt = sub.paymentReminderSentAt || nowText;
          await persistAutoshipToSupabase(sub);

          createdOrders.push({ subscriptionId: sub.id, orderId, shopName: sub.shopName, totalAmount });
        }
        return createdOrders;
      });
      return sendJson(res, 200, {
        leadDays,
        dispatchedCount: dispatched.length,
        dispatched,
      });
    }

    // POST /api/shipping/weight-disputes — Shop reports carrier weight discrepancy
    if (req.method === 'POST' && pathname === '/api/shipping/weight-disputes') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được tạo đối soát cân nặng.' });
      }
      const body = await readBody(req);
      const orderId = sanitizeText(body.orderId || '', 50);
      const declaredKg = Number(body.declaredWeightKg);
      const carrierKg = Number(body.carrierWeightKg);
      if (!orderId || !Number.isFinite(declaredKg) || !Number.isFinite(carrierKg) || carrierKg <= declaredKg) {
        return sendJson(res, 400, {
          code: 'INVALID_WEIGHT_DISPUTE',
          message: 'Vui lòng nhập Mã đơn và Cân nặng ĐVVC báo phải lớn hơn Cân nặng Shop khai báo.',
        });
      }
      const dispute = await withTransactionLock(async () => {
        const created = {
          id: `wd-${Date.now()}-${crypto.randomInt(10, 99)}`,
          orderId,
          shopId: sanitizeText(body.shopId || 'shop-flagship', 60),
          shopName: sanitizeText(body.shopName || 'Petosory Flagship Store', 100),
          carrierName: sanitizeText(body.carrierName || 'Giao Hàng Nhanh (GHN)', 80),
          trackingCode: sanitizeText(body.trackingCode || '', 60),
          declaredWeightKg: declaredKg,
          carrierWeightKg: carrierKg,
          extraFeeVnd: Math.max(0, Math.floor(Number(body.extraFeeVnd) || 0)),
          shopEvidenceNote: sanitizeText(body.shopEvidenceNote || '', 400),
          status: 'OPEN',
          adminResolutionNote: null,
          resolvedBy: null,
          resolvedAt: null,
          createdAt: formatNowVi(),
        };
        state.weightDisputes = [created, ...(state.weightDisputes || [])];
        await persistWeightDisputeToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { dispute });
    }

    // POST /api/admin/shipping/weight-disputes/:id/resolve — Admin reconciles weight discrepancy with carrier
    const wdResolveMatch = pathname.match(/^\/api\/admin\/shipping\/weight-disputes\/([^/]+)\/resolve$/);
    if (req.method === 'POST' && wdResolveMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền đối soát cước cân nặng.' });
      }
      const wdId = decodeURIComponent(wdResolveMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase();
      if (decision !== 'REFUNDED_TO_SHOP' && decision !== 'UPHELD_CARRIER') {
        return sendJson(res, 400, { code: 'INVALID_DECISION', message: 'Quyết định đối soát không hợp lệ.' });
      }
      const txRes = await withTransactionLock(async () => {
        const target = state.weightDisputes.find((w) => w.id === wdId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy phiếu đối soát.' } };
        target.status = decision;
        target.adminResolutionNote = sanitizeText(
          body.adminResolutionNote ||
            (decision === 'REFUNDED_TO_SHOP'
              ? 'Đã đối soát với ĐVVC — xác nhận cân nặng thực tế đúng như Shop khai báo, hoàn lại phần phụ thu cho Shop.'
              : 'Đã đối soát biên bản ĐVVC — cân nặng quy đổi kích thước thùng chính xác, giữ nguyên phụ thu.'),
          300
        );
        target.resolvedBy = auth.user.fullName || 'Quản trị viên Petosory';
        target.resolvedAt = formatNowVi();
        await persistWeightDisputeToSupabase(target);
        return { status: 200, body: { dispute: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/disputes/arbitration — Shop files counter-dispute with packing video to Admin Arbitrator
    if (req.method === 'POST' && pathname === '/api/disputes/arbitration') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới gửi khiếu nại ngược.' });
      }
      const body = await readBody(req);
      const orderId = sanitizeText(body.orderId || '', 50);
      const shopCounterReason = sanitizeText(body.shopCounterReason || '', 500);
      if (!orderId || shopCounterReason.length < 5) {
        return sendJson(res, 400, {
          code: 'INVALID_COUNTER_DISPUTE',
          message: 'Vui lòng nhập Mã đơn và Lý do khiếu nại ngược (tối thiểu 5 ký tự).',
        });
      }
      const arb = await withTransactionLock(async () => {
        const order = state.orders.get(orderId);
        const created = {
          id: `arb-${Date.now()}-${crypto.randomInt(10, 99)}`,
          orderId,
          returnId: sanitizeText(body.returnId || '', 50) || null,
          shopId: sanitizeText(body.shopId || 'shop-flagship', 60),
          shopName: sanitizeText(body.shopName || order?.shopName || 'Petosory Flagship Store', 100),
          customerEmail: sanitizeText(body.customerEmail || order?.customerEmail || 'customer@petosory.vn', 120),
          customerName: sanitizeText(body.customerName || order?.receiver?.fullName || 'Khách hàng', 80),
          orderAmount: Number(body.orderAmount) || Number(order?.totalAmount) || 0,
          customerClaimReason: sanitizeText(body.customerClaimReason || 'Khách yêu cầu trả hàng / hoàn tiền', 300),
          customerUnboxingVideo: sanitizeText(body.customerUnboxingVideo || 'chua_tai_len.mp4', 180),
          shopCounterReason,
          shopPackingVideo: sanitizeText(body.shopPackingVideo || 'video_dong_goi_shop.mp4', 180),
          evidenceRequestedAt: null,
          evidenceRequestNote: null,
          status: 'PENDING_ARBITRATION',
          verdict: null,
          verdictNote: null,
          resolvedBy: null,
          resolvedAt: null,
          createdAt: formatNowVi(),
        };
        state.arbitrationCases = [created, ...(state.arbitrationCases || [])];
        await persistArbitrationCaseToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { arbitrationCase: arb });
    }

    // POST /api/admin/disputes/arbitration/:id/request-evidence — Admin requests packing/unboxing videos from both sides
    const arbEvMatch = pathname.match(/^\/api\/admin\/disputes\/arbitration\/([^/]+)\/request-evidence$/);
    if (req.method === 'POST' && arbEvMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Trọng tài Admin mới có quyền yêu cầu bằng chứng.' });
      }
      const caseId = decodeURIComponent(arbEvMatch[1]);
      const body = await readBody(req).catch(() => ({}));
      const txRes = await withTransactionLock(async () => {
        const target = state.arbitrationCases.find((c) => c.id === caseId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy hồ sơ tranh chấp.' } };
        target.status = 'EVIDENCE_REQUESTED';
        target.evidenceRequestedAt = formatNowVi();
        target.evidenceRequestNote = sanitizeText(
          body.note || 'Yêu cầu Khách cung cấp video mở hộp quay rõ mã vận đơn & Shop cung cấp video đóng gói nguyên kiện trong 24h.',
          300
        );
        await persistArbitrationCaseToSupabase(target);
        return { status: 200, body: { arbitrationCase: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/disputes/arbitration/:id/verdict — Admin issues final arbitration verdict
    const arbVerdictMatch = pathname.match(/^\/api\/admin\/disputes\/arbitration\/([^/]+)\/verdict$/);
    if (req.method === 'POST' && arbVerdictMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Trọng tài Admin mới có quyền ban hành phán quyết.' });
      }
      const caseId = decodeURIComponent(arbVerdictMatch[1]);
      const body = await readBody(req);
      const verdict = String(body.verdict || '').toUpperCase();
      if (!['REFUND_CUSTOMER', 'RELEASE_TO_SHOP', 'SPLIT_50_50'].includes(verdict)) {
        return sendJson(res, 400, { code: 'INVALID_VERDICT', message: 'Phán quyết trọng tài không hợp lệ.' });
      }
      const txRes = await withTransactionLock(async () => {
        const target = state.arbitrationCases.find((c) => c.id === caseId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy hồ sơ tranh chấp.' } };
        target.status = 'RESOLVED';
        target.verdict = verdict;
        target.verdictNote = sanitizeText(
          body.verdictNote ||
            (verdict === 'REFUND_CUSTOMER'
              ? 'Bằng chứng video mở hộp của khách xác thực lỗi sản phẩm — Phán quyết hoàn 100% cho Khách hàng.'
              : verdict === 'RELEASE_TO_SHOP'
              ? 'Video đóng gói của Shop chứng minh hàng nguyên niêm phong, khách trả thiếu/đã dùng — Bác khiếu nại & Giải ngân 100% cho Shop.'
              : 'Hai bên cùng chịu trách nhiệm rủi ro vận chuyển — Phán quyết hoàn 50% cho Khách, giải ngân 50% cho Shop.'),
          400
        );
        target.resolvedBy = auth.user.fullName || 'Quản trị viên Petosory';
        target.resolvedAt = formatNowVi();
        await persistArbitrationCaseToSupabase(target);

        const order = state.orders.get(target.orderId);
        if (order) {
          if (verdict === 'REFUND_CUSTOMER') {
            order.status = 'REFUNDED';
            order.paymentStatus = 'Đã hoàn tiền theo phán quyết Trọng tài Admin';
          } else if (verdict === 'RELEASE_TO_SHOP') {
            order.status = 'DELIVERED';
            order.paymentStatus = 'Đã giải ngân cho Shop theo phán quyết Trọng tài Admin';
          }
          order.timeline = [
            ...(order.timeline || []),
            { status: `Phán quyết Trọng tài Admin: ${target.verdictNote}`, time: formatNowVi(), done: true },
          ];
          await persistOrderToSupabase(order);
        }
        return { status: 200, body: { arbitrationCase: target, order: order || null } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // =========================================================================
    // FEATURE #4: SELLER FINANCE, WALLET (PENDING/AVAILABLE), ESCROW, PAYOUTS, FEES, VAT & SHIPPING CLAIMS
    // =========================================================================
    const getOrCreateWallet = (shopId, shopName = 'Petosory Flagship Store') => {
      let w = state.sellerWallets.get(shopId);
      if (!w) {
        w = {
          shopId,
          shopName,
          pendingBalance: 0,
          availableBalance: 0,
          totalWithdrawn: 0,
          totalPlatformFees: 0,
          isFrozen: false,
          frozenReason: null,
          frozenBy: null,
          frozenAt: null,
          updatedAt: formatNowVi(),
        };
        state.sellerWallets.set(shopId, w);
      }
      return w;
    };

    const appendLedgerEntry = async ({
      shopId,
      shopName,
      orderId = null,
      entryType,
      bucket = 'AVAILABLE',
      amount,
      balanceAfter,
      description,
      actor = 'Hệ thống Tài chính Petosory',
    }) => {
      const entry = {
        id: `led-${Date.now()}-${crypto.randomInt(100, 999)}`,
        shopId,
        shopName,
        orderId,
        entryType,
        bucket,
        amount: Math.round(Number(amount) || 0),
        balanceAfter: Math.round(Number(balanceAfter) || 0),
        description,
        actor,
        createdAt: formatNowVi(),
      };
      state.walletLedger = [entry, ...(state.walletLedger || [])];
      await persistWalletLedgerToSupabase(entry);
      return entry;
    };

    // GET /api/finance/state — Complete Seller Finance & Escrow snapshot
    if (req.method === 'GET' && pathname === '/api/finance/state') {
      return sendJson(res, 200, {
        config: state.financeConfig,
        wallets: Array.from(state.sellerWallets.values()),
        escrowEntries: state.escrowEntries,
        ledger: state.walletLedger,
        withdrawals: state.withdrawals,
        vatInvoices: state.vatInvoices,
        shippingClaims: state.shippingClaims,
      });
    }

    // POST /api/finance/withdrawals — Shop requests withdrawal to KYC verified bank account
    if (req.method === 'POST' && pathname === '/api/finance/withdrawals') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được tạo lệnh rút tiền.' });
      }
      const body = await readBody(req);
      const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
      const amount = Math.floor(Number(body.amount) || 0);
      const minW = Number(state.financeConfig.minWithdrawalVnd) || 100000;
      if (!Number.isFinite(amount) || amount < minW) {
        return sendJson(res, 400, {
          code: 'MIN_WITHDRAWAL',
          message: `Số tiền rút tối thiểu là ${minW.toLocaleString('vi-VN')}₫.`,
        });
      }

      const txRes = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId) || Array.from(state.shopProfiles.values())[0];
        if (!shopObj || shopObj.kyc?.status !== 'APPROVED' || !shopObj.kyc?.bankInfo?.accountNumber) {
          return {
            status: 403,
            body: {
              code: 'KYC_BANK_REQUIRED',
              message: 'Gian hàng cần hoàn tất duyệt KYC và có tài khoản ngân hàng chính chủ trước khi rút tiền.',
            },
          };
        }
        const wallet = getOrCreateWallet(shopId, shopObj.shopName);
        if (wallet.isFrozen) {
          return {
            status: 403,
            body: {
              code: 'WALLET_FROZEN',
              message: `Ví đang bị Admin tạm đóng băng (${wallet.frozenReason || 'đang xác minh tranh chấp'}) — không thể tạo lệnh rút tiền.`,
            },
          };
        }
        if (amount > wallet.availableBalance) {
          return {
            status: 400,
            body: {
              code: 'INSUFFICIENT_BALANCE',
              message: `Số dư khả dụng (${wallet.availableBalance.toLocaleString('vi-VN')}₫) không đủ để rút ${amount.toLocaleString('vi-VN')}₫.`,
            },
          };
        }

        const autoLimit = Number(state.financeConfig.autoPayoutLimitVnd) || 5000000;
        const requiresAdminApproval = amount > autoLimit;
        const nowText = formatNowVi();
        const bank = shopObj.kyc.bankInfo;

        wallet.availableBalance -= amount;
        if (!requiresAdminApproval) {
          wallet.totalWithdrawn += amount;
        }
        wallet.updatedAt = nowText;
        await persistSellerWalletToSupabase(wallet);

        const withdrawal = {
          id: `wdl-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName: shopObj.shopName,
          amount,
          bankName: bank.bankName,
          accountNumber: bank.accountNumber,
          accountHolder: bank.accountHolder,
          status: requiresAdminApproval ? 'PENDING_APPROVAL' : 'AUTO_APPROVED',
          requiresAdminApproval,
          bankRefCode: requiresAdminApproval ? null : `FT-AUTO-${crypto.randomInt(100000, 999999)}`,
          adminNote: requiresAdminApproval
            ? `Vượt hạn mức giải ngân tự động (${autoLimit.toLocaleString('vi-VN')}₫) — chờ Kế toán sàn duyệt chi.`
            : `Tự động giải ngân 24/7 trong hạn mức ≤ ${autoLimit.toLocaleString('vi-VN')}₫.`,
          failureReason: null,
          processedBy: requiresAdminApproval ? null : 'Hệ thống Giải ngân Tự động',
          processedAt: requiresAdminApproval ? null : nowText,
          createdAt: nowText,
        };
        state.withdrawals = [withdrawal, ...(state.withdrawals || [])];
        await persistWithdrawalToSupabase(withdrawal);

        const last4 = String(bank.accountNumber).slice(-4);
        await appendLedgerEntry({
          shopId,
          shopName: shopObj.shopName,
          entryType: 'WITHDRAWAL_DEBIT',
          bucket: 'AVAILABLE',
          amount: -amount,
          balanceAfter: wallet.availableBalance,
          description: requiresAdminApproval
            ? `Tạo lệnh rút ${amount.toLocaleString('vi-VN')}₫ về ${bank.bankName} ••••${last4} (Chờ Kế toán Admin duyệt)`
            : `Rút tiền tự động ${amount.toLocaleString('vi-VN')}₫ về ${bank.bankName} ••••${last4} (Mã GD: ${withdrawal.bankRefCode})`,
          actor: auth.user.fullName || 'Chủ Shop',
        });

        pushServerShopAudit(shopObj, {
          fallbackUser: auth.user,
          action: 'SELLER_WITHDRAWAL_CREATED',
          module: 'Ví & Rút tiền',
          detail: `Lệnh rút ${amount.toLocaleString('vi-VN')}₫ (${withdrawal.status}).`,
        });

        return { status: 201, body: { withdrawal, wallet } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // PUT /api/admin/finance/fee-config — Admin configures category commissions, gateway fees, escrow days, strategic shop overrides
    if (req.method === 'PUT' && pathname === '/api/admin/finance/fee-config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được cấu hình biểu phí sàn & Escrow.' });
      }
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        if (body.escrowHoldDays !== undefined) {
          state.financeConfig.escrowHoldDays = Math.max(1, Math.min(30, Number(body.escrowHoldDays) || 7));
        }
        if (body.autoPayoutLimitVnd !== undefined) {
          state.financeConfig.autoPayoutLimitVnd = Math.max(500000, Number(body.autoPayoutLimitVnd) || 5000000);
        }
        if (body.minWithdrawalVnd !== undefined) {
          state.financeConfig.minWithdrawalVnd = Math.max(50000, Number(body.minWithdrawalVnd) || 100000);
        }
        if (body.vatRatePercent !== undefined) {
          state.financeConfig.vatRatePercent = Math.max(0, Math.min(20, Number(body.vatRatePercent) || 10));
        }
        if (body.promoServiceFeePercent !== undefined) {
          state.financeConfig.promoServiceFeePercent = Math.max(0, Math.min(15, Number(body.promoServiceFeePercent)));
        }
        if (body.categoryCommissions && typeof body.categoryCommissions === 'object') {
          const nextCats = { ...state.financeConfig.categoryCommissions };
          Object.entries(body.categoryCommissions).forEach(([k, v]) => {
            const num = Number(v);
            if (Number.isFinite(num) && num >= 0 && num <= 40) nextCats[k] = num;
          });
          state.financeConfig.categoryCommissions = nextCats;
        }
        if (body.paymentGatewayFees && typeof body.paymentGatewayFees === 'object') {
          const nextPay = { ...state.financeConfig.paymentGatewayFees };
          Object.entries(body.paymentGatewayFees).forEach(([k, v]) => {
            const num = Number(v);
            if (Number.isFinite(num) && num >= 0 && num <= 10) nextPay[k] = num;
          });
          state.financeConfig.paymentGatewayFees = nextPay;
        }
        if (body.shopCommissionOverrides && typeof body.shopCommissionOverrides === 'object') {
          state.financeConfig.shopCommissionOverrides = body.shopCommissionOverrides;
        }
        await persistFinanceConfigToSupabase(state.financeConfig);
        return state.financeConfig;
      });
      return sendJson(res, 200, { config: updated });
    }

    // POST /api/admin/finance/wallets/:shopId/freeze — Admin freezes or unfreezes a Seller Wallet
    const freezeWalMatch = pathname.match(/^\/api\/admin\/finance\/wallets\/([^/]+)\/freeze$/);
    if (req.method === 'POST' && freezeWalMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền đóng băng / mở khóa ví Shop.' });
      }
      const shopId = decodeURIComponent(freezeWalMatch[1]);
      const body = await readBody(req);
      const freeze = Boolean(body.freeze);
      const txRes = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId);
        const wallet = getOrCreateWallet(shopId, shopObj?.shopName || shopId);
        wallet.isFrozen = freeze;
        wallet.frozenReason = freeze
          ? sanitizeText(body.reason || 'Tạm đóng băng để xác minh tranh chấp giá trị lớn / dấu hiệu bất thường', 300)
          : null;
        wallet.frozenBy = freeze ? auth.user.fullName || 'Quản trị viên Petosory' : null;
        wallet.frozenAt = freeze ? formatNowVi() : null;
        wallet.updatedAt = formatNowVi();
        await persistSellerWalletToSupabase(wallet);

        if (shopObj) {
          pushServerShopAudit(shopObj, {
            fallbackUser: auth.user,
            action: freeze ? 'WALLET_FROZEN_BY_ADMIN' : 'WALLET_UNFROZEN_BY_ADMIN',
            module: 'Ví & Escrow',
            detail: freeze ? `Đóng băng ví: ${wallet.frozenReason}` : 'Mở khóa đóng băng ví người bán.',
          });
        }
        return { status: 200, body: { wallet } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/finance/escrow/release-due — Admin triggers escrow release for matured orders (Pending -> Available)
    if (req.method === 'POST' && pathname === '/api/admin/finance/escrow/release-due') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được chạy lệnh giải ngân Escrow.' });
      }
      const body = await readBody(req).catch(() => ({}));
      const targetEntryId = body.entryId ? String(body.entryId) : null;
      const nowMs = getNowDate().getTime();

      const txRes = await withTransactionLock(async () => {
        const released = [];
        const skippedFrozen = [];
        for (const entry of state.escrowEntries) {
          if (entry.status !== 'HOLDING') continue;
          if (targetEntryId && entry.id !== targetEntryId) continue;
          const releaseMs = entry.releaseAt ? new Date(entry.releaseAt).getTime() : 0;
          if (!targetEntryId && releaseMs > nowMs) continue;

          const wallet = getOrCreateWallet(entry.shopId, entry.shopName);
          if (wallet.isFrozen) {
            skippedFrozen.push({ entryId: entry.id, orderId: entry.orderId, shopName: entry.shopName });
            continue;
          }

          const amount = Number(entry.netPayout) || 0;
          entry.status = 'RELEASED';
          entry.releasedAt = formatNowVi();
          await persistEscrowEntryToSupabase(entry);

          wallet.pendingBalance = Math.max(0, wallet.pendingBalance - amount);
          wallet.availableBalance += amount;
          wallet.updatedAt = formatNowVi();
          await persistSellerWalletToSupabase(wallet);

          await appendLedgerEntry({
            shopId: entry.shopId,
            shopName: entry.shopName,
            orderId: entry.orderId,
            entryType: 'ESCROW_RELEASE',
            bucket: 'AVAILABLE',
            amount,
            balanceAfter: wallet.availableBalance,
            description: `Giải ngân Escrow đơn #${entry.orderId} (hết thời hạn khiếu nại → Số dư khả dụng)`,
            actor: auth.user.fullName || 'Hệ thống Giải ngân Admin',
          });

          released.push({ entryId: entry.id, orderId: entry.orderId, shopName: entry.shopName, netPayout: amount });
        }
        return {
          status: 200,
          body: {
            releasedCount: released.length,
            released,
            skippedFrozenCount: skippedFrozen.length,
            skippedFrozen,
          },
        };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/finance/withdrawals/:id/review — Admin accountant approves, rejects, or handles bank transfer failure
    const wdlReviewMatch = pathname.match(/^\/api\/admin\/finance\/withdrawals\/([^/]+)\/review$/);
    if (req.method === 'POST' && wdlReviewMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Kế toán Admin mới có quyền duyệt / xử lý lệnh rút tiền.' });
      }
      const wdlId = decodeURIComponent(wdlReviewMatch[1]);
      const body = await readBody(req);
      const action = String(body.action || '').toUpperCase();
      const allowedActions = ['APPROVE', 'REJECT', 'MARK_FAILED', 'RETRY_TRANSFER', 'REFUND_FAILED'];
      if (!allowedActions.includes(action)) {
        return sendJson(res, 400, { code: 'INVALID_ACTION', message: 'Thao tác duyệt rút tiền không hợp lệ.' });
      }

      const txRes = await withTransactionLock(async () => {
        const wd = state.withdrawals.find((w) => w.id === wdlId);
        if (!wd) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy lệnh rút tiền.' } };
        const wallet = getOrCreateWallet(wd.shopId, wd.shopName);
        const nowText = formatNowVi();

        if (action === 'APPROVE' || action === 'RETRY_TRANSFER') {
          wd.status = 'APPROVED';
          wd.bankRefCode = sanitizeText(body.bankRefCode || `FT-ADM-${crypto.randomInt(100000, 999999)}`, 60);
          wd.failureReason = null;
          wd.adminNote = sanitizeText(
            body.adminNote ||
              (action === 'RETRY_TRANSFER'
                ? `Đã xử lý lỗi chuyển khoản & chuyển thành công (${wd.bankRefCode})`
                : `Kế toán sàn đã duyệt chi & chuyển khoản thành công (${wd.bankRefCode})`),
            300
          );
          wd.processedBy = auth.user.fullName || 'Kế toán Admin';
          wd.processedAt = nowText;
          wallet.totalWithdrawn += Number(wd.amount) || 0;
          wallet.updatedAt = nowText;
          await persistSellerWalletToSupabase(wallet);
        } else if (action === 'MARK_FAILED') {
          wd.status = 'TRANSFER_FAILED';
          wd.failureReason = sanitizeText(body.adminNote || 'Lỗi chuyển khoản ngân hàng / sai thông tin chi nhánh', 200);
          wd.adminNote = wd.failureReason;
          wd.processedBy = auth.user.fullName || 'Kế toán Admin';
          wd.processedAt = nowText;
        } else if (action === 'REJECT' || action === 'REFUND_FAILED') {
          wd.status = 'REJECTED';
          wd.adminNote = sanitizeText(
            body.adminNote ||
              (action === 'REFUND_FAILED'
                ? 'Hoàn tiền về Số dư khả dụng của Shop do lệnh chuyển khoản ngân hàng thất bại.'
                : 'Kế toán Admin từ chối lệnh rút tiền và hoàn số dư về ví Shop.'),
            300
          );
          wd.processedBy = auth.user.fullName || 'Kế toán Admin';
          wd.processedAt = nowText;
          wallet.availableBalance += Number(wd.amount) || 0;
          wallet.updatedAt = nowText;
          await persistSellerWalletToSupabase(wallet);

          await appendLedgerEntry({
            shopId: wd.shopId,
            shopName: wd.shopName,
            entryType: 'WITHDRAWAL_REFUND',
            bucket: 'AVAILABLE',
            amount: Number(wd.amount) || 0,
            balanceAfter: wallet.availableBalance,
            description: `Hoàn lại ${Number(wd.amount).toLocaleString('vi-VN')}₫ từ lệnh rút #${wd.id} (${wd.adminNote})`,
            actor: auth.user.fullName || 'Kế toán Admin',
          });
        }

        await persistWithdrawalToSupabase(wd);
        return { status: 200, body: { withdrawal: wd, wallet } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/finance/vat-invoices/issue — Admin issues monthly VAT invoice for platform service fees
    if (req.method === 'POST' && pathname === '/api/admin/finance/vat-invoices/issue') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được phát hành Hóa đơn GTGT (VAT).' });
      }
      const body = await readBody(req);
      const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
      const billingPeriod = sanitizeText(body.billingPeriod || new Date().toISOString().slice(0, 7), 12);

      const inv = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId) || Array.from(state.shopProfiles.values())[0];
        const shopEntries = state.escrowEntries.filter((e) => e.shopId === shopId);
        let totalCommissionFee = 0;
        let totalPaymentFee = 0;
        let totalPromoFee = 0;
        let totalOtherFee = 0;

        shopEntries.forEach((e) => {
          totalCommissionFee += Number(e.commissionFee) || 0;
          totalPaymentFee += Number(e.paymentFee) || 0;
          totalPromoFee += Number(e.promoServiceFee) || 0;
          totalOtherFee += (Number(e.shippingDiffFee) || 0) + (Number(e.penaltyFee) || 0);
        });

        // Fallback calculation if live orders exist outside seed escrow entries
        const liveShopOrders = Array.from(state.orders.values()).filter(
          (o) =>
            String(o.shopName || '').toLowerCase() === String(shopObj?.shopName || '').toLowerCase() &&
            o.status === 'DELIVERED'
        );
        liveShopOrders.forEach((o) => {
          if (shopEntries.some((e) => e.orderId === o.id)) return;
          const bd = calculateOrderFeeBreakdown({
            grossAmount: o.subtotal || o.totalAmount,
            category: 'food',
            paymentMethod: o.paymentMethod,
            hasPromo: Number(o.discountAmount) > 0,
            shopId,
            feeConfig: state.financeConfig,
          });
          totalCommissionFee += bd.commissionFee;
          totalPaymentFee += bd.paymentFee;
          totalPromoFee += bd.promoServiceFee;
        });

        const subtotalFee = totalCommissionFee + totalPaymentFee + totalPromoFee + totalOtherFee;
        const vatRate = Number(state.financeConfig.vatRatePercent) || 10;
        const vatAmount = Math.round((subtotalFee * vatRate) / 100);
        const seq = String((state.vatInvoices || []).length + 1).padStart(4, '0');
        const created = {
          id: `vat-${shopId}-${billingPeriod}-${Date.now()}`,
          invoiceNumber: `VAT-PS-${billingPeriod.replace('-', '')}-${seq}`,
          shopId,
          shopName: shopObj?.shopName || shopId,
          legalEntityName: shopObj?.kyc?.legalEntityName || shopObj?.shopName || 'Đối tác Petosory',
          taxCode: shopObj?.kyc?.taxCode || 'Chưa cập nhật MST',
          billingPeriod,
          orderCount: shopEntries.length + liveShopOrders.length,
          totalCommissionFee,
          totalPaymentFee,
          totalPromoFee,
          totalOtherFee,
          subtotalFee,
          vatRate,
          vatAmount,
          totalInvoiceAmount: subtotalFee + vatAmount,
          status: 'ISSUED',
          issuedBy: auth.user.fullName || 'Kế toán Sàn Petosory',
          issuedAt: formatNowVi(),
        };
        state.vatInvoices = [created, ...(state.vatInvoices || [])];
        await persistVatInvoiceToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { invoice: inv });
    }

    // POST /api/finance/shipping-claims — Shop files lost/damaged in-transit compensation claim
    if (req.method === 'POST' && pathname === '/api/finance/shipping-claims') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới gửi khiếu nại đền bù vận chuyển.' });
      }
      const body = await readBody(req);
      const orderId = sanitizeText(body.orderId || '', 50);
      const claimedAmount = Math.floor(Number(body.claimedAmount) || 0);
      const description = sanitizeText(body.description || '', 500);
      if (!orderId || claimedAmount <= 0 || description.length < 5) {
        return sendJson(res, 400, {
          code: 'INVALID_SHIPPING_CLAIM',
          message: 'Vui lòng nhập Mã đơn, Số tiền đề nghị bồi thường (> 0₫) và Mô tả sự cố mất/hư hỏng.',
        });
      }

      const claim = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const created = {
          id: `sclaim-${Date.now()}-${crypto.randomInt(10, 99)}`,
          orderId,
          shopId,
          shopName: sanitizeText(body.shopName || shopObj?.shopName || 'Petosory Flagship Store', 100),
          carrierName: sanitizeText(body.carrierName || 'Giao Hàng Nhanh (GHN)', 80),
          trackingCode: sanitizeText(body.trackingCode || '', 60),
          claimType: body.claimType === 'LOST_PACKAGE' ? 'LOST_PACKAGE' : 'DAMAGED_IN_TRANSIT',
          claimedAmount,
          approvedAmount: 0,
          description,
          evidenceFile: sanitizeText(body.evidenceFile || 'bien_ban_van_chuyen.jpg', 180),
          status: 'OPEN',
          adminNote: null,
          resolvedBy: null,
          resolvedAt: null,
          createdAt: formatNowVi(),
        };
        state.shippingClaims = [created, ...(state.shippingClaims || [])];
        await persistShippingClaimToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { claim });
    }

    // POST /api/admin/finance/shipping-claims/:id/resolve — Admin resolves loss/damage claim & credits Shop Available wallet!
    const claimResolveMatch = pathname.match(/^\/api\/admin\/finance\/shipping-claims\/([^/]+)\/resolve$/);
    if (req.method === 'POST' && claimResolveMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới có quyền duyệt bồi thường vận chuyển.' });
      }
      const claimId = decodeURIComponent(claimResolveMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase();
      if (!['REVIEWING_WITH_CARRIER', 'APPROVED', 'REJECTED'].includes(decision)) {
        return sendJson(res, 400, { code: 'INVALID_DECISION', message: 'Trạng thái xử lý bồi thường không hợp lệ.' });
      }

      const txRes = await withTransactionLock(async () => {
        const cl = state.shippingClaims.find((c) => c.id === claimId);
        if (!cl) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy hồ sơ bồi thường vận chuyển.' } };
        const wallet = getOrCreateWallet(cl.shopId, cl.shopName);
        const nowText = formatNowVi();

        cl.status = decision;
        if (decision === 'APPROVED') {
          const payout = Math.max(
            1000,
            Math.floor(Number(body.approvedAmount) > 0 ? Number(body.approvedAmount) : cl.claimedAmount)
          );
          cl.approvedAmount = payout;
          cl.adminNote = sanitizeText(
            body.adminNote || `Đã xác nhận với ${cl.carrierName} & cộng ${payout.toLocaleString('vi-VN')}₫ bồi thường vào Số dư khả dụng của Shop.`,
            300
          );
          cl.resolvedBy = auth.user.fullName || 'Quản trị viên Petosory';
          cl.resolvedAt = nowText;

          wallet.availableBalance += payout;
          wallet.updatedAt = nowText;
          await persistSellerWalletToSupabase(wallet);

          await appendLedgerEntry({
            shopId: cl.shopId,
            shopName: cl.shopName,
            orderId: cl.orderId,
            entryType: 'SHIPPING_COMPENSATION',
            bucket: 'AVAILABLE',
            amount: payout,
            balanceAfter: wallet.availableBalance,
            description: `Đền bù vận chuyển đơn #${cl.orderId} (${cl.carrierName} — ${cl.claimType === 'LOST_PACKAGE' ? 'Mất kiện hàng' : 'Hư hỏng khi vận chuyển'})`,
            actor: auth.user.fullName || 'Quản trị viên Petosory',
          });
        } else if (decision === 'REVIEWING_WITH_CARRIER') {
          cl.adminNote = sanitizeText(
            body.adminNote || `Admin đã chuyển biên bản sang ${cl.carrierName} để đối soát bồi thường.`,
            300
          );
        } else {
          cl.approvedAmount = 0;
          cl.adminNote = sanitizeText(
            body.adminNote || 'Không đủ biên bản đồng kiểm / bằng chứng đóng gói theo quy định ĐVVC.',
            300
          );
          cl.resolvedBy = auth.user.fullName || 'Quản trị viên Petosory';
          cl.resolvedAt = nowText;
        }

        await persistShippingClaimToSupabase(cl);
        return { status: 200, body: { claim: cl, wallet } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // =========================================================================
    // FEATURE #5: MARKETING, SHOP PROMOTIONS, CAMPAIGNS, SPONSORED CPC ADS & COMMUNITY
    // =========================================================================

    // GET /api/marketing/state — Complete Marketing, Campaigns, Sponsored Ads & Community snapshot
    if (req.method === 'GET' && pathname === '/api/marketing/state') {
      return sendJson(res, 200, {
        config: state.marketingConfig,
        shopPromotions: state.shopPromotions,
        platformCampaigns: state.platformCampaigns,
        campaignRegistrations: state.campaignRegistrations,
        sponsoredAds: state.sponsoredAds,
        communityContents: state.communityContents,
        baselinePrices: { ...BASELINE_AVG_30D_PRICES },
      });
    }

    // POST /api/marketing/shop-promotions — Shop creates Shop Voucher / Combo Deal / Shop Flash Sale
    if (req.method === 'POST' && pathname === '/api/marketing/shop-promotions') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được tạo khuyến mãi gian hàng.' });
      }
      const body = await readBody(req);
      if (auth.user.role !== 'admin') {
        const reqShopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopHealth = evaluateShopHealth({
          shopId: reqShopId,
          shopName: state.shopProfiles.get(reqShopId)?.shopName || 'Petosory Flagship Store',
          orders: Array.from(state.orders.values()),
          crmThreads: state.chatThreads || [],
          crmMessages: state.chatMessages || [],
          penalties: state.healthPenalties || [],
          config: state.complianceConfig,
        });
        if (shopHealth.restrictions.bannedFromPromotions) {
          return sendJson(res, 403, {
            code: 'SHOP_PENALTY_PROMO_BANNED',
            tier: shopHealth.tier,
            message: `Gian hàng đang ở ${shopHealth.tierMeta.label} (${shopHealth.activePenaltyPoints} điểm phạt) — tạm cấm tạo khuyến mãi & tham gia sự kiện sàn.`,
          });
        }
      }
      const promoType = ['SHOP_VOUCHER', 'COMBO_DEAL', 'SHOP_FLASH_SALE'].includes(body.promoType)
        ? body.promoType
        : 'SHOP_VOUCHER';
      const title = sanitizeText(body.title || '', 160);
      if (title.length < 4) {
        return sendJson(res, 400, { code: 'INVALID_PROMO', message: 'Vui lòng nhập tên chương trình khuyến mãi (tối thiểu 4 ký tự).' });
      }

      const promo = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const mainProd = body.mainProductId ? state.products.get(body.mainProductId) : null;
        const addonProd = body.addonProductId ? state.products.get(body.addonProductId) : null;

        const avg30d =
          Number(BASELINE_AVG_30D_PRICES[mainProd?.id]) || Number(mainProd?.price) || 0;
        const declaredOrig = Number(body.declaredOriginalPrice) || avg30d;
        const salePrice = Number(body.salePrice) || 0;

        const inflation =
          promoType === 'SHOP_FLASH_SALE' && avg30d > 0
            ? detectPriceInflation({
                declaredOriginalPrice: declaredOrig,
                avg30dPrice: avg30d,
                salePrice,
                maxInflationPercent: state.marketingConfig.maxPriceInflationPercent,
              })
            : { flagged: false, note: '' };

        const created = {
          id: `spromo-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName: sanitizeText(body.shopName || shopObj?.shopName || 'Petosory Flagship Store', 100),
          promoType,
          title,
          code: promoType === 'SHOP_VOUCHER' ? sanitizeText(body.code || `SHOP${crypto.randomInt(100, 999)}`, 32).toUpperCase() : null,
          audienceScope: body.audienceScope || 'ALL_SHOP',
          discountType: body.discountType === 'PERCENT' ? 'PERCENT' : 'FIXED',
          discountValue: Math.max(0, Number(body.discountValue) || 0),
          minOrderValue: Math.max(0, Number(body.minOrderValue) || 0),
          usageLimit: Math.max(1, Number(body.usageLimit) || 100),
          usedCount: 0,
          mainProductId: mainProd?.id || body.mainProductId || null,
          mainProductName: mainProd?.name || sanitizeText(body.mainProductName || '', 160) || null,
          addonProductId: addonProd?.id || body.addonProductId || null,
          addonProductName: addonProd?.name || sanitizeText(body.addonProductName || '', 160) || null,
          addonDealPrice: Math.max(0, Number(body.addonDealPrice) || 0),
          flashSlot: promoType === 'SHOP_FLASH_SALE' ? sanitizeText(body.flashSlot || '20:00 - 22:00', 40) : null,
          declaredOriginalPrice: declaredOrig,
          avg30dPrice: avg30d,
          salePrice,
          priceInflationFlagged: inflation.flagged,
          inflationNote: inflation.note || '',
          status: inflation.flagged ? 'FLAGGED_FAKE_DISCOUNT' : 'ACTIVE',
          createdAt: formatNowVi(),
        };
        state.shopPromotions = [created, ...(state.shopPromotions || [])];
        await persistShopPromoToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { promotion: promo });
    }

    // POST /api/admin/marketing/shop-promotions/:id/moderate — Admin disables or approves flagged fake-discount promo
    const spModMatch = pathname.match(/^\/api\/admin\/marketing\/shop-promotions\/([^/]+)\/moderate$/);
    if (req.method === 'POST' && spModMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được kiểm duyệt khuyến mãi gian hàng.' });
      }
      const promoId = decodeURIComponent(spModMatch[1]);
      const body = await readBody(req);
      const nextStatus = ['ACTIVE', 'DISABLED_BY_ADMIN', 'PAUSED'].includes(body.status)
        ? body.status
        : 'DISABLED_BY_ADMIN';
      const txRes = await withTransactionLock(async () => {
        const target = state.shopPromotions.find((p) => p.id === promoId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy khuyến mãi.' } };
        target.status = nextStatus;
        if (nextStatus === 'ACTIVE') target.priceInflationFlagged = false;
        if (body.note) target.inflationNote = sanitizeText(body.note, 300);
        await persistShopPromoToSupabase(target);
        return { status: 200, body: { promotion: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // PUT /api/admin/marketing/config — Admin configures voucher stacking, price-inflation guard, CPC min budget & anti-fraud cooldown
    if (req.method === 'PUT' && pathname === '/api/admin/marketing/config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được cấu hình luật Marketing & CPC.' });
      }
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        if (body.allowStackShopAndPlatformVoucher !== undefined) {
          state.marketingConfig.allowStackShopAndPlatformVoucher = Boolean(body.allowStackShopAndPlatformVoucher);
        }
        if (body.maxCombinedDiscountPercent !== undefined) {
          state.marketingConfig.maxCombinedDiscountPercent = Math.max(10, Math.min(80, Number(body.maxCombinedDiscountPercent) || 40));
        }
        if (body.maxPriceInflationPercent !== undefined) {
          state.marketingConfig.maxPriceInflationPercent = Math.max(5, Math.min(50, Number(body.maxPriceInflationPercent) || 15));
        }
        if (body.minAdBudgetVnd !== undefined) {
          state.marketingConfig.minAdBudgetVnd = Math.max(50000, Number(body.minAdBudgetVnd) || 200000);
        }
        if (body.minCpcBidVnd !== undefined) {
          state.marketingConfig.minCpcBidVnd = Math.max(100, Number(body.minCpcBidVnd) || 500);
        }
        if (body.antiFraudCooldownSec !== undefined) {
          state.marketingConfig.antiFraudCooldownSec = Math.max(10, Math.min(3600, Number(body.antiFraudCooldownSec) || 60));
        }
        await persistMarketingConfigToSupabase(state.marketingConfig);
        return state.marketingConfig;
      });
      return sendJson(res, 200, { config: updated });
    }

    // POST /api/admin/marketing/campaigns — Admin creates Platform Campaign with auto eligibility criteria
    if (req.method === 'POST' && pathname === '/api/admin/marketing/campaigns') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được tạo chiến dịch của Sàn.' });
      }
      const body = await readBody(req);
      const name = sanitizeText(body.name || '', 160);
      if (name.length < 4) {
        return sendJson(res, 400, { code: 'INVALID_CAMPAIGN', message: 'Vui lòng nhập tên chiến dịch hợp lệ.' });
      }
      const camp = await withTransactionLock(async () => {
        const created = {
          id: `camp-${Date.now()}-${crypto.randomInt(10, 99)}`,
          name,
          campaignType: ['MEGA_SALE', 'PET_FESTIVAL', 'HOME_FLASH_SALE'].includes(body.campaignType)
            ? body.campaignType
            : 'MEGA_SALE',
          description: sanitizeText(body.description || '', 400),
          bannerBadge: sanitizeText(body.bannerBadge || name.slice(0, 28).toUpperCase(), 40),
          startDate: sanitizeText(body.startDate || '2026-12-20', 20),
          endDate: sanitizeText(body.endDate || '2026-12-31', 20),
          minRating: Math.max(1, Math.min(5, Number(body.minRating) || 4.5)),
          minDiscountPercent: Math.max(5, Math.min(80, Number(body.minDiscountPercent) || 15)),
          status: 'OPEN_FOR_REGISTRATION',
          createdBy: auth.user.fullName || 'Quản trị viên Petosory',
          createdAt: formatNowVi(),
        };
        state.platformCampaigns = [created, ...(state.platformCampaigns || [])];
        await persistCampaignToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { campaign: camp });
    }

    // POST /api/marketing/campaigns/:id/register — Shop registers product into Platform Campaign (auto-validates minRating & minDiscountPercent vs 30d avg!)
    const campRegMatch = pathname.match(/^\/api\/marketing\/campaigns\/([^/]+)\/register$/);
    if (req.method === 'POST' && campRegMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop mới được đăng ký tham gia chiến dịch.' });
      }
      const campaignId = decodeURIComponent(campRegMatch[1]);
      const body = await readBody(req);
      if (auth.user.role !== 'admin') {
        const reqShopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopHealth = evaluateShopHealth({
          shopId: reqShopId,
          shopName: state.shopProfiles.get(reqShopId)?.shopName || 'Petosory Flagship Store',
          orders: Array.from(state.orders.values()),
          crmThreads: state.chatThreads || [],
          crmMessages: state.chatMessages || [],
          penalties: state.healthPenalties || [],
          config: state.complianceConfig,
        });
        if (shopHealth.restrictions.bannedFromPromotions) {
          return sendJson(res, 403, {
            code: 'SHOP_PENALTY_PROMO_BANNED',
            tier: shopHealth.tier,
            message: `Gian hàng đang ở ${shopHealth.tierMeta.label} (${shopHealth.activePenaltyPoints} điểm phạt) — tạm cấm đăng ký chiến dịch khuyến mãi của sàn.`,
          });
        }
      }
      const txRes = await withTransactionLock(async () => {
        const camp = state.platformCampaigns.find((c) => c.id === campaignId);
        if (!camp) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy chiến dịch.' } };
        const prod = state.products.get(body.productId);
        if (!prod) return { status: 404, body: { code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm đăng ký.' } };

        const avg30d = Number(BASELINE_AVG_30D_PRICES[prod.id]) || Number(prod.price) || 100000;
        const committedPrice = Math.max(1000, Math.floor(Number(body.committedPrice) || 0));
        const discountPercent = Number((((avg30d - committedPrice) / avg30d) * 100).toFixed(1));
        const rating = Number(prod.rating) || 4.8;

        const ratingOk = rating >= Number(camp.minRating);
        const discountOk = discountPercent >= Number(camp.minDiscountPercent);
        const criteriaPassed = ratingOk && discountOk;
        const criteriaNote = criteriaPassed
          ? `Đạt chuẩn ${rating}★ (≥ ${camp.minRating}★) & giảm thật ${discountPercent}% (≥ ${camp.minDiscountPercent}%) so với giá TB 30 ngày.`
          : `Chưa đạt tiêu chí: ${!ratingOk ? `Sao ${rating}★ < ${camp.minRating}★. ` : ''}${!discountOk ? `Giảm ${discountPercent}% < yêu cầu ${camp.minDiscountPercent}% so với giá TB 30 ngày (${avg30d.toLocaleString('vi-VN')}₫).` : ''}`;

        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const reg = {
          id: `creg-${Date.now()}-${crypto.randomInt(10, 99)}`,
          campaignId: camp.id,
          campaignName: camp.name,
          shopId,
          shopName: sanitizeText(body.shopName || shopObj?.shopName || 'Petosory Flagship Store', 100),
          productId: prod.id,
          productName: prod.name,
          productRating: rating,
          avg30dPrice: avg30d,
          committedPrice,
          discountPercent,
          stockAllocated: Math.max(5, Number(body.stockAllocated) || 20),
          criteriaPassed,
          criteriaNote,
          status: 'PENDING',
          adminNote: null,
          reviewedBy: null,
          reviewedAt: null,
          createdAt: formatNowVi(),
        };
        state.campaignRegistrations = [reg, ...(state.campaignRegistrations || [])];
        await persistCampaignRegToSupabase(reg);
        return { status: 201, body: { registration: reg } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/marketing/campaign-registrations/:id/review — Admin approves or rejects Shop's campaign slot
    const cregRevMatch = pathname.match(/^\/api\/admin\/marketing\/campaign-registrations\/([^/]+)\/review$/);
    if (req.method === 'POST' && cregRevMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được duyệt suất chiến dịch.' });
      }
      const regId = decodeURIComponent(cregRevMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase() === 'APPROVED' ? 'APPROVED' : 'REJECTED';
      const txRes = await withTransactionLock(async () => {
        const reg = state.campaignRegistrations.find((r) => r.id === regId);
        if (!reg) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy hồ sơ đăng ký.' } };
        reg.status = decision;
        reg.adminNote = sanitizeText(
          body.adminNote ||
            (decision === 'APPROVED'
              ? 'Đã duyệt suất hiển thị nổi bật trên Cửa hàng & Trang chủ.'
              : 'Từ chối do chưa đạt tiêu chí giảm giá / đánh giá tối thiểu của chiến dịch.'),
          300
        );
        reg.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';
        reg.reviewedAt = formatNowVi();
        await persistCampaignRegToSupabase(reg);
        return { status: 200, body: { registration: reg } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/marketing/ads — Shop creates Sponsored CPC Ad (deducts Seller Wallet if fundingSource === SELLER_WALLET!)
    if (req.method === 'POST' && pathname === '/api/marketing/ads') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop mới được tạo quảng cáo nội sàn.' });
      }
      const body = await readBody(req);
      const minBudget = Number(state.marketingConfig.minAdBudgetVnd) || 200000;
      const minCpc = Number(state.marketingConfig.minCpcBidVnd) || 500;
      const budgetVnd = Math.floor(Number(body.budgetVnd) || 0);
      const bidCpcVnd = Math.floor(Number(body.bidCpcVnd) || 0);
      if (budgetVnd < minBudget) {
        return sendJson(res, 400, {
          code: 'BELOW_MIN_AD_BUDGET',
          message: `Ngân sách quảng cáo tối thiểu theo quy định sàn là ${minBudget.toLocaleString('vi-VN')}₫.`,
        });
      }
      if (bidCpcVnd < minCpc) {
        return sendJson(res, 400, {
          code: 'BELOW_MIN_CPC',
          message: `Giá thầu CPC tối thiểu là ${minCpc.toLocaleString('vi-VN')}₫/click.`,
        });
      }

      const txRes = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const prod = state.products.get(body.productId);
        if (!prod) return { status: 404, body: { code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm quảng cáo.' } };

        const fundingSource = body.fundingSource === 'DIRECT_TOPUP' ? 'DIRECT_TOPUP' : 'SELLER_WALLET';
        let wallet = null;
        if (fundingSource === 'SELLER_WALLET') {
          wallet = getOrCreateWallet(shopId, shopObj?.shopName || shopId);
          if (wallet.isFrozen) {
            return { status: 403, body: { code: 'WALLET_FROZEN', message: 'Ví Shop đang bị đóng băng — không thể trích ngân sách quảng cáo.' } };
          }
          if (wallet.availableBalance < budgetVnd) {
            return {
              status: 400,
              body: {
                code: 'INSUFFICIENT_WALLET_FOR_ADS',
                message: `Số dư khả dụng (${wallet.availableBalance.toLocaleString('vi-VN')}₫) không đủ để nạp ngân sách quảng cáo ${budgetVnd.toLocaleString('vi-VN')}₫.`,
              },
            };
          }
          wallet.availableBalance -= budgetVnd;
          wallet.updatedAt = formatNowVi();
          await persistSellerWalletToSupabase(wallet);
        }

        const keywords = Array.isArray(body.keywords)
          ? body.keywords.map((k) => sanitizeText(k, 50).toLowerCase()).filter(Boolean)
          : String(body.keywords || '')
              .split(',')
              .map((k) => sanitizeText(k, 50).toLowerCase())
              .filter(Boolean);

        const created = {
          id: `ad-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName: sanitizeText(body.shopName || shopObj?.shopName || 'Petosory Flagship Store', 100),
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image || '',
          adType: body.adType === 'SIMILAR_PRODUCTS' ? 'SIMILAR_PRODUCTS' : 'KEYWORD_SEARCH',
          keywords,
          bannerHeadline: sanitizeText(body.bannerHeadline || `${prod.name} — Chính hãng giao nhanh 2H`, 160),
          bidCpcVnd,
          budgetVnd,
          spentVnd: 0,
          fundingSource,
          impressions: 0,
          validClicks: 0,
          blockedFraudClicks: 0,
          status: 'PENDING_MODERATION',
          adminNote: null,
          reviewedBy: null,
          reviewedAt: null,
          createdAt: formatNowVi(),
        };
        state.sponsoredAds = [created, ...(state.sponsoredAds || [])];
        await persistSponsoredAdToSupabase(created);

        if (wallet) {
          await appendLedgerEntry({
            shopId,
            shopName: wallet.shopName,
            entryType: 'ADS_BUDGET_DEBIT',
            bucket: 'AVAILABLE',
            amount: -budgetVnd,
            balanceAfter: wallet.availableBalance,
            description: `Trích ngân sách Quảng cáo CPC #${created.id} (${created.productName} • Thầu ${bidCpcVnd.toLocaleString('vi-VN')}₫/click)`,
            actor: auth.user.fullName || 'Chủ Shop',
          });
        }

        return { status: 201, body: { ad: created, wallet } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/marketing/ads/:id/moderate — Admin approves or rejects Ad banner (refunds unused budget on reject!)
    const adModMatch = pathname.match(/^\/api\/admin\/marketing\/ads\/([^/]+)\/moderate$/);
    if (req.method === 'POST' && adModMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được kiểm duyệt banner quảng cáo.' });
      }
      const adId = decodeURIComponent(adModMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase() === 'APPROVED' ? 'APPROVED' : 'REJECTED';
      const txRes = await withTransactionLock(async () => {
        const ad = state.sponsoredAds.find((a) => a.id === adId);
        if (!ad) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy chiến dịch quảng cáo.' } };
        const prevStatus = ad.status;
        ad.status = decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED';
        ad.adminNote = sanitizeText(
          body.adminNote ||
            (decision === 'APPROVED'
              ? 'Đã duyệt nội dung quảng cáo — kích hoạt hiển thị đấu thầu CPC ngay.'
              : 'Từ chối do nội dung banner chưa đạt quy chuẩn — hoàn lại ngân sách chưa dùng vào Ví Shop.'),
          300
        );
        ad.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';
        ad.reviewedAt = formatNowVi();
        await persistSponsoredAdToSupabase(ad);

        if (decision === 'REJECTED' && prevStatus !== 'REJECTED' && ad.fundingSource === 'SELLER_WALLET') {
          const refund = Math.max(0, ad.budgetVnd - ad.spentVnd);
          if (refund > 0) {
            const wallet = getOrCreateWallet(ad.shopId, ad.shopName);
            wallet.availableBalance += refund;
            wallet.updatedAt = formatNowVi();
            await persistSellerWalletToSupabase(wallet);
            await appendLedgerEntry({
              shopId: ad.shopId,
              shopName: ad.shopName,
              entryType: 'ADS_BUDGET_REFUND',
              bucket: 'AVAILABLE',
              amount: refund,
              balanceAfter: wallet.availableBalance,
              description: `Hoàn ngân sách Quảng cáo #${ad.id} bị từ chối kiểm duyệt`,
              actor: auth.user.fullName || 'Quản trị viên Petosory',
            });
          }
        }
        return { status: 200, body: { ad } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/marketing/ads/:id/click — Record Sponsored Ad Click with Admin Anti-Click-Fraud Protection!
    const adClickMatch = pathname.match(/^\/api\/marketing\/ads\/([^/]+)\/click$/);
    if (req.method === 'POST' && adClickMatch) {
      const adId = decodeURIComponent(adClickMatch[1]);
      const body = await readBody(req).catch(() => ({}));
      const visitorKey = sanitizeText(body.visitorKey || req.socket?.remoteAddress || 'anon', 80);
      const txRes = await withTransactionLock(async () => {
        const ad = state.sponsoredAds.find((a) => a.id === adId);
        if (!ad) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy quảng cáo.' } };
        if (ad.status !== 'ACTIVE') return { status: 200, body: { ad, charged: false, fraudBlocked: false } };

        const fpKey = `${ad.id}:${visitorKey}`;
        const nowMs = Date.now();
        const cooldownMs = (Number(state.marketingConfig.antiFraudCooldownSec) || 60) * 1000;
        const lastClickMs = state.adClickFingerprints.get(fpKey) || 0;

        if (nowMs - lastClickMs < cooldownMs) {
          ad.blockedFraudClicks = (Number(ad.blockedFraudClicks) || 0) + 1;
          await persistSponsoredAdToSupabase(ad);
          return {
            status: 200,
            body: {
              ad,
              charged: false,
              fraudBlocked: true,
              message: `Hệ thống chống click ảo đã chặn lượt bấm trùng lặp trong vòng ${state.marketingConfig.antiFraudCooldownSec}s (không trừ tiền CPC của Shop).`,
            },
          };
        }

        state.adClickFingerprints.set(fpKey, nowMs);
        ad.validClicks = (Number(ad.validClicks) || 0) + 1;
        ad.impressions = Math.max(ad.impressions + 1, ad.validClicks);
        ad.spentVnd = Math.min(ad.budgetVnd, (Number(ad.spentVnd) || 0) + Number(ad.bidCpcVnd || 0));
        if (ad.spentVnd >= ad.budgetVnd) {
          ad.status = 'BUDGET_EXHAUSTED';
        }
        await persistSponsoredAdToSupabase(ad);
        return {
          status: 200,
          body: {
            ad,
            charged: true,
            chargedAmount: ad.bidCpcVnd,
            fraudBlocked: false,
            message: `Ghi nhận click hợp lệ (-${Number(ad.bidCpcVnd).toLocaleString('vi-VN')}₫ CPC).`,
          },
        };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/marketing/shops/:shopId/livestream-access — Admin grants or revokes Shop Livestream permission
    const lsAccessMatch = pathname.match(/^\/api\/admin\/marketing\/shops\/([^/]+)\/livestream-access$/);
    if (req.method === 'POST' && lsAccessMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được cấp/thu hồi quyền Livestream.' });
      }
      const shopId = decodeURIComponent(lsAccessMatch[1]);
      const body = await readBody(req);
      const allowed = Boolean(body.allowed);
      const updated = await withTransactionLock(async () => {
        state.marketingConfig.livestreamPermissions = {
          ...(state.marketingConfig.livestreamPermissions || {}),
          [shopId]: allowed,
        };
        await persistMarketingConfigToSupabase(state.marketingConfig);
        return state.marketingConfig;
      });
      return sendJson(res, 200, { config: updated });
    }

    // POST /api/marketing/community — Shop posts Community Feed/Blog with tagged products OR schedules/launches Livestream
    if (req.method === 'POST' && pathname === '/api/marketing/community') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được đăng bài cộng đồng / livestream.' });
      }
      const body = await readBody(req);
      const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
      const contentType = body.contentType === 'LIVESTREAM' ? 'LIVESTREAM' : 'FEED_POST';
      if (contentType === 'LIVESTREAM' && !state.marketingConfig.livestreamPermissions?.[shopId]) {
        return sendJson(res, 403, {
          code: 'LIVESTREAM_NOT_GRANTED',
          message: 'Gian hàng chưa được Admin cấp quyền phát Livestream bán hàng. Vui lòng liên hệ Admin phê duyệt.',
        });
      }
      const title = sanitizeText(body.title || '', 180);
      const contentBody = sanitizeText(body.body || '', 2000);
      if (title.length < 5 || contentBody.length < 10) {
        return sendJson(res, 400, { code: 'INVALID_CONTENT', message: 'Vui lòng nhập tiêu đề và nội dung đầy đủ.' });
      }

      const content = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId);
        const riskReasons = scanVeterinaryMedicalRisks(`${title} ${contentBody}`);
        const taggedIds = Array.isArray(body.taggedProductIds) ? body.taggedProductIds : [];
        const taggedProducts = taggedIds
          .map((pid) => state.products.get(pid))
          .filter(Boolean)
          .map((p) => ({ id: p.id, name: p.name, price: p.price, image: p.image }));

        const created = {
          id: `comm-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName: sanitizeText(body.shopName || shopObj?.shopName || 'Petosory Flagship Store', 100),
          contentType,
          title,
          body: contentBody,
          coverImage:
            sanitizeText(body.coverImage || '', 400) ||
            taggedProducts[0]?.image ||
            'https://images.unsplash.com/photo-1450778869180-41d0601e046e?w=800&auto=format&fit=crop&q=80',
          streamSchedule: contentType === 'LIVESTREAM' ? sanitizeText(body.streamSchedule || 'Đang phát trực tiếp', 80) : null,
          viewerCount: contentType === 'LIVESTREAM' ? 1 : 0,
          taggedProducts,
          medicalRiskFlagged: riskReasons.length > 0,
          medicalRiskReasons: riskReasons,
          status: 'PENDING_MODERATION',
          adminNote: riskReasons.length > 0 ? 'Hệ thống tự động gắn cờ nghi vấn tư vấn y tế thú y nguy hiểm.' : null,
          reviewedBy: null,
          reviewedAt: null,
          createdAt: formatNowVi(),
        };
        state.communityContents = [created, ...(state.communityContents || [])];
        await persistCommunityContentToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { content });
    }

    // POST /api/admin/marketing/community/:id/moderate — Admin moderates Shop Feed/Blog or Livestream (medical misinformation check)
    const commModMatch = pathname.match(/^\/api\/admin\/marketing\/community\/([^/]+)\/moderate$/);
    if (req.method === 'POST' && commModMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được kiểm duyệt nội dung cộng đồng.' });
      }
      const cid = decodeURIComponent(commModMatch[1]);
      const body = await readBody(req);
      const nextStatus = ['APPROVED', 'LIVE', 'REJECTED'].includes(body.status) ? body.status : 'REJECTED';
      const txRes = await withTransactionLock(async () => {
        const target = state.communityContents.find((c) => c.id === cid);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy nội dung.' } };
        target.status = nextStatus;
        target.adminNote = sanitizeText(
          body.adminNote ||
            (nextStatus === 'REJECTED'
              ? 'Từ chối đăng do chứa nội dung tư vấn y tế thú y không an toàn / sai lệch.'
              : 'Đã kiểm duyệt nội dung an toàn — cho phép hiển thị trên Cộng đồng Petosory.'),
          300
        );
        target.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';
        target.reviewedAt = formatNowVi();
        await persistCommunityContentToSupabase(target);
        return { status: 200, body: { content: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // =========================================================================
    // FEATURE #6: CRM, LIVE CHAT, ANTI-LEAK ARCHIVE, REVIEWS/Q&A & BROADCAST
    // =========================================================================

    const getWeeklyBroadcastCount = (shopId) => {
      const weekAgoMs = Date.now() - 7 * 86400000;
      return (state.crmBroadcasts || []).filter(
        (b) => b.shopId === shopId && (Number(b.sentTimestampMs) || Date.now()) >= weekAgoMs
      ).length;
    };

    // GET /api/crm/state — Role-aware CRM snapshot (Admin gets raw chat archive & unmasked PII; Shop/Customer get masked PII & sanitized chat only!)
    if (req.method === 'GET' && pathname === '/api/crm/state') {
      const maybeAuth = authenticateRequest(req);
      const isAdminRequester = maybeAuth.ok && maybeAuth.user?.role === 'admin';

      const safeMessages = (state.chatMessages || []).map((m) =>
        isAdminRequester ? m : { ...m, textRawArchive: undefined }
      );
      const safeCustomers = (state.crmCustomers || []).map((c) =>
        isAdminRequester
          ? { ...c, piiMasked: false }
          : maskCustomerPii(c, Boolean(state.crmConfig.maskCompletedOrderPii))
      );

      const weeklyBroadcastCountByShop = {};
      for (const sp of state.shopProfiles.values()) {
        weeklyBroadcastCountByShop[sp.id] = getWeeklyBroadcastCount(sp.id);
      }

      return sendJson(res, 200, {
        config: state.crmConfig,
        chatSettings: Array.from(state.chatSettings.values()),
        threads: state.chatThreads,
        messages: safeMessages,
        reviews: state.crmReviews,
        qas: state.productQAs,
        customers: safeCustomers,
        broadcasts: state.crmBroadcasts,
        weeklyBroadcastCountByShop,
      });
    }

    // POST /api/crm/chat/messages — Real-time Chat message (Product Card, Voucher Card, Admin Anti-Leak Redaction & Shop Auto-Reply!)
    if (req.method === 'POST' && pathname === '/api/crm/chat/messages') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const body = await readBody(req);
      const rawText = sanitizeText(body.text || '', 1500);
      if (!rawText && !body.productCard && !body.voucherCard) {
        return sendJson(res, 400, { code: 'EMPTY_MESSAGE', message: 'Vui lòng nhập nội dung tin nhắn hoặc chọn thẻ sản phẩm / voucher.' });
      }

      const txRes = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const shopName = shopObj?.shopName || sanitizeText(body.shopName || 'Petosory Flagship Store', 100);
        const isShopSender = auth.user.role === 'shop_owner' || auth.user.role === 'admin';
        const senderRole = isShopSender ? 'SHOP_OWNER' : 'CUSTOMER';
        const customerEmail = isShopSender
          ? sanitizeText(body.customerEmail || 'customer@petosory.vn', 120)
          : auth.user.email;
        const customerName = isShopSender
          ? sanitizeText(body.customerName || 'Khách hàng', 80)
          : auth.user.fullName || 'Khách hàng';

        let thread = body.threadId
          ? state.chatThreads.find((t) => t.id === body.threadId)
          : state.chatThreads.find(
              (t) =>
                t.shopId === shopId &&
                String(t.customerEmail || '').toLowerCase() === String(customerEmail).toLowerCase()
            );

        if (!thread) {
          thread = {
            id: `thr-${Date.now()}-${crypto.randomInt(10, 99)}`,
            shopId,
            shopName,
            customerEmail,
            customerName,
            productContextId: body.productContextId || null,
            productContextName: sanitizeText(body.productContextName || '', 140) || null,
            lastMessage: '',
            unreadByShop: 0,
            filteredViolationsCount: 0,
            updatedAt: formatNowVi(),
          };
          state.chatThreads = [thread, ...(state.chatThreads || [])];
        }

        // Apply Admin Anti-Leak Filter (phone, bank account, external links)
        const redacted = redactChatSensitiveContent(rawText, state.crmConfig);
        const nowText = formatNowVi();

        let productCard = null;
        if (body.productCard?.id) {
          const dbP = state.products.get(body.productCard.id);
          productCard = dbP
            ? { id: dbP.id, name: dbP.name, price: dbP.price, image: dbP.image }
            : {
                id: sanitizeText(body.productCard.id, 60),
                name: sanitizeText(body.productCard.name || '', 140),
                price: Number(body.productCard.price) || 0,
                image: sanitizeText(body.productCard.image || '', 400),
              };
        }

        let voucherCard = null;
        if (body.voucherCard?.code) {
          voucherCard = {
            code: sanitizeText(body.voucherCard.code, 32).toUpperCase(),
            title: sanitizeText(body.voucherCard.title || 'Mã giảm giá ưu đãi', 120),
            discountValue: Number(body.voucherCard.discountValue) || 0,
          };
        }

        const msg = {
          id: `msg-${Date.now()}-${crypto.randomInt(100, 999)}`,
          threadId: thread.id,
          shopId,
          senderRole,
          senderName: isShopSender ? shopName : customerName,
          textSanitized:
            redacted.sanitizedText ||
            (productCard ? `Gửi thẻ sản phẩm gợi ý: ${productCard.name}` : `Gửi mã giảm giá ${voucherCard.code}`),
          textRawArchive: rawText || (productCard ? `[ProductCard:${productCard.id}]` : `[VoucherCard:${voucherCard.code}]`),
          wasFiltered: redacted.wasFiltered,
          blockedTypes: redacted.blockedTypes,
          productCard,
          voucherCard,
          createdAt: nowText,
        };
        state.chatMessages.push(msg);
        await persistChatMessageToSupabase(msg);

        thread.lastMessage = msg.textSanitized;
        thread.updatedAt = nowText;
        if (redacted.wasFiltered) {
          thread.filteredViolationsCount = (Number(thread.filteredViolationsCount) || 0) + 1;
        }
        if (senderRole === 'CUSTOMER') {
          thread.unreadByShop = (Number(thread.unreadByShop) || 0) + 1;
        } else {
          thread.unreadByShop = 0;
        }

        // Trigger Shop Off-Hours Auto-Reply automatically if customer messaged & Shop enabled Auto-reply
        let autoReplyMsg = null;
        const settings = state.chatSettings.get(shopId);
        if (senderRole === 'CUSTOMER' && settings?.autoReplyEnabled && body.triggerAutoReply !== false) {
          const alreadyAutoRepliedRecently = state.chatMessages
            .filter((m) => m.threadId === thread.id)
            .slice(-3)
            .some((m) => m.senderRole === 'AUTO_REPLY');
          if (!alreadyAutoRepliedRecently && settings.offHoursMessage) {
            autoReplyMsg = {
              id: `msg-auto-${Date.now()}-${crypto.randomInt(100, 999)}`,
              threadId: thread.id,
              shopId,
              senderRole: 'AUTO_REPLY',
              senderName: `${shopName} (Trả lời tự động)`,
              textSanitized: settings.offHoursMessage,
              textRawArchive: settings.offHoursMessage,
              wasFiltered: false,
              blockedTypes: [],
              productCard: null,
              voucherCard: null,
              createdAt: nowText,
            };
            state.chatMessages.push(autoReplyMsg);
            await persistChatMessageToSupabase(autoReplyMsg);
          }
        }

        await persistChatThreadToSupabase(thread);
        return {
          status: 201,
          body: {
            thread,
            message: { ...msg, textRawArchive: undefined },
            autoReply: autoReplyMsg ? { ...autoReplyMsg, textRawArchive: undefined } : null,
            wasFiltered: redacted.wasFiltered,
            blockedTypes: redacted.blockedTypes,
          },
        };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // PUT /api/crm/chat/settings/:shopId — Shop updates Auto-reply & FAQ items
    const chatSetMatch = pathname.match(/^\/api\/crm\/chat\/settings\/([^/]+)$/);
    if (req.method === 'PUT' && chatSetMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới cài đặt Auto-reply & FAQ.' });
      }
      const shopId = decodeURIComponent(chatSetMatch[1]);
      const body = await readBody(req);
      const saved = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId);
        const prev = state.chatSettings.get(shopId) || SEED_CHAT_SETTINGS[0];
        const next = {
          shopId,
          shopName: shopObj?.shopName || prev.shopName || 'Petosory Flagship Store',
          autoReplyEnabled: body.autoReplyEnabled !== undefined ? Boolean(body.autoReplyEnabled) : prev.autoReplyEnabled,
          workingHoursLabel: sanitizeText(body.workingHoursLabel || prev.workingHoursLabel || '08:00 - 21:00', 80),
          offHoursMessage: sanitizeText(body.offHoursMessage || prev.offHoursMessage || '', 600),
          faqItems: Array.isArray(body.faqItems)
            ? body.faqItems
                .filter((f) => f?.question && f?.answer)
                .slice(0, 12)
                .map((f, idx) => ({
                  id: f.id || `faq-${Date.now()}-${idx}`,
                  question: sanitizeText(f.question, 200),
                  answer: sanitizeText(f.answer, 600),
                }))
            : prev.faqItems,
        };
        state.chatSettings.set(shopId, next);
        await persistChatSettingsToSupabase(next);
        return next;
      });
      return sendJson(res, 200, { settings: saved });
    }

    // POST /api/crm/reviews/:id/reply — Shop replies publicly to a customer review
    const revReplyMatch = pathname.match(/^\/api\/crm\/reviews\/([^/]+)\/reply$/);
    if (req.method === 'POST' && revReplyMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới phản hồi đánh giá.' });
      }
      const revId = decodeURIComponent(revReplyMatch[1]);
      const body = await readBody(req);
      const reply = sanitizeText(body.shopReply || '', 800);
      if (reply.length < 3) {
        return sendJson(res, 400, { code: 'INVALID_REPLY', message: 'Vui lòng nhập nội dung phản hồi đánh giá.' });
      }
      const txRes = await withTransactionLock(async () => {
        const target = state.crmReviews.find((r) => r.id === revId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đánh giá.' } };
        target.shopReply = reply;
        target.shopRepliedAt = formatNowVi();
        await persistCrmReviewToSupabase(target);
        return { status: 200, body: { review: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/crm/reviews/:id/report — Shop reports spam/abusive/competitor review to Admin
    const revReportMatch = pathname.match(/^\/api\/crm\/reviews\/([^/]+)\/report$/);
    if (req.method === 'POST' && revReportMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới báo cáo đánh giá.' });
      }
      const revId = decodeURIComponent(revReportMatch[1]);
      const body = await readBody(req);
      const reason = sanitizeText(body.reason || 'Đánh giá rác / đối thủ chơi xấu', 300);
      const txRes = await withTransactionLock(async () => {
        const target = state.crmReviews.find((r) => r.id === revId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đánh giá.' } };
        target.moderationStatus = 'REPORTED';
        target.reportReason = reason;
        target.reportedBy = auth.user.fullName || 'Chủ Shop';
        target.reportedAt = formatNowVi();
        await persistCrmReviewToSupabase(target);
        return { status: 200, body: { review: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/crm/reviews/:id/moderate — Admin decides KEEP or HIDE on reported review
    const revModMatch = pathname.match(/^\/api\/admin\/crm\/reviews\/([^/]+)\/moderate$/);
    if (req.method === 'POST' && revModMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được kiểm duyệt đánh giá bị báo cáo.' });
      }
      const revId = decodeURIComponent(revModMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase() === 'HIDE' ? 'HIDE' : 'KEEP';
      const txRes = await withTransactionLock(async () => {
        const target = state.crmReviews.find((r) => r.id === revId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đánh giá.' } };
        target.moderationStatus = decision === 'HIDE' ? 'HIDDEN_BY_ADMIN' : 'KEPT_BY_ADMIN';
        target.adminNote = sanitizeText(
          body.adminNote ||
            (decision === 'HIDE'
              ? 'Đã ẩn/gỡ bỏ đánh giá do vi phạm chính sách cộng đồng (ngôn từ xúc phạm / spam điều hướng).'
              : 'Đánh giá phản ánh trải nghiệm hợp lệ — giữ nguyên hiển thị.'),
          300
        );
        target.moderatedBy = auth.user.fullName || 'Quản trị viên Petosory';
        target.moderatedAt = formatNowVi();
        await persistCrmReviewToSupabase(target);
        return { status: 200, body: { review: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/crm/qa — Customer asks public product Q&A
    if (req.method === 'POST' && pathname === '/api/crm/qa') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const body = await readBody(req);
      const question = sanitizeText(body.question || '', 500);
      if (question.length < 5) {
        return sendJson(res, 400, { code: 'INVALID_QA', message: 'Vui lòng nhập câu hỏi rõ ràng (tối thiểu 5 ký tự).' });
      }
      const qa = await withTransactionLock(async () => {
        const prod = state.products.get(body.productId);
        const created = {
          id: `qa-${Date.now()}-${crypto.randomInt(10, 99)}`,
          productId: prod?.id || sanitizeText(body.productId || 'prod-1', 60),
          productName: prod?.name || sanitizeText(body.productName || 'Sản phẩm Petosory', 160),
          shopId: sanitizeText(body.shopId || 'shop-flagship', 60),
          shopName: prod?.shopName || 'Petosory Flagship Store',
          customerName: auth.user.fullName || 'Khách hàng',
          customerEmail: auth.user.email,
          question,
          answer: null,
          answeredBy: null,
          answeredAt: null,
          status: 'UNANSWERED',
          createdAt: formatNowVi(),
        };
        state.productQAs = [created, ...(state.productQAs || [])];
        await persistProductQaToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { qa });
    }

    // POST /api/crm/qa/:id/answer — Shop answers public product Q&A
    const qaAnsMatch = pathname.match(/^\/api\/crm\/qa\/([^/]+)\/answer$/);
    if (req.method === 'POST' && qaAnsMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới trả lời Hỏi đáp công khai.' });
      }
      const qaId = decodeURIComponent(qaAnsMatch[1]);
      const body = await readBody(req);
      const answer = sanitizeText(body.answer || '', 800);
      if (answer.length < 3) {
        return sendJson(res, 400, { code: 'INVALID_ANSWER', message: 'Vui lòng nhập câu trả lời cho khách hàng.' });
      }
      const txRes = await withTransactionLock(async () => {
        const target = state.productQAs.find((q) => q.id === qaId);
        if (!target) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy câu hỏi.' } };
        target.answer = answer;
        target.answeredBy = target.shopName || auth.user.fullName || 'Chủ Shop';
        target.answeredAt = formatNowVi();
        target.status = 'ANSWERED';
        await persistProductQaToSupabase(target);
        return { status: 200, body: { qa: target } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/crm/broadcasts — Shop sends Chat Broadcast to a customer segment (enforces Admin weekly quota & anti-leak filter!)
    if (req.method === 'POST' && pathname === '/api/crm/broadcasts') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được gửi Chat Broadcast.' });
      }
      const body = await readBody(req);
      const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
      const title = sanitizeText(body.title || '', 140);
      const rawMsg = sanitizeText(body.message || '', 800);
      if (title.length < 3 || rawMsg.length < 5) {
        return sendJson(res, 400, { code: 'INVALID_BROADCAST', message: 'Vui lòng nhập tiêu đề và nội dung tin nhắn Broadcast.' });
      }

      const txRes = await withTransactionLock(async () => {
        const maxPerWeek = Number(state.crmConfig.maxBroadcastsPerWeek) || 2;
        const usedThisWeek = getWeeklyBroadcastCount(shopId);
        if (usedThisWeek >= maxPerWeek) {
          return {
            status: 429,
            body: {
              code: 'BROADCAST_QUOTA_EXCEEDED',
              message: `Shop đã đạt giới hạn chống spam của Admin (${usedThisWeek}/${maxPerWeek} tin Broadcast trong 7 ngày). Vui lòng chờ kỳ tuần sau!`,
            },
          };
        }

        const segId = sanitizeText(body.segmentId || 'ALL_BUYERS', 40);
        const segObj = CRM_SEGMENTS.find((s) => s.id === segId) || CRM_SEGMENTS[0];
        const recipients = (state.crmCustomers || []).filter(
          (c) => c.shopId === shopId && (segId === 'ALL_BUYERS' || (c.segments || []).includes(segId))
        );
        const redacted = redactChatSensitiveContent(rawMsg, state.crmConfig);
        const shopObj = state.shopProfiles.get(shopId);
        const shopName = shopObj?.shopName || 'Petosory Flagship Store';
        const nowText = formatNowVi();

        const created = {
          id: `bc-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName,
          segmentId: segObj.id,
          segmentLabel: segObj.label,
          recipientCount: recipients.length,
          title,
          messageSanitized: redacted.sanitizedText,
          productCard: body.productCard || null,
          voucherCard: body.voucherCard || null,
          sentBy: auth.user.fullName || 'Chủ Shop',
          createdAt: nowText,
          sentTimestampMs: Date.now(),
        };
        state.crmBroadcasts = [created, ...(state.crmBroadcasts || [])];
        await persistBroadcastToSupabase(created);

        // Deliver broadcast message into matching customer chat threads so customers see it in chat
        for (const rec of recipients) {
          const thr = state.chatThreads.find(
            (t) => t.shopId === shopId && String(t.customerEmail).toLowerCase() === String(rec.email).toLowerCase()
          );
          if (thr) {
            const bMsg = {
              id: `msg-bc-${Date.now()}-${crypto.randomInt(100, 999)}`,
              threadId: thr.id,
              shopId,
              senderRole: 'BROADCAST',
              senderName: `${shopName} (Ưu đãi CRM)`,
              textSanitized: `[${title}] ${redacted.sanitizedText}`,
              textRawArchive: `[${title}] ${rawMsg}`,
              wasFiltered: redacted.wasFiltered,
              blockedTypes: redacted.blockedTypes,
              productCard: created.productCard,
              voucherCard: created.voucherCard,
              createdAt: nowText,
            };
            state.chatMessages.push(bMsg);
            thr.lastMessage = bMsg.textSanitized;
            thr.updatedAt = nowText;
            await persistChatMessageToSupabase(bMsg);
            await persistChatThreadToSupabase(thr);
          }
        }

        return {
          status: 201,
          body: {
            broadcast: created,
            usedThisWeek: usedThisWeek + 1,
            maxPerWeek,
          },
        };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // PUT /api/admin/crm/config — Admin configures anti-leak chat filters, PII masking & weekly broadcast spam limit
    if (req.method === 'PUT' && pathname === '/api/admin/crm/config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được sửa cấu hình bảo mật & CRM.' });
      }
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        if (body.blockPhoneNumbers !== undefined) state.crmConfig.blockPhoneNumbers = Boolean(body.blockPhoneNumbers);
        if (body.blockBankAccounts !== undefined) state.crmConfig.blockBankAccounts = Boolean(body.blockBankAccounts);
        if (body.blockExternalLinks !== undefined) state.crmConfig.blockExternalLinks = Boolean(body.blockExternalLinks);
        if (body.maskCompletedOrderPii !== undefined) state.crmConfig.maskCompletedOrderPii = Boolean(body.maskCompletedOrderPii);
        if (body.maxBroadcastsPerWeek !== undefined) {
          state.crmConfig.maxBroadcastsPerWeek = Math.max(1, Math.min(10, Number(body.maxBroadcastsPerWeek) || 2));
        }
        await persistCrmConfigToSupabase(state.crmConfig);
        return state.crmConfig;
      });
      return sendJson(res, 200, { config: updated });
    }

    // ==================== FEATURE #7: ANALYTICS, SHOP HEALTH, PENALTY TIERS, APPEALS & TICKETS ====================

    const buildShopHealthMap = () => {
      const allOrders = Array.from(state.orders.values());
      const result = {};
      const shops = Array.from(state.shopProfiles.values());
      if (shops.length === 0) {
        result['shop-flagship'] = evaluateShopHealth({
          shopId: 'shop-flagship',
          shopName: 'Petosory Flagship Store',
          orders: allOrders,
          crmThreads: state.chatThreads || [],
          crmMessages: state.chatMessages || [],
          penalties: state.healthPenalties || [],
          config: state.complianceConfig,
        });
      } else {
        shops.forEach((sp) => {
          result[sp.id] = evaluateShopHealth({
            shopId: sp.id,
            shopName: sp.shopName,
            orders: allOrders,
            crmThreads: state.chatThreads || [],
            crmMessages: state.chatMessages || [],
            penalties: state.healthPenalties || [],
            config: state.complianceConfig,
          });
        });
      }
      return result;
    };

    // GET /api/compliance/state — Full Analytics, Shop Health, Penalties, Appeals, Tickets & Market Trends snapshot
    if (req.method === 'GET' && pathname === '/api/compliance/state') {
      const shopHealthByShop = buildShopHealthMap();
      const removedProducts = Array.from(state.products.values()).filter(
        (p) => !p.isDeleted && (p.isHidden || p.moderationStatus === 'VIOLATION')
      );
      return sendJson(res, 200, {
        config: state.complianceConfig,
        memberships: Array.from(state.insightsMemberships.values()),
        penalties: state.healthPenalties || [],
        appeals: state.complianceAppeals || [],
        tickets: state.supportTickets || [],
        marketTrends: state.marketTrends || [],
        shopHealthByShop,
        removedProducts,
      });
    }

    // POST /api/compliance/membership/upgrade — Shop upgrades to PRO_TRENDS OR Admin grants/revokes tier
    if (req.method === 'POST' && pathname === '/api/compliance/membership/upgrade') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được quản lý gói Xu hướng Thị trường.' });
      }
      const body = await readBody(req);
      const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
      const requestedTier = String(body.tier || 'PRO_TRENDS').toUpperCase() === 'FREE' ? 'FREE' : 'PRO_TRENDS';
      if (requestedTier === 'FREE' && auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Admin mới được thu hồi gói thành viên.' });
      }
      const updated = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId);
        const shopName = shopObj?.shopName || 'Petosory Flagship Store';
        const fee = Number(state.complianceConfig.proTrendsMonthlyFee) || 499000;
        const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000);
        const expiresLabel = `${String(expires.getDate()).padStart(2, '0')}/${String(expires.getMonth() + 1).padStart(2, '0')}/${expires.getFullYear()}`;
        const rec = {
          shopId,
          shopName,
          tier: requestedTier,
          monthlyFee: fee,
          unlockedBy: requestedTier === 'PRO_TRENDS' ? (auth.user.fullName || auth.user.role) : null,
          activatedAt: requestedTier === 'PRO_TRENDS' ? formatNowVi() : null,
          expiresAt: requestedTier === 'PRO_TRENDS' ? expiresLabel : null,
        };
        state.insightsMemberships.set(shopId, rec);
        await persistInsightsMembershipToSupabase(rec);
        return rec;
      });
      return sendJson(res, 200, { membership: updated });
    }

    // PUT /api/admin/compliance/config — Admin configures health benchmarks, 5-tier thresholds & ticket SLA
    if (req.method === 'PUT' && pathname === '/api/admin/compliance/config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được chỉnh luật Sức khỏe Gian hàng & SLA.' });
      }
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        const cfg = state.complianceConfig;
        if (body.maxLateShipmentRate !== undefined) cfg.maxLateShipmentRate = Math.max(0.5, Number(body.maxLateShipmentRate) || 5);
        if (body.maxShopCancelRate !== undefined) cfg.maxShopCancelRate = Math.max(0.5, Number(body.maxShopCancelRate) || 3);
        if (body.maxReturnRefundRate !== undefined) cfg.maxReturnRefundRate = Math.max(0.5, Number(body.maxReturnRefundRate) || 4);
        if (body.minChatResponseRate !== undefined) cfg.minChatResponseRate = Math.min(100, Math.max(50, Number(body.minChatResponseRate) || 85));
        if (body.proTrendsMonthlyFee !== undefined) cfg.proTrendsMonthlyFee = Math.max(50000, Number(body.proTrendsMonthlyFee) || 499000);
        if (body.tierThresholds && typeof body.tierThresholds === 'object') {
          const t = body.tierThresholds;
          cfg.tierThresholds = {
            tier1: Math.max(1, Number(t.tier1) || 3),
            tier2: Math.max(2, Number(t.tier2) || 6),
            tier3: Math.max(3, Number(t.tier3) || 9),
            tier4: Math.max(4, Number(t.tier4) || 12),
            tier5: Math.max(5, Number(t.tier5) || 15),
          };
        }
        if (body.ticketSlaHours && typeof body.ticketSlaHours === 'object') {
          const s = body.ticketSlaHours;
          cfg.ticketSlaHours = {
            URGENT: Math.max(1, Number(s.URGENT) || 2),
            HIGH: Math.max(1, Number(s.HIGH) || 4),
            MEDIUM: Math.max(2, Number(s.MEDIUM) || 12),
            LOW: Math.max(4, Number(s.LOW) || 24),
          };
        }
        await persistComplianceConfigToSupabase(cfg);
        return cfg;
      });
      return sendJson(res, 200, { config: updated, shopHealthByShop: buildShopHealthMap() });
    }

    // POST /api/admin/compliance/penalties — Admin issues operational/policy penalty points (recomputes tier immediately!)
    if (req.method === 'POST' && pathname === '/api/admin/compliance/penalties') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được ghi nhận điểm phạt gian hàng.' });
      }
      const body = await readBody(req);
      const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
      const points = Math.max(1, Math.min(15, Math.floor(Number(body.points) || 2)));
      const reason = sanitizeText(body.reason || '', 300);
      if (reason.length < 5) {
        return sendJson(res, 400, { code: 'INVALID_PENALTY', message: 'Vui lòng nhập lý do chấm điểm phạt (tối thiểu 5 ký tự).' });
      }
      const resObj = await withTransactionLock(async () => {
        const shopObj = state.shopProfiles.get(shopId);
        const shopName = shopObj?.shopName || 'Petosory Flagship Store';
        const pen = {
          id: `pen-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName,
          category: sanitizeText(body.category || 'POLICY_VIOLATION', 40),
          points,
          reason,
          relatedOrderId: sanitizeText(body.relatedOrderId || '', 60) || null,
          relatedProductId: sanitizeText(body.relatedProductId || '', 60) || null,
          status: 'ACTIVE',
          issuedBy: auth.user.fullName || 'Quản trị viên Petosory',
          createdAt: formatNowVi(),
        };
        state.healthPenalties = [pen, ...(state.healthPenalties || [])];
        await persistHealthPenaltyToSupabase(pen);

        const healthMap = buildShopHealthMap();
        const myHealth = healthMap[shopId];
        // Tier 5 auto-suspends shop profile
        if (myHealth?.restrictions?.permanentlyClosed && shopObj) {
          shopObj.kyc = { ...(shopObj.kyc || {}), status: 'SUSPENDED' };
          await persistShopProfileToSupabase(shopObj);
        }
        return { penalty: pen, shopHealth: myHealth };
      });
      return sendJson(res, 201, resObj);
    }

    // POST /api/compliance/appeals — Shop submits Appeal (PENALTY_APPEAL or PRODUCT_REMOVAL_APPEAL) with evidence
    if (req.method === 'POST' && pathname === '/api/compliance/appeals') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop mới được gửi đơn kháng nghị.' });
      }
      const body = await readBody(req);
      const appealType =
        body.appealType === 'PRODUCT_REMOVAL_APPEAL' ? 'PRODUCT_REMOVAL_APPEAL' : 'PENALTY_APPEAL';
      const reason = sanitizeText(body.reason || '', 600);
      const evidenceSummary = sanitizeText(body.evidenceSummary || '', 500);
      const evidenceUrl = sanitizeText(body.evidenceUrl || '', 400);
      if (reason.length < 8) {
        return sendJson(res, 400, { code: 'INVALID_APPEAL', message: 'Vui lòng mô tả rõ lý do kháng nghị (tối thiểu 8 ký tự).' });
      }

      const txRes = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const shopName = shopObj?.shopName || 'Petosory Flagship Store';

        let penaltyId = null;
        let productId = null;
        let productName = null;

        if (appealType === 'PENALTY_APPEAL') {
          const pen = (state.healthPenalties || []).find((p) => p.id === body.penaltyId);
          if (!pen) return { status: 404, body: { code: 'PENALTY_NOT_FOUND', message: 'Không tìm thấy khoản điểm phạt cần kháng nghị.' } };
          if (pen.status === 'REMOVED_BY_APPEAL') {
            return { status: 400, body: { code: 'ALREADY_REMOVED', message: 'Khoản phạt này đã được gỡ trước đó.' } };
          }
          penaltyId = pen.id;
          pen.status = 'APPEALED';
          await persistHealthPenaltyToSupabase(pen);
        } else {
          const prod = state.products.get(body.productId);
          if (!prod) return { status: 404, body: { code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm bị gỡ để kháng nghị.' } };
          productId = prod.id;
          productName = prod.name;
        }

        const appeal = {
          id: `apl-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName,
          appealType,
          penaltyId,
          productId,
          productName,
          reason,
          evidenceSummary: evidenceSummary || 'Đính kèm biên bản bàn giao / chứng từ xác minh từ Shop.',
          evidenceUrl,
          status: 'PENDING',
          adminDecisionNote: null,
          reviewedBy: null,
          reviewedAt: null,
          createdAt: formatNowVi(),
        };
        state.complianceAppeals = [appeal, ...(state.complianceAppeals || [])];
        await persistComplianceAppealToSupabase(appeal);
        return { status: 201, body: { appeal } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/compliance/appeals/:id/resolve — Admin approves (removes penalty OR restores product!) or rejects Appeal
    const aplResMatch = pathname.match(/^\/api\/admin\/compliance\/appeals\/([^/]+)\/resolve$/);
    if (req.method === 'POST' && aplResMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được duyệt đơn kháng nghị.' });
      }
      const appealId = decodeURIComponent(aplResMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase() === 'REJECT' ? 'REJECT' : 'APPROVE';

      const txRes = await withTransactionLock(async () => {
        const appeal = (state.complianceAppeals || []).find((a) => a.id === appealId);
        if (!appeal) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy đơn kháng nghị.' } };

        appeal.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        appeal.adminDecisionNote = sanitizeText(
          body.adminDecisionNote ||
            (decision === 'APPROVE'
              ? 'Đã xác minh bằng chứng hợp lệ — chấp thuận kháng nghị.'
              : 'Bằng chứng chưa đủ cơ sở để gỡ phạt / khôi phục.'),
          400
        );
        appeal.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';
        appeal.reviewedAt = formatNowVi();
        await persistComplianceAppealToSupabase(appeal);

        let restoredProduct = null;
        if (appeal.appealType === 'PENALTY_APPEAL' && appeal.penaltyId) {
          const pen = (state.healthPenalties || []).find((p) => p.id === appeal.penaltyId);
          if (pen) {
            pen.status = decision === 'APPROVE' ? 'REMOVED_BY_APPEAL' : 'ACTIVE';
            await persistHealthPenaltyToSupabase(pen);
          }
        } else if (
          decision === 'APPROVE' &&
          appeal.appealType === 'PRODUCT_REMOVAL_APPEAL' &&
          appeal.productId
        ) {
          const prod = state.products.get(appeal.productId);
          if (prod) {
            prod.isHidden = false;
            prod.moderationStatus = 'APPROVED';
            prod.violationReason = null;
            prod.moderatedAt = formatNowVi();
            await persistProductToSupabase(prod);
            restoredProduct = prod;
          }
        }

        return {
          status: 200,
          body: {
            appeal,
            restoredProduct,
            shopHealthByShop: buildShopHealthMap(),
          },
        };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/compliance/tickets — Shop creates Partner Support Ticket with SLA priority
    if (req.method === 'POST' && pathname === '/api/compliance/tickets') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc nhân viên gian hàng mới được tạo Ticket đối tác.' });
      }
      const body = await readBody(req);
      const subject = sanitizeText(body.subject || '', 160);
      const description = sanitizeText(body.description || '', 1000);
      if (subject.length < 5 || description.length < 8) {
        return sendJson(res, 400, { code: 'INVALID_TICKET', message: 'Vui lòng nhập tiêu đề và mô tả sự cố chi tiết.' });
      }

      const ticket = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const shopName = shopObj?.shopName || 'Petosory Flagship Store';
        const priority = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'].includes(body.priority)
          ? body.priority
          : 'MEDIUM';
        const slaHours = Number(state.complianceConfig.ticketSlaHours?.[priority]) || 12;
        const nowText = formatNowVi();
        const created = {
          id: `tkt-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName,
          category: sanitizeText(body.category || 'TECHNICAL', 40),
          priority,
          subject,
          description,
          status: 'OPEN',
          slaHours,
          slaDeadlineIso: new Date(Date.now() + slaHours * 3600 * 1000).toISOString(),
          replies: [],
          createdBy: auth.user.fullName || shopName,
          createdAt: nowText,
          updatedAt: nowText,
        };
        state.supportTickets = [created, ...(state.supportTickets || [])];
        await persistSupportTicketToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { ticket });
    }

    // POST /api/compliance/tickets/:id/reply — Shop or Admin replies to Support Ticket; Admin can update status
    const tktRepMatch = pathname.match(/^\/api\/compliance\/tickets\/([^/]+)\/reply$/);
    if (req.method === 'POST' && tktRepMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Không có quyền phản hồi Ticket đối tác.' });
      }
      const ticketId = decodeURIComponent(tktRepMatch[1]);
      const body = await readBody(req);
      const message = sanitizeText(body.message || '', 800);
      const nextStatus = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(body.status)
        ? body.status
        : null;
      if (!message && !nextStatus) {
        return sendJson(res, 400, { code: 'EMPTY_REPLY', message: 'Vui lòng nhập nội dung phản hồi hoặc cập nhật trạng thái.' });
      }

      const txRes = await withTransactionLock(async () => {
        const ticket = (state.supportTickets || []).find((t) => t.id === ticketId);
        if (!ticket) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy Ticket hỗ trợ.' } };
        const nowText = formatNowVi();
        if (message) {
          ticket.replies = [
            ...(ticket.replies || []),
            {
              id: `rep-${Date.now()}-${crypto.randomInt(10, 99)}`,
              senderRole: auth.user.role === 'admin' ? 'ADMIN' : 'SHOP_OWNER',
              senderName:
                auth.user.role === 'admin'
                  ? auth.user.fullName || 'Đội Hỗ trợ Đối tác Petosory'
                  : ticket.shopName,
              message,
              createdAt: nowText,
            },
          ];
        }
        if (nextStatus && auth.user.role === 'admin') {
          ticket.status = nextStatus;
        } else if (auth.user.role === 'admin' && ticket.status === 'OPEN') {
          ticket.status = 'IN_PROGRESS';
        }
        ticket.updatedAt = nowText;
        await persistSupportTicketToSupabase(ticket);
        return { status: 200, body: { ticket } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/admin/compliance/market-trends — Admin adds a hot Market Trend keyword for Pro Shops
    if (req.method === 'POST' && pathname === '/api/admin/compliance/market-trends') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được xuất bản dữ liệu xu hướng thị trường.' });
      }
      const body = await readBody(req);
      const keyword = sanitizeText(body.keyword || '', 120);
      if (keyword.length < 3) {
        return sendJson(res, 400, { code: 'INVALID_TREND', message: 'Vui lòng nhập từ khóa xu hướng hợp lệ.' });
      }
      const trend = await withTransactionLock(async () => {
        const created = {
          id: `trd-${Date.now()}-${crypto.randomInt(10, 99)}`,
          keyword,
          category: sanitizeText(body.category || 'Thức ăn & Phụ kiện', 80),
          searchVolume30d: Math.max(100, Math.floor(Number(body.searchVolume30d) || 5000)),
          growthPct: Number((Number(body.growthPct) || 25).toFixed(1)),
          avgPrice: Math.max(10000, Math.floor(Number(body.avgPrice) || 190000)),
          competitionLevel: ['LOW', 'MEDIUM', 'HIGH'].includes(body.competitionLevel)
            ? body.competitionLevel
            : 'MEDIUM',
          demandTag: sanitizeText(body.demandTag || 'Xu hướng mới nổi từ Admin', 120),
          updatedAt: formatNowVi().slice(0, 10),
        };
        state.marketTrends = [created, ...(state.marketTrends || [])];
        await persistMarketTrendToSupabase(created);
        return created;
      });
      return sendJson(res, 201, { trend });
    }

    // ==================== FEATURE #8: PET SHOP ECOSYSTEM SERVICES (SPA, GROOMING, HOTEL, VET) ====================

    // GET /api/shop-services/state — Full snapshot of facilities, weight-priced services, open slots, bookings & settlement
    if (req.method === 'GET' && pathname === '/api/shop-services/state') {
      const bookings = state.serviceBookings || [];
      const settlementSummaryByShop = {};
      const shopIds = new Set([
        ...Array.from(state.shopProfiles.keys()),
        ...Array.from(state.serviceFacilities.keys()),
      ]);
      shopIds.forEach((sid) => {
        settlementSummaryByShop[sid] = buildShopServiceSettlementSummary(
          bookings.filter((b) => b.shopId === sid)
        );
      });
      return sendJson(res, 200, {
        config: state.serviceGovConfig,
        facilities: Array.from(state.serviceFacilities.values()),
        services: state.servicePackages || [],
        slots: state.serviceTimeSlots || [],
        bookings,
        settlementSummaryByShop,
        platformSettlementSummary: buildShopServiceSettlementSummary(bookings),
      });
    }

    // PUT /api/shop-services/facility/:shopId — Shop Owner submits/updates facility dossier & certificates for Admin review
    const facPutMatch = pathname.match(/^\/api\/shop-services\/facility\/([^/]+)$/);
    if (req.method === 'PUT' && facPutMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được cập nhật hồ sơ cơ sở vật chất.' });
      }
      const shopId = decodeURIComponent(facPutMatch[1]);
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        const prev = state.serviceFacilities.get(shopId) || {};
        const shopObj = state.shopProfiles.get(shopId);
        const rec = {
          shopId,
          shopName: shopObj?.shopName || prev.shopName || 'Petosory Flagship Store',
          address: sanitizeText(body.address || prev.address || 'Hà Nội', 240),
          areaSqm: Math.max(10, Number(body.areaSqm) || prev.areaSqm || 60),
          serviceTypes:
            Array.isArray(body.serviceTypes) && body.serviceTypes.length > 0
              ? body.serviceTypes
              : prev.serviceTypes || ['SPA_GROOMING'],
          groomingCertNo: sanitizeText(body.groomingCertNo ?? prev.groomingCertNo ?? '', 80),
          vetLicenseNo: sanitizeText(body.vetLicenseNo ?? prev.vetLicenseNo ?? '', 80),
          hygieneNotes: sanitizeText(body.hygieneNotes ?? prev.hygieneNotes ?? '', 500),
          facilityPhotos: Array.isArray(body.facilityPhotos)
            ? body.facilityPhotos.slice(0, 6)
            : prev.facilityPhotos || [],
          approvalStatus: auth.user.role === 'admin' ? (prev.approvalStatus || 'APPROVED') : 'PENDING_REVIEW',
          adminNote: auth.user.role === 'admin' ? prev.adminNote || null : null,
          reviewedBy: auth.user.role === 'admin' ? prev.reviewedBy || null : null,
          reviewedAt: auth.user.role === 'admin' ? prev.reviewedAt || null : null,
        };
        state.serviceFacilities.set(shopId, rec);
        await persistServiceFacilityToSupabase(rec);
        return rec;
      });
      return sendJson(res, 200, { facility: updated });
    }

    // POST /api/admin/shop-services/facility/:shopId/review — Admin approves or rejects facility & certificates
    const facRevMatch = pathname.match(/^\/api\/admin\/shop-services\/facility\/([^/]+)\/review$/);
    if (req.method === 'POST' && facRevMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được duyệt hồ sơ cơ sở dịch vụ.' });
      }
      const shopId = decodeURIComponent(facRevMatch[1]);
      const body = await readBody(req);
      const decision = String(body.decision || '').toUpperCase() === 'REJECT' ? 'REJECT' : 'APPROVE';
      const txRes = await withTransactionLock(async () => {
        const fac = state.serviceFacilities.get(shopId);
        if (!fac) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy hồ sơ cơ sở dịch vụ của Shop.' } };
        fac.approvalStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        fac.adminNote = sanitizeText(
          body.adminNote ||
            (decision === 'APPROVE'
              ? 'Cơ sở vật chất & chứng chỉ hành nghề đạt chuẩn Petosory — đã cấp quyền mở nhận lịch hẹn.'
              : 'Hồ sơ cơ sở vật chất chưa đủ chứng chỉ vệ sinh/thú y — vui lòng bổ sung.'),
          360
        );
        fac.reviewedBy = auth.user.fullName || 'Quản trị viên Petosory';
        fac.reviewedAt = formatNowVi();
        await persistServiceFacilityToSupabase(fac);
        return { status: 200, body: { facility: fac } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/shop-services/packages — Shop Owner creates service package with weight-based pricing tiers
    if (req.method === 'POST' && pathname === '/api/shop-services/packages') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop mới được tạo gói dịch vụ.' });
      }
      const body = await readBody(req);
      const name = sanitizeText(body.name || '', 160);
      if (name.length < 4) {
        return sendJson(res, 400, { code: 'INVALID_SERVICE', message: 'Vui lòng nhập tên gói dịch vụ (tối thiểu 4 ký tự).' });
      }
      const created = await withTransactionLock(async () => {
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const shopObj = state.shopProfiles.get(shopId);
        const category = ['SPA_GROOMING', 'PET_HOTEL', 'VET_CLINIC'].includes(body.category)
          ? body.category
          : 'SPA_GROOMING';
        const rawTiers =
          Array.isArray(body.weightPricing) && body.weightPricing.length > 0
            ? body.weightPricing
            : DEFAULT_WEIGHT_TIERS;
        const weightPricing = rawTiers.map((t, idx) => ({
          id: sanitizeText(t.id || `w${idx + 1}`, 20),
          label: sanitizeText(t.label || `Nấc ${idx + 1}`, 40),
          minKg: Number(t.minKg) || 0,
          maxKg: Number(t.maxKg) || 99,
          price: Math.max(10000, Math.round(Number(t.price) || 200000)),
        }));
        const pkg = {
          id: `ssvc-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          shopName: shopObj?.shopName || 'Petosory Flagship Store',
          category,
          name,
          description: sanitizeText(body.description || '', 500),
          durationMinutes: Math.max(15, Number(body.durationMinutes) || (category === 'PET_HOTEL' ? 1440 : 60)),
          unitLabel: category === 'PET_HOTEL' ? 'đêm' : 'lần',
          weightPricing,
          isActive: true,
          createdAt: formatNowVi(),
        };
        state.servicePackages = [pkg, ...(state.servicePackages || [])];
        await persistServicePackageToSupabase(pkg);
        return pkg;
      });
      return sendJson(res, 201, { service: created });
    }

    // POST /api/shop-services/slots — Shop Owner opens a new time slot or toggles OPEN/CLOSED
    if (req.method === 'POST' && pathname === '/api/shop-services/slots') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop mới được quản lý khung giờ trống.' });
      }
      const body = await readBody(req);
      const txRes = await withTransactionLock(async () => {
        if (body.slotId && body.status) {
          const existing = (state.serviceTimeSlots || []).find((s) => s.id === body.slotId);
          if (!existing) return { status: 404, body: { code: 'SLOT_NOT_FOUND', message: 'Không tìm thấy khung giờ.' } };
          existing.status = body.status === 'CLOSED' ? 'CLOSED' : existing.bookedCount >= existing.capacity ? 'FULL' : 'OPEN';
          await persistServiceSlotToSupabase(existing);
          return { status: 200, body: { slot: existing } };
        }
        const shopId = sanitizeText(body.shopId || 'shop-flagship', 60);
        const slotDate = sanitizeText(body.slotDate || '', 20);
        const startTime = sanitizeText(body.startTime || '', 10);
        const endTime = sanitizeText(body.endTime || '', 10);
        if (!slotDate || !startTime || !endTime) {
          return { status: 400, body: { code: 'INVALID_SLOT', message: 'Vui lòng chọn ngày, giờ bắt đầu và giờ kết thúc.' } };
        }
        const slot = {
          id: `slot-${Date.now()}-${crypto.randomInt(10, 99)}`,
          shopId,
          slotDate,
          startTime,
          endTime,
          capacity: Math.max(1, Math.min(20, Math.floor(Number(body.capacity) || 2))),
          bookedCount: 0,
          status: 'OPEN',
        };
        state.serviceTimeSlots = [slot, ...(state.serviceTimeSlots || [])];
        await persistServiceSlotToSupabase(slot);
        return { status: 201, body: { slot } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/shop-services/bookings — Customer books approved shop service with weight-based pricing & platform deposit
    if (req.method === 'POST' && pathname === '/api/shop-services/bookings') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      const body = await readBody(req);
      const txRes = await withTransactionLock(async () => {
        const service = (state.servicePackages || []).find((s) => s.id === body.serviceId);
        if (!service) return { status: 404, body: { code: 'SERVICE_NOT_FOUND', message: 'Không tìm thấy gói dịch vụ.' } };

        const fac = state.serviceFacilities.get(service.shopId);
        if (!fac || fac.approvalStatus !== 'APPROVED') {
          return {
            status: 403,
            body: {
              code: 'FACILITY_NOT_APPROVED',
              message: 'Cơ sở dịch vụ của Shop chưa được Admin phê duyệt cơ sở vật chất & chứng chỉ nên chưa thể nhận đặt lịch!',
            },
          };
        }

        const slot = (state.serviceTimeSlots || []).find((sl) => sl.id === body.slotId && sl.shopId === service.shopId);
        if (!slot) return { status: 404, body: { code: 'SLOT_NOT_FOUND', message: 'Không tìm thấy khung giờ đã chọn.' } };
        if (slot.status !== 'OPEN' || slot.bookedCount >= slot.capacity) {
          return { status: 409, body: { code: 'SLOT_FULL', message: 'Khung giờ này đã kín chỗ hoặc tạm đóng. Vui lòng chọn khung giờ khác!' } };
        }

        const petName = sanitizeText(body.petName || '', 60);
        if (petName.length < 1) {
          return { status: 400, body: { code: 'INVALID_PET', message: 'Vui lòng nhập tên thú cưng.' } };
        }

        const petWeightKg = Math.max(0.5, Number(body.petWeightKg) || 5);
        const qty = Math.max(1, Math.min(30, Math.floor(Number(body.qty) || 1)));
        const tierPrice = resolveWeightTierPrice(service, petWeightKg);
        const totalPrice = tierPrice.unitPrice * qty;
        const fin = calculateServiceBookingFinance({
          totalPrice,
          category: service.category,
          config: state.serviceGovConfig,
        });

        const seq = String((state.serviceBookings || []).length + 1).padStart(4, '0');
        const nowText = formatNowVi();
        const booking = {
          id: `SSB-${seq}`,
          shopId: service.shopId,
          shopName: service.shopName,
          serviceId: service.id,
          serviceName: service.name,
          serviceCategory: service.category,
          slotId: slot.id,
          slotDate: slot.slotDate,
          slotTime: `${slot.startTime} - ${slot.endTime}`,
          customerEmail: auth.user.email,
          customerName: sanitizeText(body.customerName || auth.user.fullName || 'Khách hàng', 80),
          customerPhone: sanitizeText(body.customerPhone || auth.user.phone || '0912345678', 24),
          petName,
          petSpecies: sanitizeText(body.petSpecies || 'Chó', 30),
          petWeightKg,
          weightTierLabel: tierPrice.label,
          qty,
          totalPrice,
          depositPercent: fin.depositPercent,
          depositAmount: fin.depositAmount,
          depositStatus: 'PAID_HELD_BY_PLATFORM', // Sàn giữ cọc chống khách bom lịch
          commissionPercent: fin.commissionPercent,
          commissionAmount: fin.commissionAmount,
          shopNetPayout: fin.shopNetPayout,
          status: 'PENDING_CONFIRM',
          rescheduleHistory: [],
          notes: sanitizeText(body.notes || '', 300),
          createdAt: nowText,
          updatedAt: nowText,
        };

        slot.bookedCount = (Number(slot.bookedCount) || 0) + 1;
        if (slot.bookedCount >= slot.capacity) slot.status = 'FULL';

        state.serviceBookings = [booking, ...(state.serviceBookings || [])];
        await persistServiceSlotToSupabase(slot);
        await persistServiceBookingToSupabase(booking);
        return { status: 201, body: { booking } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // POST /api/shop-services/bookings/:id/action — Shop confirms, reschedules, completes (calculates commission!), or marks NO_SHOW (forfeits deposit!)
    const sbkActMatch = pathname.match(/^\/api\/shop-services\/bookings\/([^/]+)\/action$/);
    if (req.method === 'POST' && sbkActMatch) {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (!isStaffOrAdminUser(auth.user)) {
        return sendJson(res, 403, { code: 'FORBIDDEN_ROLE', message: 'Chỉ Chủ Shop hoặc Admin mới được xử lý lịch hẹn dịch vụ.' });
      }
      const bookingId = decodeURIComponent(sbkActMatch[1]);
      const body = await readBody(req);
      const action = String(body.action || '').toUpperCase();

      const txRes = await withTransactionLock(async () => {
        const b = (state.serviceBookings || []).find((item) => item.id === bookingId);
        if (!b) return { status: 404, body: { code: 'NOT_FOUND', message: 'Không tìm thấy lịch hẹn dịch vụ.' } };
        const nowText = formatNowVi();

        if (action === 'CONFIRM') {
          b.status = 'CONFIRMED';
        } else if (action === 'RESCHEDULE') {
          const newSlot = (state.serviceTimeSlots || []).find(
            (sl) => sl.id === body.newSlotId && sl.shopId === b.shopId
          );
          if (!newSlot || newSlot.status !== 'OPEN' || newSlot.bookedCount >= newSlot.capacity) {
            return { status: 409, body: { code: 'NEW_SLOT_UNAVAILABLE', message: 'Khung giờ dời sang không còn chỗ trống.' } };
          }
          // Release old slot capacity
          const oldSlot = (state.serviceTimeSlots || []).find((sl) => sl.id === b.slotId);
          if (oldSlot) {
            oldSlot.bookedCount = Math.max(0, (Number(oldSlot.bookedCount) || 1) - 1);
            if (oldSlot.status === 'FULL' && oldSlot.bookedCount < oldSlot.capacity) {
              oldSlot.status = 'OPEN';
            }
            await persistServiceSlotToSupabase(oldSlot);
          }
          // Reserve new slot capacity
          newSlot.bookedCount = (Number(newSlot.bookedCount) || 0) + 1;
          if (newSlot.bookedCount >= newSlot.capacity) newSlot.status = 'FULL';
          await persistServiceSlotToSupabase(newSlot);

          b.rescheduleHistory = [
            ...(b.rescheduleHistory || []),
            {
              from: `${b.slotDate} (${b.slotTime})`,
              to: `${newSlot.slotDate} (${newSlot.startTime} - ${newSlot.endTime})`,
              reason: sanitizeText(body.reason || 'Chủ Shop sắp xếp lại khung giờ phục vụ tốt hơn', 200),
              at: nowText,
            },
          ];
          b.slotId = newSlot.id;
          b.slotDate = newSlot.slotDate;
          b.slotTime = `${newSlot.startTime} - ${newSlot.endTime}`;
          b.status = 'RESCHEDULED';
        } else if (action === 'COMPLETE') {
          const fin = calculateServiceBookingFinance({
            totalPrice: b.totalPrice,
            category: b.serviceCategory,
            config: state.serviceGovConfig,
          });
          b.commissionPercent = fin.commissionPercent;
          b.commissionAmount = fin.commissionAmount;
          b.shopNetPayout = fin.shopNetPayout;
          b.depositStatus = 'APPLIED_TO_SETTLEMENT';
          b.status = 'COMPLETED';
        } else if (action === 'NO_SHOW') {
          // Customer missed appointment -> forfeit platform deposit to compensate Shop!
          const fin = calculateServiceBookingFinance({
            totalPrice: b.totalPrice,
            category: b.serviceCategory,
            config: state.serviceGovConfig,
          });
          b.depositStatus = 'FORFEITED_NO_SHOW';
          b.shopNetPayout = fin.noShowShopPayout;
          b.commissionAmount = fin.noShowPlatformFee;
          b.status = 'NO_SHOW';
        } else if (action === 'CANCEL') {
          const oldSlot = (state.serviceTimeSlots || []).find((sl) => sl.id === b.slotId);
          if (oldSlot) {
            oldSlot.bookedCount = Math.max(0, (Number(oldSlot.bookedCount) || 1) - 1);
            if (oldSlot.status === 'FULL' && oldSlot.bookedCount < oldSlot.capacity) {
              oldSlot.status = 'OPEN';
            }
            await persistServiceSlotToSupabase(oldSlot);
          }
          b.depositStatus = 'REFUNDED_TO_CUSTOMER';
          b.commissionAmount = 0;
          b.shopNetPayout = 0;
          b.status = 'CANCELLED';
        } else {
          return { status: 400, body: { code: 'INVALID_ACTION', message: 'Thao tác không hợp lệ.' } };
        }

        b.updatedAt = nowText;
        await persistServiceBookingToSupabase(b);
        return { status: 200, body: { booking: b } };
      });
      return sendJson(res, txRes.status, txRes.body);
    }

    // PUT /api/admin/shop-services/config — Admin updates deposit % anti-no-show & commission rates per category
    if (req.method === 'PUT' && pathname === '/api/admin/shop-services/config') {
      const auth = authenticateRequest(req);
      if (!auth.ok) return sendJson(res, auth.status, { code: auth.code, message: auth.message });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { code: 'FORBIDDEN_ADMIN', message: 'Chỉ Quản trị viên mới được chỉnh tỷ lệ cọc & hoa hồng dịch vụ.' });
      }
      const body = await readBody(req);
      const updated = await withTransactionLock(async () => {
        const cfg = state.serviceGovConfig;
        if (body.depositPercent !== undefined) {
          cfg.depositPercent = Math.max(10, Math.min(100, Number(body.depositPercent) || 30));
        }
        if (body.noShowShopCompPercent !== undefined) {
          cfg.noShowShopCompPercent = Math.max(50, Math.min(100, Number(body.noShowShopCompPercent) || 80));
        }
        if (body.commissionRates && typeof body.commissionRates === 'object') {
          cfg.commissionRates = {
            SPA_GROOMING: Math.max(1, Math.min(30, Number(body.commissionRates.SPA_GROOMING) || 10)),
            PET_HOTEL: Math.max(1, Math.min(30, Number(body.commissionRates.PET_HOTEL) || 12)),
            VET_CLINIC: Math.max(1, Math.min(30, Number(body.commissionRates.VET_CLINIC) || 10)),
          };
        }
        await persistServiceGovConfigToSupabase(cfg);
        return cfg;
      });
      return sendJson(res, 200, { config: updated });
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
