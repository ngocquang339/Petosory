import { storage } from '../utils/storage';

const STORAGE_KEY = 'petosory_pet_status_logs';
const SPA_NOTIFS_KEY = 'petosory_spa_pet_status_notifs_v1';

const ALERT_TAGS = [
  'Bỏ ăn',
  'Tiêu hóa bất thường',
  'Hắt hơi / sổ mũi',
  'Nôn trớ',
  'Sốt nhẹ / nóng mũi',
  'Có dấu hiệu dị ứng thuốc / nổi mẩn',
  'Tái phát triệu chứng cũ',
  'Sưng đỏ / kích ứng sau Spa',
];

const WARN_TAGS = [
  'Ăn ít hơn bình thường',
  'Lười vận động',
  'Ủ rũ / ít tương tác',
  'Gãi ngứa / rụng lông',
];

export const computeStatusSeverity = (mood, tags = []) => {
  const list = Array.isArray(tags) ? tags : [];
  if (mood === 'sick' || list.some((t) => ALERT_TAGS.includes(t))) {
    return 'alert';
  }
  if (mood === 'sad' || list.some((t) => WARN_TAGS.includes(t))) {
    return 'watch';
  }
  return 'normal';
};

const notifyPetStatusChanged = (detail = {}) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:pet-status-updated', { detail }));
  }
};

const buildInitialLogs = () => {
  const now = Date.now();
  return [
    {
      id: 'st-1001',
      petId: 'pet-2',
      petName: 'Lucky',
      petType: 'dog',
      mood: 'happy',
      severity: 'normal',
      tags: ['Ăn hết khẩu phần', 'Uống đủ nước', 'Chạy nhảy khỏe', 'Đi dạo công viên'],
      energyLevel: 5,
      appetiteLevel: 5,
      note: 'Sáng nay Lucky chạy chơi quanh hồ Hoàng Cầu rất sung, ăn sạch bát hạt Royal Canin!',
      createdAt: new Date(now - 3 * 3600 * 1000).toISOString(),
    },
    {
      id: 'st-1002',
      petId: 'pet-1',
      petName: 'Mochi',
      petType: 'cat',
      mood: 'sleepy',
      severity: 'normal',
      tags: ['Ăn hết khẩu phần', 'Tiêu hóa bình thường'],
      energyLevel: 3,
      appetiteLevel: 4,
      note: 'Mochi vừa ăn xong pate cá hồi rồi cuộn tròn ngủ trưa trên cây cào móng.',
      createdAt: new Date(now - 18 * 3600 * 1000).toISOString(),
    },
  ];
};

const normalizeName = (val) => String(val || '').trim().toLowerCase();

export const petStatusService = {
  getLogs(petId = null) {
    let logs = storage.get(STORAGE_KEY);
    if (!logs || !Array.isArray(logs) || logs.length === 0) {
      logs = buildInitialLogs();
      storage.set(STORAGE_KEY, logs);
    }
    const normalized = logs.map((item) => ({
      ...item,
      severity: item.severity || computeStatusSeverity(item.mood, item.tags),
    }));
    if (petId) {
      return normalized.filter((item) => item.petId === petId);
    }
    return normalized;
  },

  /**
   * Retrieve all status updates linked to a specific Spa booking (by bookingId or matching petName)
   */
  getLogsForBooking(booking) {
    if (!booking) return [];
    const logs = this.getLogs();
    const bId = String(booking.id || '');
    const bPetName = normalizeName(booking.petName);

    return logs.filter((log) => {
      if (log.bookingId && String(log.bookingId) === bId) return true;
      if (!log.bookingId && bPetName && normalizeName(log.petName) === bPetName) return true;
      return false;
    });
  },

  getLatestLogForBooking(booking) {
    const matched = this.getLogsForBooking(booking);
    return matched.length > 0 ? matched[0] : null;
  },

  addLog(entry) {
    const logs = this.getLogs();
    const severity = computeStatusSeverity(entry.mood, entry.tags);
    const createdAt = new Date().toISOString();
    const newEntry = {
      id: 'st-' + Date.now(),
      createdAt,
      severity,
      ...entry,
    };
    const updated = [newEntry, ...logs];
    storage.set(STORAGE_KEY, updated);

    // If linked to a Spa booking/case, push a real-time notification for the Spa Owner
    if (newEntry.bookingId || newEntry.notifySpa) {
      const notifs = this.getSpaNotifications();
      const newNotif = {
        id: 'spn-' + Date.now(),
        logId: newEntry.id,
        bookingId: newEntry.bookingId || null,
        spaId: newEntry.spaId || null,
        spaName: newEntry.spaName || 'Cơ sở Spa / Phòng khám',
        serviceName: newEntry.serviceName || 'Chăm sóc / Thăm khám',
        petId: newEntry.petId || null,
        petName: newEntry.petName || 'Thú cưng',
        petType: newEntry.petType || 'dog',
        ownerName: newEntry.ownerName || 'Chủ nuôi',
        ownerPhone: newEntry.ownerPhone || '',
        mood: newEntry.mood,
        severity,
        tags: Array.isArray(newEntry.tags) ? newEntry.tags : [],
        note: newEntry.note || '',
        energyLevel: newEntry.energyLevel ?? 3,
        appetiteLevel: newEntry.appetiteLevel ?? 3,
        isRead: false,
        createdAt,
      };
      storage.set(SPA_NOTIFS_KEY, [newNotif, ...notifs].slice(0, 100));
    }

    notifyPetStatusChanged({ type: 'log_added', log: newEntry });
    return newEntry;
  },

  deleteLog(logId) {
    const logs = this.getLogs();
    const updated = logs.filter((item) => item.id !== logId);
    storage.set(STORAGE_KEY, updated);
    notifyPetStatusChanged({ type: 'log_deleted', logId });
    return updated;
  },

  getSpaNotifications() {
    const list = storage.get(SPA_NOTIFS_KEY, []);
    return Array.isArray(list) ? list : [];
  },

  getUnreadSpaNotificationsCount() {
    return this.getSpaNotifications().filter((n) => !n.isRead).length;
  },

  markNotificationRead(notifId) {
    const list = this.getSpaNotifications();
    const next = list.map((n) => (n.id === notifId ? { ...n, isRead: true } : n));
    storage.set(SPA_NOTIFS_KEY, next);
    notifyPetStatusChanged({ type: 'notif_read', notifId });
    return next;
  },

  markAllNotificationsRead() {
    const list = this.getSpaNotifications();
    const next = list.map((n) => ({ ...n, isRead: true }));
    storage.set(SPA_NOTIFS_KEY, next);
    notifyPetStatusChanged({ type: 'notif_read_all' });
    return next;
  },

  subscribeToPetStatus(callback) {
    if (typeof window === 'undefined') return () => {};
    const onCustom = () => callback();
    const onStorage = (e) => {
      if (!e.key || e.key.includes(STORAGE_KEY) || e.key.includes(SPA_NOTIFS_KEY)) {
        callback();
      }
    };
    window.addEventListener('petosory:pet-status-updated', onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('petosory:pet-status-updated', onCustom);
      window.removeEventListener('storage', onStorage);
    };
  },
};
