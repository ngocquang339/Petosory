import { storage } from '../utils/storage.js';

const SPA_PRICING_CACHE_KEY = 'petosory_spa_pricing_addons_v1';

// ===================== MASTER SERVICE CATEGORIES (ADMIN-GOVERNED) =====================

export const SEED_MASTER_SERVICE_CATEGORIES = [
  {
    id: 'HYGIENE_BATH',
    name: 'Tắm vệ sinh',
    shortLabel: 'Tắm vệ sinh',
    description: 'Tắm gội làm sạch sâu, sấy chải bông, vệ sinh tai, cắt mài móng cơ bản.',
    requiresVetLicense: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'GROOMING_CUT',
    name: 'Cắt tỉa tạo kiểu',
    shortLabel: 'Cắt tỉa',
    description: 'Cắt tỉa tạo form theo giống chó mèo (Poodle, Bichon, Corgi, Mèo Anh...).',
    requiresVetLicense: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'RELAX_SPA',
    name: 'Spa thư giãn',
    shortLabel: 'Spa thư giãn',
    description: 'Sục bọt Ozone Nano, ủ dưỡng phục hồi lông mềm mượt & massage giảm stress.',
    requiresVetLicense: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'PET_HOTEL',
    name: 'Lưu trú khách sạn',
    shortLabel: 'Lưu trú KS',
    description: 'Trông giữ nội trú theo ngày/đêm tại chuồng thường, phòng kính VIP hoặc khu riêng cho mèo.',
    requiresVetLicense: false,
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'VET_INTERVENTION',
    name: 'Can thiệp Thú y chuyên sâu',
    shortLabel: 'Thú y chuyên sâu',
    description: 'Chỉ dành cho cơ sở có Giấy phép Phòng khám Thú y: gây mê cạo vôi răng, tiêm thuốc, điều trị da liễu nặng.',
    requiresVetLicense: true,
    isActive: true,
    sortOrder: 5,
  },
];

export const WEIGHT_BANDS = [
  { id: 'XS', label: 'Dưới 5kg (Nhỏ)', minKg: 0, maxKg: 5 },
  { id: 'SM', label: '5 – 10kg (Vừa)', minKg: 5, maxKg: 10 },
  { id: 'MD', label: '10 – 20kg (Lớn)', minKg: 10, maxKg: 20 },
  { id: 'LG', label: 'Trên 20kg (Rất lớn)', minKg: 20, maxKg: 999 },
];

export const COAT_TYPES = [
  { id: 'short', label: 'Lông ngắn' },
  { id: 'long', label: 'Lông dài / 2 lớp' },
];

export const PACKAGE_APPROVAL_META = {
  APPROVED: {
    label: 'Đã duyệt mở bán',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
  },
  PENDING_REVIEW: {
    label: 'Chờ Admin duyệt',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800',
  },
  REJECTED: {
    label: 'Bị chặn / Từ chối',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-800',
  },
};

// ===================== HIGH-RISK MEDICAL INTERVENTION SCANNER =====================

const HIGH_RISK_MEDICAL_PATTERNS = [
  { regex: /gây\s*mê/i, label: 'Thủ thuật gây mê thú y' },
  { regex: /cạo\s*vôi\s*răng|lấy\s*cao\s*răng|nhổ\s*răng/i, label: 'Can thiệp nha khoa (cạo vôi / nhổ răng)' },
  { regex: /tiêm\s*(?:thuốc|vắc[- ]?xin|vaccine|kháng\s*sinh|truyền)/i, label: 'Tiêm thuốc / Vắc-xin thú y' },
  { regex: /chữa\s*bệnh\s*da\s*liễu|viêm\s*da\s*(?:nặng|mủ|cấp)|điều\s*trị\s*bệnh|kháng\s*sinh|phẫu\s*thuật|triệt\s*sản|truyền\s*dịch/i, label: 'Điều trị bệnh lý / Da liễu nặng / Phẫu thuật' },
];

/**
 * Detect high-risk medical intervention services that non-vet Spas are forbidden to sell.
 */
