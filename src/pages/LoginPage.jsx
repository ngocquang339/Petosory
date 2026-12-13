import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, LogIn, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { ROLES } from '../utils/constants';
import Button from '../components/common/Button';
import Input from '../components/common/Input';

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login, loginAsDemo } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await authService.signInWithGoogleOAuth();
      // Browser redirects automatically to Google's Gmail account picker
    } catch (err) {
      setError(err.message || 'Không thể kết nối Google lúc này.');
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Email hoặc mật khẩu không chính xác');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role) => {
    setLoading(true);
    try {
      await loginAsDemo(role);
      navigate(role === ROLES.SPA_OWNER ? '/owner-dashboard' : '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-12 h-12 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center text-white mx-auto shadow-md text-2xl">
          🐾
        </div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">
          Đăng nhập vào Petosory
        </h1>
        <p className="text-xs text-slate-500">
          Chăm sóc thú cưng và trải nghiệm dịch vụ tiện ích
        </p>
      </div>

      {/* Main Login Card */}
      <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xl space-y-6">
        {/* Real Google OAuth Sign In Button (Redirects to Google Gmail Account Picker) */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading || loading}
          className="w-full min-h-[48px] py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-70 disabled:cursor-wait"
        >
          {googleLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-orange-500 shrink-0" />
              <span>Đang chuyển tới trang chọn tài khoản Google...</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Đăng nhập bằng Google</span>
            </>
          )}
        </button>

        {/* Divider */}
        <div className="relative flex items-center justify-center my-2">
          <div className="border-t border-slate-200 dark:border-slate-700 w-full" />
          <span className="bg-white dark:bg-slate-800 px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
            Hoặc đăng nhập với Email
          </span>
          <div className="border-t border-slate-200 dark:border-slate-700 w-full" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Địa chỉ Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            icon={Mail}
            placeholder="tenban@gmail.com"
          />

          <Input
            label="Mật khẩu"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={Lock}
            placeholder="••••••••"
          />

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-400">
              <input type="checkbox" defaultChecked className="rounded accent-orange-500" />
              <span>Ghi nhớ đăng nhập</span>
            </label>
            <Link
              to="/reset-password"
              className="text-orange-600 dark:text-orange-400 font-bold hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300 font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full font-bold"
            loading={loading}
            icon={LogIn}
          >
            Đăng nhập
          </Button>
        </form>

        {/* Demo Fast Logins Strip */}
        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-700">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block text-center">
            Hoặc đăng nhập nhanh chế độ Demo:
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleDemoLogin(ROLES.CUSTOMER)}
              className="p-2.5 rounded-xl border border-orange-200 dark:border-slate-700 bg-orange-50 dark:bg-slate-700/50 hover:bg-orange-100 text-xs font-bold text-orange-700 dark:text-orange-300 transition-colors cursor-pointer text-center"
            >
              Khách hàng (Demo)
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin(ROLES.SPA_OWNER)}
              className="p-2.5 rounded-xl border border-purple-200 dark:border-slate-700 bg-purple-50 dark:bg-slate-700/50 hover:bg-purple-100 text-xs font-bold text-purple-700 dark:text-purple-300 transition-colors cursor-pointer text-center"
            >
              Chủ Spa (Demo)
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-slate-500 pt-2">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="text-orange-600 font-bold hover:underline">
            Đăng ký ngay
          </Link>
        </div>
      </div>
    </div>
  );
};
export default LoginPage;
