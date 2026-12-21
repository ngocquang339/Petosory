import { storage } from '../utils/storage.js';

const SPA_PET_CRM_CACHE_KEY = 'petosory_spa_pet_crm_v1';

export const PET_TEMPERAMENT_OPTIONS = [
  'Sợ máy sấy ồn',
  'Sợ nước vùng mặt/tai',
  'Nhạy cảm khi cắt móng',
  'Cần rọ mõm nhẹ khi chải gỡ rối',
  'Thân thiện, dễ hợp tác',
  'Nhát người lạ — cần làm quen chậm',
];

export const PET_ALLERGY_OPTIONS = [
  'Dị ứng ngũ cốc (Grain-free)',
  'Dị ứng thịt gà / gia cầm',
  'Da nhạy cảm — dùng sữa tắm yến mạch',
  'Dị ứng tinh dầu hương liệu mạnh',
  'Không ghi nhận dị ứng',
];

export const SENSITIVITY_LEVELS = [
  { id: 'LOW', label: 'Thấp — Dễ hợp tác', cls: 'bg-emerald-100 text-emerald-700' },
  { id: 'MEDIUM', label: 'Trung bình — Cần lưu ý nhẹ', cls: 'bg-amber-100 text-amber-800' },
  { id: 'HIGH', label: 'Cao — Nhạy cảm đặc biệt', cls: 'bg-rose-100 text-rose-700' },
];

export const INTERNAL_FLAG_TYPES = [
  { id: 'PET_CARE_NOTE', label: 'Ghi chú đặc tính thú cưng (cắt móng / rọ mõm nhẹ)' },
  { id: 'LATE_ARRIVAL', label: 'Lịch sử đến muộn hơn giờ hẹn' },
  { id: 'NO_SHOW_HISTORY', label: 'Lịch sử vắng mặt / bom lịch' },
];

export const SEED_SPA_CRM_CONFIG = {
  id: 'default',
  maskPhoneAfterService: true,
  maxAutoRemindersPerWeek: 2,
  comboCommissionRate: 0.1,
};

export const SEED_PET_PASSPORTS = [
  {
    id: 'pp-mochi-1',
    customerUserId: 'usr-101',
    customerEmail: 'customer@petosory.vn',
    ownerName: 'Nguyễn Thị Hương',
    ownerPhone: '0912345678',
    petName: 'Mochi',
    species: 'dog',
    breed: 'Poodle Toy',
    weightKg: 6.5,
    allergies: ['Dị ứng ngũ cốc (Grain-free)', 'Da nhạy cảm — dùng sữa tắm yến mạch'],
    vaccinationHistory: [
      { name: 'Vắc-xin 7 bệnh tổng hợp', date: '2026-04-12', validUntil: '2027-04-12' },
      { name: 'Tiêm phòng Dại (Rabies)', date: '2026-05-01', validUntil: '2027-05-01' },
    ],
    temperamentTraits: ['Sợ máy sấy ồn', 'Nhạy cảm khi cắt móng'],
    sensitivityLevel: 'MEDIUM',
    shareWithShops: true,
    styleReferencePhotos: [
      {
        url: 'https://images.unsplash.com/photo-1591769225440-811ad7d6eab3?auto=format&fit=crop&w=800&q=80',
        caption: 'Kiểu cắt Teddy đầu tròn 12mm — giữ lông tai mềm',
        addedBy: 'Trần Văn Quản Lý (Spa)',
        at: '10/12/2026',
      },
    ],
    spaProfessionalNotes: [
      {
        id: 'pn-seed-1',
        spaName: 'Petosory Flagship Spa & Pet Hotel',
        note: 'Bé hơi giật mình khi bật máy sấy công suất lớn; ưu tiên sấy nhiệt ấm tốc độ vừa và vuốt ve cổ.',
        sensitivityLevel: 'MEDIUM',
        addedBy: 'Lê Minh Thư (Master Groomer)',
        at: '10/12/2026',
      },
    ],
    updatedAt: '10/12/2026',
  },
  {
    id: 'pp-lucky-2',
    customerUserId: 'usr-101',
    customerEmail: 'customer@petosory.vn',
    ownerName: 'Nguyễn Thị Hương',
    ownerPhone: '0912345678',
    petName: 'Lucky',
    species: 'cat',
    breed: 'Mèo Anh Lông Ngắn (ALN)',
    weightKg: 4.2,
    allergies: ['Dị ứng thịt gà / gia cầm'],
    vaccinationHistory: [
      { name: 'Vắc-xin 4 bệnh cho mèo', date: '2026-06-15', validUntil: '2027-06-15' },
    ],
    temperamentTraits: ['Sợ nước vùng mặt/tai', 'Nhát người lạ — cần làm quen chậm'],
    sensitivityLevel: 'HIGH',
    shareWithShops: false,
    styleReferencePhotos: [],
    spaProfessionalNotes: [],
    updatedAt: '12/12/2026',
  },
];

