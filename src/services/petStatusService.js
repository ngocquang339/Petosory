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

const LEGACY_DEMO_LOG_IDS = new Set(['st-1001', 'st-1002']);

export const petStatusService = {
  getLogs(petId = null) {
    const raw = storage.get(STORAGE_KEY);
    if (!raw || !Array.isArray(raw) || raw.length === 0) {
      return [];
    }
    const cleaned = raw.filter(
      (item) => !(LEGACY_DEMO_LOG_IDS.has(item?.id) && !item?.bookingId)
    );
    if (cleaned.length !== raw.length) {
      storage.set(STORAGE_KEY, cleaned);
    }
    const normalized = cleaned.map((item) => ({
      ...item,
      severity: item.severity || computeStatusSeverity(item.mood, item.tags),
    }));
    if (petId) {
      return normalized.filter((item) => item.petId === petId);
    }
    return normalized;
  },

  /**
   * Retrieve all post-visit status updates strictly linked to a specific returned Spa booking by bookingId.
   * Never leaks status before the pet has been returned to its owner or across different bookings/pets.
   */
  getLogsForBooking(booking) {
    if (!booking) return [];
    if (booking.status !== 'CONFIRMED' || booking.visitStatus !== 'RETURNED') {
      return [];
    }
    const bId = String(booking.id || '').trim();
    if (!bId) return [];

    const logs = this.getLogs();
    return logs.filter((log) => log.bookingId && String(log.bookingId) === bId);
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
        dailyAnswers: newEntry.dailyAnswers || null,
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
