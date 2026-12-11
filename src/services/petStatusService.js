import { storage } from '../utils/storage';

const STORAGE_KEY = 'petosory_pet_status_logs';

const buildInitialLogs = () => {
  const now = Date.now();
  return [
    {
      id: 'st-1001',
      petId: 'pet-2',
      petName: 'Lucky',
      petType: 'dog',
      mood: 'happy',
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
      tags: ['Ăn hết khẩu phần', 'Tiêu hóa bình thường'],
      energyLevel: 3,
      appetiteLevel: 4,
      note: 'Mochi vừa ăn xong pate cá hồi rồi cuộn tròn ngủ trưa trên cây cào móng.',
      createdAt: new Date(now - 18 * 3600 * 1000).toISOString(),
    },
  ];
};

export const petStatusService = {
  getLogs(petId = null) {
    let logs = storage.get(STORAGE_KEY);
    if (!logs || !Array.isArray(logs) || logs.length === 0) {
      logs = buildInitialLogs();
      storage.set(STORAGE_KEY, logs);
    }
    if (petId) {
      return logs.filter((item) => item.petId === petId);
    }
    return logs;
  },

  addLog(entry) {
    const logs = this.getLogs();
    const newEntry = {
      id: 'st-' + Date.now(),
      createdAt: new Date().toISOString(),
      ...entry,
    };
    const updated = [newEntry, ...logs];
    storage.set(STORAGE_KEY, updated);
    return newEntry;
  },

  deleteLog(logId) {
    const logs = this.getLogs();
    const updated = logs.filter((item) => item.id !== logId);
    storage.set(STORAGE_KEY, updated);
    return updated;
  },
};
