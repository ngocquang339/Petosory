import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  ShieldAlert,
  MessageSquare,
  Star,
  Save,
  CheckCircle2,
  Ban,
  EyeOff,
  Scale,
} from 'lucide-react';
import {
  spaGrowthService,
  AD_STATUS_META,
  REVIEW_REPORT_STATUS_META,
} from '../../services/spaGrowthService';
import { formatCurrency } from '../../utils/helpers';

export const AdminSpaGrowthPanel = ({ onNotify }) => {
  const [growth, setGrowth] = useState(() => spaGrowthService.getStateSync());
  const [minAdBudget, setMinAdBudget] = useState('100000');
  const [minCpcBid, setMinCpcBid] = useState('1500');
  const [maxCpcBid, setMaxCpcBid] = useState('25000');
  const [fraudWindowSec, setFraudWindowSec] = useState('300');
  const [proximityWeight, setProximityWeight] = useState('0.6');
  const [requireCheckout, setRequireCheckout] = useState(true);
  const [blockOffplatform, setBlockOffplatform] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadData = async () => {
    const data = await spaGrowthService.getState({ lat: 21.0168, lng: 105.8235 });
    setGrowth(data);
    if (data?.config) {
      setMinAdBudget(String(data.config.minAdBudget ?? 100000));
      setMinCpcBid(String(data.config.minCpcBid ?? 1500));
      setMaxCpcBid(String(data.config.maxCpcBid ?? 25000));
      setFraudWindowSec(String(data.config.fraudWindowSec ?? 300));
      setProximityWeight(String(data.config.proximityWeight ?? 0.6));
      setRequireCheckout(data.config.requireCheckoutForReview !== false);
      setBlockOffplatform(data.config.blockOffplatformChat !== false);
    }
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('petosory:spa-growth-updated', handler);
    return () => window.removeEventListener('petosory:spa-growth-updated', handler);
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await spaGrowthService.adminUpdateGrowthConfig({
        minAdBudget: Number(minAdBudget),
        minCpcBid: Number(minCpcBid),
        maxCpcBid: Number(maxCpcBid),
        fraudWindowSec: Number(fraudWindowSec),
        proximityWeight: Number(proximityWeight),
        requireCheckoutForReview: requireCheckout,
        blockOffplatformChat: blockOffplatform,
      });
      await loadData();
      onNotify?.('success', 'Đã lưu cấu hình đấu thầu Bản đồ, chống click ảo, bộ lọc chat & khóa đánh giá sau Check-out!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAdSuspend = async (ad) => {
    const next = ad.status === 'ADMIN_SUSPENDED' ? 'ACTIVE' : 'ADMIN_SUSPENDED';
    setBusyId(`ad-${ad.id}`);
    try {
      await spaGrowthService.updateAdStatus(ad.id, {
        status: next,
        adminNote: next === 'ADMIN_SUSPENDED' ? 'Admin tạm đình chỉ kiểm tra chất lượng quảng cáo' : 'Admin mở lại phân phối',
      });
      await loadData();
      onNotify?.('info', `Đã chuyển quảng cáo ${ad.id} sang trạng thái ${next}.`);
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật chiến dịch.');
    } finally {
      setBusyId('');
    }
  };

  const handleResolveReview = async (rev, decision) => {
    setBusyId(`rev-${rev.id}-${decision}`);
    try {
      await spaGrowthService.adminResolveReviewReport(rev.id, { decision });
      await loadData();
      onNotify?.(
        'success',
        decision === 'REMOVE_REVIEW'
          ? `Đã gỡ ẩn đánh giá vi phạm/rác ${rev.id} khỏi trang Spa công khai!`
          : `Đã giữ nguyên đánh giá hợp lệ ${rev.id}.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể phân xử báo cáo đánh giá.');
    } finally {
      setBusyId('');
    }
  };

  const ads = growth.hyperlocalAds || [];
  const rankedAds = growth.rankedAds || [];
  const clickLogs = growth.adClickLogs || [];
  const chatAuditLogs = growth.chatAuditLogs || [];
  const reviews = growth.verifiedReviews || [];
  const totalFraudBlocked = ads.reduce((s, a) => s + (Number(a.blockedFraudClicks) || 0), 0);
  const reportedCount = reviews.filter((r) => r.reportStatus === 'REPORTED').length;

  return (
    <div className="space-y-5 text-xs">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Quảng cáo Map đang chạy</span>
          <p className="text-2xl font-black text-purple-600 mt-1 tabular-nums">{rankedAds.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Click ảo đã chặn (Anti-Fraud)</span>
          <p data-testid="admin-growth-fraud-count" className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
            {totalFraudBlocked}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Lần chặn SĐT / Link ngoài Chat</span>
          <p data-testid="admin-growth-chat-leak-count" className="text-2xl font-black text-amber-600 mt-1 tabular-nums">
            {chatAuditLogs.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Báo cáo gỡ Đánh giá chờ xử</span>
          <p className="text-2xl font-black text-sky-600 mt-1 tabular-nums">{reportedCount}</p>
        </div>
      </div>

      {/* Policy Config */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Thuật toán Đấu thầu Bản đồ, Chống Click ảo &amp; Bảo vệ Sàn (Chat + Review)
          </h3>
          <button
            type="submit"
            data-testid="admin-growth-cfg-save"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-rose-600 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Lưu quy tắc điều phối
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
          <label className="space-y-1">
            <span className="font-bold text-slate-500">Ngân sách tối thiểu (₫)</span>
            <input
              type="number"
              value={minAdBudget}
              onChange={(e) => setMinAdBudget(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-500">CPC tối thiểu (₫)</span>
            <input
              type="number"
              value={minCpcBid}
              onChange={(e) => setMinCpcBid(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-500">CPC trần (₫)</span>
            <input
              type="number"
              value={maxCpcBid}
              onChange={(e) => setMaxCpcBid(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-500">Cửa sổ chống click ảo (giây)</span>
            <input
              type="number"
              data-testid="admin-growth-fraud-window"
              value={fraudWindowSec}
              onChange={(e) => setFraudWindowSec(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-500">Trọng số khoảng cách Map</span>
            <input
              type="number"
              step="0.1"
              value={proximityWeight}
              onChange={(e) => setProximityWeight(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-5 pt-1 font-bold text-slate-700 dark:text-slate-200">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={blockOffplatform}
              onChange={(e) => setBlockOffplatform(e.target.checked)}
              className="rounded text-rose-600"
            />
            <span>Tự động chặn/ẩn SĐT &amp; link ngoài trong Chat tư vấn trước giờ hẹn</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requireCheckout}
              onChange={(e) => setRequireCheckout(e.target.checked)}
              className="rounded text-rose-600"
            />
            <span>Khóa cứng: Chỉ lịch hẹn đã hoàn tất Check-out mới được viết Đánh giá</span>
          </label>
        </div>
      </form>

      {/* 1. Hyper-local Map Ads Auction & Anti-Fraud Click Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          data-testid="admin-growth-ads-table"
          className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Megaphone className="w-4 h-4 text-purple-600" />
            Phân phối Đấu thầu Quảng cáo Bản đồ theo Bán kính ({ads.length})
          </h3>
          {ads.map((ad) => {
            const st = AD_STATUS_META[ad.status] || AD_STATUS_META.ACTIVE;
            const rankEntry = rankedAds.find((r) => r.id === ad.id);
            return (
              <div
                key={ad.id}
                data-testid={`admin-ad-row-${ad.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black text-slate-900 dark:text-white">
                    {ad.spaName} (Bán kính {ad.radiusKm}km • CPC {formatCurrency(ad.cpcBid)})
                  </span>
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>{st.label}</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Ngân sách: {formatCurrency(ad.spentBudget)} / {formatCurrency(ad.totalBudget)} • Click thật:{' '}
                  <strong className="text-emerald-600">{ad.validClicks}</strong> • Click ảo bị chặn:{' '}
                  <strong className="text-rose-600">{ad.blockedFraudClicks}</strong>
                  {rankEntry && (
                    <>
                      {' '}
                      • Điểm đấu thầu Bản đồ: <strong className="text-purple-600">{rankEntry.rankScore}</strong>
                    </>
                  )}
                </p>
                <button
                  type="button"
                  data-testid={`admin-ad-suspend-${ad.id}`}
                  disabled={busyId === `ad-${ad.id}`}
                  onClick={() => handleToggleAdSuspend(ad)}
                  className={`px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer ${
                    ad.status === 'ADMIN_SUSPENDED' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  }`}
                >
                  {ad.status === 'ADMIN_SUSPENDED' ? <CheckCircle2 className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                  {ad.status === 'ADMIN_SUSPENDED' ? 'Mở lại phân phối' : 'Đình chỉ quảng cáo'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Anti-Fraud Click Log */}
        <div
          data-testid="admin-growth-fraud-logs"
          className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-2.5 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            Nhật ký Chống Click Ảo ({clickLogs.length})
          </h3>
          {clickLogs.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">Chưa phát sinh lượt click quảng cáo mới.</p>
          ) : (
            clickLogs.slice(0, 8).map((l) => (
              <div
                key={l.id}
                data-testid={`admin-click-log-${l.id}`}
                className={`p-2.5 rounded-xl border text-[11px] ${
                  l.isFraud
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 text-rose-800 dark:text-rose-200'
                    : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 text-slate-700 dark:text-slate-200'
                }`}
              >
                <p className="font-black">
                  [{l.at}] {l.isFraud ? '🚫 CHẶN CLICK ẢO (0₫)' : `✓ Click hợp lệ (-${formatCurrency(l.cpcCharged)})`}
                </p>
                <p className="text-[10.5px]">
                  {l.clickerKey} • Cách {l.distanceKm}km {l.fraudReason ? `— ${l.fraudReason}` : ''}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 2. Chat Anti-Leak Audit Log */}
      <div
        data-testid="admin-chat-leak-audit"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-2.5 shadow-xs"
      >
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4 text-amber-500" />
          Nhật ký Chặn Tự động SĐT / Link ngoài trong Chat Tư vấn ({chatAuditLogs.length})
        </h3>
        {chatAuditLogs.length === 0 ? (
          <p className="text-slate-400 py-4 text-center">Chưa phát hiện hành vi gửi SĐT / link ngoài lách phí sàn.</p>
        ) : (
          chatAuditLogs.map((al) => (
            <div
              key={al.id}
              data-testid={`admin-chat-leak-${al.id}`}
              className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-[11px]"
            >
              <p className="font-black text-amber-900 dark:text-amber-200">
                [{al.at}] {al.senderName} ({al.senderRole}) tại {al.spaName} — {(al.blockedReasons || []).join('; ')}
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">Nội dung sau khi che: "{al.maskedPreview}"</p>
            </div>
          ))
        )}
      </div>

      {/* 3. Reported Reviews Arbitration */}
      <div
        data-testid="admin-review-moderation"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
      >
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
          <Star className="w-4 h-4 text-sky-600" />
          Phân xử Báo cáo Gỡ Đánh giá Spa (Chống đánh giá rác &amp; đối thủ chơi xấu) ({reviews.length})
        </h3>
        {reviews.length === 0 ? (
          <p className="text-slate-400 py-5 text-center">Chưa có đánh giá Check-out nào trên hệ thống.</p>
        ) : (
          reviews.map((rev) => {
            const repMeta = REVIEW_REPORT_STATUS_META[rev.reportStatus] || REVIEW_REPORT_STATUS_META.NONE;
            return (
              <div
                key={rev.id}
                data-testid={`admin-rev-row-${rev.id}`}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black text-slate-900 dark:text-white">
                    {rev.spaName} • Khách: {rev.customerName} (Ca {rev.bookingCode} • {'★'.repeat(rev.rating)})
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${repMeta.cls}`}>
                    {repMeta.label}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-200">"{rev.comment}"</p>
                {rev.reportReason && (
                  <p className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-800 dark:text-rose-200 font-bold text-[11px]">
                    Lý do Spa báo cáo ({rev.reportedAt}): {rev.reportReason}
                  </p>
                )}
                {rev.adminDecisionNote ? (
                  <p
                    data-testid={`admin-rev-decision-${rev.id}`}
                    className="p-2 rounded-lg bg-sky-50 dark:bg-sky-950/30 text-sky-800 dark:text-sky-200 font-black flex items-center gap-1.5"
                  >
                    <Scale className="w-4 h-4 shrink-0" />
                    Phán quyết Admin ({rev.adminResolvedAt}): {rev.adminDecisionNote}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      data-testid={`admin-rev-keep-${rev.id}`}
                      disabled={busyId === `rev-${rev.id}-KEEP_REVIEW`}
                      onClick={() => handleResolveReview(rev, 'KEEP_REVIEW')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Giữ nguyên đánh giá (Hợp lệ)
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-rev-remove-${rev.id}`}
                      disabled={busyId === `rev-${rev.id}-REMOVE_REVIEW`}
                      onClick={() => handleResolveReview(rev, 'REMOVE_REVIEW')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      Gỡ ẩn đánh giá (Rác / Chơi xấu)
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default AdminSpaGrowthPanel;
