import React, { useEffect, useState } from 'react';
import {
  FileLock2,
  ShieldCheck,
  Video,
  BookOpen,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Ban,
  RotateCcw,
  Save,
  Car,
  Timer,
  FileCheck2,
  Star,
  Wallet,
} from 'lucide-react';
import {
  spaCareOpsService,
  SKIN_CONDITIONS,
  COAT_CONDITIONS,
  PET_TAXI_STEPS,
  ESCROW_STATUS_META,
} from '../../services/spaCareOpsService';
import { formatCurrency } from '../../utils/helpers';

const ADJ_BADGE = {
  PENDING_CUSTOMER: { label: 'Chờ Khách xác nhận điện tử', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  ACCEPTED: { label: 'Khách đã Đồng ý (Đã cộng tiền)', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  REJECTED_KEEP_BASE: { label: 'Khách từ chối (Giữ gói cơ bản)', cls: 'bg-sky-100 text-sky-800 border-sky-300' },
  REJECTED_CANCELLED: { label: 'Khách từ chối & Hủy lịch', cls: 'bg-rose-100 text-rose-700 border-rose-300' },
};

export const AdminSpaCareOpsPanel = ({ onNotify }) => {
  const [opsState, setOpsState] = useState(() => spaCareOpsService.getStateSync());
  const [minDiaryInput, setMinDiaryInput] = useState(
    String(spaCareOpsService.getStateSync()?.config?.minDailyDiaryUpdates || 2)
  );
  const [escrowHoldInput, setEscrowHoldInput] = useState(
    String(spaCareOpsService.getStateSync()?.config?.escrowHoldHours || 72)
  );
  const [enforcePriceLock, setEnforcePriceLock] = useState(true);
  const [requireOwnerOnlyCamera, setRequireOwnerOnlyCamera] = useState(true);
  const [savingCfg, setSavingCfg] = useState(false);
  const [busyCamId, setBusyCamId] = useState('');
  const [busyEscrowId, setBusyEscrowId] = useState('');

  const loadState = async () => {
    const data = await spaCareOpsService.getState();
    setOpsState(data);
    if (data?.config) {
      setMinDiaryInput(String(data.config.minDailyDiaryUpdates ?? 2));
      setEscrowHoldInput(String(data.config.escrowHoldHours ?? 72));
      setEnforcePriceLock(data.config.enforcePriceLock !== false);
      setRequireOwnerOnlyCamera(data.config.requireOwnerOnlyCamera !== false);
    }
  };

  useEffect(() => {
    loadState();
    const onUpdated = () => loadState();
    window.addEventListener('petosory:spa-care-ops-updated', onUpdated);
    return () => window.removeEventListener('petosory:spa-care-ops-updated', onUpdated);
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      const updated = await spaCareOpsService.adminUpdateCareOpsConfig({
        minDailyDiaryUpdates: Number(minDiaryInput) || 2,
        escrowHoldHours: Number(escrowHoldInput) || 72,
        enforcePriceLock,
        requireOwnerOnlyCamera,
      });
      await loadState();
      if (onNotify) {
        onNotify(
          'success',
          `Đã lưu quy chuẩn Admin: Nhật ký tối thiểu ${updated?.config?.minDailyDiaryUpdates || minDiaryInput} lần/ngày • Giữ ký quỹ ${updated?.config?.escrowHoldHours || escrowHoldInput}h sau Check-out.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err?.message || 'Không thể lưu cấu hình vận hành.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleEscrowAction = async (co, action) => {
    setBusyEscrowId(co.bookingId);
    try {
      await spaCareOpsService.adminManageEscrow(co.bookingId, { action });
      await loadState();
      if (onNotify) {
        onNotify(
          action === 'RELEASE' ? 'success' : 'info',
          action === 'RELEASE'
            ? `Đã giải ngân ròng ${formatCurrency(co.netPayoutToSpa)} cho Spa (ca ${co.bookingId})!`
            : action === 'FREEZE'
            ? `Đã tạm đóng băng ký quỹ ca ${co.bookingId} để xử lý khiếu nại.`
            : `Đã gỡ đóng băng, tiếp tục đếm ngược ký quỹ ca ${co.bookingId}.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err?.message || 'Không thể cập nhật trạng thái ký quỹ.');
    } finally {
      setBusyEscrowId('');
    }
  };

  const handleToggleRevokeCamera = async (cam, revoke) => {
    setBusyCamId(cam.bookingId);
    try {
      await spaCareOpsService.upsertBoardingCamera(cam.bookingId, {
        adminRevoked: revoke,
        adminRevokeReason: revoke
          ? 'Admin tạm thu hồi luồng Camera để rà soát quyền riêng tư & bảo mật đường truyền'
          : '',
      });
      await loadState();
      if (onNotify) {
        onNotify(
          revoke ? 'info' : 'success',
          revoke
            ? `Đã thu hồi quyền phát Camera "${cam.cageLabel}" (ca ${cam.bookingId}).`
            : `Đã khôi phục quyền phát Camera "${cam.cageLabel}" cho đúng chủ thú cưng.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err?.message || 'Không thể cập nhật quyền Camera.');
    } finally {
      setBusyCamId('');
    }
  };

  const checkins = opsState.checkins || [];
  const adjustments = opsState.adjustments || [];
  const cameras = opsState.cameras || [];
  const petTaxiTrips = opsState.petTaxiTrips || [];
  const checkouts = opsState.checkouts || [];
  const compliance = opsState.boardingCompliance || [];
  const immutableCount = checkins.filter((c) => c.isImmutable).length;
  const activeCamerasCount = cameras.filter((c) => c.isLive && !c.adminRevoked).length;

  const formatCountdownText = (releaseIso) => {
    if (!releaseIso) return 'Chưa kích hoạt';
    const diffMs = new Date(releaseIso).getTime() - Date.now();
    if (diffMs <= 0) return 'Đã hết hạn giữ ký quỹ — Sẵn sàng giải ngân';
    const totalMins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `Còn ${hrs} giờ ${mins} phút trước hạn giải ngân`;
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Biên bản Check-in bất biến</span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {immutableCount} <span className="text-xs font-bold text-slate-400">/ {checkins.length}</span>
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Phiếu phụ phí tại chỗ</span>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1 tabular-nums">
            {adjustments.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Định mức Nhật ký / ngày</span>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {opsState.config?.minDailyDiaryUpdates || 2} lần
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Camera chuồng đang phát</span>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {activeCamerasCount} <span className="text-xs font-bold text-slate-400">/ {cameras.length}</span>
          </p>
        </div>
      </div>

      {/* SECTION 1: Admin Rules — Min Daily Diary, Price Lock & Owner-Only Camera */}
      <div
        data-testid="admin-diary-camera-gov"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-5 shadow-xs"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-rose-600" />
              Quy chuẩn Vận hành: Định mức Nhật ký Lưu trú, Khóa tự sửa giá &amp; Phân quyền Camera
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Admin cấu hình ngưỡng tối thiểu cập nhật nhật ký khách sạn thú cưng, khóa tự cộng phụ phí và giám sát đường truyền Camera chính chủ.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSaveConfig}
          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
              <span>Nhật ký lưu trú tối thiểu / ngày:</span>
              <input
                type="number"
                min="1"
                max="10"
                data-testid="admin-min-diary-input"
                value={minDiaryInput}
                onChange={(e) => setMinDiaryInput(e.target.value)}
                className="w-16 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-center font-black"
              />
              <span className="text-slate-500">lần/ngày</span>
            </label>

            <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
              <span>Giữ ký quỹ sau Check-out:</span>
              <input
                type="number"
                min="1"
                max="336"
                data-testid="admin-escrow-hours-input"
                value={escrowHoldInput}
                onChange={(e) => setEscrowHoldInput(e.target.value)}
                className="w-20 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-center font-black"
              />
              <span className="text-slate-500">giờ</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={enforcePriceLock}
                onChange={(e) => setEnforcePriceLock(e.target.checked)}
                className="rounded border-slate-300 text-rose-600"
              />
              <span>Khóa Spa tự sửa tổng tiền (bắt buộc Khách ký)</span>
            </label>

            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requireOwnerOnlyCamera}
                onChange={(e) => setRequireOwnerOnlyCamera(e.target.checked)}
                className="rounded border-slate-300 text-rose-600"
              />
              <span>Camera chỉ đúng Chủ thú cưng xem được</span>
            </label>
          </div>

          <button
            type="submit"
            data-testid="admin-care-cfg-save-btn"
            disabled={savingCfg}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-rose-600 hover:bg-slate-800 dark:hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingCfg ? 'Đang lưu...' : 'Lưu quy chuẩn Admin'}</span>
          </button>
        </form>

        {/* Boarding Diary Compliance & Camera Permissions Split */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Diary SLA Compliance */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-sky-600" />
              Giám sát Tuân thủ Nhật ký Lưu trú hôm nay ({compliance.length})
            </h4>
            {compliance.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
                Chưa có ca lưu trú khách sạn nào đang hoạt động hôm nay.
              </p>
            ) : (
              <div className="space-y-2">
                {compliance.map((row) => (
                  <div
                    key={row.bookingId}
                    data-testid={`admin-diary-compliance-${row.bookingId}`}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-black text-slate-800 dark:text-white">
                        Bé {row.petName} — {row.contactName || row.bookingCode || row.bookingId}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Ca {row.bookingCode || row.bookingId} • Trạng thái: {row.visitStatus}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 ${
                          row.compliantToday
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {row.compliantToday ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {row.todayDiaryCount} / {row.minRequiredPerDay} lần •{' '}
                        {row.compliantToday ? 'Đạt chuẩn' : 'Thiếu nhật ký'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Owner-Only Camera Governance */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Video className="w-4 h-4 text-rose-500" />
              Phân quyền Đường truyền Camera Chuồng ({cameras.length})
            </h4>
            {cameras.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
                Chưa có luồng Camera chuồng nào được Spa kích hoạt.
              </p>
            ) : (
              <div className="space-y-2">
                {cameras.map((cam) => (
                  <div
                    key={cam.bookingId}
                    data-testid={`admin-camera-row-${cam.bookingId}`}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-black text-slate-800 dark:text-white">
                        {cam.cageLabel} ({cam.bookingId})
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Chủ duy nhất được phép xem: <strong className="text-sky-700 dark:text-sky-300">{cam.ownerEmail || cam.customerUserId}</strong>
                      </p>
                      {cam.adminRevoked && (
                        <p className="text-[10.5px] font-bold text-rose-600">
                          Đã thu hồi: {cam.adminRevokeReason}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {cam.adminRevoked ? (
                        <button
                          type="button"
                          data-testid={`admin-cam-restore-${cam.bookingId}`}
                          disabled={busyCamId === cam.bookingId}
                          onClick={() => handleToggleRevokeCamera(cam, false)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Khôi phục
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`admin-cam-revoke-${cam.bookingId}`}
                          disabled={busyCamId === cam.bookingId}
                          onClick={() => handleToggleRevokeCamera(cam, true)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="w-3 h-3" />
                          Thu hồi quyền xem
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: Immutable Digital Check-in & E-Waiver Evidence Vault */}
      <div
        data-testid="admin-immutable-checkins"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs"
      >
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FileLock2 className="w-5 h-5 text-emerald-600" />
            Kho Lưu trữ Bất biến: Ảnh Tiếp nhận &amp; Biên bản Miễn trừ điện tử ({checkins.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Sau khi Khách hàng ký điện tử, hồ sơ được niêm phong SHA-256 (chặn mọi sửa đổi từ phía Spa) để làm bằng chứng khách quan giải quyết tranh chấp.
          </p>
        </div>

        {checkins.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            Chưa có biên bản Digital Check-in nào được lập.
          </p>
        ) : (
          <div className="space-y-3">
            {checkins.map((chk) => (
              <div
                key={chk.id}
                data-testid={`admin-checkin-item-${chk.bookingId}`}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60 px-2 py-0.5 rounded-lg">
                      {chk.bookingId}
                    </span>
                    <span className="font-black text-slate-900 dark:text-white">
                      Bé {chk.petName} • Chủ ID: {chk.customerUserId || 'Khách hàng'}
                    </span>
                  </div>
                  {chk.isImmutable ? (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10.5px] font-black inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      KHÓA BẤT BIẾN • Đã ký bởi {chk.customerSignatureName}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-extrabold">
                      Chờ Khách ký điện tử
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  {chk.evidenceMedia?.[0]?.url && (
                    <img
                      src={chk.evidenceMedia[0].url}
                      alt="Ảnh tiếp nhận"
                      className="md:col-span-3 w-full h-24 object-cover rounded-xl border border-slate-200"
                    />
                  )}
                  <div className="md:col-span-9 space-y-1.5">
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        Cân thực tế: <strong>{chk.actualWeightKg} kg</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        Da: <strong>{SKIN_CONDITIONS.find((s) => s.id === chk.skinCondition)?.label || chk.skinCondition}</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        Lông: <strong>{COAT_CONDITIONS.find((c) => c.id === chk.coatCondition)?.label || chk.coatCondition}</strong>
                      </span>
                    </div>
                    {chk.preExistingConditions?.length > 0 && (
                      <p className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                        Bệnh nền/Rủi ro khai báo trước: {chk.preExistingConditions.join('; ')}
                      </p>
                    )}
                    <div
                      data-testid={`admin-checkin-hash-${chk.bookingId}`}
                      className="font-mono text-[10.5px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 break-all"
                    >
                      SHA-256 Integrity Hash: {chk.evidenceHash}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 3: On-site Adjustments / Upsell Audit */}
      <div
        data-testid="admin-adjustments-audit"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs"
      >
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-purple-600" />
            Kiểm toán Phiếu Điều chỉnh Phụ phí Tại chỗ ({adjustments.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Mọi khoản tăng tiền tại tiệm đều bị khóa ở tầng API và chỉ có hiệu lực sau khi có chữ ký/xác nhận điện tử từ đúng tài khoản Khách hàng.
          </p>
        </div>

        {adjustments.length === 0 ? (
          <p className="text-xs text-slate-400 py-5 text-center">
            Chưa có phiếu điều chỉnh phụ phí nào.
          </p>
        ) : (
          <div className="space-y-2.5">
            {adjustments.map((adj) => {
              const badge = ADJ_BADGE[adj.status] || ADJ_BADGE.PENDING_CUSTOMER;
              return (
                <div
                  key={adj.id}
                  data-testid={`admin-adj-row-${adj.id}`}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    {adj.proofImageUrl && (
                      <img
                        src={adj.proofImageUrl}
                        alt="Minh chứng phụ phí"
                        className="w-14 h-12 object-cover rounded-lg border border-slate-200 shrink-0"
                      />
                    )}
                    <div>
                      <p className="font-black text-slate-900 dark:text-white">
                        {adj.title} <span className="font-mono text-[11px] text-purple-600">({adj.bookingId})</span>
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Gốc: {formatCurrency(adj.originalPrice)} → Phụ phí:{' '}
                        <strong className="text-orange-600">+{formatCurrency(adj.deltaAmount)}</strong> → Đề xuất:{' '}
                        <strong>{formatCurrency(adj.proposedTotalPrice)}</strong>
                      </p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full border text-[10.5px] font-extrabold ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 4: Pet Taxi Dispatch Timeline & Doorstep Handover Evidence */}
      <div
        data-testid="admin-pet-taxi-evidence"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs"
      >
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Car className="w-5 h-5 text-sky-600" />
            Bằng chứng Đưa đón Pet Taxi &amp; Mốc thời gian Bàn giao ({petTaxiTrips.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Lưu toàn bộ mốc thời gian, ảnh chụp nhận/trả bé tại cửa nhà khách và xác nhận điện tử của Chủ nuôi để phân xử khiếu nại dọc đường.
          </p>
        </div>

        {petTaxiTrips.length === 0 ? (
          <p className="text-xs text-slate-400 py-5 text-center">
            Chưa có chuyến điều phối Pet Taxi nào.
          </p>
        ) : (
          <div className="space-y-3">
            {petTaxiTrips.map((trip) => {
              const stepMeta = PET_TAXI_STEPS.find((s) => s.id === trip.status);
              return (
                <div
                  key={trip.bookingId}
                  data-testid={`admin-taxi-row-${trip.bookingId}`}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 rounded-lg">
                        {trip.bookingId}
                      </span>
                      <span className="font-black text-slate-900 dark:text-white">
                        Bé {trip.petName} • Tài xế: {trip.driverName} ({trip.driverPhone})
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-sky-600 text-white text-[10.5px] font-black">
                      {stepMeta?.label || trip.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                      {trip.pickupPhotoUrl ? (
                        <img src={trip.pickupPhotoUrl} alt="Pickup" className="w-16 h-14 object-cover rounded-lg shrink-0" />
                      ) : null}
                      <div className="text-[11px] space-y-0.5">
                        <p className="font-bold">Đón tại nhà: {trip.pickedUpAt || 'Chưa đón'}</p>
                        <p className={trip.customerConfirmedPickup ? 'text-emerald-600 font-bold' : 'text-amber-600'}>
                          {trip.customerConfirmedPickup
                            ? `✓ Khách xác nhận giao (${trip.customerPickupConfirmedAt})`
                            : 'Chờ khách xác nhận giao bé'}
                        </p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                      {trip.dropoffPhotoUrl ? (
                        <img src={trip.dropoffPhotoUrl} alt="Dropoff" className="w-16 h-14 object-cover rounded-lg shrink-0" />
                      ) : null}
                      <div className="text-[11px] space-y-0.5">
                        <p className="font-bold">Trả tại nhà: {trip.droppedOffAt || 'Chưa trả'}</p>
                        <p className={trip.customerConfirmedDropoff ? 'text-emerald-600 font-bold' : 'text-amber-600'}>
                          {trip.customerConfirmedDropoff
                            ? `✓ Khách xác nhận nhận (${trip.customerDropoffConfirmedAt})`
                            : 'Chờ khách xác nhận nhận bé'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    data-testid={`admin-taxi-hash-${trip.bookingId}`}
                    className="font-mono text-[10.5px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 break-all"
                  >
                    Handover SHA-256 ({trip.timeline?.length || 0} mốc thời gian): {trip.handoverHash}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 5: Check-out Before/After & Escrow Hold Countdown before Payout to Spa */}
      <div
        data-testid="admin-escrow-countdown"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs"
      >
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Timer className="w-5 h-5 text-emerald-600" />
            Check-out Thành phẩm &amp; Đếm ngược Giữ tiền Ký quỹ Giải ngân Spa ({checkouts.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ngay khi Khách bấm xác nhận đón bé an toàn, đồng hồ ký quỹ tự kích hoạt ({opsState.config?.escrowHoldHours || 72} giờ). Admin giải ngân ròng cho Spa hoặc tạm đóng băng nếu có khiếu nại.
          </p>
        </div>

        {checkouts.length === 0 ? (
          <p className="text-xs text-slate-400 py-5 text-center">
            Chưa có hồ sơ bàn giao Check-out nào.
          </p>
        ) : (
          <div className="space-y-3">
            {checkouts.map((co) => {
              const escMeta = ESCROW_STATUS_META[co.escrowStatus] || ESCROW_STATUS_META.AWAITING_CUSTOMER_CONFIRM;
              return (
                <div
                  key={co.bookingId}
                  data-testid={`admin-checkout-row-${co.bookingId}`}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg">
                        {co.bookingId}
                      </span>
                      <span className="font-black text-slate-900 dark:text-white">
                        Bé {co.petName} • Tổng hóa đơn: {formatCurrency(co.finalInvoiceTotal)}
                      </span>
                      {co.customerReviewRating && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-black inline-flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {co.customerReviewRating}/5
                        </span>
                      )}
                    </div>
                    <span
                      data-testid={`admin-escrow-status-${co.bookingId}`}
                      className={`px-2.5 py-1 rounded-full border text-[10.5px] font-black ${escMeta.cls}`}
                    >
                      {escMeta.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                    <div className="lg:col-span-4 grid grid-cols-2 gap-2">
                      <img src={co.beforePhotoUrl} alt="Before" className="w-full h-20 object-cover rounded-lg border border-slate-200" />
                      <img src={co.afterPhotoUrl} alt="After" className="w-full h-20 object-cover rounded-lg border border-emerald-300" />
                    </div>
                    <div className="lg:col-span-5 space-y-1 text-[11px]">
                      <p>
                        Khách xác nhận đón an toàn:{' '}
                        <strong className={co.customerConfirmedSafe ? 'text-emerald-600' : 'text-amber-600'}>
                          {co.customerConfirmedSafe ? `✓ Đã xác nhận (${co.customerConfirmedAt})` : 'Chưa xác nhận'}
                        </strong>
                      </p>
                      <p>
                        Thanh toán phần còn lại:{' '}
                        <strong>{co.remainingPaid ? '✓ Đã thanh toán đủ' : `Chưa trả ${formatCurrency(co.remainingDueAmount)}`}</strong>
                      </p>
                      <p className="text-sky-700 dark:text-sky-300 font-bold">
                        {co.escrowStatus === 'RELEASED'
                          ? `✓ Đã giải ngân ròng ${formatCurrency(co.netPayoutToSpa)} lúc ${co.escrowSettledAt}`
                          : co.escrowStatus === 'FROZEN_DISPUTE'
                          ? `⛔ Đang đóng băng ký quỹ: ${co.escrowAdminNote || 'Tranh chấp'}`
                          : co.customerConfirmedSafe
                          ? `${formatCountdownText(co.escrowReleaseAt)} (Ròng trả Spa: ${formatCurrency(co.netPayoutToSpa)} | Hoa hồng sàn: ${formatCurrency(co.platformCommissionAmount)})`
                          : 'Đồng hồ ký quỹ chỉ bắt đầu khi Khách xác nhận đón bé an toàn'}
                      </p>
                    </div>
                    <div className="lg:col-span-3 flex flex-wrap justify-end gap-2">
                      {co.escrowStatus !== 'RELEASED' && (
                        <button
                          type="button"
                          data-testid={`admin-escrow-release-${co.bookingId}`}
                          disabled={!co.customerConfirmedSafe || busyEscrowId === co.bookingId}
                          onClick={() => handleEscrowAction(co, 'RELEASE')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Giải ngân Spa
                        </button>
                      )}
                      {co.escrowStatus === 'HOLDING_ESCROW' && (
                        <button
                          type="button"
                          data-testid={`admin-escrow-freeze-${co.bookingId}`}
                          disabled={busyEscrowId === co.bookingId}
                          onClick={() => handleEscrowAction(co, 'FREEZE')}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-45"
                        >
                          Đóng băng
                        </button>
                      )}
                      {co.escrowStatus === 'FROZEN_DISPUTE' && (
                        <button
                          type="button"
                          data-testid={`admin-escrow-unfreeze-${co.bookingId}`}
                          disabled={busyEscrowId === co.bookingId}
                          onClick={() => handleEscrowAction(co, 'UNFREEZE')}
                          className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-45"
                        >
                          Gỡ đóng băng
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSpaCareOpsPanel;
