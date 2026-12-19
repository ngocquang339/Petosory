import apiClient from '@/shared/api/apiClient';
import { storage } from '@/shared/utils/storage';

const LOCAL_KEY = 'pet_ai_health_logs';

const isRealSession = () => {
  const token = storage.get('auth_token');
  return Boolean(token && !String(token).startsWith('mock-'));
};

const buildLocalFallback = (req) => {
  const symptoms = String(req.symptoms || '').toLowerCase();
  const urgent =
    req.appetite === 'refused' ||
    req.digestion === 'diarrhea' ||
    symptoms.includes('sốt') ||
    symptoms.includes('nôn') ||
    symptoms.includes('khó thở');

  const monitor =
    !urgent &&
    (req.appetite === 'reduced' ||
      req.activity === 'lethargic' ||
      req.sleepQuality === 'restless' ||
      req.digestion === 'soft' ||
      Boolean(symptoms.trim()));

  const riskLevel = urgent ? 'VET_URGENT' : monitor ? 'MONITOR' : 'LOW';
  const mentalHealthStatus =
    req.mood === 'anxious' || req.mood === 'stressed'
      ? 'Căng thẳng / Lo âu'
      : req.mood === 'sad'
      ? 'Hơi ủ rũ'
      : 'Tích cực & Ổn định';

  return {
    logId: Date.now(),
    petName: req.petName,
    mentalHealthStatus,
    mentalHealthSummary:
      mentalHealthStatus === 'Tích cực & Ổn định'
        ? 'Tinh thần của bé ổn định, phản hồi tốt với sinh hoạt hằng ngày.'
        : 'Bé có dấu hiệu giảm năng lượng hoặc căng thẳng nhẹ, cần theo dõi thêm trong 24h.',
    riskLevel,
    physicalConditionSummary: urgent
      ? 'Phát hiện dấu hiệu cảnh báo cao. Khuyến nghị đưa bé đến phòng khám thú y gần nhất để kiểm tra.'
      : monitor
      ? 'Thể trạng có vài chỉ số cần theo dõi thêm (ăn ít, hơi mệt hoặc triệu chứng nhẹ).'
      : 'Các chỉ số ăn uống, vận động, giấc ngủ và tiêu hóa hôm nay ở mức bình thường.',
    recommendations: [
      'Đảm bảo nước sạch luôn sẵn sàng và theo dõi lượng nước uống trong ngày.',
      urgent
        ? 'Đặt lịch khám thú y trên Pet Map ngay nếu triệu chứng kéo dài.'
        : 'Duy trì chế độ ăn nhẹ, dễ tiêu hóa và cập nhật lại tình trạng vào cuối ngày.',
    ],
    suggestedService: urgent
      ? 'Khám tổng quát tại Phòng khám Thú y gần bạn trên Pet Map'
      : 'Tắm thư giãn & Kiểm tra da lông tại Spa Petosory',
    disclaimer:
      'Kết quả từ Trợ lý AI chỉ mang tính chất tham khảo, không thay thế chẩn đoán của bác sĩ thú y.',
    source: 'LOCAL_FALLBACK',
  };
};

export const petAiService = {
  async analyze(payload) {
    if (isRealSession()) {
      try {
        return await apiClient.post('/pet-ai/analyze', payload);
      } catch {
        // Fallback if backend is offline
      }
    }
    const result = buildLocalFallback(payload);
    const prev = storage.get(LOCAL_KEY) || [];
    storage.set(LOCAL_KEY, [
      {
        id: result.logId,
        ...payload,
        mentalHealthStatus: result.mentalHealthStatus,
        riskLevel: result.riskLevel,
        createdAt: new Date().toISOString(),
      },
      ...prev.slice(0, 19),
    ]);
    return result;
  },

  async getHistory() {
    if (isRealSession()) {
      try {
        const list = await apiClient.get('/pet-ai/history');
        if (Array.isArray(list)) return list;
      } catch {
        // Fallback to local
      }
    }
    return storage.get(LOCAL_KEY) || [];
  },
};
