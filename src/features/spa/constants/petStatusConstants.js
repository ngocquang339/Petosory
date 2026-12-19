import {
  Smile,
  Zap,
  Moon,
  Frown,
  Thermometer,
  Utensils,
  Activity,
  AlertTriangle,
  Stethoscope,
} from 'lucide-react';

export const MOOD_OPTIONS = [
  {
    id: 'happy',
    label: 'Vui vẻ',
    desc: 'Khỏe mạnh, tươi tỉnh',
    icon: Smile,
    activeClass:
      'bg-emerald-500 text-white border-emerald-500 shadow-lg shadow-emerald-500/25',
    idleClass:
      'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400',
    badgeClass:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  {
    id: 'playful',
    label: 'Năng động',
    desc: 'Rất sung, muốn chơi',
    icon: Zap,
    activeClass:
      'bg-sky-500 text-white border-sky-500 shadow-lg shadow-sky-500/25',
    idleClass:
      'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400',
    badgeClass:
      'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  },
  {
    id: 'sleepy',
    label: 'Buồn ngủ',
    desc: 'Nằm nghỉ, thư giãn',
    icon: Moon,
    activeClass:
      'bg-indigo-500 text-white border-indigo-500 shadow-lg shadow-indigo-500/25',
    idleClass:
      'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400',
    badgeClass:
      'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  },
  {
    id: 'sad',
    label: 'Chưa ổn',
    desc: 'Hơi buồn, ủ rũ',
    icon: Frown,
    activeClass:
      'bg-amber-600 text-white border-amber-600 shadow-lg shadow-amber-600/25',
    idleClass:
      'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-400',
    badgeClass:
      'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  },
  {
    id: 'sick',
    label: 'Cần khám',
    desc: 'Có dấu hiệu bất thường',
    icon: Thermometer,
    activeClass:
      'bg-rose-600 text-white border-rose-600 shadow-lg shadow-rose-600/25',
    idleClass:
      'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-400',
    badgeClass:
      'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  },
];

export const QUICK_TAG_GROUPS = [
  {
    id: 'diet',
    title: 'Ăn uống',
    icon: Utensils,
    tags: [
      { label: 'Ăn hết khẩu phần', severity: 'good' },
      { label: 'Uống đủ nước', severity: 'good' },
      { label: 'Ăn ít hơn bình thường', severity: 'warn' },
      { label: 'Bỏ ăn', severity: 'alert' },
    ],
  },
  {
    id: 'activity',
    title: 'Vận động & Sinh hoạt',
    icon: Activity,
    tags: [
      { label: 'Chạy nhảy khỏe', severity: 'good' },
      { label: 'Đi dạo công viên', severity: 'good' },
      { label: 'Tiêu hóa bình thường', severity: 'good' },
      { label: 'Lười vận động', severity: 'warn' },
      { label: 'Tiêu hóa bất thường', severity: 'alert' },
    ],
  },
  {
    id: 'symptoms',
    title: 'Dấu hiệu cần lưu ý (nếu có)',
    icon: AlertTriangle,
    tags: [
      { label: 'Ủ rũ / ít tương tác', severity: 'warn' },
      { label: 'Gãi ngứa / rụng lông', severity: 'warn' },
      { label: 'Hắt hơi / sổ mũi', severity: 'alert' },
      { label: 'Nôn trớ', severity: 'alert' },
      { label: 'Sốt nhẹ / nóng mũi', severity: 'alert' },
    ],
  },
  {
    id: 'post_visit',
    title: 'Theo dõi hậu khám / sau dịch vụ Spa',
    icon: Stethoscope,
    tags: [
      { label: 'Hồi phục tốt sau khám', severity: 'good' },
      { label: 'Uống thuốc đều, không phản ứng phụ', severity: 'good' },
      { label: 'Có dấu hiệu dị ứng thuốc / nổi mẩn', severity: 'alert' },
      { label: 'Tái phát triệu chứng cũ', severity: 'alert' },
      { label: 'Sưng đỏ / kích ứng sau Spa', severity: 'alert' },
    ],
  },
];

export const QUICK_NOTE_TEMPLATES = [
  'Hôm nay bé ăn hết bữa, chạy nhảy rất vui vẻ!',
  'Bé hơi ủ rũ từ sáng và ăn ít, cần theo dõi thêm.',
  'Bé có dấu hiệu mệt và nóng mũi, dự kiến đưa đi khám thú y.',
];

export const formatDateTime = (iso) => {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
};
