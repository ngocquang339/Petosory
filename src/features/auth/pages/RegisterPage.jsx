import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
  ShoppingBag,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';
import { authService } from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import Button from '@/shared/components/common/Button';
import Input from '@/shared/components/common/Input';
import {
  validateEmail,
  validatePhone,
  validateHumanName,
  validatePasswordStrength,
} from '@/shared/utils/validators';

const getSafeRedirect = (raw) =>
  typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuthenticatedUser } = useAuth();

  const redirectTo = getSafeRedirect(location.state?.from);
  const fromCheckout = location.state?.reason === 'checkout' || redirectTo === '/checkout';

  // Refs for focusing the first invalid field (RG01)
  const fullNameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const termsRef = useRef(null);

  // Step 1: Register form, Step 2: Real Gmail 6-digit OTP verification
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [otpCode, setOtpCode] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordCheck = validatePasswordStrength(formData.password);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (error) setError('');
  };

  const focusFirstError = (errs) => {
    const order = [
      ['fullName', fullNameRef],
      ['email', emailRef],
      ['phone', phoneRef],
      ['password', passwordRef],
      ['confirmPassword', confirmPasswordRef],
      ['terms', termsRef],
    ];
    for (const [key, ref] of order) {
      if (errs[key] && ref.current) {
        ref.current.focus();
        break;
      }
    }
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      if (redirectTo !== '/') {
        sessionStorage.setItem('petosory_post_auth_redirect', redirectTo);
      }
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

    const trimmedName = formData.fullName.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPhone = formData.phone.trim();

    const errs = {};

    // RG01 & RG07: Full name required + sanitize/no XSS/special chars/emoji
    const nameResult = validateHumanName(formData.fullName);
    if (!nameResult.isValid) {
      errs.fullName = nameResult.error;
    }

    // RG01, RG02 & RG09: Email required + valid format (trims outer whitespace, rejects inner spaces)
    if (!trimmedEmail) {
      errs.email = 'Vui lòng nhập địa chỉ email.';
    } else if (!validateEmail(trimmedEmail)) {
      errs.email = 'Địa chỉ email không hợp lệ.';
    }

    // RG01 & RG02: Phone required + valid VN format
    if (!trimmedPhone) {
      errs.phone = 'Vui lòng nhập số điện thoại.';
    } else if (!validatePhone(trimmedPhone)) {
      errs.phone = 'Số điện thoại không hợp lệ (gồm 10 chữ số đầu 03/05/07/08/09).';
    }

    // RG01, RG04 & RG05: Password strength + 8-128 char cap + no whitespace-only
    const pwResult = validatePasswordStrength(formData.password);
    if (!pwResult.isValid) {
      errs.password = pwResult.error;
    }

    // RG01 & RG06: Confirm password strict match
    if (!formData.confirmPassword) {
      errs.confirmPassword = 'Vui lòng xác nhận lại mật khẩu.';
    } else if (formData.password !== formData.confirmPassword) {
      errs.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    }

    // RG08: Must accept Terms of Service & Privacy Policy
    if (!acceptedTerms) {
      errs.terms =
        'Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật trước khi tiếp tục.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      focusFirstError(errs);
      return;
    }

    // RG09: Normalize trimmed values before submitting
    const normalizedEmail = trimmedEmail.toLowerCase();
    const normalizedForm = {
      ...formData,
      fullName: trimmedName,
      email: normalizedEmail,
      phone: trimmedPhone,
    };
    setFormData(normalizedForm);
    setFieldErrors({});

    setLoading(true);
    try {
      const res = await authService.register({
        ...normalizedForm,
        acceptedTerms,
      });
      if (res.autoConfirmed && res.user) {
        setAuthenticatedUser(res.user);
        navigate(redirectTo, { replace: true });
        return;
      }
      setStatusMessage(res.message);
      setResendCooldown(60);
      setStep(2);
    } catch (err) {
      const nextFieldErrors = {};
      if (err.errors && typeof err.errors === 'object') {
        Object.assign(nextFieldErrors, err.errors);
      }
      if (err.field && !nextFieldErrors[err.field]) {
        nextFieldErrors[err.field] = err.message;
      }
      if (Object.keys(nextFieldErrors).length > 0) {
        setFieldErrors(nextFieldErrors);
        focusFirstError(nextFieldErrors);
      }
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
      navigate(redirectTo, { replace: true });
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
        {fromCheckout && (
          <div className="p-3.5 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-500/40 text-xs text-orange-800 dark:text-orange-200 flex items-start gap-2.5">
            <ShoppingBag className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Tạo tài khoản xong hệ thống sẽ tự đưa bạn quay lại <strong>Trang Thanh toán</strong> (giỏ hàng vẫn được giữ nguyên).
            </span>
          </div>
        )}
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

            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
              <Input
                ref={fullNameRef}
                id="register-fullname"
                data-testid="register-fullname"
                label="Họ và tên"
                required
                autoComplete="name"
                value={formData.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                error={fieldErrors.fullName}
                errorTestId="error-register-fullName"
                icon={User}
                placeholder="Nguyễn Văn A"
              />

              <Input
                ref={emailRef}
                id="register-email"
                data-testid="register-email"
                label="Địa chỉ Gmail nhận OTP"
                type="text"
                inputMode="email"
                autoComplete="email"
                required
                value={formData.email}
                onChange={(e) => updateField('email', e.target.value)}
                error={fieldErrors.email}
                errorTestId="error-register-email"
                icon={Mail}
                placeholder="nguyenvana@gmail.com"
              />

              <Input
                ref={phoneRef}
                id="register-phone"
                data-testid="register-phone"
                label="Số điện thoại"
                type="tel"
                autoComplete="tel"
                required
                value={formData.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                error={fieldErrors.phone}
                errorTestId="error-register-phone"
                icon={Phone}
                placeholder="0912 345 678"
              />

              <div className="space-y-2">
                <Input
                  ref={passwordRef}
                  id="register-password"
                  data-testid="register-password"
                  label="Mật khẩu"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={formData.password}
                  onChange={(e) => updateField('password', e.target.value)}
                  error={fieldErrors.password}
                  errorTestId="error-register-password"
                  icon={Lock}
                  placeholder="Tối thiểu 8 ký tự (Aa1@)"
                  rightSlot={
                    <button
                      type="button"
                      data-testid="toggle-register-password"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />
                {/* Compact password policy indicators (RG04 / RG05) */}
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    {
                      ok: passwordCheck.rules.minLength && passwordCheck.rules.maxLength,
                      label: '8–128 ký tự',
                    },
                    { ok: passwordCheck.rules.hasUpper, label: 'Chữ hoa' },
                    { ok: passwordCheck.rules.hasLower, label: 'Chữ thường' },
                    {
                      ok: passwordCheck.rules.hasDigit && passwordCheck.rules.hasSpecial,
                      label: 'Số & Ký tự đặc biệt',
                    },
                  ].map((item) => (
                    <span
                      key={item.label}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition-colors ${
                        item.ok
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'bg-slate-50 dark:bg-slate-700/40 border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Check className="w-3 h-3" aria-hidden="true" />
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>

              <Input
                ref={confirmPasswordRef}
                id="register-confirm-password"
                data-testid="register-confirm-password"
                label="Xác nhận mật khẩu"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={formData.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                error={fieldErrors.confirmPassword}
                errorTestId="error-register-confirmPassword"
                icon={Lock}
                placeholder="Nhập lại mật khẩu"
                rightSlot={
                  <button
                    type="button"
                    data-testid="toggle-register-confirm-password"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              {/* RG08: Terms of Service & Privacy Policy checkbox */}
              <div className="space-y-1">
                <label
                  htmlFor="register-terms"
                  className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none"
                >
                  <input
                    ref={termsRef}
                    id="register-terms"
                    data-testid="register-terms-checkbox"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (fieldErrors.terms) {
                        setFieldErrors((prev) => ({ ...prev, terms: '' }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.terms)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-orange-500 cursor-pointer shrink-0"
                  />
                  <span className="leading-relaxed">
                    Tôi đồng ý với{' '}
                    <span className="font-bold text-orange-600 dark:text-orange-400">
                      Điều khoản dịch vụ
                    </span>{' '}
                    và{' '}
                    <span className="font-bold text-orange-600 dark:text-orange-400">
                      Chính sách bảo mật
                    </span>{' '}
                    của Petosory.
                  </span>
                </label>
                {fieldErrors.terms && (
                  <p
                    data-testid="error-register-terms"
                    role="alert"
                    className="text-xs text-rose-500 font-medium pl-6"
                  >
                    {fieldErrors.terms}
                  </p>
                )}
              </div>

              {error && (
                <div
                  data-testid="register-error-banner"
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300 font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                data-testid="register-submit-btn"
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
          <form onSubmit={handleVerifyOtp} noValidate className="space-y-5" data-testid="register-otp-step">
            <div className="bg-emerald-50 dark:bg-emerald-950/35 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 text-center space-y-1.5">
              <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Mail className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                Kiểm tra hộp thư Gmail của bạn
              </p>
              <p
                data-testid="register-otp-email-notice"
                className="text-[11px] text-emerald-700/90 dark:text-emerald-300/80 leading-relaxed"
              >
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
          <Link
            to="/login"
            state={location.state}
            className="text-orange-600 font-bold hover:underline"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    </div>
  );
};
export default RegisterPage;
