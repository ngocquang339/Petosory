import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Radar,
  Ban,
  Lock,
  CheckCircle2,
  Save,
  X,
} from 'lucide-react';
import {
  DEFAULT_FRAUD_RULES,
  FRAUD_SIGNAL_META,
  trustLegalHelpdeskService,
} from '../../services/trustLegalHelpdeskService';

const SEVERITY_BADGE = {
  CRITICAL: 'bg-rose-600 text-white',
  HIGH: 'bg-amber-500 text-white',
  MEDIUM: 'bg-sky-500 text-white',
};

export const AdminAntiFraudPanel = ({ onNotify, onOpenCountChange }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [savingRules, setSavingRules] = useState(false);

  const [signalFilter, setSignalFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [actionNotes, setActionNotes] = useState({});
  const [rulesDraft, setRulesDraft] = useState(DEFAULT_FRAUD_RULES);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trustLegalHelpdeskService.getFraudOverview();
      setData(res);
      if (res?.rules) setRulesDraft(res.rules);
      onOpenCountChange?.(Number(res?.summary?.openAlertsCount) || 0);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải dữ liệu chống gian lận');
    } finally {
      setLoading(false);
    }
  }, [onNotify, onOpenCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const alerts = useMemo(() => data?.alerts || [], [data]);
  const summary = data?.summary || {};
  const blockedIps = data?.blockedIps || [];
  const blockedDevices = data?.blockedDevices || [];

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (signalFilter !== 'ALL' && a.signalType !== signalFilter) return false;
      if (statusFilter === 'OPEN' && !['OPEN', 'INVESTIGATING'].includes(a.status)) return false;
      if (statusFilter === 'RESOLVED' && ['OPEN', 'INVESTIGATING'].includes(a.status)) return false;
      return true;
    });
  }, [alerts, signalFilter, statusFilter]);

  const handleScan = async () => {
    setScanning(true);
    try {
      const res = await trustLegalHelpdeskService.runFraudScan();
      setData(res);
      onOpenCountChange?.(Number(res?.summary?.openAlertsCount) || 0);
      onNotify?.(
        res.newlyDetected?.length > 0 ? 'info' : 'success',
        res.newlyDetected?.length > 0
          ? `Quét toàn hệ thống phát hiện thêm ${res.newlyDetected.length} cảnh báo gian lận mới!`
          : `Đã hoàn tất quét toàn sàn — hiện có ${res.summary?.openAlertsCount || 0} cảnh báo đang mở.`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi khi chạy quét gian lận');
    } finally {
      setScanning(false);
    }
  };

  const handleAction = async (al, action) => {
    setBusyId(al.id);
    try {
      const res = await trustLegalHelpdeskService.actOnFraudAlert(al.id, {
        action,
        note: actionNotes[al.id]?.trim() || '',
      });
      setData(res);
      onOpenCountChange?.(Number(res?.summary?.openAlertsCount) || 0);
      const msgs = {
        BLOCK_IP_DEVICE: `Đã chặn IP/Thiết bị của cảnh báo ${al.subjectKey} vào danh sách đen!`,
        LOCK_ACCOUNTS: `Đã tạm khóa các tài khoản liên quan tới ${al.subjectKey}!`,
        DISMISSED: `Đã đóng cảnh báo giả (False Positive) cho ${al.subjectKey}.`,
      };
      onNotify?.('success', msgs[action] || 'Đã cập nhật xử lý gian lận.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý cảnh báo gian lận');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRules = async (e, extra = {}) => {
    if (e) e.preventDefault();
    setSavingRules(true);
    try {
      const res = await trustLegalHelpdeskService.saveFraudRules({ ...rulesDraft, ...extra });
      setData(res);
      if (res?.rules) setRulesDraft(res.rules);
      onNotify?.('success', extra.unblockIp || extra.unblockDevice ? 'Đã gỡ khỏi danh sách chặn.' : 'Đã lưu bộ ngưỡng phát hiện gian lận toàn hệ thống!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình Anti-Fraud');
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="admin-antifraud-panel">
      {/* Header & Scan Action */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0" />
              Phát hiện Gian lận &amp; Lạm dụng Toàn hệ thống (Anti-Fraud Engine)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Giám sát đa tài khoản cùng IP/Thiết bị săn mã mới, thanh toán lỗi liên tiếp nghi thử thẻ đánh cắp, tỷ lệ hủy/hoàn bất thường và lưu lượng bot/DDoS.
            </p>
          </div>
          <button
            type="button"
            data-testid="admin-fraud-scan-btn"
            disabled={scanning}
            onClick={handleScan}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Radar className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Đang quét bất thường...' : 'Quét tín hiệu gian lận toàn sàn'}</span>
          </button>
        </div>

        {/* 4 Risk KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Cảnh báo đang mở</div>
            <div className="text-lg font-black text-rose-900 dark:text-rose-100 mt-1" data-testid="admin-fraud-open-count">
              {summary.openAlertsCount || 0}
            </div>
            <div className="text-[11px] text-rose-700/80">Nghiêm trọng (CRITICAL): {summary.criticalOpenCount || 0}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-bold text-slate-500">Đã chặn / Khóa xử lý</div>
            <div className="text-lg font-black text-slate-900 dark:text-white mt-1" data-testid="admin-fraud-blocked-count">
              {summary.blockedCount || 0}
            </div>
            <div className="text-[11px] text-slate-500">Tổng cảnh báo ghi nhận: {summary.totalAlerts || 0}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">IP đang bị chặn</div>
            <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1" data-testid="admin-fraud-blocked-ips">
              {summary.blockedIpsCount || 0}
            </div>
            <div className="text-[11px] text-amber-700/80">Tường lửa ứng dụng</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60">
            <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300">Thiết bị / Bot bị chặn</div>
            <div className="text-lg font-black text-purple-900 dark:text-purple-100 mt-1">
              {summary.blockedDevicesCount || 0}
            </div>
            <div className="text-[11px] text-purple-700/80">Device Fingerprint Blocklist</div>
          </div>
        </div>
      </div>

      {/* Main Split: Alerts Queue (Left) + Threshold Rules & Blocklist (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[{ id: 'ALL', label: 'Tất cả tín hiệu' }, ...Object.values(FRAUD_SIGNAL_META)].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSignalFilter(m.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                    signalFilter === m.id
                      ? 'bg-slate-900 text-white dark:bg-rose-600'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.id === 'ALL' ? m.label : m.label.split('(')[0].trim()}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              {[
                { id: 'ALL', label: 'Tất cả' },
                { id: 'OPEN', label: 'Đang mở' },
                { id: 'RESOLVED', label: 'Đã xử lý' },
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
            <div className="py-8 text-center text-slate-500 font-bold">Đang tải tín hiệu chống gian lận...</div>
          ) : (
            <div className="space-y-3">
              {filteredAlerts.map((al) => {
                const sig = FRAUD_SIGNAL_META[al.signalType] || { label: al.signalType };
                const isOpen = al.status === 'OPEN' || al.status === 'INVESTIGATING';
                return (
                  <div
                    key={al.id}
                    data-testid={`admin-fraud-alert-${al.id}`}
                    data-signal-type={al.signalType}
                    data-alert-status={al.status}
                    className={`p-4 rounded-2xl border space-y-2.5 ${
                      isOpen
                        ? 'border-rose-200 dark:border-rose-800/70 bg-rose-50/25 dark:bg-rose-950/15'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${SEVERITY_BADGE[al.severity] || SEVERITY_BADGE.HIGH}`}>
                          {al.severity} • {al.riskScore}/100
                        </span>
                        <span className="font-black text-slate-900 dark:text-white">{sig.label}</span>
                        {al.isLiveDetected && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                            QUÉT LIVE
                          </span>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          al.status === 'BLOCKED'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : al.status === 'DISMISSED'
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200'
                        }`}
                      >
                        {al.status}
                      </span>
                    </div>

                    <div className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Đối tượng: {al.subjectKey}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{al.evidenceSummary}</p>

                    {al.affectedAccounts?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="font-bold text-slate-500">Tài khoản liên quan:</span>
                        {al.affectedAccounts.map((acc) => (
                          <span key={acc} className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 font-mono font-semibold">
                            {acc}
                          </span>
                        ))}
                      </div>
                    )}

                    {isOpen ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={actionNotes[al.id] || ''}
                          onChange={(e) => setActionNotes((p) => ({ ...p, [al.id]: e.target.value }))}
                          placeholder="Ghi chú xử lý an toàn..."
                          className="flex-1 min-w-44 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                        />
                        <button
                          type="button"
                          data-testid={`admin-fraud-block-${al.id}`}
                          disabled={busyId === al.id}
                          onClick={() => handleAction(al, 'BLOCK_IP_DEVICE')}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          <Ban className="w-3.5 h-3.5" /> Chặn IP/Thiết bị
                        </button>
                        {al.affectedAccounts?.length > 0 && (
                          <button
                            type="button"
                            data-testid={`admin-fraud-lock-${al.id}`}
                            disabled={busyId === al.id}
                            onClick={() => handleAction(al, 'LOCK_ACCOUNTS')}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Lock className="w-3.5 h-3.5" /> Khóa tài khoản
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid={`admin-fraud-dismiss-${al.id}`}
                          disabled={busyId === al.id}
                          onClick={() => handleAction(al, 'DISMISSED')}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
                        >
                          Bỏ qua
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {al.actionTaken} • Bởi {al.resolvedBy}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Threshold Rules & Active Blocklist */}
        <div className="xl:col-span-4 space-y-5">
          <form
            onSubmit={handleSaveRules}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
          >
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Ngưỡng Kích hoạt Cảnh báo Tự động
            </h4>
            <div className="space-y-2.5 tabular-nums">
              {[
                { key: 'maxAccountsPerDeviceIp', label: 'Số TK tối đa / 1 IP hoặc Thiết bị' },
                { key: 'maxFailedPaymentsIn15m', label: 'Số lần thanh toán lỗi liên tiếp / 15 phút' },
                { key: 'maxCancelRefundRatePct', label: 'Ngưỡng tỷ lệ hủy/hoàn đơn bất thường (%)' },
                { key: 'minOrdersForCancelAlert', label: 'Số đơn tối thiểu để xét tỷ lệ hủy/hoàn' },
                { key: 'maxRequestsPerMinutePerIp', label: 'Giới hạn lưu lượng Bot/DDoS (req/phút/IP)' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">{f.label}</label>
                  <input
                    type="number"
                    min="1"
                    value={rulesDraft[f.key] ?? 0}
                    onChange={(e) => setRulesDraft((p) => ({ ...p, [f.key]: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              disabled={savingRules}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-rose-600 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingRules ? 'Đang lưu...' : 'Lưu ngưỡng Anti-Fraud'}</span>
            </button>
          </form>

          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Danh sách IP &amp; Thiết bị đang bị chặn ({blockedIps.length + blockedDevices.length})
            </h4>
            {blockedIps.length === 0 && blockedDevices.length === 0 ? (
              <p className="text-[11px] text-slate-500">Chưa có IP hoặc thiết bị nào trong danh sách chặn.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {blockedIps.map((ip) => (
                  <span
                    key={ip}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200 font-mono text-[11px] font-bold"
                  >
                    IP: {ip}
                    <button
                      type="button"
                      onClick={() => handleSaveRules(null, { unblockIp: ip })}
                      className="hover:text-rose-600 cursor-pointer"
                      title="Gỡ chặn IP"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {blockedDevices.map((dev) => (
                  <span
                    key={dev}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-200 font-mono text-[11px] font-bold"
                  >
                    DEV: {dev}
                    <button
                      type="button"
                      onClick={() => handleSaveRules(null, { unblockDevice: dev })}
                      className="hover:text-purple-600 cursor-pointer"
                      title="Gỡ chặn thiết bị"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAntiFraudPanel;
