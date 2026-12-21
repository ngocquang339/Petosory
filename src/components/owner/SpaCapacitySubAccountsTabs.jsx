import React, { useState, useEffect, useMemo } from 'react';
import {
  Sliders,
  Users,
  Clock,
  Save,
  PlusCircle,
  UserCheck,
  Lock,
  Unlock,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import {
  spaProfileService,
  SPA_SUB_ACCOUNT_ROLES,
  computeBranchEffectiveSlotCap,
  computeTotalHotelCages,
} from '../../services/spaProfileService';

export const SpaCapacitySubAccountsTabs = ({
  mode = 'capacity', // 'capacity' | 'sub_accounts'
  accountId = 'spa-acct-1',
  branches = [],
  capacities = [],
  subAccounts = [],
  slotCapacitySnapshot = {},
  onChanged,
  onNotify,
  onImpersonateSubAccount,
}) => {
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || 'spb-1');
  const [capDraft, setCapDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  // Create Sub-Account form
  const [subForm, setSubForm] = useState({
    fullName: '',
    email: '',
    staffRole: 'RECEPTIONIST',
    assignedBranchId: branches[0]?.id || 'spb-1',
    permissionsNote: '',
  });

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches[0] || null,
    [branches, selectedBranchId]
  );

  const activeCapacity = useMemo(() => {
    if (!activeBranch) return null;
    return (
      capacities.find((c) => c.branchId === activeBranch.id) || {
        branchId: activeBranch.id,
        spaAccountId: accountId,
        groomingTables: 2,
        bathTubs: 2,
        standardCages: 6,
        vipGlassRooms: 2,
        catZoneCages: 2,
        openHour: '08:00',
        closeHour: '20:30',
        autoCloseFullSlots: true,
        adminMaxSlotCap: null,
      }
    );
  }, [activeBranch, capacities, accountId]);

  useEffect(() => {
    if (activeCapacity) {
      setCapDraft(structuredClone(activeCapacity));
    }
  }, [activeCapacity?.branchId, activeCapacity?.groomingTables, activeCapacity?.bathTubs, activeCapacity?.openHour, activeCapacity?.closeHour, activeCapacity?.adminMaxSlotCap]);

  const mySubAccounts = useMemo(
    () => subAccounts.filter((s) => s.spaAccountId === accountId),
    [subAccounts, accountId]
  );

  const branchNameById = useMemo(() => {
    const m = new Map();
    branches.forEach((b) => m.set(b.id, b.branchName));
    return m;
  }, [branches]);

  const handleSaveCapacity = async (e) => {
    e.preventDefault();
    if (!activeBranch || !capDraft) return;
    setBusy(true);
    try {
      const res = await spaProfileService.updateBranchCapacity(activeBranch.id, {
        groomingTables: Number(capDraft.groomingTables) || 1,
        bathTubs: Number(capDraft.bathTubs) || 1,
        standardCages: Number(capDraft.standardCages) || 0,
        vipGlassRooms: Number(capDraft.vipGlassRooms) || 0,
        catZoneCages: Number(capDraft.catZoneCages) || 0,
        openHour: capDraft.openHour,
        closeHour: capDraft.closeHour,
      });
      await onChanged?.();
      onNotify?.(
        'success',
        `Đã lưu năng lực phục vụ cho ${activeBranch.branchName}! Ngưỡng hệ thống tự đóng khung giờ kín: ${res.effectiveSlotCap} thú cưng/slot.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu năng lực phục vụ.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubAccount = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await spaProfileService.createSubAccount({
        spaAccountId: accountId,
        ...subForm,
      });
      setSubForm({
        fullName: '',
        email: '',
        staffRole: 'RECEPTIONIST',
        assignedBranchId: branches[0]?.id || 'spb-1',
        permissionsNote: '',
      });
      await onChanged?.();
      onNotify?.('success', 'Đã tạo tài khoản nhân viên nội bộ mới (không lộ mật khẩu gốc) và ghi Audit Log!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể tạo tài khoản nhân viên.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSubStatus = async (sub) => {
    const nextStatus = sub.status === 'DISABLED' ? 'ACTIVE' : 'DISABLED';
    setBusy(true);
    try {
      await spaProfileService.updateSubAccount(sub.id, { status: nextStatus });
      await onChanged?.();
      onNotify?.(
        'success',
        nextStatus === 'ACTIVE'
          ? `Đã mở khóa tài khoản nhân viên ${sub.fullName}.`
          : `Đã khóa quyền truy cập của nhân viên ${sub.fullName}.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật trạng thái nhân viên.');
    } finally {
      setBusy(false);
    }
  };

  // ===================== MODE 1: CAPACITY SETUP =====================
  if (mode === 'capacity') {
    const effectiveCap = capDraft ? computeBranchEffectiveSlotCap(capDraft) : 2;
    const totalCages = capDraft ? computeTotalHotelCages(capDraft) : 0;
    const liveSnap = activeBranch ? slotCapacitySnapshot[activeBranch.id] : null;

    return (
      <div className="space-y-5 text-xs" data-testid="spa-capacity-setup-panel">
        {/* Branch Switcher */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
          <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-purple-600" />
            <span>Chọn chi nhánh cần khai báo năng lực phục vụ:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                data-testid={`spa-cap-branch-btn-${b.id}`}
                onClick={() => setSelectedBranchId(b.id)}
                className={`px-3.5 py-2 rounded-xl font-bold border transition-colors cursor-pointer ${
                  activeBranch?.id === b.id
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {b.branchName}
              </button>
            ))}
          </div>
        </div>

        {activeBranch && capDraft && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Capacity Form */}
            <form
              onSubmit={handleSaveCapacity}
              data-testid="spa-capacity-form"
              className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
            >
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-600" />
                  Khai báo Năng lực Phục vụ — {activeBranch.branchName}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Admin dùng trực tiếp thông số này làm ngưỡng giới hạn hệ thống để tự động đóng khung giờ đã kín chỗ, tránh nhận quá tải.
                </p>
              </div>

              {/* Grooming & Bathing Infrastructure */}
              <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/50 space-y-3">
                <h4 className="font-black text-purple-900 dark:text-purple-100">
                  1. Hạ tầng Spa &amp; Grooming (Tính ngưỡng tối đa mỗi khung giờ)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Số bàn cắt tỉa (Grooming Tables)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      data-testid="spa-cap-tables"
                      value={capDraft.groomingTables}
                      onChange={(e) =>
                        setCapDraft({ ...capDraft, groomingTables: Number(e.target.value) || 1 })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Số bồn tắm sục (Bath Tubs)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      data-testid="spa-cap-tubs"
                      value={capDraft.bathTubs}
                      onChange={(e) =>
                        setCapDraft({ ...capDraft, bathTubs: Number(e.target.value) || 1 })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black"
                    />
                  </div>
                </div>
              </div>

              {/* Pet Hotel Cages by Room Tier */}
              <div className="p-4 rounded-2xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-800/50 space-y-3">
                <h4 className="font-black text-sky-900 dark:text-sky-100">
                  2. Sức chứa Chuồng lưu trú Khách sạn chia theo Hạng phòng
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Chuồng thường
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      data-testid="spa-cap-std-cages"
                      value={capDraft.standardCages}
                      onChange={(e) =>
                        setCapDraft({ ...capDraft, standardCages: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Phòng kính VIP
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      data-testid="spa-cap-vip-rooms"
                      value={capDraft.vipGlassRooms}
                      onChange={(e) =>
                        setCapDraft({ ...capDraft, vipGlassRooms: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Khu tách riêng cho Mèo
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      data-testid="spa-cap-cat-cages"
                      value={capDraft.catZoneCages}
                      onChange={(e) =>
                        setCapDraft({ ...capDraft, catZoneCages: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black"
                    />
                  </div>
                </div>
              </div>

              {/* Working Hours */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-500" />
                  3. Giờ mở cửa / đóng cửa nhận khách
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Giờ mở cửa</label>
                    <input
                      type="time"
                      data-testid="spa-cap-open-hour"
                      value={capDraft.openHour || '08:00'}
                      onChange={(e) => setCapDraft({ ...capDraft, openHour: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-black"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Giờ đóng cửa</label>
                    <input
                      type="time"
                      data-testid="spa-cap-close-hour"
                      value={capDraft.closeHour || '20:30'}
                      onChange={(e) => setCapDraft({ ...capDraft, closeHour: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-black"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                data-testid="spa-capacity-save-btn"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>Lưu Năng lực Phục vụ &amp; Đồng bộ Ngưỡng đặt lịch</span>
              </button>
            </form>

            {/* Right 5 cols: System Enforcement Preview */}
            <div className="xl:col-span-5 space-y-4">
              <div
                data-testid="spa-capacity-summary-card"
                className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
              >
                <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Ngưỡng Chống Quá Tải Hệ thống (Admin)
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
                    <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300">
                      Giới hạn Spa / Khung giờ
                    </div>
                    <div className="text-2xl font-black text-purple-900 dark:text-white mt-0.5 tabular-nums" data-testid="spa-effective-slot-cap">
                      {effectiveCap} bé
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      min(bàn cắt, bồn tắm{capDraft.adminMaxSlotCap ? `, trần Admin ${capDraft.adminMaxSlotCap}` : ''})
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                    <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                      Tổng sức chứa Khách sạn
                    </div>
                    <div className="text-2xl font-black text-sky-900 dark:text-white mt-0.5 tabular-nums">
                      {totalCages} chỗ
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      {capDraft.standardCages} thường • {capDraft.vipGlassRooms} VIP • {capDraft.catZoneCages} mèo
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold">
                  {capDraft.autoCloseFullSlots !== false
                    ? `✓ Tự động đóng khung giờ kín chỗ đang BẬT — khi đạt ${effectiveCap}/${effectiveCap} lượt đặt, khách không thể đặt chồng quá tải.`
                    : '⚠ Tự động đóng khung giờ đang TẮT bởi Admin.'}
                </div>
              </div>

              {liveSnap && (
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
                  <div className="font-black text-slate-900 dark:text-white">
                    Khung giờ tự sinh ngày mai ({liveSnap.date})
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" data-testid="spa-capacity-live-slots">
                    {(liveSnap.slots || []).map((sl) => (
                      <div
                        key={sl.time}
                        className={`p-2 rounded-xl border text-center ${
                          sl.available
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                        }`}
                      >
                        <div className="font-black text-slate-900 dark:text-white">{sl.time}</div>
                        <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                          {sl.bookedCount}/{sl.capacity} bé
                        </div>
                        <div className={`text-[9.5px] font-black ${sl.available ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {sl.available ? 'Đang mở' : 'Tự động đóng'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===================== MODE 2: INTERNAL STAFF SUB-ACCOUNTS (RBAC) =====================
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 text-xs" data-testid="spa-subaccounts-panel">
      {/* Left 5 cols: Create Sub-Account Form */}
      <form
        onSubmit={handleCreateSubAccount}
        data-testid="spa-sub-create-form"
        className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5 h-fit"
      >
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-600" />
            Tạo Tài khoản Nhân viên Nội bộ (Sub-account)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Phân quyền tách biệt cho Lễ tân, Thợ Groomer và Kế toán mà không chia sẻ mật khẩu tài khoản gốc. Mọi thao tác được Admin lưu Audit Log.
          </p>
        </div>

        <input
          type="text"
          required
          data-testid="spa-sub-name"
          value={subForm.fullName}
          onChange={(e) => setSubForm({ ...subForm, fullName: e.target.value })}
          placeholder="Họ và tên nhân viên (VD: Trần Hải Yến)"
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
        />

        <input
          type="email"
          required
          data-testid="spa-sub-email"
          value={subForm.email}
          onChange={(e) => setSubForm({ ...subForm, email: e.target.value })}
          placeholder="Email đăng nhập riêng (VD: yen.groomer@petosory.vn)"
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
        />

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Vai trò phân quyền</label>
          <select
            data-testid="spa-sub-role"
            value={subForm.staffRole}
            onChange={(e) => setSubForm({ ...subForm, staffRole: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
          >
            {Object.values(SPA_SUB_ACCOUNT_ROLES).map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 mt-1">
            {SPA_SUB_ACCOUNT_ROLES[subForm.staffRole]?.description}
          </p>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Chi nhánh trực thuộc</label>
          <select
            data-testid="spa-sub-branch"
            value={subForm.assignedBranchId}
            onChange={(e) => setSubForm({ ...subForm, assignedBranchId: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchName}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          value={subForm.permissionsNote}
          onChange={(e) => setSubForm({ ...subForm, permissionsNote: e.target.value })}
          placeholder="Ghi chú phạm vi phụ trách (tùy chọn)..."
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
        />

        <button
          type="submit"
          data-testid="spa-sub-create-btn"
          disabled={busy}
          className="w-full px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Cấp Tài khoản Nhân viên mới</span>
        </button>
      </form>

      {/* Right 7 cols: Staff Accounts List + Impersonation RBAC Test */}
      <div
        data-testid="spa-subaccounts-list"
        className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
      >
        <div>
          <h4 className="text-sm font-black text-slate-900 dark:text-white">
            Danh sách Tài khoản Nhân viên nội bộ ({mySubAccounts.length})
          </h4>
          <p className="text-[11px] text-slate-500">
            Bấm “Vào phiên nhân viên” để trải nghiệm đúng giao diện &amp; quyền bị giới hạn của từng vai trò (mọi thao tác sẽ ghi nhận Audit Log dưới tên tài khoản con đó).
          </p>
        </div>

        <div className="space-y-2.5">
          {mySubAccounts.map((sub) => {
            const roleMeta = SPA_SUB_ACCOUNT_ROLES[sub.staffRole] || SPA_SUB_ACCOUNT_ROLES.RECEPTIONIST;
            const disabled = sub.status === 'DISABLED';
            return (
              <div
                key={sub.id}
                data-testid={`spa-sub-card-${sub.id}`}
                className={`p-3.5 rounded-xl border space-y-2 ${
                  disabled
                    ? 'border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/40 opacity-70'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-slate-900 dark:text-white text-sm">
                        {sub.fullName}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${roleMeta.badgeCls}`}>
                        {roleMeta.shortLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          disabled ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {disabled ? 'Đã khóa' : 'Đang hoạt động'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {sub.email} • Chi nhánh: {branchNameById.get(sub.assignedBranchId) || 'Đống Đa'}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      {sub.permissionsNote || roleMeta.description}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {!disabled && onImpersonateSubAccount && (
                      <button
                        type="button"
                        data-testid={`spa-sub-impersonate-${sub.id}`}
                        onClick={() => onImpersonateSubAccount(sub)}
                        className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Vào phiên nhân viên</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`spa-sub-toggle-${sub.id}`}
                      disabled={busy}
                      onClick={() => handleToggleSubStatus(sub)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {disabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{disabled ? 'Mở khóa' : 'Khóa'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SpaCapacitySubAccountsTabs;
