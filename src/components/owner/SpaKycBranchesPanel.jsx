import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Building2,
  Camera,
  FileCheck2,
  PlusCircle,
  Save,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  Upload,
  Award,
  MapPin,
  Sliders,
  Users,
} from 'lucide-react';
import {
  spaProfileService,
  SPA_KYC_STATUS_META,
  INSPECTION_METHODS,
  BRANCH_MEDIA_CATEGORIES,
} from '../../services/spaProfileService';
import SpaCapacitySubAccountsTabs from './SpaCapacitySubAccountsTabs';

const inspectionLabel = (id) =>
  INSPECTION_METHODS.find((m) => m.id === id)?.label || id;

const mediaCatLabel = (id) =>
  BRANCH_MEDIA_CATEGORIES.find((c) => c.id === id)?.label || id;

const HANOI_DISTRICTS = [
  'Q. Đống Đa',
  'Q. Cầu Giấy',
  'Q. Ba Đình',
  'Q. Hoàn Kiếm',
  'Q. Hai Bà Trưng',
  'Q. Thanh Xuân',
  'Q. Tây Hồ',
  'Q. Hoàng Mai',
  'Q. Long Biên',
  'Q. Nam Từ Liêm',
  'Q. Bắc Từ Liêm',
  'Q. Hà Đông',
];

