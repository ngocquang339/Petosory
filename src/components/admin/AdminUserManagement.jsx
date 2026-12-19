import React, { useMemo, useState } from 'react';
import {
  Users,
  ShieldCheck,
  Store,
  Building2,
  User,
  Search,
  Mail,
  Phone,
  Calendar,
  Cloud,
} from 'lucide-react';
import { ROLES } from '@/shared/utils/constants';
import { authService } from '../../services/authService';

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

export const AdminUserManagement = ({
  users = [],
  currentUserEmail = '',
  onUsersChanged,
  onNotify,
}) => {
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyEmail, setBusyEmail] = useState(null);

  const counts = useMemo(() => {
    const c = {
      ALL: users.length,
      [ROLES.CUSTOMER]: 0,
      [ROLES.SPA_OWNER]: 0,
      [ROLES.SHOP_OWNER]: 0,
      [ROLES.ADMIN]: 0,
    };
    users.forEach((u) => {
      if (c[u.role] !== undefined) c[u.role] += 1;
    });
    return c;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      const hay = [u.fullName, u.email, u.phone, u.role].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [users, roleFilter, searchQuery]);

  const handleRoleChange = async (user, nextRole) => {
    if (user.role === nextRole) return;
    setBusyEmail(user.email);
    try {
      await authService.updateUserRole(user.email, nextRole);
      if (onUsersChanged) await onUsersChanged();
      if (onNotify) {
        onNotify(
          'success',
          `Đã cấp quyền "${ROLE_META[nextRole]?.label || nextRole}" cho tài khoản ${user.email}.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể cập nhật quyền người dùng');
    } finally {
      setBusyEmail(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 5 Role Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Tổng tài khoản</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {counts.ALL}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400">Khách hàng</span>
            <User className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {counts[ROLES.CUSTOMER]}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-600 dark:text-purple-400">Chủ Spa</span>
            <Building2 className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1 tabular-nums">
            {counts[ROLES.SPA_OWNER]}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Chủ Shop</span>
            <Store className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {counts[ROLES.SHOP_OWNER]}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">Quản trị viên</span>
            <ShieldCheck className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {counts[ROLES.ADMIN]}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                roleFilter === tab.id
                  ? 'bg-slate-900 dark:bg-orange-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10 dark:bg-white/10 tabular-nums">
                {counts[tab.id] || 0}
              </span>
            </button>
          ))}
        </div>

        <div className="relative md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm họ tên, email, số điện thoại..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/40"
          />
        </div>
      </div>

      {/* Users List */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {filteredUsers.map((u) => {
            const meta = ROLE_META[u.role] || ROLE_META[ROLES.CUSTOMER];
            const isSelf =
              currentUserEmail && u.email.toLowerCase() === currentUserEmail.toLowerCase();

            return (
              <div
                key={u.email}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={
                      u.avatar ||
                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120'
                    }
                    alt={u.fullName}
                    className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {u.fullName}
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badge}`}
                      >
                        {meta.short}
                      </span>
                      {isSelf && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                          Bạn
                        </span>
                      )}
                      {u.fromCloud && (
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold"
                          title="Đồng bộ từ Supabase public.users"
                        >
                          <Cloud className="w-3 h-3" /> Cloud
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {u.email}
                      </span>
                      {u.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {u.phone}
                        </span>
                      )}
                      {u.joinedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {u.joinedAt}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Role Assignment Selector */}
                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor={`role-${u.email}`}
                    className="text-[11px] font-bold text-slate-400"
                  >
                    Phân quyền:
                  </label>
                  <select
                    id={`role-${u.email}`}
                    disabled={busyEmail === u.email}
                    value={u.role}
                    onChange={(e) => handleRoleChange(u, e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500/40 disabled:opacity-50"
                  >
                    <option value={ROLES.CUSTOMER}>Khách hàng (customer)</option>
                    <option value={ROLES.SPA_OWNER}>Chủ Spa chăm sóc (spa_owner)</option>
                    <option value={ROLES.SHOP_OWNER}>Chủ Shop bán đồ (shop_owner)</option>
                    <option value={ROLES.ADMIN}>Quản trị viên (admin)</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default AdminUserManagement;