export const SEED_PREPAID_COMBOS = [
  {
    id: 'cmb-ozone-5plus1',
    spaAccountId: 'spa-acct-1',
    spaName: 'Petosory Flagship Spa & Pet Hotel',
    title: 'Combo Tắm Sục Ozone 5 Buổi — Tặng 1 Buổi (Tổng 6 buổi)',
    description: 'Áp dụng cho Chó/Mèo dưới 10kg. Bao gồm tắm sục khử khuẩn, vệ sinh tai, cắt mài móng và vắt tuyến hôi. Tiền được Admin giữ ký quỹ & giải ngân theo từng buổi thực tế.',
    paidSessions: 5,
    bonusSessions: 1,
    totalSessions: 6,
    totalPrice: 900000,
    validityDays: 120,
    isActive: true,
    createdAt: '01/12/2026',
  },
  {
    id: 'cmb-monthly-vip',
    spaAccountId: 'spa-acct-1',
    spaName: 'Petosory Flagship Spa & Pet Hotel',
    title: 'Thẻ Tháng Grooming & Cắt Tỉa VIP (4 Buổi / 60 ngày)',
    description: 'Chăm sóc định kỳ mỗi 2 tuần: 2 buổi cắt tỉa tạo kiểu + 2 buổi tắm dưỡng lông mềm mượt.',
    paidSessions: 4,
    bonusSessions: 0,
    totalSessions: 4,
    totalPrice: 1200000,
    validityDays: 60,
    isActive: true,
    createdAt: '05/12/2026',
  },
];

export const SEED_REMINDER_RULES = [
  {
    id: 'rem-rule-21d',
    spaAccountId: 'spa-acct-1',
    title: 'Nhắc tắm & cắt tỉa định kỳ chu kỳ 21 ngày',
    cycleDays: 21,
    promoCode: 'KHACHQUEN15',
    promoOffer: 'Ưu đãi khách quen giảm 15% khi đặt lại trong 7 ngày',
    messageTemplate: 'Đã đến chu kỳ 21 ngày làm đẹp cho bé! Đặt lịch lại ngay để giữ bộ lông mềm mượt và nhận ưu đãi khách quen 15%.',
    isActive: true,
    createdAt: '05/12/2026',
  },
];

export const maskRealPhone = (phone = '') => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 7) return '*** (Đã ẩn bảo mật)';
  return `${digits.slice(0, 4)} *** ${digits.slice(-3)}`;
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

const notifyPetCrmUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-pet-crm-updated'));
  }
};

const getDefaultState = () => ({
  passports: [],
  combos: structuredClone(SEED_PREPAID_COMBOS),
  passes: [],
  reminderRules: structuredClone(SEED_REMINDER_RULES),
  reminderLogs: [],
  internalFlags: [],
  twoWayReviews: [],
  config: structuredClone(SEED_SPA_CRM_CONFIG),
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu Pet CRM thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const spaPetCrmService = {
  getStateSync() {
    const cached = storage.get(SPA_PET_CRM_CACHE_KEY);
    return cached && Array.isArray(cached.combos) ? cached : getDefaultState();
  },

  async getState() {
    try {
      const data = await apiCall('/api/spa-crm/state', { method: 'GET' });
      if (data && Array.isArray(data.combos)) {
        storage.set(SPA_PET_CRM_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback
    }
    return this.getStateSync();
  },

  // 1. Shared Pet Passport
  async upsertCustomerPassport(payload) {
    const data = await apiCall('/api/spa-crm/passports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async spaAppendPassportNote(passportId, payload) {
    const data = await apiCall(`/api/spa-crm/passports/${encodeURIComponent(passportId)}/spa-note`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  // 2. Prepaid Combos & QR Passes (Progressive Per-Session Escrow)
  async createCombo(payload) {
    const data = await apiCall('/api/spa-crm/combos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async purchaseCombo(comboId, payload) {
    const data = await apiCall(`/api/spa-crm/combos/${encodeURIComponent(comboId)}/purchase`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async redeemPassByQr({ qrToken, note = '' }) {
    const data = await apiCall('/api/spa-crm/passes/redeem-qr', {
      method: 'POST',
      body: JSON.stringify({ qrToken, note }),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async adminToggleComboEscrowFreeze(passId, { freeze, reason = '' }) {
    const data = await apiCall(`/api/admin/spa-crm/passes/${encodeURIComponent(passId)}/escrow-freeze`, {
      method: 'POST',
      body: JSON.stringify({ freeze, reason }),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  // 3. Auto-Reminders, Internal Flags & Two-Way Reviews
  async createReminderRule(payload) {
    const data = await apiCall('/api/spa-crm/reminder-rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async sendAutoReminder(payload) {
    const data = await apiCall('/api/spa-crm/reminders/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async createInternalFlag(payload) {
    const data = await apiCall('/api/spa-crm/internal-flags', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async adminModerateInternalFlag(flagId, { status, reason = '' }) {
    const data = await apiCall(`/api/admin/spa-crm/internal-flags/${encodeURIComponent(flagId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ status, reason }),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async submitTwoWayReview(payload) {
    const data = await apiCall('/api/spa-crm/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },

  async adminUpdateCrmConfig(payload) {
    const data = await apiCall('/api/admin/spa-crm/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyPetCrmUpdated();
    return data;
  },
};

export default spaPetCrmService;
