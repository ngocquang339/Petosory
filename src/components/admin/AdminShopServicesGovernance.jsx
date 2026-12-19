import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Building2,
  Wallet,
  CheckCircle2,
  XCircle,
  Save,
  RefreshCw,
  ShieldCheck,
  Scissors,
  Clock,
} from 'lucide-react';
import {
  shopServicesBookingService,
  DEFAULT_SERVICE_GOV_CONFIG,
  SERVICE_CATEGORIES,
} from '@/features/spa/services/shopServicesBookingService';
import { formatCurrency } from '@/shared/utils/helpers';

const catShort = (id) =>
  SERVICE_CATEGORIES.find((c) => c.id === id)?.shortLabel || id;

export const AdminShopServicesGovernance = ({
  onServicesUpdated,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState('facilities'); // 'facilities' | 'policy_settlement'
  const [svcState, setSvcState] = useState(() => shopServicesBookingService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [facNotes, setFacNotes] = useState({});
  const [cfgForm, setCfgForm] = useState(() => ({
    ...DEFAULT_SERVICE_GOV_CONFIG,
    ...(shopServicesBookingService.getStateSync()?.config || {}),
  }));

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await shopServicesBookingService.getState();
      if (data) {
        setSvcState(data);
        setCfgForm({ ...DEFAULT_SERVICE_GOV_CONFIG, ...(data.config || {}) });
        onServicesUpdated?.(data);
      }
    } finally {
      setLoading(false);
    }
  }, [onServicesUpdated]);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:shop-services-updated', onUpd);
    return () => window.removeEventListener('petosory:shop-services-updated', onUpd);
  }, [loadState]);

  const facilities = useMemo(() => svcState?.facilities || [], [svcState]);
  const bookings = useMemo(() => svcState?.bookings || [], [svcState]);
  const summary = svcState?.platformSettlementSummary || {
    totalBookings: 0,
    completedCount: 0,
    noShowCount: 0,
    depositsHeldAtPlatform: 0,
    completedGmv: 0,
    platformCommissionEarned: 0,
    shopNetEarned: 0,
  };

  const pendingFacilitiesCount = facilities.filter(
    (f) => f.approvalStatus === 'PENDING_REVIEW'
  ).length;

  const handleReviewFacility = async (shopId, decision) => {
    setBusy(true);
    try {
      await shopServicesBookingService.adminReviewFacility(shopId, {
        decision,
        adminNote: (facNotes[shopId] || '').trim(),
      });
      await loadState();
      onNotify?.(
        'success',
        decision === 'APPROVE'
          ? 'Đã phê duyệt hồ sơ cơ sở vật chất & chứng chỉ! Shop đã được mở nhận đặt lịch dịch vụ.'
          : 'Đã từ chối hồ sơ cơ sở dịch vụ và gửi yêu cầu bổ sung cho Shop.'
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể xử lý hồ sơ cơ sở.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await shopServicesBookingService.updateGovernanceConfig(cfgForm);
      await loadState();
      onNotify?.('success', 'Đã lưu tỷ lệ thu cọc chống bom lịch và biểu hoa hồng dịch vụ!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu cấu hình dịch vụ.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-shop-services-governance">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Hồ sơ Cơ sở chờ duyệt
          </div>
          <div className="mt-1.5 text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
            {pendingFacilitiesCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Tiền cọc đang giữ tại sàn
          </div>
          <div className="mt-1.5 text-2xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
            {formatCurrency(summary.depositsHeldAtPlatform)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Hoa hồng dịch vụ sàn thu
          </div>
          <div className="mt-1.5 text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(summary.platformCommissionEarned)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Lịch hoàn tất / Bom lịch
          </div>
          <div className="mt-1.5 text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {summary.completedCount} / {summary.noShowCount}
          </div>
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: 'facilities',
              label: '1. Duyệt Cơ sở vật chất & Chứng chỉ',
              icon: Building2,
              badge: pendingFacilitiesCount,
              badgeCls: 'bg-amber-500 text-white',
            },
            {
              id: 'policy_settlement',
              label: '2. Thu Cọc chống bom lịch & Hoa hồng Đặt lịch',
              icon: Wallet,
              badge: bookings.length,
              badgeCls: 'bg-emerald-600 text-white',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`admin-svc-sub-${tab.id}`}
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
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* ================= SUB-TAB 1: FACILITY & CERTIFICATE MODERATION ================= */}
      {subTab === 'facilities' && (
        <div className="space-y-4">
          {facilities.map((f) => {
            const isApproved = f.approvalStatus === 'APPROVED';
            return (
              <div
                key={f.shopId}
                data-testid={`admin-fac-card-${f.shopId}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        {f.shopName}
                      </h3>
                      <span
                        data-testid={`admin-fac-status-${f.shopId}`}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isApproved
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : f.approvalStatus === 'REJECTED'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isApproved
                          ? 'Đã duyệt mở nhận lịch'
                          : f.approvalStatus === 'REJECTED'
                          ? 'Đã từ chối'
                          : 'Chờ thẩm định'}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-0.5">
                      Địa chỉ: {f.address} • Mặt bằng: <strong>{f.areaSqm} m²</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(f.serviceTypes || []).map((st) => (
                      <span
                        key={st}
                        className="px-2 py-0.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 font-bold text-[11px]"
                      >
                        {catShort(st)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">Chứng chỉ Grooming / Spa:</div>
                    <div className="font-mono font-extrabold text-slate-900 dark:text-white">
                      {f.groomingCertNo || 'Chưa khai báo'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-slate-500">Giấy phép Hành nghề Thú y:</div>
                    <div className="font-mono font-extrabold text-slate-900 dark:text-white">
                      {f.vetLicenseNo || 'Không đăng ký phòng khám'}
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <div className="text-[11px] font-bold text-slate-500">Cơ sở vật chất &amp; Khử khuẩn:</div>
                    <p className="text-slate-700 dark:text-slate-200 mt-0.5">{f.hygieneNotes}</p>
                  </div>
                </div>

                {Array.isArray(f.facilityPhotos) && f.facilityPhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {f.facilityPhotos.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`Cơ sở ${f.shopName} ${idx + 1}`}
                        className="w-28 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ))}
                  </div>
                )}

                {f.adminNote && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {f.adminNote} ({f.reviewedBy} • {f.reviewedAt})
                    </span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                  <input
                    type="text"
                    data-testid={`admin-fac-note-${f.shopId}`}
                    value={facNotes[f.shopId] || ''}
                    onChange={(e) => setFacNotes((prev) => ({ ...prev, [f.shopId]: e.target.value }))}
                    placeholder="Ghi chú thẩm định cơ sở vật chất / chứng chỉ..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    data-testid={`admin-fac-approve-${f.shopId}`}
                    disabled={busy}
                    onClick={() => handleReviewFacility(f.shopId, 'APPROVE')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Phê duyệt cơ sở &amp; Mở đặt lịch</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`admin-fac-reject-${f.shopId}`}
                    disabled={busy}
                    onClick={() => handleReviewFacility(f.shopId, 'REJECT')}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Từ chối</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= SUB-TAB 2: DEPOSIT POLICY, COMMISSION RATES & SETTLEMENT LEDGER ================= */}
      {subTab === 'policy_settlement' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Policy Config Form */}
          <form
            onSubmit={handleSaveConfig}
            className="xl:col-span-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 text-xs h-fit"
          >
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Scissors className="w-4 h-4 text-rose-500" />
                Chính sách Tiền cọc &amp; Hoa hồng Dịch vụ
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Sàn thu hộ tiền cọc ngay khi khách đặt lịch để ngăn bom lịch và trích hoa hồng khi hoàn tất ca.
              </p>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Tỷ lệ Tiền cọc giữ chỗ trên sàn (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  data-testid="admin-svc-deposit-pct"
                  value={cfgForm.depositPercent}
                  onChange={(e) =>
                    setCfgForm({ ...cfgForm, depositPercent: Number(e.target.value) || 30 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Tỷ lệ bồi hoàn cọc cho Shop khi khách bom lịch (%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  data-testid="admin-svc-noshow-pct"
                  value={cfgForm.noShowShopCompPercent}
                  onChange={(e) =>
                    setCfgForm({ ...cfgForm, noShowShopCompPercent: Number(e.target.value) || 80 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                <div className="font-extrabold text-slate-800 dark:text-slate-100">
                  Biểu Hoa hồng sàn theo nhóm dịch vụ (%):
                </div>
                {SERVICE_CATEGORIES.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-300">{c.shortLabel}</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={cfgForm.commissionRates?.[c.id] ?? 10}
                      onChange={(e) =>
                        setCfgForm({
                          ...cfgForm,
                          commissionRates: {
                            ...(cfgForm.commissionRates || {}),
                            [c.id]: Number(e.target.value) || 10,
                          },
                        })
                      }
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-right"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              data-testid="admin-svc-config-save-btn"
              disabled={busy}
              className="w-full px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>Lưu Chính sách Cọc &amp; Hoa hồng</span>
            </button>
          </form>

          {/* Service Booking Deposit & Commission Ledger */}
          <div
            data-testid="admin-svc-bookings-ledger"
            className="xl:col-span-8 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-500" />
              Bảng Đối soát Cọc Đặt lịch &amp; Hoa hồng Dịch vụ ({bookings.length} lượt)
            </h3>

            {bookings.length === 0 ? (
              <div className="py-10 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                Chưa phát sinh lượt đặt lịch dịch vụ Pet Shop nào.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-2">Mã &amp; Dịch vụ</th>
                      <th className="py-2 px-2">Khách &amp; Thú cưng</th>
                      <th className="py-2 px-2 text-right">Tổng tiền</th>
                      <th className="py-2 px-2 text-right">Tiền cọc sàn</th>
                      <th className="py-2 px-2 text-right">Hoa hồng sàn</th>
                      <th className="py-2 pl-2 text-right">Thực nhận Shop</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {bookings.map((b) => (
                      <tr key={b.id} data-testid={`admin-sbk-row-${b.id}`}>
                        <td className="py-2.5 pr-2">
                          <div className="font-mono font-black text-orange-600">#{b.id}</div>
                          <div className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                            {b.serviceName}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {b.slotDate} ({b.slotTime}) • {b.status}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-bold">{b.customerName}</div>
                          <div className="text-[11px] text-slate-500">
                            {b.petName} ({b.petWeightKg}kg • {b.weightTierLabel})
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                          {formatCurrency(b.totalPrice)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-sky-600 tabular-nums">
                          <div>{formatCurrency(b.depositAmount)}</div>
                          <div className="text-[10px] font-normal text-slate-500">{b.depositStatus}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-black text-amber-600 tabular-nums">
                          {formatCurrency(b.commissionAmount)} ({b.commissionPercent}%)
                        </td>
                        <td className="py-2.5 pl-2 text-right font-black text-emerald-600 tabular-nums">
                          {formatCurrency(b.shopNetPayout)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminShopServicesGovernance;
