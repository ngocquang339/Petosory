import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Settings, BarChart3, Building2, BellRing, ShieldCheck, Award, Lock, UserCheck, Tag, Scissors, ClipboardCheck, PawPrint, Handshake, Megaphone, Siren } from 'lucide-react';
import Dashboard from '../components/owner/Dashboard';
import OwnerAnalytics from '../components/owner/OwnerAnalytics';
import Management from '../components/owner/Management';
import SpaKycBranchesPanel from '../components/owner/SpaKycBranchesPanel';
import SpaPricingMatrixPanel from '../components/owner/SpaPricingMatrixPanel';
import SpaSchedulingStaffPanel from '../components/owner/SpaSchedulingStaffPanel';
import SpaCareOpsPanel from '../components/owner/SpaCareOpsPanel';
import SpaPetCrmPanel from '../components/owner/SpaPetCrmPanel';
import SpaEcosystemPanel from '../components/owner/SpaEcosystemPanel';
import SpaGrowthReviewsPanel from '../components/owner/SpaGrowthReviewsPanel';
import SpaSafetyHealthPanel from '../components/owner/SpaSafetyHealthPanel';
import { spaService } from '../services/spaService';
import {
  spaProfileService,
  SPA_KYC_STATUS_META,
  SPA_SUB_ACCOUNT_ROLES,
  canSpaSubAccountAccessTab,
  setActiveSpaSubAccountSession,
  getActiveSpaSubAccountSession,
} from '../services/spaProfileService';
import { petStatusService } from '../services/petStatusService';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/constants';
import Button from '../components/common/Button';

