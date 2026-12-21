import { storage } from '../utils/storage.js';

const SPA_SCHEDULING_CACHE_KEY = 'petosory_spa_scheduling_staff_v1';

export const WEEK_DAYS = [
  { id: 'MON', label: 'T2' },
  { id: 'TUE', label: 'T3' },
  { id: 'WED', label: 'T4' },
  { id: 'THU', label: 'T5' },
  { id: 'FRI', label: 'T6' },
  { id: 'SAT', label: 'T7' },
  { id: 'SUN', label: 'CN' },
];

export const SHIFT_OPTIONS = [
  { id: 'FULL', label: 'Cả ngày (08:00-20:00)', short: 'Cả ngày', cls: 'bg-emerald-100 text-emerald-800' },
  { id: 'MORNING', label: 'Ca sáng (08:00-14:00)', short: 'Sáng', cls: 'bg-sky-100 text-sky-800' },
  { id: 'AFTERNOON', label: 'Ca chiều (14:00-20:30)', short: 'Chiều', cls: 'bg-amber-100 text-amber-800' },
  { id: 'OFF', label: 'Nghỉ ca', short: 'Nghỉ', cls: 'bg-slate-200 text-slate-600' },
];

export const COMPLAINT_CATEGORIES = [
  { id: 'ROUGH_HANDLING', label: 'Thao tác mạnh tay / làm đau thú cưng' },
  { id: 'PET_INJURY', label: 'Gây trầy xước / cắt phạm da bé' },
  { id: 'BAD_ATTITUDE', label: 'Đối xử thiếu kiên nhẫn / quát mắng thú cưng' },
];

export const GROOMER_STATUS_META = {
  ACTIVE: {
    label: 'Đang nhận lịch',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300',
  },
  WARNED: {
    label: 'Bị Admin cảnh cáo',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300',
  },
  SUSPENDED: {
    label: 'Tạm đình chỉ (Khiếu nại)',
    cls: 'bg-rose-600 text-white border-rose-700',
  },
};

export const SEED_GROOMER_PROFILES = [
  {
    id: 'grm-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    subAccountId: 'ssub-grm-1',
    fullName: 'Lê Minh Thư',
    avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=240&q=80',
    yearsExperience: 6,
    specialties: ['Chuyên cắt tỉa Poodle & Bichon chuẩn Hàn', 'Tạo form đầu tròn Teddy', 'Xử lý lông rối nhẹ nhàng'],
    bio: 'Master Groomer đạt chứng chỉ CKA hạng A với hơn 6 năm kinh nghiệm tạo kiểu Poodle, Bichon và chăm sóc bé nhát nước.',
    portfolioImages: [
      {
        title: 'Poodle Toy cắt kiểu Teddy Hàn Quốc',
        url: 'https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=600&q=80',
      },
      {
        title: 'Bichon Frise sấy chải bông tròn',
        url: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80',
      },
    ],
    weeklySchedule: {
      MON: 'FULL',
      TUE: 'FULL',
      WED: 'OFF',
      THU: 'FULL',
      FRI: 'FULL',
      SAT: 'FULL',
      SUN: 'MORNING',
    },
    blockedLeaves: [], // [{ id, date: 'YYYY-MM-DD', reason: 'Nghỉ ốm đột xuất' }]
    commissionRatePercent: 30,
    rating: 4.9,
    reviewCount: 128,
    complaintCount: 0,
    status: 'ACTIVE',
    adminWarningNote: null,
  },
  {
    id: 'grm-2',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    subAccountId: 'ssub-grm-2',
    fullName: 'Phạm Quốc Bảo',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
    yearsExperience: 4,
    specialties: ['Chuyên tắm sấy chó lớn (Golden, Husky, Corgi)', 'Tắm trị liệu sục Ozone', 'Giữ bé năng động an toàn'],
    bio: 'Kỹ thuật viên chuyên dòng chó lớn nhiều lông 2 lớp, có kỹ năng làm dịu thú cưng năng động và sấy khử ẩm sâu.',
    portfolioImages: [
      {
        title: 'Golden Retriever tắm sục Ozone dưỡng lông',
        url: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
      },
      {
        title: 'Corgi cắt tỉa gọn mông đào',
        url: 'https://images.unsplash.com/photo-1612536057832-2ff7ead58194?auto=format&fit=crop&w=600&q=80',
      },
    ],
    weeklySchedule: {
      MON: 'FULL',
      TUE: 'OFF',
      WED: 'FULL',
      THU: 'FULL',
      FRI: 'FULL',
      SAT: 'FULL',
      SUN: 'FULL',
    },
    blockedLeaves: [],
    commissionRatePercent: 25,
    rating: 4.8,
    reviewCount: 84,
    complaintCount: 0,
    status: 'ACTIVE',
    adminWarningNote: null,
  },
  {
    id: 'grm-3',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    subAccountId: null,
    fullName: 'Nguyễn Ngọc Mai',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    yearsExperience: 5,
    specialties: ['Chuyên tắm mèo sợ nước (Cat-Friendly)', 'Chải rụng lông Mèo Anh / Ba Tư', 'Vệ sinh tai & móng nhẹ nhàng'],
    bio: 'Chứng nhận Cat-Friendly Groomer, chuyên chăm sóc mèo nhát bằng kỹ thuật sấy êm giảm ồn không gây stress.',
    portfolioImages: [
      {
        title: 'Mèo Anh Lông Ngắn tắm bông không stress',
        url: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
      },
    ],
    weeklySchedule: {
      MON: 'AFTERNOON',
      TUE: 'FULL',
      WED: 'FULL',
      THU: 'OFF',
      FRI: 'FULL',
      SAT: 'FULL',
      SUN: 'FULL',
    },
    blockedLeaves: [],
    commissionRatePercent: 28,
    rating: 5.0,
    reviewCount: 96,
    complaintCount: 0,
    status: 'ACTIVE',
    adminWarningNote: null,
  },
];

