import { storage } from '../utils/storage.js';

const CRM_CACHE_KEY = 'petosory_crm_chat_reviews_v1';

const ALLOWED_CHAT_IMG_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
const MAX_CHAT_IMG_BYTES = 5 * 1024 * 1024; // 5MB raw

/**
 * Validate & resize/compress a chat image on the client so uploads are crisp and lightweight.
 */
export const compressChatImageFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Không tìm thấy tệp ảnh.'));
    const mime = String(file.type || '').toLowerCase();
    if (!ALLOWED_CHAT_IMG_MIMES.has(mime)) {
      return reject(new Error('Chỉ hỗ trợ tệp ảnh JPG, PNG, WEBP hoặc GIF.'));
    }
    if (file.size <= 0 || file.size > MAX_CHAT_IMG_BYTES) {
      return reject(new Error('Dung lượng ảnh tối đa là 5MB.'));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (mime === 'image/gif' && dataUrl.length <= 500000) {
        return resolve(dataUrl);
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const MAX_DIM = 1080;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });

export const DEFAULT_CRM_CONFIG = {
  blockPhoneNumbers: true,
  blockBankAccounts: true,
  blockExternalLinks: true,
  maskCompletedOrderPii: true,
  maxBroadcastsPerWeek: 2,
};

export const CRM_SEGMENTS = [
  { id: 'ALL_BUYERS', label: 'Tất cả khách đã từng mua' },
  { id: 'CAT_OWNERS', label: 'Nhóm khách nuôi Mèo' },
  { id: 'LARGE_DOG_OWNERS', label: 'Nhóm khách nuôi Chó lớn' },
  { id: 'HIGH_SPEND', label: 'Khách chi tiêu cao (≥ 2 triệu)' },
  { id: 'REORDER_DUE', label: 'Khách sắp hết chu kỳ ăn bao hạt cũ' },
];

export const REVIEW_REPORT_REASONS = [
  'Đánh giá rác / spam không liên quan đến sản phẩm',
  'Ngôn từ thô tục, xúc phạm nhân viên hoặc gian hàng',
  'Nghi vấn đối thủ cạnh tranh đặt đơn ảo chơi xấu',
  'Chứa thông tin sai sự thật hoặc dẫn link sàn ngoài',
];

/**
 * Admin Anti-Leak Chat Filter:
 * Redacts phone numbers, bank account numbers, and external URLs/social links
 * to prevent fee-dodging off-platform transactions while archiving raw text for disputes.
 */