export const scanMedicalInterventionRisk = ({ name = '', description = '', categoryId = '' } = {}) => {
  const combined = `${name} ${description}`.trim();
  const flags = [];
  if (categoryId === 'VET_INTERVENTION') {
    flags.push('Thuộc nhóm dịch vụ Can thiệp Thú y chuyên sâu (bắt buộc có GPKD Phòng khám Thú y)');
  }
  for (const rule of HIGH_RISK_MEDICAL_PATTERNS) {
    if (rule.regex.test(combined)) {
      flags.push(rule.label);
    }
  }
  return {
    hasMedicalRisk: flags.length > 0,
    flags,
  };
};

// ===================== ADMIN SURCHARGE CEILINGS (ANTI BAIT-AND-SWITCH) =====================

export const SEED_ADMIN_SURCHARGE_CAPS = [
  {
    code: 'DETANGLING_LIGHT',
    label: 'Gỡ rối lông — Mức nhẹ',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    maxAllowedValue: 80000,
    requirePublicDisclosure: true,
  },
  {
    code: 'DETANGLING_MEDIUM',
    label: 'Gỡ rối lông — Mức trung bình',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    maxAllowedValue: 150000,
    requirePublicDisclosure: true,
  },
  {
    code: 'DETANGLING_HEAVY',
    label: 'Gỡ rối lông — Mức nặng / Bết tảng',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    maxAllowedValue: 250000,
    requirePublicDisclosure: true,
  },
  {
    code: 'TICK_FLEA_BATH',
    label: 'Tắm diệt ve rận & nấm thảo dược',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    maxAllowedValue: 200000,
    requirePublicDisclosure: true,
  },
  {
    code: 'NAIL_ANAL_GLAND',
    label: 'Cắt mài móng & vắt tuyến hôi lẻ',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    maxAllowedValue: 100000,
    requirePublicDisclosure: true,
  },
  {
    code: 'DIFFICULT_PET_2_STAFF',
    label: 'Phụ phí thú cưng khó tính (cần 2 thợ giữ)',
    addonType: 'SURCHARGE',
    pricingUnit: 'FIXED',
    maxAllowedValue: 150000,
    requirePublicDisclosure: true,
  },
  {
    code: 'HOLIDAY_TET_SURCHARGE',
    label: 'Phụ phí ngày Lễ / Tết (% trên giá gói)',
    addonType: 'SURCHARGE',
    pricingUnit: 'PERCENT',
    maxAllowedValue: 30,
    requirePublicDisclosure: true,
  },
  {
    code: 'PET_TAXI_PER_KM',
    label: 'Phí đưa đón tận nhà (Pet Taxi) theo km',
    addonType: 'PET_TAXI',
    pricingUnit: 'PER_KM',
    maxAllowedValue: 25000,
    requirePublicDisclosure: true,
  },
];

// ===================== SEED DYNAMIC PACKAGES & MATRIX =====================

