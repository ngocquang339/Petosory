import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  FileCheck2,
  Palette,
  MapPin,
  Users,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Truck,
  Moon,
  Power,
  UserCheck,
  History,
  Building2,
  Award,
  Lock,
} from 'lucide-react';
import {
  shopProfileService,
  KYC_STATUS_META,
  SHOP_BADGE_META,
  SUB_ACCOUNT_ROLES,
  HANOI_DISTRICT_COORDS,
  VACATION_MAX_DAYS_BEFORE_HIDE,
  detectOffPlatformViolations,
} from '@/features/spa/services/shopProfileService';
import Button from '@/shared/components/common/Button';

const WEEK_DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const readFileMeta = (file) =>
  new Promise((resolve) => {
    const today = new Date().toLocaleDateString('vi-VN');
    if (!file) return resolve(null);
    if (file.type?.startsWith('image/') && file.size <= 1500000) {
      const reader = new FileReader();
      reader.onload = () =>
        resolve({ name: file.name, sizeKb: Math.round(file.size / 1024), uploadedAt: today, previewUrl: reader.result });
      reader.onerror = () => resolve({ name: file.name, sizeKb: Math.round(file.size / 1024), uploadedAt: today });
      reader.readAsDataURL(file);
      return;
    }
    resolve({ name: file.name, sizeKb: Math.round(file.size / 1024), uploadedAt: today });
  });

