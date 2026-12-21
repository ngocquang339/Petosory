import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  Clock,
  MapPin,
  MessageSquare,
  Star,
  Pin,
  Flag,
  Send,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  PlusCircle,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  spaGrowthService,
  DAYS_OF_WEEK_VI,
  AD_STATUS_META,
  REVIEW_REPORT_STATUS_META,
  formatDaysVi,
} from '../../services/spaGrowthService';
import { formatCurrency } from '../../utils/helpers';

export const SpaGrowthReviewsPanel = () => {
  const [growth, setGrowth] = useState(() => spaGrowthService.getStateSync());
  const [subTab, setSubTab] = useState('marketing'); // 'marketing' | 'consult_chat' | 'reviews'
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState('');

  // Off-peak / Happy Hour form
  const [hhTitle, setHhTitle] = useState('Giờ Vàng T2–T5 (09:00–15:00) — Giảm 25% gói Tắm Sấy & Gỡ Rối');
  const [hhDays, setHhDays] = useState([1, 2, 3, 4]);
  const [hhStart, setHhStart] = useState('9');
  const [hhEnd, setHhEnd] = useState('15');
  const [hhDiscType, setHhDiscType] = useState('percent');
  const [hhDiscVal, setHhDiscVal] = useState('25');

  // Hyper-local Map Ad form (3-7 km radius)
  const [adHeadline, setAdHeadline] = useState('Cắt tỉa tạo kiểu chuẩn Hàn — Ưu tiên hiển thị quanh 6km Đống Đa');
  const [adRadiusKm, setAdRadiusKm] = useState('6');
  const [adCpcBid, setAdCpcBid] = useState('4500');
  const [adBudget, setAdBudget] = useState('600000');

  // Consult Chat reply state keyed by chatId
  const [chatReplies, setChatReplies] = useState({});
  const [chatQuotes, setChatQuotes] = useState({});

  // Review reply & report state keyed by reviewId
  const [revReplies, setRevReplies] = useState({});
  const [revReportReasons, setRevReportReasons] = useState({});

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const loadData = async () => {
    const data = await spaGrowthService.getState({ lat: 21.0168, lng: 105.8235 });
    setGrowth(data);
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('petosory:spa-growth-updated', handler);
    return () => window.removeEventListener('petosory:spa-growth-updated', handler);
  }, []);

  const toggleDay = (d) => {
    setHhDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const handleSaveHappyHour = async (e) => {
    e.preventDefault();
    if (hhDays.length === 0) return notify('error', 'Chọn ít nhất 1 ngày trong tuần cho Giờ Vàng.');
    setBusy('hh');
    try {
      await spaGrowthService.saveHappyHourDeal({
        spaId: 'real-pethealth-tqd',
        title: hhTitle.trim(),
        daysOfWeek: hhDays,
        startHour: Number(hhStart),
        endHour: Number(hhEnd),
        discountType: hhDiscType,
        discountValue: Number(hhDiscVal),
      });
      await loadData();
      notify('success', 'Đã phát hành chương trình Giá Giờ Vàng thấp điểm — Khách sẽ thấy nhãn Giờ Vàng ngay trên Bản đồ & Modal đặt lịch!');
    } catch (err) {
      notify('error', err?.message || 'Không thể lưu chương trình Giờ Vàng.');
    } finally {
      setBusy('');
    }
  };

  const handleCreateAd = async (e) => {
    e.preventDefault();
    setBusy('ad');
    try {
      await spaGrowthService.createOrTopupAd({
        spaId: 'real-pethealth-tqd',
        headline: adHeadline.trim(),
        radiusKm: Number(adRadiusKm),
        cpcBid: Number(adCpcBid),
        totalBudget: Number(adBudget),
      });
      await loadData();
      notify('success', `Đã nạp ngân sách ${formatCurrency(Number(adBudget))} chạy Quảng cáo khu vực bán kính ${adRadiusKm}km!`);
    } catch (err) {
      notify('error', err?.message || 'Không thể tạo chiến dịch quảng cáo khu vực.');
    } finally {
      setBusy('');
    }
  };

  const handleToggleAdStatus = async (ad) => {
    const next = ad.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    setBusy(`ad-${ad.id}`);
    try {
      await spaGrowthService.updateAdStatus(ad.id, { status: next });
      await loadData();
      notify('success', next === 'ACTIVE' ? 'Đã bật lại phân phối quảng cáo.' : 'Đã tạm dừng chiến dịch quảng cáo.');
    } catch (err) {
      notify('error', err?.message || 'Không thể đổi trạng thái quảng cáo.');
    } finally {
      setBusy('');
    }
  };

  const handleReplyConsultChat = async (chat) => {
    const text = (chatReplies[chat.id] || '').trim();
    const quote = Number(chatQuotes[chat.id] || 0);
    if (!text && quote <= 0) return;
    setBusy(`chat-${chat.id}`);
    try {
      const res = await spaGrowthService.startOrSendConsultMessage({
        chatId: chat.id,
        spaId: chat.spaId,
        text: text || `Spa đã xem ảnh bộ lông bé ${chat.petName} — dự kiến phí gỡ rối: ${formatCurrency(quote)}`,
        estimatedDetangleFee: quote,
        estimatedPackageNote: `Báo giá ước lượng gỡ rối lông cho bé ${chat.petName}`,
      });
      setChatReplies((prev) => ({ ...prev, [chat.id]: '' }));
      await loadData();
      if (res.offPlatformBlocked) {
        notify('error', `Tin nhắn đã gửi nhưng bộ lọc Admin đã tự động ẩn thông tin liên hệ ngoài sàn (${res.blockedReasons.join(', ')})!`);
      } else {
        notify('success', `Đã gửi tư vấn & báo giá ước lượng gỡ rối (${formatCurrency(quote)}) cho khách ${chat.customerName}!`);
      }
    } catch (err) {
      notify('error', err?.message || 'Không thể gửi tin nhắn tư vấn.');
    } finally {
      setBusy('');
    }
  };

  const handleSpaReviewAction = async (rev, action) => {
    setBusy(`rev-${action}-${rev.id}`);
    try {
      const payload = { action };
      if (action === 'REPLY') {
        payload.reply = (revReplies[rev.id] || '').trim();
        if (payload.reply.length < 2) {
          setBusy('');
          return notify('error', 'Vui lòng nhập nội dung phản hồi cho khách.');
        }
      }
      if (action === 'REPORT_SPAM') {
        payload.reason =
          (revReportReasons[rev.id] || '').trim() ||
          'Nghi ngờ đánh giá rác / đối thủ chơi xấu không đúng thực tế';
      }
      await spaGrowthService.spaUpdateReview(rev.id, payload);
      if (action === 'REPLY') setRevReplies((prev) => ({ ...prev, [rev.id]: '' }));
      await loadData();
      notify(
        'success',
        action === 'TOGGLE_PIN'
          ? rev.isPinnedPortfolio
            ? 'Đã bỏ ghim tác phẩm.'
            : 'Đã ghim ảnh tác phẩm đẹp này lên đầu trang Spa!'
          : action === 'REPORT_SPAM'
          ? 'Đã gửi báo cáo đánh giá rác/đối thủ chơi xấu lên Admin phân xử!'
          : 'Đã phản hồi đánh giá của khách hàng!'
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể cập nhật đánh giá.');
    } finally {
      setBusy('');
    }
  };

  const deals = growth.happyHourDeals || [];
  const ads = growth.hyperlocalAds || [];
  const chats = growth.consultChats || [];
  const reviews = growth.verifiedReviews || [];

  return (
    <div className="space-y-5 text-xs">
      {toast && (
        <div
          data-testid="spa-growth-toast"
          className={`p-3.5 rounded-2xl border font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header & Sub-Tabs */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-orange-500" />
            Marketing Giờ Vàng, Quảng cáo Khu vực (3–7km), Chat Tư vấn &amp; Quản lý Đánh giá
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            Kéo khách khung giờ thấp điểm • Đấu thầu ưu tiên Bản đồ bán kính 3–7km (chống click ảo) • Xem ảnh lông báo giá gỡ rối • Ghim tác phẩm đẹp
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'marketing', label: `1. Giờ Vàng & Ads Map (${deals.length + ads.length})`, icon: Megaphone, testId: 'spa-growth-sub-marketing' },
            { id: 'consult_chat', label: `2. Tư vấn trước giờ hẹn (${chats.length})`, icon: MessageSquare, testId: 'spa-growth-sub-chat' },
            { id: 'reviews', label: `3. Đánh giá & Ghim tác phẩm (${reviews.length})`, icon: Star, testId: 'spa-growth-sub-reviews' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={t.testId}
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== SUB-TAB 1: OFF-PEAK HAPPY HOUR & HYPER-LOCAL MAP ADS ==================== */}
      {subTab === 'marketing' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Off-Peak / Happy Hour Form */}
            <form
              onSubmit={handleSaveHappyHour}
              className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-500" />
                Tạo giá Giờ Thấp Điểm (Off-peak / Happy Hour)
              </h3>
              <input
                type="text"
                required
                data-testid="spa-hh-title"
                value={hhTitle}
                onChange={(e) => setHhTitle(e.target.value)}
                placeholder="Tên chương trình Giờ Vàng..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
              />
              <div>
                <p className="font-bold text-slate-600 dark:text-slate-300 mb-1.5">Chọn các ngày áp dụng trong tuần:</p>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK_VI.map((d) => {
                    const active = hhDays.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        data-testid={`spa-hh-day-${d.id}`}
                        onClick={() => toggleDay(d.id)}
                        className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {d.short}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Từ (giờ)</span>
                  <input
                    type="number"
                    min="6"
                    max="21"
                    data-testid="spa-hh-start"
                    value={hhStart}
                    onChange={(e) => setHhStart(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-black text-center"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Đến (giờ)</span>
                  <input
                    type="number"
                    min="7"
                    max="23"
                    data-testid="spa-hh-end"
                    value={hhEnd}
                    onChange={(e) => setHhEnd(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-black text-center"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Loại giảm</span>
                  <select
                    value={hhDiscType}
                    onChange={(e) => setHhDiscType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 font-bold"
                  >
                    <option value="percent">Giảm %</option>
                    <option value="fixed">Giảm tiền ₫</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Mức giảm</span>
                  <input
                    type="number"
                    data-testid="spa-hh-value"
                    value={hhDiscVal}
                    onChange={(e) => setHhDiscVal(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-black text-amber-600 text-center"
                  />
                </label>
              </div>
              <button
                type="submit"
                data-testid="spa-hh-submit-btn"
                disabled={busy === 'hh'}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Phát hành nhãn Giờ Vàng Giảm Giá
              </button>

              {/* Active Happy Hours list */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                {deals.map((d) => (
                  <div
                    key={d.id}
                    data-testid={`spa-hh-row-${d.id}`}
                    className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-black text-amber-900 dark:text-amber-200">{d.title}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {formatDaysVi(d.daysOfWeek)} • {d.startHour}:00–{d.endHour}:00 • Giảm{' '}
                        <strong className="text-orange-600">
                          {d.discountType === 'percent' ? `${d.discountValue}%` : formatCurrency(d.discountValue)}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => spaGrowthService.toggleHappyHourDeal(d.id, !d.isActive).then(loadData)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer ${
                        d.isActive ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'
                      }`}
                    >
                      {d.isActive ? 'Đang bật' : 'Đã tắt'}
                    </button>
                  </div>
                ))}
              </div>
            </form>

            {/* Hyper-local Radius Map Ads Form */}
            <form
              onSubmit={handleCreateAd}
              className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-purple-600" />
                Nạp ngân sách Quảng cáo Khu vực quanh tiệm (Hyper-local Ads 3–7 km)
              </h3>
              <p className="text-[11px] text-slate-500">
                Đấu thầu vị trí nổi bật trên Bản đồ Petosory • Khung CPC Admin: {formatCurrency(growth.config?.minCpcBid || 1500)}–{formatCurrency(growth.config?.maxCpcBid || 25000)}/click • Tối thiểu {formatCurrency(growth.config?.minAdBudget || 100000)}
              </p>
              <input
                type="text"
                required
                data-testid="spa-ad-headline"
                value={adHeadline}
                onChange={(e) => setAdHeadline(e.target.value)}
                placeholder="Thông điệp nổi bật trên Bản đồ..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
              />
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Bán kính (km)</span>
                  <select
                    data-testid="spa-ad-radius"
                    value={adRadiusKm}
                    onChange={(e) => setAdRadiusKm(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-black"
                  >
                    {[3, 4, 5, 6, 7].map((km) => (
                      <option key={km} value={km}>
                        {km} km quanh tiệm
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Đấu thầu CPC (₫)</span>
                  <input
                    type="number"
                    step="500"
                    data-testid="spa-ad-cpc"
                    value={adCpcBid}
                    onChange={(e) => setAdCpcBid(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-black text-purple-600"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-500">Ngân sách nạp (₫)</span>
                  <input
                    type="number"
                    step="50000"
                    data-testid="spa-ad-budget"
                    value={adBudget}
                    onChange={(e) => setAdBudget(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-black text-emerald-600"
                  />
                </label>
              </div>
              <button
                type="submit"
                data-testid="spa-ad-submit-btn"
                disabled={busy === 'ad'}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Nạp ngân sách &amp; Chạy Quảng cáo Bản đồ
              </button>

              {/* Active Ads */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                {ads.map((ad) => {
                  const st = AD_STATUS_META[ad.status] || AD_STATUS_META.ACTIVE;
                  return (
                    <div
                      key={ad.id}
                      data-testid={`spa-ad-row-${ad.id}`}
                      className="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black text-purple-900 dark:text-purple-200">
                          Bán kính {ad.radiusKm}km • CPC {formatCurrency(ad.cpcBid)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">{ad.headline}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span>
                          Đã chi: <strong>{formatCurrency(ad.spentBudget)}</strong> / {formatCurrency(ad.totalBudget)} • Click hợp lệ:{' '}
                          <strong className="text-emerald-600">{ad.validClicks}</strong> • Chặn click ảo:{' '}
                          <strong className="text-rose-600">{ad.blockedFraudClicks}</strong>
                        </span>
                        {ad.status !== 'ADMIN_SUSPENDED' && (
                          <button
                            type="button"
                            disabled={busy === `ad-${ad.id}`}
                            onClick={() => handleToggleAdStatus(ad)}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-purple-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {ad.status === 'ACTIVE' ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                            <span>{ad.status === 'ACTIVE' ? 'Tạm dừng' : 'Bật lại'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: PRE-BOOKING CONSULTATION CHAT ==================== */}
      {subTab === 'consult_chat' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-sky-600" />
              Hộp thư Tư vấn trước giờ hẹn — Xem ảnh bộ lông &amp; Báo giá ước lượng gỡ rối ({chats.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Admin tự động che/chặn số điện thoại và link ngoài (Facebook, Zalo, http) trong khung chat để đảm bảo minh bạch giao dịch trên sàn.
            </p>
          </div>

          {chats.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">
              Chưa có khách gửi ảnh bộ lông nhờ tư vấn trước giờ hẹn.
            </p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.id}
                data-testid={`spa-chat-card-${chat.id}`}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-black text-slate-900 dark:text-white text-sm">
                      Khách: {chat.customerName} • Bé {chat.petName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Báo giá ước lượng gỡ rối hiện tại:{' '}
                      <strong data-testid={`spa-chat-quote-val-${chat.id}`} className="text-orange-600">
                        {chat.estimatedDetangleFee > 0 ? formatCurrency(chat.estimatedDetangleFee) : 'Chưa báo giá'}
                      </strong>
                      {chat.violationsCount > 0 && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                          Đã chặn {chat.violationsCount} lần lọt SĐT/Link
                        </span>
                      )}
                    </p>
                  </div>
                  {chat.coatPhotoUrl && (
                    <a
                      href={chat.coatPhotoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <img src={chat.coatPhotoUrl} alt="Ảnh bộ lông khách gửi" className="w-12 h-12 rounded-lg object-cover" />
                      <span className="text-[11px] font-bold text-sky-600 pr-2">Ảnh lông khách gửi</span>
                    </a>
                  )}
                </div>

                {/* Messages */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {(chat.messages || []).map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded-xl border ${
                        m.senderRole === 'spa_owner'
                          ? 'bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800 ml-6'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                        <strong className="text-slate-700 dark:text-slate-200">{m.senderName}</strong>
                        <span>{m.at}</span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-100">{m.maskedText}</p>
                      {m.quoteAmount > 0 && (
                        <p className="text-[11px] font-black text-emerald-600 mt-1">
                          💰 Báo giá ước lượng gỡ rối lông: {formatCurrency(m.quoteAmount)}
                        </p>
                      )}
                      {m.rawBlocked && (
                        <p className="text-[10.5px] font-bold text-rose-600 mt-1 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          Admin đã tự động ẩn: {(m.blockedReasons || []).join(', ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Spa Reply + Detangling Quote Form */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <input
                    type="text"
                    data-testid={`spa-chat-reply-input-${chat.id}`}
                    value={chatReplies[chat.id] || ''}
                    onChange={(e) => setChatReplies((prev) => ({ ...prev, [chat.id]: e.target.value }))}
                    placeholder="Nhập tư vấn cho khách (tự động chặn SĐT/link ngoài)..."
                    className="sm:col-span-6 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
                  />
                  <input
                    type="number"
                    step="10000"
                    data-testid={`spa-chat-quote-input-${chat.id}`}
                    value={chatQuotes[chat.id] || ''}
                    onChange={(e) => setChatQuotes((prev) => ({ ...prev, [chat.id]: e.target.value }))}
                    placeholder="Ước lượng gỡ rối (₫)"
                    className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold text-orange-600"
                  />
                  <button
                    type="button"
                    data-testid={`spa-chat-reply-btn-${chat.id}`}
                    disabled={busy === `chat-${chat.id}`}
                    onClick={() => handleReplyConsultChat(chat)}
                    className="sm:col-span-3 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Gửi tư vấn &amp; Báo giá
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 3: VERIFIED REVIEWS, PIN PORTFOLIO & REPORT SPAM ==================== */}
      {subTab === 'reviews' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-500" />
              Đánh giá Đã xác thực Check-out — Phản hồi, Ghim ảnh tác phẩm đẹp &amp; Báo cáo đánh giá rác ({reviews.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Chỉ khách hàng đã hoàn tất Check-out mới gửi được đánh giá. Bạn có thể ghim ảnh thành phẩm đẹp lên đầu trang Spa hoặc báo cáo đánh giá rác/đối thủ chơi xấu để Admin phân xử.
            </p>
          </div>

          {reviews.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">Chưa có đánh giá Check-out nào.</p>
          ) : (
            reviews.map((rev) => {
              const repMeta = REVIEW_REPORT_STATUS_META[rev.reportStatus] || REVIEW_REPORT_STATUS_META.NONE;
              return (
                <div
                  key={rev.id}
                  data-testid={`spa-rev-card-${rev.id}`}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    rev.isPinnedPortfolio
                      ? 'border-amber-400 bg-amber-50/40 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-slate-900 dark:text-white">
                        {rev.customerName} (Bé {rev.petName} • Ca {rev.bookingCode})
                      </span>
                      <span className="text-amber-500 font-black">{'★'.repeat(rev.rating)} ({rev.rating}/5)</span>
                      {rev.isPinnedPortfolio && (
                        <span
                          data-testid={`spa-rev-pinned-badge-${rev.id}`}
                          className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black inline-flex items-center gap-1"
                        >
                          <Pin className="w-3 h-3" /> Đang ghim đầu trang
                        </span>
                      )}
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${repMeta.cls}`}>
                      {repMeta.label}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    {rev.photoUrl && (
                      <img
                        src={rev.photoUrl}
                        alt={`Tác phẩm bé ${rev.petName}`}
                        className="w-24 h-24 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="flex-1 space-y-2">
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">"{rev.comment}"</p>
                      {rev.spaReply && (
                        <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 text-[11px]">
                          <strong className="text-purple-800 dark:text-purple-200">Phản hồi từ Spa ({rev.spaRepliedAt}):</strong>{' '}
                          {rev.spaReply}
                        </div>
                      )}
                      {rev.adminDecisionNote && (
                        <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                          Phán quyết Admin ({rev.adminResolvedAt}): {rev.adminDecisionNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Spa Actions: Reply, Pin Artwork, Report Spam */}
                  <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <input
                      type="text"
                      data-testid={`spa-rev-reply-input-${rev.id}`}
                      value={revReplies[rev.id] || ''}
                      onChange={(e) => setRevReplies((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                      placeholder="Nhập phản hồi cảm ơn / giải đáp khách hàng..."
                      className="flex-1 min-w-[180px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                    <button
                      type="button"
                      data-testid={`spa-rev-reply-btn-${rev.id}`}
                      disabled={busy === `rev-REPLY-${rev.id}`}
                      onClick={() => handleSpaReviewAction(rev, 'REPLY')}
                      className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer"
                    >
                      Phản hồi
                    </button>
                    <button
                      type="button"
                      data-testid={`spa-rev-pin-btn-${rev.id}`}
                      disabled={busy === `rev-TOGGLE_PIN-${rev.id}`}
                      onClick={() => handleSpaReviewAction(rev, 'TOGGLE_PIN')}
                      className={`px-3 py-1.5 rounded-xl font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        rev.isPinnedPortfolio
                          ? 'bg-amber-500 text-white'
                          : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                      {rev.isPinnedPortfolio ? 'Bỏ ghim' : 'Ghim tác phẩm đầu trang'}
                    </button>
                    {rev.reportStatus === 'NONE' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          data-testid={`spa-rev-report-reason-${rev.id}`}
                          value={revReportReasons[rev.id] || ''}
                          onChange={(e) => setRevReportReasons((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                          placeholder="Lý do báo cáo rác..."
                          className="w-40 rounded-xl border border-rose-300 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px]"
                        />
                        <button
                          type="button"
                          data-testid={`spa-rev-report-btn-${rev.id}`}
                          disabled={busy === `rev-REPORT_SPAM-${rev.id}`}
                          onClick={() => handleSpaReviewAction(rev, 'REPORT_SPAM')}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          Báo cáo rác
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default SpaGrowthReviewsPanel;