export const SEED_SPA_SERVICE_PACKAGES = [
  {
    id: 'spkg-hygiene-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    categoryId: 'HYGIENE_BATH',
    name: 'Combo Tắm vệ sinh & Sấy bông 7 bước',
    description: 'Tắm 2 lần sữa tắm hữu cơ, sấy chải bông ion âm, vệ sinh tai, cạo bàn chân & cắt mài móng.',
    applicableSpecies: 'both',
    defaultBufferMinutes: 15,
    pricingMatrix: [
      { species: 'dog', weightBand: 'XS', shortCoatPrice: 160000, longCoatPrice: 200000, durationMinutes: 60, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'SM', shortCoatPrice: 220000, longCoatPrice: 270000, durationMinutes: 75, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'MD', shortCoatPrice: 290000, longCoatPrice: 350000, durationMinutes: 90, bufferMinutes: 20 },
      { species: 'dog', weightBand: 'LG', shortCoatPrice: 390000, longCoatPrice: 460000, durationMinutes: 120, bufferMinutes: 20 },
      { species: 'cat', weightBand: 'XS', shortCoatPrice: 180000, longCoatPrice: 220000, durationMinutes: 60, bufferMinutes: 15 },
      { species: 'cat', weightBand: 'SM', shortCoatPrice: 230000, longCoatPrice: 280000, durationMinutes: 75, bufferMinutes: 20 },
    ],
    approvalStatus: 'APPROVED',
    medicalRiskFlags: [],
    adminNote: 'Đạt chuẩn gói Tắm vệ sinh toàn sàn.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:30',
    isActive: true,
  },
  {
    id: 'spkg-grooming-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    categoryId: 'GROOMING_CUT',
    name: 'Gói Cắt tỉa tạo kiểu Grooming chuẩn Hàn',
    description: 'Bao gồm tắm sấy 7 bước + cắt tỉa tạo form khuôn mặt tròn, tỉa chân cột theo giống thú cưng.',
    applicableSpecies: 'both',
    defaultBufferMinutes: 15,
    pricingMatrix: [
      { species: 'dog', weightBand: 'XS', shortCoatPrice: 260000, longCoatPrice: 320000, durationMinutes: 90, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'SM', shortCoatPrice: 340000, longCoatPrice: 410000, durationMinutes: 110, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'MD', shortCoatPrice: 450000, longCoatPrice: 530000, durationMinutes: 135, bufferMinutes: 20 },
      { species: 'dog', weightBand: 'LG', shortCoatPrice: 580000, longCoatPrice: 680000, durationMinutes: 150, bufferMinutes: 20 },
      { species: 'cat', weightBand: 'XS', shortCoatPrice: 280000, longCoatPrice: 340000, durationMinutes: 90, bufferMinutes: 15 },
      { species: 'cat', weightBand: 'SM', shortCoatPrice: 350000, longCoatPrice: 420000, durationMinutes: 110, bufferMinutes: 20 },
    ],
    approvalStatus: 'APPROVED',
    medicalRiskFlags: [],
    adminNote: 'Đã duyệt ma trận giá đa chiều & thời gian đệm khử khuẩn.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:35',
    isActive: true,
  },
  {
    id: 'spkg-relax-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    categoryId: 'RELAX_SPA',
    name: 'Spa sục bọt Ozone Nano & Ủ dưỡng lông tơ',
    description: 'Sục bọt vi phân tử Ozone làm sạch nang lông, ủ keratin dưỡng mượt và massage thư giãn.',
    applicableSpecies: 'both',
    defaultBufferMinutes: 20,
    pricingMatrix: [
      { species: 'dog', weightBand: 'XS', shortCoatPrice: 240000, longCoatPrice: 290000, durationMinutes: 75, bufferMinutes: 20 },
      { species: 'dog', weightBand: 'SM', shortCoatPrice: 300000, longCoatPrice: 360000, durationMinutes: 90, bufferMinutes: 20 },
      { species: 'dog', weightBand: 'MD', shortCoatPrice: 380000, longCoatPrice: 450000, durationMinutes: 110, bufferMinutes: 20 },
      { species: 'dog', weightBand: 'LG', shortCoatPrice: 480000, longCoatPrice: 560000, durationMinutes: 135, bufferMinutes: 20 },
      { species: 'cat', weightBand: 'XS', shortCoatPrice: 250000, longCoatPrice: 300000, durationMinutes: 75, bufferMinutes: 20 },
      { species: 'cat', weightBand: 'SM', shortCoatPrice: 310000, longCoatPrice: 370000, durationMinutes: 90, bufferMinutes: 20 },
    ],
    approvalStatus: 'APPROVED',
    medicalRiskFlags: [],
    adminNote: 'Đạt chuẩn gói Spa thư giãn.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:40',
    isActive: true,
  },
  {
    id: 'spkg-hotel-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    categoryId: 'PET_HOTEL',
    name: 'Lưu trú Khách sạn Thú cưng Camera 24/7 (1 ngày đêm)',
    description: 'Phòng điều hòa lọc khí HEPA, 2 bữa ăn dinh dưỡng, đi dạo 2 lần/ngày và cập nhật ảnh/video.',
    applicableSpecies: 'both',
    defaultBufferMinutes: 15,
    pricingMatrix: [
      { species: 'dog', weightBand: 'XS', shortCoatPrice: 180000, longCoatPrice: 180000, durationMinutes: 60, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'SM', shortCoatPrice: 240000, longCoatPrice: 240000, durationMinutes: 60, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'MD', shortCoatPrice: 320000, longCoatPrice: 320000, durationMinutes: 60, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'LG', shortCoatPrice: 420000, longCoatPrice: 420000, durationMinutes: 60, bufferMinutes: 20 },
      { species: 'cat', weightBand: 'XS', shortCoatPrice: 190000, longCoatPrice: 190000, durationMinutes: 60, bufferMinutes: 15 },
      { species: 'cat', weightBand: 'SM', shortCoatPrice: 230000, longCoatPrice: 230000, durationMinutes: 60, bufferMinutes: 15 },
    ],
    approvalStatus: 'APPROVED',
    medicalRiskFlags: [],
    adminNote: 'Đã xác thực điều kiện phòng lưu trú.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:45',
    isActive: true,
  },
  {
    id: 'spkg-grooming-cg',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-kunmiu-hqv',
    categoryId: 'GROOMING_CUT',
    name: 'Cắt tỉa Grooming trọn gói Cầu Giấy',
    description: 'Tắm sấy tạo kiểu trọn gói cho chó mèo mọi kích cỡ tại chi nhánh Cầu Giấy.',
    applicableSpecies: 'both',
    defaultBufferMinutes: 15,
    pricingMatrix: [
      { species: 'dog', weightBand: 'XS', shortCoatPrice: 240000, longCoatPrice: 290000, durationMinutes: 90, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'SM', shortCoatPrice: 310000, longCoatPrice: 370000, durationMinutes: 105, bufferMinutes: 15 },
      { species: 'dog', weightBand: 'MD', shortCoatPrice: 410000, longCoatPrice: 480000, durationMinutes: 130, bufferMinutes: 20 },
      { species: 'dog', weightBand: 'LG', shortCoatPrice: 540000, longCoatPrice: 630000, durationMinutes: 150, bufferMinutes: 20 },
      { species: 'cat', weightBand: 'XS', shortCoatPrice: 260000, longCoatPrice: 310000, durationMinutes: 90, bufferMinutes: 15 },
    ],
    approvalStatus: 'APPROVED',
    medicalRiskFlags: [],
    adminNote: 'Đã duyệt mở bán.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 11:00',
    isActive: true,
  },
];