export const redactChatSensitiveContent = (rawText = '', config = DEFAULT_CRM_CONFIG) => {
  const cfg = config || DEFAULT_CRM_CONFIG;
  let text = String(rawText || '');
  const blockedTypes = [];

  if (cfg.blockExternalLinks) {
    const linkPattern =
      /(https?:\/\/[^\s]+|www\.[^\s]+|(?:facebook|fb|zalo|shopee|lazada|tiktok|t|instagram)\.(?:com|me|vn)[^\s]*)/gi;
    if (linkPattern.test(text)) {
      blockedTypes.push('EXTERNAL_LINK');
      text = text.replace(linkPattern, '[Liên kết ngoài đã bị chặn bởi Petosory]');
    }
  }

  if (cfg.blockBankAccounts) {
    const bankPhrasePattern =
      /((?:stk|số tài khoản|tai khoan|chuyển khoản|ck|mbbank|vietcombank|vcb|techcombank|tcb|bidv|acb|vpbank|tpbank)\s*[:#-]?\s*\d[\d\s.-]{7,17}\d)/gi;
    const longDigitsPattern = /\b\d{11,16}\b/g;
    if (bankPhrasePattern.test(text)) {
      blockedTypes.push('BANK_ACCOUNT');
      text = text.replace(bankPhrasePattern, '[STK ngân hàng đã ẩn bởi Petosory]');
    } else if (longDigitsPattern.test(text)) {
      blockedTypes.push('BANK_ACCOUNT');
      text = text.replace(longDigitsPattern, '[STK ngân hàng đã ẩn bởi Petosory]');
    }
  }

  if (cfg.blockPhoneNumbers) {
    const phonePattern =
      /(?:\+?84|0)[\s.-]*(?:3|5|7|8|9)(?:[\s.-]*\d){8}\b/g;
    if (phonePattern.test(text)) {
      blockedTypes.push('PHONE_NUMBER');
      text = text.replace(phonePattern, '[SĐT đã ẩn bởi Petosory]');
    }
  }

  return {
    sanitizedText: text,
    blockedTypes,
    wasFiltered: blockedTypes.length > 0,
  };
};

/**
 * Admin PII Masking helper for completed orders in Shop CRM.
 */
export const maskCustomerPii = (customer, maskEnabled = true) => {
  if (!customer) return customer;
  if (!maskEnabled || !customer.allOrdersCompleted) {
    return { ...customer, piiMasked: false };
  }
  const rawPhone = String(customer.phone || '').replace(/\s+/g, '');
  const maskedPhone =
    rawPhone.length >= 7
      ? `${rawPhone.slice(0, 4)} *** ${rawPhone.slice(-3)}`
      : '*** *** ***';
  const rawAddr = String(customer.address || '');
  const parts = rawAddr.split(',').map((s) => s.trim()).filter(Boolean);
  const maskedAddr =
    parts.length >= 2
      ? `[Đã ẩn số nhà/ngõ] — ${parts.slice(-2).join(', ')}`
      : '[Địa chỉ chi tiết đã được Admin ẩn bảo mật]';

  return {
    ...customer,
    phone: maskedPhone,
    address: maskedAddr,
    piiMasked: true,
  };
};

export const SEED_CHAT_SETTINGS = [
  {
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    autoReplyEnabled: true,
    workingHoursLabel: '08:00 - 21:00 hàng ngày',
    offHoursMessage:
      'Cảm ơn bạn đã nhắn tin cho Petosory Flagship Store! Hiện shop đang ngoài giờ làm việc hoặc bận đóng đơn, tư vấn viên thú cưng sẽ phản hồi ngay trong ít phút. Bạn có thể bấm chọn Câu hỏi thường gặp (FAQ) bên dưới để xem hướng dẫn nhanh nhé!',
    faqItems: [
      {
        id: 'faq-1',
        question: 'Cách đổi hạt mới cho cún/mèo không bị tiêu chảy?',
        answer:
          'Nên trộn dần theo tỷ lệ 7 ngày: Ngày 1–2 (25% hạt mới), Ngày 3–4 (50%), Ngày 5–6 (75%), Ngày 7 (100% hạt mới) và đảm bảo bé uống đủ nước sạch.',
      },
      {
        id: 'faq-2',
        question: 'Hạt Royal Canin có gây dị ứng ngũ cốc không?',
        answer:
          'Dòng Royal Canin Mini Puppy dễ tiêu hóa cho đa số chó con. Nếu bé có tiền sử dị ứng ngũ cốc, shop gợi ý chuyển sang dòng Grain-Free không ngũ cốc nhé!',
      },
      {
        id: 'faq-3',
        question: 'Bao cát đậu nành 6L dùng được bao lâu cho 1 bé mèo?',
        answer:
          'Trung bình 1 túi cát đậu nành Cature Tofu 6L dùng thoải mái 3–4 tuần cho 1 bé mèo trưởng thành, có thể xả trực tiếp vào bồn cầu rất tiện.',
      },
    ],
  },
];

export const SEED_CHAT_THREADS = [
  {
    id: 'thr-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    customerEmail: 'customer@petosory.vn',
    customerName: 'Nguyễn Thị Hương',
    productContextId: 'prod-1',
    productContextName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    lastMessage: 'Shop ơi bé Poodle 4 tháng nhà mình hơi kén ăn và nhạy cảm bụng thì ăn gói 2kg được không?',
    unreadByShop: 1,
    filteredViolationsCount: 0,
    updatedAt: '15/12/2026 19:40',
  },
];

export const SEED_CHAT_MESSAGES = [
  {
    id: 'msg-seed-1',
    threadId: 'thr-seed-1',
    shopId: 'shop-flagship',
    senderRole: 'CUSTOMER',
    senderName: 'Nguyễn Thị Hương',
    textSanitized: 'Shop ơi bé Poodle 4 tháng nhà mình hơi kén ăn và nhạy cảm bụng thì ăn gói 2kg được không?',
    textRawArchive: 'Shop ơi bé Poodle 4 tháng nhà mình hơi kén ăn và nhạy cảm bụng thì ăn gói 2kg được không?',
    wasFiltered: false,
    blockedTypes: [],
    productCard: null,
    voucherCard: null,
    createdAt: '15/12/2026 19:40',
  },
];

export const SEED_CRM_REVIEWS = [
  {
    id: 'crev-seed-1',
    productId: 'prod-1',
    productName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    customerName: 'Nguyễn Thị Hương',
    customerEmail: 'customer@petosory.vn',
    rating: 5,
    comment: 'Hạt thơm, đóng gói rất kỹ, date còn hơn 12 tháng. Bé Mochi & Lucky ăn rất mê!',
    shopReply: 'Cảm ơn chị Hương đã tin tưởng Petosory Flagship Store! Chúc hai bé luôn khỏe mạnh ạ ❤️',
    shopRepliedAt: '13/12/2026 10:15',
    moderationStatus: 'VISIBLE',
    reportReason: null,
    reportedBy: null,
    reportedAt: null,
    adminNote: null,
    moderatedBy: null,
    moderatedAt: null,
    createdAt: '12/12/2026 18:20',
  },
  {
    id: 'crev-seed-2',
    productId: 'prod-1',
    productName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    customerName: 'Tài khoản Ẩn danh 99',
    customerEmail: 'spammer99@test.com',
    rating: 1,
    comment: 'Shop lừa đảo ngu ngốc, qua shop ABC bên kia mua rẻ hơn nhiều nhé mọi người!!!',
    shopReply: null,
    shopRepliedAt: null,
    moderationStatus: 'VISIBLE',
    reportReason: null,
    reportedBy: null,
    reportedAt: null,
    adminNote: null,
    moderatedBy: null,
    moderatedAt: null,
    createdAt: '14/12/2026 22:05',
  },
];

export const SEED_PRODUCT_QAS = [
  {
    id: 'qa-seed-1',
    productId: 'prod-1',
    productName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    customerName: 'Nguyễn Minh Anh',
    customerEmail: 'customer2@petosory.vn',
    question: 'Hạt này kích thước hạt có nhỏ không shop? Bé Phốc Sóc 3 tháng răng còn nhỏ có nhai được không ạ?',
    answer:
      'Chào bạn! Hạt Royal Canin Mini Puppy có viên rất nhỏ (đường kính ~6mm), giòn xốp dễ nhai. Với bé 3 tháng bạn có thể ngâm nước ấm 5 phút cho mềm rồi cho ăn nhé!',
    answeredBy: 'Petosory Flagship Store',
    answeredAt: '14/12/2026 11:00',
    status: 'ANSWERED',
    createdAt: '14/12/2026 09:50',
  },
  {
    id: 'qa-seed-2',
    productId: 'prod-7',
    productName: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    customerName: 'Trần Quang Huy',
    customerEmail: 'huy.tran@petosory.vn',
    question: 'Cát này có bụi nhiều không shop? Mèo nhà mình hơi nhạy cảm đường hô hấp.',
    answer: null,
    answeredBy: null,
    answeredAt: null,
    status: 'UNANSWERED',
    createdAt: '15/12/2026 15:10',
  },
];

export const SEED_CRM_CUSTOMERS = [
  {
    id: 'crm-cust-1',
    email: 'customer@petosory.vn',
    fullName: 'Nguyễn Thị Hương',
    phone: '0912345678',
    address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh, P. Láng Hạ, Q. Đống Đa, Hà Nội',
    shopId: 'shop-flagship',
    petGroup: 'CAT_OWNERS',
    petSummary: 'Mèo Anh Lông Ngắn (Mochi) & Chó Poodle',
    orderCount: 6,
    totalSpent: 3420000,
    daysSinceLastFoodOrder: 26, // Sắp hết chu kỳ 30 ngày bao hạt!
    allOrdersCompleted: true,
    segments: ['ALL_BUYERS', 'CAT_OWNERS', 'HIGH_SPEND', 'REORDER_DUE'],
  },
  {
    id: 'crm-cust-2',
    email: 'customer2@petosory.vn',
    fullName: 'Nguyễn Minh Anh',
    phone: '0912345679',
    address: 'Số 88 Xuân Thủy, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội',
    shopId: 'shop-flagship',
    petGroup: 'LARGE_DOG_OWNERS',
    petSummary: 'Chó Golden Retriever 28kg (Rex)',
    orderCount: 4,
    totalSpent: 2650000,
    daysSinceLastFoodOrder: 28,
    allOrdersCompleted: true,
    segments: ['ALL_BUYERS', 'LARGE_DOG_OWNERS', 'HIGH_SPEND', 'REORDER_DUE'],
  },
  {
    id: 'crm-cust-3',
    email: 'huy.tran@petosory.vn',
    fullName: 'Trần Quang Huy',
    phone: '0987654321',
    address: 'Số 24 Hoàng Quốc Việt, Q. Bắc Từ Liêm, Hà Nội',
    shopId: 'shop-flagship',
    petGroup: 'CAT_OWNERS',
    petSummary: 'Mèo Ragdoll 4.5kg',
    orderCount: 2,
    totalSpent: 740000,
    daysSinceLastFoodOrder: 11,
    allOrdersCompleted: true,
    segments: ['ALL_BUYERS', 'CAT_OWNERS'],
  },
];

export const SEED_CRM_BROADCASTS = [];

// ===================== FRONTEND API CLIENT =====================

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

const notifyCrmUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:crm-updated'));
  }
};

