import React, { useEffect, useState } from 'react';
import {
  PawPrint,
  ShieldCheck,
  QrCode,
  Flag,
  Lock,
  Save,
  Ban,
  CheckCircle2,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import { spaPetCrmService } from '../../services/spaPetCrmService';
import { formatCurrency } from '../../utils/helpers';

export const AdminSpaPetCrmPanel = ({ onNotify }) => {
  const [crm, setCrm] = useState(() => spaPetCrmService.getStateSync());
  const [maskPhone, setMaskPhone] = useState(true);
  const [maxRemWeek, setMaxRemWeek] = useState('2');
  const [savingCfg, setSavingCfg] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadState = async () => {
    const data = await spaPetCrmService.getState();
    setCrm(data);
    if (data?.config) {
      setMaskPhone(data.config.maskPhoneAfterService !== false);
      setMaxRemWeek(String(data.config.maxAutoRemindersPerWeek ?? 2));
    }
  };

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:spa-pet-crm-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-pet-crm-updated', onUpd);
  }, []);

  const handleSaveCfg = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await spaPetCrmService.adminUpdateCrmConfig({
        maskPhoneAfterService: maskPhone,
        maxAutoRemindersPerWeek: Number(maxRemWeek) || 2,
      });
      await loadState();
      onNotify?.(
        'success',
        `Đã lưu chính sách Admin Pet CRM: ${maskPhone ? 'Ẩn SĐT thật sau dịch vụ' : 'Cho hiện SĐT'} • Tối đa ${maxRemWeek} tin nhắc/tuần.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu cấu hình Pet CRM.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleToggleFreezeCombo = async (pass, freeze) => {
    setBusyId(pass.id);
    try {
      await spaPetCrmService.adminToggleComboEscrowFreeze(pass.id, {
        freeze,
        reason: freeze
          ? 'Admin đóng băng quỹ gói combo để bảo vệ khách khi kiểm tra rủi ro Spa'
          : '',
      });
      await loadState();
      onNotify?.(
        freeze ? 'info' : 'success',
        freeze
          ? `Đã đóng băng ký quỹ gói "${pass.comboTitle}" (${formatCurrency(pass.escrowHeldAmount)}).`
          : `Đã mở khóa ký quỹ gói "${pass.comboTitle}".`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật trạng thái quỹ combo.');
    } finally {
      setBusyId('');
    }
  };

  const handleModerateFlag = async (flag, status) => {
    setBusyId(flag.id);
    try {
      await spaPetCrmService.adminModerateInternalFlag(flag.id, {
        status,
        reason:
          status === 'REMOVED_SUBJECTIVE'
            ? 'Gỡ bỏ nhãn gắn cảm tính / thiếu căn cứ khách quan theo chính sách bảo vệ khách hàng'
            : 'Xác nhận ghi chú chăm sóc chuyên môn khách quan hợp lệ',
      });
      await loadState();
      onNotify?.(
        status === 'REMOVED_SUBJECTIVE' ? 'info' : 'success',
        status === 'REMOVED_SUBJECTIVE'
          ? `Đã gỡ bỏ nhãn cảm tính đối với khách ${flag.customerName}!`
          : `Đã duyệt ghi chú chuyên môn khách quan.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể kiểm duyệt nhãn khách hàng.');
    } finally {
      setBusyId('');
    }
  };

  const passports = crm.passports || [];
  const passes = crm.passes || [];
  const flags = crm.internalFlags || [];
  const totalEscrowHeld = passes.reduce((s, p) => s + (Number(p.escrowHeldAmount) || 0), 0);
  const totalEscrowReleased = passes.reduce((s, p) => s + (Number(p.escrowReleasedAmount) || 0), 0);

  return (
    <div className="space-y-5 text-xs">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Kho Pet Passport trung tâm</span>
          <p className="text-2xl font-black text-purple-600 mt-1 tabular-nums">{passports.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Quỹ Combo đang ký quỹ</span>
          <p className="text-xl font-black text-sky-600 mt-1 tabular-nums">{formatCurrency(totalEscrowHeld)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Đã giải ngân dần (theo buổi)</span>
          <p className="text-xl font-black text-emerald-600 mt-1 tabular-nums">{formatCurrency(totalEscrowReleased)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Nhãn nội bộ cần giám sát</span>
          <p className="text-2xl font-black text-amber-600 mt-1 tabular-nums">{flags.length}</p>
        </div>
      </div>

      {/* 1. Admin Privacy & Anti-Spam Policy Config */}
      <form
        onSubmit={handleSaveCfg}
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              data-testid="admin-crm-mask-phone-chk"
              checked={maskPhone}
              onChange={(e) => setMaskPhone(e.target.checked)}
              className="rounded text-rose-600"
            />
            <Lock className="w-3.5 h-3.5 text-rose-600" />
            <span>Ẩn số điện thoại thật của khách sau khi hoàn tất dịch vụ (chống giao dịch ngoài sàn)</span>
          </label>
          <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
            <span>Tần suất nhắc lịch tối đa / tuần:</span>
            <input
              type="number"
              min="1"
              max="10"
              data-testid="admin-crm-max-rem-input"
              value={maxRemWeek}
              onChange={(e) => setMaxRemWeek(e.target.value)}
              className="w-16 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-center font-black"
            />
            <span className="text-slate-500">tin/tuần</span>
          </label>
        </div>
        <button
          type="submit"
          data-testid="admin-crm-cfg-save-btn"
          disabled={savingCfg}
          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-rose-600 text-white font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Lưu chính sách CRM
        </button>
      </form>

      {/* 2. Prepaid Combo Escrow Ledger (Progressive Release per Used Session) */}
      <div
        data-testid="admin-combo-escrow-section"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs"
      >
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <QrCode className="w-4 h-4 text-sky-600" />
            Tài khoản Ký quỹ Gói Combo Trả trước — Giải ngân dần theo từng buổi sử dụng ({passes.length})
          </h3>
          <p className="text-slate-500 mt-0.5">
            Chống rủi ro Spa gom tiền gói lớn rồi đóng cửa: tiền được giữ tại Escrow và chỉ giải ngân tương ứng mỗi lần Spa quét mã QR check-in thực tế.
          </p>
        </div>

        {passes.length === 0 ? (
          <p className="text-slate-400 py-4 text-center">Chưa có thẻ liệu trình trả trước nào.</p>
        ) : (
          <div className="space-y-2.5">
            {passes.map((ps) => (
              <div
                key={ps.id}
                data-testid={`admin-pass-row-${ps.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-black text-slate-900 dark:text-white">
                    {ps.comboTitle} — Khách: {ps.customerName} (Bé {ps.petName})
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Tiến độ: <strong>{ps.usedSessions}/{ps.totalSessions} buổi</strong> • Đang giữ Ký quỹ:{' '}
                    <strong className="text-sky-600">{formatCurrency(ps.escrowHeldAmount)}</strong> • Đã giải ngân dần:{' '}
                    <strong className="text-emerald-600">{formatCurrency(ps.escrowReleasedAmount)}</strong> • Hoa hồng sàn:{' '}
                    <strong>{formatCurrency(ps.platformCommissionEarned)}</strong>
                  </p>
                  {ps.escrowFrozen && (
                    <p className="text-[10.5px] font-bold text-rose-600">⛔ {ps.escrowFreezeReason}</p>
                  )}
                </div>
                {ps.escrowFrozen ? (
                  <button
                    type="button"
                    data-testid={`admin-combo-unfreeze-${ps.id}`}
                    disabled={busyId === ps.id}
                    onClick={() => handleToggleFreezeCombo(ps, false)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Mở khóa quỹ
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={`admin-combo-freeze-${ps.id}`}
                    disabled={busyId === ps.id}
                    onClick={() => handleToggleFreezeCombo(ps, true)}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Đóng băng quỹ Combo
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Moderation of Spa Internal Customer Flags & Central Pet Profile Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div
          data-testid="admin-flags-moderation"
          className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Flag className="w-4 h-4 text-amber-600" />
            Giám sát Nhãn đánh dấu Khách hàng / Ghi chú nội bộ Spa ({flags.length})
          </h3>
          {flags.length === 0 ? (
            <p className="text-slate-400 py-4 text-center">Chưa có nhãn đánh dấu nào từ Spa.</p>
          ) : (
            flags.map((fl) => (
              <div
                key={fl.id}
                data-testid={`admin-flag-row-${fl.id}`}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-800 dark:text-white">
                    [{fl.flagType}] {fl.customerName} (Bé {fl.petName})
                  </span>
                  <span
                    data-testid={`admin-flag-status-${fl.id}`}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      fl.moderationStatus === 'REMOVED_SUBJECTIVE'
                        ? 'bg-rose-100 text-rose-700'
                        : fl.moderationStatus === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {fl.moderationStatus}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">"{fl.note}" — bởi {fl.createdBy}</p>
                {fl.moderationStatus === 'ACTIVE' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      data-testid={`admin-flag-approve-${fl.id}`}
                      disabled={busyId === fl.id}
                      onClick={() => handleModerateFlag(fl, 'APPROVED')}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Duyệt khách quan
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-flag-remove-${fl.id}`}
                      disabled={busyId === fl.id}
                      onClick={() => handleModerateFlag(fl, 'REMOVED_SUBJECTIVE')}
                      className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3 h-3" />
                      Gỡ nhãn cảm tính / sai sự thật
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Central Pet Profile Vault */}
        <div
          data-testid="admin-pet-vault"
          className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <PawPrint className="w-4 h-4 text-purple-600" />
            Kho Dữ liệu Pet Profile Trung tâm ({passports.length})
          </h3>
          <div className="space-y-2">
            {passports.map((pp) => (
              <div
                key={pp.id}
                data-testid={`admin-vault-pp-${pp.id}`}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900 dark:text-white">
                    {pp.species === 'cat' ? '🐱' : '🐶'} {pp.petName} ({pp.breed} • {pp.weightKg}kg)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      pp.shareWithShops ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {pp.shareWithShops ? 'Shop Consent: CÓ' : 'Shop Consent: KHÔNG'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Chủ: <strong>{pp.ownerName}</strong> • SĐT gốc (chỉ Admin):{' '}
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-200">{pp.ownerPhone}</span>
                </p>
                <p className="text-[10.5px] text-slate-500">
                  Dị ứng: {(pp.allergies || []).join(', ') || 'Không'} • Ghi chú Spa: {pp.spaProfessionalNotes?.length || 0}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSpaPetCrmPanel;