export const SEED_SCHEDULING_CONFIG = {
  spaAccountId: 'spa-acct-1',
  autoConfirmOnlineBookings: false,
  allowCustomerGroomerSelection: true,
  responseSlaHours: 2,
  maxComplaintsBeforeAlert: 2,
  lateRescheduleCount: 0,
  lateCancelCount: 0,
  slaBreachCount: 0,
  operationalScore: 100,
};

export const SEED_GROOMER_COMPLAINTS = [
  {
    id: 'gcmp-seed-1',
    spaAccountId: 'spa-acct-1',
    groomerId: 'grm-2',
    groomerName: 'Phạm Quốc Bảo',
    bookingId: 'BK-SEED-01',
    customerName: 'Trần Minh Quân',
    customerEmail: 'quan.tran@petosory.vn',
    severity: 'MEDIUM',
    category: 'ROUGH_HANDLING',
    description: 'Bé Corgi hơi sợ máy sấy, nhân viên giữ dây cổ hơi chặt khiến bé hoảng.',
    status: 'OPEN',
    adminActionNote: null,
    reviewedBy: null,
    createdAt: '18/12/2026 16:20',
  },
];

// ===================== PURE HELPERS =====================

export const getDayCodeFromDateIso = (dateIso) => {
  if (!dateIso) return 'MON';
  const d = new Date(`${dateIso}T09:00:00`);
  if (Number.isNaN(d.getTime())) return 'MON';
  const map = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[d.getDay()] || 'MON';
};

export const isGroomerAvailableOnDate = (groomer, dateIso) => {
  if (!groomer) return { available: false, reason: 'Không tìm thấy thợ' };
  if (groomer.status === 'SUSPENDED') {
    return { available: false, reason: 'Thợ đang bị Admin tạm đình chỉ do khiếu nại' };
  }
  const leave = (groomer.blockedLeaves || []).find((lv) => lv.date === dateIso);
  if (leave) {
    return { available: false, reason: `Nghỉ đột xuất (${leave.reason || 'Bận đột xuất'})` };
  }
  const dayCode = getDayCodeFromDateIso(dateIso);
  const shift = groomer.weeklySchedule?.[dayCode] || 'FULL';
  if (shift === 'OFF') {
    return { available: false, reason: `Nghỉ lịch trực tuần (${dayCode})` };
  }
  return { available: true, shift };
};

