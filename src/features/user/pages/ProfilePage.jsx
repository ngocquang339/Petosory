import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  PawPrint,
  KeyRound,
  Plus,
  Trash2,
  Check,
  ShieldCheck,
  Camera,
  Image as ImageIcon,
  Calendar,
  ChevronRight,
  AlertCircle,
  LayoutDashboard,
  MapPin,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { authService } from '@/features/auth/services/authService';
import { ROLES, isManagementRole, getRoleHomePath } from '@/shared/utils/constants';
import Button from '@/shared/components/common/Button';
import Input from '@/shared/components/common/Input';
import Modal from '@/shared/components/common/Modal';
import UserAvatar from '@/shared/components/common/UserAvatar';
import AddressBookSection from '@/features/user/components/AddressBookSection';

const ALLOWED_AVATAR_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const ALLOWED_AVATAR_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB

const isMobileDevice = () => {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );
};

const compressAvatarImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return reject(new Error('Tệp ảnh không hợp lệ.'));
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 400;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || maxDim) * scale));
          const h = Math.max(1, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Tệp chọn không phải là ảnh hợp lệ hoặc đã bị hỏng.'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });

export const ProfilePage = () => {
  const { user, updateUserProfile, addPet, deletePet } = useAuth();

  const [activeTab, setActiveTab] = useState('profile');

  // Profile edit state
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);

  // Avatar upload (Mobile: Camera / Gallery chooser; Desktop: File Explorer image-only)
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [avatarNotice, setAvatarNotice] = useState('');

  const handleAvatarButtonClick = () => {
    setAvatarError('');
    if (isMobileDevice()) {
      setAvatarMenuOpen((prev) => !prev);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleAvatarFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAvatarMenuOpen(false);
    if (!file) return;

    setAvatarError('');
    setAvatarNotice('');

    // Reject folders (empty type & size 0) and any non-image file format
    const name = String(file.name || '');
    const extMatch = name.toLowerCase().match(/(\.[a-z0-9]+)$/);
    const ext = extMatch ? extMatch[1] : '';
    const mime = String(file.type || '').toLowerCase();

    if (!ext || !ALLOWED_AVATAR_EXTS.has(ext) || !mime || !ALLOWED_AVATAR_MIMES.has(mime)) {
      setAvatarError(
        'Chỉ chấp nhận tệp ảnh (JPG, PNG, WEBP, GIF, AVIF). Không hỗ trợ thư mục hoặc định dạng khác.'
      );
      return;
    }
    if (file.size <= 0) {
      setAvatarError('Tệp ảnh rỗng hoặc không hợp lệ.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const optimizedDataUrl = await compressAvatarImage(file);
      await updateUserProfile({ avatar: optimizedDataUrl });
      setAvatarNotice('Đã cập nhật ảnh đại diện thành công!');
      setTimeout(() => setAvatarNotice(''), 3500);
    } catch (err) {
      setAvatarError(err?.message || 'Không thể tải ảnh đại diện lên lúc này.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Change password state (Account Feature: Change Password)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Add pet modal
  const [addPetOpen, setAddPetOpen] = useState(false);
  const [petForm, setPetForm] = useState({
    name: '',
    type: 'cat',
    breed: '',
    age: '',
    weight: '',
    gender: 'Đực',
  });
  const [addingPet, setAddingPet] = useState(false);

  // Save profile
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile(profileForm);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 2500);
    } catch (err) {
      alert(err.message || 'Lỗi lưu thông tin');
    } finally {
      setSavingProfile(false);
    }
  };

  // Change Password
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (passwordForm.newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không trùng khớp');
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword(
        passwordForm.currentPassword,
        passwordForm.newPassword
      );
      setPasswordSuccess('Đổi mật khẩu thành công!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPasswordError(err.message || 'Lỗi đổi mật khẩu');
    } finally {
      setSavingPassword(false);
    }
  };

  // Add pet
  const handleAddPet = async (e) => {
    e.preventDefault();
    if (!petForm.name) return;
    setAddingPet(true);
    try {
      await addPet(petForm);
      setAddPetOpen(false);
      setPetForm({ name: '', type: 'cat', breed: '', age: '', weight: '', gender: 'Đực' });
    } catch (err) {
      alert(err.message || 'Lỗi thêm thú cưng');
    } finally {
      setAddingPet(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Title */}
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
          Quản lý Tài khoản (Account Features)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Cập nhật thông tin cá nhân, hồ sơ thú cưng và bảo mật mật khẩu.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Navigation */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs text-center space-y-3">
            <div className="relative w-24 h-24 mx-auto">
              <UserAvatar
                data-testid="profile-avatar-img"
                src={user?.avatar}
                alt={user?.fullName || 'Ảnh đại diện'}
                className="w-full h-full rounded-full border-4 border-orange-100 dark:border-slate-700 shadow-md"
              />
              {/* Hidden image-only file picker (PC File Explorer & Mobile Gallery) */}
              <input
                ref={fileInputRef}
                type="file"
                data-testid="avatar-file-input"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={handleAvatarFileSelected}
                className="hidden"
              />
              {/* Hidden mobile camera capture input */}
              <input
                ref={cameraInputRef}
                type="file"
                data-testid="avatar-camera-input"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                capture="user"
                onChange={handleAvatarFileSelected}
                className="hidden"
              />
              <button
                type="button"
                data-testid="change-avatar-btn"
                disabled={uploadingAvatar}
                onClick={handleAvatarButtonClick}
                aria-label="Thay đổi ảnh đại diện"
                title="Thay đổi ảnh đại diện"
                className="absolute bottom-0 right-0 p-2 rounded-full bg-orange-500 text-white shadow-md hover:bg-orange-600 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>

              {/* Mobile Camera vs Gallery action menu */}
              {avatarMenuOpen && (
                <div
                  data-testid="mobile-avatar-menu"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-52 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 z-30 text-left space-y-1 animate-scale-up"
                >
                  <button
                    type="button"
                    data-testid="mobile-avatar-camera-opt"
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-orange-500 shrink-0" />
                    <span>Chụp ảnh bằng Camera</span>
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-avatar-gallery-opt"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-sky-500 shrink-0" />
                    <span>Chọn ảnh từ Thư viện</span>
                  </button>
                </div>
              )}
            </div>
            {avatarError && (
              <p
                data-testid="avatar-upload-error"
                role="alert"
                className="text-[11px] font-semibold text-rose-500 flex items-center justify-center gap-1"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{avatarError}</span>
              </p>
            )}
            {avatarNotice && (
              <p
                data-testid="avatar-upload-success"
                role="status"
                className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
              >
                {avatarNotice}
              </p>
            )}
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {user?.fullName}
              </h3>
              <p className="text-xs text-slate-400">{user?.email}</p>
              <span className="inline-block mt-2 px-3 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-600 text-xs font-semibold uppercase">
                {user?.role}
              </span>
            </div>
          </div>

          {/* Navigation Pills */}
          <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1">
            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-orange-500 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Thông tin cá nhân (Manage Profile)</span>
            </button>

            {!isManagementRole(user?.role) && (
              <button
                onClick={() => setActiveTab('pets')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'pets'
                    ? 'bg-orange-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <PawPrint className="w-4 h-4" />
                <span>Hồ sơ thú cưng ({user?.pets?.length || 0})</span>
              </button>
            )}

            {!isManagementRole(user?.role) && (
              <button
                onClick={() => setActiveTab('addresses')}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'addresses'
                    ? 'bg-orange-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>Sổ địa chỉ nhận hàng</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('security')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'security'
                  ? 'bg-orange-500 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>Đổi mật khẩu (Change Password)</span>
            </button>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-700/80 space-y-1">
              {isManagementRole(user?.role) ? (
                <Link
                  to={getRoleHomePath(user?.role)}
                  className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700/60 hover:text-orange-600 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <LayoutDashboard className="w-4 h-4 text-purple-500" />
                    <span>
                      {user?.role === ROLES.SPA_OWNER
                        ? 'Quay lại Bảng quản lý Spa'
                        : user?.role === ROLES.SHOP_OWNER
                        ? 'Quay lại Bảng quản lý Shop'
                        : 'Quay lại Bảng Quản trị sàn'}
                    </span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/pet-status"
                    className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700/60 hover:text-orange-600 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <PawPrint className="w-4 h-4 text-rose-500" />
                      <span>Cập nhật tình trạng Pet (2D)</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                  <Link
                    to="/bookings"
                    className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700/60 hover:text-orange-600 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Calendar className="w-4 h-4 text-emerald-500" />
                      <span>Quản lý Lịch hẹn của tôi</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Content */}
        <div className="lg:col-span-8">
          {/* Tab 1: Manage Profile */}
          {activeTab === 'profile' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
              <div className="border-b border-slate-100 dark:border-slate-700 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Thông tin cá nhân
                </h3>
                <p className="text-xs text-slate-400">
                  Cập nhật họ tên và địa chỉ mặc định để thanh toán nhanh hơn
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <Input
                  label="Email tài khoản"
                  value={user?.email || ''}
                  disabled={true}
                  helperText="Email không thể thay đổi sau khi xác thực"
                />

                <Input
                  label="Họ và tên"
                  required
                  value={profileForm.fullName}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, fullName: e.target.value })
                  }
                />

                <Input
                  label="Số điện thoại"
                  required
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                />

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Địa chỉ nhận hàng mặc định:
                  </label>
                  <textarea
                    rows={2}
                    value={profileForm.address}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, address: e.target.value })
                    }
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  {profileSuccess && (
                    <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                      <Check className="w-4 h-4" /> Cập nhật hồ sơ thành công!
                    </span>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={savingProfile}
                    className="ml-auto"
                  >
                    Lưu thông tin
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Tab 2: Pets */}
          {activeTab === 'pets' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Danh sách thú cưng của bạn
                  </h3>
                  <p className="text-xs text-slate-400">
                    Lưu hồ sơ sức khỏe và dễ dàng đặt lịch spa chỉ với 1 chạm
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={() => setAddPetOpen(true)}
                >
                  Thêm thú cưng
                </Button>
              </div>

              {(!user?.pets || user.pets.length === 0) ? (
                <div className="text-center py-12 text-slate-400 space-y-2">
                  <span className="text-4xl">🐾</span>
                  <p className="text-xs">Chưa có thú cưng nào được thêm vào danh sách.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {user.pets.map((pet) => (
                    <div
                      key={pet.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center gap-4 relative group"
                    >
                      <img
                        src={pet.avatar}
                        alt={pet.name}
                        className="w-16 h-16 rounded-xl object-cover bg-white border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-slate-800 dark:text-white truncate">
                            {pet.name}
                          </h4>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-700">
                            {pet.type === 'cat' ? 'Mèo' : 'Chó'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">{pet.breed}</p>
                        <p className="text-[11px] text-slate-400">
                          {pet.age} • {pet.weight} • Giới tính: {pet.gender}
                        </p>
                      </div>

                      <button
                        onClick={() => deletePet(pet.id)}
                        className="opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-700 p-1.5 transition-opacity"
                        title="Xóa hồ sơ thú cưng này"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'addresses' && <AddressBookSection />}

          {/* Tab 3: Security & Change Password (Account Feature: Change Password) */}
          {activeTab === 'security' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
              <div className="border-b border-slate-100 dark:border-slate-700 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-orange-500" /> Đổi mật khẩu tài khoản
                </h3>
                <p className="text-xs text-slate-400">
                  Bảo vệ tài khoản bằng mật khẩu có độ dài tối thiểu 6 ký tự
                </p>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                <Input
                  label="Mật khẩu hiện tại"
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                  }
                  placeholder="••••••••"
                />

                <Input
                  label="Mật khẩu mới"
                  type="password"
                  required
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                  }
                  placeholder="Ít nhất 6 ký tự"
                />

                <Input
                  label="Xác nhận mật khẩu mới"
                  type="password"
                  required
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                  placeholder="Nhập lại mật khẩu mới"
                />

                {passwordError && (
                  <p className="text-xs text-rose-500 font-medium">{passwordError}</p>
                )}
                {passwordSuccess && (
                  <p className="text-xs text-emerald-600 font-bold">{passwordSuccess}</p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={savingPassword}
                >
                  Cập nhật mật khẩu mới
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Add Pet Modal */}
      <Modal
        isOpen={addPetOpen}
        onClose={() => setAddPetOpen(false)}
        title="Thêm hồ sơ thú cưng mới"
      >
        <form onSubmit={handleAddPet} className="space-y-4">
          <Input
            label="Tên bé cưng"
            required
            value={petForm.name}
            onChange={(e) => setPetForm({ ...petForm, name: e.target.value })}
            placeholder="VD: Kem, Bông, Bắp..."
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1.5">Loài:</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPetForm({ ...petForm, type: 'cat' })}
                  className={`py-2 text-xs font-bold rounded-xl border ${
                    petForm.type === 'cat'
                      ? 'border-orange-500 bg-orange-50 text-orange-600'
                      : 'border-slate-200'
                  }`}
                >
                  🐱 Mèo
                </button>
                <button
                  type="button"
                  onClick={() => setPetForm({ ...petForm, type: 'dog' })}
                  className={`py-2 text-xs font-bold rounded-xl border ${
                    petForm.type === 'dog'
                      ? 'border-orange-500 bg-orange-50 text-orange-600'
                      : 'border-slate-200'
                  }`}
                >
                  🐶 Chó
                </button>
              </div>
            </div>

            <Input
              label="Giống loài"
              value={petForm.breed}
              onChange={(e) => setPetForm({ ...petForm, breed: e.target.value })}
              placeholder="VD: Poodle, Golden, Mèo Ba Tư..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
            <Input
              id="profile-add-pet-age"
              label="Độ tuổi"
              value={petForm.age}
              onChange={(e) => setPetForm({ ...petForm, age: e.target.value })}
              placeholder="VD: 1 tuổi"
            />
            <Input
              id="profile-add-pet-weight"
              label="Cân nặng"
              value={petForm.weight}
              onChange={(e) => setPetForm({ ...petForm, weight: e.target.value })}
              placeholder="VD: 5 kg"
            />
            <div className="w-full">
              <label
                htmlFor="profile-add-pet-gender"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Giới tính
              </label>
              <select
                id="profile-add-pet-gender"
                value={petForm.gender}
                onChange={(e) => setPetForm({ ...petForm, gender: e.target.value })}
                className="w-full h-[42px] text-sm px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
              >
                <option value="Đực">Đực</option>
                <option value="Cái">Cái</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" size="md" onClick={() => setAddPetOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="md" loading={addingPet}>
              Thêm bé cưng
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
export default ProfilePage;

