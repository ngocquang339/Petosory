import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  ShieldCheck,
  ShieldAlert,
  User,
  Search,
  Mail,
  Phone,
  MapPin,
  Cloud,
  Lock,
  Unlock,
  Edit3,
  Ban,
  FileJson,
  Download,
  CheckCircle2,
  XCircle,
  PawPrint,
  History,
  AlertTriangle,
  MailX,
  RefreshCw,
  MessageSquare,
} from 'lucide-react';
import { ROLES } from '../../utils/constants';
import { authService } from '../../services/authService';
import {
  customerGovernanceService,
  ACCOUNT_STATUS_META,
  ABUSE_REASON_PRESETS,
  PRIVACY_REQUEST_TYPES,
  PRIVACY_STATUS_META,
  HANOI_DISTRICTS,
  SEED_MASTER_PET_TAXONOMY,
} from '../../services/customerGovernanceService';
import Modal from '../common/Modal';
import AdminPetTaxonomyPanel from './AdminPetTaxonomyPanel';
import AdminCommunityModerationPanel from './AdminCommunityModerationPanel';

const ROLE_META = {
  [ROLES.CUSTOMER]: {
    label: 'Khách hàng (customer)',
    short: 'Customer',
    badge:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  [ROLES.SPA_OWNER]: {
    label: 'Chủ Spa chăm sóc (spa_owner)',
    short: 'Spa Owner',
    badge:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
  },
  [ROLES.SHOP_OWNER]: {
    label: 'Chủ Shop bán đồ (shop_owner)',
    short: 'Shop Owner',
    badge:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  [ROLES.ADMIN]: {
    label: 'Quản trị viên (admin)',
    short: 'Admin',
    badge:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
};

const PRIVACY_TYPE_MAP = Object.fromEntries(PRIVACY_REQUEST_TYPES.map((t) => [t.id, t]));

const formatVnd = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;

const downloadJsonFile = (filename, payload) => {
  try {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Fallback no-op in restricted browser contexts
  }
};

export const AdminUserManagement = ({
  users = [],
  currentUserEmail = '',
  onUsersChanged,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState('accounts'); // accounts | privacy | taxonomy
  const [overview, setOverview] = useState(() => customerGovernanceService.getCachedOverview());
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Filters for Sub-tab 1
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [spendFilter, setSpendFilter] = useState('ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Modal: Lost-access Contact Recovery
  const [contactTarget, setContactTarget] = useState(null);
  const [contactForm, setContactForm] = useState({
    email: '',
    phone: '',
    district: 'Đống Đa, Hà Nội',
    reason: '',
  });

  // Modal: Account Moderation (Suspend / Ban / Restore)
  const [modTarget, setModTarget] = useState(null);
  const [modAction, setModAction] = useState('SUSPEND');
  const [modDays, setModDays] = useState(7);
  const [modFlags, setModFlags] = useState([]);
  const [modReason, setModReason] = useState('');

  // Community UGC Moderation State
  const [communityState, setCommunityState] = useState({ posts: [], reports: [] });

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const [data, comm] = await Promise.all([
        customerGovernanceService.getAdminOverview(),
        customerGovernanceService.getAdminCommunityOverview().catch(() => null),
      ]);
      if (data) setOverview(data);
      if (comm) {
        setCommunityState({
          posts: Array.isArray(comm.posts) ? comm.posts : [],
          reports: Array.isArray(comm.reports) ? comm.reports : [],
        });
      }
    } catch {
      // Keep cached/fallback list silently
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOverview();
    }, 0);
    const onUpdated = () => loadOverview();
    window.addEventListener('petosory:customer-gov-updated', onUpdated);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('petosory:customer-gov-updated', onUpdated);
    };
  }, [loadOverview]);

  // Merge authoritative backend records with any cloud metadata from `users` prop
  const mergedUsers = useMemo(() => {
    const cloudByEmail = new Map(
      (users || []).map((u) => [String(u.email || '').toLowerCase(), u])
    );
    const baseList =
      Array.isArray(overview?.customers) && overview.customers.length > 0
        ? overview.customers
        : (users || []).map((u, idx) => ({
            id: u.id || `local-${idx}`,
            email: u.email,
            fullName: u.fullName || '',
            phone: u.phone || '',
            role: u.role || ROLES.CUSTOMER,
            avatar: u.avatar || '',
            district: u.district || 'Đống Đa, Hà Nội',
            accountStatus: u.banned ? 'BANNED' : 'ACTIVE',
            banned: Boolean(u.banned),
            anonymized: false,
            marketingOptOut: false,
            isLoginLocked: false,
            ordersCount: 0,
            cancelledOrdersCount: 0,
            bookingsCount: 0,
            totalSpent: 0,
            petsCount: 0,
            autoRiskSignals: [],
            abuseFlags: [],
            createdAt: u.joinedAt || '',
          }));

    return baseList.map((item) => {
      const cloudMatch = cloudByEmail.get(String(item.email || '').toLowerCase());
      return {
        ...item,
        fromCloud: Boolean(cloudMatch?.fromCloud),
      };
    });
  }, [overview, users]);

  const privacyRequests = useMemo(
    () => (Array.isArray(overview?.privacyRequests) ? overview.privacyRequests : []),
    [overview]
  );

  const auditLogs = useMemo(
    () => (Array.isArray(overview?.auditLogs) ? overview.auditLogs : []),
    [overview]
  );

  const petTaxonomy = useMemo(
    () =>
      Array.isArray(overview?.petTaxonomy) && overview.petTaxonomy.length > 0
        ? overview.petTaxonomy
        : SEED_MASTER_PET_TAXONOMY,
    [overview]
  );

  const kpis = useMemo(() => {
    const roleCounts = {
      ALL: mergedUsers.length,
      [ROLES.CUSTOMER]: 0,
      [ROLES.SPA_OWNER]: 0,
      [ROLES.SHOP_OWNER]: 0,
      [ROLES.ADMIN]: 0,
    };
    let lockedOrSanctioned = 0;
    let anonymizedCount = 0;
    mergedUsers.forEach((u) => {
      if (roleCounts[u.role] !== undefined) roleCounts[u.role] += 1;
      if (u.isLoginLocked || u.accountStatus === 'SUSPENDED' || u.accountStatus === 'BANNED') {
        lockedOrSanctioned += 1;
      }
      if (u.accountStatus === 'ANONYMIZED' || u.anonymized) anonymizedCount += 1;
    });
    const pendingPrivacy = privacyRequests.filter((r) => r.status === 'PENDING').length;
    return { roleCounts, lockedOrSanctioned, anonymizedCount, pendingPrivacy };
  }, [mergedUsers, privacyRequests]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedUsers.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter === 'LOGIN_LOCKED' && !u.isLoginLocked) return false;
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'LOGIN_LOCKED' &&
        u.accountStatus !== statusFilter
      ) {
        return false;
      }
      const spent = Number(u.totalSpent || 0);
      if (spendFilter === 'ZERO' && spent > 0) return false;
      if (spendFilter === 'UNDER_1M' && (spent <= 0 || spent >= 1000000)) return false;
      if (spendFilter === '1M_5M' && (spent < 1000000 || spent >= 5000000)) return false;
      if (spendFilter === 'VIP_5M' && spent < 5000000) return false;
      if (districtFilter !== 'ALL' && String(u.district || '') !== districtFilter) return false;

      if (!q) return true;
      const hay = [u.id, u.fullName, u.email, u.phone, u.district, u.role]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [mergedUsers, roleFilter, statusFilter, spendFilter, districtFilter, searchQuery]);

  // Handlers
  const handleRoleChange = async (user, nextRole) => {
    if (user.role === nextRole) return;
    setBusyId(user.id);
    try {
      await authService.updateUserRole(user.email, nextRole);
      if (onUsersChanged) await onUsersChanged();
      await loadOverview();
      onNotify?.(
        'success',
        `Đã cấp quyền "${ROLE_META[nextRole]?.label || nextRole}" cho tài khoản ${user.email}.`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật quyền người dùng');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlockLogin = async (u) => {
    setBusyId(u.id);
    try {
      await customerGovernanceService.adminUnlockLogin(u.id);
      await loadOverview();
      onNotify?.('success', `Đã mở khóa đăng nhập (xóa khóa brute-force) cho ${u.email}.`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể mở khóa đăng nhập.');
    } finally {
      setBusyId(null);
    }
  };

  const openContactModal = (u) => {
    setContactTarget(u);
    setContactForm({
      email: u.email || '',
      phone: u.phone || '',
      district: u.district || 'Đống Đa, Hà Nội',
      reason: 'Hỗ trợ khách xác minh danh tính cập nhật lại thông tin liên hệ bị mất truy cập',
    });
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    if (!contactTarget) return;
    setBusyId(contactTarget.id);
    try {
      await customerGovernanceService.adminUpdateContact(contactTarget.id, contactForm);
      await loadOverview();
      if (onUsersChanged) await onUsersChanged();
      onNotify?.('success', `Đã cập nhật Email/SĐT khôi phục truy cập cho ${contactTarget.fullName}.`);
      setContactTarget(null);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật thông tin liên hệ.');
    } finally {
      setBusyId(null);
    }
  };

  const openModerationModal = (u) => {
    setModTarget(u);
    setModAction(u.accountStatus === 'ACTIVE' ? 'SUSPEND' : 'RESTORE');
    setModDays(7);
    setModFlags(Array.isArray(u.abuseFlags) ? [...u.abuseFlags] : []);
    setModReason(u.moderationReason || '');
  };

  const toggleAbuseFlag = (flagId) => {
    setModFlags((prev) =>
      prev.includes(flagId) ? prev.filter((x) => x !== flagId) : [...prev, flagId]
    );
  };

  const handleSubmitModeration = async (e) => {
    e.preventDefault();
    if (!modTarget) return;
    setBusyId(modTarget.id);
    try {
      await customerGovernanceService.adminModerateAccount(modTarget.id, {
        action: modAction,
        durationDays: Number(modDays) || 7,
        abuseFlags: modFlags,
        reason: modReason,
      });
      await loadOverview();
      onNotify?.(
        'success',
        modAction === 'RESTORE'
          ? `Đã mở khóa và khôi phục hoạt động cho tài khoản ${modTarget.email}.`
          : modAction === 'BAN'
          ? `Đã KHÓA VĨNH VIỄN tài khoản ${modTarget.email} do hành vi lạm dụng.`
          : `Đã TẠM KHÓA ${modDays} ngày tài khoản ${modTarget.email}.`
      );
      setModTarget(null);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể thực hiện kiểm duyệt tài khoản.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProcessPrivacy = async (reqItem, decision) => {
    setBusyId(reqItem.id);
    try {
      const res = await customerGovernanceService.adminProcessPrivacyRequest(reqItem.id, {
        decision,
      });
      await loadOverview();
      if (onUsersChanged) await onUsersChanged();
      if (decision === 'REJECT') {
        onNotify?.('success', `Đã từ chối yêu cầu ${reqItem.requestCode}.`);
      } else if (reqItem.requestType === 'ACCOUNT_ANONYMIZE') {
        const preserved = res?.request?.accountingVouchersPreserved ?? 0;
        onNotify?.(
          'success',
          `Đã xóa PII & ẩn danh hóa tài khoản ${reqItem.userName}; bảo toàn ${preserved} chứng từ giao dịch tài chính kế toán.`
        );
      } else if (reqItem.requestType === 'DATA_EXPORT') {
        onNotify?.('success', `Đã xuất gói dữ liệu cá nhân JSON cho ${reqItem.requestCode}.`);
      } else {
        onNotify?.('success', `Đã thực thi hủy nhận tin quảng cáo cho ${reqItem.userName}.`);
      }
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý yêu cầu quyền dữ liệu cá nhân.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCommunityAlerts = useMemo(() => {
    const openReports = (communityState.reports || []).filter((r) => r.status === 'OPEN').length;
    const pendingPosts = (communityState.posts || []).filter(
      (p) => p.moderationStatus === 'PENDING'
    ).length;
    return openReports + pendingPosts;
  }, [communityState]);

  return (
    <div className="space-y-5">
      {/* Header & Sub-tab Navigation */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="admin-users-sub-accounts"
            onClick={() => {
              setSubTab('accounts');
              loadOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'accounts'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>1. Tài khoản & Chống lạm dụng</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/15 tabular-nums">
              {kpis.roleCounts.ALL}
            </span>
          </button>

          <button
            type="button"
            data-testid="admin-users-sub-privacy"
            onClick={() => {
              setSubTab('privacy');
              loadOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'privacy'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>2. Quyền Dữ liệu cá nhân (GDPR / NĐ 13)</span>
            {kpis.pendingPrivacy > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-white tabular-nums">
                {kpis.pendingPrivacy} chờ
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="admin-users-sub-taxonomy"
            onClick={() => {
              setSubTab('taxonomy');
              loadOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'taxonomy'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <PawPrint className="w-3.5 h-3.5" />
            <span>3. Dữ liệu chuẩn Thú cưng</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/15 tabular-nums">
              {petTaxonomy.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="admin-users-sub-community"
            onClick={() => {
              setSubTab('community');
              loadOverview();
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'community'
                ? 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>4. Cộng đồng & Kiểm duyệt UGC</span>
            {pendingCommunityAlerts > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-600 text-white tabular-nums">
                {pendingCommunityAlerts} cần duyệt
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={loadOverview}
          disabled={loadingOverview}
          className="self-start lg:self-auto px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
          <span>Làm mới dữ liệu</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Tổng tài khoản</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {kpis.roleCounts.ALL}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400">Khách hàng</span>
            <User className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {kpis.roleCounts[ROLES.CUSTOMER]}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
              Khóa / Chế tài
            </span>
            <ShieldAlert className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {kpis.lockedOrSanctioned}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              Yêu cầu Dữ liệu chờ
            </span>
            <FileJson className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {kpis.pendingPrivacy}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Đã ẩn danh PII
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1 tabular-nums">
            {kpis.anonymizedCount}
          </p>
        </div>
      </div>

      {/* ===================== SUB-TAB 1: ACCOUNTS & ANTI-ABUSE ===================== */}
      {subTab === 'accounts' && (
        <div className="space-y-4">
          {/* Multi-axis Filter Bar */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'Tất cả' },
                  { id: ROLES.CUSTOMER, label: 'Customer' },
                  { id: ROLES.SPA_OWNER, label: 'Spa Owner' },
                  { id: ROLES.SHOP_OWNER, label: 'Shop Owner' },
                  { id: ROLES.ADMIN, label: 'Admin' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRoleFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                      roleFilter === tab.id
                        ? 'bg-slate-900 dark:bg-orange-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10 dark:bg-white/10 tabular-nums">
                      {kpis.roleCounts[tab.id] || 0}
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  data-testid="admin-user-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm họ tên, email, SĐT, ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>
            </div>

            {/* Activity / Spending / Area filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/70">
              <select
                data-testid="admin-user-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">Trạng thái hoạt động: Tất cả</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="LOGIN_LOCKED">Đang bị khóa brute-force đăng nhập</option>
                <option value="SUSPENDED">Đang tạm khóa có thời hạn</option>
                <option value="BANNED">Đã khóa vĩnh viễn</option>
                <option value="ANONYMIZED">Đã xóa / Ẩn danh hóa PII</option>
              </select>

              <select
                data-testid="admin-user-spend-filter"
                value={spendFilter}
                onChange={(e) => setSpendFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">Mức chi tiêu: Tất cả</option>
                <option value="ZERO">Chưa chi tiêu (0đ)</option>
                <option value="UNDER_1M">Chi tiêu dưới 1.000.000đ</option>
                <option value="1M_5M">Chi tiêu từ 1 – 5 triệu đ</option>
                <option value="VIP_5M">Khách VIP (≥ 5.000.000đ)</option>
              </select>

              <select
                data-testid="admin-user-district-filter"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">Khu vực: Toàn Hà Nội</option>
                {HANOI_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Users Table / Card List */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
            {filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Không tìm thấy tài khoản nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {filteredUsers.map((u) => {
                  const roleMeta = ROLE_META[u.role] || ROLE_META[ROLES.CUSTOMER];
                  const statusMeta =
                    ACCOUNT_STATUS_META[u.accountStatus] || ACCOUNT_STATUS_META.ACTIVE;
                  const isSelf =
                    currentUserEmail &&
                    String(u.email || '').toLowerCase() === currentUserEmail.toLowerCase();
                  const isAnonymized = u.accountStatus === 'ANONYMIZED' || Boolean(u.anonymized);

                  return (
                    <div
                      key={u.id || u.email}
                      data-testid={`admin-user-row-${u.id}`}
                      className="p-4 sm:px-5 space-y-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <img
                            src={
                              u.avatar ||
                              'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120'
                            }
                            alt={u.fullName}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {u.fullName || u.email}
                              </p>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleMeta.badge}`}
                              >
                                {roleMeta.short}
                              </span>
                              <span
                                data-testid={`admin-user-status-${u.id}`}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusMeta.cls}`}
                              >
                                {statusMeta.label}
                              </span>
                              {u.isLoginLocked && (
                                <span
                                  data-testid={`admin-user-login-locked-${u.id}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300"
                                >
                                  <Lock className="w-3 h-3" /> Khóa brute-force đăng nhập
                                </span>
                              )}
                              {u.marketingOptOut && (
                                <span
                                  data-testid={`admin-user-optout-${u.id}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                                >
                                  <MailX className="w-3 h-3" /> Đã hủy quảng cáo
                                </span>
                              )}
                              {isSelf && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                                  Bạn
                                </span>
                              )}
                              {u.fromCloud && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                  <Cloud className="w-3 h-3" /> Cloud
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3 h-3" /> {u.email}
                              </span>
                              {u.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3 h-3" /> {u.phone}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> {u.district || 'Đống Đa, Hà Nội'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                                Chi tiêu: {formatVnd(u.totalSpent)}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 tabular-nums">
                                {u.ordersCount || 0} đơn hàng · {u.bookingsCount || 0} lịch hẹn
                              </span>
                              {u.cancelledOrdersCount > 0 && (
                                <span className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold tabular-nums">
                                  Hủy/bom: {u.cancelledOrdersCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions & Role Control */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {!isAnonymized && (
                            <>
                              <button
                                type="button"
                                data-testid={`admin-usr-unlock-${u.id}`}
                                disabled={busyId === u.id}
                                onClick={() => handleUnlockLogin(u)}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 ${
                                  u.isLoginLocked
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                    : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700'
                                }`}
                              >
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Mở khóa đăng nhập</span>
                              </button>

                              <button
                                type="button"
                                data-testid={`admin-usr-edit-contact-${u.id}`}
                                disabled={busyId === u.id}
                                onClick={() => openContactModal(u)}
                                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Sửa Email/SĐT</span>
                              </button>

                              {!isSelf && (
                                <button
                                  type="button"
                                  data-testid={`admin-usr-moderate-${u.id}`}
                                  disabled={busyId === u.id}
                                  onClick={() => openModerationModal(u)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                    u.accountStatus === 'ACTIVE'
                                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                                      : 'bg-amber-500 hover:bg-amber-600 text-white'
                                  }`}
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>
                                    {u.accountStatus === 'ACTIVE'
                                      ? 'Tạm khóa / Khóa'
                                      : 'Quản lý khóa'}
                                  </span>
                                </button>
                              )}
                            </>
                          )}

                          <select
                            aria-label={`Phân quyền cho ${u.email}`}
                            disabled={busyId === u.id || isAnonymized}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u, e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50"
                          >
                            <option value={ROLES.CUSTOMER}>Customer</option>
                            <option value={ROLES.SPA_OWNER}>Spa Owner</option>
                            <option value={ROLES.SHOP_OWNER}>Shop Owner</option>
                            <option value={ROLES.ADMIN}>Admin</option>
                          </select>
                        </div>
                      </div>

                      {/* Risk signals / Moderation Note */}
                      {(u.moderationReason || (u.autoRiskSignals && u.autoRiskSignals.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          {u.moderationReason && (
                            <span className="font-semibold">{u.moderationReason}</span>
                          )}
                          {(u.autoRiskSignals || []).map((sig, i) => (
                            <span
                              key={`${sig}-${i}`}
                              className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/60 border border-amber-300/70 text-[10px] font-bold"
                            >
                              {sig}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: PERSONAL DATA RIGHTS (GDPR / NĐ 13) ===================== */}
      {subTab === 'privacy' && (
        <div className="space-y-5">
          <div className="bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 p-4 rounded-2xl text-xs text-sky-900 dark:text-sky-200 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              Quy trình thực thi Quyền Dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP & GDPR)
            </p>
            <p className="text-sky-800/90 dark:text-sky-300/90">
              • <strong>Xuất dữ liệu cá nhân:</strong> Đóng gói JSON toàn bộ hồ sơ, thú cưng, đơn hàng và lịch hẹn (tự động loại bỏ tuyệt đối mật khẩu hash & token).
              <br />• <strong>Xóa / Ẩn danh hóa tài khoản:</strong> Xóa sạch PII trên tài khoản & khóa đăng nhập vĩnh viễn, đồng thời <strong>lưu giữ toàn vẹn chứng từ giao dịch tài chính ẩn danh</strong> phục vụ lưu trữ kế toán theo luật định.
            </p>
          </div>

          {/* Privacy Request Queue */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileJson className="w-4 h-4 text-orange-500" />
                Hàng chờ Yêu cầu Quyền dữ liệu cá nhân ({privacyRequests.length})
              </h3>
            </div>

            {privacyRequests.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Chưa có yêu cầu xuất dữ liệu, hủy quảng cáo hoặc xóa/ẩn danh hóa tài khoản nào từ khách hàng.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {privacyRequests.map((r) => {
                  const typeInfo = PRIVACY_TYPE_MAP[r.requestType] || { label: r.requestType };
                  const statusMeta = PRIVACY_STATUS_META[r.status] || PRIVACY_STATUS_META.PENDING;
                  return (
                    <div
                      key={r.id}
                      data-testid={`admin-prv-row-${r.id}`}
                      className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-black text-orange-600 dark:text-orange-400">
                            {r.requestCode}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                            {typeInfo.label}
                          </span>
                          <span
                            data-testid={`admin-prv-status-${r.id}`}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusMeta.cls}`}
                          >
                            {statusMeta.label}
                          </span>
                          {r.status === 'COMPLETED' && r.requestType === 'ACCOUNT_ANONYMIZE' && (
                            <span
                              data-testid={`admin-prv-preserved-${r.id}`}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                            >
                              Bảo toàn {r.accountingVouchersPreserved || 0} chứng từ kế toán
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Chủ thể: {r.userName} ({r.userEmail}) · Gửi lúc {r.createdAt}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Lý do khách gửi: {r.reason}
                        </p>
                        {r.adminNote && (
                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Kết quả xử lý ({r.resolvedBy} · {r.resolvedAt}): {r.adminNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {r.status === 'COMPLETED' && r.exportPayload && (
                          <button
                            type="button"
                            data-testid={`admin-prv-download-${r.id}`}
                            onClick={() =>
                              downloadJsonFile(`${r.requestCode}-personal-data.json`, r.exportPayload)
                            }
                            className="px-3 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Tải JSON dữ liệu</span>
                          </button>
                        )}

                        {r.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              data-testid={`admin-prv-approve-${r.id}`}
                              disabled={busyId === r.id}
                              onClick={() => handleProcessPrivacy(r, 'APPROVE_EXECUTE')}
                              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Thực thi yêu cầu</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`admin-prv-reject-${r.id}`}
                              disabled={busyId === r.id}
                              onClick={() => handleProcessPrivacy(r, 'REJECT')}
                              className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Từ chối</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Admin User Governance Audit Logs */}
          <div
            data-testid="admin-user-audit-logs"
            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-sky-500" />
                Nhật ký thao tác Quản trị Tài khoản & Quyền riêng tư ({auditLogs.length})
              </h3>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Chưa có nhật ký thao tác nào trong phiên hiện tại.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700 max-h-80 overflow-y-auto">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300">
                          {log.action}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {log.targetEmail}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400">{log.details}</p>
                    </div>
                    <div className="text-[11px] text-slate-400 shrink-0 sm:text-right">
                      <p className="font-semibold text-slate-600 dark:text-slate-300">
                        {log.performedBy}
                      </p>
                      <p>{log.createdAt}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 3: MASTER PET TAXONOMY ===================== */}
      {subTab === 'taxonomy' && (
        <AdminPetTaxonomyPanel
          petTaxonomy={petTaxonomy}
          onRefresh={loadOverview}
          onNotify={onNotify}
        />
      )}

      {/* ===================== SUB-TAB 4: COMMUNITY UGC MODERATION ===================== */}
      {subTab === 'community' && (
        <AdminCommunityModerationPanel
          posts={communityState.posts}
          reports={communityState.reports}
          onRefresh={loadOverview}
          onNotify={onNotify}
        />
      )}

      {/* ===================== MODAL 1: RECOVERY CONTACT EDIT ===================== */}
      <Modal
        isOpen={Boolean(contactTarget)}
        onClose={() => setContactTarget(null)}
        title={`Hỗ trợ khôi phục Email / SĐT — ${contactTarget?.fullName || ''}`}
      >
        <form onSubmit={handleSaveContact} className="space-y-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sử dụng sau khi đã xác minh danh tính khách hàng bị mất quyền truy cập email hoặc số điện thoại cũ. Mọi thay đổi được ghi vào Audit Log.
          </p>

          <div>
            <label className="block text-xs font-bold mb-1">Email mới</label>
            <input
              type="email"
              required
              data-testid="admin-contact-email"
              value={contactForm.email}
              onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Số điện thoại mới (Việt Nam)</label>
            <input
              type="text"
              required
              data-testid="admin-contact-phone"
              value={contactForm.phone}
              onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Khu vực (Hà Nội)</label>
            <select
              data-testid="admin-contact-district"
              value={contactForm.district}
              onChange={(e) => setContactForm({ ...contactForm, district: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            >
              {HANOI_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Lý do hỗ trợ (Audit Log)</label>
            <input
              type="text"
              data-testid="admin-contact-reason"
              value={contactForm.reason}
              onChange={(e) => setContactForm({ ...contactForm, reason: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setContactTarget(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="admin-contact-save-btn"
              disabled={busyId === contactTarget?.id}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer disabled:opacity-50"
            >
              Lưu thông tin khôi phục
            </button>
          </div>
        </form>
      </Modal>

      {/* ===================== MODAL 2: MODERATION (SUSPEND / BAN / RESTORE) ===================== */}
      <Modal
        isOpen={Boolean(modTarget)}
        onClose={() => setModTarget(null)}
        title={`Kiểm duyệt & Xử lý lạm dụng — ${modTarget?.fullName || ''}`}
      >
        <form onSubmit={handleSubmitModeration} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'SUSPEND', label: 'Tạm khóa', activeCls: 'bg-amber-500 text-white border-amber-600' },
              { id: 'BAN', label: 'Khóa vĩnh viễn', activeCls: 'bg-rose-600 text-white border-rose-700' },
              { id: 'RESTORE', label: 'Mở lại tài khoản', activeCls: 'bg-emerald-600 text-white border-emerald-700' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`admin-mod-action-${opt.id}`}
                onClick={() => setModAction(opt.id)}
                className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                  modAction === opt.id
                    ? opt.activeCls
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {modAction === 'SUSPEND' && (
            <div>
              <label className="block text-xs font-bold mb-1">Số ngày tạm khóa (1 – 365 ngày)</label>
              <input
                type="number"
                min={1}
                max={365}
                data-testid="admin-mod-days"
                value={modDays}
                onChange={(e) => setModDays(Number(e.target.value) || 7)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
          )}

          {modAction !== 'RESTORE' && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Gắn nhãn hành vi lạm dụng phát hiện:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ABUSE_REASON_PRESETS.map((flag) => {
                  const checked = modFlags.includes(flag.id);
                  return (
                    <label
                      key={flag.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                        checked
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 text-rose-800 dark:text-rose-200 font-bold'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        data-testid={`admin-abuse-flag-${flag.id}`}
                        checked={checked}
                        onChange={() => toggleAbuseFlag(flag.id)}
                      />
                      <span>{flag.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold mb-1">Ghi chú & lý do xử lý</label>
            <textarea
              rows={2}
              data-testid="admin-mod-reason"
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
              placeholder="Mô tả chi tiết bằng chứng vi phạm hoặc lý do khôi phục..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModTarget(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="admin-mod-submit-btn"
              disabled={busyId === modTarget?.id}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-50"
            >
              Xác nhận thực thi
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminUserManagement;