// ===================== SEED ADD-ONS & TRANSPARENT SURCHARGES =====================

export const SEED_SPA_ADDONS_SURCHARGES = [
  {
    id: 'sadd-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'DETANGLING_LIGHT',
    name: 'Gỡ rối lông — Mức nhẹ',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    priceValue: 50000,
    durationMinutes: 15,
    description: 'Gỡ rối nhẹ vùng tai, nách và đuôi bằng tinh dầu xả không gây đau bé.',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-2',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'DETANGLING_MEDIUM',
    name: 'Gỡ rối lông — Mức trung bình',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    priceValue: 100000,
    durationMinutes: 25,
    description: 'Gỡ rối nhiều mảng lông bết tại lưng, bụng và chân cho chó/mèo lông dài.',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-3',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'DETANGLING_HEAVY',
    name: 'Gỡ rối lông — Mức nặng / Bết tảng',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    priceValue: 180000,
    durationMinutes: 40,
    description: 'Xử lý bết tảng sát da toàn thân chuyên sâu (cần lược tách rối chuyên dụng).',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-4',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'TICK_FLEA_BATH',
    name: 'Tắm diệt ve rận & nấm thảo dược',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    priceValue: 120000,
    durationMinutes: 20,
    description: 'Ủ thảo dược dịu nhẹ loại bỏ ve rận, bọ chét và khử khuẩn bồn ngay sau tắm.',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-5',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'NAIL_ANAL_GLAND',
    name: 'Cắt mài móng & vắt tuyến hôi lẻ',
    addonType: 'ADDON',
    pricingUnit: 'FIXED',
    priceValue: 50000,
    durationMinutes: 15,
    description: 'Cắt mài tròn móng an toàn, vệ sinh tuyến hôi khử mùi cho bé.',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-6',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'DIFFICULT_PET_2_STAFF',
    name: 'Phụ phí thú cưng khó tính (cần 2 thợ giữ)',
    addonType: 'SURCHARGE',
    pricingUnit: 'FIXED',
    priceValue: 100000,
    durationMinutes: 0,
    description: 'Áp dụng công khai khi bé quá hoảng sợ/hung dữ cần 2 kỹ thuật viên đồng thời hỗ trợ an toàn.',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-7',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'HOLIDAY_TET_SURCHARGE',
    name: 'Phụ phí ngày Lễ / Tết (% trên giá gói)',
    addonType: 'SURCHARGE',
    pricingUnit: 'PERCENT',
    priceValue: 20,
    durationMinutes: 0,
    description: 'Áp dụng các ngày Lễ lớn & Tết Nguyên Đán theo lịch công bố công khai trên Petosory.',
    isPublicDisclosed: true,
    isActive: true,
  },
  {
    id: 'sadd-8',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    code: 'PET_TAXI_PER_KM',
    name: 'Đưa đón tận nhà (Pet Taxi) theo km',
    addonType: 'PET_TAXI',
    pricingUnit: 'PER_KM',
    priceValue: 15000,
    durationMinutes: 0,
    description: 'Xe chuyên dụng có lồng vận chuyển khử khuẩn đưa đón tận nhà nội thành Hà Nội.',
    isPublicDisclosed: true,
    isActive: true,
  },
];

