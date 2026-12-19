import { storage } from '@/shared/utils/storage.js';

const GOVERNANCE_CACHE_KEY = 'petosory_catalog_governance_v1';

export const DEFAULT_NEAR_EXPIRY_DAYS = 45;

export const PET_SPECIES = [
  { id: 'all', label: 'Mọi loài thú cưng', emoji: '🌟' },
  { id: 'both', label: 'Chó & Mèo', emoji: '🐾' },
  { id: 'dog', label: 'Chó', emoji: '🐶' },
  { id: 'cat', label: 'Mèo', emoji: '🐱' },
  { id: 'hamster', label: 'Hamster', emoji: '🐹' },
  { id: 'bird', label: 'Chim cảnh', emoji: '🐦' },
  { id: 'fish', label: 'Cá cảnh', emoji: '🐠' },
  { id: 'rabbit', label: 'Thỏ & Bò sát', emoji: '🐰' },
];

export const PET_LIFE_STAGES = [
  { id: 'all', label: 'Mọi độ tuổi' },
  { id: 'baby', label: 'Con nhỏ (Puppy / Kitten)' },
  { id: 'adult', label: 'Trưởng thành' },
  { id: 'senior', label: 'Lão hóa / Cao tuổi' },
];

export const PET_HEALTH_TAGS = [
  { id: 'pregnant', label: 'Đang mang thai / Cho con bú' },
  { id: 'sterilized', label: 'Đã triệt sản' },
  { id: 'grain_free', label: 'Dị ứng ngũ cốc (Grain-Free)' },
  { id: 'sensitive_stomach', label: 'Tiêu hóa nhạy cảm' },
  { id: 'skin_coat', label: 'Dưỡng da & lông' },
  { id: 'joint_care', label: 'Hỗ trợ xương khớp' },
  { id: 'weight_control', label: 'Kiểm soát cân nặng' },
  { id: 'urinary_care', label: 'Hỗ trợ đường tiết niệu' },
];

export const DEFAULT_MASTER_BRANDS = [
  'Royal Canin',
  'Me-O',
  'Cature',
  'SOS',
  'Nourse',
  'Petosory Home',
  'Petosory Safe',
  'PetToy',
  'Whiskas',
  'SmartHeart',
  'Nutrience',
  'GimCat',
  'Beaphar',
  'TropiClean',
  'Petosory',
];

export const DEFAULT_BANNED_KEYWORDS = [
  'hàng giả',
  'hàng nhái',
  'xách tay lậu',
  'không rõ nguồn gốc',
  'kháng sinh kê đơn',
  'thuốc mê',
  'chất cấm',
  'kích dục',
  'siêu cấp rep 1:1',
];

export const CSV_TEMPLATE_COLUMNS = [
  'sku',
  'name',
  'brand',
  'category',
  'petType',
  'breed',
  'lifeStage',
  'healthTags',
  'price',
  'originalPrice',
  'stock',
  'safetyStock',
  'ingredients',
  'batchCode',
  'expiryDate',
  'isNearExpiryClearance',
  'variants',
  'description',
];

export const MAJOR_FIELD_LABELS = {
  name: 'Tên sản phẩm',
  image: 'Ảnh đại diện',
  category: 'Danh mục gốc',
  ingredients: 'Thành phần sản phẩm',
  priceSpike: 'Biến động giá vượt ngưỡng (>40%)',
};

export const SEED_CATALOG_PROPOSALS = [
  {
    id: 'prop-brand-orijen',
    proposalType: 'BRAND',
    proposedName: 'Orijen Canada',
    proposedSlug: 'orijen-canada',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    ownerEmail: 'shop@petosory.vn',
    description: 'Thương hiệu hạt hữu cơ Grain-Free nhập khẩu Canada — đã có giấy ủy quyền đại lý chính hãng.',
    proofUrl: 'https://www.orijenpetfoods.com',
    status: 'PENDING',
    adminNote: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: '14/12/2026 11:20',
  },
  {
    id: 'prop-cat-smallpet',
    proposalType: 'CATEGORY',
    proposedName: 'Đồ dùng Hamster & Chim cảnh',
    proposedSlug: 'small-pet-bird',
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    ownerEmail: 'meowhouse@petosory.vn',
    description: 'Đề xuất bổ sung ngành hàng lót chuồng gỗ nén, bánh xe chạy và cám dinh dưỡng cho Hamster, Vẹt.',
    proofUrl: '',
    status: 'PENDING',
    adminNote: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: '14/12/2026 16:05',
  },
];