const getDefaultCrmState = () => ({
  config: structuredClone(DEFAULT_CRM_CONFIG),
  chatSettings: structuredClone(SEED_CHAT_SETTINGS),
  threads: structuredClone(SEED_CHAT_THREADS),
  messages: structuredClone(SEED_CHAT_MESSAGES),
  reviews: structuredClone(SEED_CRM_REVIEWS),
  qas: structuredClone(SEED_PRODUCT_QAS),
  customers: SEED_CRM_CUSTOMERS.map((c) => maskCustomerPii(c, true)),
  broadcasts: [],
  weeklyBroadcastCountByShop: { 'shop-flagship': 0 },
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

export const crmService = {
  getStateSync() {
    const cached = storage.get(CRM_CACHE_KEY);
    return cached && cached.config ? cached : getDefaultCrmState();
  },

  async getState() {
    const data = await apiCall('/api/crm/state', { method: 'GET' });
    if (data?.config) {
      storage.set(CRM_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(CRM_CACHE_KEY, local);
    return local;
  },

  // Live Chat: send message (Customer or Shop Owner; supports productCard & voucherCard; applies Admin anti-leak filter + Auto-reply!)
  async sendChatMessage(payload) {
    const data = await apiCall('/api/crm/chat/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.message) {
      await this.getState();
      notifyCrmUpdated();
      return data;
    }
    throw new Error('Không thể gửi tin nhắn chat.');
  },

  // Shop: mark a specific customer thread as read so unreadByShop drops immediately
  async markThreadRead(threadId) {
    if (!threadId) return null;
    const data = await apiCall(`/api/crm/chat/threads/${encodeURIComponent(threadId)}/read`, {
      method: 'POST',
    });
    if (data?.thread) {
      const cached = this.getStateSync();
      if (cached && Array.isArray(cached.threads)) {
        const nextCached = {
          ...cached,
          threads: cached.threads.map((t) =>
            t.id === threadId ? { ...t, unreadByShop: 0 } : t
          ),
        };
        storage.set(CRM_CACHE_KEY, nextCached);
      }
      notifyCrmUpdated();
      return data;
    }
    return null;
  },

  // Real-time SSE subscription for instant unread badge & live chat updates across tabs/browsers
  subscribeToCrmEvents(listener) {
    if (typeof window === 'undefined' || typeof listener !== 'function') {
      return () => {};
    }
    const onLocal = () => listener({ type: 'local' });
    window.addEventListener('petosory:crm-updated', onLocal);

    let es = null;
    if (typeof window.EventSource === 'function') {
      try {
        es = new window.EventSource('/api/crm/events');
        es.addEventListener('crm_update', (ev) => {
          let parsed = { type: 'sse' };
          try {
            parsed = JSON.parse(ev.data || '{}');
          } catch {
            // ignore
          }
          listener(parsed);
        });
      } catch {
        es = null;
      }
    }

    return () => {
      window.removeEventListener('petosory:crm-updated', onLocal);
      if (es) {
        try {
          es.close();
        } catch {
          // ignore
        }
      }
    };
  },

  // Shop: update Auto-reply & FAQ settings
  async saveChatSettings(shopId, payload) {
    const data = await apiCall(`/api/crm/chat/settings/${encodeURIComponent(shopId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.settings) {
      await this.getState();
      notifyCrmUpdated();
      return data.settings;
    }
    throw new Error('Không thể lưu cài đặt Auto-reply & FAQ.');
  },

  // Shop: reply to a customer product review
  async replyToReview(reviewId, shopReply) {
    const data = await apiCall(`/api/crm/reviews/${encodeURIComponent(reviewId)}/reply`, {
      method: 'POST',
      body: JSON.stringify({ shopReply }),
    });
    if (data?.review) {
      await this.getState();
      notifyCrmUpdated();
      return data.review;
    }
    throw new Error('Không thể gửi phản hồi đánh giá.');
  },

  // Shop: report abusive / competitor spam review to Admin
  async reportReview(reviewId, reason) {
    const data = await apiCall(`/api/crm/reviews/${encodeURIComponent(reviewId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    if (data?.review) {
      await this.getState();
      notifyCrmUpdated();
      return data.review;
    }
    throw new Error('Không thể gửi báo cáo đánh giá vi phạm.');
  },

  // Admin: moderate reported review (KEEP | HIDE)
  async moderateReview(reviewId, { decision, adminNote = '' }) {
    const data = await apiCall(`/api/admin/crm/reviews/${encodeURIComponent(reviewId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminNote }),
    });
    if (data?.review) {
      await this.getState();
      notifyCrmUpdated();
      return data.review;
    }
    throw new Error('Không thể kiểm duyệt đánh giá bị báo cáo.');
  },

  // Customer: ask public Q&A on ProductDetailPage
  async askProductQuestion(payload) {
    const data = await apiCall('/api/crm/qa', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.qa) {
      await this.getState();
      notifyCrmUpdated();
      return data.qa;
    }
    throw new Error('Không thể gửi câu hỏi sản phẩm.');
  },

  // Shop: answer public Q&A
  async answerProductQuestion(qaId, answer) {
    const data = await apiCall(`/api/crm/qa/${encodeURIComponent(qaId)}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    });
    if (data?.qa) {
      await this.getState();
      notifyCrmUpdated();
      return data.qa;
    }
    throw new Error('Không thể trả lời câu hỏi khách hàng.');
  },

  // Shop: send Chat Broadcast to a customer segment (enforces Admin weekly quota & anti-leak filter!)
  async sendBroadcast(payload) {
    const data = await apiCall('/api/crm/broadcasts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.broadcast) {
      await this.getState();
      notifyCrmUpdated();
      return data;
    }
    throw new Error('Không thể gửi tin nhắn quảng bá (Chat Broadcast).');
  },

  // Admin: update CRM governance config (chat filters, PII masking, max broadcasts/week)
  async updateCrmConfig(payload) {
    const data = await apiCall('/api/admin/crm/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.config) {
      await this.getState();
      notifyCrmUpdated();
      return data.config;
    }
    throw new Error('Không thể cập nhật cấu hình bảo mật & CRM.');
  },
};

export default crmService;