export const OwnerDashboardPage = () => {
  const { user, role, loginAsDemo } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'analytics' | 'management'
  const [bookings, setBookings] = useState([]);
  const [spa, setSpa] = useState(null);
  const [kycProfile, setKycProfile] = useState(
    () => spaProfileService.getStateSync()?.profiles?.find((p) => p.id === 'spa-acct-1') || null
  );
  const [spaProfileState, setSpaProfileState] = useState(() => spaProfileService.getStateSync());
  const [activeSubAccount, setActiveSubAccount] = useState(() => getActiveSpaSubAccountSession());
  const [switchingRole, setSwitchingRole] = useState(false);
  const [unreadPetAlerts, setUnreadPetAlerts] = useState(() =>
    petStatusService.getUnreadSpaNotificationsCount()
  );

  const refreshBookings = async () => {
    const [bList, profState] = await Promise.all([
      spaService.getSpaBookings(),
      spaProfileService.getState().catch(() => null),
    ]);
    setBookings(bList);
    if (profState) setSpaProfileState(profState);
  };

  useEffect(() => {
    if (role !== ROLES.SPA_OWNER) return;
    setUnreadPetAlerts(petStatusService.getUnreadSpaNotificationsCount());
    const unsubStatus = petStatusService.subscribeToPetStatus(() => {
      setUnreadPetAlerts(petStatusService.getUnreadSpaNotificationsCount());
    });
    return () => unsubStatus();
  }, [role]);

  useEffect(() => {
    if (role !== ROLES.SPA_OWNER) return;
    const loadData = async () => {
      const [bList, apiSpas, profState] = await Promise.all([
        spaService.getSpaBookings(),
        fetch('/api/spas')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d?.items || null)
          .catch(() => null),
        spaProfileService.getState().catch(() => null),
      ]);
      setBookings(bList);
      if (profState) {
        setSpaProfileState(profState);
        if (profState.profiles) {
          const mine = profState.profiles.find((p) => p.id === 'spa-acct-1') || profState.profiles[0];
          if (mine) setKycProfile(mine);
        }
      }
      if (Array.isArray(apiSpas) && apiSpas.length > 0) {
        setSpa(apiSpas[0]);
      } else {
        const localSpas = await spaService.getSpas().catch(() => []);
        setSpa(localSpas[0] || null);
      }
    };
    loadData();

    // Subscribe to realtime Spa booking updates
    const unsubscribeBookings = spaService.subscribeToBookings(() => {
      refreshBookings();
    });

    return () => {
      if (unsubscribeBookings) unsubscribeBookings();
    };
  }, [role]);

  const handleQuickSpaOwnerLogin = async () => {
    setSwitchingRole(true);
    try {
      await loginAsDemo(ROLES.SPA_OWNER);
    } finally {
      setSwitchingRole(false);
    }
  };

  // Strict RBAC guard: Only SPA_OWNER can operate the Spa Care Portal
  if (role !== ROLES.SPA_OWNER) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-8 text-center shadow-xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto">
            <Building2 className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Khu vực Chủ Cơ sở Spa Chăm sóc (Spa Owner)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Trang này dành riêng cho đối tác <strong>Chủ Spa &amp; Phòng khám thú cưng</strong> để quản lý lịch hẹn chăm sóc, định vị cơ sở trên bản đồ và thống kê dịch vụ Spa.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="md"
              icon={Building2}
              loading={switchingRole}
              onClick={handleQuickSpaOwnerLogin}
              className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700"
            >
              Chuyển sang tài khoản Chủ Spa (Demo)
            </Button>
            <Link to="/login" className="w-full sm:w-auto">
              <Button variant="outline" size="md" className="w-full">
                Đi tới trang Đăng nhập
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingBookingsCount = bookings.filter((b) => b.status === 'PENDING').length;

  const handleConfirmBooking = async (id) => {
    await spaService.confirmSpaBooking(id);
    await refreshBookings();
  };

  const handleRejectBooking = async (id, reason) => {
    await spaService.rejectSpaBooking(id, reason);
    await refreshBookings();
  };

  const handleUpdateVisitStatus = async (id, visitStatus) => {
    await spaService.updateVisitStatus(id, visitStatus);
    await refreshBookings();
  };

  const handleSelectSubAccount = (sub) => {
    setActiveSubAccount(sub);
    setActiveSpaSubAccountSession(sub);
    if (sub) {
      const allowedTabs = SPA_SUB_ACCOUNT_ROLES[sub.staffRole]?.allowedTabs || ['dashboard'];
      setActiveTab(allowedTabs[0]);
    }
    refreshBookings();
  };

  const canAccessActiveTab = canSpaSubAccountAccessTab(activeSubAccount, activeTab);

  const tabItems = [
    {
      id: 'dashboard',
      label: 'Lịch hẹn & Hậu khám',
      icon: LayoutDashboard,
      testId: 'spa-tab-dashboard',
      badge: pendingBookingsCount + unreadPetAlerts,
    },
    {
      id: 'analytics',
      label: 'Thống kê & Tài chính Spa',
      icon: BarChart3,
      testId: 'spa-tab-analytics',
      badge: 0,
    },
    {
      id: 'management',
      label: 'Định vị cơ sở & Menu dịch vụ',
      icon: Settings,
      testId: 'spa-tab-management',
      badge: 0,
    },
    {
      id: 'pricing_matrix',
      label: 'Bảng giá động & Phụ phí',
      icon: Tag,
      testId: 'spa-tab-pricing-matrix',
      badge: 0,
    },
    {
      id: 'staff_scheduling',
      label: 'Nhân sự, Ca trực & Walk-in',
      icon: Scissors,
      testId: 'spa-tab-staff-scheduling',
      badge: 0,
    },
    {
      id: 'care_ops',
      label: 'Đón – Chăm sóc – Trả',
      icon: ClipboardCheck,
      testId: 'spa-tab-care-ops',
      badge: 0,
    },
    {
      id: 'pet_crm',
      label: 'Hồ sơ Pet, Combo & CRM',
      icon: PawPrint,
      testId: 'spa-tab-pet-crm',
      badge: 0,
    },
    {
      id: 'ecosystem',
      label: 'Liên kết Shop & B2B',
      icon: Handshake,
      testId: 'spa-tab-ecosystem',
      badge: 0,
    },
    {
      id: 'growth_reviews',
      label: 'Marketing, Chat & Đánh giá',
      icon: Megaphone,
      testId: 'spa-tab-growth-reviews',
      badge: 0,
    },
    {
      id: 'safety_health',
      label: 'An toàn, Sức khỏe & Kháng nghị',
      icon: Siren,
      testId: 'spa-tab-safety-health',
      badge: 0,
    },
    {
      id: 'kyc_branches',
      label: 'Hồ sơ KYC & Chi nhánh',
      icon: ShieldCheck,
      testId: 'spa-tab-kyc-branches',
      badge: 0,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Sub-Account Active Session Banner (RBAC enforcement & Audit Log attribution) */}
      {activeSubAccount && (
        <div
          data-testid="spa-active-sub-banner"
          className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-700 text-xs text-sky-900 dark:text-sky-200 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 font-bold">
            <UserCheck className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              Đang hoạt động bằng Tài khoản nhân viên: <strong>{activeSubAccount.fullName}</strong> (
              {SPA_SUB_ACCOUNT_ROLES[activeSubAccount.staffRole]?.label}) — Quyền giới hạn đúng vai trò &amp; mọi thao tác lưu Audit Log Admin.
            </span>
          </div>
          <button
            type="button"
            data-testid="spa-exit-sub-btn"
            onClick={() => handleSelectSubAccount(null)}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer"
          >
            Quay lại quyền Chủ Spa gốc
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 p-6 rounded-3xl text-white shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-white/10 rounded-xl">
              <Building2 className="w-5 h-5 text-purple-300" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black">
              Bảng điều khiển Chủ Spa Chăm sóc (Spa Owner)
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-purple-200">
            <span>
              Cơ sở: <b>{kycProfile?.brandName || user?.spaName || 'Petosory Flagship Spa & Grooming'}</b>
            </span>
            {kycProfile && (
              <span className="px-2 py-0.5 rounded-full bg-white/15 text-white text-[10.5px] font-extrabold">
                {SPA_KYC_STATUS_META[kycProfile.kycStatus]?.label || kycProfile.kycStatus}
              </span>
            )}
            {kycProfile?.verifiedBadge && (
              <span
                data-testid="spa-header-verified-badge"
                className="px-2 py-0.5 rounded-full bg-sky-500 text-white text-[10.5px] font-black inline-flex items-center gap-1"
              >
                <Award className="w-3 h-3" />
                Spa Xác Thực
              </span>
            )}
          </div>
        </div>

        {/* 4 Spa Tabs (strictly gated by activeSubAccount RBAC!) */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white/10 p-1.5 rounded-2xl backdrop-blur-md">
          {tabItems.map((tab) => {
            const Icon = tab.icon;
            const allowed = canSpaSubAccountAccessTab(activeSubAccount, tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={tab.testId}
                disabled={!allowed}
                onClick={() => allowed && setActiveTab(tab.id)}
                title={!allowed ? 'Vai trò nhân viên hiện tại không được truy cập mục này' : undefined}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${!allowed
                    ? 'opacity-40 cursor-not-allowed text-purple-200'
                    : activeTab === tab.id
                      ? 'bg-white text-purple-900 shadow-md cursor-pointer'
                      : 'text-purple-200 hover:text-white cursor-pointer'
                  }`}
              >
                {allowed ? <Icon className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
                {tab.badge > 0 && allowed && (
                  <span
                    data-testid="spa-tab-alert-badge"
                    className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none inline-flex items-center gap-0.5"
                  >
                    {unreadPetAlerts > 0 && <BellRing className="w-2.5 h-2.5" />}
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body content based on active tab & RBAC */}
      {!canAccessActiveTab ? (
        <div
          data-testid="spa-rbac-blocked-card"
          className="p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center space-y-2"
        >
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-black text-slate-800 dark:text-white">
            Tài khoản nhân viên phụ không có quyền truy cập mục này
          </p>
        </div>
      ) : activeTab === 'dashboard' ? (
        <Dashboard
          bookings={bookings}
          activeSubAccount={activeSubAccount}
          subAccounts={spaProfileState?.subAccounts || []}
          bookingAssignments={spaProfileState?.bookingAssignments || {}}
          onConfirmBooking={handleConfirmBooking}
          onRejectBooking={handleRejectBooking}
          onUpdateVisitStatus={handleUpdateVisitStatus}
          onAssignmentUpdated={refreshBookings}
        />
      ) : activeTab === 'analytics' ? (
        <OwnerAnalytics bookings={bookings} spa={spa} />
      ) : activeTab === 'pricing_matrix' ? (
        <SpaPricingMatrixPanel accountId="spa-acct-1" />
      ) : activeTab === 'staff_scheduling' ? (
        <SpaSchedulingStaffPanel accountId="spa-acct-1" onBookingsChanged={refreshBookings} />
      ) : activeTab === 'care_ops' ? (
        <SpaCareOpsPanel
          bookings={bookings}
          onBookingsChanged={refreshBookings}
          onUpdateVisitStatus={handleUpdateVisitStatus}
        />
      ) : activeTab === 'pet_crm' ? (
        <SpaPetCrmPanel />
      ) : activeTab === 'ecosystem' ? (
        <SpaEcosystemPanel />
      ) : activeTab === 'growth_reviews' ? (
        <SpaGrowthReviewsPanel />
      ) : activeTab === 'safety_health' ? (
        <SpaSafetyHealthPanel bookings={bookings} />
      ) : activeTab === 'kyc_branches' ? (
        <SpaKycBranchesPanel
          accountId="spa-acct-1"
          onProfileUpdated={(updated) => setKycProfile(updated)}
          onImpersonateSubAccount={handleSelectSubAccount}
        />
      ) : (
        <Management spa={spa} onSpaUpdated={(updated) => setSpa(updated)} />
      )}
    </div>
  );
};

export default OwnerDashboardPage;