export const SEED_OPERATIONAL_PENALTIES = [
  {
    id: 'pen-seed-1',
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    pointsDeducted: 5,
    reason: 'Hủy đơn hàng #ORD-8704 do hết hàng ảo (tồn kho niêm yết không khớp thực tế tại kho Tây Hồ).',
    orderId: 'ORD-8704',
    issuedBy: 'Quản trị viên Petosory',
    createdAt: '13/12/2026 17:30',
  },
];

/**
 * Split-Approval Policy Engine:
 * - Minor edits (stock, safetyStock, mild discount/price adjustment <= 40%, batches, variants pricing/stock, clearance flag)
 *   apply IMMEDIATELY without interrupting live sales.
 * - Major edits (name, image, category, ingredients, or abnormal >40% price swing) on an APPROVED product
 *   MUST be pushed to Admin re-approval queue (`PENDING_REAPPROVAL`) to prevent bait-and-switch fraud.
 */
export const classifyProductEdit = (prevProduct, nextPayload = {}) => {
  if (!prevProduct) {
    return { requiresReapproval: true, majorFieldsChanged: ['new'], minorFieldsChanged: [] };
  }

  const majorFieldsChanged = [];
  const minorFieldsChanged = [];

  const normStr = (v) => String(v ?? '').trim();

  if (nextPayload.name !== undefined && normStr(nextPayload.name) !== normStr(prevProduct.name)) {
    majorFieldsChanged.push('name');
  }
  if (nextPayload.image !== undefined && normStr(nextPayload.image) !== normStr(prevProduct.image)) {
    majorFieldsChanged.push('image');
  }
  if (
    nextPayload.category !== undefined &&
    normStr(nextPayload.category) !== normStr(prevProduct.category)
  ) {
    majorFieldsChanged.push('category');
  }
  if (
    nextPayload.ingredients !== undefined &&
    normStr(nextPayload.ingredients) !== normStr(prevProduct.ingredients || '')
  ) {
    majorFieldsChanged.push('ingredients');
  }

  // Detect mild price tweak vs extreme abnormal price swing (>40%)
  if (nextPayload.price !== undefined) {
    const prevPrice = Number(prevProduct.price) || 0;
    const nextPrice = Number(nextPayload.price) || 0;
    if (prevPrice > 0 && nextPrice > 0 && prevPrice !== nextPrice) {
      const changeRatio = Math.abs(nextPrice - prevPrice) / prevPrice;
      if (changeRatio > 0.4) {
        majorFieldsChanged.push('priceSpike');
      } else {
        minorFieldsChanged.push('price');
      }
    }
  }

  if (nextPayload.stock !== undefined && Number(nextPayload.stock) !== Number(prevProduct.stock)) {
    minorFieldsChanged.push('stock');
  }
  if (
    nextPayload.safetyStock !== undefined &&
    Number(nextPayload.safetyStock) !== Number(prevProduct.safetyStock ?? 10)
  ) {
    minorFieldsChanged.push('safetyStock');
  }
  if (nextPayload.variants !== undefined) minorFieldsChanged.push('variants');
  if (nextPayload.batches !== undefined) minorFieldsChanged.push('batches');
  if (nextPayload.petAttributes !== undefined) minorFieldsChanged.push('petAttributes');
  if (nextPayload.isNearExpiryClearance !== undefined) minorFieldsChanged.push('isNearExpiryClearance');
  if (nextPayload.description !== undefined && normStr(nextPayload.description) !== normStr(prevProduct.description)) {
    minorFieldsChanged.push('description');
  }

  const wasLiveApproved = (prevProduct.moderationStatus || 'APPROVED') === 'APPROVED';
  return {
    requiresReapproval: wasLiveApproved && majorFieldsChanged.length > 0,
    majorFieldsChanged,
    minorFieldsChanged,
  };
};

