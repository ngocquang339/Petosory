import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Headphones,
  Clock,
  Star,
  Send,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  HELPDESK_CATEGORIES,
  HELPDESK_CATEGORY_MAP,
  trustLegalHelpdeskService,
} from '../../services/trustLegalHelpdeskService';

export const AdminPlatformHelpdeskPanel = ({ onNotify, onOpenCountChange }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const [catFilter, setCatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [statusDrafts, setStatusDrafts] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trustLegalHelpdeskService.getAdminHelpdeskOverview();
      setData(res);
      onOpenCountChange?.((res?.metrics?.openCount || 0) + (res?.metrics?.inProgressCount || 0));
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải danh sách CSKH cấp sàn');
    } finally {
      setLoading(false);
    }
  }, [onNotify, onOpenCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const tickets = useMemo(() => data?.tickets || [], [data]);
  const metrics = data?.metrics || {};

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (catFilter !== 'ALL' && t.category !== catFilter) return false;
      if (statusFilter === 'OPEN' && !['OPEN', 'IN_PROGRESS'].includes(t.status)) return false;
      if (statusFilter === 'RESOLVED' && !['RESOLVED', 'CLOSED'].includes(t.status)) return false;
      return true;
    });
  }, [tickets, catFilter, statusFilter]);

  const handleRespond = async (tk) => {
    const reply = (replyDrafts[tk.id] || '').trim();
    if (reply.length < 5) {
      onNotify?.('error', 'Vui lòng nhập phản hồi hỗ trợ tối thiểu 5 ký tự.');
      return;
    }
    setBusyId(tk.id);
    try {
      const res = await trustLegalHelpdeskService.respondHelpdeskTicket(tk.id, {
        adminReply: reply,
        status: statusDrafts[tk.id] || 'RESOLVED',
      });
      setData({ tickets: res.tickets, metrics: res.metrics });
      onOpenCountChange?.((res?.metrics?.openCount || 0) + (res?.metrics?.inProgressCount || 0));
      setReplyDrafts((p) => ({ ...p, [tk.id]: '' }));
      onNotify?.('success', `Đã phản hồi & cập nhật phiếu hỗ trợ ${tk.ticketCode}!`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể phản hồi phiếu hỗ trợ');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="admin-platform-helpdesk-panel">
      {/* Header & 4 SLA / CSAT KPIs */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Headphones className="w-5 h-5 text-sky-500 shrink-0" />
              Trung tâm CSKH Cấp sàn (Platform Helpdesk — Lỗi App, OTP, Thanh toán, Mã lỗi &amp; Góp ý)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tiếp nhận, phân loại yêu cầu kỹ thuật &amp; tài khoản của Customer từ trang /help, đo lường thời gian phản hồi đầu tiên (SLA) và điểm hài lòng sau hỗ trợ (CSAT).
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Làm mới
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Phiếu chờ xử lý</div>
            <div className="text-lg font-black text-rose-900 dark:text-rose-100 mt-1" data-testid="admin-helpdesk-open-count">
              {(metrics.openCount || 0) + (metrics.inProgressCount || 0)}
            </div>
            <div className="text-[11px] text-rose-700/80">Đã giải quyết: {metrics.resolvedCount || 0}/{metrics.totalTickets || 0}</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60">
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Thời gian phản hồi TB
            </div>
            <div className="text-lg font-black text-sky-900 dark:text-sky-100 mt-1" data-testid="admin-helpdesk-avg-resp">
              {metrics.avgResponseMinutes || 0} phút
            </div>
            <div className="text-[11px] text-sky-700/80">Đạt SLA (&le;{metrics.slaTargetMinutes || 30}p): {metrics.slaOnTimePct ?? 100}%</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <Star className="w-3.5 h-3.5" /> Điểm hài lòng (CSAT)
            </div>
            <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1" data-testid="admin-helpdesk-csat-score">
              {metrics.avgCsatScore || 0} / 5.0 ★
            </div>
            <div className="text-[11px] text-amber-700/80">Hài lòng (&ge;4★): {metrics.csatSatisfiedPct || 0}% ({metrics.ratedCount || 0} đánh giá)</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-bold text-slate-500">Phân loại nổi bật</div>
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mt-1 space-y-0.5">
              {(metrics.byCategory || [])
                .filter((c) => c.count > 0)
                .slice(0, 3)
                .map((c) => (
                  <div key={c.id} className="flex justify-between">
                    <span className="truncate pr-2">{c.label}</span>
                    <span className="font-black">{c.count}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Ticket Queue */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[{ id: 'ALL', label: 'Tất cả nhóm sự cố' }, ...HELPDESK_CATEGORIES].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                  catFilter === c.id
                    ? 'bg-slate-900 text-white dark:bg-rose-600'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'OPEN', label: 'Chờ xử lý' },
              { id: 'RESOLVED', label: 'Đã xong' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  statusFilter === st.id
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-slate-500 font-bold">Đang tải phiếu hỗ trợ khách hàng...</div>
        ) : (
          <div className="space-y-3">
            {filteredTickets.map((tk) => {
              const cat = HELPDESK_CATEGORY_MAP[tk.category] || { label: tk.category };
              const isResolved = tk.status === 'RESOLVED' || tk.status === 'CLOSED';
              return (
                <div
                  key={tk.id}
                  data-testid={`admin-helpdesk-ticket-${tk.id}`}
                  data-ticket-status={tk.status}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    !isResolved
                      ? 'border-sky-200 dark:border-sky-800/70 bg-sky-50/25 dark:bg-sky-950/15'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-sky-700 dark:text-sky-300">{tk.ticketCode}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-[10px] font-black">
                        {cat.label}
                      </span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{tk.subject}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {tk.firstResponseMinutes && (
                        <span className="text-[10px] font-bold text-slate-500">
                          Phản hồi: {tk.firstResponseMinutes} phút
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          isResolved
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                        }`}
                      >
                        {tk.status}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Khách hàng: <strong className="text-slate-800 dark:text-slate-200">{tk.userName}</strong> ({tk.userEmail})
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{tk.description}</p>

                  {tk.adminReply && (
                    <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-[11px] text-emerald-900 dark:text-emerald-200">
                      <div className="font-extrabold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Phản hồi CSKH ({tk.assignedTo || 'Admin'}):
                      </div>
                      <p className="mt-0.5">{tk.adminReply}</p>
                    </div>
                  )}

                  {tk.csatScore && (
                    <div
                      data-testid={`admin-helpdesk-csat-${tk.id}`}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 font-bold text-[11px]"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>Khách đánh giá CSAT: {tk.csatScore}/5 ★</span>
                      {tk.csatComment && <span className="font-normal">— &ldquo;{tk.csatComment}&rdquo;</span>}
                    </div>
                  )}

                  {!isResolved && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                      <input
                        type="text"
                        data-testid={`admin-helpdesk-reply-input-${tk.id}`}
                        value={replyDrafts[tk.id] || ''}
                        onChange={(e) => setReplyDrafts((p) => ({ ...p, [tk.id]: e.target.value }))}
                        placeholder="Nhập hướng dẫn giải quyết cho khách hàng..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      />
                      <select
                        value={statusDrafts[tk.id] || 'RESOLVED'}
                        onChange={(e) => setStatusDrafts((p) => ({ ...p, [tk.id]: e.target.value }))}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      >
                        <option value="IN_PROGRESS">Đang xử lý</option>
                        <option value="RESOLVED">Đã giải quyết</option>
                      </select>
                      <button
                        type="button"
                        data-testid={`admin-helpdesk-reply-btn-${tk.id}`}
                        disabled={busyId === tk.id}
                        onClick={() => handleRespond(tk)}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Gửi phản hồi</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPlatformHelpdeskPanel;
