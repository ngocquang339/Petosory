import React, { useCallback, useEffect, useState } from 'react';
import {
  Scale,
  FileSignature,
  CheckCircle2,
  ShieldCheck,
  Send,
  History,
} from 'lucide-react';
import {
  LEGAL_POLICY_TYPES,
  trustLegalHelpdeskService,
} from '../../services/trustLegalHelpdeskService';

export const AdminLegalConsentPanel = ({ onNotify }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const [form, setForm] = useState({
    policyType: 'TERMS_OF_USE',
    version: '2.0',
    title: 'Điều khoản Sử dụng Sàn TMĐT & Đặt lịch Petosory (Bản cập nhật)',
    changeSummary: 'Cập nhật quy định chống tạo tài khoản ảo săn mã và cơ chế bảo vệ dữ liệu NĐ 13/2023.',
    content:
      '1. Người dùng cam kết tuân thủ quy chế công bằng khi sử dụng mã khuyến mãi và Pet Xu.\n2. Petosory có quyền tạm khóa tài khoản phát hiện hành vi gian lận thiết bị/IP hoặc thanh toán bất thường.\n3. Khi tiếp tục sử dụng nền tảng, bạn xác nhận đã đọc và đồng ý với phiên bản Điều khoản mới nhất.',
    requireReconsent: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trustLegalHelpdeskService.getLegalOverview();
      setData(res);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải phiên bản điều khoản & nhật ký đồng ý');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePublish = async (e) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const res = await trustLegalHelpdeskService.publishLegalPolicy(form);
      setData(res);
      onNotify?.(
        'success',
        `Đã ban hành ${res.policy?.title} (v${res.policy?.version})${
          res.policy?.requireReconsent ? ' — Đã bật yêu cầu người dùng xác nhận đồng ý lại khi đăng nhập!' : '!'
        }`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể phát hành phiên bản điều khoản mới');
    } finally {
      setPublishing(false);
    }
  };

  const policies = data?.policies || [];
  const consentLogs = data?.consentLogs || [];
  const summary = data?.summary || {};

  return (
    <div className="space-y-5 text-xs" data-testid="admin-legal-consent-panel">
      {/* Header & 4 Legal KPIs */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-indigo-500 shrink-0" />
            Quản lý Điều khoản, Chính sách Pháp lý &amp; Nhật ký Đồng ý (Legal &amp; Consent Log)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Lưu trữ lịch sử phiên bản Điều khoản sử dụng, Chính sách bảo mật, Bảo vệ dữ liệu cá nhân; bật bắt buộc xác nhận đồng ý lại ở lần đăng nhập kế tiếp và lưu dấu thời gian bất biến.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Phiên bản văn bản lưu trữ</div>
            <div className="text-lg font-black text-indigo-900 dark:text-indigo-100 mt-1" data-testid="admin-legal-version-count">
              {summary.totalVersions || 0} bản
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Văn bản buộc xác nhận lại</div>
            <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1" data-testid="admin-legal-required-count">
              {summary.activeRequiredCount || 0} hiệu lực
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Tỷ lệ tài khoản đã đồng ý đủ</div>
            <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1">
              {summary.compliancePct ?? 100}% ({summary.usersCompliantCount || 0}/{summary.totalNonAdminUsers || 0})
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-bold text-slate-500">Tổng lượt ký xác nhận (Log)</div>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1" data-testid="admin-legal-consent-count">
              {summary.totalConsentRecords || 0} dấu vết
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Publish New Legal Policy Version */}
        <form
          onSubmit={handlePublish}
          className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
        >
          <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <FileSignature className="w-4 h-4 text-rose-500" />
            Ban hành Phiên bản Điều khoản / Chính sách mới
          </h4>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Loại văn bản pháp lý</label>
              <select
                data-testid="admin-legal-type-select"
                value={form.policyType}
                onChange={(e) => {
                  const pt = e.target.value;
                  setForm((p) => ({ ...p, policyType: pt, title: LEGAL_POLICY_TYPES[pt]?.label || p.title }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
              >
                {Object.values(LEGAL_POLICY_TYPES).map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Phiên bản</label>
              <input
                type="text"
                data-testid="admin-legal-version-input"
                value={form.version}
                onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                placeholder="VD: 2.0"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Tiêu đề hiển thị</label>
            <input
              type="text"
              data-testid="admin-legal-title-input"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Tóm tắt thay đổi quan trọng</label>
            <input
              type="text"
              data-testid="admin-legal-summary-input"
              value={form.changeSummary}
              onChange={(e) => setForm((p) => ({ ...p, changeSummary: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">Nội dung chi tiết văn bản</label>
            <textarea
              rows={4}
              data-testid="admin-legal-content-input"
              value={form.content}
              onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white leading-relaxed"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 cursor-pointer">
            <input
              type="checkbox"
              data-testid="admin-legal-reconsent-checkbox"
              checked={form.requireReconsent}
              onChange={(e) => setForm((p) => ({ ...p, requireReconsent: e.target.checked }))}
              className="mt-0.5 rounded accent-rose-600"
            />
            <span className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
              Bật bắt buộc người dùng bấm xác nhận đồng ý lại ở lần đăng nhập tiếp theo (lưu dấu thời gian &amp; IP)
            </span>
          </label>

          <button
            type="submit"
            data-testid="admin-legal-publish-btn"
            disabled={publishing}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{publishing ? 'Đang ban hành...' : 'Ban hành phiên bản pháp lý mới'}</span>
          </button>
        </form>

        {/* Right: Version Repository + Timestamped Consent Audit Log */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <History className="w-4 h-4 text-indigo-500" />
              Kho Phiên bản Điều khoản &amp; Chính sách ({policies.length})
            </h4>
            {loading ? (
              <p className="text-slate-500">Đang tải...</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {policies.map((p) => (
                  <div
                    key={p.id}
                    data-testid={`admin-legal-pol-${p.policyType}-${p.version}`}
                    className={`p-3 rounded-xl border ${
                      p.isActive
                        ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-950/20'
                        : 'border-slate-200 dark:border-slate-700 opacity-70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                        <span>{p.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px]">
                          v{p.version}
                        </span>
                        {p.isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px] font-black">
                            HIỆU LỰC
                          </span>
                        )}
                        {p.isActive && p.requireReconsent && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                            BUỘC XÁC NHẬN LẠI
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500">{String(p.publishedAt || '').slice(0, 10)}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">{p.changeSummary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              Nhật ký Xác nhận Đồng ý của Người dùng (Consent Audit Log — {consentLogs.length})
            </h4>
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2 pr-2 font-extrabold">Người dùng</th>
                    <th className="py-2 px-2 font-extrabold">Văn bản / Phiên bản</th>
                    <th className="py-2 px-2 font-extrabold">IP / Thiết bị</th>
                    <th className="py-2 pl-2 font-extrabold text-right">Dấu thời gian đồng ý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {consentLogs.map((log) => (
                    <tr
                      key={log.id}
                      data-testid={`admin-legal-consent-row-${log.userEmail}-${log.policyVersion}`}
                    >
                      <td className="py-2 pr-2">
                        <div className="font-bold text-slate-900 dark:text-white">{log.userName}</div>
                        <div className="text-[10px] text-slate-500">{log.userEmail}</div>
                      </td>
                      <td className="py-2 px-2 font-bold">
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> {log.policyType} v{log.policyVersion}
                        </span>
                      </td>
                      <td className="py-2 px-2 font-mono text-[10px] text-slate-500">
                        {log.ipAddress || '—'}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono text-[10px] text-slate-600 dark:text-slate-300">
                        {String(log.consentedAt || '').replace('T', ' ').slice(0, 19)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLegalConsentPanel;