/**
 * Scan product text against Admin-managed banned keywords list.
 */
export const scanBannedKeywords = (text = '', bannedKeywords = DEFAULT_BANNED_KEYWORDS) => {
  const haystack = String(text || '').toLowerCase();
  if (!haystack) return [];
  const matched = [];
  (bannedKeywords || DEFAULT_BANNED_KEYWORDS).forEach((kw) => {
    const clean = String(kw || '').trim().toLowerCase();
    if (clean && haystack.includes(clean)) {
      matched.push(kw);
    }
  });
  return Array.from(new Set(matched));
};

/**
 * Analyze earliest batch expiry date vs Admin near-expiry threshold (default 45 days).
 */
export const analyzeProductExpiry = (
  product,
  thresholdDays = DEFAULT_NEAR_EXPIRY_DAYS,
  nowDate = new Date()
) => {
  const batches = Array.isArray(product?.batches) ? product.batches : [];
  const validBatches = batches
    .filter((b) => b && b.expiryDate && !Number.isNaN(new Date(b.expiryDate).getTime()))
    .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());

  if (validBatches.length === 0) {
    return {
      hasBatch: false,
      earliestExpiry: null,
      earliestBatchCode: null,
      daysRemaining: null,
      status: 'NO_BATCH',
      thresholdDays,
    };
  }

  const activeBatches = validBatches.filter((b) => Number(b.quantity ?? 1) > 0);
  const target = activeBatches[0] || validBatches[0];
  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
  const expDate = new Date(`${String(target.expiryDate).slice(0, 10)}T00:00:00`);
  const daysRemaining = Math.ceil((expDate.getTime() - todayStart) / 86400000);

  let status = 'OK';
  if (daysRemaining <= 0) {
    status = 'EXPIRED';
  } else if (daysRemaining <= thresholdDays) {
    status = product?.isNearExpiryClearance ? 'NEAR_EXPIRY_DECLARED' : 'NEAR_EXPIRY_UNDECLARED';
  }

  return {
    hasBatch: true,
    earliestExpiry: String(target.expiryDate).slice(0, 10),
    earliestBatchCode: target.batchCode || 'LOT-01',
    daysRemaining,
    status,
    thresholdDays,
  };
};

/**
 * Generate an Excel-compatible UTF-8 BOM CSV template following Admin schema.
 */
