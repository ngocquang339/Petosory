import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  MessageSquare,
  Star,
  Megaphone,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
  FileText,
  Users,
  Save,
  Tag,
} from 'lucide-react';
import {
  crmService,
  DEFAULT_CRM_CONFIG,
  CRM_SEGMENTS,
  maskCustomerPii,
} from '@/features/spa/services/crmService';
import { formatCurrency } from '@/shared/utils/helpers';

const BLOCKED_TYPE_LABELS = {
  PHONE_NUMBER: 'Số điện thoại',
  BANK_ACCOUNT: 'Số tài khoản ngân hàng',
  EXTERNAL_LINK: 'Link web / MXH ngoài sàn',
};

const MODERATION_BADGES = {
  VISIBLE: {
    label: 'Đang hiển thị',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  REPORTED: {
    label: 'Shop báo cáo — Chờ Admin xử lý',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
  KEPT_BY_ADMIN: {
    label: 'Admin giữ nguyên',
    cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  },
  HIDDEN_BY_ADMIN: {
    label: 'Đã ẩn / Gỡ bỏ bởi Admin',
    cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600',
  },
};

const segmentLabel = (id) =>
  CRM_SEGMENTS.find((s) => s.id === id)?.label || id || 'Tất cả khách';

export const AdminCrmGovernance = ({
  shopProfiles = [],
  onCrmUpdated,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState('chat_archive'); // 'chat_archive' | 'reviews' | 'broadcasts'
  const [crmState, setCrmState] = useState(() => crmService.getStateSync());
  const [loading, setLoading] = useState(false);

  // Admin CRM Config form state
  const [cfgForm, setCfgForm] = useState(() => ({
    ...DEFAULT_CRM_CONFIG,
    ...(crmService.getStateSync()?.config || {}),
  }));
  const [savingConfig, setSavingConfig] = useState(false);

  // Archive filters
  const [onlyViolations, setOnlyViolations] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState('');

  // Review moderation note per reviewId
  const [reviewNotes, setReviewNotes] = useState({});
  const [moderatingId, setModeratingId] = useState(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await crmService.getState();
      if (data) {
        setCrmState(data);
        setCfgForm({ ...DEFAULT_CRM_CONFIG, ...(data.config || {}) });
        if (typeof onCrmUpdated === 'function') onCrmUpdated(data);
      }
    } finally {
      setLoading(false);
    }
  }, [onCrmUpdated]);

  useEffect(() => {
    loadState();
    const onRefresh = () => loadState();
    window.addEventListener('petosory:crm-updated', onRefresh);
    return () => window.removeEventListener('petosory:crm-updated', onRefresh);
  }, [loadState]);

  const config = crmState?.config || DEFAULT_CRM_CONFIG;
  const threads = useMemo(() => crmState?.threads || [], [crmState]);
  const messages = useMemo(() => crmState?.messages || [], [crmState]);
  const reviews = useMemo(() => crmState?.reviews || [], [crmState]);
  const customers = useMemo(() => crmState?.customers || [], [crmState]);
  const broadcasts = useMemo(() => crmState?.broadcasts || [], [crmState]);
  const weeklyBroadcastCountByShop = useMemo(
    () => crmState?.weeklyBroadcastCountByShop || {},
    [crmState]
  );

  const threadById = useMemo(() => {
    const map = new Map();
    threads.forEach((t) => map.set(t.id, t));
    return map;
  }, [threads]);

  const filteredMessagesCount = useMemo(
    () => messages.filter((m) => m.wasFiltered).length,
    [messages]
  );

  const reportedReviewsCount = useMemo(
    () => reviews.filter((r) => r.moderationStatus === 'REPORTED').length,
    [reviews]
  );

  const displayedMessages = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    return [...messages]
      .reverse()
      .filter((m) => {
        if (onlyViolations && !m.wasFiltered) return false;
        if (!q) return true;
        const thread = threadById.get(m.threadId);
        const hay = [
          m.senderName,
          m.textSanitized,
          m.textRawArchive,
          thread?.shopName,
          thread?.customerName,
          thread?.customerEmail,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
  }, [messages, onlyViolations, archiveQuery, threadById]);

  const sortedReviews = useMemo(() => {
    const rank = { REPORTED: 0, VISIBLE: 1, KEPT_BY_ADMIN: 2, HIDDEN_BY_ADMIN: 3 };
    return [...reviews].sort(
      (a, b) => (rank[a.moderationStatus] ?? 9) - (rank[b.moderationStatus] ?? 9)
    );
  }, [reviews]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await crmService.updateCrmConfig({
        blockPhoneNumbers: Boolean(cfgForm.blockPhoneNumbers),
        blockBankAccounts: Boolean(cfgForm.blockBankAccounts),
        blockExternalLinks: Boolean(cfgForm.blockExternalLinks),
        maskCompletedOrderPii: Boolean(cfgForm.maskCompletedOrderPii),
        maxBroadcastsPerWeek: Math.max(1, Math.min(10, Number(cfgForm.maxBroadcastsPerWeek) || 2)),
      });
      await loadState();
      onNotify?.('success', 'Đã lưu cấu hình lọc chống lách sàn, ẩn PII và hạn mức Broadcast!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật cấu hình CRM.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleModerateReview = async (reviewId, decision) => {
    setModeratingId(reviewId);
    try {
      await crmService.moderateReview(reviewId, {
        decision,
        adminNote: (reviewNotes[reviewId] || '').trim(),
      });
      await loadState();
      onNotify?.(
        'success',
        decision === 'HIDE'
          ? 'Đã ẩn/gỡ bỏ đánh giá vi phạm khỏi trang sản phẩm công khai!'
          : 'Đã quyết định giữ nguyên đánh giá theo chính sách cộng đồng.'
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể xử lý kiểm duyệt đánh giá.');
    } finally {
      setModeratingId(null);
    }
  };

  const shopsList = useMemo(() => {
    if (shopProfiles.length > 0) return shopProfiles;
    return [{ id: 'shop-flagship', shopName: 'Petosory Flagship Store' }];
  }, [shopProfiles]);

  return (
    <div className="space-y-5" data-testid="admin-crm-governance">
      {/* KPI Header Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tin nhắn bị lọc vi phạm
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
              {filteredMessagesCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              / {messages.length} tin lưu trữ
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Đánh giá chờ kiểm duyệt
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
              {reportedReviewsCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              / {reviews.length} đánh giá
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Hạn mức Broadcast / tuần
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
              {config.maxBroadcastsPerWeek}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              tin/shop ({broadcasts.length} đã gửi)
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Bảo mật PII sau hoàn đơn
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                config.maskCompletedOrderPii
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              {config.maskCompletedOrderPii ? 'Đang che SĐT/Địa chỉ' : 'Đang tắt che PII'}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: 'chat_archive',
              label: '1. Lọc Chat & Lưu bằng chứng',
              icon: ShieldAlert,
              badge: filteredMessagesCount,
              badgeCls: 'bg-rose-600 text-white',
            },
            {
              id: 'reviews',
              label: '2. Kiểm duyệt Đánh giá bị báo cáo',
              icon: Star,
              badge: reportedReviewsCount,
              badgeCls: 'bg-amber-500 text-white',
            },
            {
              id: 'broadcasts',
              label: '3. Giám sát Broadcast & Bảo mật PII',
              icon: Megaphone,
              badge: broadcasts.length,
              badgeCls: 'bg-indigo-600 text-white',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`admin-crm-sub-${tab.id}`}
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : tab.badgeCls
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* ================= SUB-TAB 1: ANTI-LEAK FILTER CONFIG & RAW CHAT EVIDENCE ARCHIVE ================= */}
      {subTab === 'chat_archive' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Admin Filter & Security Policy Config */}
          <form
            onSubmit={handleSaveConfig}
            className="xl:col-span-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 h-fit"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Chính sách Chống lách sàn & Bảo mật
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tự động che thông tin giao dịch ngoài sàn trong Live Chat, ẩn PII và chống spam Broadcast.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
              {[
                {
                  key: 'blockPhoneNumbers',
                  testId: 'admin-crm-block-phone',
                  title: 'Tự động che Số điện thoại',
                  desc: 'Ngăn Shop/Khách trao đổi SĐT để chốt đơn ngoài sàn.',
                },
                {
                  key: 'blockBankAccounts',
                  testId: 'admin-crm-block-bank',
                  title: 'Tự động che Số tài khoản ngân hàng',
                  desc: 'Chặn số STK chuyển khoản trực tiếp không qua Escrow.',
                },
                {
                  key: 'blockExternalLinks',
                  testId: 'admin-crm-block-links',
                  title: 'Chặn Liên kết web / MXH ngoài',
                  desc: 'Chặn link Zalo, Facebook, Shopee, Lazada, URL bên ngoài.',
                },
                {
                  key: 'maskCompletedOrderPii',
                  testId: 'admin-crm-mask-pii',
                  title: 'Ẩn SĐT & địa chỉ sau khi hoàn đơn',
                  desc: 'Shop chỉ thấy SĐT/địa chỉ đã che trong danh sách CRM.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 cursor-pointer hover:border-rose-300 dark:hover:border-rose-700 transition-colors"
                >
                  <input
                    type="checkbox"
                    data-testid={item.testId}
                    checked={Boolean(cfgForm[item.key])}
                    onChange={(e) =>
                      setCfgForm((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="mt-0.5 w-4 h-4 rounded accent-rose-600 cursor-pointer"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.desc}
                    </div>
                  </div>
                </label>
              ))}

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-1.5">
                <label
                  htmlFor="admin-crm-max-bc-input"
                  className="block text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  Giới hạn Chat Broadcast tối đa / tuần / Shop
                </label>
                <input
                  id="admin-crm-max-bc-input"
                  type="number"
                  min={1}
                  max={10}
                  data-testid="admin-crm-max-bc"
                  value={cfgForm.maxBroadcastsPerWeek}
                  onChange={(e) =>
                    setCfgForm((prev) => ({
                      ...prev,
                      maxBroadcastsPerWeek: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mặc định 2 tin/tuần để chống làm phiền khách hàng (HTTP 429 khi vượt ngưỡng).
                </p>
              </div>
            </div>

            <button
              type="submit"
              data-testid="admin-crm-config-save-btn"
              disabled={savingConfig}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'Đang lưu...' : 'Lưu chính sách Bảo mật CRM'}</span>
            </button>
          </form>

          {/* Right: Raw Chat Evidence Archive for Dispute Resolution */}
          <div className="xl:col-span-8 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-rose-500" />
                  Kho lưu trữ Lịch sử Chat (Bằng chứng phân xử tranh chấp)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chỉ Quản trị viên xem được bản gốc chưa che để đối chiếu bằng chứng khi phân xử tranh chấp.
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-900 px-3 py-2 rounded-xl cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  data-testid="admin-crm-filter-violations"
                  checked={onlyViolations}
                  onChange={(e) => setOnlyViolations(e.target.checked)}
                  className="w-3.5 h-3.5 accent-rose-600 cursor-pointer"
                />
                <span>Chỉ xem tin bị lọc vi phạm ({filteredMessagesCount})</span>
              </label>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                placeholder="Tìm theo tên khách, Shop, nội dung chat hoặc bằng chứng gốc..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1" data-testid="admin-crm-archive-list">
              {displayedMessages.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  Không có tin nhắn phù hợp trong kho lưu trữ.
                </div>
              ) : (
                displayedMessages.map((m) => {
                  const thread = threadById.get(m.threadId);
                  return (
                    <div
                      key={m.id}
                      data-testid={`admin-archive-msg-${m.id}`}
                      className={`p-3.5 rounded-xl border space-y-2 ${
                        m.wasFiltered
                          ? 'border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {m.senderName}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                            {m.senderRole}
                          </span>
                          {thread && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Luồng: {thread.shopName} ↔ {thread.customerName}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">{m.createdAt}</span>
                      </div>

                      {m.wasFiltered && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                            <AlertTriangle className="w-3 h-3" />
                            ĐÃ TỰ ĐỘNG LỌC CHỐNG LÁCH SÀN
                          </span>
                          {(m.blockedTypes || []).map((bt) => (
                            <span
                              key={bt}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                            >
                              {BLOCKED_TYPE_LABELS[bt] || bt}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                            <EyeOff className="w-3 h-3" />
                            Hiển thị tới Khách & Shop (Đã che)
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-200 break-words">
                            {m.textSanitized}
                          </p>
                        </div>

                        <div
                          data-testid={`admin-archive-raw-${m.id}`}
                          className={`p-2.5 rounded-lg border ${
                            m.wasFiltered
                              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1 flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            Bản gốc lưu bằng chứng (Chỉ Admin)
                          </div>
                          <p className="text-xs font-mono text-slate-900 dark:text-amber-100 break-words">
                            {m.textRawArchive || m.textSanitized}
                          </p>
                        </div>
                      </div>

                      {(m.productCard || m.voucherCard) && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {m.productCard && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              Thẻ SP: {m.productCard.name} ({formatCurrency(m.productCard.price)})
                            </span>
                          )}
                          {m.voucherCard && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <Tag className="w-3 h-3" />
                              Voucher: {m.voucherCard.code}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: REPORTED REVIEWS MODERATION ================= */}
      {subTab === 'reviews' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500" />
              Kiểm duyệt Đánh giá bị Shop báo cáo vi phạm
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Xem xét đánh giá rác, xúc phạm hoặc nghi vấn đối thủ chơi xấu để quyết định Giữ nguyên hoặc Ẩn/Gỡ bỏ theo chính sách cộng đồng.
            </p>
          </div>

          <div className="space-y-3" data-testid="admin-crm-reviews-list">
            {sortedReviews.map((r) => {
              const badge = MODERATION_BADGES[r.moderationStatus] || MODERATION_BADGES.VISIBLE;
              const isReported = r.moderationStatus === 'REPORTED';
              const isHidden = r.moderationStatus === 'HIDDEN_BY_ADMIN';
              return (
                <div
                  key={r.id}
                  data-testid={`admin-crm-review-${r.id}`}
                  className={`p-4 rounded-xl border space-y-3 ${
                    isReported
                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {r.productName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Khách: <strong>{r.customerName}</strong> ({r.customerEmail}) • Shop: {r.shopName} •{' '}
                        <span className="text-amber-500 font-bold">{'★'.repeat(r.rating)}</span> ({r.rating}/5) • {r.createdAt}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    “{r.comment}”
                  </p>

                  {r.reportReason && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                      <strong>Lý do Shop báo cáo:</strong> {r.reportReason}{' '}
                      <span className="opacity-75">
                        ({r.reportedBy} • {r.reportedAt})
                      </span>
                    </div>
                  )}

                  {r.adminNote && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>
                        <strong>Phán quyết Admin ({r.moderatedBy} • {r.moderatedAt}):</strong> {r.adminNote}
                      </span>
                    </div>
                  )}

                  {/* Admin Decision Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                    <input
                      type="text"
                      data-testid={`admin-rev-note-${r.id}`}
                      value={reviewNotes[r.id] || ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                      }
                      placeholder="Ghi chú phán quyết của Admin (tùy chọn)..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`admin-rev-keep-${r.id}`}
                        disabled={moderatingId === r.id}
                        onClick={() => handleModerateReview(r.id, 'KEEP')}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer disabled:opacity-50"
                      >
                        {isHidden ? 'Khôi phục hiển thị' : 'Giữ nguyên đánh giá'}
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-rev-hide-${r.id}`}
                        disabled={moderatingId === r.id || isHidden}
                        onClick={() => handleModerateReview(r.id, 'HIDE')}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-40"
                      >
                        Ẩn / Gỡ bỏ vi phạm
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: BROADCAST ANTI-SPAM & CUSTOMER PII AUDIT ================= */}
      {subTab === 'broadcasts' && (
        <div className="space-y-5">
          {/* Shop Weekly Quota Tracker */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-indigo-500" />
              Hạn mức Chat Broadcast theo tuần của từng Gian hàng
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {shopsList.map((sp) => {
                const used = Number(weeklyBroadcastCountByShop[sp.id] || 0);
                const max = Number(config.maxBroadcastsPerWeek || 2);
                const pct = Math.min(100, Math.round((used / Math.max(1, max)) * 100));
                const maxed = used >= max;
                return (
                  <div
                    key={sp.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {sp.shopName}
                      </span>
                      <span
                        className={`text-xs font-black tabular-nums ${
                          maxed ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {used} / {max} tin
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          maxed ? 'bg-rose-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {maxed
                        ? 'Đã chạm trần tuần này — hệ thống tự chặn tin spam mới.'
                        : `Còn ${max - used} lượt Broadcast hợp lệ trong tuần.`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Broadcast History Log */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-500" />
              Nhật ký Chiến dịch Chat Broadcast toàn sàn ({broadcasts.length})
            </h3>
            <div className="space-y-2.5" data-testid="admin-crm-broadcast-list">
              {broadcasts.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                  Chưa có chiến dịch Chat Broadcast nào được gửi trong tuần này.
                </div>
              ) : (
                broadcasts.map((bc) => (
                  <div
                    key={bc.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {bc.shopName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {segmentLabel(bc.segmentId)}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          → {bc.recipientCount} khách nhận
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">{bc.createdAt}</span>
                    </div>
                    {bc.title && (
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {bc.title}
                      </div>
                    )}
                    <p className="text-xs text-slate-700 dark:text-slate-200">
                      {bc.messageSanitized || bc.message}
                    </p>
                    {(bc.voucherCard?.code || bc.voucherCode) && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 rounded-md">
                        <Tag className="w-3 h-3" />
                        Đính kèm Voucher: {bc.voucherCard?.code || bc.voucherCode}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Customer PII Protection Audit */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" />
                Kiểm toán Bảo mật Dữ liệu Khách hàng (PII Masking)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đối chiếu dữ liệu gốc Admin quản lý so với dữ liệu đã che mà Chủ Shop nhìn thấy sau khi đơn hoàn thành.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Khách hàng</th>
                    <th className="py-2 px-3">Dữ liệu gốc (Chỉ Admin)</th>
                    <th className="py-2 px-3">Hiển thị phía Shop Owner</th>
                    <th className="py-2 pl-3 text-right">Tổng chi tiêu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {customers.map((c) => {
                    const shopView = maskCustomerPii(c, Boolean(config.maskCompletedOrderPii));
                    return (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-slate-900 dark:text-white">{c.fullName}</div>
                          <div className="text-[11px] text-slate-500">{c.petSummary}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                          <div>{c.phone}</div>
                          <div className="text-slate-500 truncate max-w-[240px]">{c.address}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[11px]">
                          <div className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                            <Lock className="w-3 h-3" />
                            <span>{shopView.phone}</span>
                          </div>
                          <div className="text-slate-500 truncate max-w-[240px]">
                            {shopView.address}
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(c.totalSpent)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCrmGovernance;
