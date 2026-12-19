import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Settings, BarChart3, Building2, BellRing } from 'lucide-react';
import Dashboard from '../components/owner/Dashboard';
import OwnerAnalytics from '../components/owner/OwnerAnalytics';
import Management from '../components/owner/Management';
import { spaService } from '../services/spaService';
import { petStatusService } from '../services/petStatusService';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { ROLES } from '@/shared/utils/constants';
import Button from '@/shared/components/common/Button';

export const OwnerDashboardPage = () => {
  const { user, role, loginAsDemo } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'analytics' | 'management'
  const [bookings, setBookings] = useState([]);
  const [spa, setSpa] = useState(null);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [unreadPetAlerts, setUnreadPetAlerts] = useState(() =>
    petStatusService.getUnreadSpaNotificationsCount()
  );

  const refreshBookings = async () => {
    const bList = await spaService.getSpaBookings();
    setBookings(bList);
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
      const [bList, apiSpas] = await Promise.all([
        spaService.getSpaBookings(),
        fetch('/api/spas')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d?.items || null)
          .catch(() => null),
      ]);
      setBookings(bList);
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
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
          <p className="text-xs text-purple-200">
            Cơ sở: <b>{user?.spaName || 'Petosory Flagship Spa & Grooming'}</b> • Quản lý Lịch hẹn, Dịch vụ &amp; Định vị cơ sở
          </p>
        </div>

        {/* 3 Spa-Only Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white/10 p-1.5 rounded-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-white text-purple-900 shadow-md'
                : 'text-purple-200 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Lịch hẹn &amp; Hậu khám</span>
            {(pendingBookingsCount > 0 || unreadPetAlerts > 0) && (
              <span
                data-testid="spa-tab-alert-badge"
                className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none inline-flex items-center gap-0.5"
              >
                {unreadPetAlerts > 0 && <BellRing className="w-2.5 h-2.5" />}
                {pendingBookingsCount + unreadPetAlerts}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-white text-purple-900 shadow-md'
                : 'text-purple-200 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" /> Thống kê &amp; Tài chính Spa
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('management')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'management'
                ? 'bg-white text-purple-900 shadow-md'
                : 'text-purple-200 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" /> Định vị cơ sở &amp; Menu dịch vụ
          </button>
        </div>
      </div>

      {/* Body content based on active tab */}
      {activeTab === 'dashboard' ? (
        <Dashboard
          bookings={bookings}
          onConfirmBooking={handleConfirmBooking}
          onRejectBooking={handleRejectBooking}
          onUpdateVisitStatus={handleUpdateVisitStatus}
        />
      ) : activeTab === 'analytics' ? (
        <OwnerAnalytics bookings={bookings} spa={spa} />
      ) : (
        <Management spa={spa} onSpaUpdated={(updated) => setSpa(updated)} />
      )}
    </div>
  );
};

export default OwnerDashboardPage;