export const generateProductCsvTemplate = () => {
  const header = CSV_TEMPLATE_COLUMNS.join(',');
  const futureDate = new Date(Date.now() + 240 * 86400000).toISOString().slice(0, 10);
  const sampleRows = [
    [
      'SKU-RC-PUPPY',
      'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
      'Royal Canin',
      'food',
      'dog',
      'Poodle, Chihuahua, Corgi',
      'baby',
      'sensitive_stomach|skin_coat',
      '375000',
      '420000',
      '60',
      '12',
      'Protein gia cầm khử nước, gạo, mỡ động vật, dầu cá giàu DHA, khoáng chất thiết yếu',
      'LOT-RC2612',
      futureDate,
      'false',
      'Túi 800g:185000:25|Túi 2kg:375000:25|Bao 8kg:1290000:10',
      'Cập nhật giá ưu đãi nhẹ & tồn kho cho hạt Royal Canin Mini Puppy chính hãng',
    ],
    [
      'SKU-HAM-MIX-500',
      'Hạt hỗn hợp ngũ cốc & sâu khô dinh dưỡng cho Hamster 500g',
      'SmartHeart',
      'food',
      'hamster',
      'Hamster Bear, Winter White, Robo',
      'all',
      'skin_coat',
      '65000',
      '78000',
      '40',
      '8',
      'Hạt kê vàng, yến mạch cán, hạt hướng dương tách vỏ, sâu gạo sấy lạnh, vitamin tổng hợp',
      'LOT-HM2612',
      futureDate,
      'false',
      'Gói 500g:65000:25|Hũ 1kg:118000:15',
      'Thức ăn hỗn hợp giàu đạm tự nhiên ít béo giúp Hamster khỏe mạnh mượt lông',
    ],
  ];

  const escapeCell = (val) => {
    const s = String(val ?? '');
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  return (
    '\uFEFF' +
    [header, ...sampleRows.map((row) => row.map(escapeCell).join(','))].join('\r\n')
  );
};

/**
 * RFC-4180 CSV/TSV parser supporting quoted fields, Vietnamese UTF-8 BOM, and Excel CSV exports.
 */
export const parseProductCsv = (rawText = '') => {
  const cleanText = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];

  const firstLine = cleanText.split(/\r?\n/)[0] || '';
  const delimiter =
    firstLine.includes('\t') && !firstLine.includes(',')
      ? '\t'
      : firstLine.includes(';') && !firstLine.includes(',')
      ? ';'
      : ',';

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());

  return rows.slice(1).map((cols, idx) => {
    const obj = { _rowNumber: idx + 2 };
    headers.forEach((h, cIdx) => {
      obj[h] = cols[cIdx] ?? '';
    });
    return obj;
  });
};

/**
 * Parse shorthand variant syntax from CSV: "500g:185000:25|2kg:375000:20"
 */
export const parseVariantsShorthand = (str = '', fallbackSku = 'SKU') => {
  const raw = String(str || '').trim();
  if (!raw) return [];
  return raw
    .split('|')
    .map((chunk, idx) => {
      const [label, priceStr, stockStr] = chunk.split(':').map((x) => String(x || '').trim());
      if (!label) return null;
      return {
        id: `var-${Date.now()}-${idx}`,
        label,
        sku: `${fallbackSku}-V${idx + 1}`,
        price: Math.max(1000, Number(priceStr) || 0),
        stock: Math.max(0, Math.floor(Number(stockStr) || 0)),
      };
    })
    .filter(Boolean);
};

// ===================== FRONTEND GOVERNANCE API CLIENT =====================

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

const notifyGovernanceUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:catalog-governance-updated'));
  }
};

const getDefaultGovernanceState = () => ({
  config: {
    nearExpiryThresholdDays: DEFAULT_NEAR_EXPIRY_DAYS,
    bannedKeywords: [...DEFAULT_BANNED_KEYWORDS],
    masterBrands: [...DEFAULT_MASTER_BRANDS],
    csvTemplateColumns: [...CSV_TEMPLATE_COLUMNS],
    petSpecies: PET_SPECIES,
    lifeStages: PET_LIFE_STAGES,
    healthTags: PET_HEALTH_TAGS,
  },
  proposals: structuredClone(SEED_CATALOG_PROPOSALS),
  penalties: structuredClone(SEED_OPERATIONAL_PENALTIES),
  shopOperationalMetrics: [],
});

const apiCall = async (url, options = {}) => {
  try {
    const res = await fetch(url, {
      ...options,
      headers: { ...getAuthHeaders(), ...(options.headers || {}) },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status >= 400 && res.status < 500 && data?.message) {
        const err = new Error(data.message);
        err.status = res.status;
        err.code = data.code;
        err.data = data;
        throw err;
      }
      return null;
    }
    return data;
  } catch (err) {
    if (err?.status >= 400 && err?.status < 500) throw err;
    return null;
  }
};