// ===================== PURE DYNAMIC PRICING & DURATION ENGINE =====================

export const resolveWeightBand = (weightKg = 4) => {
  const w = Number(weightKg) || 4;
  if (w < 5) return 'XS';
  if (w <= 10) return 'SM';
  if (w <= 20) return 'MD';
  return 'LG';
};

/**
 * Evaluate exact matrix price, service duration & cleanup/sterilization buffer time
 * for a dynamic Spa package across one or more pets + selected Add-ons + Pet Taxi km.
 */
export const calculateDynamicPackageEstimate = ({
  pkg,
  pets = [],
  coatType = 'short',
  selectedAddons = [], // array of addon objects
  petTaxiKm = 0,
  isHoliday = false,
  holidaySurchargePercent = 0,
} = {}) => {
  if (!pkg) {
    return {
      basePrice: 0,
      addonsTotal: 0,
      petTaxiFee: 0,
      holidayFee: 0,
      totalPrice: 0,
      serviceDurationMinutes: 60,
      bufferMinutes: 15,
      totalBlockedMinutes: 75,
      petBreakdown: [],
    };
  }

  const petList =
    Array.isArray(pets) && pets.length > 0
      ? pets
      : [{ name: 'Thú cưng', type: 'cat', weightKg: 4, coatType }];
  const matrix = Array.isArray(pkg.pricingMatrix) ? pkg.pricingMatrix : [];

  let basePrice = 0;
  let serviceDurationMinutes = 0;
  let maxBufferMinutes = Number(pkg.defaultBufferMinutes) || 15;
  const petBreakdown = [];

  for (const pet of petList) {
    const species = pet.type === 'dog' ? 'dog' : 'cat';
    const weightKg = Number(pet.weightKg ?? parseFloat(String(pet.weight || '4'))) || 4;
    const band = resolveWeightBand(weightKg);
    const petCoat = pet.coatType || coatType || 'short';

    // Exact match -> fallback same species closest band -> fallback first cell
    const cell =
      matrix.find((r) => r.species === species && r.weightBand === band) ||
      matrix.find((r) => r.species === species && r.weightBand === 'SM') ||
      matrix.find((r) => r.species === species) ||
      matrix[0] || {
        shortCoatPrice: 200000,
        longCoatPrice: 250000,
        durationMinutes: 90,
        bufferMinutes: Number(pkg.defaultBufferMinutes) || 15,
      };

    const price =
      petCoat === 'long'
        ? Number(cell.longCoatPrice ?? cell.shortCoatPrice) || 200000
        : Number(cell.shortCoatPrice) || 180000;
    const dur = Math.max(30, Number(cell.durationMinutes) || 90);
    const buf = Math.max(0, Number(cell.bufferMinutes ?? pkg.defaultBufferMinutes) || 15);

    basePrice += price;
    serviceDurationMinutes += dur;
    if (buf > maxBufferMinutes) maxBufferMinutes = buf;

    petBreakdown.push({
      petName: pet.name || 'Thú cưng',
      species,
      weightKg,
      weightBand: band,
      coatType: petCoat,
      price,
      durationMinutes: dur,
      bufferMinutes: buf,
    });
  }

  // Add-ons (FIXED) + optional extra time
  let addonsTotal = 0;
  let addonDuration = 0;
  const normalizedAddons = Array.isArray(selectedAddons) ? selectedAddons : [];
  for (const addon of normalizedAddons) {
    if (addon.pricingUnit === 'FIXED') {
      addonsTotal += Math.max(0, Number(addon.priceValue) || 0);
      addonDuration += Math.max(0, Number(addon.durationMinutes) || 0);
    }
  }

  // Pet Taxi by km
  const taxiAddon = normalizedAddons.find((a) => a.code === 'PET_TAXI_PER_KM' || a.pricingUnit === 'PER_KM');
  const km = Math.max(0, Number(petTaxiKm) || 0);
  const petTaxiFee = taxiAddon && km > 0 ? Math.round((Number(taxiAddon.priceValue) || 0) * km) : 0;

  // Holiday / Tet surcharge (% on base package)
  const holidayFee =
    isHoliday && holidaySurchargePercent > 0
      ? Math.round((basePrice * Number(holidaySurchargePercent)) / 100)
      : 0;

  const totalServiceMinutes = serviceDurationMinutes + addonDuration;
  const totalBlockedMinutes = totalServiceMinutes + maxBufferMinutes;

  return {
    basePrice,
    addonsTotal,
    petTaxiFee,
    holidayFee,
    totalPrice: basePrice + addonsTotal + petTaxiFee + holidayFee,
    serviceDurationMinutes: totalServiceMinutes,
    bufferMinutes: maxBufferMinutes,
    totalBlockedMinutes,
    petBreakdown,
  };
};

