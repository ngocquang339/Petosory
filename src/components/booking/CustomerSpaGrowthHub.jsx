import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  Star,
  Send,
  Camera,
  ShieldAlert,
  CheckCircle2,
  Pin,
  Lock,
} from 'lucide-react';
import { spaGrowthService } from '../../services/spaGrowthService';
import { formatCurrency } from '../../utils/helpers';

const SAMPLE_COAT_PHOTOS = [
  'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
];

export const CustomerSpaGrowthHub = ({ bookings = [], careOpsState = null, onToast }) => {
  const [growth, setGrowth] = useState(() => spaGrowthService.getStateSync());
  const [busy, setBusy] = useState('');

  // Pre-booking Consultation Chat form
  const [petName, setPetName] = useState('Mochi');
  const [chatText, setChatText] = useState('');
  const [coatPhotoUrl, setCoatPhotoUrl] = useState(SAMPLE_COAT_PHOTOS[0]);
  const [chatWarning, setChatWarning] = useState('');

  // Verified Post-Checkout Review form
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revPhotoUrl, setRevPhotoUrl] = useState(
    'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=600&q=80'
  );
  const [revError, setRevError] = useState('');

  const loadData = async () => {
    const data = await spaGrowthService.getState();
    setGrowth(data);
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('petosory:spa-growth-updated', handler);
    return () => window.removeEventListener('petosory:spa-growth-updated', handler);
  }, []);

  useEffect(() => {
    if (!selectedBookingId && bookings.length > 0) {
      setSelectedBookingId(bookings[0].id);
    }
  }, [bookings, selectedBookingId]);

  const isBookingCheckedOut = (b) => {
    if (!b) return false;
    const checkout = (careOpsState?.checkouts || []).find((c) => c.bookingId === b.id);
    return (
      b.visitStatus === 'RETURNED' ||
      b.status === 'COMPLETED' ||
      checkout?.status === 'COMPLETED' ||
      checkout?.customerConfirmedSafe === true
    );
  };

  const handleSendConsult = async (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setBusy('chat');
    setChatWarning('');
    try {
      const res = await spaGrowthService.startOrSendConsultMessage({
        spaId: 'real-pethealth-tqd',
        petName: petName.trim() || 'Mochi',
        text: chatText.trim(),
        photoUrl: coatPhotoUrl.trim() || null,
      });
      setChatText('');
      await loadData();
      if (res.offPlatformBlocked) {
        setChatWarning(
          `Hệ thống bảo vệ sàn đã tự động ẩn thông tin liên hệ ngoài sàn (${res.blockedReasons.join(', ')}).`
        );
      }
      onToast?.('Đã gửi ảnh bộ lông & câu hỏi tư vấn trước giờ hẹn tới Spa!');
    } catch (err) {
      alert(err?.message || 'Không thể gửi tin nhắn tư vấn.');
    } finally {
      setBusy('');
    }
  };

  const handleSubmitVerifiedReview = async (e) => {
    e.preventDefault();
    if (!selectedBookingId || revComment.trim().length < 5) {
      return setRevError('Vui lòng chọn lịch hẹn và nhập nhận xét tối thiểu 5 ký tự.');
    }
    setBusy('review');
    setRevError('');
    try {
      await spaGrowthService.submitVerifiedReview({
        bookingId: selectedBookingId,
        rating: revRating,
        comment: revComment.trim(),
        photoUrl: revPhotoUrl.trim() || null,
      });
      setRevComment('');
      await loadData();
      onToast?.('Đã gửi đánh giá Đã xác thực Check-out kèm ảnh thành phẩm!');
    } catch (err) {
      setRevError(err?.message || 'Không thể gửi đánh giá.');
    } finally {
      setBusy('');
    }
  };

  const chats = growth.consultChats || [];
  const reviews = growth.verifiedReviews || [];
  const pinnedReviews = reviews.filter((r) => r.isPinnedPortfolio);

  return (
    <div
      data-testid="customer-spa-growth-hub"
      className="bg-white dark:bg-[#111928] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-6 text-xs"
    >
      <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-sky-600" />
          Tư vấn bộ lông trước giờ hẹn (Chat) &amp; Đánh giá Đã xác thực Check-out
        </h2>
        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
          Gửi ảnh bộ lông để Spa ước lượng phí gỡ rối trước khi đặt • Chỉ lịch hẹn đã hoàn tất Check-out mới được mở quyền đánh giá kèm ảnh
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: Pre-booking Consultation Chat */}
        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-sky-600" />
            Tư vấn trước giờ hẹn &amp; Gửi ảnh bộ lông ước lượng giá gỡ rối
          </h3>

          <form
            onSubmit={handleSendConsult}
            className="p-4 rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/40 dark:bg-sky-950/20 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                data-testid="cust-consult-pet"
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                placeholder="Tên bé (VD: Mochi)"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold"
              />
              <input
                type="url"
                data-testid="cust-consult-photo"
                value={coatPhotoUrl}
                onChange={(e) => setCoatPhotoUrl(e.target.value)}
                placeholder="Link ảnh bộ lông hiện tại của bé"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <textarea
              rows={2}
              required
              data-testid="cust-consult-text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Mô tả tình trạng lông bết/rối của bé (Hệ thống tự ẩn SĐT & link ngoài)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />
            {chatWarning && (
              <p
                data-testid="cust-consult-blocked-warning"
                className="p-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-bold flex items-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{chatWarning}</span>
              </p>
            )}
            <button
              type="submit"
              data-testid="cust-consult-send-btn"
              disabled={busy === 'chat'}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Gửi ảnh lông nhờ Spa báo giá trước
            </button>
          </form>

          {/* Active Consult Threads */}
          {chats.map((c) => (
            <div
              key={c.id}
              data-testid={`cust-chat-thread-${c.id}`}
              className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-slate-900 dark:text-white">
                  {c.spaName} • Bé {c.petName}
                </span>
                {c.estimatedDetangleFee > 0 && (
                  <span
                    data-testid={`cust-chat-quote-${c.id}`}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10.5px]"
                  >
                    Báo giá gỡ rối: {formatCurrency(c.estimatedDetangleFee)}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(c.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className={`p-2 rounded-xl text-[11px] ${
                      m.senderRole === 'spa_owner'
                        ? 'bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <strong className="text-slate-800 dark:text-white">{m.senderName}</strong>{' '}
                    <span className="text-[10px] text-slate-400">({m.at})</span>: {m.maskedText}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* RIGHT: Post-Checkout Verified Review Submission & Pinned Portfolio */}
        <div className="lg:col-span-6 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-500" />
            Viết Đánh giá kèm ảnh (Chỉ mở sau khi đã hoàn tất Check-out)
          </h3>

          <form
            onSubmit={handleSubmitVerifiedReview}
            className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 space-y-2.5"
          >
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                Chọn lịch hẹn Spa của bạn:
              </label>
              <select
                data-testid="cust-vrev-booking-select"
                value={selectedBookingId}
                onChange={(e) => {
                  setSelectedBookingId(e.target.value);
                  setRevError('');
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              >
                {bookings.length === 0 ? (
                  <option value="">Bạn chưa có lịch hẹn nào</option>
                ) : (
                  bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bookingCode || b.id} • {b.spaName} • Bé {b.petName} —{' '}
                      {isBookingCheckedOut(b) ? '✓ Đã Check-out (Được đánh giá)' : '🔒 Chưa Check-out'}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                data-testid="cust-vrev-rating"
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="sm:col-span-4 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-black text-amber-600"
              >
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>
                    {'★'.repeat(s)} ({s} sao)
                  </option>
                ))}
              </select>
              <input
                type="url"
                data-testid="cust-vrev-photo"
                value={revPhotoUrl}
                onChange={(e) => setRevPhotoUrl(e.target.value)}
                placeholder="Ảnh thành phẩm bé sau khi làm Spa"
                className="sm:col-span-8 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>

            <textarea
              rows={2}
              required
              data-testid="cust-vrev-comment"
              value={revComment}
              onChange={(e) => {
                setRevComment(e.target.value);
                setRevError('');
              }}
              placeholder="Chia sẻ trải nghiệm cắt tỉa / tắm sấy thực tế sau khi Check-out..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />

            {revError && (
              <p
                data-testid="cust-vrev-error"
                className="p-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-bold flex items-center gap-1.5"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>{revError}</span>
              </p>
            )}

            <button
              type="submit"
              data-testid="cust-vrev-submit-btn"
              disabled={busy === 'review' || bookings.length === 0}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Gửi đánh giá đã Check-out kèm ảnh
            </button>
          </form>

          {/* Pinned Portfolio Showcase & Verified Reviews */}
          {pinnedReviews.length > 0 && (
            <div className="space-y-1.5" data-testid="cust-pinned-portfolio-strip">
              <p className="font-black text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <Pin className="w-3.5 h-3.5" />
                Tác phẩm được Spa ghim nổi bật đầu trang ({pinnedReviews.length})
              </p>
              {pinnedReviews.map((pr) => (
                <div
                  key={pr.id}
                  className="p-3 rounded-xl border-2 border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 flex items-center gap-3"
                >
                  {pr.photoUrl && (
                    <img src={pr.photoUrl} alt={pr.petName} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-slate-900 dark:text-white">
                      {pr.customerName} • Bé {pr.petName} ({'★'.repeat(pr.rating)})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">"{pr.comment}"</p>
                    {pr.spaReply && (
                      <p className="text-[10.5px] text-purple-700 dark:text-purple-300 font-semibold mt-0.5">
                        Spa trả lời: {pr.spaReply}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerSpaGrowthHub;