export const ShopProfileSettings = ({
  shopProfile,
  activeSubAccount = null,
  onProfileUpdated,
  onImpersonateSubAccount,
}) => {
  const [section, setSection] = useState('kyc'); // 'kyc' | 'decoration' | 'warehouses' | 'staff'
  const [toast, setToast] = useState(null);
  const [saving, setSaving] = useState(false);

  const actorMeta = useMemo(
    () =>
      activeSubAccount
        ? {
            actorType: 'SUB_ACCOUNT',
            fullName: activeSubAccount.fullName,
            email: activeSubAccount.email,
            staffRole: activeSubAccount.staffRole,
          }
        : {
            actorType: 'SHOP_OWNER',
            fullName: shopProfile?.warehouses?.[0]?.contactName || 'Chủ Cửa hàng',
            email: shopProfile?.ownerEmail || 'shop@petosory.vn',
            role: 'SHOP_OWNER',
          },
    [activeSubAccount, shopProfile]
  );

  // If active sub-account is STORE_MANAGER, restrict them from changing bank KYC or staff accounts
  const isSubRestrictedKycStaff = Boolean(activeSubAccount);

  // 1. KYC Form state
  const [kycForm, setKycForm] = useState(() => ({
    legalEntityName: shopProfile?.kyc?.legalEntityName || '',
    cccdNumber: shopProfile?.kyc?.cccdNumber || '',
    cccdFrontFile: shopProfile?.kyc?.cccdFrontFile || null,
    cccdBackFile: shopProfile?.kyc?.cccdBackFile || null,
    businessLicenseNumber: shopProfile?.kyc?.businessLicenseNumber || '',
    businessLicenseFile: shopProfile?.kyc?.businessLicenseFile || null,
    taxCode: shopProfile?.kyc?.taxCode || '',
    bankName: shopProfile?.kyc?.bankInfo?.bankName || 'MB Bank (Quân Đội)',
    accountNumber: shopProfile?.kyc?.bankInfo?.accountNumber || '',
    accountHolder: shopProfile?.kyc?.bankInfo?.accountHolder || '',
    branch: shopProfile?.kyc?.bankInfo?.branch || '',
    sellsVetMedicineOrMajorBrand: Boolean(shopProfile?.kyc?.sellsVetMedicineOrMajorBrand),
    vetPracticeCertFile: shopProfile?.kyc?.vetPracticeCertFile || null,
    brandAuthLetterFile: shopProfile?.kyc?.brandAuthLetterFile || null,
  }));

  // 2. Decoration Form state
  const [decorForm, setDecorForm] = useState(() => ({
    shopName: shopProfile?.shopName || '',
    tagline: shopProfile?.decoration?.tagline || '',
    description: shopProfile?.decoration?.description || '',
    avatarUrl: shopProfile?.decoration?.avatarUrl || '',
    coverUrl: shopProfile?.decoration?.coverUrl || '',
    customCategories: shopProfile?.decoration?.customCategories || [],
    featuredBanners: shopProfile?.decoration?.featuredBanners || [],
  }));
  const [newCatName, setNewCatName] = useState('');
  const [newBanner, setNewBanner] = useState({
    title: '',
    subtitle: '',
    imageUrl: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=900&auto=format&fit=crop&q=80',
    targetCategory: 'food',
  });

  // 3. Warehouse & Operations state
  const [whForm, setWhForm] = useState({
    name: '',
    address: '',
    district: HANOI_DISTRICT_COORDS[0].district,
    city: 'Hà Nội',
    contactName: shopProfile?.warehouses?.[0]?.contactName || '',
    contactPhone: shopProfile?.warehouses?.[0]?.contactPhone || '',
    lat: HANOI_DISTRICT_COORDS[0].lat,
    lng: HANOI_DISTRICT_COORDS[0].lng,
    isDefault: false,
  });
  const [opsForm, setOpsForm] = useState(() => ({
    openTime: shopProfile?.operations?.openTime || '08:00',
    closeTime: shopProfile?.operations?.closeTime || '21:00',
    workingDays: shopProfile?.operations?.workingDays || WEEK_DAYS,
    vacationEnabled: Boolean(shopProfile?.operations?.vacationMode?.enabled),
    vacationStart: shopProfile?.operations?.vacationMode?.startDate || '',
    vacationEnd: shopProfile?.operations?.vacationMode?.endDate || '',
    vacationReason: shopProfile?.operations?.vacationMode?.reason || '',
  }));

  // 4. Sub-account Form state
  const [subForm, setSubForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    staffRole: 'PACKER',
  });

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const liveDecorWarnings = useMemo(
    () => detectOffPlatformViolations(`${decorForm.tagline} ${decorForm.description}`),
    [decorForm.tagline, decorForm.description]
  );

  const liveNewBannerWarnings = useMemo(
    () => detectOffPlatformViolations(`${newBanner.title} ${newBanner.subtitle}`),
    [newBanner.title, newBanner.subtitle]
  );

  if (!shopProfile) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-center text-xs text-slate-500">
        Đang tải hồ sơ gian hàng...
      </div>
    );
  }

  const kycMeta = KYC_STATUS_META[shopProfile.kyc?.status] || KYC_STATUS_META.UNVERIFIED;
  const badgeMeta = SHOP_BADGE_META[shopProfile.kyc?.badge] || SHOP_BADGE_META.NONE;

  // ---- Handlers ----
  const handleFilePick = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const meta = await readFileMeta(file);
    setKycForm((prev) => ({ ...prev, [field]: meta }));
  };

  const handleDecorImageUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const meta = await readFileMeta(file);
    if (meta?.previewUrl) {
      setDecorForm((prev) => ({ ...prev, [field]: meta.previewUrl }));
    }
  };

  const handleSubmitKyc = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await shopProfileService.submitKyc(
        shopProfile.id,
        {
          legalEntityName: kycForm.legalEntityName,
          cccdNumber: kycForm.cccdNumber,
          cccdFrontFile: kycForm.cccdFrontFile,
          cccdBackFile: kycForm.cccdBackFile,
          businessLicenseNumber: kycForm.businessLicenseNumber,
          businessLicenseFile: kycForm.businessLicenseFile,
          taxCode: kycForm.taxCode,
          bankInfo: {
            bankName: kycForm.bankName,
            accountNumber: kycForm.accountNumber,
            accountHolder: kycForm.accountHolder,
            branch: kycForm.branch,
          },
          sellsVetMedicineOrMajorBrand: kycForm.sellsVetMedicineOrMajorBrand,
          vetPracticeCertFile: kycForm.vetPracticeCertFile,
          brandAuthLetterFile: kycForm.brandAuthLetterFile,
        },
        actorMeta
      );
      if (onProfileUpdated) onProfileUpdated(updated);
      notify('success', 'Đã gửi hồ sơ định danh KYC thành công! Trạng thái chuyển sang Chờ Admin phê duyệt.');
    } catch (err) {
      notify('error', err.message || 'Không thể gửi hồ sơ KYC');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomCategory = () => {
    const clean = newCatName.trim();
    if (!clean) return;
    setDecorForm((prev) => ({
      ...prev,
      customCategories: [
        ...prev.customCategories,
        { id: `scat-${Date.now()}`, name: clean, order: prev.customCategories.length + 1 },
      ],
    }));
    setNewCatName('');
  };

  const handleMoveCategory = (idx, dir) => {
    setDecorForm((prev) => {
      const arr = [...prev.customCategories];
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return prev;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...prev, customCategories: arr.map((c, i) => ({ ...c, order: i + 1 })) };
    });
  };

  const handleAddBanner = () => {
    if (!newBanner.title.trim()) {
      notify('error', 'Vui lòng nhập tiêu đề cho banner nổi bật.');
      return;
    }
    const created = {
      id: `bn-${Date.now()}`,
      title: newBanner.title.trim(),
      subtitle: newBanner.subtitle.trim(),
      imageUrl: newBanner.imageUrl.trim(),
      targetCategory: newBanner.targetCategory,
      moderationStatus: 'PENDING',
      policyWarnings: liveNewBannerWarnings,
      isNew: true,
    };
    setDecorForm((prev) => ({
      ...prev,
      featuredBanners: [...prev.featuredBanners, created],
    }));
    setNewBanner({
      title: '',
      subtitle: '',
      imageUrl: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=900&auto=format&fit=crop&q=80',
      targetCategory: 'food',
    });
  };

  const handleSaveDecoration = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await shopProfileService.updateDecoration(shopProfile.id, decorForm, actorMeta);
      setDecorForm({
        shopName: updated.shopName,
        tagline: updated.decoration?.tagline || '',
        description: updated.decoration?.description || '',
        avatarUrl: updated.decoration?.avatarUrl || '',
        coverUrl: updated.decoration?.coverUrl || '',
        customCategories: updated.decoration?.customCategories || [],
        featuredBanners: updated.decoration?.featuredBanners || [],
      });
      if (onProfileUpdated) onProfileUpdated(updated);
      notify(
        liveDecorWarnings.length > 0 ? 'warning' : 'success',
        liveDecorWarnings.length > 0
          ? 'Đã lưu trang trí gian hàng nhưng phát hiện nội dung nghi lôi kéo ngoài sàn — hệ thống đã gửi Admin hậu kiểm!'
          : 'Đã lưu trang trí gian hàng! Banner mới/chỉnh sửa sẽ được Admin kiểm duyệt trước khi hiển thị.'
      );
    } catch (err) {
      notify('error', err.message || 'Không thể lưu trang trí gian hàng');
    } finally {
      setSaving(false);
    }
  };

  const handleAddWarehouse = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await shopProfileService.saveWarehouse(shopProfile.id, whForm, actorMeta);
      if (onProfileUpdated) onProfileUpdated(updated);
      setWhForm((prev) => ({ ...prev, name: '', address: '', isDefault: false }));
      notify('success', 'Đã thêm kho lấy hàng mới! Chờ Admin đồng bộ tọa độ với đối tác vận chuyển.');
    } catch (err) {
      notify('error', err.message || 'Không thể thêm kho hàng');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWarehouse = async (wid) => {
    setSaving(true);
    try {
      const updated = await shopProfileService.deleteWarehouse(shopProfile.id, wid, actorMeta);
      if (onProfileUpdated) onProfileUpdated(updated);
      notify('info', 'Đã xóa địa chỉ kho lấy hàng.');
    } catch (err) {
      notify('error', err.message || 'Không thể xóa kho hàng');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOperations = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await shopProfileService.updateOperations(
        shopProfile.id,
        {
          openTime: opsForm.openTime,
          closeTime: opsForm.closeTime,
          workingDays: opsForm.workingDays,
          vacationMode: {
            enabled: opsForm.vacationEnabled,
            startDate: opsForm.vacationStart,
            endDate: opsForm.vacationEnd,
            reason: opsForm.vacationReason,
          },
        },
        actorMeta
      );
      if (onProfileUpdated) onProfileUpdated(updated);
      notify(
        'success',
        opsForm.vacationEnabled
          ? 'Đã bật Chế độ Tạm nghỉ (Vacation Mode) — gian hàng ngừng nhận đơn mới và không bị tính phạt hủy đơn.'
          : 'Đã cập nhật giờ làm việc & trạng thái đang mở bán bình thường!'
      );
    } catch (err) {
      notify('error', err.message || 'Không thể lưu cài đặt vận hành');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSubAccount = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await shopProfileService.createSubAccount(shopProfile.id, subForm, actorMeta);
      if (onProfileUpdated) onProfileUpdated(updated);
      setSubForm({ fullName: '', email: '', phone: '', staffRole: 'PACKER' });
      notify('success', 'Đã cấp tài khoản nhân viên phụ thành công! Không chia sẻ mật khẩu gốc.');
    } catch (err) {
      notify('error', err.message || 'Không thể tạo tài khoản nhân viên');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSubAccount = async (subId) => {
    const updated = await shopProfileService.toggleSubAccount(shopProfile.id, subId, actorMeta);
    if (onProfileUpdated) onProfileUpdated(updated);
  };

  const handleDeleteSubAccount = async (subId) => {
    const updated = await shopProfileService.deleteSubAccount(shopProfile.id, subId, actorMeta);
    if (onProfileUpdated) onProfileUpdated(updated);
    notify('info', 'Đã thu hồi & xóa tài khoản phụ.');
  };

  return (
    <div className="space-y-5" data-testid="shop-profile-settings">
      {/* Status Overview Strip */}
      <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                {shopProfile.shopName}
              </h2>
              <span
                data-testid="shop-kyc-status-badge"
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold ${kycMeta.color}`}
              >
                {kycMeta.label}
              </span>
              {badgeMeta.shortLabel && (
                <span
                  data-testid="shop-trust-badge"
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 ${badgeMeta.color}`}
                >
                  <Award className="w-3 h-3" />
                  {badgeMeta.label}
                </span>
              )}
              {shopProfile.operations?.vacationMode?.enabled && (
                <span
                  data-testid="shop-vacation-active-badge"
                  className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 inline-flex items-center gap-1"
                >
                  <Moon className="w-3 h-3" />
                  Đang Tạm nghỉ
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {(shopProfile.warehouses || []).length} kho lấy hàng •{' '}
              {(shopProfile.subAccounts || []).length} tài khoản nhân viên phụ •{' '}
              {(shopProfile.auditLogs || []).length} nhật ký thao tác
            </p>
          </div>
        </div>

        {/* 4 Sub-tabs */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'kyc', label: '1. Định danh KYC', icon: FileCheck2 },
            { id: 'decoration', label: '2. Trang trí Shop', icon: Palette },
            { id: 'warehouses', label: '3. Kho & Tạm nghỉ', icon: MapPin },
            { id: 'staff', label: '4. Nhân viên phụ', icon: Users },
          ].map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`shop-settings-tab-${t.id}`}
                onClick={() => setSection(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-settings-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : toast.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Alerts from Admin Review */}
      {shopProfile.kyc?.status === 'REJECTED' && shopProfile.kyc?.rejectionReason && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-black">Admin yêu cầu bổ sung hồ sơ KYC:</p>
            <p className="mt-0.5">{shopProfile.kyc.rejectionReason}</p>
          </div>
        </div>
      )}
      {shopProfile.kyc?.status === 'SUSPENDED' && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-xs text-red-800 dark:text-red-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-black">Gian hàng đang bị tạm khóa do kiểm duyệt pháp lý:</p>
            <p className="mt-0.5">{shopProfile.kyc.suspensionReason || 'Vui lòng liên hệ Quản trị viên để khắc phục.'}</p>
          </div>
        </div>
      )}

      {/* ==================== SECTION 1: KYC & LEGAL ==================== */}
      {section === 'kyc' && (
        <form
          onSubmit={handleSubmitKyc}
          className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                Đăng ký &amp; Định danh Pháp lý (KYC)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đảm bảo uy tín nguồn hàng thực phẩm, thực phẩm chức năng &amp; thuốc thú y trên sàn Petosory.
              </p>
            </div>
            {shopProfile.kyc?.reviewedAt && (
              <span className="text-[11px] text-slate-400">
                Duyệt lần cuối: {shopProfile.kyc.reviewedAt} ({shopProfile.kyc.reviewedBy})
              </span>
            )}
          </div>

          {isSubRestrictedKycStaff && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Tài khoản phụ không có quyền thay đổi hồ sơ pháp lý KYC &amp; tài khoản ngân hàng gốc.</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tên Hộ kinh doanh / Doanh nghiệp *
              </label>
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                data-testid="kyc-legal-name"
                value={kycForm.legalEntityName}
                onChange={(e) => setKycForm({ ...kycForm, legalEntityName: e.target.value })}
                placeholder="VD: Công ty TNHH Chăm Sóc Thú Cưng Petosory"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Số CCCD chủ đại diện (12 chữ số) *
              </label>
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                data-testid="kyc-cccd"
                value={kycForm.cccdNumber}
                onChange={(e) => setKycForm({ ...kycForm, cccdNumber: e.target.value })}
                placeholder="001095012345"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mã số thuế (MST) *
              </label>
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                data-testid="kyc-tax-code"
                value={kycForm.taxCode}
                onChange={(e) => setKycForm({ ...kycForm, taxCode: e.target.value })}
                placeholder="0109876543-001"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Số Giấy phép Đăng ký Kinh doanh (GPKD) *
              </label>
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                data-testid="kyc-license-no"
                value={kycForm.businessLicenseNumber}
                onChange={(e) => setKycForm({ ...kycForm, businessLicenseNumber: e.target.value })}
                placeholder="0109876543"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tải lên Giấy phép Kinh doanh (Ảnh / PDF)
              </label>
              <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs cursor-pointer hover:border-orange-400">
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {kycForm.businessLicenseFile?.name || 'Chọn tệp GPKD...'}
                </span>
                <Upload className="w-4 h-4 text-orange-500 shrink-0" />
                <input
                  type="file"
                  disabled={isSubRestrictedKycStaff}
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleFilePick('businessLicenseFile', e)}
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ảnh CCCD Mặt trước
              </label>
              <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs cursor-pointer hover:border-orange-400">
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {kycForm.cccdFrontFile?.name || 'Tải lên mặt trước CCCD...'}
                </span>
                <Upload className="w-4 h-4 text-orange-500 shrink-0" />
                <input
                  type="file"
                  disabled={isSubRestrictedKycStaff}
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFilePick('cccdFrontFile', e)}
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ảnh CCCD Mặt sau
              </label>
              <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs cursor-pointer hover:border-orange-400">
                <span className="truncate text-slate-600 dark:text-slate-300">
                  {kycForm.cccdBackFile?.name || 'Tải lên mặt sau CCCD...'}
                </span>
                <Upload className="w-4 h-4 text-orange-500 shrink-0" />
                <input
                  type="file"
                  disabled={isSubRestrictedKycStaff}
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFilePick('cccdBackFile', e)}
                />
              </label>
            </div>
          </div>

          {/* Bank Account for Official Settlement */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Tài khoản ngân hàng chính chủ (nhận đối soát 90%)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                value={kycForm.bankName}
                onChange={(e) => setKycForm({ ...kycForm, bankName: e.target.value })}
                placeholder="Tên ngân hàng (MB, VCB...)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                value={kycForm.accountNumber}
                onChange={(e) => setKycForm({ ...kycForm, accountNumber: e.target.value })}
                placeholder="Số tài khoản *"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              />
              <input
                type="text"
                required
                disabled={isSubRestrictedKycStaff}
                value={kycForm.accountHolder}
                onChange={(e) => setKycForm({ ...kycForm, accountHolder: e.target.value.toUpperCase() })}
                placeholder="CHỦ TÀI KHOẢN (KHÔNG DẤU)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs uppercase"
              />
              <input
                type="text"
                disabled={isSubRestrictedKycStaff}
                value={kycForm.branch}
                onChange={(e) => setKycForm({ ...kycForm, branch: e.target.value })}
                placeholder="Chi nhánh"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>

          {/* Sensitive Pet Categories: Vet Medicine / Brand Authorization */}
          <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200 dark:border-purple-800/60 space-y-3">
            <label className="flex items-start gap-2.5 text-xs font-bold text-purple-900 dark:text-purple-200 cursor-pointer">
              <input
                type="checkbox"
                disabled={isSubRestrictedKycStaff}
                data-testid="kyc-vet-brand-checkbox"
                checked={kycForm.sellsVetMedicineOrMajorBrand}
                onChange={(e) =>
                  setKycForm({ ...kycForm, sellsVetMedicineOrMajorBrand: e.target.checked })
                }
                className="mt-0.5 rounded accent-purple-600"
              />
              <span>
                Gian hàng kinh doanh thuốc thú y, vắc-xin, thực phẩm chức năng hoặc phân phối thương hiệu lớn (Royal Canin, Zenith, Cature...)
              </span>
            </label>

            {kycForm.sellsVetMedicineOrMajorBrand && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-purple-800 dark:text-purple-300 mb-1">
                    Chứng chỉ hành nghề thú y
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 text-xs cursor-pointer">
                    <span className="truncate text-slate-600 dark:text-slate-300">
                      {kycForm.vetPracticeCertFile?.name || 'Tải lên Chứng chỉ hành nghề thú y...'}
                    </span>
                    <Upload className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    <input
                      type="file"
                      disabled={isSubRestrictedKycStaff}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFilePick('vetPracticeCertFile', e)}
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-purple-800 dark:text-purple-300 mb-1">
                    Giấy ủy quyền đại lý / Phân phối chính hãng (để xét duyệt Pet Mall)
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 text-xs cursor-pointer">
                    <span className="truncate text-slate-600 dark:text-slate-300">
                      {kycForm.brandAuthLetterFile?.name || 'Tải lên Giấy ủy quyền đại lý...'}
                    </span>
                    <Upload className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    <input
                      type="file"
                      disabled={isSubRestrictedKycStaff}
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => handleFilePick('brandAuthLetterFile', e)}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={saving}
              disabled={isSubRestrictedKycStaff}
              data-testid="shop-kyc-submit-btn"
              icon={FileCheck2}
            >
              Gửi hồ sơ KYC chờ Admin kiểm duyệt
            </Button>
          </div>
        </form>
      )}

      {/* ==================== SECTION 2: STOREFRONT DECORATION ==================== */}
      {section === 'decoration' && (
        <form onSubmit={handleSaveDecoration} className="space-y-5">
          {/* Live Storefront Banner Preview */}
          <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
            <div
              className="h-36 sm:h-44 bg-cover bg-center relative"
              style={{
                backgroundImage: decorForm.coverUrl
                  ? `linear-gradient(to top, rgba(15,23,42,0.78), rgba(15,23,42,0.2)), url(${decorForm.coverUrl})`
                  : 'linear-gradient(135deg, #f97316, #f59e0b)',
              }}
            >
              <div className="absolute bottom-4 left-4 right-4 flex items-end gap-3">
                <img
                  src={
                    decorForm.avatarUrl ||
                    'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=200'
                  }
                  alt={decorForm.shopName}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow-lg bg-white"
                />
                <div className="text-white min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base sm:text-lg font-black truncate">
                      {decorForm.shopName || 'Tên gian hàng'}
                    </h4>
                    {badgeMeta.shortLabel && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                        {badgeMeta.shortLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-200 truncate">{decorForm.tagline}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên hiển thị Gian hàng
                </label>
                <input
                  type="text"
                  value={decorForm.shopName}
                  onChange={(e) => setDecorForm({ ...decorForm, shopName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Khẩu hiệu ngắn (Tagline)
                </label>
                <input
                  type="text"
                  value={decorForm.tagline}
                  onChange={(e) => setDecorForm({ ...decorForm, tagline: e.target.value })}
                  placeholder="VD: Chuyên hạt & phụ kiện thú cưng chính hãng"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ảnh đại diện Shop (URL hoặc tải ảnh lên)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={decorForm.avatarUrl}
                    onChange={(e) => setDecorForm({ ...decorForm, avatarUrl: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <label className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0">
                    <Upload className="w-3.5 h-3.5" /> Ảnh
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleDecorImageUpload('avatarUrl', e)}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ảnh bìa Gian hàng (URL hoặc tải ảnh lên)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={decorForm.coverUrl}
                    onChange={(e) => setDecorForm({ ...decorForm, coverUrl: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <label className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0">
                    <Upload className="w-3.5 h-3.5" /> Bìa
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleDecorImageUpload('coverUrl', e)}
                    />
                  </label>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mô tả gian hàng (Không chèn SĐT, link Facebook / Zalo mua ngoài sàn)
                </label>
                <textarea
                  rows={3}
                  data-testid="shop-decor-description"
                  value={decorForm.description}
                  onChange={(e) => setDecorForm({ ...decorForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                {liveDecorWarnings.length > 0 && (
                  <div
                    data-testid="shop-decor-policy-warning"
                    className="mt-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p>Cảnh báo vi phạm chính sách sàn (Admin sẽ kiểm duyệt):</p>
                      <ul className="list-disc pl-4 font-medium mt-0.5">
                        {liveDecorWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Custom Shop Categories Organizer */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Danh mục sản phẩm riêng của Shop (Sắp xếp thứ tự hiển thị)
              </h4>
              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="shop-new-category-input"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="VD: Combo tiết kiệm cho Mèo con..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <Button type="button" variant="secondary" size="sm" icon={Plus} onClick={handleAddCustomCategory}>
                  Thêm mục
                </Button>
              </div>
              <div className="space-y-1.5">
                {decorForm.customCategories.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      #{idx + 1} • {cat.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveCategory(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                        title="Đưa lên"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveCategory(idx, 1)}
                        disabled={idx === decorForm.customCategories.length - 1}
                        className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                        title="Đưa xuống"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDecorForm((prev) => ({
                            ...prev,
                            customCategories: prev.customCategories.filter((c) => c.id !== cat.id),
                          }))
                        }
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Xóa danh mục"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Featured Banners (Pre-moderated by Admin) */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Banner nổi bật trên trang cá nhân của Shop (Admin duyệt trước khi hiển thị)
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {decorForm.featuredBanners.map((b) => (
                  <div
                    key={b.id}
                    data-testid={`shop-banner-item-${b.id}`}
                    className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {b.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{b.subtitle}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                          b.moderationStatus === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : b.moderationStatus === 'REJECTED'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {b.moderationStatus === 'APPROVED'
                          ? 'Đã duyệt'
                          : b.moderationStatus === 'REJECTED'
                          ? 'Bị từ chối'
                          : 'Chờ Admin duyệt'}
                      </span>
                    </div>
                    {b.rejectionReason && (
                      <p className="text-[11px] text-rose-600 font-semibold">
                        Lý do từ chối: {b.rejectionReason}
                      </p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setDecorForm((prev) => ({
                            ...prev,
                            featuredBanners: prev.featuredBanners.filter((x) => x.id !== b.id),
                          }))
                        }
                        className="text-[11px] text-rose-500 font-bold hover:underline cursor-pointer"
                      >
                        Xóa banner
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-700 space-y-2.5">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Thêm Banner mới</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    data-testid="shop-new-banner-title"
                    value={newBanner.title}
                    onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                    placeholder="Tiêu đề banner nổi bật *"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <input
                    type="text"
                    data-testid="shop-new-banner-subtitle"
                    value={newBanner.subtitle}
                    onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })}
                    placeholder="Mô tả ngắn trên banner..."
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
                {liveNewBannerWarnings.length > 0 && (
                  <p className="text-[11px] font-bold text-rose-600">
                    ⚠ Cảnh báo banner: {liveNewBannerWarnings.join(' • ')}
                  </p>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={Plus}
                  data-testid="shop-add-banner-btn"
                  onClick={handleAddBanner}
                >
                  Thêm vào danh sách Banner (Chờ duyệt)
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
                data-testid="shop-decoration-save-btn"
                icon={Palette}
              >
                Lưu thiết lập &amp; Trang trí gian hàng
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== SECTION 3: WAREHOUSES & VACATION MODE ==================== */}
      {section === 'warehouses' && (
        <div className="space-y-5">
          {/* Warehouses list & Add form */}
          <div className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-5 h-5 text-orange-500" />
                Địa chỉ Kho lấy hàng &amp; Đồng bộ Đối tác Vận chuyển
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Khai báo một hoặc nhiều kho lấy hàng kèm tọa độ GPS để Admin đồng bộ trực tiếp với GHN / GHTK / Viettel Post.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(shopProfile.warehouses || []).map((w) => (
                <div
                  key={w.id}
                  data-testid={`shop-warehouse-card-${w.id}`}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-slate-900 dark:text-white">{w.name}</span>
                        {w.isDefault && (
                          <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 text-[9.5px] font-black">
                            Kho mặc định
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {w.address}, {w.district}, {w.city}
                      </p>
                      <p className="text-[10.5px] text-slate-400 mt-0.5 font-mono">
                        GPS: {Number(w.lat).toFixed(4)}, {Number(w.lng).toFixed(4)} • {w.contactName} ({w.contactPhone})
                      </p>
                    </div>
                    {(shopProfile.warehouses || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteWarehouse(w.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Xóa kho"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold">
                      <Truck className="w-3.5 h-3.5 text-sky-500" />
                      {w.carrierSyncStatus === 'SYNCED' ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Đã đồng bộ: {(w.syncedCarriers || []).join(', ')}
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          Chờ Admin đồng bộ tọa độ ĐVVC
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddWarehouse}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-700 space-y-3"
            >
              <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                + Khai báo thêm Kho lấy hàng mới
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  data-testid="shop-wh-name"
                  value={whForm.name}
                  onChange={(e) => setWhForm({ ...whForm, name: e.target.value })}
                  placeholder="Tên kho (VD: Kho Thanh Xuân) *"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <input
                  type="text"
                  required
                  data-testid="shop-wh-address"
                  value={whForm.address}
                  onChange={(e) => setWhForm({ ...whForm, address: e.target.value })}
                  placeholder="Số nhà, tên đường, phường *"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <select
                  value={whForm.district}
                  onChange={(e) => {
                    const hit = HANOI_DISTRICT_COORDS.find((d) => d.district === e.target.value);
                    setWhForm({
                      ...whForm,
                      district: e.target.value,
                      lat: hit?.lat ?? whForm.lat,
                      lng: hit?.lng ?? whForm.lng,
                    });
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                >
                  {HANOI_DISTRICT_COORDS.map((d) => (
                    <option key={d.district} value={d.district}>
                      {d.district}, Hà Nội
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={whForm.contactName}
                  onChange={(e) => setWhForm({ ...whForm, contactName: e.target.value })}
                  placeholder="Người phụ trách kho"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <input
                  type="text"
                  value={whForm.contactPhone}
                  onChange={(e) => setWhForm({ ...whForm, contactPhone: e.target.value })}
                  placeholder="SĐT kho (VD: 0912345678)"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 px-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whForm.isDefault}
                    onChange={(e) => setWhForm({ ...whForm, isDefault: e.target.checked })}
                    className="rounded accent-orange-500"
                  />
                  <span>Đặt làm kho mặc định</span>
                </label>
              </div>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                loading={saving}
                data-testid="shop-add-warehouse-btn"
                icon={Plus}
              >
                Lưu kho lấy hàng mới
              </Button>
            </form>
          </div>

          {/* Working hours & Vacation Mode */}
          <form
            onSubmit={handleSaveOperations}
            className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5"
          >
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-500" />
              Giờ làm việc &amp; Chế độ Tạm nghỉ (Vacation Mode)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Giờ mở cửa
                </label>
                <input
                  type="time"
                  value={opsForm.openTime}
                  onChange={(e) => setOpsForm({ ...opsForm, openTime: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Giờ đóng cửa
                </label>
                <input
                  type="time"
                  value={opsForm.closeTime}
                  onChange={(e) => setOpsForm({ ...opsForm, closeTime: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ngày làm việc trong tuần
                </label>
                <div className="flex flex-wrap gap-1">
                  {WEEK_DAYS.map((day) => {
                    const on = opsForm.workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          setOpsForm((prev) => ({
                            ...prev,
                            workingDays: on
                              ? prev.workingDays.filter((d) => d !== day)
                              : [...prev.workingDays, day],
                          }))
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          on
                            ? 'bg-orange-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-500'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Vacation Mode Toggle Card */}
            <div
              className={`p-4 rounded-2xl border space-y-3 transition-all ${
                opsForm.vacationEnabled
                  ? 'bg-indigo-50/80 dark:bg-indigo-950/35 border-indigo-300 dark:border-indigo-700'
                  : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Moon className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                      Chế độ Tạm nghỉ (Vacation Mode)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Ngừng nhận đơn hàng mới khi nghỉ lễ mà <strong>không bị tính phạt hủy đơn</strong>. Nếu tạm nghỉ quá{' '}
                      <strong>{VACATION_MAX_DAYS_BEFORE_HIDE} ngày</strong>, Admin có thể tạm ẩn gian hàng khỏi tìm kiếm.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="shop-vacation-toggle"
                  onClick={() =>
                    setOpsForm((prev) => ({ ...prev, vacationEnabled: !prev.vacationEnabled }))
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition-colors ${
                    opsForm.vacationEnabled
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {opsForm.vacationEnabled ? 'Đang bật Tạm nghỉ ✓' : 'Bật Tạm nghỉ'}
                </button>
              </div>

              {opsForm.vacationEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-indigo-200/70 dark:border-indigo-800/50">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Từ ngày
                    </label>
                    <input
                      type="date"
                      value={opsForm.vacationStart}
                      onChange={(e) => setOpsForm({ ...opsForm, vacationStart: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Dự kiến mở lại
                    </label>
                    <input
                      type="date"
                      value={opsForm.vacationEnd}
                      onChange={(e) => setOpsForm({ ...opsForm, vacationEnd: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Thông báo gửi khách
                    </label>
                    <input
                      type="text"
                      data-testid="shop-vacation-reason"
                      value={opsForm.vacationReason}
                      onChange={(e) => setOpsForm({ ...opsForm, vacationReason: e.target.value })}
                      placeholder="VD: Nghỉ lễ 30/4 - 1/5..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={saving}
                data-testid="shop-ops-save-btn"
                icon={CheckCircle2}
              >
                Lưu trạng thái hoạt động
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== SECTION 4: SUB-ACCOUNTS & AUDIT LOG ==================== */}
      {section === 'staff' && (
        <div className="space-y-5">
          {/* Sub-account role permission guide */}
          <div className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-500" />
                Phân quyền Nhân viên nội bộ (Sub-Account)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cấp tài khoản riêng cho nhân viên đóng gói, trực chat, kế toán mà <strong>không lộ mật khẩu tài khoản chủ shop</strong>. Mọi thao tác đều được ghi vào Nhật ký (Audit Log) cho Admin kiểm tra khi tranh chấp.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {Object.values(SUB_ACCOUNT_ROLES).map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-1"
                >
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${r.badgeColor}`}>
                    {r.label}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {r.description}
                  </p>
                </div>
              ))}
            </div>

            {!isSubRestrictedKycStaff && (
              <form
                onSubmit={handleCreateSubAccount}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-dashed border-slate-300 dark:border-slate-700 space-y-3"
              >
                <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                  + Tạo tài khoản phụ cho nhân viên mới
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    required
                    data-testid="shop-sub-name"
                    value={subForm.fullName}
                    onChange={(e) => setSubForm({ ...subForm, fullName: e.target.value })}
                    placeholder="Họ tên nhân viên *"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <input
                    type="email"
                    required
                    data-testid="shop-sub-email"
                    value={subForm.email}
                    onChange={(e) => setSubForm({ ...subForm, email: e.target.value })}
                    placeholder="Email đăng nhập riêng *"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <input
                    type="text"
                    value={subForm.phone}
                    onChange={(e) => setSubForm({ ...subForm, phone: e.target.value })}
                    placeholder="Số điện thoại"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <select
                    data-testid="shop-sub-role"
                    value={subForm.staffRole}
                    onChange={(e) => setSubForm({ ...subForm, staffRole: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  >
                    {Object.values(SUB_ACCOUNT_ROLES).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={saving}
                  data-testid="shop-create-sub-btn"
                  icon={Plus}
                >
                  Cấp tài khoản nhân viên
                </Button>
              </form>
            )}

            {/* Existing Sub-accounts Table */}
            <div className="space-y-2">
              {(shopProfile.subAccounts || []).length === 0 ? (
                <p className="text-xs text-slate-400 italic">Chưa có tài khoản nhân viên phụ nào.</p>
              ) : (
                (shopProfile.subAccounts || []).map((sub) => {
                  const rMeta = SUB_ACCOUNT_ROLES[sub.staffRole] || SUB_ACCOUNT_ROLES.PACKER;
                  const isActiveSession = activeSubAccount?.id === sub.id;
                  return (
                    <div
                      key={sub.id}
                      data-testid={`shop-sub-card-${sub.email}`}
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        sub.isActive
                          ? 'bg-white dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                          : 'bg-slate-100/70 dark:bg-slate-900/30 border-slate-200 dark:border-slate-800 opacity-60'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-slate-900 dark:text-white">
                            {sub.fullName}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${rMeta.badgeColor}`}>
                            {rMeta.label}
                          </span>
                          {!sub.isActive && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-600">
                              Đang khóa
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {sub.email} {sub.phone ? `• ${sub.phone}` : ''} • Tạo lúc {sub.createdAt}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {sub.isActive && onImpersonateSubAccount && (
                          <button
                            type="button"
                            data-testid={`shop-impersonate-${sub.email}`}
                            onClick={() => onImpersonateSubAccount(isActiveSession ? null : sub)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isActiveSession
                                ? 'bg-emerald-600 text-white'
                                : 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100'
                            }`}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{isActiveSession ? 'Đang dùng phiên này' : 'Thử quyền nhân viên'}</span>
                          </button>
                        )}
                        {!isSubRestrictedKycStaff && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleSubAccount(sub.id)}
                              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-amber-50 cursor-pointer inline-flex items-center gap-1"
                            >
                              <Power className="w-3 h-3" />
                              <span>{sub.isActive ? 'Khóa' : 'Mở khóa'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubAccount(sub.id)}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Thu hồi tài khoản"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Audit Log Viewer */}
          <div className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-purple-500" />
              Nhật ký thao tác nội bộ (Audit Log — đồng bộ với Admin)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase text-slate-400">
                    <th className="py-2 pr-3">Thời gian</th>
                    <th className="py-2 pr-3">Người thực hiện</th>
                    <th className="py-2 pr-3">Phân hệ</th>
                    <th className="py-2">Chi tiết thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {(shopProfile.auditLogs || []).slice(0, 15).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                        {log.createdAt}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{log.actorName}</span>
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 font-bold">
                          {log.actorRole}
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-semibold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                        {log.module}
                      </td>
                      <td className="py-2 text-slate-600 dark:text-slate-300">{log.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShopProfileSettings;
