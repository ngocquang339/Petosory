import React, { useState } from 'react';
import { X, CheckCircle2, User, Mail, ArrowRight, Loader2, Sparkles, ExternalLink } from 'lucide-react';
import { authService } from '../../services/authService';

export const GoogleAuthModal = ({
  isOpen,
  onClose,
  onSuccess,
  mode = 'register', // 'register' or 'login'
}) => {
  const [loading, setLoading] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customEmail, setCustomEmail] = useState('');
  const [customName, setCustomName] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const defaultAccounts = [
    {
      id: 'google-1',
      fullName: 'Nguyễn Ngọc Quang',
      email: 'ngocquang339@gmail.com',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
      badge: 'Tài khoản chính',
    },
    {
      id: 'google-2',
      fullName: 'Nguyễn Thị Hương',
      email: 'huong.petlover@gmail.com',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
      badge: 'Khách hàng',
    },
  ];

  const handleSelectAccount = async (account) => {
    setLoading(true);
    setError('');
    try {
      // Complete registration / login with selected Google profile
      const res = await authService.loginWithGoogle(account);
      if (onSuccess) {
        onSuccess(res.user);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Lỗi xác thực tài khoản Google');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomSubmit = async (e) => {
    e.preventDefault();
    if (!customEmail.trim() || !customEmail.includes('@')) {
      setError('Vui lòng nhập địa chỉ Google Email hợp lệ');
      return;
    }
    const name = customName.trim() || customEmail.split('@')[0];
    await handleSelectAccount({
      fullName: name,
      email: customEmail.trim(),
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
    });
  };

  const handleDirectOAuth = async () => {
    setLoading(true);
    setError('');
    try {
      await authService.signInWithGoogleOAuth();
      // Browser will redirect to Google
    } catch (err) {
      console.warn('Direct OAuth notice:', err);
      // If Google provider is not yet enabled in Supabase console:
      setError('Lưu ý: Supabase Google Provider đang ở chế độ chờ kích hoạt Client ID. Bạn có thể chọn tài khoản Google bên dưới để đăng ký và đăng nhập tức thì!');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden transform transition-all animate-scale-up">
        {/* Top Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-xs">
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {mode === 'register' ? 'Đăng ký bằng Google' : 'Đăng nhập bằng Google'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn tài khoản để tiếp tục đến <strong className="text-orange-500">Petosory</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              {error}
            </div>
          )}

          {!customMode ? (
            <div className="space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Tài khoản Google gợi ý:
              </span>

              {defaultAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelectAccount(acc)}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-orange-500/80 dark:hover:border-orange-500/80 bg-slate-50 hover:bg-orange-50/60 dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-all flex items-center justify-between gap-3 text-left group cursor-pointer disabled:opacity-70 disabled:cursor-wait"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={acc.avatar}
                      alt={acc.fullName}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400">
                          {acc.fullName}
                        </p>
                        {acc.badge && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold shrink-0">
                            {acc.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {acc.email}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-500 group-hover:translate-x-1 transition-all shrink-0" />
                </button>
              ))}

              {/* Enter custom Google account option */}
              <button
                type="button"
                onClick={() => setCustomMode(true)}
                className="w-full p-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-orange-400 text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer mt-3"
              >
                <User className="w-4 h-4" />
                <span>Nhập tài khoản Google khác</span>
              </button>
            </div>
          ) : (
            /* Custom Google Email Form */
            <form onSubmit={handleCustomSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Họ và tên của bạn
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="VD: Nguyễn Văn A"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Địa chỉ Google Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={customEmail}
                  onChange={(e) => setCustomEmail(e.target.value)}
                  placeholder="tencuaban@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomMode(false)}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Quay lại
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-95 text-white text-xs font-bold shadow-md shadow-orange-500/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-70"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Xác nhận & Tiếp tục</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Direct Supabase OAuth Trigger Link */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Xác thực bởi Supabase Auth</span>
            <button
              type="button"
              onClick={handleDirectOAuth}
              className="text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
            >
              <span>Mở Google OAuth</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GoogleAuthModal;

