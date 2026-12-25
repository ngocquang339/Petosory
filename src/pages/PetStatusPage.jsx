import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Smile,
  Zap,
  Moon,
  Frown,
  Thermometer,
  CheckCircle2,
  Clock,
  Sparkles,
  Stethoscope,
  MapPin,
  ShoppingBag,
  Trash2,
  Plus,
  Heart,
  Utensils,
  Activity,
  AlertTriangle,
  FileText,
  PawPrint,
  Building2,
  BellRing,
  X,
  MessageSquareHeart,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/constants';
import AnimatedPetCharacter from '../components/pet/AnimatedPetCharacter';
import PetAvatarStudioModal from '../components/pet/PetAvatarStudioModal';
import { petStatusService } from '../services/petStatusService';
import { spaService } from '../services/spaService';
import { MAX_PETS } from '../services/userService';
import { formatBookingCode } from '../utils/helpers';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import Input from '../components/common/Input';

const MOOD_OPTIONS = [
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

const QUICK_TAG_GROUPS = [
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

const OPEN_DAILY_QUESTIONS = [
  {
    key: 'feeling',
    label: 'Cảm xúc & hành vi hôm nay của bé thế nào?',
    placeholder: 'VD: Hôm nay bé quấn chủ hơn mọi ngày, hay chạy ra cửa đón và thích được gãi cổ...',
    icon: Heart,
  },
  {
    key: 'meals',
    label: 'Hôm nay bé đã ăn uống những gì? (Bữa sáng/trưa/tối, lượng nước)',
    placeholder: 'VD: Sáng ăn 60g hạt Royal Canin + nửa gói pate cá hồi, uống đủ nước, tối ăn thêm ức gà luộc...',
    icon: Utensils,
  },
  {
    key: 'activity',
    label: 'Hoạt động vui chơi, vận động & đi dạo hôm nay ra sao?',
    placeholder: 'VD: Chiều đi dạo công viên 30 phút, chạy đuổi bóng rất sung, chơi tương tác tốt...',
    icon: Activity,
  },
  {
    key: 'healthDetail',
    label: 'Giấc ngủ, vệ sinh hoặc dấu hiệu bất thường cần lưu ý?',
    placeholder: 'VD: Đi vệ sinh khuôn đẹp, ngủ sâu giấc; hoặc ghi chú nếu bé hắt hơi, gãi tai, bỏ bữa...',
    icon: Stethoscope,
  },
];

const EMPTY_DAILY_ANSWERS = {
  feeling: '',
  meals: '',
  activity: '',
  healthDetail: '',
};

const QUICK_NOTE_TEMPLATES = [
  'Hôm nay bé ăn hết bữa, chạy nhảy rất vui vẻ!',
  'Bé hơi ủ rũ từ sáng và ăn ít, cần theo dõi thêm.',
  'Bé có dấu hiệu mệt và nóng mũi, dự kiến đưa đi khám thú y.',
];

const formatDateTime = (iso) => {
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

export const PetStatusPage = () => {
  const { user, role, addPet, updatePet, deletePet } = useAuth();

  // Add Pet centered panel state + Camera/AI Virtual Pet Studio state
  const [addPetOpen, setAddPetOpen] = useState(false);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [addingPet, setAddingPet] = useState(false);
  const [petFormError, setPetFormError] = useState('');
  const [petAddedNotice, setPetAddedNotice] = useState('');
  const [petToRemove, setPetToRemove] = useState(null);
  const [removingPet, setRemovingPet] = useState(false);
  const [petForm, setPetForm] = useState({
    name: '',
    type: 'dog',
    breed: '',
    age: '',
    weight: '',
    gender: 'Đực',
  });

  const petList = useMemo(() => {
    if (user?.pets && user.pets.length > 0) {
      return [...user.pets].sort((a, b) => (a.type === 'dog' ? -1 : b.type === 'dog' ? 1 : 0));
    }
    return [];
  }, [user]);

  const [selectedPetId, setSelectedPetId] = useState(() => petList[0]?.id || null);
  const activePet = useMemo(
    () => petList.find((p) => p.id === selectedPetId) || petList[0] || null,
    [petList, selectedPetId]
  );

  // Form states
  const [selectedMood, setSelectedMood] = useState('happy');
  const [selectedTags, setSelectedTags] = useState(['Ăn hết khẩu phần', 'Chạy nhảy khỏe']);
  const [energyLevel, setEnergyLevel] = useState(5);
  const [appetiteLevel, setAppetiteLevel] = useState(5);
  const [dailyAnswers, setDailyAnswers] = useState(EMPTY_DAILY_ANSWERS);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  // Linked Spa booking / case for post-visit follow-up
  const [recentBookings, setRecentBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');

  // History logs
  const [logs, setLogs] = useState(() => petStatusService.getLogs());
  const [filterByPet, setFilterByPet] = useState(false);

  // Load returned Spa bookings so pet owner can link post-visit status strictly to a completed case
  useEffect(() => {
    let mounted = true;
    spaService
      .getSpaBookings()
      .then((list) => {
        if (!mounted || !Array.isArray(list)) return;
        const returnedList = list.filter(
          (b) => b.status === 'CONFIRMED' && b.visitStatus === 'RETURNED'
        );
        setRecentBookings(returnedList);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-select latest RETURNED booking matching the active pet (if available)
  useEffect(() => {
    if (recentBookings.length === 0) {
      if (selectedBookingId) setSelectedBookingId('');
      return;
    }
    const petNameLower = String(activePet?.name || '').trim().toLowerCase();
    const match =
      recentBookings.find((b) =>
        String(b.petName || '').trim().toLowerCase().includes(petNameLower)
      ) || recentBookings[0];
    if (match && (!selectedBookingId || !recentBookings.some((b) => String(b.id) === String(selectedBookingId)))) {
      setSelectedBookingId(String(match.id));
    }
  }, [recentBookings, activePet, selectedBookingId]);

  // Keep selectedPetId valid when petList updates
  useEffect(() => {
    const nextId = petList[0]?.id || null;
    if (selectedPetId && !petList.some((p) => p.id === selectedPetId)) {
      setSelectedPetId(nextId);
    } else if (!selectedPetId && nextId) {
      setSelectedPetId(nextId);
    }
  }, [petList, selectedPetId]);

  // Toggle pre-defined quick check-in tag & gently sync puppy mood when warning symptoms are toggled
  const handleToggleTag = (tagObj) => {
    setSelectedTags((prev) => {
      const exists = prev.includes(tagObj.label);
      const next = exists
        ? prev.filter((item) => item !== tagObj.label)
        : [...prev, tagObj.label];

      if (!exists) {
        if (tagObj.severity === 'alert' && selectedMood !== 'sick') {
          setSelectedMood('sick');
          setEnergyLevel(2);
          setAppetiteLevel(2);
        } else if (tagObj.severity === 'warn' && (selectedMood === 'happy' || selectedMood === 'playful')) {
          setSelectedMood('sad');
          setEnergyLevel(2);
          setAppetiteLevel(3);
        }
      }
      return next;
    });
  };

  // Manual mood selection also updates suggested energy/appetite cleanly
  const handleSelectMood = (moodId) => {
    setSelectedMood(moodId);
    if (moodId === 'happy') {
      setEnergyLevel(5);
      setAppetiteLevel(5);
    } else if (moodId === 'playful') {
      setEnergyLevel(5);
      setAppetiteLevel(4);
    } else if (moodId === 'sleepy') {
      setEnergyLevel(3);
      setAppetiteLevel(4);
    } else if (moodId === 'sad') {
      setEnergyLevel(2);
      setAppetiteLevel(2);
    } else if (moodId === 'sick') {
      setEnergyLevel(1);
      setAppetiteLevel(1);
    }
  };

  const handleSaveStatus = (e) => {
    e.preventDefault();
    if (!activePet) return;
    setSaving(true);

    const linkedBooking = recentBookings.find((b) => String(b.id) === String(selectedBookingId)) || null;
    const cleanedAnswers = {
      feeling: dailyAnswers.feeling.trim(),
      meals: dailyAnswers.meals.trim(),
      activity: dailyAnswers.activity.trim(),
      healthDetail: dailyAnswers.healthDetail.trim(),
    };
    const hasAnyDailyAnswer = Object.values(cleanedAnswers).some(Boolean);
    const composedSummary = [
      cleanedAnswers.feeling ? `Cảm xúc: ${cleanedAnswers.feeling}` : '',
      cleanedAnswers.meals ? `Ăn uống: ${cleanedAnswers.meals}` : '',
      cleanedAnswers.activity ? `Vận động: ${cleanedAnswers.activity}` : '',
      cleanedAnswers.healthDetail ? `Sức khỏe/vệ sinh: ${cleanedAnswers.healthDetail}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const finalNote =
      note.trim() ||
      composedSummary ||
      `Cập nhật nhanh: Bé ${activePet.name} đang ở trạng thái ${MOOD_OPTIONS.find((m) => m.id === selectedMood)?.label || 'bình thường'}.`;

    const newLog = petStatusService.addLog({
      petId: activePet.id,
      petName: activePet.name,
      petType: activePet.type || 'dog',
      mood: selectedMood,
      tags: selectedTags,
      energyLevel,
      appetiteLevel,
      dailyAnswers: hasAnyDailyAnswer ? cleanedAnswers : null,
      note: finalNote,
      ...(linkedBooking
        ? {
            bookingId: linkedBooking.id,
            bookingCode: formatBookingCode(linkedBooking, recentBookings),
            spaId: linkedBooking.spaId || null,
            spaName: linkedBooking.spaName || 'Petosory Flagship Spa & Grooming',
            serviceName: linkedBooking.serviceName || 'Chăm sóc / Thăm khám',
            ownerName: user?.name || linkedBooking.contactName || 'Chủ nuôi',
            ownerPhone: user?.phone || linkedBooking.contactPhone || '',
            notifySpa: true,
          }
        : {}),
    });

    setLogs((prev) => [newLog, ...prev]);
    setDailyAnswers(EMPTY_DAILY_ANSWERS);
    setNote('');
    setSaving(false);
    setSavedToast(
      linkedBooking
        ? `Đã lưu tình trạng bé ${activePet.name} & gửi thông báo hậu khám tới ${linkedBooking.spaName || 'cơ sở Spa'}!`
        : `Đã lưu nhật ký tình trạng của bé ${activePet.name} thành công!`
    );
    setTimeout(() => setSavedToast(''), 4000);
  };

  const handleDeleteLog = (logId) => {
    const updated = petStatusService.deleteLog(logId);
    setLogs(updated);
  };

  const isAtMaxPets = petList.length >= MAX_PETS;

  const handleOpenAddPet = () => {
    if (isAtMaxPets) return;
    setPetForm({
      name: '',
      type: 'dog',
      breed: '',
      age: '',
      weight: '',
      gender: 'Đực',
    });
    setPetFormError('');
    setAddPetOpen(true);
  };

  const handleAddPetSubmit = async (e) => {
    e.preventDefault();
    if (isAtMaxPets) {
      setPetFormError(`Bạn chỉ có thể thêm tối đa ${MAX_PETS} bé thú cưng.`);
      return;
    }
    const cleanName = petForm.name.trim();
    if (!cleanName) {
      setPetFormError('Vui lòng nhập tên bé cưng.');
      return;
    }
    setPetFormError('');
    setAddingPet(true);
    try {
      const created = await addPet({
        ...petForm,
        name: cleanName,
        breed: petForm.breed.trim(),
        age: petForm.age.trim(),
        weight: petForm.weight.trim(),
      });
      if (created?.id) {
        setSelectedPetId(created.id);
      }
      setAddPetOpen(false);
      setPetAddedNotice(`Đã thêm bé ${cleanName} thành công!`);
      setTimeout(() => setPetAddedNotice(''), 4000);
    } catch (err) {
      setPetFormError(err?.message || 'Không thể thêm bé lúc này, vui lòng thử lại.');
    } finally {
      setAddingPet(false);
    }
  };

  const handleConfirmRemovePet = async () => {
    if (!petToRemove) return;
    setRemovingPet(true);
    try {
      const removedName = petToRemove.name;
      const removedId = petToRemove.id;
      await deletePet(removedId);
      if (selectedPetId === removedId) {
        const remaining = petList.filter((p) => p.id !== removedId);
        setSelectedPetId(remaining[0]?.id || null);
      }
      setPetToRemove(null);
      setPetAddedNotice(`Đã gỡ bé ${removedName} khỏi danh sách theo dõi.`);
      setTimeout(() => setPetAddedNotice(''), 4000);
    } catch (err) {
      setPetAddedNotice(err?.message || 'Không thể gỡ bé lúc này, vui lòng thử lại.');
      setTimeout(() => setPetAddedNotice(''), 4000);
    } finally {
      setRemovingPet(false);
    }
  };

  const handleSavePetAvatar = async (avatarPatch) => {
    if (!activePet) return;
    await updatePet(activePet.id, avatarPatch);
    const modeLabel =
      avatarPatch.avatarMode === 'ai_virtual'
        ? 'Thú cưng ảo AI'
        : avatarPatch.avatarMode === 'real_photo'
        ? 'Ảnh thật của bé'
        : 'Hoạt họa 2D mặc định';
    setPetAddedNotice(`Đã cập nhật hiển thị bé ${activePet.name} sang chế độ "${modeLabel}"!`);
    setTimeout(() => setPetAddedNotice(''), 4000);
  };

  const handleQuickSwitchAvatarMode = async (nextMode) => {
    if (!activePet) return;
    await updatePet(activePet.id, { avatarMode: nextMode });
  };

  const liveStageSpeechPreview =
    dailyAnswers.feeling.trim() || dailyAnswers.meals.trim() || note.trim();

  const visibleLogs = useMemo(() => {
    if (!filterByPet) return logs;
    if (!activePet) return [];
    return logs.filter((item) => item.petId === activePet.id);
  }, [logs, filterByPet, activePet]);

  const isNeedsCare = selectedMood === 'sad' || selectedMood === 'sick';

  // Spa Owners do not maintain personal pet check-ins; they monitor customer post-visit alerts in Owner Dashboard
  if (role === ROLES.SPA_OWNER) {
    return (
      <div className="bg-slate-50 dark:bg-[#090d16] min-h-[75vh] py-16 px-4">
        <div
          data-testid="spa-owner-pet-status-redirect"
          className="max-w-xl mx-auto bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-8 text-center shadow-xl space-y-5"
        >
          <div className="w-16 h-16 rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto">
            <BellRing className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Theo dõi tình trạng thú cưng hậu khám dành cho Chủ Spa
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Tính năng tự cập nhật nhật ký tình trạng thú cưng chỉ dành cho <strong>Chủ nuôi (Khách hàng)</strong>. Với vai trò <strong>Chủ Spa</strong>, bạn sẽ nhận thông báo và theo dõi tình trạng hậu khám của từng ca trực tiếp trong <strong>Bảng điều khiển Chủ Spa</strong>.
            </p>
          </div>
          <div className="pt-2">
            <Link to="/owner-dashboard">
              <Button
                variant="primary"
                size="md"
                icon={Building2}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Mở Bảng quản lý Spa &amp; Thông báo hậu khám
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-[#090d16] min-h-screen py-8 sm:py-10 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* TOP HEADER & PET SWITCHER */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 text-xs font-bold">
              <Heart className="w-3.5 h-3.5 text-orange-500" />
              <span>Nhật ký tâm trạng & sức khỏe thú cưng</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Cập nhật tình trạng Boss yêu hôm nay
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Chụp ảnh thật hoặc dùng AI tạo nhân vật thú cưng ảo riêng cho bé, sau đó ghi lại cảm xúc, bữa ăn và hoạt động mỗi ngày!
            </p>
          </div>

          {/* Pet Selector Pills */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {petList.map((pet) => {
              const active = pet.id === activePet?.id;
              const canRemove = Boolean(user?.pets?.some((p) => p.id === pet.id));
              return (
                <div key={pet.id} className="relative inline-flex group">
                  {canRemove && (
                    <button
                      type="button"
                      data-testid={`remove-pet-btn-${pet.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPetToRemove(pet);
                      }}
                      title={`Gỡ bé ${pet.name} khỏi danh sách`}
                      aria-label={`Gỡ bé ${pet.name} khỏi danh sách`}
                      className="absolute -top-1.5 -left-1.5 z-10 w-5 h-5 rounded-full bg-slate-700 hover:bg-rose-600 text-white border-2 border-slate-50 dark:border-[#090d16] shadow-sm flex items-center justify-center transition-all cursor-pointer active:scale-90"
                    >
                      <X className="w-3 h-3 stroke-[2.5]" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedPetId(pet.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-orange-500 text-white border-orange-500 shadow-md shadow-orange-500/25'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                    }`}
                  >
                    <PawPrint className="w-3.5 h-3.5 shrink-0" />
                    <span>{pet.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                      }`}
                    >
                      {pet.breed || (pet.type === 'cat' ? 'Mèo' : 'Chó')}
                    </span>
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              data-testid="open-add-pet-modal-btn"
              disabled={isAtMaxPets}
              onClick={handleOpenAddPet}
              title={isAtMaxPets ? `Đã đạt giới hạn tối đa ${MAX_PETS} bé` : `Thêm bé mới (${petList.length}/${MAX_PETS})`}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-2xl border border-dashed text-xs font-semibold transition-colors ${
                isAtMaxPets
                  ? 'border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400 hover:text-orange-500 cursor-pointer'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {isAtMaxPets ? `Tối đa ${MAX_PETS}/${MAX_PETS} bé` : `Thêm bé (${petList.length}/${MAX_PETS})`}
              </span>
            </button>
          </div>
        </div>

        {/* Success Toast Banner */}
        {petAddedNotice && (
          <div
            data-testid="pet-added-toast"
            role="status"
            className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5 text-xs sm:text-sm font-bold animate-scale-up shadow-sm"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <span>{petAddedNotice}</span>
          </div>
        )}
        {savedToast && (
          <div
            data-testid="pet-status-saved-toast"
            className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3 animate-scale-up shadow-sm"
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
              <span>{savedToast}</span>
            </div>
          </div>
        )}

        {/* EMPTY STATE WHEN NO PETS EXIST vs FULL STATUS WORKSPACE */}
        {!activePet ? (
          <div
            data-testid="pet-status-empty-state"
            className="bg-white dark:bg-[#101827] rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-5 shadow-xs"
          >
            <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800/60 text-orange-500 flex items-center justify-center mx-auto">
              <PawPrint className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                Chưa có bé thú cưng nào trong danh sách theo dõi
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-lg mx-auto">
                Hãy thêm thú cưng của bạn (Chó hoặc Mèo) để hiển thị hoạt họa 2D tương tác, cập nhật tình trạng sức khỏe hằng ngày và gửi báo cáo hậu khám tới cơ sở Spa.
              </p>
            </div>
            <div className="pt-1">
              <Button
                type="button"
                variant="primary"
                size="lg"
                icon={Plus}
                data-testid="empty-add-pet-btn"
                onClick={handleOpenAddPet}
                className="font-extrabold shadow-lg shadow-orange-500/25"
              >
                Thêm thú cưng đầu tiên
              </Button>
            </div>
          </div>
        ) : (
        <>
        {/* MAIN 2-COLUMN WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT COLUMN: ANIMATED 2D PUPPY STAGE + SMART CARE ADVICE */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-5">
            <AnimatedPetCharacter
              mood={selectedMood}
              petName={activePet.name}
              petType={activePet.type || 'dog'}
              notePreview={liveStageSpeechPreview}
              avatarMode={activePet.avatarMode || 'default_2d'}
              realPhoto={activePet.realPhoto || ''}
              aiAvatarUrl={activePet.aiAvatarUrl || ''}
              aiStyle={activePet.aiStyle || 'chibi'}
              onOpenAvatarStudio={() => setAvatarStudioOpen(true)}
              onQuickSwitchMode={handleQuickSwitchAvatarMode}
            />

            {/* Contextual Smart Recommendation Card */}
            {isNeedsCare ? (
              <div className="p-5 rounded-3xl bg-gradient-to-br from-rose-50 via-amber-50/70 to-white dark:from-rose-950/40 dark:via-slate-900 dark:to-slate-900 border border-rose-200 dark:border-rose-800/60 shadow-sm space-y-3 animate-scale-up">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
                  <Stethoscope className="w-5 h-5 shrink-0" />
                  <h3 className="text-sm font-extrabold">
                    Gợi ý chăm sóc khi bé chưa ổn
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Bé <strong>{activePet.name}</strong> đang có dấu hiệu mệt hoặc buồn. Bạn hãy giữ ấm cho bé, bổ sung đủ nước sạch và đặt lịch kiểm tra tại Phòng khám Thú y gần nhà nếu tình trạng kéo dài trên 24h.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/map"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Tìm Phòng khám Thú y gần bạn</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-3xl bg-white dark:bg-[#101827] border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
                  <Sparkles className="w-5 h-5 shrink-0" />
                  <h3 className="text-sm font-extrabold">
                    Tuyệt vời! Bé {activePet.name} đang rất ổn
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Duy trì chế độ dinh dưỡng cân bằng và đặt lịch tắm spa định kỳ để lông bé luôn mềm mượt, thơm tho nhé!
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/map"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-all"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Đặt lịch Spa ngay</span>
                  </Link>
                  <Link
                    to="/shop?category=treats"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-50 dark:bg-orange-500/10 hover:bg-orange-100 dark:hover:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-xs font-bold transition-all"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Thưởng Pate cho bé</span>
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: CHECK-IN FORM */}
          <form
            onSubmit={handleSaveStatus}
            className="lg:col-span-7 bg-white dark:bg-[#101827] p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-7"
          >
            {/* 1. Mood Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  1. Tâm trạng & trạng thái hiện tại của bé
                </h2>
                <span className="text-[11px] font-semibold text-slate-400">
                  Chạm để đổi biểu cảm 2D
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {MOOD_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = selectedMood === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleSelectMood(option.id)}
                      className={`p-3 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        active ? option.activeClass : option.idleClass
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs font-extrabold leading-tight">
                        {option.label}
                      </span>
                      <span
                        className={`text-[10px] leading-tight ${
                          active ? 'text-white/90' : 'text-slate-400'
                        }`}
                      >
                        {option.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Pre-defined Quick Selection Chips */}
            <div className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  2. Chọn nhanh tình trạng hôm nay
                </h2>
                <span className="text-[11px] font-semibold text-orange-600 dark:text-orange-400">
                  Đã chọn {selectedTags.length} mục
                </span>
              </div>

              <div className="space-y-4">
                {QUICK_TAG_GROUPS.map((group) => {
                  const GroupIcon = group.icon;
                  return (
                    <div key={group.id} className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <GroupIcon className="w-3.5 h-3.5 text-orange-500" />
                        <span>{group.title}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {group.tags.map((tag) => {
                          const isSelected = selectedTags.includes(tag.label);
                          let selectedStyle =
                            'bg-orange-500 text-white border-orange-500 shadow-xs';
                          if (tag.severity === 'alert') {
                            selectedStyle =
                              'bg-rose-600 text-white border-rose-600 shadow-xs';
                          } else if (tag.severity === 'warn') {
                            selectedStyle =
                              'bg-amber-500 text-white border-amber-500 shadow-xs';
                          } else if (tag.severity === 'good') {
                            selectedStyle =
                              'bg-emerald-600 text-white border-emerald-600 shadow-xs';
                          }

                          return (
                            <button
                              key={tag.label}
                              type="button"
                              onClick={() => handleToggleTag(tag)}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                                isSelected
                                  ? selectedStyle
                                  : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                              }`}
                            >
                              {isSelected ? '✓ ' : '+ '}
                              {tag.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Energy & Appetite Quick Meters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-slate-100 dark:border-slate-800">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    Mức năng lượng
                  </span>
                  <span className="text-orange-600 dark:text-orange-400">{energyLevel}/5</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setEnergyLevel(lvl)}
                      aria-label={`Mức năng lượng ${lvl} trên 5`}
                      className={`flex-1 h-2.5 rounded-full transition-all cursor-pointer ${
                        lvl <= energyLevel
                          ? 'bg-gradient-to-r from-orange-500 to-amber-400'
                          : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-emerald-500" />
                    Độ thèm ăn
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400">{appetiteLevel}/5</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setAppetiteLevel(lvl)}
                      aria-label={`Độ thèm ăn ${lvl} trên 5`}
                      className={`flex-1 h-2.5 rounded-full transition-all cursor-pointer ${
                        lvl <= appetiteLevel
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Open-ended Daily Check-in Prompts (Structured Typed Entries) */}
            <div className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800" data-testid="pet-open-questions-section">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  <MessageSquareHeart className="w-4 h-4 text-orange-500" />
                  <span>3. Câu hỏi mở hằng ngày về bé {activePet.name}</span>
                </h2>
                <span className="text-[11px] font-semibold text-slate-400">
                  Nhập chi tiết cảm xúc, bữa ăn &amp; sinh hoạt
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {OPEN_DAILY_QUESTIONS.map((q) => {
                  const QIcon = q.icon;
                  return (
                    <div
                      key={q.key}
                      className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-2"
                    >
                      <label
                        htmlFor={`pet-q-${q.key}`}
                        className="flex items-start gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug"
                      >
                        <QIcon className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                        <span>{q.label}</span>
                      </label>
                      <textarea
                        id={`pet-q-${q.key}`}
                        data-testid={`pet-question-${q.key}`}
                        rows={2}
                        value={dailyAnswers[q.key]}
                        onChange={(e) =>
                          setDailyAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                        }
                        placeholder={q.placeholder}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Extra Free Note */}
              <div className="space-y-2 pt-1">
                <label
                  htmlFor="pet-status-note"
                  className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200"
                >
                  <FileText className="w-3.5 h-3.5 text-orange-500" />
                  <span>Ghi chú bổ sung / Lời nhắn cho ngày mai (tùy chọn)</span>
                </label>

                <textarea
                  id="pet-status-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={`VD: Nhắc lịch tẩy giun cuối tuần hoặc lưu ý riêng cho bác sĩ thú y về bé ${activePet.name}...`}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-3 text-xs sm:text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all"
                />

                {/* Quick note template suggestions */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400 mr-1">Mẫu nhanh:</span>
                  {QUICK_NOTE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setNote(tpl)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-orange-600 transition-colors cursor-pointer truncate max-w-[260px]"
                    >
                      “{tpl}”
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. Link to recent Spa visit so Spa Owner receives follow-up alerts */}
            <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200/80 dark:border-purple-800/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pet-status-booking-select"
                  className="text-xs sm:text-sm font-extrabold text-purple-900 dark:text-purple-200 flex items-center gap-1.5"
                >
                  <Building2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Gửi báo cáo hậu khám tới cơ sở Spa / Phòng khám</span>
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 inline-flex items-center gap-1">
                  <BellRing className="w-3 h-3" /> Thông báo chủ Spa
                </span>
              </div>
              <p className="text-[11px] text-purple-800/80 dark:text-purple-300/80">
                Chọn ca khám/chăm sóc gần đây để cơ sở Spa theo dõi xem bé có ổn định, tái phát hay dị ứng thuốc sau khi về nhà không.
              </p>
              <select
                id="pet-status-booking-select"
                data-testid="pet-status-booking-select"
                value={selectedBookingId}
                onChange={(e) => setSelectedBookingId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-purple-200 dark:border-purple-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                <option value="">— Chỉ lưu nhật ký cá nhân (không gửi tới Spa) —</option>
                {recentBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {formatBookingCode(b)} • Bé {b.petName} — {b.serviceName} ({b.bookingDate} • {b.spaName || 'Petosory Spa'})
                  </option>
                ))}
              </select>
              {recentBookings.length === 0 && (
                <p
                  data-testid="pet-status-no-returned-bookings"
                  className="text-[11px] text-purple-700/80 dark:text-purple-300/80 italic"
                >
                  Chưa có ca khám nào được Spa xác nhận <strong>Đã trả bé về với chủ</strong>. Khi Spa hoàn tất và trả bé, ca khám sẽ xuất hiện tại đây để bạn gửi tình trạng hậu khám theo đúng mã ca.
                </p>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400">
                {selectedBookingId
                  ? `Cập nhật sẽ lưu vào nhật ký bé ${activePet.name} và thông báo trực tiếp cho Chủ Spa của ca khám ${formatBookingCode(selectedBookingId, recentBookings)}.`
                  : `Bản ghi sẽ được lưu kèm mốc thời gian vào nhật ký sức khỏe của bé ${activePet.name}.`}
              </p>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={saving}
                icon={CheckCircle2}
                data-testid="pet-status-submit-btn"
                className="font-extrabold shadow-lg shadow-orange-500/25"
              >
                Lưu cập nhật tình trạng
              </Button>
            </div>
          </form>
        </div>

        {/* BOTTOM SECTION: STATUS CHECK-IN TIMELINE */}
        <section className="bg-white dark:bg-[#101827] p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-orange-500" />
                <span>Lịch sử cập nhật tình trạng ({visibleLogs.length})</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Theo dõi sự thay đổi sức khỏe và tâm trạng của thú cưng theo từng ngày.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFilterByPet(false)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  !filterByPet
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Tất cả thú cưng
              </button>
              <button
                type="button"
                onClick={() => setFilterByPet(true)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filterByPet
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Chỉ bé {activePet.name}
              </button>
            </div>
          </div>

          {visibleLogs.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-xs space-y-2">
              <PawPrint className="w-8 h-8 mx-auto opacity-40" />
              <p>Chưa có nhật ký cập nhật nào cho bé {activePet.name}. Hãy lưu cập nhật đầu tiên ở phía trên!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleLogs.map((log) => {
                const moodMeta =
                  MOOD_OPTIONS.find((m) => m.id === log.mood) || MOOD_OPTIONS[0];
                const MoodIcon = moodMeta.icon;

                return (
                  <article
                    key={log.id}
                    className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-slate-900 dark:text-white">
                            Bé {log.petName}
                          </span>
                          {log.bookingId && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                              Ca {formatBookingCode(log.bookingId, recentBookings)} • Đã báo Spa
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${moodMeta.badgeClass}`}
                          >
                            <MoodIcon className="w-3 h-3" />
                            <span>{moodMeta.label}</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteLog(log.id)}
                          title="Xóa bản ghi này"
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {log.dailyAnswers && Object.values(log.dailyAnswers).some(Boolean) ? (
                        <div className="space-y-1.5 text-xs bg-white/80 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                          {log.dailyAnswers.feeling && (
                            <p className="text-slate-700 dark:text-slate-200">
                              <strong className="text-orange-600 dark:text-orange-400">Cảm xúc:</strong> {log.dailyAnswers.feeling}
                            </p>
                          )}
                          {log.dailyAnswers.meals && (
                            <p className="text-slate-700 dark:text-slate-200">
                              <strong className="text-emerald-600 dark:text-emerald-400">Ăn uống:</strong> {log.dailyAnswers.meals}
                            </p>
                          )}
                          {log.dailyAnswers.activity && (
                            <p className="text-slate-700 dark:text-slate-200">
                              <strong className="text-sky-600 dark:text-sky-400">Vận động:</strong> {log.dailyAnswers.activity}
                            </p>
                          )}
                          {log.dailyAnswers.healthDetail && (
                            <p className="text-slate-700 dark:text-slate-200">
                              <strong className="text-rose-600 dark:text-rose-400">Giấc ngủ / Sức khỏe:</strong> {log.dailyAnswers.healthDetail}
                            </p>
                          )}
                        </div>
                      ) : (
                        log.note && (
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                            “{log.note}”
                          </p>
                        )
                      )}

                      {log.tags && log.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {log.tags.map((t) => (
                            <span
                              key={t}
                              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-3">
                        <span>Năng lượng: <strong className="text-slate-800 dark:text-slate-200">{log.energyLevel || 4}/5</strong></span>
                        <span>Thèm ăn: <strong className="text-slate-800 dark:text-slate-200">{log.appetiteLevel || 4}/5</strong></span>
                      </div>
                      <span>{formatDateTime(log.createdAt)}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        </>
        )}
      </div>

      {/* AI Virtual Pet & Real Camera Photo Studio Modal */}
      <PetAvatarStudioModal
        isOpen={avatarStudioOpen}
        onClose={() => setAvatarStudioOpen(false)}
        pet={activePet}
        onSaveAvatar={handleSavePetAvatar}
      />

      {/* Centered Add Pet Modal Panel */}
      <Modal
        isOpen={addPetOpen}
        onClose={() => !addingPet && setAddPetOpen(false)}
        title="Thêm bé thú cưng mới"
        size="md"
      >
        <form onSubmit={handleAddPetSubmit} noValidate className="space-y-4">
          <Input
            id="pet-status-add-name"
            data-testid="add-pet-name-input"
            label="Tên bé cưng"
            required
            value={petForm.name}
            onChange={(e) => {
              setPetForm((prev) => ({ ...prev, name: e.target.value }));
              if (petFormError) setPetFormError('');
            }}
            error={petFormError}
            errorTestId="error-add-pet-name"
            placeholder="VD: Mochi, Kem, Bông, Bắp..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Loài <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="add-pet-type-dog"
                  onClick={() => setPetForm((prev) => ({ ...prev, type: 'dog' }))}
                  className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                    petForm.type === 'dog'
                      ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                  }`}
                >
                  🐶 Chó
                </button>
                <button
                  type="button"
                  data-testid="add-pet-type-cat"
                  onClick={() => setPetForm((prev) => ({ ...prev, type: 'cat' }))}
                  className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                    petForm.type === 'cat'
                      ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                  }`}
                >
                  🐱 Mèo
                </button>
              </div>
            </div>

            <Input
              id="pet-status-add-breed"
              data-testid="add-pet-breed-input"
              label="Giống loài"
              value={petForm.breed}
              onChange={(e) => setPetForm((prev) => ({ ...prev, breed: e.target.value }))}
              placeholder="VD: Corgi, Poodle, Mèo Anh..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
            <Input
              id="pet-status-add-age"
              data-testid="add-pet-age-input"
              label="Độ tuổi"
              value={petForm.age}
              onChange={(e) => setPetForm((prev) => ({ ...prev, age: e.target.value }))}
              placeholder="VD: 1 tuổi"
            />
            <Input
              id="pet-status-add-weight"
              data-testid="add-pet-weight-input"
              label="Cân nặng"
              value={petForm.weight}
              onChange={(e) => setPetForm((prev) => ({ ...prev, weight: e.target.value }))}
              placeholder="VD: 5 kg"
            />
            <div className="w-full">
              <label
                htmlFor="pet-status-add-gender"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Giới tính
              </label>
              <select
                id="pet-status-add-gender"
                data-testid="add-pet-gender-select"
                value={petForm.gender}
                onChange={(e) => setPetForm((prev) => ({ ...prev, gender: e.target.value }))}
                className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3 py-2.5 text-sm focus:outline-none focus:border-orange-500"
              >
                <option value="Đực">Đực</option>
                <option value="Cái">Cái</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setAddPetOpen(false)}
              disabled={addingPet}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              data-testid="submit-add-pet-btn"
              variant="primary"
              size="md"
              icon={Plus}
              loading={addingPet}
            >
              Thêm bé cưng
            </Button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM REMOVE PET MODAL */}
      <Modal
        isOpen={Boolean(petToRemove)}
        onClose={() => !removingPet && setPetToRemove(null)}
        title="Gỡ bé khỏi danh sách theo dõi"
        maxWidth="max-w-md"
      >
        {petToRemove && (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Bạn có chắc muốn gỡ bé <strong className="text-slate-900 dark:text-white">{petToRemove.name}</strong> ({petToRemove.breed || (petToRemove.type === 'cat' ? 'Mèo' : 'Chó')}) khỏi danh sách thú cưng đang theo dõi không? Sau khi gỡ, bạn sẽ có thêm chỗ trống để thêm bé mới.
            </p>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setPetToRemove(null)}
                disabled={removingPet}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                data-testid="confirm-remove-pet-btn"
                loading={removingPet}
                onClick={handleConfirmRemovePet}
              >
                Gỡ bé này
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PetStatusPage;
