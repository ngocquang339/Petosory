import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Wrench, Clock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { systemOpsService } from '../../services/systemOpsService';

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) return null;
  const endMs = Date.parse(targetIso);
  if (!Number.isFinite(endMs)) return null;
  const diffSec = Math.max(0, Math.floor((endMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Global Scheduled Maintenance Mode Overlay with Live Countdown.
 * Blocks non-admin traffic cleanly (except /login so Admin can always sign in!) while allowing Admin bypass.
 */
export const MaintenanceGateOverlay = () => {
  const { role } = useAuth();
  const { pathname } = useLocation();
  const [maint, setMaint] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const fetchCfg = () => {
      systemOpsService.getRuntimeConfig().then((cfg) => {
        if (!active || !cfg?.maintenanceMode) return;
        setMaint(cfg.maintenanceMode);
      });
    };
    fetchCfg();
    window.addEventListener('petosory:runtime-config-updated', fetchCfg);
    return () => {
      active = false;
      window.removeEventListener('petosory:runtime-config-updated', fetchCfg);
    };
  }, [pathname]);

  useEffect(() => {
    if (!maint?.enabled || !maint?.scheduledEndAt) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [maint?.enabled, maint?.scheduledEndAt]);

  if (!maint?.enabled) return null;
  if (pathname.startsWith('/login')) return null;
  if (role === 'admin' && maint.allowAdminBypass !== false) {
    return (
      <div
        data-testid="admin-maintenance-bypass-banner"
        className="bg-amber-500 text-slate-950 text-xs font-extrabold py-1.5 px-4 text-center flex items-center justify-center gap-2"
      >
        <Wrench className="w-3.5 h-3.5" />
        <span>CHẾ ĐỘ BẢO TRÌ ĐANG BẬT cho khách hàng — Bạn đang truy cập bằng quyền Bypass của Admin.</span>
      </div>
    );
  }

  const countdown = formatCountdown(maint.scheduledEndAt, nowMs);

  return (
    <div
      data-testid="maintenance-mode-screen"
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[9999] bg-slate-950 text-white flex items-center justify-center p-6"
    >
      <div className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-400 mx-auto flex items-center justify-center">
          <Wrench className="w-8 h-8" />
        </div>
        <span className="inline-block px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
          Bảo trì Hệ thống Định kỳ
        </span>
        <h1 className="text-2xl sm:text-3xl font-black leading-tight">{maint.title}</h1>
        <p className="text-sm text-slate-300 leading-relaxed">{maint.message}</p>

        {countdown && (
          <div
            data-testid="maintenance-countdown-timer"
            className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-slate-800 border border-slate-700 font-mono text-2xl font-black text-amber-400 tabular-nums"
          >
            <Clock className="w-5 h-5" />
            <span>{countdown}</span>
          </div>
        )}

        <div className="pt-2 text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Dữ liệu đơn hàng, lịch hẹn Spa và Pet Xu của bạn được bảo toàn an toàn 100%.</span>
        </div>

        <div className="pt-1">
          <Link
            to="/login"
            className="text-[11px] font-bold text-slate-500 hover:text-amber-400 underline underline-offset-4"
          >
            Cổng đăng nhập Quản trị viên (Admin Bypass) →
          </Link>
        </div>
      </div>
    </div>
  );
};

export default MaintenanceGateOverlay;
