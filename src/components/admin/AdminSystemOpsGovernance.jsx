import React, { useCallback, useEffect, useState } from 'react';
import {
  Plug,
  Activity,
  ToggleLeft,
  SlidersHorizontal,
  Globe,
  RefreshCw,
  ArrowLeftRight,
  PowerOff,
  Save,
  Plus,
  X,
  Wrench,
  KeyRound,
} from 'lucide-react';
import {
  INTEGRATION_CATEGORIES,
  DEFAULT_MAINTENANCE_MODE,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_LOCALIZATION_CONFIG,
  systemOpsService,
} from '../../services/systemOpsService';

const HEALTH_BADGE = {
  HEALTHY: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  DEGRADED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  DOWN: 'bg-rose-600 text-white',
  DISABLED: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};

export const AdminSystemOpsGovernance = ({ onNotify }) => {
  const [subTab, setSubTab] = useState('integrations'); // 'integrations' | 'flags_maint' | 'globals' | 'localization'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Integration key/webhook edit drafts by id
  const [keyDrafts, setKeyDrafts] = useState({});
  const [webhookDrafts, setWebhookDrafts] = useState({});

  // Feature flag rollout drafts
  const [rolloutDrafts, setRolloutDrafts] = useState({});

  // Maintenance draft
  const [maintDraft, setMaintDraft] = useState(DEFAULT_MAINTENANCE_MODE);
  const [savingMaint, setSavingMaint] = useState(false);

  // Global settings draft
  const [globalDraft, setGlobalDraft] = useState(DEFAULT_GLOBAL_SETTINGS);
  const [newBannedKw, setNewBannedKw] = useState('');
  const [savingGlobals, setSavingGlobals] = useState(false);

  // Localization draft
  const [locDraft, setLocDraft] = useState(DEFAULT_LOCALIZATION_CONFIG);
  const [savingLoc, setSavingLoc] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await systemOpsService.getOverview();
      setData(res);
      if (res?.maintenanceMode) setMaintDraft(res.maintenanceMode);
      if (res?.globalSettings) setGlobalDraft(res.globalSettings);
      if (res?.localization) setLocDraft(res.localization);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải cấu hình kỹ thuật hệ thống');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const integrations = data?.integrations || [];
  const featureFlags = data?.featureFlags || [];
  const summary = data?.summary || {};

  const handleHealthCheck = async (it) => {
    setBusyId(`hc-${it.id}`);
    try {
      const res = await systemOpsService.runHealthCheck(it.id);
      setData(res);
      onNotify?.(
        res.checked?.healthStatus === 'HEALTHY' ? 'success' : 'info',
        `Health Check ${it.providerName}: ${res.checked?.healthStatus} (${res.checked?.latencyMs}ms)`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi Health Check');
    } finally {
      setBusyId(null);
    }
  };

  const handleFailover = async (it) => {
    setBusyId(`fo-${it.id}`);
    try {
      const nextMode = it.activeProviderMode === 'PRIMARY' ? 'FAILOVER' : 'PRIMARY';
      const res = await systemOpsService.switchFailover(it.id, { mode: nextMode });
      setData(res);
      onNotify?.(
        'success',
        nextMode === 'FAILOVER'
          ? `Đã chuyển nóng sang nhà cung cấp dự phòng: ${it.failoverProviderName}!`
          : `Đã chuyển về nhà cung cấp chính: ${it.providerName}!`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể chuyển nhà cung cấp dự phòng');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveIntegrationKey = async (it) => {
    setBusyId(`save-${it.id}`);
    try {
      const res = await systemOpsService.updateIntegration(it.id, {
        apiKey: keyDrafts[it.id]?.trim() || undefined,
        webhookUrl: webhookDrafts[it.id] !== undefined ? webhookDrafts[it.id].trim() : undefined,
      });
      setData(res);
      setKeyDrafts((p) => ({ ...p, [it.id]: '' }));
      onNotify?.('success', `Đã cập nhật khóa API / Webhook cho ${it.providerName} (đã ẩn mã hóa hiển thị)!`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật khóa API');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleIntegration = async (it) => {
    setBusyId(`tog-${it.id}`);
    try {
      const res = await systemOpsService.updateIntegration(it.id, { isEnabled: !it.isEnabled });
      setData(res);
      onNotify?.('info', `${!it.isEnabled ? 'Đã bật' : 'Đã tạm tắt'} tích hợp ${it.providerName}.`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể bật/tắt tích hợp');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateFlag = async (ff, patch) => {
    setBusyId(`ff-${ff.flagKey}`);
    try {
      const res = await systemOpsService.updateFeatureFlag(ff.flagKey, patch);
      setData(res);
      onNotify?.(
        patch.killSwitch ? 'error' : 'success',
        patch.killSwitch
          ? `ĐÃ KÍCH HOẠT KILL SWITCH tắt khẩn cấp tính năng "${ff.name}" (0% traffic)!`
          : `Đã cập nhật Feature Flag "${ff.name}" (${res.flag?.isEnabled ? `BẬT • ${res.flag?.rolloutPct}% traffic` : 'TẮT'}).`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật Feature Flag');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveMaintenance = async (e) => {
    e.preventDefault();
    setSavingMaint(true);
    try {
      const res = await systemOpsService.saveMaintenanceMode(maintDraft);
      setData(res);
      if (res?.maintenanceMode) setMaintDraft(res.maintenanceMode);
      window.dispatchEvent(new CustomEvent('petosory:runtime-config-updated'));
      onNotify?.(
        maintDraft.enabled ? 'info' : 'success',
        maintDraft.enabled
          ? 'ĐÃ BẬT Chế độ Bảo trì toàn sàn (Admin vẫn truy cập bình thường để vận hành)!'
          : 'Đã TẮT Chế độ Bảo trì — Website hoạt động trở lại bình thường.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu chế độ bảo trì');
    } finally {
      setSavingMaint(false);
    }
  };

  const weightSum =
    (Number(globalDraft.searchRankingWeights?.relevance) || 0) +
    (Number(globalDraft.searchRankingWeights?.rating) || 0) +
    (Number(globalDraft.searchRankingWeights?.salesVolume) || 0) +
    (Number(globalDraft.searchRankingWeights?.proximity) || 0) +
    (Number(globalDraft.searchRankingWeights?.verifiedBadge) || 0);

  const handleSaveGlobals = async (e) => {
    e.preventDefault();
    setSavingGlobals(true);
    try {
      const res = await systemOpsService.saveGlobalSettings(globalDraft);
      setData(res);
      if (res?.globalSettings) setGlobalDraft(res.globalSettings);
      onNotify?.('success', 'Đã lưu Tham số hệ thống toàn cục (OTP, giữ giỏ/slot, file tải lên, từ khóa cấm & trọng số tìm kiếm)!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu tham số toàn cục');
    } finally {
      setSavingGlobals(false);
    }
  };

  const handleSaveLocalization = async (e) => {
    e.preventDefault();
    setSavingLoc(true);
    try {
      const res = await systemOpsService.saveLocalization(locDraft);
      setData(res);
      if (res?.localization) setLocDraft(res.localization);
      window.dispatchEvent(new CustomEvent('petosory:runtime-config-updated'));
      onNotify?.('success', 'Đã lưu cấu hình Đa khu vực, Múi giờ, Tiền tệ & Bản dịch Việt/Anh!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình đa khu vực / đa ngôn ngữ');
    } finally {
      setSavingLoc(false);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="admin-system-ops-governance">
      {/* 4 Sub-tabs */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          {
            id: 'integrations',
            label: '1. Tích hợp API & Health Check',
            icon: Plug,
            badge: summary.degradedOrDownIntegrations || 0,
          },
          {
            id: 'flags_maint',
            label: '2. Feature Flags & Bảo trì',
            icon: ToggleLeft,
            badge: maintDraft.enabled ? 1 : 0,
          },
          {
            id: 'globals',
            label: '3. Tham số Hệ thống Toàn cục',
            icon: SlidersHorizontal,
            badge: 0,
          },
          {
            id: 'localization',
            label: '4. Đa khu vực & Đa ngôn ngữ',
            icon: Globe,
            badge: summary.activeProvincesCount || 0,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`admin-sysops-sub-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center font-bold text-slate-500">
          Đang tải cấu hình kỹ thuật &amp; hạ tầng tích hợp...
        </div>
      ) : (
        <>
          {/* ==================== TAB 1: INTEGRATIONS HUB ==================== */}
          {subTab === 'integrations' && (
            <div className="space-y-4" data-testid="admin-sysops-integrations-panel">
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Plug className="w-5 h-5 text-rose-500" />
                      Trung tâm Tích hợp API Bên thứ ba (Integrations Hub &amp; Failover)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Theo dõi tình trạng sống/chết (Health Check), xoay vòng API Key/Webhook (luôn che dấu bí mật) và chuyển nóng sang nhà cung cấp dự phòng khi bên thứ ba gặp sự cố.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadData}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Làm mới
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3.5">
                  {integrations.map((it) => {
                    const cat = INTEGRATION_CATEGORIES[it.category] || { label: it.category };
                    const isFailover = it.activeProviderMode === 'FAILOVER';
                    return (
                      <div
                        key={it.id}
                        data-testid={`admin-sysops-int-${it.id}`}
                        data-provider-mode={it.activeProviderMode}
                        className={`p-4 rounded-2xl border space-y-3 ${
                          it.healthStatus === 'DEGRADED' || it.healthStatus === 'DOWN'
                            ? 'border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/15'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-[10px] font-black">
                                {cat.label}
                              </span>
                              <span className="font-black text-sm text-slate-900 dark:text-white">
                                {isFailover ? it.failoverProviderName : it.providerName}
                              </span>
                              <span
                                data-testid={`admin-sysops-int-health-${it.id}`}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  HEALTH_BADGE[it.healthStatus] || HEALTH_BADGE.HEALTHY
                                }`}
                              >
                                {it.healthStatus} • {it.latencyMs}ms
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  isFailover
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-900 text-white dark:bg-slate-600'
                                }`}
                              >
                                {isFailover ? 'ĐANG CHẠY DỰ PHÒNG (FAILOVER)' : 'NHÀ CUNG CẤP CHÍNH'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-3 font-mono">
                              <span>Key: <strong>{it.apiKeyMasked || 'Chưa cấu hình'}</strong></span>
                              <span>Dự phòng: <strong className="font-sans">{it.failoverProviderName}</strong></span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              data-testid={`admin-sysops-hc-${it.id}`}
                              disabled={busyId === `hc-${it.id}`}
                              onClick={() => handleHealthCheck(it)}
                              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <Activity className="w-3.5 h-3.5" /> Health Check
                            </button>
                            <button
                              type="button"
                              data-testid={`admin-sysops-failover-${it.id}`}
                              disabled={busyId === `fo-${it.id}`}
                              onClick={() => handleFailover(it)}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              {isFailover ? 'Về nguồn chính' : 'Chuyển dự phòng'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `tog-${it.id}`}
                              onClick={() => handleToggleIntegration(it)}
                              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 font-bold cursor-pointer"
                            >
                              {it.isEnabled ? 'Tắt' : 'Bật'}
                            </button>
                          </div>
                        </div>

                        {/* Rotate API Key / Webhook */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                          <input
                            type="password"
                            data-testid={`admin-sysops-key-input-${it.id}`}
                            value={keyDrafts[it.id] || ''}
                            onChange={(e) => setKeyDrafts((p) => ({ ...p, [it.id]: e.target.value }))}
                            placeholder="Nhập API Key mới để xoay vòng (được che ẩn sau khi lưu)..."
                            className="sm:col-span-5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                          />
                          <input
                            type="url"
                            value={webhookDrafts[it.id] ?? it.webhookUrl ?? ''}
                            onChange={(e) => setWebhookDrafts((p) => ({ ...p, [it.id]: e.target.value }))}
                            placeholder="Webhook URL (HTTPS công khai)..."
                            className="sm:col-span-5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                          />
                          <button
                            type="button"
                            data-testid={`admin-sysops-save-key-${it.id}`}
                            disabled={busyId === `save-${it.id}`}
                            onClick={() => handleSaveIntegrationKey(it)}
                            className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-rose-600 text-white font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Lưu khóa
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: FEATURE FLAGS & MAINTENANCE MODE ==================== */}
          {subTab === 'flags_maint' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5" data-testid="admin-sysops-flags-maint-panel">
              {/* Left: Feature Flags & Gradual Rollout */}
              <div className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <ToggleLeft className="w-5 h-5 text-emerald-500" />
                    Công tắc Tính năng (Feature Flags — Rollout % &amp; Kill Switch)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mở thử nghiệm dần cho 5%–10% người dùng hoặc ngắt khẩn cấp tính năng lỗi mà không cần deploy lại web.
                  </p>
                </div>

                <div className="space-y-3">
                  {featureFlags.map((ff) => {
                    const draftPct = rolloutDrafts[ff.flagKey] ?? ff.rolloutPct;
                    return (
                      <div
                        key={ff.flagKey}
                        data-testid={`admin-sysops-flag-${ff.flagKey}`}
                        data-flag-enabled={String(ff.isEnabled)}
                        data-flag-rollout={String(ff.rolloutPct)}
                        className={`p-4 rounded-2xl border space-y-2.5 ${
                          ff.killSwitchTriggered
                            ? 'border-rose-300 dark:border-rose-700 bg-rose-50/35 dark:bg-rose-950/20'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                              <span>{ff.name}</span>
                              <code className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-mono">
                                {ff.flagKey}
                              </code>
                              {ff.killSwitchTriggered && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                                  KILL SWITCH ĐÃ NGẮT
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{ff.description}</p>
                          </div>
                          <button
                            type="button"
                            data-testid={`admin-sysops-flag-toggle-${ff.flagKey}`}
                            disabled={busyId === `ff-${ff.flagKey}`}
                            onClick={() =>
                              handleUpdateFlag(ff, {
                                isEnabled: !ff.isEnabled,
                                rolloutPct: !ff.isEnabled ? Math.max(10, Number(draftPct) || 10) : 0,
                              })
                            }
                            className={`px-3 py-1.5 rounded-xl font-extrabold cursor-pointer ${
                              ff.isEnabled
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {ff.isEnabled ? `ĐANG BẬT (${ff.rolloutPct}%)` : 'ĐANG TẮT'}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex items-center gap-2.5 flex-1 min-w-52">
                            <span className="text-[11px] font-bold text-slate-500 shrink-0">Rollout traffic:</span>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="5"
                              data-testid={`admin-sysops-flag-range-${ff.flagKey}`}
                              value={draftPct}
                              onChange={(e) =>
                                setRolloutDrafts((p) => ({ ...p, [ff.flagKey]: Number(e.target.value) }))
                              }
                              className="flex-1 accent-rose-600"
                            />
                            <span className="font-mono font-black text-slate-900 dark:text-white w-10 text-right tabular-nums">
                              {draftPct}%
                            </span>
                            <button
                              type="button"
                              data-testid={`admin-sysops-flag-apply-${ff.flagKey}`}
                              disabled={busyId === `ff-${ff.flagKey}`}
                              onClick={() =>
                                handleUpdateFlag(ff, {
                                  isEnabled: Number(draftPct) > 0,
                                  rolloutPct: Number(draftPct),
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-sky-600 text-white font-bold cursor-pointer"
                            >
                              Áp dụng
                            </button>
                          </div>

                          <button
                            type="button"
                            data-testid={`admin-sysops-flag-kill-${ff.flagKey}`}
                            disabled={busyId === `ff-${ff.flagKey}`}
                            onClick={() => handleUpdateFlag(ff, { killSwitch: true })}
                            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PowerOff className="w-3.5 h-3.5" /> Kill Switch
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Scheduled Maintenance Mode + Live Countdown */}
              <form
                onSubmit={handleSaveMaintenance}
                className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 h-fit"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Wrench className="w-5 h-5 text-amber-500" />
                    Chế độ Bảo trì Toàn sàn (Maintenance Mode)
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      maintDraft.enabled ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {maintDraft.enabled ? 'ĐANG BẢO TRÌ' : 'HOẠT ĐỘNG BÌNH THƯỜNG'}
                  </span>
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 cursor-pointer">
                  <span className="font-extrabold text-amber-900 dark:text-amber-200">
                    Bật màn hình Bảo trì cho toàn bộ người dùng (Admin được bỏ qua)
                  </span>
                  <input
                    type="checkbox"
                    data-testid="admin-sysops-maint-toggle"
                    checked={Boolean(maintDraft.enabled)}
                    onChange={(e) => setMaintDraft((p) => ({ ...p, enabled: e.target.checked }))}
                    className="w-5 h-5 accent-rose-600"
                  />
                </label>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Tiêu đề màn hình bảo trì</label>
                    <input
                      type="text"
                      data-testid="admin-sysops-maint-title"
                      value={maintDraft.title || ''}
                      onChange={(e) => setMaintDraft((p) => ({ ...p, title: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Thông báo hiển thị cho khách</label>
                    <textarea
                      rows={3}
                      value={maintDraft.message || ''}
                      onChange={(e) => setMaintDraft((p) => ({ ...p, message: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">Bắt đầu dự kiến</label>
                      <input
                        type="datetime-local"
                        value={String(maintDraft.scheduledStartAt || '').slice(0, 16)}
                        onChange={(e) => setMaintDraft((p) => ({ ...p, scheduledStartAt: e.target.value }))}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-500">Kết thúc (Đếm ngược)</label>
                        <div className="flex gap-1">
                          {[
                            { label: '+30p', mins: 30 },
                            { label: '+2h', mins: 120 },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              data-testid={`admin-sysops-maint-preset-${preset.mins}`}
                              onClick={() => {
                                const d = new Date(Date.now() + preset.mins * 60000);
                                const pad = (n) => String(n).padStart(2, '0');
                                const localVal = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                                setMaintDraft((p) => ({ ...p, scheduledEndAt: localVal }));
                              }}
                              className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold hover:bg-amber-400 hover:text-slate-950 cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="datetime-local"
                        data-testid="admin-sysops-maint-end"
                        value={String(maintDraft.scheduledEndAt || '').slice(0, 16)}
                        onChange={(e) => setMaintDraft((p) => ({ ...p, scheduledEndAt: e.target.value }))}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  data-testid="admin-sysops-maint-save-btn"
                  disabled={savingMaint}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingMaint ? 'Đang lưu...' : 'Lưu & Áp dụng Trạng thái Bảo trì'}</span>
                </button>
              </form>
            </div>
          )}

          {/* ==================== TAB 3: GLOBAL SYSTEM SETTINGS ==================== */}
          {subTab === 'globals' && (
            <form
              onSubmit={handleSaveGlobals}
              data-testid="admin-sysops-globals-panel"
              className="grid grid-cols-1 xl:grid-cols-12 gap-5"
            >
              <div className="xl:col-span-6 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-rose-500" />
                  Luật Vận hành Chung &amp; Giới hạn Tải tệp
                </h3>

                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Hết hạn mã OTP (giây)</label>
                    <input
                      type="number"
                      min="30"
                      max="1800"
                      data-testid="admin-sysops-otp-sec"
                      value={globalDraft.otpExpirySeconds ?? 300}
                      onChange={(e) => setGlobalDraft((p) => ({ ...p, otpExpirySeconds: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Giữ giỏ hàng thanh toán (phút)</label>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      data-testid="admin-sysops-cart-hold"
                      value={globalDraft.cartCheckoutHoldMinutes ?? 15}
                      onChange={(e) => setGlobalDraft((p) => ({ ...p, cartCheckoutHoldMinutes: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Giữ khung giờ Spa tạm (phút)</label>
                    <input
                      type="number"
                      min="5"
                      max="60"
                      value={globalDraft.bookingSlotHoldMinutes ?? 10}
                      onChange={(e) => setGlobalDraft((p) => ({ ...p, bookingSlotHoldMinutes: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Dung lượng tải tệp tối đa (MB)</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      data-testid="admin-sysops-max-mb"
                      value={globalDraft.maxUploadSizeMb ?? 20}
                      onChange={(e) => setGlobalDraft((p) => ({ ...p, maxUploadSizeMb: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Định dạng file cho phép (phân tách bằng dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={(globalDraft.allowedUploadFormats || []).join(', ')}
                    onChange={(e) =>
                      setGlobalDraft((p) => ({
                        ...p,
                        allowedUploadFormats: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                  />
                </div>

                {/* Banned Keywords */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-500">
                    Từ khóa cấm / nhạy cảm toàn sàn ({(globalDraft.bannedKeywords || []).length})
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      data-testid="admin-sysops-banned-input"
                      value={newBannedKw}
                      onChange={(e) => setNewBannedKw(e.target.value)}
                      placeholder="Thêm từ khóa cấm mới..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      data-testid="admin-sysops-banned-add-btn"
                      onClick={() => {
                        const kw = newBannedKw.trim();
                        if (!kw) return;
                        setGlobalDraft((p) => ({
                          ...p,
                          bannedKeywords: Array.from(new Set([...(p.bannedKeywords || []), kw])),
                        }));
                        setNewBannedKw('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(globalDraft.bannedKeywords || []).map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200 font-bold text-[11px]"
                      >
                        {kw}
                        <button
                          type="button"
                          onClick={() =>
                            setGlobalDraft((p) => ({
                              ...p,
                              bannedKeywords: (p.bannedKeywords || []).filter((x) => x !== kw),
                            }))
                          }
                          className="cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Search Ranking Algorithm Weights */}
              <div className="xl:col-span-6 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    Trọng số Thuật toán Xếp hạng Tìm kiếm
                  </h3>
                  <span
                    data-testid="admin-sysops-weight-sum"
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                      weightSum === 100
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    Tổng: {weightSum}% / 100%
                  </span>
                </div>

                <div className="space-y-3 tabular-nums">
                  {[
                    { key: 'relevance', label: 'Độ khớp từ khóa & thuộc tính thú cưng' },
                    { key: 'rating', label: 'Điểm đánh giá sao & độ uy tín cơ sở' },
                    { key: 'salesVolume', label: 'Lượt bán / Lượt đặt lịch thành công' },
                    { key: 'proximity', label: 'Khoảng cách địa lý gần khách hàng' },
                    { key: 'verifiedBadge', label: 'Huy hiệu Pet Mall / Spa Xác Thực' },
                  ].map((w) => (
                    <div key={w.key} className="space-y-1">
                      <div className="flex justify-between font-bold text-slate-700 dark:text-slate-200">
                        <span>{w.label}</span>
                        <span>{globalDraft.searchRankingWeights?.[w.key] ?? 0}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="60"
                        step="1"
                        data-testid={`admin-sysops-weight-${w.key}`}
                        value={globalDraft.searchRankingWeights?.[w.key] ?? 0}
                        onChange={(e) =>
                          setGlobalDraft((p) => ({
                            ...p,
                            searchRankingWeights: {
                              ...(p.searchRankingWeights || {}),
                              [w.key]: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-rose-600"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  data-testid="admin-sysops-globals-save-btn"
                  disabled={savingGlobals || weightSum !== 100}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingGlobals ? 'Đang lưu...' : 'Lưu Tham số Hệ thống Toàn cục'}</span>
                </button>
              </div>
            </form>
          )}

          {/* ==================== TAB 4: MULTI-REGION & MULTI-LANGUAGE ==================== */}
          {subTab === 'localization' && (
            <form
              onSubmit={handleSaveLocalization}
              data-testid="admin-sysops-localization-panel"
              className="grid grid-cols-1 xl:grid-cols-12 gap-5"
            >
              {/* Left: Provinces, Timezone & Currency */}
              <div className="xl:col-span-6 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-5 h-5 text-sky-500" />
                  Phạm vi Tỉnh/Thành, Múi giờ &amp; Đơn vị Tiền tệ
                </h3>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Ngôn ngữ mặc định</label>
                    <select
                      data-testid="admin-sysops-locale-select"
                      value={locDraft.defaultLocale || 'vi'}
                      onChange={(e) => setLocDraft((p) => ({ ...p, defaultLocale: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      <option value="vi">Tiếng Việt (VI)</option>
                      <option value="en">English (EN)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Múi giờ hệ thống</label>
                    <select
                      value={locDraft.timezone || 'Asia/Ho_Chi_Minh'}
                      onChange={(e) => setLocDraft((p) => ({ ...p, timezone: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      <option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (UTC+7)</option>
                      <option value="Asia/Singapore">Asia/Singapore (UTC+8)</option>
                      <option value="UTC">UTC</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Đơn vị tiền tệ</label>
                    <select
                      value={locDraft.currencyCode || 'VND'}
                      onChange={(e) => setLocDraft((p) => ({ ...p, currencyCode: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      <option value="VND">VNĐ (₫)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-500">
                    Bật / tắt Tỉnh thành mở rộng phục vụ ({(locDraft.supportedProvinces || []).filter((p) => p.isEnabled).length} khu vực đang mở)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(locDraft.supportedProvinces || []).map((prov) => (
                      <label
                        key={prov.code}
                        data-testid={`admin-sysops-prov-${prov.code}`}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                          prov.isEnabled
                            ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                        }`}
                      >
                        <div>
                          <div className="font-extrabold text-slate-900 dark:text-white">{prov.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {prov.region} • {prov.partnerCount} đối tác
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          data-testid={`admin-sysops-prov-check-${prov.code}`}
                          checked={Boolean(prov.isEnabled)}
                          onChange={(e) =>
                            setLocDraft((p) => ({
                              ...p,
                              supportedProvinces: (p.supportedProvinces || []).map((x) =>
                                x.code === prov.code ? { ...x, isEnabled: e.target.checked } : x
                              ),
                            }))
                          }
                          className="w-4 h-4 accent-emerald-600"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: VI / EN UI Translation Manager */}
              <div className="xl:col-span-6 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Quản lý Bản dịch Giao diện (Tiếng Việt / English)
                </h3>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {Object.keys(locDraft.translations?.vi || {}).map((key) => (
                    <div
                      key={key}
                      className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700"
                    >
                      <code className="col-span-4 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 truncate">
                        {key}
                      </code>
                      <input
                        type="text"
                        data-testid={`admin-sysops-i18n-vi-${key}`}
                        value={locDraft.translations?.vi?.[key] || ''}
                        onChange={(e) =>
                          setLocDraft((p) => ({
                            ...p,
                            translations: {
                              ...p.translations,
                              vi: { ...(p.translations?.vi || {}), [key]: e.target.value },
                            },
                          }))
                        }
                        placeholder="Tiếng Việt..."
                        className="col-span-4 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                      />
                      <input
                        type="text"
                        data-testid={`admin-sysops-i18n-en-${key}`}
                        value={locDraft.translations?.en?.[key] || ''}
                        onChange={(e) =>
                          setLocDraft((p) => ({
                            ...p,
                            translations: {
                              ...p.translations,
                              en: { ...(p.translations?.en || {}), [key]: e.target.value },
                            },
                          }))
                        }
                        placeholder="English..."
                        className="col-span-4 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  data-testid="admin-sysops-loc-save-btn"
                  disabled={savingLoc}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingLoc ? 'Đang lưu...' : 'Lưu cấu hình Đa khu vực & Đa ngôn ngữ'}</span>
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
};

export default AdminSystemOpsGovernance;