// ===================== FRONTEND REST API CLIENT =====================

const readSessionJson = (key) => {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(`petosory_${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const getAuthHeaders = () => {
  const token = readSessionJson('auth_token') || storage.get('auth_token');
  const user = readSessionJson('current_user') || storage.get('current_user');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  if (user?.role) headers['x-user-role'] = user.role;
  return headers;
};

const notifyPricingUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-pricing-updated'));
  }
};

const getDefaultState = () => ({
  categories: structuredClone(SEED_MASTER_SERVICE_CATEGORIES),
  packages: structuredClone(SEED_SPA_SERVICE_PACKAGES),
  addons: structuredClone(SEED_SPA_ADDONS_SURCHARGES),
  adminCaps: structuredClone(SEED_ADMIN_SURCHARGE_CAPS),
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu bảng giá dịch vụ thất bại.');
    err.status = res.status;
    err.code = data?.code;
    err.violations = data?.violations;
    throw err;
  }
  return data;
};

export const spaPricingService = {
  getStateSync() {
    const cached = storage.get(SPA_PRICING_CACHE_KEY);
    return cached && Array.isArray(cached.packages) ? cached : getDefaultState();
  },

  async getState() {
    try {
      const data = await apiCall('/api/spa-pricing/state', { method: 'GET' });
      if (data && Array.isArray(data.packages)) {
        storage.set(SPA_PRICING_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback to local cache
    }
    const local = this.getStateSync();
    storage.set(SPA_PRICING_CACHE_KEY, local);
    return local;
  },

  async savePackage(payload) {
    const isEdit = Boolean(payload.id);
    const url = isEdit
      ? `/api/spa-pricing/packages/${encodeURIComponent(payload.id)}`
      : '/api/spa-pricing/packages';
    const data = await apiCall(url, {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPricingUpdated();
    return data;
  },

  async adminReviewPackage(pkgId, payload) {
    const data = await apiCall(`/api/admin/spa-pricing/packages/${encodeURIComponent(pkgId)}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPricingUpdated();
    return data;
  },

  async adminSaveCategory(payload) {
    const data = await apiCall('/api/admin/spa-pricing/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPricingUpdated();
    return data;
  },

  async saveAddons(spaAccountId, payload) {
    const data = await apiCall(`/api/spa-pricing/addons/${encodeURIComponent(spaAccountId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPricingUpdated();
    return data;
  },

  async adminUpdateSurchargeCaps(caps) {
    const data = await apiCall('/api/admin/spa-pricing/caps', {
      method: 'PUT',
      body: JSON.stringify({ caps }),
    });
    await this.getState();
    notifyPricingUpdated();
    return data;
  },
};

export default spaPricingService;
