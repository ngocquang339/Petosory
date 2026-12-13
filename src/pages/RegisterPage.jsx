import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  User,
  Phone,
  CheckCircle2,
  ArrowRight,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { authService } from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import { validateEmail, validatePhone } from '../utils/validators';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { setAuthenticatedUser } = useAuth();

  // Step 1: Register form, Step 2: Real Gmail 6-digit OTP verification
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [otpCode, setOtpCode] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleGoogleSignUp = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await authService.signInWithGoogleOAuth();
    } catch (err) {
      setError(err.message || 'Không thể kết nối Google lúc này.');
      setGoogleLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    if (formData.fullName.trim().length < 2) {
      setError('Vui lòng nhập họ và tên');
      return;
    }
    if (!validateEmail(formData.email)) {
      setError('Địa chỉ email không hợp lệ');
      return;
    }
    if (!validatePhone(formData.phone)) {
      setError('Số điện thoại không hợp lệ (10 chữ số)');
      return;
    }
    if (formData.password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Mật khẩu xác nhận không khớp');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.register(formData);
      if (res.autoConfirmed && res.user) {
        setAuthenticatedUser(res.user);
        navigate('/');
        return;
      }
      setStatusMessage(res.message);
      setResendCooldown(60);
      setStep(2);
    } catch (err) {
      setError(err.message || 'Lỗi đăng ký tài khoản');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setError('');
    setStatusMessage('');
    setLoading(true);
    try {
      const res = await authService.resendSignupOtp(formData.email);
      setStatusMessage(res.message);
      setResendCooldown(60);
    } catch (err) {
      setError(err.message || 'Không thể gửi lại mã OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Vui lòng nhập đúng mã OTP gồm 6 chữ số từ hộp thư Gmail của bạn');
      return;
    }

    setLoading(true);
    try {
      const { user } = await authService.verifyEmail(cleanOtp, formData.email);
      setAuthenticatedUser(user);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Mã xác thực không hợp lệ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 space-y-8">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 bg-gradient-to-tr from-orange-500 to-amber-400 rounded-2xl flex items-center justify-center text-white mx-auto shadow-md text-2xl">
          🐾
        </div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">
          {step === 1 ? 'Đăng ký Tài khoản Petosory' : 'Xác thực OTP qua Gmail'}
        </h1>
        <p className="text-xs text-slate-500">
          {step === 1
            ? 'Tham gia cộng đồng yêu thú cưng và nhận nhiều ưu đãi độc quyền'
            : `Nhập mã OTP 6 số đã được gửi thật tới ${formData.email}`}
        </p>
      </div>

      <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xl space-y-6">
        {step === 1 ? (
          <div className="space-y-4">
            {/* Real Google OAuth Fast Sign Up Button */}
            <button
              type="button"
              onClick={handleGoogleSignUp}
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
                  <span>Đăng ký nhanh bằng Google</span>
                </>
              )}
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-2">
              <div className="border-t border-slate-200 dark:border-slate-700 w-full" />
              <span className="bg-white dark:bg-slate-800 px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                Hoặc đăng ký nhận OTP qua Gmail
              </span>
              <div className="border-t border-slate-200 dark:border-slate-700 w-full" />
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <Input
                label="Họ và tên"
                required
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                icon={User}
                placeholder="Nguyễn Văn A"
              />

              <Input
                label="Địa chỉ Gmail nhận OTP"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                icon={Mail}
                placeholder="nguyenvana@gmail.com"
              />

              <Input
                label="Số điện thoại"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                icon={Phone}
                placeholder="0912 345 678"
              />

              <Input
                label="Mật khẩu"
                type="password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                icon={Lock}
                placeholder="Tối thiểu 6 ký tự"
              />

              <Input
                label="Xác nhận mật khẩu"
                type="password"
                required
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                icon={Lock}
                placeholder="Nhập lại mật khẩu"
              />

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
                icon={ArrowRight}
              >
                Tiếp tục (Gửi mã OTP tới Gmail)
              </Button>
            </form>
          </div>
        ) : (
          /* Step 2: Real Gmail OTP Verification */
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="bg-emerald-50 dark:bg-emerald-950/35 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 text-center space-y-1.5">
              <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                Kiểm tra hộp thư Gmail của bạn
              </p>
              <p className="text-[11px] text-emerald-700/90 dark:text-emerald-300/80 leading-relaxed">
                {statusMessage ||
                  `Mã xác thực gồm 6 chữ số đã được gửi tới ${formData.email}. Nếu chưa thấy sau 30 giây, hãy kiểm tra thêm mục Thư rác (Spam).`}
              </p>
            </div>

            <Input
              label="Nhập mã OTP 6 số từ Gmail"
              required
              inputMode="numeric"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              className="text-center font-mono text-lg tracking-[0.4em]"
            />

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
              icon={CheckCircle2}
            >
              Xác thực & Hoàn tất đăng ký
            </Button>

            <div className="flex items-center justify-between gap-2 text-xs pt-1">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0 || loading}
                className="inline-flex items-center gap-1.5 font-bold text-orange-600 dark:text-orange-400 hover:underline disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {resendCooldown > 0 ? `Gửi lại sau ${resendCooldown}s` : 'Gửi lại mã OTP'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError('');
                  setOtpCode('');
                }}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-white underline cursor-pointer"
              >
                Đổi email khác
              </button>
            </div>
          </form>
        )}

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-700">
          Đã có tài khoản?{' '}
          <Link to="/login" className="text-orange-600 font-bold hover:underline">
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    </div>
  );
};
export default RegisterPage;
