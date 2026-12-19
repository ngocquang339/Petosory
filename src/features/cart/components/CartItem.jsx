import React, { useState, useEffect } from 'react';
import { Minus, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { formatCurrency } from '@/shared/utils/helpers';
import { useCart } from '@/features/cart/hooks/useCart';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';

export const CartItem = ({ item, isUnavailable = false, liveStock = null }) => {
  const { selectedIds, toggleSelectItem, updateQuantity, removeFromCart } = useCart();
  const isSelected = selectedIds.includes(item.id);

  const [draftQty, setDraftQty] = useState(String(item.quantity));
  const [qtyError, setQtyError] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setDraftQty(String(item.quantity));
  }, [item.quantity]);

  const handleDecrement = () => {
    setQtyError('');
    if (item.quantity <= 1) {
      setConfirmDeleteOpen(true);
      return;
    }
    updateQuantity(item.id, item.quantity - 1);
  };

  const handleIncrement = () => {
    setQtyError('');
    updateQuantity(item.id, item.quantity + 1);
  };

  const commitManualInput = (rawValue) => {
    const trimmed = String(rawValue ?? '').trim();
    if (trimmed === '') {
      setDraftQty(String(item.quantity));
      return;
    }

    // TC05: Block non-numeric characters (e.g. "abc") and negative numbers (e.g. "-1")
    if (!/^-?\d+$/.test(trimmed)) {
      setQtyError('Số lượng không hợp lệ (chỉ nhập chữ số)');
      setDraftQty(String(item.quantity));
      return;
    }

    const parsed = Number(trimmed);
    if (parsed < 0) {
      setQtyError('Số lượng không được là số âm');
      setDraftQty(String(item.quantity));
      return;
    }

    if (parsed === 0) {
      setQtyError('');
      setDraftQty(String(item.quantity));
      setConfirmDeleteOpen(true);
      return;
    }

    setQtyError('');
    updateQuantity(item.id, parsed);
  };

  return (
    <>
      <div
        data-testid={`cart-item-${item.id}`}
        className={`flex items-center gap-3 sm:gap-4 py-4 border-b border-slate-100 dark:border-slate-800 last:border-0 ${
          isUnavailable ? 'opacity-65' : ''
        }`}
      >
        {/* TC06: Per-item Selection Checkbox */}
        <input
          type="checkbox"
          data-testid={`select-item-${item.id}`}
          aria-label={`Chọn ${item.name}`}
          checked={isSelected}
          onChange={() => toggleSelectItem(item.id)}
          className="w-4 h-4 rounded accent-orange-500 cursor-pointer shrink-0"
        />

        {/* Thumbnail */}
        <img
          src={item.image}
          alt={item.name}
          className="w-18 h-18 sm:w-22 sm:h-22 object-cover rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 shrink-0"
        />

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
              {item.brand || 'Petosory'}
            </span>
            {isUnavailable && (
              <span
                data-testid={`unavailable-badge-${item.id}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold"
              >
                <AlertTriangle className="w-3 h-3" />
                Sản phẩm không còn khả dụng
              </span>
            )}
            {!isUnavailable && liveStock === 0 && (
              <span
                data-testid={`out-of-stock-badge-${item.id}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold"
              >
                Hết hàng
              </span>
            )}
          </div>

          <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate">
            {item.name}
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">Đơn giá: {formatCurrency(item.price)}</p>

          {/* TC05: Quantity controls + manual numeric input */}
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                data-testid={`qty-dec-${item.id}`}
                aria-label="Giảm số lượng"
                onClick={handleDecrement}
                className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                data-testid={`qty-input-${item.id}`}
                aria-label={`Số lượng ${item.name}`}
                value={draftQty}
                onChange={(e) => setDraftQty(e.target.value)}
                onBlur={(e) => commitManualInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitManualInput(e.currentTarget.value);
                  }
                }}
                className="w-11 text-center text-xs font-bold text-slate-800 dark:text-white bg-transparent focus:outline-none py-1"
              />
              <button
                type="button"
                data-testid={`qty-inc-${item.id}`}
                aria-label="Tăng số lượng"
                onClick={handleIncrement}
                className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-xs font-bold text-orange-600 dark:text-orange-400 sm:hidden">
              = {formatCurrency(item.price * item.quantity)}
            </span>
          </div>

          {qtyError && (
            <p
              role="alert"
              data-testid={`qty-error-${item.id}`}
              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1"
            >
              {qtyError}
            </p>
          )}
        </div>

        {/* Total & Remove */}
        <div className="hidden sm:flex flex-col items-end gap-2 shrink-0">
          <span
            data-testid={`item-subtotal-${item.id}`}
            className="text-sm font-black text-slate-900 dark:text-white tabular-nums"
          >
            {formatCurrency(item.price * item.quantity)}
          </span>
          <button
            type="button"
            data-testid={`remove-item-${item.id}`}
            onClick={() => removeFromCart(item.id)}
            className="text-xs text-rose-500 hover:text-rose-700 flex items-center gap-1 hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Xóa
          </button>
        </div>

        {/* Mobile delete button */}
        <button
          type="button"
          onClick={() => removeFromCart(item.id)}
          className="sm:hidden p-2 text-rose-500 hover:text-rose-700 self-start"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* TC05: Confirm Delete Modal when setting quantity to 0 */}
      <Modal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Xác nhận xóa sản phẩm?"
        size="sm"
      >
        <div data-testid="confirm-delete-modal" className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Bạn có chắc muốn xóa <strong>{item.name}</strong> khỏi giỏ hàng không?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmDeleteOpen(false)}
            >
              Giữ lại
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              data-testid="confirm-delete-yes"
              onClick={() => {
                setConfirmDeleteOpen(false);
                removeFromCart(item.id);
              }}
            >
              Xác nhận xóa
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default CartItem;
