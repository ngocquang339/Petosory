import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  CalendarCheck,
  Users,
  TrendingUp,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  Clock,
  Check,
  CheckCircle2,
  XCircle,
  BellRing,
  HeartPulse,
  Phone,
  Stethoscope,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Play,
  Home,
  Scissors,
  UserCheck,
} from 'lucide-react';
import { assignSpaBookingCodes, formatBookingCode } from '../../utils/helpers';
import { spaService } from '../../services/spaService';
import {
  spaProfileService,
  GROOMING_STAGES,
  SPA_SUB_ACCOUNT_ROLES,
} from '../../services/spaProfileService';
import { spaSchedulingService } from '../../services/spaSchedulingService';
import { petStatusService } from '../../services/petStatusService';
import Modal from '../common/Modal';
import Button from '../common/Button';

const MOOD_META = {
  happy: {
    label: 'Ổn định / Vui vẻ',
    badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  playful: {
    label: 'Khỏe mạnh / Năng động',
    badgeClass: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  sleepy: {
    label: 'Nghỉ ngơi bình thường',
    badgeClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  sad: {
    label: 'Cần theo dõi (Chưa ổn)',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800',
  },
  sick: {
    label: 'Cảnh báo / Cần tái khám',
    badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-800',
  },
};

const formatTimeVi = (iso) => {
  if (!iso) return '';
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

const VISIT_STATUS_META = {
  NOT_ARRIVED: {
    label: 'Chưa tới khám',
    badgeClass:
      'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-800',
  },
  IN_PROGRESS: {
    label: 'Đang khám',
    badgeClass:
      'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300 dark:border-purple-800',
  },
  RETURNED: {
    label: 'Đã trả về chủ',
    badgeClass:
      'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-300 dark:border-teal-800',
  },
};

export const Dashboard = ({
  bookings = [],
  activeSubAccount = null,
  subAccounts = [],
  bookingAssignments = {},
  onConfirmBooking,
  onRejectBooking,
  onUpdateVisitStatus,
  onAssignmentUpdated,
}) => {
  const [localBookings, setLocalBookings] = useState(bookings);
  const [processingId, setProcessingId] = useState(null);
  const [successToast, setSuccessToast] = useState(null);
  const [groomerDrafts, setGroomerDrafts] = useState({});
  const [progressBusyId, setProgressBusyId] = useState(null);

  const isGroomerSession = activeSubAccount?.staffRole === 'GROOMER';
  const canConfirmOrReject = !activeSubAccount || activeSubAccount.staffRole === 'RECEPTIONIST';
  const canAssignGroomer = !activeSubAccount || activeSubAccount.staffRole === 'RECEPTIONIST';
  const groomerOptions = useMemo(
    () => subAccounts.filter((s) => s.staffRole === 'GROOMER' && s.status !== 'DISABLED'),
    [subAccounts]
  );

  // Reject Modal State
  const [rejectModalBooking, setRejectModalBooking] = useState(null);
  const [rejectReason, setRejectReason] = useState('Quán có việc bận nên đóng cửa');
  const [customReason, setCustomReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Propose Change (Reschedule / Groomer Swap due to sudden leave) Modal State
  const [proposeModalBooking, setProposeModalBooking] = useState(null);
  const [proposeType, setProposeType] = useState('GROOMER_SWAP');
  const [proposeDate, setProposeDate] = useState('');
  const [proposeTime, setProposeTime] = useState('15:00');
  const [proposeGroomerId, setProposeGroomerId] = useState('grm-2');
  const [proposeReason, setProposeReason] = useState('Thợ phụ trách nghỉ ốm đột xuất — đề xuất đổi sang thợ tương đương');
  const [proposing, setProposing] = useState(false);
  const [groomerProfiles, setGroomerProfiles] = useState(() => spaSchedulingService.getStateSync()?.groomers || []);

  useEffect(() => {
    spaSchedulingService.getState().then((st) => {
      if (st?.groomers) setGroomerProfiles(st.groomers);
    });
  }, []);

  // Pet post-visit health status & real-time Spa notifications
  const [petNotifications, setPetNotifications] = useState(() =>
    petStatusService.getSpaNotifications()
  );
  const [statusTick, setStatusTick] = useState(0);
  const [followUpBooking, setFollowUpBooking] = useState(null);

  // Pagination state for bookings list
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setLocalBookings(bookings);
  }, [bookings]);

  const allCodedBookings = useMemo(() => assignSpaBookingCodes(localBookings), [localBookings]);
  const codedBookings = useMemo(() => {
    if (!isGroomerSession) return allCodedBookings;
    return allCodedBookings.filter(
      (b) => bookingAssignments?.[b.id]?.assignedGroomerId === activeSubAccount.id
    );
  }, [allCodedBookings, isGroomerSession, bookingAssignments, activeSubAccount]);
  const totalBookings = codedBookings.length;
  const totalPages = Math.max(1, Math.ceil(totalBookings / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedBookings = useMemo(
    () => codedBookings.slice(startIdx, startIdx + pageSize),
    [codedBookings, startIdx, pageSize]
  );

  const visiblePageNumbers = useMemo(() => {
    const pages = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i += 1) pages.push(i);
    return pages;
  }, [safePage, totalPages]);

  useEffect(() => {
    const syncStatus = () => {
      setPetNotifications(petStatusService.getSpaNotifications());
      setStatusTick((t) => t + 1);
    };
    const unsub = petStatusService.subscribeToPetStatus(syncStatus);
    return () => unsub();
  }, []);

  const unreadNotifsCount = petNotifications.filter((n) => !n.isRead).length;

  const handleOpenNotifCase = (notif) => {
    petStatusService.markNotificationRead(notif.id);
    setPetNotifications(petStatusService.getSpaNotifications());
    const matchedBooking =
      codedBookings.find((b) => String(b.id) === String(notif.bookingId)) || {
        id: notif.bookingId || 'N/A',
        bookingCode: formatBookingCode(notif.bookingId, codedBookings),
        status: 'CONFIRMED',
        visitStatus: 'RETURNED',
        contactName: notif.ownerName,
        contactPhone: notif.ownerPhone,
        petName: notif.petName,
        petType: notif.petType,
        serviceName: notif.serviceName,
        bookingDate: formatTimeVi(notif.createdAt),
        bookingTime: '',
      };
    setFollowUpBooking(matchedBooking);
  };

  const handleMarkAllNotifsRead = () => {
    const updated = petStatusService.markAllNotificationsRead();
    setPetNotifications(updated);
  };

  const handleConfirm = async (id) => {
    setProcessingId(id);
    try {
      if (onConfirmBooking) {
        await onConfirmBooking(id);
      } else {
        await spaService.confirmSpaBooking(id);
      }
      setLocalBookings((prev) =>
        prev.map((b) =>
          b.id === id ? { ...b, status: 'CONFIRMED', visitStatus: b.visitStatus || 'NOT_ARRIVED' } : b
        )
      );
      setSuccessToast(`Đã xác nhận lịch hẹn ${formatBookingCode(id, codedBookings)} thành công!`);
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err) {
      alert(err.message || 'Lỗi khi xác nhận lịch hẹn');
    } finally {
      setProcessingId(null);
    }
  };

  const handleAdvanceVisitStatus = async (booking, nextVisitStatus) => {
    const id = booking.id;
    setProcessingId(id);
    try {
      if (onUpdateVisitStatus) {
        await onUpdateVisitStatus(id, nextVisitStatus);
      } else {
        await spaService.updateVisitStatus(id, nextVisitStatus);
      }
      setLocalBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, visitStatus: nextVisitStatus } : b))
      );
      const code = formatBookingCode(booking, codedBookings);
      const msg =
        nextVisitStatus === 'IN_PROGRESS'
          ? `Ca ${code} đã chuyển sang Đang khám / Chăm sóc Spa!`
          : `Đã trả bé ca ${code} về với chủ — sẵn sàng theo dõi tình trạng hậu khám!`;
      setSuccessToast(msg);
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err) {
      alert(err.message || 'Lỗi khi cập nhật tiến trình ca khám');
    } finally {
      setProcessingId(null);
    }
  };

  const handleAssignGroomer = async (booking) => {
    const existingId = bookingAssignments?.[booking.id]?.assignedGroomerId || '';
    const chosenId = groomerDrafts[booking.id] ?? existingId ?? groomerOptions[0]?.id ?? '';
    if (!chosenId) return;
    setProgressBusyId(booking.id);
    try {
      const assignment = await spaProfileService.updateBookingAssignmentOrProgress(booking.id, {
        assignedGroomerId: chosenId,
      });
      await onAssignmentUpdated?.();
      setSuccessToast(
        `Đã phân công thợ ${assignment.assignedGroomerName || chosenId} phụ trách ca ${formatBookingCode(booking, allCodedBookings)}!`
      );
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err) {
      alert(err?.message || 'Không thể phân công thợ Groomer');
    } finally {
      setProgressBusyId(null);
    }
  };

  const handleUpdateGroomingStage = async (booking, stageId) => {
    setProgressBusyId(booking.id);
    try {
      await spaProfileService.updateBookingAssignmentOrProgress(booking.id, {
        groomingStage: stageId,
      });
      await onAssignmentUpdated?.();
      const stageMeta = GROOMING_STAGES.find((s) => s.id === stageId);
      setSuccessToast(
        `Đã cập nhật tiến độ bé ${booking.petName} (${formatBookingCode(booking, allCodedBookings)}): ${stageMeta?.label || stageId}`
      );
      setTimeout(() => setSuccessToast(null), 3500);
    } catch (err) {
      alert(err?.message || 'Không thể cập nhật tiến độ làm bé');
    } finally {
      setProgressBusyId(null);
    }
  };

  const handleOpenRejectModal = (booking) => {
    setRejectModalBooking(booking);
    setRejectReason('Quán có việc bận nên đóng cửa');
    setCustomReason('');
  };

  const handleOpenProposeModal = (booking) => {
    setProposeModalBooking(booking);
    setProposeType('GROOMER_SWAP');
    setProposeDate(booking.bookingDate || '');
    setProposeTime('15:00');
    const altGrm = groomerProfiles.find((g) => g.id !== booking.preferredGroomerId && g.status !== 'SUSPENDED');
    setProposeGroomerId(altGrm?.id || groomerProfiles[0]?.id || 'grm-2');
    setProposeReason('Thợ phụ trách nghỉ đột xuất — đề xuất đổi sang thợ có kinh nghiệm tương đương');
  };

  const handleSubmitProposal = async (e) => {
    e.preventDefault();
    if (!proposeModalBooking) return;
    setProposing(true);
    try {
      await spaSchedulingService.proposeBookingChange(proposeModalBooking.id, {
        changeType: proposeType,
        proposedDate: proposeDate,
        proposedTime: proposeTime,
        proposedGroomerId: proposeGroomerId,
        reason: proposeReason,
      });
      setProposeModalBooking(null);
      await onAssignmentUpdated?.();
      setSuccessToast(
        proposeType === 'GROOMER_SWAP'
          ? `Đã gửi thông báo đề xuất đổi thợ cho khách ca ${formatBookingCode(proposeModalBooking, allCodedBookings)}!`
          : `Đã gửi đề xuất dời giờ sang ${proposeTime} ${proposeDate} cho khách xác nhận!`
      );
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      alert(err?.message || 'Không thể gửi đề xuất thay đổi.');
    } finally {
      setProposing(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectModalBooking) return;
    const finalReason =
      rejectReason === 'Khác' && customReason.trim()
        ? customReason.trim()
        : rejectReason;

    setIsRejecting(true);
    const id = rejectModalBooking.id;
    try {
      if (onRejectBooking) {
        await onRejectBooking(id, finalReason);
      } else {
        await spaService.rejectSpaBooking(id, finalReason);
      }
      setLocalBookings((prev) =>
        prev.map((b) =>
          b.id === id
            ? {
                ...b,
                status: 'CANCELLED',
                cancelReason: finalReason,
                cancelledBy: 'SPA_OWNER',
                rejectedBySpa: true,
                cancelledAt: new Date().toISOString(),
              }
            : b
        )
      );
      setRejectModalBooking(null);
      setSuccessToast(`Đã từ chối lịch hẹn ${formatBookingCode(id, codedBookings)} (Lý do: "${finalReason}")`);
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      alert(err.message || 'Lỗi khi từ chối lịch hẹn');
    } finally {
      setIsRejecting(false);
    }
  };
  const stats = [
    {
      title: 'Doanh thu tháng này',
      value: '28.450.000 ₫',
      change: '+18.2%',
      isPositive: true,
      icon: DollarSign,
      color: 'bg-emerald-500',
    },
    {
      title: 'Lịch hẹn đã tiếp nhận',
      value: '64 lịch',
      change: '+12%',
      isPositive: true,
      icon: CalendarCheck,
      color: 'bg-sky-500',
    },
    {
      title: 'Khách hàng thân thiết',
      value: '192 khách',
      change: '+24 khách mới',
      isPositive: true,
      icon: Users,
      color: 'bg-purple-500',
    },
    {
      title: 'Đánh giá hài lòng',
      value: '4.9 / 5.0 ⭐',
      change: '98% 5 sao',
      isPositive: true,
      icon: Sparkles,
      color: 'bg-amber-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-slate-400">{stat.title}</p>
                <h3 className="text-xl font-black text-slate-800 dark:text-white mt-1">
                  {stat.value}
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 mt-1">
                  <TrendingUp className="w-3 h-3" /> {stat.change}
                </span>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl ${stat.color} text-white flex items-center justify-center shadow-md`}
              >
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Toast notification */}
      {successToast && (
        <div
          data-testid="spa-dashboard-toast"
          className="fixed top-28 right-4 z-[1200] max-w-md animate-scale-up"
        >
          <div className="p-4 rounded-2xl bg-emerald-950/95 border border-emerald-500/80 text-emerald-100 shadow-2xl backdrop-blur-md flex items-center gap-3 text-xs font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{successToast}</span>
          </div>
        </div>
      )}

      {/* POST-VISIT PET STATUS NOTIFICATIONS PANEL */}
      <div
        data-testid="spa-pet-status-notifications"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-purple-200/80 dark:border-purple-800/60 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-300 flex items-center justify-center relative">
              <BellRing className="w-4 h-4" />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                  {unreadNotifsCount}
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Thông báo cập nhật tình trạng thú cưng hậu khám</span>
                {unreadNotifsCount > 0 && (
                  <span
                    data-testid="spa-unread-pet-notifs-badge"
                    className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[10px] font-black"
                  >
                    {unreadNotifsCount} mới
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Theo dõi sức khỏe thú cưng sau khi trả về với chủ nuôi — cảnh báo sớm khi có dấu hiệu tái phát hoặc dị ứng thuốc.
              </p>
            </div>
          </div>

          {unreadNotifsCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllNotifsRead}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-purple-50 hover:text-purple-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Đánh dấu đã đọc tất cả</span>
            </button>
          )}
        </div>

        {petNotifications.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              Chưa có cập nhật tình trạng mới từ chủ nuôi. Khi khách cập nhật tình trạng bé và chọn ca khám, thông báo sẽ hiện ngay tại đây.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {petNotifications.slice(0, 6).map((n) => {
              const isAlert = n.severity === 'alert';
              const isWatch = n.severity === 'watch';
              const moodInfo = MOOD_META[n.mood] || MOOD_META.happy;

              return (
                <button
                  key={n.id}
                  type="button"
                  data-testid={`spa-pet-notif-item-${n.bookingId || n.id}`}
                  onClick={() => handleOpenNotifCase(n)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isAlert
                      ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 hover:border-rose-400'
                      : isWatch
                      ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800 hover:border-amber-400'
                      : 'bg-slate-50/80 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 hover:border-purple-400'
                  } ${!n.isRead ? 'ring-2 ring-purple-500/30' : 'opacity-85'}`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                      )}
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        Bé {n.petName}
                      </span>
                      {n.bookingId && (
                        <span className="font-mono text-[10px] font-bold text-purple-600 dark:text-purple-400">
                          {formatBookingCode(n.bookingId, codedBookings)}
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${moodInfo.badgeClass}`}
                      >
                        {isAlert ? '⚠️ ' : ''}
                        {moodInfo.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                      {n.note}
                    </p>
                    {n.tags && n.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {n.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400">
                      Chủ nuôi: <strong>{n.ownerName}</strong>
                      {n.ownerPhone ? ` • ${n.ownerPhone}` : ''} • {formatTimeVi(n.createdAt)}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 shrink-0">
                    Xem →
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bookings table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Danh sách Lịch hẹn Spa mới nhất</span>
            </h3>
            <p className="text-xs text-slate-400">
              Các cuộc hẹn khách hàng vừa đặt trực tuyến cần xem xét và duyệt tiếp nhận
            </p>
          </div>
          <div className="flex items-center gap-2">
            {codedBookings.filter((b) => b.status === 'PENDING').length > 0 && (
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-3 py-1 rounded-full animate-pulse flex items-center gap-1.5 border border-amber-300 dark:border-amber-800">
                <Clock className="w-3.5 h-3.5" />
                {codedBookings.filter((b) => b.status === 'PENDING').length} lịch chờ duyệt
              </span>
            )}
            <span className="text-xs font-bold text-orange-600 bg-orange-50 dark:bg-slate-700 px-3 py-1 rounded-full">
              Tổng cộng: {codedBookings.length} lịch
            </span>
          </div>
        </div>

        {isGroomerSession && (
          <div
            data-testid="spa-groomer-filtered-banner"
            className="mb-4 p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs text-purple-900 dark:text-purple-200 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 font-bold">
              <Scissors className="w-4 h-4 text-purple-600 shrink-0" />
              <span>
                Chế độ {SPA_SUB_ACCOUNT_ROLES.GROOMER.shortLabel} (<strong>{activeSubAccount.fullName}</strong>): chỉ hiển thị{' '}
                <strong>{codedBookings.length}</strong> lịch hẹn được Lễ tân / Chủ Spa phân công riêng cho bạn. Bạn có thể cập nhật tiến độ làm bé theo từng công đoạn.
              </span>
            </div>
          </div>
        )}

        {codedBookings.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-xs" data-testid="spa-bookings-empty">
            {isGroomerSession
              ? 'Hiện chưa có lịch hẹn nào được phân công cho bạn. Vui lòng chờ Lễ tân / Chủ Spa gán lịch!'
              : 'Chưa có lịch hẹn mới nào được đặt trực tuyến. Hãy thử đặt 1 lịch từ bản đồ Pet Map nhé!'}
          </div>
        ) : (
          <>
            {/* Mobile Booking Cards (< md) */}
            <div className="md:hidden space-y-3">
              {paginatedBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-extrabold text-orange-600">
                        {formatBookingCode(b)}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {b.contactName}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{b.contactPhone}</p>
                    </div>

                    {b.status === 'PENDING' ? (
                      <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 dark:border-amber-800 shrink-0">
                        <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
                        CHỜ DUYỆT
                      </span>
                    ) : b.status === 'CONFIRMED' ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300 dark:border-emerald-800 shrink-0">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        ĐÃ DUYỆT
                      </span>
                    ) : b.rejectedBySpa || b.cancelledBy === 'SPA_OWNER' ? (
                      <span className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-rose-300 dark:border-rose-800 shrink-0">
                        <XCircle className="w-3 h-3 text-rose-600" />
                        TỪ CHỐI
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-slate-300 dark:border-slate-700 shrink-0">
                        <XCircle className="w-3 h-3 text-slate-500" />
                        KHÁCH HỦY
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-white dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700/60">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Bé cưng</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {b.petName} ({b.petType === 'cat' ? 'Mèo' : 'Chó'})
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Thời gian hẹn</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {b.bookingTime} • {b.bookingDate}
                      </span>
                    </div>
                    <div className="col-span-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Dịch vụ</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {b.serviceName}
                      </span>
                    </div>
                    {b.status === 'CONFIRMED' && (
                      <div className="col-span-2 pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">Tiến trình ca</span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            (VISIT_STATUS_META[b.visitStatus || 'NOT_ARRIVED'] || VISIT_STATUS_META.NOT_ARRIVED)
                              .badgeClass
                          }`}
                        >
                          {(VISIT_STATUS_META[b.visitStatus || 'NOT_ARRIVED'] || VISIT_STATUS_META.NOT_ARRIVED).label}
                        </span>
                      </div>
                    )}
                  </div>

                  {canConfirmOrReject && b.status === 'PENDING' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleConfirm(b.id)}
                        disabled={processingId === b.id}
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer active:scale-95"
                      >
                        <Check className="w-4 h-4" />
                        <span>{processingId === b.id ? 'Đang duyệt...' : 'Xác nhận lịch'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenRejectModal(b)}
                        disabled={processingId === b.id}
                        className="py-2.5 px-3 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold disabled:opacity-50 cursor-pointer active:scale-95"
                      >
                        Từ chối
                      </button>
                    </div>
                  )}

                  {canConfirmOrReject && b.status === 'CONFIRMED' && (b.visitStatus || 'NOT_ARRIVED') === 'NOT_ARRIVED' && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceVisitStatus(b, 'IN_PROGRESS')}
                      disabled={processingId === b.id}
                      className="w-full py-2.5 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer active:scale-95"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{processingId === b.id ? 'Đang cập nhật...' : 'Bắt đầu khám'}</span>
                    </button>
                  )}

                  {canConfirmOrReject && b.status === 'CONFIRMED' && b.visitStatus === 'IN_PROGRESS' && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceVisitStatus(b, 'RETURNED')}
                      disabled={processingId === b.id}
                      className="w-full py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer active:scale-95"
                    >
                      <Home className="w-3.5 h-3.5" />
                      <span>{processingId === b.id ? 'Đang cập nhật...' : 'Đã trả bé về chủ'}</span>
                    </button>
                  )}

                  {/* Mobile Groomer Assignment & Grooming Progress */}
                  {b.status !== 'CANCELLED' && (() => {
                    const asgn = bookingAssignments?.[b.id] || null;
                    const stageObj = GROOMING_STAGES.find((st) => st.id === (asgn?.groomingStage || 'WAITING'));
                    return (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2 text-[11px]">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold text-slate-600 dark:text-slate-300">
                            Thợ: <strong className="text-purple-700 dark:text-purple-300">{asgn?.assignedGroomerName || 'Chưa gán'}</strong>
                          </span>
                          {stageObj && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stageObj.badgeCls}`}>
                              {stageObj.label}
                            </span>
                          )}
                        </div>
                        {canAssignGroomer && groomerOptions.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={groomerDrafts[b.id] ?? asgn?.assignedGroomerId ?? groomerOptions[0]?.id ?? ''}
                              onChange={(e) => setGroomerDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))}
                              className="flex-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                            >
                              {groomerOptions.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.fullName}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={progressBusyId === b.id}
                              onClick={() => handleAssignGroomer(b)}
                              className="px-2.5 py-1.5 rounded-lg bg-purple-600 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              Gán
                            </button>
                          </div>
                        )}
                        {b.status === 'CONFIRMED' && (
                          <div className="flex flex-wrap gap-1">
                            {GROOMING_STAGES.filter((st) => st.id !== 'WAITING').map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                disabled={progressBusyId === b.id}
                                onClick={() => handleUpdateGroomingStage(b, st.id)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer disabled:opacity-50 ${
                                  asgn?.groomingStage === st.id
                                    ? 'bg-purple-600 text-white border-purple-600'
                                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 text-slate-400 uppercase tracking-wider">
                  <th className="pb-3 font-semibold">Mã lịch</th>
                  <th className="pb-3 font-semibold">Chủ nuôi & SĐT</th>
                  <th className="pb-3 font-semibold">Bé cưng</th>
                  <th className="pb-3 font-semibold">Dịch vụ</th>
                  <th className="pb-3 font-semibold">Thời gian</th>
                  <th className="pb-3 font-semibold">Tiến trình ca</th>
                  <th className="pb-3 font-semibold">Thợ &amp; Tiến độ làm bé</th>
                  <th className="pb-3 font-semibold">Tình trạng hậu khám</th>
                  <th className="pb-3 font-semibold">Trạng thái</th>
                  <th className="pb-3 font-semibold text-right pr-2">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {paginatedBookings.map((b) => {
                  const effectiveVisitStatus =
                    b.status === 'CONFIRMED' ? b.visitStatus || 'NOT_ARRIVED' : null;
                  const visitMeta = effectiveVisitStatus
                    ? VISIT_STATUS_META[effectiveVisitStatus] || VISIT_STATUS_META.NOT_ARRIVED
                    : null;
                  const isReturnedToOwner =
                    b.status === 'CONFIRMED' && effectiveVisitStatus === 'RETURNED';
                  const latestStatus =
                    isReturnedToOwner && statusTick >= 0
                      ? petStatusService.getLatestLogForBooking(b)
                      : null;
                  const moodInfo = latestStatus
                    ? MOOD_META[latestStatus.mood] || MOOD_META.happy
                    : null;
                  return (
                  <tr
                    key={b.id}
                    data-testid={`spa-booking-row-${b.id}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-700/50"
                  >
                    <td className="py-3 font-mono font-bold text-orange-600">
                      <div>{formatBookingCode(b)}</div>
                      {(b.bookingSource === 'WALK_IN' || b.bookingSource === 'PHONE') && (
                        <span
                          data-testid={`spa-walkin-badge-${b.id}`}
                          className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 font-sans text-[9px] font-black"
                        >
                          {b.bookingSource === 'PHONE' ? 'Điện thoại · 0%' : 'Vãng lai · 0%'}
                        </span>
                      )}
                      {b.pendingProposal && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-sans text-[9px] font-black">
                          Chờ khách duyệt đổi
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="font-bold text-slate-800 dark:text-white">{b.contactName}</div>
                      <div className="text-slate-400">{b.contactPhone}</div>
                    </td>
                    <td className="py-3">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{b.petName}</span> (
                      {b.petType === 'cat' ? 'Mèo' : 'Chó'})
                    </td>
                    <td className="py-3">
                      <div className="font-medium text-slate-700 dark:text-slate-300">
                        {b.serviceName}
                      </div>
                      {b.spaName && (
                        <div className="text-[11px] text-slate-400 truncate max-w-[220px]" title={b.spaName}>
                          {b.spaName}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-slate-600 dark:text-slate-300 font-medium">
                      {b.bookingTime} - {b.bookingDate}
                    </td>
                    <td className="py-3" data-testid={`spa-visit-status-${b.id}`}>
                      {visitMeta ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${visitMeta.badgeClass}`}
                        >
                          {effectiveVisitStatus === 'IN_PROGRESS' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                          )}
                          {visitMeta.label}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {b.status === 'PENDING' ? 'Chờ duyệt lịch' : '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-2 min-w-[205px]" data-testid={`spa-groomer-cell-${b.id}`}>
                      {(() => {
                        const asgn = bookingAssignments?.[b.id] || null;
                        const stageObj = GROOMING_STAGES.find(
                          (st) => st.id === (asgn?.groomingStage || 'WAITING')
                        );
                        if (b.status === 'CANCELLED') {
                          return <span className="text-[11px] text-slate-400">—</span>;
                        }
                        return (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                data-testid={`spa-assigned-groomer-badge-${b.id}`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  asgn?.assignedGroomerName
                                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                                    : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <UserCheck className="w-3 h-3 shrink-0" />
                                <span>{asgn?.assignedGroomerName || 'Chưa gán thợ'}</span>
                              </span>
                              {stageObj && (
                                <span
                                  data-testid={`spa-groom-stage-badge-${b.id}`}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stageObj.badgeCls}`}
                                >
                                  {stageObj.label}
                                </span>
                              )}
                            </div>

                            {canAssignGroomer && groomerOptions.length > 0 && (
                              <div className="flex items-center gap-1">
                                <select
                                  data-testid={`spa-assign-groomer-${b.id}`}
                                  value={
                                    groomerDrafts[b.id] ??
                                    asgn?.assignedGroomerId ??
                                    groomerOptions[0]?.id ??
                                    ''
                                  }
                                  onChange={(e) =>
                                    setGroomerDrafts((prev) => ({
                                      ...prev,
                                      [b.id]: e.target.value,
                                    }))
                                  }
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10.5px] font-semibold max-w-[130px]"
                                >
                                  {groomerOptions.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {g.fullName}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  data-testid={`spa-assign-btn-${b.id}`}
                                  disabled={progressBusyId === b.id}
                                  onClick={() => handleAssignGroomer(b)}
                                  className="px-2 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10.5px] font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                >
                                  Gán thợ
                                </button>
                              </div>
                            )}

                            {b.status === 'CONFIRMED' && (
                              <div className="flex flex-wrap gap-1">
                                {GROOMING_STAGES.filter((st) => st.id !== 'WAITING').map((st) => (
                                  <button
                                    key={st.id}
                                    type="button"
                                    data-testid={`spa-groom-stage-${b.id}-${st.id}`}
                                    disabled={progressBusyId === b.id}
                                    onClick={() => handleUpdateGroomingStage(b, st.id)}
                                    className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                      asgn?.groomingStage === st.id
                                        ? 'bg-purple-600 text-white border-purple-600'
                                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-purple-400'
                                    }`}
                                  >
                                    {st.id === 'BATHING'
                                      ? 'Tắm'
                                      : st.id === 'DRYING'
                                      ? 'Sấy'
                                      : st.id === 'STYLING'
                                      ? 'Cắt tỉa'
                                      : 'Sẵn sàng đón'}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3" data-testid={`spa-postvisit-cell-${b.id}`}>
                      {!isReturnedToOwner ? (
                        <span className="text-[11px] text-slate-400">
                          {b.status === 'CONFIRMED' ? 'Chờ trả bé về chủ' : '—'}
                        </span>
                      ) : latestStatus ? (
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${moodInfo.badgeClass}`}
                          >
                            {latestStatus.severity === 'alert' ? (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            ) : (
                              <HeartPulse className="w-3 h-3 shrink-0" />
                            )}
                            {moodInfo.label}
                          </span>
                          <div>
                            <button
                              type="button"
                              data-testid={`spa-view-pet-status-${b.id}`}
                              onClick={() => setFollowUpBooking(b)}
                              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
                            >
                              Xem nhật ký hậu khám
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`spa-view-pet-status-${b.id}`}
                          onClick={() => setFollowUpBooking(b)}
                          className="text-[11px] text-slate-400 hover:text-purple-500 cursor-pointer"
                        >
                          Chưa có cập nhật từ chủ
                        </button>
                      )}
                    </td>
                    <td className="py-3">
                      {b.status === 'PENDING' ? (
                        <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-amber-300 dark:border-amber-800">
                          <Clock className="w-3 h-3 text-amber-600 animate-pulse" />
                          CHỜ XÁC NHẬN
                        </span>
                      ) : b.status === 'CONFIRMED' ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          ĐÃ XÁC NHẬN
                        </span>
                      ) : b.rejectedBySpa || b.cancelledBy === 'SPA_OWNER' ? (
                        <span
                          className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-rose-300 dark:border-rose-800"
                          title={`Lý do: ${b.cancelReason || 'Spa từ chối tiếp nhận'}`}
                        >
                          <XCircle className="w-3 h-3 text-rose-600" />
                          SPA TỪ CHỐI
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-slate-300 dark:border-slate-700">
                          <XCircle className="w-3 h-3 text-slate-500" />
                          KHÁCH HỦY
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right pr-2">
                      {!canConfirmOrReject ? (
                        <span
                          data-testid={`spa-groomer-readonly-action-${b.id}`}
                          className="text-[10.5px] font-bold text-purple-600 dark:text-purple-400"
                        >
                          Chỉ cập nhật tiến độ
                        </span>
                      ) : b.status === 'PENDING' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            data-testid={`spa-confirm-btn-${b.id}`}
                            onClick={() => handleConfirm(b.id)}
                            disabled={processingId === b.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm hover:shadow transition disabled:opacity-50 cursor-pointer active:scale-95"
                            title="Xác nhận lịch hẹn này"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {processingId === b.id ? 'Đang duyệt...' : 'Xác nhận lịch'}
                          </button>
                          <button
                            type="button"
                            data-testid={`spa-reject-btn-${b.id}`}
                            onClick={() => handleOpenRejectModal(b)}
                            disabled={processingId === b.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-xl text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 transition disabled:opacity-50 cursor-pointer active:scale-95"
                            title="Từ chối lịch hẹn"
                          >
                            Từ chối
                          </button>
                        </div>
                      ) : b.status === 'CONFIRMED' && effectiveVisitStatus === 'NOT_ARRIVED' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            data-testid={`spa-propose-btn-${b.id}`}
                            onClick={() => handleOpenProposeModal(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[10.5px] font-bold rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
                          >
                            Đề xuất đổi
                          </button>
                          <button
                            type="button"
                            data-testid={`spa-start-visit-${b.id}`}
                            onClick={() => handleAdvanceVisitStatus(b, 'IN_PROGRESS')}
                            disabled={processingId === b.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-sm transition disabled:opacity-50 cursor-pointer active:scale-95 whitespace-nowrap"
                            title="Xác nhận khách đã đưa bé tới và bắt đầu khám"
                          >
                            <Play className="w-3 h-3" />
                            {processingId === b.id ? 'Đang cập nhật...' : 'Bắt đầu khám'}
                          </button>
                        </div>
                      ) : b.status === 'CONFIRMED' && effectiveVisitStatus === 'IN_PROGRESS' ? (
                        <button
                          type="button"
                          data-testid={`spa-return-pet-${b.id}`}
                          onClick={() => handleAdvanceVisitStatus(b, 'RETURNED')}
                          disabled={processingId === b.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition disabled:opacity-50 cursor-pointer active:scale-95 whitespace-nowrap"
                          title="Hoàn tất ca khám và trả bé về với chủ"
                        >
                          <Home className="w-3 h-3" />
                          {processingId === b.id ? 'Đang cập nhật...' : 'Đã trả bé'}
                        </button>
                      ) : b.status === 'CONFIRMED' ? (
                        <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 inline-flex items-center gap-1 whitespace-nowrap">
                          ✓ Hoàn tất ca
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {b.rejectedBySpa || b.cancelledBy === 'SPA_OWNER' ? 'Đã từ chối' : 'Đã đóng'}
                        </span>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            </div>

            {/* Pagination Footer */}
            <div
              data-testid="spa-bookings-pagination"
              className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
            >
              <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
                <span data-testid="spa-bookings-page-info" className="tabular-nums">
                  Hiển thị{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {startIdx + 1}–{Math.min(startIdx + pageSize, totalBookings)}
                  </strong>{' '}
                  / <strong className="text-slate-800 dark:text-slate-200">{totalBookings}</strong> ca
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span>Mỗi trang:</span>
                  <select
                    data-testid="spa-bookings-page-size"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    <option value={5}>5 ca</option>
                    <option value={10}>10 ca</option>
                    <option value={20}>20 ca</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="spa-bookings-prev-page"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1 hover:border-orange-400 hover:text-orange-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Trước</span>
                </button>

                {visiblePageNumbers.map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    data-testid={`spa-bookings-page-${pageNum}`}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`min-w-[32px] h-8 px-2 rounded-xl font-bold text-xs tabular-nums transition-colors cursor-pointer ${
                      pageNum === safePage
                        ? 'bg-orange-500 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-slate-700 hover:text-orange-600'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  data-testid="spa-bookings-next-page"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1 hover:border-orange-400 hover:text-orange-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span>Sau</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* PROPOSE CHANGE (GROOMER SWAP / RESCHEDULE) MODAL */}
      {proposeModalBooking && (
        <Modal
          isOpen={Boolean(proposeModalBooking)}
          onClose={() => setProposeModalBooking(null)}
          title={`Đề xuất đổi thợ / dời giờ — ${formatBookingCode(proposeModalBooking, allCodedBookings)}`}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSubmitProposal} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="propose-type-swap"
                onClick={() => {
                  setProposeType('GROOMER_SWAP');
                  setProposeReason('Thợ phụ trách nghỉ đột xuất — đề xuất đổi sang thợ có kinh nghiệm tương đương');
                }}
                className={`p-2.5 rounded-xl border font-extrabold cursor-pointer ${
                  proposeType === 'GROOMER_SWAP'
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                Đổi thợ (Nghỉ đột xuất)
              </button>
              <button
                type="button"
                data-testid="propose-type-reschedule"
                onClick={() => {
                  setProposeType('RESCHEDULE_TIME');
                  setProposeReason('Khung giờ cũ kín bàn cắt tỉa — đề xuất chuyển sang khung giờ trống kế tiếp');
                }}
                className={`p-2.5 rounded-xl border font-extrabold cursor-pointer ${
                  proposeType === 'RESCHEDULE_TIME'
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                Đề xuất dời khung giờ
              </button>
            </div>

            {proposeType === 'GROOMER_SWAP' ? (
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Chọn thợ thay thế đề xuất cho khách xác nhận:
                </label>
                <select
                  data-testid="propose-groomer-select"
                  value={proposeGroomerId}
                  onChange={(e) => setProposeGroomerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                >
                  {groomerProfiles
                    .filter((g) => g.status !== 'SUSPENDED')
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.fullName} ({g.yearsExperience} năm KN · {Number(g.rating).toFixed(1)}⭐)
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Ngày mới</label>
                  <input
                    type="date"
                    data-testid="propose-date-input"
                    value={proposeDate}
                    onChange={(e) => setProposeDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Giờ mới</label>
                  <select
                    data-testid="propose-time-select"
                    value={proposeTime}
                    onChange={(e) => setProposeTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    {['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Lý do gửi tới khách hàng:</label>
              <textarea
                rows={2}
                required
                data-testid="propose-reason-input"
                value={proposeReason}
                onChange={(e) => setProposeReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setProposeModalBooking(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={proposing} data-testid="propose-submit-btn">
                Gửi đề xuất cho khách xác nhận
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* REJECT BOOKING MODAL */}
      {rejectModalBooking && (
        <Modal
          isOpen={Boolean(rejectModalBooking)}
          onClose={() => setRejectModalBooking(null)}
          title={`Từ chối tiếp nhận lịch hẹn ${formatBookingCode(rejectModalBooking)}`}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <p className="font-bold">
                  Khách hàng sẽ nhận được thông báo về việc từ chối tiếp nhận kèm lý do bạn chọn dưới đây.
                </p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Khách: <strong>{rejectModalBooking.contactName}</strong> ({rejectModalBooking.contactPhone}) • Bé: <strong>{rejectModalBooking.petName}</strong> • Giờ hẹn: <strong>{rejectModalBooking.bookingTime} - {rejectModalBooking.bookingDate}</strong>
                </p>
              </div>
            </div>

            {/* Reason selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                Chọn lý do từ chối tiếp nhận:
              </label>

              {[
                'Quán có việc bận nên đóng cửa',
                'Khung giờ này Spa đã kín chỗ / quá tải phục vụ',
                'Dịch vụ yêu cầu hiện đang bảo trì thiết bị hoặc tạm ngưng',
                'Không đủ kỹ thuật viên chuyên môn / bác sĩ trong ca này',
                'Khác',
              ].map((reason) => (
                <label
                  key={reason}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                    rejectReason === reason
                      ? 'border-orange-500 bg-orange-50/60 dark:bg-orange-950/40 font-bold text-orange-900 dark:text-orange-200 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="rejectReason"
                    value={reason}
                    checked={rejectReason === reason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="text-orange-600 focus:ring-orange-500 w-4 h-4"
                  />
                  <span>{reason}</span>
                </label>
              ))}

              {rejectReason === 'Khác' && (
                <div className="pt-1">
                  <textarea
                    rows={3}
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Nhập lý do cụ thể gửi tới khách hàng..."
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    autoFocus
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="outline"
                size="md"
                onClick={() => setRejectModalBooking(null)}
                disabled={isRejecting}
              >
                Hủy bỏ
              </Button>
              <Button
                variant="danger"
                size="md"
                onClick={handleConfirmReject}
                loading={isRejecting}
              >
                Xác nhận Từ chối
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* POST-VISIT PET HEALTH FOLLOW-UP MODAL */}
      {followUpBooking && (
        <Modal
          isOpen={Boolean(followUpBooking)}
          onClose={() => setFollowUpBooking(null)}
          title={`Theo dõi sức khỏe hậu khám • Bé ${followUpBooking.petName} (${formatBookingCode(followUpBooking, codedBookings)})`}
          maxWidth="max-w-2xl"
        >
          {(() => {
            const caseLogs = petStatusService.getLogsForBooking(followUpBooking);
            return (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-black text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                      <Stethoscope className="w-4 h-4 text-purple-600" />
                      <span>
                        Ca {formatBookingCode(followUpBooking, codedBookings)} • {followUpBooking.serviceName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Chủ nuôi: <strong>{followUpBooking.contactName}</strong> • Bé:{' '}
                      <strong>{followUpBooking.petName}</strong> (
                      {followUpBooking.petType === 'cat' ? 'Mèo' : 'Chó'})
                    </p>
                  </div>
                  {followUpBooking.contactPhone && (
                    <a
                      href={`tel:${followUpBooking.contactPhone}`}
                      className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Gọi tư vấn: {followUpBooking.contactPhone}</span>
                    </a>
                  )}
                </div>

                {caseLogs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                    <HeartPulse className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                    <p>Chủ nuôi chưa gửi bản cập nhật tình trạng nào cho ca khám này.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {caseLogs.map((log) => {
                      const mInfo = MOOD_META[log.mood] || MOOD_META.happy;
                      const isAlert = log.severity === 'alert';
                      return (
                        <div
                          key={log.id}
                          data-testid={`spa-followup-log-${log.id}`}
                          className={`p-4 rounded-2xl border space-y-2.5 ${
                            isAlert
                              ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                              : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${mInfo.badgeClass}`}
                            >
                              {isAlert ? '⚠️ ' : ''}
                              {mInfo.label}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatTimeVi(log.createdAt)}
                            </span>
                          </div>

                          <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                            {log.note}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              Năng lượng: <strong className="text-slate-800 dark:text-white">{log.energyLevel || 3}/5</strong>
                            </span>
                            <span>
                              Độ thèm ăn: <strong className="text-slate-800 dark:text-white">{log.appetiteLevel || 3}/5</strong>
                            </span>
                          </div>

                          {Array.isArray(log.tags) && log.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {log.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </Modal>
      )}
    </div>
  );
};
export default Dashboard;

