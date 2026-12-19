import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Brain,
  Stethoscope,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Clock,
} from 'lucide-react';
import { petAiService } from '@/features/pet-ai/services/petAiService';
import { useAuth } from '@/features/auth/hooks/useAuth';
import Button from '@/shared/components/common/Button';
import Input from '@/shared/components/common/Input';

const RISK_META = {
  LOW: {
    label: 'An toàn / Bình thường',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  MONITOR: {
    label: 'Cần theo dõi thêm',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  },
  VET_URGENT: {
    label: 'Khuyến nghị đi Thú y',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  },
};

export const PetAiAssistantPage = () => {
  const { user } = useAuth();
  const defaultPet = user?.pets?.[0];

  const [form, setForm] = useState({
    petName: defaultPet?.name || '',
    species: defaultPet?.type || 'dog',
    age: defaultPet?.age || '',
    appetite: 'good',
    activity: 'active',
    sleepQuality: 'normal',
    digestion: 'normal',
    mood: 'happy',
    symptoms: '',
    notes: '',
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    petAiService.getHistory().then((list) => setHistory(Array.isArray(list) ? list : []));
  }, []);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!form.petName.trim()) {
      setError('Vui lòng nhập tên thú cưng');
      return;
    }
    setError('');
    setAnalyzing(true);
    try {
      const res = await petAiService.analyze(form);
      setResult(res);
      const updated = await petAiService.getHistory();
      setHistory(Array.isArray(updated) ? updated : []);
    } catch (err) {
      setError(err?.message || 'Không thể phân tích lúc này');
    } finally {
      setAnalyzing(false);
    }
  };

  const riskInfo = result ? RISK_META[result.riskLevel] || RISK_META.LOW : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
          <Sparkles className="w-4 h-4" /> Trợ lý AI Sức Khỏe Thú Cưng
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Đánh giá sức khỏe & tinh thần Boss hôm nay
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
          Nhập các biểu hiện ăn uống, vận động, giấc ngủ và triệu chứng hôm nay để AI tổng hợp nhận định tinh thần, sàng lọc nguy cơ bệnh lý và gợi ý chăm sóc.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Tên thú cưng"
              required
              value={form.petName}
              onChange={(e) => setForm({ ...form, petName: e.target.value })}
              placeholder="VD: Mochi, Milo..."
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Loài
              </label>
              <select
                value={form.species}
                onChange={(e) => setForm({ ...form, species: e.target.value })}
                className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white px-3"
              >
                <option value="dog">Chó</option>
                <option value="cat">Mèo</option>
              </select>
            </div>
            <Input
              label="Độ tuổi"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              placeholder="VD: 2 tuổi"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ăn uống hôm nay
              </label>
              <select
                value={form.appetite}
                onChange={(e) => setForm({ ...form, appetite: e.target.value })}
                className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3"
              >
                <option value="good">Ăn ngon, hết khẩu phần</option>
                <option value="reduced">Ăn ít hơn bình thường</option>
                <option value="refused">Bỏ ăn / không chịu ăn</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mức độ vận động
              </label>
              <select
                value={form.activity}
                onChange={(e) => setForm({ ...form, activity: e.target.value })}
                className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3"
              >
                <option value="active">Năng động, chạy nhảy khỏe</option>
                <option value="normal">Bình thường, nhẹ nhàng</option>
                <option value="lethargic">Ủ rũ, lười vận động</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Giấc ngủ
              </label>
              <select
                value={form.sleepQuality}
                onChange={(e) => setForm({ ...form, sleepQuality: e.target.value })}
                className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3"
              >
                <option value="normal">Ngủ sâu, bình thường</option>
                <option value="restless">Trằn trọc, hay giật mình</option>
                <option value="excessive">Ngủ li bì bất thường</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tiêu hóa / Phân
              </label>
              <select
                value={form.digestion}
                onChange={(e) => setForm({ ...form, digestion: e.target.value })}
                className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3"
              >
                <option value="normal">Bình thường</option>
                <option value="soft">Phân hơi mềm</option>
                <option value="diarrhea">Tiêu chảy</option>
                <option value="constipation">Táo bón</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tâm trạng quan sát được
            </label>
            <select
              value={form.mood}
              onChange={(e) => setForm({ ...form, mood: e.target.value })}
              className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3"
            >
              <option value="happy">Vui vẻ, quấn chủ</option>
              <option value="anxious">Lo âu, hay giật mình</option>
              <option value="stressed">Căng thẳng, cáu gắt</option>
              <option value="sad">Buồn bã, ít tương tác</option>
            </select>
          </div>

          <Input
            label="Triệu chứng bất thường (nếu có)"
            value={form.symptoms}
            onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
            placeholder="VD: Hắt hơi, nôn trớ, gãi tai nhiều, mũi nóng..."
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú thêm trong ngày
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Mô tả thêm bối cảnh (mới đổi hạt, mới đi spa, thời tiết thay đổi...)"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white p-3 focus:outline-none focus:border-orange-500"
            />
          </div>

          {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

          <Button type="submit" variant="primary" size="lg" icon={Sparkles} loading={analyzing} className="w-full">
            Phân tích sức khỏe cùng AI
          </Button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          {result ? (
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Kết quả cho bé {result.petName}
                </h2>
                {riskInfo && (
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${riskInfo.badge}`}>
                    {riskInfo.label}
                  </span>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <Brain className="w-4 h-4" />
                  <span>Sức khỏe tinh thần: {result.mentalHealthStatus}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {result.mentalHealthSummary}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-orange-600 dark:text-orange-400">
                  <Stethoscope className="w-4 h-4" />
                  <span>Tình trạng & Nguy cơ bệnh lý</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {result.physicalConditionSummary}
                </p>
              </div>

              {Array.isArray(result.recommendations) && result.recommendations.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Khuyến nghị chăm sóc:
                  </p>
                  <ul className="space-y-1.5">
                    {result.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Gợi ý: {result.suggestedService}
                </span>
                <Link
                  to="/map"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-500 text-white text-xs font-bold shrink-0"
                >
                  <MapPin className="w-3.5 h-3.5" /> Pet Map
                </Link>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{result.disclaimer}</span>
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-orange-500 mx-auto" />
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                Chưa có kết quả phân tích
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Điền thông tin bên trái và bấm nút phân tích để AI tổng hợp tình trạng cho bé.
              </p>
            </div>
          )}

          {history.length > 0 && (
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wider">
                <Clock className="w-3.5 h-3.5 text-orange-500" /> Lịch sử phân tích gần đây
              </h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        Bé {item.petName} — {item.mentalHealthStatus}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        (RISK_META[item.riskLevel] || RISK_META.LOW).badge
                      }`}
                    >
                      {item.riskLevel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PetAiAssistantPage;