export const catalogGovernanceService = {
  getGovernanceStateSync() {
    const cached = storage.get(GOVERNANCE_CACHE_KEY);
    return cached && cached.config ? cached : getDefaultGovernanceState();
  },

  async getGovernanceState() {
    const data = await apiCall('/api/catalog/governance', { method: 'GET' });
    if (data?.config) {
      storage.set(GOVERNANCE_CACHE_KEY, data);
      return data;
    }
    const local = this.getGovernanceStateSync();
    storage.set(GOVERNANCE_CACHE_KEY, local);
    return local;
  },

  async updateGovernanceConfig(patch) {
    const data = await apiCall('/api/admin/catalog/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (data?.config) {
      const current = this.getGovernanceStateSync();
      const merged = { ...current, config: data.config };
      storage.set(GOVERNANCE_CACHE_KEY, merged);
      notifyGovernanceUpdated();
      return data.config;
    }
    const current = this.getGovernanceStateSync();
    const nextConfig = { ...current.config, ...patch };
    storage.set(GOVERNANCE_CACHE_KEY, { ...current, config: nextConfig });
    notifyGovernanceUpdated();
    return nextConfig;
  },

  async submitProposal(payload) {
    const data = await apiCall('/api/catalog/proposals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.proposal) {
      const current = this.getGovernanceStateSync();
      storage.set(GOVERNANCE_CACHE_KEY, {
        ...current,
        proposals: [data.proposal, ...(current.proposals || [])],
      });
      notifyGovernanceUpdated();
      return data.proposal;
    }
    const current = this.getGovernanceStateSync();
    const created = {
      id: `prop-${Date.now()}`,
      proposalType: payload.proposalType === 'CATEGORY' ? 'CATEGORY' : 'BRAND',
      proposedName: String(payload.proposedName || '').trim(),
      proposedSlug: String(payload.proposedSlug || '').trim(),
      shopId: payload.shopId || 'shop-flagship',
      shopName: payload.shopName || 'Petosory Flagship Store',
      ownerEmail: payload.ownerEmail || 'shop@petosory.vn',
      description: String(payload.description || '').trim(),
      proofUrl: String(payload.proofUrl || '').trim(),
      status: 'PENDING',
      adminNote: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toLocaleDateString('vi-VN'),
    };
    storage.set(GOVERNANCE_CACHE_KEY, {
      ...current,
      proposals: [created, ...(current.proposals || [])],
    });
    notifyGovernanceUpdated();
    return created;
  },

  async reviewProposal(proposalId, { decision, adminNote = '' }) {
    const data = await apiCall(`/api/admin/catalog/proposals/${encodeURIComponent(proposalId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminNote }),
    });
    if (data?.proposal) {
      await this.getGovernanceState();
      notifyGovernanceUpdated();
      if (data.addedCategory && typeof window !== 'undefined') {
        const cats = storage.get('product_categories', []);
        if (Array.isArray(cats) && !cats.some((c) => c.id === data.addedCategory.id)) {
          storage.set('product_categories', [...cats, data.addedCategory]);
        }
        window.dispatchEvent(new CustomEvent('petosory:categories-updated'));
      }
      return data;
    }
    throw new Error('Không thể xử lý đề xuất lúc này.');
  },

  async bulkImportProducts(rows, shopName = 'Petosory Flagship Store') {
    const data = await apiCall('/api/products/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ rows, shopName }),
    });
    if (data) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:products-updated'));
      }
      return data;
    }
    throw new Error('Không kết nối được máy chủ để import hàng loạt.');
  },

  async enforceNearExpiry(thresholdDays) {
    const data = await apiCall('/api/admin/products/enforce-expiry', {
      method: 'POST',
      body: JSON.stringify({ thresholdDays }),
    });
    if (data) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:products-updated'));
      }
      notifyGovernanceUpdated();
      return data;
    }
    throw new Error('Không thể chạy quét kiểm soát cận date.');
  },

  async issueOperationalPenalty(shopId, { shopName, points, reason, orderId = '' }) {
    const data = await apiCall(`/api/admin/shops/${encodeURIComponent(shopId)}/operational-penalty`, {
      method: 'POST',
      body: JSON.stringify({ shopName, points, reason, orderId }),
    });
    if (data?.penalty) {
      await this.getGovernanceState();
      notifyGovernanceUpdated();
      return data;
    }
    throw new Error('Không thể ghi nhận trừ điểm vận hành.');
  },
};

export default catalogGovernanceService;
