import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  Phone,
  User,
  PawPrint,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  Info,
  ShieldCheck,
  Plus,
  ArrowRight,
  RotateCcw,
  X,
  Scissors,
  ShieldAlert,
} from 'lucide-react';
import { spaService } from '../services/spaService';
import {
  spaSchedulingService,
  COMPLAINT_CATEGORIES,
} from '../services/spaSchedulingService';
import { spaCareOpsService } from '../services/spaCareOpsService';
import { formatBookingCode, formatCurrency } from '../utils/helpers';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import CustomerCareOpsSection from '../components/booking/CustomerCareOpsSection';
import CustomerPetCrmHub from '../components/booking/CustomerPetCrmHub';
import CustomerEcosystemHub from '../components/booking/CustomerEcosystemHub';
import CustomerSpaGrowthHub from '../components/booking/CustomerSpaGrowthHub';
import CustomerSafetyAlertBanner from '../components/booking/CustomerSafetyAlertBanner';

export const BookingsPage = () => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [dismissRejectedBanner, setDismissRejectedBanner] = useState(false);

  // Cancel Modal State
  const [cancelModalBooking, setCancelModalBooking] = useState(null);
  const [cancelReason, setCancelReason] = useState('Bận việc đột xuất không thể đưa bé qua');
  const [customReason, setCustomReason] = useState('');
  const [confirmLateFee, setConfirmLateFee] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  // Reschedule Modal State (RS01 & RS02)
  const [rescheduleBooking, setRescheduleBooking] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleLoadingSlots, setRescheduleLoadingSlots] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  // Detail Modal State
  const [detailBooking, setDetailBooking] = useState(null);

  // Proposal Response & Groomer Mistreatment Complaint Modal (Section 3)
  const [proposalBusyId, setProposalBusyId] = useState(null);
  const [complaintModalBooking, setComplaintModalBooking] = useState(null);
  const [complaintGroomerId, setComplaintGroomerId] = useState('grm-2');
  const [complaintCategory, setComplaintCategory] = useState('ROUGH_HANDLING');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [groomersList, setGroomersList] = useState(() => spaSchedulingService.getStateSync()?.groomers || []);
  const [careOpsState, setCareOpsState] = useState(() => spaCareOpsService.getStateSync());

  useEffect(() => {
    spaSchedulingService.getState().then((st) => {
      if (st?.groomers) setGroomersList(st.groomers);
    });
    const loadCareOps = () => {
      spaCareOpsService.getState().then((st) => {
        if (st) setCareOpsState(st);
      });
    };
    loadCareOps();
    window.addEventListener('petosory:spa-care-ops-updated', loadCareOps);
    return () => window.removeEventListener('petosory:spa-care-ops-updated', loadCareOps);
  }, []);

  // Success Notification
  const [toastMessage, setToastMessage] = useState(null);

  // Timer tick every 30s to update remaining cancel time live
  const [, setTimerTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setTimerTick((t) => t + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const [all, ops] = await Promise.all([
        spaService.getSpaBookings('ALL'),
        spaCareOpsService.getState().catch(() => null),
      ]);
      if (ops) setCareOpsState(ops);
      setAllBookings(all);
      if (activeTab === 'ALL') {
        setBookings(all);
      } else {
        setBookings(all.filter((b) => b.status === activeTab));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();

    // Subscribe to realtime updates from Supabase Cloud
    const unsubscribe = spaService.subscribeToBookings(() => {
      fetchBookings();
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeTab]);

  const showToast = (message) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleRespondProposal = async (booking, accept) => {
    setProposalBusyId(booking.id);
    try {
      await spaSchedulingService.respondToProposal(booking.id, { accept });
      await fetchBookings();
      showToast(
        accept
          ? `Đã xác nhận đồng ý thay đổi cho lịch hẹn ${formatBookingCode(booking, allBookings)}!`
          : `Đã từ chối đề xuất thay đổi — hủy miễn phí & hoàn 100% cọc cho lịch ${formatBookingCode(booking, allBookings)}!`
      );
    } catch (err) {
      alert(err?.message || 'Không thể gửi phản hồi đề xuất thay đổi.');
    } finally {
      setProposalBusyId(null);
    }
  };

  const handleOpenComplaintModal = (booking) => {
    setComplaintModalBooking(booking);
    setComplaintGroomerId(booking.preferredGroomerId || groomersList[0]?.id || 'grm-2');
    setComplaintCategory('ROUGH_HANDLING');
    setComplaintDesc('');
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (!complaintModalBooking || complaintDesc.trim().length < 5) return;
    setSubmittingComplaint(true);
    try {
      await spaSchedulingService.submitGroomerComplaint({
        groomerId: complaintGroomerId,
        bookingId: complaintModalBooking.id,
        category: complaintCategory,
        severity: complaintCategory === 'PET_INJURY' ? 'CRITICAL' : 'HIGH',
        description: complaintDesc.trim(),
      });
      setComplaintModalBooking(null);
      showToast('Đã gửi phản ánh thái độ / thao tác của thợ tới Admin Petosory để xử lý!');
    } catch (err) {
      alert(err?.message || 'Không thể gửi phản ánh.');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  // Open Reschedule Modal (RS01 & RS02)
  const loadRescheduleSlots = async (spaId, dateStr) => {
    setRescheduleLoadingSlots(true);
    try {
      const data = await spaService.getSpaSlots(spaId, dateStr);
      setRescheduleSlots(Array.isArray(data?.slots) ? data.slots : []);
    } catch {
      setRescheduleSlots([]);
    } finally {
      setRescheduleLoadingSlots(false);
    }
  };

  const handleOpenRescheduleModal = (booking) => {
    setRescheduleBooking(booking);
    setRescheduleDate(booking.bookingDate);
    setRescheduleTime('');
    setRescheduleError('');
    loadRescheduleSlots(booking.spaId, booking.bookingDate);
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleBooking) return;
    if (!rescheduleDate || !rescheduleTime) {
      setRescheduleError('Vui lòng chọn ngày và khung giờ mới.');
      return;
    }
    setIsRescheduling(true);
    setRescheduleError('');
    try {
      const updated = await spaService.rescheduleSpaBooking(rescheduleBooking.id, {
        bookingDate: rescheduleDate,
        bookingTime: rescheduleTime,
      });
      setRescheduleBooking(null);
      showToast(
        `Đã đổi lịch ${formatBookingCode(updated, allBookings)} sang ${updated.bookingTime} ngày ${updated.bookingDate} thành công!`
      );
      await fetchBookings();
    } catch (err) {
      setRescheduleError(err.message || 'Không thể đổi lịch hẹn');
      if (err?.code === 'SLOT_FULL') {
        loadRescheduleSlots(rescheduleBooking.spaId, rescheduleDate);
      }
    } finally {
      setIsRescheduling(false);
    }
  };

  // Open Cancel Modal (CN01 & CN02)
  const handleOpenCancelModal = (booking) => {
    const check = spaService.checkBookingCancelable(booking);
    if (!check.canCancel) {
      alert(check.message);
      return;
    }
    setCancelModalBooking(booking);
    setCancelReason('Bận việc đột xuất không thể đưa bé qua');
    setCustomReason('');
    setConfirmLateFee(false);
    setCancelError('');
  };

  // Confirm Cancel (CN01 & CN02)
  const handleConfirmCancel = async () => {
    if (!cancelModalBooking) return;
    const policy = spaService.checkBookingCancelable(cancelModalBooking);
    if (policy.isLateCancel && !confirmLateFee) {
      setCancelError('Vui lòng xác nhận đồng ý với chính sách phí hủy sát giờ trước khi tiếp tục.');
      return;
    }

    setIsCancelling(true);
    setCancelError('');

    const finalReason =
      cancelReason === 'Khác' && customReason.trim()
        ? customReason.trim()
        : cancelReason;

    try {
      await spaService.cancelSpaBooking(cancelModalBooking.id, finalReason, {
        confirmLateFee: policy.isLateCancel ? confirmLateFee : false,
      });
      setCancelModalBooking(null);
      showToast(`Đã hủy thành công lịch hẹn ${formatBookingCode(cancelModalBooking, allBookings)}!`);
      await fetchBookings();
    } catch (err) {
      setCancelError(err.message || 'Lỗi khi hủy lịch hẹn');
    } finally {
      setIsCancelling(false);
    }
  };

  // Format date helper
  const formatDateTime = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getHours().toString().padStart(2, '0')}:${d
      .getMinutes()
      .toString()
      .padStart(2, '0')} - ${d.getDate().toString().padStart(2, '0')}/${(
      d.getMonth() + 1
    )
      .toString()
      .padStart(2, '0')}/${d.getFullYear()}`;
  };

  // Counts
  const totalCount = allBookings.length;
  const pendingCount = allBookings.filter((b) => b.status === 'PENDING').length;
  const confirmedCount = allBookings.filter((b) => b.status === 'CONFIRMED').length;
  const cancelledCount = allBookings.filter((b) => b.status === 'CANCELLED').length;
  const rejectedBookings = allBookings.filter(
    (b) => b.status === 'CANCELLED' && (b.rejectedBySpa || b.cancelledBy === 'SPA_OWNER')
  );

  const tabs = [
    { id: 'ALL', label: 'Tất cả lịch hẹn' },
    { id: 'PENDING', label: 'Chờ Spa xác nhận' },
    { id: 'CONFIRMED', label: 'Đã xác nhận' },
    { id: 'CANCELLED', label: 'Đã hủy / Bị từ chối' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Toast notification */}
      {toastMessage && (
        <div className="fixed top-28 right-4 z-[1200] max-w-md animate-scale-up">
          <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-500/80 text-emerald-200 shadow-2xl backdrop-blur-md flex items-center gap-3 text-xs font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link to="/" className="hover:text-orange-600 transition-colors">
              Trang chủ
            </Link>
            <span>/</span>
            <span className="text-slate-800 dark:text-slate-200 font-semibold">
              Lịch hẹn của tôi
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <Calendar className="w-7 h-7 text-orange-500" />
            Quản lý Lịch hẹn Spa & Grooming
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Xem lại thông tin các buổi chăm sóc, làm đẹp cho thú cưng và quản lý chính sách hủy lịch hẹn
          </p>
        </div>

        <Link to="/map">
          <Button variant="primary" size="md" icon={Plus}>
            Đặt lịch Spa mới
          </Button>
        </Link>
      </div>

      {/* Spa Rejection Notice Banner for Customer */}
      {rejectedBookings.length > 0 && !dismissRejectedBanner && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-rose-50 via-rose-100/60 to-amber-50 dark:from-rose-950/50 dark:via-rose-900/30 dark:to-slate-900 border-2 border-rose-300 dark:border-rose-800 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-scale-up">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/30">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                  Thông báo từ Chủ Spa
                </span>
                <span className="text-xs text-rose-700 dark:text-rose-300 font-bold">
                  {rejectedBookings.length} lịch hẹn bị từ chối tiếp nhận
                </span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Spa <strong>{rejectedBookings[0].spaName}</strong> đã từ chối lịch hẹn #{rejectedBookings[0].id}
              </h4>
              <div className="text-xs text-rose-900 dark:text-rose-200 bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 leading-relaxed">
                <span className="font-semibold text-rose-700 dark:text-rose-400">Lý do từ chủ Spa: </span>
                <strong className="italic">"{rejectedBookings[0].cancelReason || 'Quán có việc bận nên đóng cửa'}"</strong>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Rất tiếc vì sự bất tiện này. Quý khách có thể lựa chọn cơ sở Spa khác gần khu vực hoặc đặt lại vào một khung giờ khác.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
            <Link to="/map">
              <Button variant="primary" size="sm" icon={RotateCcw}>
                Đặt lịch cơ sở khác
              </Button>
            </Link>
            <button
              onClick={() => setDismissRejectedBanner(true)}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-white/50 dark:hover:bg-slate-800 cursor-pointer"
              title="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Section 8 Part 2: High-Priority Emergency Pet Safety Incident Alert Banner */}
      <CustomerSafetyAlertBanner onToast={showToast} />

      {/* Cancellation Policy Banner (CN01/CN02: 24h free cancel vs late cancel fee) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-orange-100/50 dark:from-orange-950/30 dark:via-amber-950/20 dark:to-slate-900 border border-orange-200/80 dark:border-orange-800/40 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-500/30">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-xs sm:text-sm font-bold text-orange-900 dark:text-orange-300 flex items-center gap-2">
              <span>Chính sách đổi & hủy lịch hẹn của Petosory</span>
              <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-orange-200 dark:bg-orange-900 text-orange-800 dark:text-orange-200 font-extrabold">
                Miễn phí trước 24h
              </span>
            </h4>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
              Quý khách được <strong>đổi lịch sang khung giờ còn trống</strong> hoặc <strong>hủy miễn phí (0₫) trước giờ hẹn ít nhất 24 giờ</strong>. Với lịch hẹn hủy sát giờ (dưới 24 giờ), hệ thống áp dụng <strong>phí hủy trễ 20%</strong> và hiển thị rõ trước khi bạn xác nhận.
            </p>
          </div>
        </div>

        <div className="shrink-0 text-xs font-semibold text-orange-700 dark:text-orange-400 bg-white/80 dark:bg-slate-800/80 px-3.5 py-2 rounded-xl border border-orange-200 dark:border-slate-700">
          Hotline hỗ trợ: <strong className="text-orange-600 dark:text-orange-400 font-bold">1900 6868</strong>
        </div>
      </div>

      {/* Tabs Filter */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                isActive
                  ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-orange-400'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.id === 'ALL'
                  ? totalCount
                  : tab.id === 'PENDING'
                  ? pendingCount
                  : tab.id === 'CONFIRMED'
                  ? confirmedCount
                  : cancelledCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bookings List */}
      {loading ? (
        <div className="text-center py-16 space-y-3">
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-400">Đang tải danh sách lịch hẹn...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white dark:bg-[#111928] rounded-3xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-orange-100 dark:bg-orange-950/60 text-orange-500 flex items-center justify-center mx-auto text-2xl shadow-inner">
            📅
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white">
              Không tìm thấy lịch hẹn nào
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              {activeTab === 'ALL'
                ? 'Bạn chưa có lịch hẹn nào. Hãy tìm Spa uy tín gần bạn và đặt lịch chăm sóc cho bé cưng ngay nhé!'
                : `Không có lịch hẹn nào ở trạng thái "${
                    tabs.find((t) => t.id === activeTab)?.label
                  }".`}
            </p>
          </div>
          <Link to="/map" className="inline-block pt-2">
            <Button variant="primary" size="md" icon={Plus}>
              Khám phá Pet Map & Đặt lịch
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const cancelCheck = spaService.checkBookingCancelable(booking);
            const isPending = booking.status === 'PENDING';
            const isConfirmed = booking.status === 'CONFIRMED';
            const isCancelled = booking.status === 'CANCELLED';
            const isRejectedBySpa = isCancelled && (booking.rejectedBySpa || booking.cancelledBy === 'SPA_OWNER');

            return (
              <div
                key={booking.id}
                data-testid={`booking-card-${booking.id}`}
                className={`bg-white dark:bg-[#111928] rounded-2xl border transition-all hover:shadow-md ${
                  isRejectedBySpa
                    ? 'border-rose-300 dark:border-rose-900/80 bg-rose-50/15 dark:bg-rose-950/20 shadow-xs'
                    : isCancelled
                    ? 'border-slate-200 dark:border-slate-800/80 opacity-90'
                    : isPending
                    ? 'border-amber-300 dark:border-amber-800/80 hover:border-amber-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-orange-500/40'
                }`}
              >
                {/* Header bar of Card */}
                <div className="p-4 sm:px-6 sm:py-3.5 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/30 rounded-t-2xl">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-black text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-950/60 px-2.5 py-1 rounded-lg">
                      {formatBookingCode(booking)}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Đặt lúc: {formatDateTime(booking.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isPending && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                        <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                        CHỜ SPA XÁC NHẬN
                      </span>
                    )}
                    {isConfirmed && (
                      <>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ĐÃ XÁC NHẬN
                        </span>
                        {(() => {
                          const vs = booking.visitStatus || 'NOT_ARRIVED';
                          if (vs === 'IN_PROGRESS') {
                            return (
                              <span
                                data-testid={`customer-visit-status-${booking.id}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-300 dark:border-purple-800"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                                ĐANG KHÁM
                              </span>
                            );
                          }
                          if (vs === 'RETURNED') {
                            return (
                              <Link
                                to="/pet-status"
                                data-testid={`customer-visit-status-${booking.id}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-300 dark:border-teal-800 hover:bg-teal-200 dark:hover:bg-teal-900/60 transition-colors"
                                title="Bấm để cập nhật tình trạng hậu khám cho bé"
                              >
                                ĐÃ TRẢ VỀ CHỦ • Cập nhật hậu khám →
                              </Link>
                            );
                          }
                          return (
                            <span
                              data-testid={`customer-visit-status-${booking.id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300 dark:border-sky-800"
                            >
                              CHƯA TỚI KHÁM
                            </span>
                          );
                        })()}
                      </>
                    )}
                    {isRejectedBySpa ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        SPA TỪ CHỐI TIẾP NHẬN
                      </span>
                    ) : isCancelled ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                        <XCircle className="w-3.5 h-3.5 text-slate-500" />
                        BẠN ĐÃ HỦY
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Spa Change Proposal Banner (Groomer Swap on Sudden Leave OR Reschedule Time) */}
                  {booking.pendingProposal && (
                    <div
                      data-testid={`customer-proposal-banner-${booking.id}`}
                      className="lg:col-span-12 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            {booking.pendingProposal.changeType === 'GROOMER_SWAP'
                              ? `Spa đề xuất đổi thợ sang ${booking.pendingProposal.proposedGroomerName} (do thợ cũ nghỉ đột xuất)`
                              : `Spa đề xuất dời lịch sang ${booking.pendingProposal.proposedTime} ngày ${booking.pendingProposal.proposedDate}`}
                          </span>
                        </div>
                        <p className="text-amber-800 dark:text-amber-300">
                          <strong>Lý do từ Spa:</strong> {booking.pendingProposal.reason}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid={`customer-accept-proposal-${booking.id}`}
                          disabled={proposalBusyId === booking.id}
                          onClick={() => handleRespondProposal(booking, true)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          ✓ Đồng ý xác nhận
                        </button>
                        <button
                          type="button"
                          data-testid={`customer-reject-proposal-${booking.id}`}
                          disabled={proposalBusyId === booking.id}
                          onClick={() => handleRespondProposal(booking, false)}
                          className="px-3.5 py-2 rounded-xl border border-rose-300 bg-white dark:bg-slate-900 text-rose-600 hover:bg-rose-50 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          Từ chối &amp; Hoàn 100% cọc
                        </button>
                      </div>
                    </div>
                  )}

                  {/* SLA Breach Auto-Cancel + 100% Refund Banner */}
                  {booking.slaBreached && booking.depositRefunded && (
                    <div
                      data-testid={`customer-sla-refund-banner-${booking.id}`}
                      className="lg:col-span-12 p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-700 text-xs text-sky-900 dark:text-sky-200 font-bold flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>
                        Hệ thống đã tự hủy do Spa quá hạn SLA phản hồi và hoàn lại 100% tiền cọc ({formatCurrency(booking.refundAmount || 0)}) cho bạn.
                      </span>
                    </div>
                  )}

                  {/* Left: Spa Info (Col 5) */}
                  <div className="lg:col-span-5 space-y-3">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Cơ sở tiếp đón
                      </span>
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">
                        {booking.spaName}
                      </h3>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                        <span>{booking.spaAddress}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-sky-500 shrink-0" />
                        <span>Hotline Spa: <strong className="font-semibold text-slate-800 dark:text-slate-200">{booking.spaPhone || '1900 6868'}</strong></span>
                      </div>
                    </div>

                    {booking.note && (
                      <div
                        data-testid={`booking-note-${booking.id}`}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 break-words"
                      >
                        <span className="font-bold text-slate-700 dark:text-slate-200">Ghi chú: </span>
                        <span>{booking.note}</span>
                      </div>
                    )}

                    {Array.isArray(booking.history) && booking.history.length > 1 && (
                      <div
                        data-testid={`booking-history-${booking.id}`}
                        className="p-2 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/50 text-[10.5px] text-sky-900 dark:text-sky-200 space-y-0.5"
                      >
                        <span className="font-bold block">Lịch sử cập nhật:</span>
                        {booking.history.map((h, i) => (
                          <p key={i}>• {h.summary}</p>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Middle: Appointment & Pet Details (Col 4) */}
                  <div className="lg:col-span-4 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 lg:pl-6 pt-4 lg:pt-0">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Thời gian hẹn gặp
                      </span>
                      <div className="mt-1 flex items-center gap-2" data-testid={`booking-slot-${booking.id}`}>
                        <div className="p-2.5 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 font-black text-sm sm:text-base flex items-center gap-1.5">
                          <Clock className="w-4 h-4" />
                          <span>{booking.bookingTime}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-slate-500" />
                          <span>{booking.bookingDate}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Dịch vụ:</span>
                        <strong className="text-slate-900 dark:text-white font-bold text-right truncate max-w-[180px]">
                          {booking.serviceName}
                        </strong>
                      </div>
                      {booking.price !== undefined && booking.price !== null && (
                        <div className="flex items-center justify-between text-slate-500">
                          <span>Chi phí dịch vụ:</span>
                          <strong className="text-orange-600 font-bold">
                            {formatCurrency(booking.price)}
                          </strong>
                        </div>
                      )}
                      {booking.paymentMethod === 'DEPOSIT_VIETQR' && (
                        <div className="flex flex-wrap justify-end gap-1 pt-0.5">
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                            {booking.paymentStatus === 'PAID' ? '✓ Đã cọc' : 'Chờ cọc'} VietQR (
                            {Math.round((booking.depositRate || 0.1) * 100)}%):{' '}
                            {formatCurrency(booking.depositAmount || 0)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                            Trả tại Spa: {formatCurrency(booking.payAtCounterAmount || 0)}
                          </span>
                        </div>
                      )}
                      {(booking.voucherCode || booking.coinsUsed > 0) && (
                        <div className="flex flex-wrap justify-end gap-1 pt-0.5">
                          {booking.voucherCode && booking.voucherDiscount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10px] font-bold">
                              Voucher {booking.voucherCode} (-{formatCurrency(booking.voucherDiscount)})
                            </span>
                          )}
                          {booking.coinsUsed > 0 && booking.coinDiscount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                              {booking.coinsUsed.toLocaleString('vi-VN')} Pet Xu (-{formatCurrency(booking.coinDiscount)})
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Bé cưng:</span>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {booking.petName} ({booking.petType === 'cat' ? '🐱 Mèo' : '🐶 Chó'})
                        </strong>
                      </div>
                      {booking.preferredGroomerName && (
                        <div className="flex items-center justify-between text-slate-500">
                          <span>Thợ Grooming:</span>
                          <strong
                            data-testid={`customer-booking-groomer-${booking.id}`}
                            className="text-purple-700 dark:text-purple-300 inline-flex items-center gap-1"
                          >
                            <Scissors className="w-3 h-3" />
                            {booking.preferredGroomerName}
                          </strong>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Người đặt:</span>
                        <span className="text-slate-800 dark:text-slate-200">
                          {booking.contactName} ({booking.contactPhone})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Cancellation Action & Status (Col 3) */}
                  <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 lg:pl-6 pt-4 lg:pt-0 flex flex-col justify-between h-full space-y-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Hủy & Thao tác
                    </span>

                    {/* ACTIVE (PENDING or CONFIRMED): Reschedule (RS01/RS02) + Cancel (CN01/CN02) */}
                    {(isPending || isConfirmed) && (
                      <div className="space-y-2.5">
                        <div
                          className={`p-2.5 rounded-xl border text-[11px] font-medium leading-snug ${
                            cancelCheck.isLateCancel
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                              : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-200'
                          }`}
                        >
                          <span className="font-bold flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            {cancelCheck.isLateCancel ? 'Sát giờ hẹn (< 24h)' : 'Hủy / Đổi miễn phí'}
                          </span>
                          <span className="block mt-0.5 text-[10.5px]">{cancelCheck.message}</span>
                        </div>

                        <button
                          type="button"
                          data-testid={`reschedule-btn-${booking.id}`}
                          onClick={() => handleOpenRescheduleModal(booking)}
                          className="w-full py-2 px-3 rounded-xl border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Đổi lịch hẹn</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`cancel-btn-${booking.id}`}
                          onClick={() => handleOpenCancelModal(booking)}
                          className="w-full py-2 px-3 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Hủy lịch hẹn</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`customer-report-groomer-${booking.id}`}
                          onClick={() => handleOpenComplaintModal(booking)}
                          className="w-full py-1.5 px-3 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 font-bold text-[11px] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Phản ánh thái độ thợ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDetailBooking(booking)}
                          className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>Xem chi tiết</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {/* CANCELLED state */}
                    {isCancelled && (
                      isRejectedBySpa ? (
                        <div className="space-y-2.5">
                          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs space-y-1.5">
                            <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400">
                              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                              <span>Spa đã từ chối tiếp nhận</span>
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              Thời gian: {formatDateTime(booking.cancelledAt)}
                            </p>
                            <div className="p-2 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-rose-200 dark:border-rose-900/60 text-[11px] text-rose-900 dark:text-rose-200">
                              <span className="text-[10px] text-slate-500 block font-normal">Lý do từ chủ Spa:</span>
                              <strong className="font-semibold italic">"{booking.cancelReason || 'Quán có việc bận nên đóng cửa'}"</strong>
                            </div>
                          </div>

                          <Link to="/map" className="block w-full">
                            <Button
                              variant="primary"
                              size="sm"
                              icon={RotateCcw}
                              className="w-full text-xs"
                            >
                              Đặt lịch cơ sở khác
                            </Button>
                          </Link>

                          <button
                            type="button"
                            onClick={() => setDetailBooking(booking)}
                            className="w-full py-1 px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Xem chi tiết</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                            <p className="font-bold text-slate-600 dark:text-slate-400">
                              Bạn đã hủy lúc:
                            </p>
                            <p className="text-[10px]">{formatDateTime(booking.cancelledAt)}</p>
                            {booking.isLateCancel && booking.lateFee > 0 ? (
                              <p
                                data-testid={`late-fee-badge-${booking.id}`}
                                className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400"
                              >
                                Phí hủy sát giờ: {formatCurrency(booking.lateFee)}
                              </p>
                            ) : booking.refundPolicy ? (
                              <p
                                data-testid={`free-cancel-badge-${booking.id}`}
                                className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400"
                              >
                                Miễn phí hủy (0₫)
                              </p>
                            ) : null}
                            {booking.cancelReason && (
                              <p className="mt-1 text-[10px] italic">
                                "{booking.cancelReason}"
                              </p>
                            )}
                          </div>

                          <Link
                            to={`/spa/${booking.spaId || 'spa-1'}`}
                            className="block w-full"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              icon={RotateCcw}
                              className="w-full text-xs"
                            >
                              Đặt lại dịch vụ này
                            </Button>
                          </Link>

                          <button
                            type="button"
                            onClick={() => setDetailBooking(booking)}
                            className="w-full py-1 px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Xem chi tiết</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )
                    )}
                  </div>

                  {/* Section 4: Live 4-Step Progress, Digital Check-in Waiver, On-site Upsell, Pet Diary, Camera, Pet Taxi & Check-out */}
                  <CustomerCareOpsSection
                    booking={booking}
                    checkin={(careOpsState?.checkins || []).find((c) => c.bookingId === booking.id) || null}
                    adjustments={(careOpsState?.adjustments || []).filter((a) => a.bookingId === booking.id)}
                    diaryLogs={(careOpsState?.diaryLogs || []).filter((d) => d.bookingId === booking.id)}
                    camera={(careOpsState?.cameras || []).find((c) => c.bookingId === booking.id) || null}
                    petTaxiTrip={(careOpsState?.petTaxiTrips || []).find((t) => t.bookingId === booking.id) || null}
                    checkout={(careOpsState?.checkouts || []).find((c) => c.bookingId === booking.id) || null}
                    onUpdated={fetchBookings}
                    onToast={showToast}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Section 5: Shared Pet Passport, Prepaid Combo QR Passes, Auto-Reminders & Two-Way Reviews */}
      <CustomerPetCrmHub onToast={showToast} />

      {/* Section 6: Shop <-> Spa Affiliate Recommended Carts & Co-marketing Cross Vouchers */}
      <CustomerEcosystemHub onToast={showToast} />

      {/* Section 8: Pre-booking Consultation Chat (Coat Photo + Detangling Quote) & Post-Checkout Verified Reviews */}
      <CustomerSpaGrowthHub bookings={allBookings} careOpsState={careOpsState} onToast={showToast} />

      {/* RESCHEDULE BOOKING MODAL (RS01 & RS02) */}
      {rescheduleBooking && (
        <Modal
          isOpen={Boolean(rescheduleBooking)}
          onClose={() => setRescheduleBooking(null)}
          title={`Đổi lịch hẹn ${formatBookingCode(rescheduleBooking, allBookings)}`}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200">
              <p className="font-bold">{rescheduleBooking.spaName}</p>
              <p className="mt-0.5 text-[11px]">
                Lịch hiện tại: <strong>{rescheduleBooking.bookingTime}</strong> ngày{' '}
                <strong>{rescheduleBooking.bookingDate}</strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Chọn ngày mới:
              </label>
              <input
                type="date"
                data-testid="reschedule-date-input"
                value={rescheduleDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setRescheduleDate(nextDate);
                  setRescheduleTime('');
                  setRescheduleError('');
                  loadRescheduleSlots(rescheduleBooking.spaId, nextDate);
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Chọn khung giờ mới:
              </label>
              {rescheduleLoadingSlots ? (
                <p className="text-xs text-slate-400 py-2">Đang tải khung giờ...</p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {rescheduleSlots.map((slot) => {
                    const isPicked = rescheduleTime === slot.time;
                    const isCurrentSlot =
                      rescheduleDate === rescheduleBooking.bookingDate &&
                      slot.time === rescheduleBooking.bookingTime;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        data-testid={`reschedule-slot-${slot.time}`}
                        data-slot-booked={slot.isBooked ? 'true' : 'false'}
                        disabled={slot.isPast || isCurrentSlot}
                        onClick={() => {
                          setRescheduleTime(slot.time);
                          setRescheduleError('');
                        }}
                        className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center transition-all ${
                          slot.isPast || isCurrentSlot
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                            : isPicked
                            ? 'bg-sky-600 text-white border-sky-600 cursor-pointer'
                            : slot.isBooked
                            ? 'bg-rose-50 text-rose-500 border-rose-200 hover:border-rose-400 cursor-pointer'
                            : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400 cursor-pointer'
                        }`}
                      >
                        <span>{slot.time}</span>
                        <span className="text-[9px] font-semibold">
                          {isCurrentSlot
                            ? 'Hiện tại'
                            : slot.isPast
                            ? 'Đã qua'
                            : slot.isBooked
                            ? 'Đã kín'
                            : 'Còn chỗ'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {rescheduleError && (
              <div
                role="alert"
                data-testid="reschedule-error"
                className="p-2.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-semibold"
              >
                {rescheduleError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setRescheduleBooking(null)}
                disabled={isRescheduling}
              >
                Hủy
              </Button>
              <Button
                variant="primary"
                size="md"
                data-testid="confirm-reschedule-btn"
                onClick={handleConfirmReschedule}
                loading={isRescheduling}
              >
                Xác nhận đổi lịch
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* CANCEL BOOKING MODAL (CN01 & CN02) */}
      {cancelModalBooking && (
        <Modal
          isOpen={Boolean(cancelModalBooking)}
          onClose={() => setCancelModalBooking(null)}
          title="Xác nhận Hủy Lịch Hẹn"
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-800 dark:text-rose-200 space-y-1">
                <p className="font-bold">
                  Bạn có chắc chắn muốn hủy lịch hẹn {formatBookingCode(cancelModalBooking, allBookings)}?
                </p>
                <p>
                  Lịch hẹn tại <strong>{cancelModalBooking.spaName}</strong> vào lúc{' '}
                  <strong>{cancelModalBooking.bookingTime}</strong> ngày{' '}
                  <strong>{cancelModalBooking.bookingDate}</strong> sẽ bị hủy và khung giờ sẽ được mở lại.
                </p>
              </div>
            </div>

            {/* Cancellation Fee / Refund Policy Box (CN01 vs CN02) */}
            {(() => {
              const check = spaService.checkBookingCancelable(cancelModalBooking);
              return check.isLateCancel ? (
                <div
                  data-testid="cancel-policy-late-warning"
                  className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 text-xs text-amber-900 dark:text-amber-200 space-y-2"
                >
                  <div className="flex items-center gap-2 font-extrabold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Cảnh báo hủy lịch sát giờ (&lt; 24 giờ)!</span>
                  </div>
                  <p>
                    Do lịch hẹn chỉ còn chưa đầy 24 giờ nữa, việc hủy sát giờ sẽ áp dụng{' '}
                    <strong>phí hủy trễ 20%: {formatCurrency(check.lateFee)}</strong> theo quy định của cơ sở.
                  </p>
                  <label className="flex items-center gap-2 pt-1 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="confirm-late-fee-checkbox"
                      checked={confirmLateFee}
                      onChange={(e) => {
                        setConfirmLateFee(e.target.checked);
                        setCancelError('');
                      }}
                      className="rounded accent-amber-600"
                    />
                    <span>Tôi đã đọc và đồng ý áp dụng phí hủy sát giờ ({formatCurrency(check.lateFee)})</span>
                  </label>
                </div>
              ) : (
                <div
                  data-testid="cancel-policy-free"
                  className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between"
                >
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Chính sách hủy:</span>
                  </span>
                  <strong className="font-bold">{check.message}</strong>
                </div>
              );
            })()}

            {/* Reason selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Vui lòng chọn lý do hủy lịch hẹn:
              </label>

              {[
                'Bận việc đột xuất không thể đưa bé qua',
                'Bé cưng không khỏe / có thay đổi sức khỏe',
                'Muốn đổi sang ngày / khung giờ khác',
                'Muốn đổi sang dịch vụ hoặc cơ sở khác',
                'Khác',
              ].map((reason) => (
                <label
                  key={reason}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    cancelReason === reason
                      ? 'border-orange-500 bg-orange-50/60 dark:bg-orange-950/40 font-bold text-orange-900 dark:text-orange-200'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="cancelReason"
                    value={reason}
                    checked={cancelReason === reason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="text-orange-600 focus:ring-orange-500"
                  />
                  <span>{reason}</span>
                </label>
              ))}

              {cancelReason === 'Khác' && (
                <textarea
                  rows={2}
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Nhập lý do cụ thể của bạn..."
                  className="w-full mt-2 p-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-orange-500 focus:outline-none"
                />
              )}
            </div>

            {cancelError && (
              <div
                role="alert"
                data-testid="cancel-error"
                className="p-2.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-semibold"
              >
                {cancelError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setCancelModalBooking(null)}
                disabled={isCancelling}
              >
                Giữ lại lịch hẹn
              </Button>
              <Button
                variant="danger"
                size="md"
                data-testid="confirm-cancel-booking-btn"
                onClick={handleConfirmCancel}
                loading={isCancelling}
              >
                Xác nhận Hủy Lịch
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* DETAIL MODAL */}
      {detailBooking && (
        <Modal
          isOpen={Boolean(detailBooking)}
          onClose={() => setDetailBooking(null)}
          title={`Chi tiết Lịch hẹn ${formatBookingCode(detailBooking, allBookings)}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Trạng thái:</span>
              {detailBooking.status === 'PENDING' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                  <Clock className="w-3 h-3 animate-pulse text-amber-600" /> CHỜ SPA XÁC NHẬN
                </span>
              ) : detailBooking.status === 'CONFIRMED' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> ĐÃ XÁC NHẬN
                </span>
              ) : detailBooking.rejectedBySpa || detailBooking.cancelledBy === 'SPA_OWNER' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300">
                  <XCircle className="w-3 h-3 text-rose-600" /> SPA TỪ CHỐI TIẾP NHẬN
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300">
                  <XCircle className="w-3 h-3 text-slate-500" /> BẠN ĐÃ HỦY
                </span>
              )}
            </div>

            <div className="space-y-2">
              <p className="flex justify-between">
                <span className="text-slate-500">Cơ sở Spa:</span>
                <strong className="text-slate-800 dark:text-white">{detailBooking.spaName}</strong>
              </p>
              <p className="flex justify-between">
                <span className="text-slate-500">Địa chỉ:</span>
                <span className="text-right text-slate-700 dark:text-slate-300 max-w-[220px]">
                  {detailBooking.spaAddress}
                </span>
              </p>
              <p className="flex justify-between">
                <span className="text-slate-500">Hotline Spa:</span>
                <span className="font-bold text-orange-600">{detailBooking.spaPhone || '1900 6868'}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-slate-500">Dịch vụ:</span>
                <strong className="text-slate-800 dark:text-white">{detailBooking.serviceName}</strong>
              </p>
              {detailBooking.price && (
                <p className="flex justify-between">
                  <span className="text-slate-500">Giá niêm yết:</span>
                  <span className="font-bold text-orange-600">{formatCurrency(detailBooking.price)}</span>
                </p>
              )}
              <p className="flex justify-between">
                <span className="text-slate-500">Bé cưng:</span>
                <span className="font-semibold text-slate-800 dark:text-white">
                  {detailBooking.petName} ({detailBooking.petType === 'cat' ? 'Mèo' : 'Chó'})
                </span>
              </p>
              <p className="flex justify-between">
                <span className="text-slate-500">Thời gian hẹn:</span>
                <strong className="text-orange-600">
                  {detailBooking.bookingTime} - ngày {detailBooking.bookingDate}
                </strong>
              </p>
              <p className="flex justify-between">
                <span className="text-slate-500">Người đặt:</span>
                <span>{detailBooking.contactName} ({detailBooking.contactPhone})</span>
              </p>
              <p className="flex justify-between">
                <span className="text-slate-500">Thời gian tạo:</span>
                <span>{formatDateTime(detailBooking.createdAt)}</span>
              </p>
              {detailBooking.note && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 block mb-1">Ghi chú:</span>
                  <p className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 italic">
                    "{detailBooking.note}"
                  </p>
                </div>
              )}
              {detailBooking.status === 'CANCELLED' && (
                <div
                  className={`pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5 ${
                    detailBooking.rejectedBySpa || detailBooking.cancelledBy === 'SPA_OWNER'
                      ? 'text-rose-800 dark:text-rose-300'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className="font-bold flex items-center gap-1.5 text-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    {detailBooking.rejectedBySpa || detailBooking.cancelledBy === 'SPA_OWNER'
                      ? 'Thông tin từ chối từ Chủ Spa:'
                      : 'Thông tin hủy lịch hẹn:'}
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Thời điểm: {formatDateTime(detailBooking.cancelledAt)}
                  </p>
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs">
                    <span className="text-[10px] text-slate-500 block mb-0.5">
                      {detailBooking.rejectedBySpa || detailBooking.cancelledBy === 'SPA_OWNER'
                        ? 'Lý do cụ thể từ Chủ Spa:'
                        : 'Lý do hủy:'}
                    </span>
                    <strong className="text-rose-900 dark:text-rose-200 font-bold italic">
                      "{detailBooking.cancelReason || 'Quán có việc bận nên đóng cửa'}"
                    </strong>
                  </div>
                </div>
              )}
            </div>

            <Button variant="primary" size="md" onClick={() => setDetailBooking(null)} className="w-full">
              Đóng
            </Button>
          </div>
        </Modal>
      )}
      {/* GROOMER MISTREATMENT / PET PAIN COMPLAINT MODAL */}
      {complaintModalBooking && (
        <Modal
          isOpen={Boolean(complaintModalBooking)}
          onClose={() => setComplaintModalBooking(null)}
          title="Phản ánh thái độ / thao tác nhân viên Grooming gửi Admin"
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSubmitComplaint} className="space-y-4 text-xs" data-testid="customer-complaint-modal">
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200">
              Admin Petosory giám sát nghiêm ngặt mọi phản ánh làm đau hoặc đối xử không tốt với thú cưng để cảnh cáo / đình chỉ thợ vi phạm.
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nhân viên bị phản ánh</label>
              <select
                data-testid="customer-complaint-groomer"
                value={complaintGroomerId}
                onChange={(e) => setComplaintGroomerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
              >
                {groomersList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nhóm hành vi vi phạm</label>
              <select
                data-testid="customer-complaint-category"
                value={complaintCategory}
                onChange={(e) => setComplaintCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
              >
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Mô tả chi tiết sự việc</label>
              <textarea
                rows={3}
                required
                data-testid="customer-complaint-desc"
                value={complaintDesc}
                onChange={(e) => setComplaintDesc(e.target.value)}
                placeholder="Ghi rõ hành vi làm đau / cắt phạm / quát mắng thú cưng..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setComplaintModalBooking(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="danger" size="sm" loading={submittingComplaint} data-testid="customer-complaint-submit">
                Gửi khiếu nại tới Admin
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default BookingsPage;