export const SpaKycBranchesPanel = ({
  accountId = 'spa-acct-1',
  onProfileUpdated,
  onImpersonateSubAccount,
}) => {
  const [subTab, setSubTab] = useState('kyc'); // 'kyc' | 'branches' | 'capacity' | 'sub_accounts'
  const [stateData, setStateData] = useState(() => spaProfileService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // KYC form draft
  const [kycDraft, setKycDraft] = useState(null);

  // Branch selection, editor & add-new form
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [branchDraft, setBranchDraft] = useState(null);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [newBranchForm, setNewBranchForm] = useState({
    branchName: '',
    address: '',
    district: 'Q. Tây Hồ',
    openTime: '08:00 - 20:30',
    description: '',
    sterilizationProtocol: 'Đèn UV-C toàn phòng + Khử khuẩn dụng cụ sau mỗi ca',
    sanitizationFrequency: 'Sau mỗi lượt thú cưng & cuối ngày',
    hasCatSeparation: true,
    hasCamera247: true,
    hotelCageTiersText: 'Chuồng Inox 304 tiêu chuẩn, Phòng kính VIP điều hòa',
    equipmentSummary: 'Bồn tắm nước ấm cảm biến, máy sấy ion âm giảm ồn',
  });

  // Media gallery upload & category filter
  const [mediaFilter, setMediaFilter] = useState('ALL');
  const [mediaForm, setMediaForm] = useState({
    category: 'BATH_DRY',
    title: '',
    caption: '',
    imageUrl: '',
  });

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await spaProfileService.getState();
      if (data) {
        setStateData(data);
        const myProf = (data.profiles || []).find((p) => p.id === accountId) || data.profiles?.[0];
        if (myProf) {
          setKycDraft((prev) => prev || structuredClone(myProf));
          onProfileUpdated?.(myProf);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [accountId, onProfileUpdated]);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:spa-profiles-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-profiles-updated', onUpd);
  }, [loadState]);

  const profile = useMemo(() => {
    return (
      (stateData?.profiles || []).find((p) => p.id === accountId) ||
      stateData?.profiles?.[0] ||
      null
    );
  }, [stateData, accountId]);

  const myBranches = useMemo(
    () => (stateData?.branches || []).filter((b) => b.spaAccountId === accountId),
    [stateData, accountId]
  );

  const activeBranch = useMemo(() => {
    if (selectedBranchId) {
      const found = myBranches.find((b) => b.id === selectedBranchId);
      if (found) return found;
    }
    return myBranches[0] || null;
  }, [myBranches, selectedBranchId]);

  // Sync editor draft whenever activeBranch changes
  useEffect(() => {
    if (activeBranch) {
      setBranchDraft({
        ...structuredClone(activeBranch),
        hotelCageTiersText: (activeBranch.hotelCageTiers || []).join(', '),
      });
    }
  }, [activeBranch?.id, activeBranch?.contentModerationStatus]);

  const branchMedia = useMemo(() => {
    if (!activeBranch) return [];
    const list = (stateData?.media || []).filter((m) => m.branchId === activeBranch.id);
    if (mediaFilter === 'ALL') return list;
    return list.filter((m) => m.category === mediaFilter);
  }, [stateData, activeBranch, mediaFilter]);

  const handleSubmitKyc = async (e) => {
    e.preventDefault();
    if (!kycDraft) return;
    setBusy(true);
    try {
      const updated = await spaProfileService.submitKycProfile(accountId, kycDraft);
      setKycDraft(structuredClone(updated));
      onProfileUpdated?.(updated);
      await loadState();
      showToast(
        'success',
        'Đã nộp hồ sơ pháp lý (CCCD, GPKD, Ngân hàng), chứng chỉ Grooming & vệ sinh lên Admin thẩm định!'
      );
    } catch (err) {
      showToast('error', err?.message || 'Không thể nộp hồ sơ KYC.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const tiers = newBranchForm.hotelCageTiersText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await spaProfileService.createBranch({
        spaAccountId: accountId,
        ...newBranchForm,
        hotelCageTiers: tiers,
      });
      setSelectedBranchId(created.id);
      setShowAddBranch(false);
      setNewBranchForm((prev) => ({ ...prev, branchName: '', address: '', description: '' }));
      await loadState();
      showToast(
        created.contentModerationStatus === 'FLAGGED_OFF_PLATFORM' ? 'error' : 'success',
        created.contentModerationStatus === 'FLAGGED_OFF_PLATFORM'
          ? 'Đã thêm chi nhánh nhưng mô tả bị gắn cờ chèn SĐT/Zalo ngoài sàn — cần sửa hoặc chờ Admin hậu kiểm!'
          : `Đã tạo thành công chi nhánh "${created.branchName}" trên cùng tài khoản Spa Owner!`
      );
    } catch (err) {
      showToast('error', err?.message || 'Không thể tạo chi nhánh mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBranch = async (e) => {
    e.preventDefault();
    if (!branchDraft || !activeBranch) return;
    setBusy(true);
    try {
      const tiers = String(branchDraft.hotelCageTiersText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const updated = await spaProfileService.updateBranch(activeBranch.id, {
        ...branchDraft,
        hotelCageTiers: tiers,
      });
      await loadState();
      showToast(
        updated.contentModerationStatus === 'FLAGGED_OFF_PLATFORM' ? 'error' : 'success',
        updated.contentModerationStatus === 'FLAGGED_OFF_PLATFORM'
          ? 'Cảnh báo: Hệ thống phát hiện SĐT/Zalo/link ngoài sàn trong mô tả — đã tự động chuyển Admin hậu kiểm!'
          : 'Đã lưu thông tin không gian, máy móc & quy trình khử trùng của chi nhánh!'
      );
    } catch (err) {
      showToast('error', err?.message || 'Không thể cập nhật chi nhánh.');
    } finally {
      setBusy(false);
    }
  };

  const handleLocalImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaForm((prev) => ({ ...prev, imageUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddMedia = async (e) => {
    e.preventDefault();
    if (!activeBranch) return;
    setBusy(true);
    try {
      const created = await spaProfileService.addBranchMedia(activeBranch.id, mediaForm);
      setMediaForm({ category: 'BATH_DRY', title: '', caption: '', imageUrl: '' });
      await loadState();
      showToast(
        created.violationFlags?.length > 0 ? 'error' : 'success',
        created.violationFlags?.length > 0
          ? `Đã tải ảnh lên hàng chờ Admin duyệt — phát hiện cảnh báo: ${created.violationFlags.join(', ')}`
          : 'Đã tải lên ảnh không gian cơ sở! Ảnh sẽ hiển thị tới khách hàng ngay sau khi Admin duyệt.'
      );
    } catch (err) {
      showToast('error', err?.message || 'Không thể tải lên hình ảnh cơ sở.');
    } finally {
      setBusy(false);
    }
  };

  const kycMeta = SPA_KYC_STATUS_META[profile?.kycStatus] || SPA_KYC_STATUS_META.PENDING_REVIEW;

  return (
    <div className="space-y-5 animate-fade-in" data-testid="spa-kyc-branches-panel">
      {/* Top KYC & Verified Trust Banner */}
      {profile && (
        <div
          data-testid="spa-kyc-status-banner"
          className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs ${kycMeta.cls}`}
        >
          <div className="flex items-start gap-2.5">
            {profile.kycStatus === 'APPROVED' ? (
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-sm">{kycMeta.label}</span>
                {profile.verifiedBadge && (
                  <span
                    data-testid="spa-verified-trust-badge"
                    className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black inline-flex items-center gap-1"
                  >
                    <Award className="w-3 h-3" />
                    Spa Xác Thực
                  </span>
                )}
              </div>
              <p className="opacity-90">
                Hình thức thẩm định: <strong>{inspectionLabel(profile.inspectionMethod)}</strong>
                {profile.adminNote ? ` • Phản hồi Admin: ${profile.adminNote}` : ''}
              </p>
            </div>
          </div>

          <span className="text-[11px] font-extrabold opacity-85">
            {myBranches.length} chi nhánh đang quản lý
          </span>
        </div>
      )}

      {/* Sub-tab Switcher */}
      <div className="bg-white dark:bg-slate-800 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: 'kyc',
              label: '1. Hồ sơ Pháp lý (KYC) & Chứng chỉ',
              icon: FileCheck2,
            },
            {
              id: 'branches',
              label: `2. Chi nhánh, Không gian & Thư viện Ảnh (${myBranches.length})`,
              icon: Building2,
            },
            {
              id: 'capacity',
              label: '3. Khai báo Năng lực Phục vụ',
              icon: Sliders,
            },
            {
              id: 'sub_accounts',
              label: `4. Phân quyền Nhân viên (${(stateData?.subAccounts || []).filter((s) => s.spaAccountId === accountId).length})`,
              icon: Users,
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`spa-kyc-sub-${t.id}`}
                onClick={() => setSubTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          data-testid="spa-kyc-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'error' ? <XCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {toast.msg}
          </span>
          <button type="button" onClick={() => setToast(null)} className="underline text-[11px] cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* ===================== SUB-TAB 1: KYC LEGAL, BANK, GROOMING CERT & HYGIENE/VACCINATION ===================== */}
      {subTab === 'kyc' && kycDraft && (
        <form
          onSubmit={handleSubmitKyc}
          data-testid="spa-kyc-form"
          className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5 text-xs"
        >
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-purple-600" />
              Đăng ký Hồ sơ Cơ sở, Pháp lý (KYC) &amp; Chứng chỉ Nghề
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Nộp đầy đủ giấy tờ pháp lý, tài khoản ngân hàng chính chủ, chứng chỉ Grooming và hồ sơ vệ sinh/tiêm phòng để Admin thẩm định &amp; cấp nhãn <strong>Spa Xác Thực</strong>.
            </p>
          </div>

          {/* Section A: Legal Identity & Business License */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-purple-300">
              1. Định danh pháp lý chủ cơ sở &amp; Giấy phép kinh doanh
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Tên thương hiệu hệ thống Spa</label>
                <input
                  type="text"
                  required
                  value={kycDraft.brandName || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, brandName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Họ tên Chủ cơ sở (trên CCCD)</label>
                <input
                  type="text"
                  required
                  value={kycDraft.ownerFullName || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, ownerFullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Số CCCD gắn chip</label>
                <input
                  type="text"
                  required
                  data-testid="spa-kyc-cccd"
                  value={kycDraft.cccdNumber || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, cccdNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                />
                <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-600 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{kycDraft.cccdDocName || 'Tải tệp CCCD 2 mặt'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setKycDraft({ ...kycDraft, cccdDocName: f.name });
                    }}
                  />
                </label>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Số Giấy phép đăng ký kinh doanh</label>
                <input
                  type="text"
                  required
                  data-testid="spa-kyc-biz"
                  value={kycDraft.businessLicenseNo || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, businessLicenseNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                />
                <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-600 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{kycDraft.businessLicenseDocName || 'Tải bản scan GPKD'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setKycDraft({ ...kycDraft, businessLicenseDocName: f.name });
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Section B: Bank Account */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-purple-300">
              2. Tài khoản Ngân hàng chính chủ (Nhận đối soát dịch vụ)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Ngân hàng</label>
                <input
                  type="text"
                  required
                  data-testid="spa-kyc-bank-name"
                  value={kycDraft.bankName || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, bankName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Số tài khoản</label>
                <input
                  type="text"
                  required
                  data-testid="spa-kyc-bank-no"
                  value={kycDraft.bankAccountNo || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, bankAccountNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Chủ tài khoản (Không dấu)</label>
                <input
                  type="text"
                  required
                  data-testid="spa-kyc-bank-holder"
                  value={kycDraft.bankAccountHolder || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, bankAccountHolder: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 uppercase font-bold"
                />
              </div>
            </div>
          </div>

          {/* Section C: Grooming Certificate & Pet Hotel Hygiene / Vaccination */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-purple-700 dark:text-purple-300">
              3. Chứng chỉ Đào tạo Grooming Thợ chính &amp; Giấy tờ Vệ sinh / Tiêm phòng định kỳ
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Họ tên Thợ Groomer chính</label>
                <input
                  type="text"
                  data-testid="spa-kyc-groomer-name"
                  value={kycDraft.leadGroomerName || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, leadGroomerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Mã Chứng chỉ đào tạo Grooming (CKA / IGA...)</label>
                <input
                  type="text"
                  data-testid="spa-kyc-groomer-cert"
                  value={kycDraft.groomingCertNo || ''}
                  onChange={(e) => setKycDraft({ ...kycDraft, groomingCertNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 cursor-pointer pt-1">
              <input
                type="checkbox"
                data-testid="spa-kyc-has-hotel"
                checked={Boolean(kycDraft.hasPetHotel)}
                onChange={(e) => setKycDraft({ ...kycDraft, hasPetHotel: e.target.checked })}
                className="w-4 h-4 accent-purple-600 cursor-pointer"
              />
              <span>Cơ sở có cung cấp dịch vụ Khách sạn thú cưng (Bắt buộc giấy vệ sinh &amp; sổ tiêm phòng định kỳ)</span>
            </label>

            {kycDraft.hasPetHotel && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Số Giấy chứng nhận Vệ sinh thú y / An toàn dịch bệnh
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="spa-kyc-hygiene-cert"
                    value={kycDraft.hygieneCertNo || ''}
                    onChange={(e) => setKycDraft({ ...kycDraft, hygieneCertNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tệp Nhật ký khử khuẩn &amp; Sổ tiêm phòng định kỳ nhân sự/cơ sở
                  </label>
                  <input
                    type="text"
                    data-testid="spa-kyc-vacc-doc"
                    value={kycDraft.vaccinationLogDocName || ''}
                    onChange={(e) => setKycDraft({ ...kycDraft, vaccinationLogDocName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            data-testid="spa-kyc-submit-btn"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>Nộp / Cập nhật Hồ sơ KYC &amp; Chứng chỉ lên Admin</span>
          </button>
        </form>
      )}

      {/* ===================== SUB-TAB 2: MULTI-BRANCH, SPACE STANDARDS & GALLERY ===================== */}
      {subTab === 'branches' && (
        <div className="space-y-5">
          {/* Multi-Branch Switcher + Add New Branch */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-purple-600" />
                  Danh sách Chi nhánh trên cùng Tài khoản ({myBranches.length} chi nhánh)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Chọn chi nhánh để cấu hình không gian, tiêu chuẩn khử trùng và thư viện ảnh thực tế.
                </p>
              </div>
              <button
                type="button"
                data-testid="spa-branch-toggle-add-btn"
                onClick={() => setShowAddBranch((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{showAddBranch ? 'Đóng form thêm' : 'Thêm chi nhánh mới'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2" data-testid="spa-branches-list">
              {myBranches.map((b) => {
                const active = activeBranch?.id === b.id;
                const flagged = b.contentModerationStatus === 'FLAGGED_OFF_PLATFORM';
                return (
                  <button
                    key={b.id}
                    type="button"
                    data-testid={`spa-branch-pill-${b.id}`}
                    onClick={() => setSelectedBranchId(b.id)}
                    className={`px-3.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-500 text-purple-900 dark:text-purple-100 ring-2 ring-purple-500/20'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-purple-300'
                    }`}
                  >
                    <div className="font-extrabold flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                      <span>{b.branchName}</span>
                      {flagged && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-black">
                          Cờ vi phạm
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                      {b.district} • Điểm vệ sinh: <strong>{b.hygieneScore}/100</strong>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Add New Branch Form */}
            {showAddBranch && (
              <form
                onSubmit={handleCreateBranch}
                data-testid="spa-new-branch-form"
                className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/25 border border-purple-200 dark:border-purple-800 space-y-3 mt-2"
              >
                <h4 className="font-black text-purple-900 dark:text-purple-100">
                  Thêm Chi nhánh Spa mới vào tài khoản
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    data-testid="spa-new-branch-name"
                    value={newBranchForm.branchName}
                    onChange={(e) => setNewBranchForm({ ...newBranchForm, branchName: e.target.value })}
                    placeholder="Tên chi nhánh (VD: Petosory Spa — Chi nhánh Tây Hồ)"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  />
                  <input
                    type="text"
                    required
                    data-testid="spa-new-branch-address"
                    value={newBranchForm.address}
                    onChange={(e) => setNewBranchForm({ ...newBranchForm, address: e.target.value })}
                    placeholder="Địa chỉ chi tiết tại Hà Nội..."
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <select
                    data-testid="spa-new-branch-district"
                    value={newBranchForm.district}
                    onChange={(e) => setNewBranchForm({ ...newBranchForm, district: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    {HANOI_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  data-testid="spa-new-branch-desc"
                  value={newBranchForm.description}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, description: e.target.value })}
                  placeholder="Mô tả không gian, máy móc & quy trình khử trùng (Không chèn SĐT/Zalo cá nhân)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="submit"
                  data-testid="spa-new-branch-create-btn"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Tạo Chi nhánh mới
                </button>
              </form>
            )}
          </div>

          {/* Active Branch Space & Hygiene Editor + Categorized Photo Gallery */}
          {activeBranch && branchDraft && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 text-xs">
              {/* Left 6 cols: Branch Info & Sterilization Standards */}
              <form
                onSubmit={handleSaveBranch}
                data-testid="spa-branch-editor"
                className="xl:col-span-6 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5 h-fit"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    Thông tin Không gian &amp; Tiêu chuẩn Vệ sinh
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700">
                    Điểm vệ sinh: {activeBranch.hygieneScore}/100
                  </span>
                </div>

                {activeBranch.contentModerationStatus === 'FLAGGED_OFF_PLATFORM' && (
                  <div
                    data-testid="spa-branch-flagged-banner"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 space-y-1"
                  >
                    <div className="font-black flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Nội dung chi nhánh đang bị gắn cờ kéo khách ngoài sàn!</span>
                    </div>
                    <p className="text-[11px]">
                      Vi phạm phát hiện: {(activeBranch.detectedViolations || []).join('; ')}. Hãy xóa SĐT/Zalo/link ngoài rồi lưu lại hoặc chờ Admin hậu kiểm.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Tên chi nhánh</label>
                    <input
                      type="text"
                      value={branchDraft.branchName || ''}
                      onChange={(e) => setBranchDraft({ ...branchDraft, branchName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Quận / Khu vực</label>
                    <select
                      value={branchDraft.district || 'Q. Đống Đa'}
                      onChange={(e) => setBranchDraft({ ...branchDraft, district: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      {HANOI_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Giờ mở cửa</label>
                    <input
                      type="text"
                      value={branchDraft.openTime || ''}
                      onChange={(e) => setBranchDraft({ ...branchDraft, openTime: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Địa chỉ chi tiết</label>
                    <input
                      type="text"
                      value={branchDraft.address || ''}
                      onChange={(e) => setBranchDraft({ ...branchDraft, address: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Mô tả cơ sở &amp; Không gian (Cấm chèn SĐT/Zalo/Link ngoài)
                  </label>
                  <textarea
                    rows={3}
                    data-testid="spa-branch-desc-input"
                    value={branchDraft.description || ''}
                    onChange={(e) => setBranchDraft({ ...branchDraft, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Quy trình khử trùng &amp; An toàn dịch bệnh</label>
                  <input
                    type="text"
                    data-testid="spa-branch-steril-input"
                    value={branchDraft.sterilizationProtocol || ''}
                    onChange={(e) => setBranchDraft({ ...branchDraft, sterilizationProtocol: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Tần suất vệ sinh &amp; Tiệt trùng dụng cụ</label>
                  <input
                    type="text"
                    value={branchDraft.sanitizationFrequency || ''}
                    onChange={(e) => setBranchDraft({ ...branchDraft, sanitizationFrequency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Máy móc &amp; Trang thiết bị nổi bật</label>
                  <input
                    type="text"
                    value={branchDraft.equipmentSummary || ''}
                    onChange={(e) => setBranchDraft({ ...branchDraft, equipmentSummary: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Các hạng chuồng lưu trú (cách nhau bởi dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={branchDraft.hotelCageTiersText || ''}
                    onChange={(e) => setBranchDraft({ ...branchDraft, hotelCageTiersText: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(branchDraft.hasCatSeparation)}
                      onChange={(e) => setBranchDraft({ ...branchDraft, hasCatSeparation: e.target.checked })}
                      className="w-4 h-4 accent-purple-600 cursor-pointer"
                    />
                    <span>Có khu tách riêng chống stress cho Mèo</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(branchDraft.hasCamera247)}
                      onChange={(e) => setBranchDraft({ ...branchDraft, hasCamera247: e.target.checked })}
                      className="w-4 h-4 accent-purple-600 cursor-pointer"
                    />
                    <span>Có Camera giám sát 24/7</span>
                  </label>
                </div>

                <button
                  type="submit"
                  data-testid="spa-branch-save-btn"
                  disabled={busy}
                  className="w-full px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>Lưu Thông tin Chi nhánh</span>
                </button>
              </form>

              {/* Right 6 cols: Real Space Photo Gallery (4 Categories) */}
              <div className="xl:col-span-6 space-y-4">
                <form
                  onSubmit={handleAddMedia}
                  data-testid="spa-media-add-form"
                  className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
                >
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Camera className="w-4 h-4 text-purple-600" />
                    Đăng tải Ảnh Không gian Thực tế (Admin duyệt trước khi hiện)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      data-testid="spa-media-cat"
                      value={mediaForm.category}
                      onChange={(e) => setMediaForm({ ...mediaForm, category: e.target.value })}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      {BRANCH_MEDIA_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      data-testid="spa-media-title"
                      value={mediaForm.title}
                      onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })}
                      placeholder="Tiêu đề ảnh (VD: Buồng sấy Ion âm mới)"
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <input
                    type="text"
                    data-testid="spa-media-caption"
                    value={mediaForm.caption}
                    onChange={(e) => setMediaForm({ ...mediaForm, caption: e.target.value })}
                    placeholder="Chú thích chi tiết không gian / máy móc (Không chèn SĐT/Zalo)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      required
                      data-testid="spa-media-url"
                      value={mediaForm.imageUrl}
                      onChange={(e) => setMediaForm({ ...mediaForm, imageUrl: e.target.value })}
                      placeholder="Dán link ảnh https://... hoặc chọn ảnh từ máy"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                    <label className="px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Chọn ảnh</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleLocalImageSelect} />
                    </label>
                  </div>

                  <button
                    type="submit"
                    data-testid="spa-media-submit-btn"
                    disabled={busy}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-purple-600 hover:bg-slate-800 dark:hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Gửi Ảnh lên Hàng chờ Admin duyệt</span>
                  </button>
                </form>

                {/* Categorized Gallery List */}
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      Thư viện Ảnh Chi nhánh ({branchMedia.length})
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => setMediaFilter('ALL')}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                          mediaFilter === 'ALL' ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Tất cả
                      </button>
                      {BRANCH_MEDIA_CATEGORIES.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setMediaFilter(c.id)}
                          className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                            mediaFilter === c.id ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {c.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="spa-branch-media-grid">
                    {branchMedia.map((m) => (
                      <div
                        key={m.id}
                        data-testid={`spa-media-card-${m.id}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50/70 dark:bg-slate-900/40"
                      >
                        <div className="relative h-32 bg-slate-200 dark:bg-slate-800">
                          <img src={m.imageUrl} alt={m.title} className="w-full h-full object-cover" />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold">
                            {mediaCatLabel(m.category)}
                          </span>
                          <span
                            className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-black ${
                              m.moderationStatus === 'APPROVED'
                                ? 'bg-emerald-600 text-white'
                                : m.moderationStatus === 'REJECTED'
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-500 text-white'
                            }`}
                          >
                            {m.moderationStatus === 'APPROVED'
                              ? 'Đã duyệt'
                              : m.moderationStatus === 'REJECTED'
                              ? 'Bị chặn'
                              : 'Chờ duyệt'}
                          </span>
                        </div>
                        <div className="p-2.5 space-y-1">
                          <div className="font-extrabold text-slate-900 dark:text-white truncate">{m.title}</div>
                          {m.caption && (
                            <p className="text-[11px] text-slate-500 line-clamp-2">{m.caption}</p>
                          )}
                          {m.adminNote && (
                            <p className="text-[10.5px] font-bold text-amber-700 dark:text-amber-300">
                              Admin: {m.adminNote}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== SUB-TAB 3 & 4: CAPACITY SETUP & INTERNAL STAFF SUB-ACCOUNTS ===================== */}
      {(subTab === 'capacity' || subTab === 'sub_accounts') && (
        <SpaCapacitySubAccountsTabs
          mode={subTab}
          accountId={accountId}
          branches={myBranches}
          capacities={stateData?.capacities || []}
          subAccounts={stateData?.subAccounts || []}
          slotCapacitySnapshot={stateData?.slotCapacitySnapshot || {}}
          onChanged={loadState}
          onNotify={showToast}
          onImpersonateSubAccount={onImpersonateSubAccount}
        />
      )}
    </div>
  );
};

export default SpaKycBranchesPanel;