export const computeSpaOperationalScore = (cfg = {}) => {
  const slaBreaches = Number(cfg.slaBreachCount) || 0;
  const lateResched = Number(cfg.lateRescheduleCount) || 0;
  const lateCancels = Number(cfg.lateCancelCount) || 0;
  const penalty = slaBreaches * 8 + lateResched * 4 + lateCancels * 6;
  return Math.max(20, 100 - penalty);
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

const notifySchedulingUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-scheduling-updated'));
    window.dispatchEvent(new CustomEvent('petosory:bookings-updated'));
  }
};

const getDefaultState = () => ({
  groomers: structuredClone(SEED_GROOMER_PROFILES),
  config: structuredClone(SEED_SCHEDULING_CONFIG),
  complaints: structuredClone(SEED_GROOMER_COMPLAINTS),
  proposals: [],
  walkInSummary: {
    onlineCount: 0,
    walkInCount: 0,
    onlineRevenue: 0,
    walkInRevenue: 0,
    onlinePlatformCommission: 0,
    walkInPlatformCommission: 0,
  },
  groomerCommissions: [],
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu quản lý nhân sự & lịch hẹn thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const spaSchedulingService = {
  getStateSync() {
    const cached = storage.get(SPA_SCHEDULING_CACHE_KEY);
    return cached && Array.isArray(cached.groomers) ? cached : getDefaultState();
  },

  async getState() {
    try {
      const data = await apiCall('/api/spa-scheduling/state', { method: 'GET' });
      if (data && Array.isArray(data.groomers)) {
        storage.set(SPA_SCHEDULING_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback
    }
    const local = this.getStateSync();
    storage.set(SPA_SCHEDULING_CACHE_KEY, local);
    return local;
  },

  async saveGroomer(payload) {
    const isEdit = Boolean(payload.id);
    const url = isEdit
      ? `/api/spa-scheduling/groomers/${encodeURIComponent(payload.id)}`
      : '/api/spa-scheduling/groomers';
    const data = await apiCall(url, {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async blockGroomerSuddenLeave(groomerId, { date, reason }) {
    const data = await apiCall(
      `/api/spa-scheduling/groomers/${encodeURIComponent(groomerId)}/block-leave`,
      {
        method: 'POST',
        body: JSON.stringify({ date, reason }),
      }
    );
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async updateConfig(payload) {
    const data = await apiCall('/api/spa-scheduling/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async createWalkInBooking(payload) {
    const data = await apiCall('/api/spa-scheduling/walk-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async proposeBookingChange(bookingId, payload) {
    const data = await apiCall(
      `/api/spa-scheduling/bookings/${encodeURIComponent(bookingId)}/propose-change`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async respondToProposal(bookingId, { accept, note = '' }) {
    const data = await apiCall(
      `/api/spa-scheduling/bookings/${encodeURIComponent(bookingId)}/respond-proposal`,
      {
        method: 'POST',
        body: JSON.stringify({ accept: Boolean(accept), note }),
      }
    );
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async submitGroomerComplaint(payload) {
    const data = await apiCall('/api/spa-scheduling/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async adminActOnComplaint(complaintId, { action, adminActionNote = '' }) {
    const data = await apiCall(
      `/api/admin/spa-scheduling/complaints/${encodeURIComponent(complaintId)}/action`,
      {
        method: 'POST',
        body: JSON.stringify({ action, adminActionNote }),
      }
    );
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },

  async adminEnforceSla({ simulateOverdueBookingId = null } = {}) {
    const data = await apiCall('/api/admin/spa-scheduling/enforce-sla', {
      method: 'POST',
      body: JSON.stringify({ simulateOverdueBookingId }),
    });
    await this.getState();
    notifySchedulingUpdated();
    return data;
  },
};

export default spaSchedulingService;
