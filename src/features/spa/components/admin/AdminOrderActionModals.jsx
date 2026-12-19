import React from 'react';
import { AlertTriangle, Ban, RotateCcw, XCircle } from 'lucide-react';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';
import { formatCurrency } from '@/shared/utils/helpers';
import {
  FORCE_CANCEL_REASONS,
  REFUND_METHODS,
} from '@/features/spa/constants/adminDashboardConstants';

export const AdminOrderActionModals = ({
  resolveModalOrder,
  setResolveModalOrder,
  resolveMode,
  setResolveMode,
  refundAmount,
  setRefundAmount,
  refundMethod,
  setRefundMethod,
  restoreStockOnRefund,
  setRestoreStockOnRefund,
  adminNote,
  setAdminNote,
  submittingResolve,
  onConfirmResolve,
  forceCancelOrder,
  setForceCancelOrder,
  forceCancelPreset,
  setForceCancelPreset,
  forceCancelDetail,
  setForceCancelDetail,
  forceCancelRefund,
  setForceCancelRefund,
  forceCancelRestoreStock,
  setForceCancelRestoreStock,
  submittingForceCancel,
  onConfirmForceCancel,
}) => (
  <>
    <Modal
      isOpen={Boolean(resolveModalOrder)}
      onClose={() => setResolveModalOrder(null)}
      title={
        resolveModalOrder?.disputeInfo?.status === 'OPEN'
          ? `Phân xử tranh chấp đơn #${resolveModalOrder?.id}`
          : `Hoàn tiền đơn hàng #${resolveModalOrder?.id}`
      }
    >
      {resolveModalOrder && (
        <form onSubmit={onConfirmResolve} className="space-y-4">
          {resolveModalOrder.disputeInfo?.status === 'OPEN' && (
            <>
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs space-y-1">
                <p className="font-bold text-rose-800 dark:text-rose-200">
                  Khiếu nại từ khách: {resolveModalOrder.disputeInfo.reason}
                </p>
                {resolveModalOrder.disputeInfo.detail && (
                  <p className="text-rose-700 dark:text-rose-300">
                    &ldquo;{resolveModalOrder.disputeInfo.detail}&rdquo;
                  </p>
                )}
                <p className="font-semibold text-rose-800 dark:text-rose-200 tabular-nums">
                  Đề nghị hoàn: {formatCurrency(resolveModalOrder.disputeInfo.requestedAmount)} / Tổng đơn{' '}
                  {formatCurrency(resolveModalOrder.totalAmount)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setResolveMode('refund')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    resolveMode === 'refund'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  Chấp thuận & Hoàn tiền
                </button>
                <button
                  type="button"
                  onClick={() => setResolveMode('reject')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    resolveMode === 'reject'
                      ? 'bg-slate-800 dark:bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  Từ chối khiếu nại
                </button>
              </div>
            </>
          )}

          {resolveMode === 'refund' ? (
            <div className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Số tiền hoàn (VNĐ) — Tối đa {formatCurrency(resolveModalOrder.totalAmount)}
                  </label>
                </div>
                <input
                  type="number"
                  min="1000"
                  max={resolveModalOrder.totalAmount}
                  step="1000"
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setRefundAmount(String(resolveModalOrder.totalAmount))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-teal-50 hover:text-teal-700 cursor-pointer"
                  >
                    Hoàn 100% ({formatCurrency(resolveModalOrder.totalAmount)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefundAmount(String(Math.round(resolveModalOrder.totalAmount / 2)))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-teal-50 hover:text-teal-700 cursor-pointer"
                  >
                    Hoàn 50%
                  </button>
                  {resolveModalOrder.disputeInfo?.requestedAmount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRefundAmount(String(resolveModalOrder.disputeInfo.requestedAmount))
                      }
                      className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                    >
                      Đúng mức khách yêu cầu (
                      {formatCurrency(resolveModalOrder.disputeInfo.requestedAmount)})
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Phương thức hoàn tiền
                </label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  {REFUND_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={restoreStockOnRefund}
                  onChange={(e) => setRestoreStockOnRefund(e.target.checked)}
                  className="rounded accent-teal-600"
                />
                <span>
                  <strong>Hoàn lại tồn kho sản phẩm</strong> vào hệ thống cửa hàng sau khi hoàn tiền
                </span>
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú quyết định Admin (hiển thị trong lịch sử đơn)
                </label>
                <textarea
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="VD: Đã xác minh ảnh bao bì rách từ shipper, đồng ý hoàn tiền 1 gói..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đơn hàng sẽ giữ nguyên trạng thái hiện tại và đóng yêu cầu tranh chấp.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Lý do từ chối khiếu nại (bắt buộc)
                </label>
                <textarea
                  rows={3}
                  required
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="VD: Đơn hàng có video đóng gói và ký nhận nguyên vẹn, không thuộc diện hoàn tiền..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => setResolveModalOrder(null)}
              disabled={submittingResolve}
            >
              Đóng
            </Button>
            <button
              type="submit"
              disabled={submittingResolve}
              className={`px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                resolveMode === 'refund'
                  ? 'bg-teal-600 hover:bg-teal-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {resolveMode === 'refund' ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>{submittingResolve ? 'Đang xử lý...' : 'Xác nhận Hoàn tiền'}</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4" />
                  <span>{submittingResolve ? 'Đang xử lý...' : 'Xác nhận Từ chối'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>

    <Modal
      isOpen={Boolean(forceCancelOrder)}
      onClose={() => setForceCancelOrder(null)}
      title={`Hủy đơn đặc biệt #${forceCancelOrder?.id}`}
    >
      {forceCancelOrder && (
        <form onSubmit={onConfirmForceCancel} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Quyền <strong>Admin Override</strong> cho phép hủy đơn ở mọi trạng thái (kể cả{' '}
              <strong>Đang giao</strong> hoặc <strong>Đã giao</strong>). Hành động sẽ được ghi vào lịch sử kiểm toán đơn hàng.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Lý do hủy đặc biệt
            </label>
            <select
              value={forceCancelPreset}
              onChange={(e) => setForceCancelPreset(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100"
            >
              {FORCE_CANCEL_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Chi tiết bổ sung {forceCancelPreset === 'Khác' ? '(bắt buộc)' : '(tùy chọn)'}
            </label>
            <textarea
              rows={2}
              required={forceCancelPreset === 'Khác'}
              value={forceCancelDetail}
              onChange={(e) => setForceCancelDetail(e.target.value)}
              placeholder="Ghi rõ biên bản xác minh hoặc mã ticket CSKH..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Số tiền hoàn kèm theo (VNĐ — để 0 nếu chưa thu tiền COD)
            </label>
            <input
              type="number"
              min="0"
              max={forceCancelOrder.totalAmount}
              step="1000"
              value={forceCancelRefund}
              onChange={(e) => setForceCancelRefund(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
            />
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={forceCancelRestoreStock}
              onChange={(e) => setForceCancelRestoreStock(e.target.checked)}
              className="rounded accent-rose-600"
            />
            <span>Hoàn lại tồn kho sản phẩm vào kho cửa hàng</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => setForceCancelOrder(null)}
              disabled={submittingForceCancel}
            >
              Quay lại
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="md"
              icon={Ban}
              loading={submittingForceCancel}
            >
              Xác nhận Hủy đặc biệt
            </Button>
          </div>
        </form>
      )}
    </Modal>
  </>
);

export default AdminOrderActionModals;
