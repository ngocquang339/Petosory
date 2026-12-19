import React, { useState, useEffect, useCallback } from 'react';
import { MapPin, Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { addressService } from '@/features/user/services/addressService';
import Button from '@/shared/components/common/Button';
import Input from '@/shared/components/common/Input';
import Modal from '@/shared/components/common/Modal';

const EMPTY_FORM = {
  recipientName: '',
  recipientPhone: '',
  province: 'Hà Nội',
  district: '',
  ward: '',
  addressDetail: '',
  isDefault: false,
};

export const AddressBookSection = () => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    try {
      const list = await addressService.getAddresses();
      setAddresses(Array.isArray(list) ? list : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (addr) => {
    setEditingId(addr.id);
    setForm({
      recipientName: addr.recipientName || '',
      recipientPhone: addr.recipientPhone || '',
      province: addr.province || 'Hà Nội',
      district: addr.district || '',
      ward: addr.ward || '',
      addressDetail: addr.addressDetail || '',
      isDefault: Boolean(addr.isDefault),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.recipientName.trim() || !form.recipientPhone.trim() || !form.addressDetail.trim()) {
      setError('Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ chi tiết');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await addressService.updateAddress(editingId, form);
      } else {
        await addressService.createAddress(form);
      }
      setModalOpen(false);
      await loadAddresses();
    } catch (err) {
      setError(err?.message || 'Không thể lưu địa chỉ');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (id) => {
    await addressService.setDefault(id);
    await loadAddresses();
  };

  const handleDelete = async (id) => {
    await addressService.deleteAddress(id);
    await loadAddresses();
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="w-5 h-5 text-orange-500" />
            <span>Sổ địa chỉ nhận hàng ({addresses.length})</span>
          </h3>
          <p className="text-xs text-slate-400">
            Lưu sẵn địa chỉ để thanh toán nhanh hơn khi đặt hàng trên Petosory
          </p>
        </div>
        <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
          Thêm địa chỉ mới
        </Button>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400 py-6 text-center">Đang tải sổ địa chỉ...</p>
      ) : addresses.length === 0 ? (
        <div className="text-center py-10 space-y-2 text-slate-400 text-xs">
          <MapPin className="w-8 h-8 mx-auto opacity-40" />
          <p>Bạn chưa lưu địa chỉ nhận hàng nào.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {addr.recipientName}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    • {addr.recipientPhone}
                  </span>
                  {addr.isDefault && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      <CheckCircle2 className="w-3 h-3" /> Mặc định
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {[addr.addressDetail, addr.ward, addr.district, addr.province]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!addr.isDefault && (
                  <button
                    type="button"
                    onClick={() => handleSetDefault(addr.id)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400 hover:text-orange-600 cursor-pointer"
                  >
                    Đặt mặc định
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditModal(addr)}
                  title="Chỉnh sửa"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(addr.id)}
                  title="Xóa địa chỉ"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingId ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ nhận hàng'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Họ tên người nhận"
              required
              value={form.recipientName}
              onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
              placeholder="Nguyễn Văn A"
            />
            <Input
              label="Số điện thoại"
              required
              value={form.recipientPhone}
              onChange={(e) => setForm({ ...form, recipientPhone: e.target.value })}
              placeholder="0901234567"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Tỉnh / Thành phố"
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
            />
            <Input
              label="Quận / Huyện"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              placeholder="Đống Đa"
            />
            <Input
              label="Phường / Xã"
              value={form.ward}
              onChange={(e) => setForm({ ...form, ward: e.target.value })}
              placeholder="Ô Chợ Dừa"
            />
          </div>

          <Input
            label="Địa chỉ chi tiết"
            required
            value={form.addressDetail}
            onChange={(e) => setForm({ ...form, addressDetail: e.target.value })}
            placeholder="Số 142 Hoàng Cầu..."
          />

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              className="rounded accent-orange-500"
            />
            <span>Đặt làm địa chỉ giao hàng mặc định</span>
          </label>

          {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="md"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="md" loading={saving}>
              {editingId ? 'Lưu thay đổi' : 'Thêm địa chỉ'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AddressBookSection;
