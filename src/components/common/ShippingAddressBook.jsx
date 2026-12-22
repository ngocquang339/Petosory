import React, { useCallback, useEffect, useState } from 'react';
import {
  MapPin,
  Plus,
  Edit3,
  Trash2,
  Star,
  CheckCircle2,
  Home,
  Building2,
  X,
} from 'lucide-react';
import { shippingAddressService } from '../../services/shippingAddressService';
import { inferShippingRegionFromLocation } from '../../services/vietnamAddressService';
import VietnamAddressPicker from './VietnamAddressPicker';

const EMPTY_FORM = {
  id: null,
  label: 'Nhà riêng',
  recipientName: '',
  phone: '',
  provinceCode: null,
  provinceName: '',
  districtCode: null,
  districtName: '',
  wardCode: null,
  wardName: '',
  streetAddress: '',
  fullAddress: '',
  isDefault: false,
};

/**
 * Reusable Shopee-style Multi-Address Book synced 2-way across ProfilePage & CheckoutPage (backed by Supabase).
 * - mode="manage": full management card in ProfilePage
 * - mode="checkout": selectable address book in CheckoutPage (auto-fills receiver info & shipping fee region)
 */
export const ShippingAddressBook = ({
  mode = 'manage',
  defaultRecipientName = '',
  defaultPhone = '',
  selectedAddressId = null,
  onSelectAddress,
  onAddressesSynced,
  testIdPrefix = 'addr-book',
}) => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    try {
      const list = await shippingAddressService.listMyAddresses();
      setAddresses(list);
      onAddressesSynced?.(list);
      if (mode === 'checkout' && list.length > 0 && onSelectAddress) {
        const currentStillExists = selectedAddressId && list.find((a) => a.id === selectedAddressId);
        const chosen = currentStillExists || list.find((a) => a.isDefault) || list[0];
        if (chosen) {
          onSelectAddress(chosen, inferShippingRegionFromLocation(chosen.provinceName, chosen.districtName));
        }
      }
    } catch {
      // ignore if guest
    } finally {
      setLoading(false);
    }
  }, [mode, onAddressesSynced, onSelectAddress, selectedAddressId]);

  useEffect(() => {
    loadAddresses();
    const onUpdated = () => loadAddresses();
    window.addEventListener('petosory:addresses-updated', onUpdated);
    return () => window.removeEventListener('petosory:addresses-updated', onUpdated);
  }, [loadAddresses]);

  const openAddForm = () => {
    setError('');
    setNotice('');
    setForm({
      ...EMPTY_FORM,
      recipientName: defaultRecipientName || '',
      phone: defaultPhone || '',
      isDefault: addresses.length === 0,
    });
    setShowForm(true);
  };

  const openEditForm = (addr) => {
    setError('');
    setNotice('');
    setForm({
      id: addr.id,
      label: addr.label || 'Nhà riêng',
      recipientName: addr.recipientName || '',
      phone: addr.phone || '',
      provinceCode: addr.provinceCode || null,
      provinceName: addr.provinceName || '',
      districtCode: addr.districtCode || null,
      districtName: addr.districtName || '',
      wardCode: addr.wardCode || null,
      wardName: addr.wardName || '',
      streetAddress: addr.streetAddress || '',
      fullAddress: addr.fullAddress || '',
      isDefault: Boolean(addr.isDefault),
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    setError('');
    if (form.recipientName.trim().length < 2 || form.phone.trim().length < 8) {
      setError('Vui lòng nhập họ tên người nhận và số điện thoại hợp lệ.');
      return;
    }
    if ((form.fullAddress || form.streetAddress).trim().length < 5) {
      setError('Vui lòng chọn Tỉnh/Huyện/Xã và nhập số nhà, tên đường cụ thể.');
      return;
    }
    setSaving(true);
    try {
      let res;
      if (form.id) {
        res = await shippingAddressService.updateAddress(form.id, form);
        setNotice('Đã cập nhật địa chỉ nhận hàng thành công!');
      } else {
        res = await shippingAddressService.createAddress(form);
        setNotice('Đã lưu địa chỉ nhận hàng mới vào Sổ địa chỉ!');
      }
      const nextList = Array.isArray(res?.addresses) ? res.addresses : [];
      setAddresses(nextList);
      onAddressesSynced?.(nextList);
      if (mode === 'checkout' && res?.address && onSelectAddress) {
        onSelectAddress(
          res.address,
          inferShippingRegionFromLocation(res.address.provinceName, res.address.districtName)
        );
      }
      setShowForm(false);
    } catch (err) {
      setError(err.message || 'Không thể lưu địa chỉ nhận hàng.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addr) => {
    setBusyId(addr.id);
    setNotice('');
    try {
      const res = await shippingAddressService.setDefaultAddress(addr.id);
      const nextList = Array.isArray(res?.addresses) ? res.addresses : [];
      setAddresses(nextList);
      onAddressesSynced?.(nextList);
      if (mode === 'checkout' && res?.address && onSelectAddress) {
        onSelectAddress(
          res.address,
          inferShippingRegionFromLocation(res.address.provinceName, res.address.districtName)
        );
      }
      setNotice(`Đã đặt "${addr.label} — ${addr.recipientName}" làm địa chỉ mặc định!`);
    } catch (err) {
      setError(err.message || 'Không thể đặt địa chỉ mặc định.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (addr) => {
    setBusyId(addr.id);
    setNotice('');
    try {
      const res = await shippingAddressService.deleteAddress(addr.id);
      const nextList = Array.isArray(res?.addresses) ? res.addresses : [];
      setAddresses(nextList);
      onAddressesSynced?.(nextList);
      if (mode === 'checkout' && onSelectAddress) {
        if (nextList.length === 0) {
          onSelectAddress(null, null);
        } else if (selectedAddressId === addr.id) {
          const nextDef = nextList.find((a) => a.isDefault) || nextList[0];
          onSelectAddress(nextDef, inferShippingRegionFromLocation(nextDef.provinceName, nextDef.districtName));
        }
      }
      setNotice('Đã xóa địa chỉ khỏi Sổ địa chỉ.');
    } catch (err) {
      setError(err.message || 'Không thể xóa địa chỉ.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3 text-xs" data-testid={`${testIdPrefix}-container`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 text-sm">
          <MapPin className="w-4 h-4 text-orange-500" />
          <span>
            {mode === 'checkout'
              ? `Sổ địa chỉ nhận hàng đã lưu (${addresses.length})`
              : `Sổ địa chỉ nhận hàng của bạn (${addresses.length})`}
          </span>
        </div>
        {addresses.length > 0 && (
          <button
            type="button"
            data-testid={`${testIdPrefix}-add-btn`}
            onClick={openAddForm}
            className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm địa chỉ mới
          </button>
        )}
      </div>

      {notice && (
        <div
          data-testid={`${testIdPrefix}-notice`}
          className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Add / Edit Inline Panel (div, not nested <form>, so it works inside CheckoutPage <form>) */}
      {showForm && (
        <div
          data-testid={`${testIdPrefix}-form`}
          className="p-4 rounded-2xl bg-orange-50/40 dark:bg-slate-900/70 border border-orange-200 dark:border-slate-700 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-slate-900 dark:text-white">
              {form.id ? 'Chỉnh sửa địa chỉ nhận hàng' : 'Thêm địa chỉ nhận hàng mới'}
            </span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Họ tên người nhận *</label>
              <input
                type="text"
                data-testid={`${testIdPrefix}-input-name`}
                value={form.recipientName}
                onChange={(e) => setForm((p) => ({ ...p, recipientName: e.target.value }))}
                placeholder="VD: Nguyễn Thị Hương"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Số điện thoại *</label>
              <input
                type="text"
                data-testid={`${testIdPrefix}-input-phone`}
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="VD: 0912345678"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Loại địa chỉ</label>
              <div className="flex gap-1.5">
                {['Nhà riêng', 'Văn phòng'].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    data-testid={`${testIdPrefix}-label-${lbl}`}
                    onClick={() => setForm((p) => ({ ...p, label: lbl }))}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      form.label === lbl
                        ? 'border-orange-500 bg-orange-500 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <VietnamAddressPicker
            key={form.id || 'new-addr'}
            label="Chọn Tỉnh/Thành, Quận/Huyện, Phường/Xã"
            required
            value={form.fullAddress}
            initialSelection={{
              provinceCode: form.provinceCode,
              districtCode: form.districtCode,
              wardCode: form.wardCode,
              street: form.streetAddress,
            }}
            onStructuredChange={(s) =>
              setForm((p) => ({
                ...p,
                provinceCode: s.provinceCode,
                provinceName: s.provinceName,
                districtCode: s.districtCode,
                districtName: s.districtName,
                wardCode: s.wardCode,
                wardName: s.wardName,
                streetAddress: s.street,
                fullAddress: s.fullAddress,
              }))
            }
            testIdPrefix={`${testIdPrefix}-vn`}
            streetTestId={`${testIdPrefix}-street`}
          />

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              data-testid={`${testIdPrefix}-default-checkbox`}
              checked={Boolean(form.isDefault)}
              onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
              className="w-4 h-4 accent-orange-500"
            />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Đặt làm địa chỉ nhận hàng mặc định
            </span>
          </label>

          {error && (
            <p className="text-xs font-bold text-rose-600">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSave}
              data-testid={`${testIdPrefix}-save-btn`}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : form.id ? 'Lưu thay đổi' : 'Lưu địa chỉ'}
            </button>
          </div>
        </div>
      )}

      {/* Saved Addresses List */}
      {loading ? (
        <p className="text-slate-400 py-3">Đang tải sổ địa chỉ...</p>
      ) : addresses.length === 0 ? (
        !showForm && (
          <div
            data-testid={`${testIdPrefix}-empty`}
            className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-700 text-slate-500 text-center space-y-3"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bạn chưa có địa chỉ nhận hàng nào được lưu.
            </p>
            <button
              type="button"
              data-testid={`${testIdPrefix}-add-btn`}
              onClick={openAddForm}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Thêm địa chỉ nhận hàng
            </button>
          </div>
        )
      ) : (
        <div className="space-y-2.5">
          {addresses.map((addr) => {
            const isSelected = mode === 'checkout' && selectedAddressId === addr.id;
            return (
              <div
                key={addr.id}
                data-testid={`${testIdPrefix}-card-${addr.id}`}
                data-is-default={String(Boolean(addr.isDefault))}
                onClick={() => {
                  if (mode === 'checkout' && onSelectAddress) {
                    onSelectAddress(
                      addr,
                      inferShippingRegionFromLocation(addr.provinceName, addr.districtName)
                    );
                  }
                }}
                className={`p-3.5 rounded-2xl border transition-all ${
                  mode === 'checkout' ? 'cursor-pointer' : ''
                } ${
                  isSelected
                    ? 'border-orange-500 bg-orange-50/60 dark:bg-orange-950/25 ring-1 ring-orange-400'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {mode === 'checkout' && (
                        <input
                          type="radio"
                          name="selected-shipping-address"
                          checked={isSelected}
                          onChange={() => {}}
                          className="accent-orange-500"
                        />
                      )}
                      <span className="font-black text-slate-900 dark:text-white">{addr.recipientName}</span>
                      <span className="text-slate-400">|</span>
                      <span className="font-semibold text-slate-600 dark:text-slate-300">{addr.phone}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold inline-flex items-center gap-1">
                        {addr.label === 'Văn phòng' ? (
                          <Building2 className="w-3 h-3" />
                        ) : (
                          <Home className="w-3 h-3" />
                        )}
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span
                          data-testid={`${testIdPrefix}-default-badge-${addr.id}`}
                          className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-black inline-flex items-center gap-0.5"
                        >
                          <Star className="w-2.5 h-2.5 fill-current" /> Mặc định
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {addr.fullAddress}
                    </p>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!addr.isDefault && (
                      <button
                        type="button"
                        data-testid={`${testIdPrefix}-set-default-${addr.id}`}
                        disabled={busyId === addr.id}
                        onClick={() => handleSetDefault(addr)}
                        className="px-2.5 py-1 rounded-lg border border-orange-300 dark:border-orange-700 text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                      >
                        Đặt mặc định
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`${testIdPrefix}-edit-${addr.id}`}
                      onClick={() => openEditForm(addr)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Sửa
                    </button>
                    <button
                      type="button"
                      data-testid={`${testIdPrefix}-delete-${addr.id}`}
                      disabled={busyId === addr.id}
                      onClick={() => handleDelete(addr)}
                      className="px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ShippingAddressBook;
