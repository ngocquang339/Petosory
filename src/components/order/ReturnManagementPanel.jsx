import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  XCircle,
  PackageCheck,
  Wallet,
  RotateCcw,
  RefreshCw,
  Building2,
  Image as ImageIcon,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { returnService } from '@/features/spa/services/returnService';
import { formatCurrency } from '@/shared/utils/helpers';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';

const RETURN_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PENDING_APPROVAL', label: 'Chờ duyệt' },
  { id: 'APPROVED', label: 'Đã duyệt' },
  { id: 'RECEIVED', label: 'Đã nhận hàng hoàn' },
  { id: 'REFUNDED', label: 'Hoàn tiền thành công' },
  { id: 'REJECTED', label: 'Từ chối' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

const STATUS_BADGE_STYLES = {
  PENDING_APPROVAL:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  APPROVED:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  RECEIVED:
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  REFUNDED:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  REJECTED:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  CANCELLED:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export const ReturnManagementPanel = ({ actorRole = 'shop_owner', onChanged }) => {
  const [returns, setReturns] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activeStatus, setActiveStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  // Reject modal (RT15)
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  // Receive inspection modal (RT20, RT21)
  const [receiveTarget, setReceiveTarget] = useState(null);
  const [itemCondition, setItemCondition] = useState('RESTOCK');
  const [receiveNote, setReceiveNote] = useState('');

  // Refund confirmation modal (RT23)
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundMethod, setRefundMethod] = useState('Chuyển khoản ngân hàng (24/7)');
  const [receiptName, setReceiptName] = useState('');
  const [refundNote, setRefundNote] = useState('');

  // Synchronous double-click lock per action (RT17)
  const actionLockRef = useRef(new Set());

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 6000);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [retRes, notifRes] = await Promise.all([
        returnService.getReturns(),
        returnService.getNotifications(),
      ]);
      setReturns(Array.isArray(retRes?.items) ? retRes.items : []);
      setNotifications(Array.isArray(notifRes?.items) ? notifRes.items : []);
    } catch (err) {
      showToast('error', err.message || 'Không thể tải danh sách yêu cầu trả hàng.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const counts = useMemo(() => {
    const map = {
      ALL: returns.length,
      PENDING_APPROVAL: 0,
      APPROVED: 0,
      RECEIVED: 0,
      REFUNDED: 0,
      REJECTED: 0,
      CANCELLED: 0,
    };
    returns.forEach((r) => {
      if (map[r.status] !== undefined) map[r.status] += 1;
    });
    return map;
  }, [returns]);

  const filtered = useMemo(() => {
    if (activeStatus === 'ALL') return returns;
    return returns.filter((r) => r.status === activeStatus);
  }, [returns, activeStatus]);

  const handleApprove = async (ret, adminOverride = false) => {
    const lockKey = `approve-${ret.id}`;
    if (actionLockRef.current.has(lockKey)) return; // RT17 instant lock
    actionLockRef.current.add(lockKey);
    setBusyId(ret.id);
    try {
      const idemKey = `approve-${ret.id}-${actorRole}-${ret.updatedAt}`;
      const updated = await returnService.approveReturn(
        ret.id,
        { adminOverride },
        idemKey
      );
      setReturns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showToast(
        'success',
        `Đã duyệt yêu cầu trả hàng #${updated.id} (bởi ${updated.approvedBy?.name}).`
      );
      if (onChanged) await onChanged();
    } catch (err) {
      showToast('error', err.message || 'Không thể duyệt yêu cầu trả hàng.');
      await loadData();
    } finally {
      actionLockRef.current.delete(lockKey);
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      setRejectError('Vui lòng nhập lý do từ chối (tối thiểu 3 ký tự).');
      return;
    }
    const lockKey = `reject-${rejectTarget.id}`;
    if (actionLockRef.current.has(lockKey)) return;
    actionLockRef.current.add(lockKey);
    setBusyId(rejectTarget.id);
    try {
      const updated = await returnService.rejectReturn(rejectTarget.id, {
        reason: rejectReason.trim(),
      });
      setReturns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showToast('info', `Đã từ chối yêu cầu #${updated.id}.`);
      setRejectTarget(null);
      setRejectReason('');
      setRejectError('');
      if (onChanged) await onChanged();
    } catch (err) {
      setRejectError(err.message || 'Không thể từ chối yêu cầu.');
      showToast('error', err.message || 'Không thể từ chối yêu cầu.');
      await loadData();
    } finally {
      actionLockRef.current.delete(lockKey);
      setBusyId(null);
    }
  };

  const handleConfirmReceive = async (e) => {
    e.preventDefault();
    if (!receiveTarget) return;
    setBusyId(receiveTarget.id);
    try {
      const updated = await returnService.receiveReturn(receiveTarget.id, {
        itemCondition,
        note: receiveNote.trim(),
      });
      setReturns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showToast(
        'success',
        `Đã xác nhận nhận hàng hoàn #${updated.id} (${
          itemCondition === 'RESTOCK' ? 'Đã cộng lại tồn kho bán' : 'Hàng lỗi — không cộng kho'
        }).`
      );
      setReceiveTarget(null);
      setReceiveNote('');
      if (onChanged) await onChanged();
    } catch (err) {
      showToast('error', err.message || 'Không thể xác nhận nhận hàng hoàn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setBusyId(refundTarget.id);
    try {
      const res = await returnService.refundReturn(refundTarget.id, {
        refundMethod,
        receiptName: receiptName.trim() || `Bien-lai-${refundTarget.id}.png`,
        note: refundNote.trim(),
      });
      const updated = res.returnRequest || res;
      setReturns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showToast(
        'success',
        `Hoàn tiền thành công ${formatCurrency(updated.refundAmount)} cho #${updated.id} (${
          res.order?.paymentStatus || 'Đã hoàn tiền'
        }).`
      );
      setRefundTarget(null);
      setReceiptName('');
      setRefundNote('');
      if (onChanged) await onChanged();
    } catch (err) {
      showToast('error', err.message || 'Không thể xác nhận hoàn tiền.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5" data-testid={`return-management-panel-${actorRole}`}>
      {/* Live Simultaneous Notifications Banner (RT12) */}
      {notifications.length > 0 && (
        <div
          data-testid="return-notifications-banner"
          className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-2"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-indigo-600" />
              <span>
                Thông báo Trả hàng mới ({notifications.length}) —{' '}
                {actorRole === 'admin' ? 'Quản trị viên (Admin)' : 'Nhân viên / Chủ Shop (Staff)'}
              </span>
            </p>
            <button
              type="button"
              onClick={loadData}
              className="text-[11px] font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Làm mới
            </button>
          </div>
          <div className="space-y-1">
            {notifications.slice(0, 3).map((n) => (
              <p
                key={n.id}
                data-testid={`return-notif-${n.returnId}`}
                className="text-xs text-indigo-800 dark:text-indigo-300"
              >
                • <strong>{n.title}:</strong> {n.message}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Toast feedback */}
      {toast && (
        <div
          data-testid="return-mgmt-toast"
          role="alert"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {RETURN_TABS.map((tab) => {
            const active = activeStatus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`return-filter-${tab.id}`}
                onClick={() => setActiveStatus(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                >
                  {counts[tab.id] || 0}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Làm mới
        </button>
      </div>

      {/* Return Cards List */}
      {loading ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-12 text-center border border-slate-100 dark:border-slate-700">
          <div className="animate-spin w-7 h-7 border-4 border-indigo-500 border-t-transparent rounded-full mx-auto mb-2" />
          <p className="text-xs text-slate-500">Đang tải danh sách yêu cầu trả hàng...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-12 text-center border border-slate-100 dark:border-slate-700 space-y-2">
          <RotateCcw className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Chưa có yêu cầu trả hàng nào trong mục này
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ret) => {
            const isBusy = busyId === ret.id;
            const badgeStyle = STATUS_BADGE_STYLES[ret.status] || STATUS_BADGE_STYLES.CANCELLED;

            return (
              <div
                key={ret.id}
                data-testid={`return-card-${ret.id}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                      #{ret.id}
                    </span>
                    <span className="text-xs text-slate-500">
                      Đơn <strong className="font-mono">#{ret.orderId}</strong> • {ret.customerName} •{' '}
                      {ret.createdAtVi}
                    </span>
                  </div>
                  <span
                    data-testid={`mgmt-return-status-${ret.id}`}
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${badgeStyle}`}
                  >
                    {ret.statusLabel}
                  </span>
                </div>

                {/* Items + Reason + Evidence + Bank Info */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                  <div className="lg:col-span-7 space-y-2">
                    <p className="font-bold text-slate-700 dark:text-slate-300">Sản phẩm yêu cầu trả:</p>
                    {(ret.items || []).map((it) => (
                      <div
                        key={it.productId}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700"
                      >
                        <span className="font-bold text-slate-800 dark:text-white">
                          {it.name} <span className="text-indigo-600">× {it.quantity}</span>
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(it.unitPrice * it.quantity)}
                        </span>
                      </div>
                    ))}
                    <div className="pt-1 space-y-1 text-slate-600 dark:text-slate-300">
                      <p>
                        <strong>Lý do:</strong> {ret.reason}
                      </p>
                      <p data-testid={`mgmt-return-detail-${ret.id}`}>
                        <strong>Mô tả chi tiết:</strong> {ret.detail}
                      </p>
                      {ret.rejectedReason && (
                        <p className="text-rose-600 font-semibold">
                          <strong>Lý do từ chối:</strong> {ret.rejectedReason}
                        </p>
                      )}
                      {ret.approvedBy && (
                        <p data-testid={`mgmt-return-approver-${ret.id}`} className="text-blue-700 dark:text-blue-300 font-semibold">
                          <strong>Người duyệt:</strong> {ret.approvedBy.name} ({ret.approvedBy.role === 'admin' ? 'Admin' : 'Staff'})
                        </p>
                      )}
                      {ret.itemConditionLabel && (
                        <p className="text-indigo-700 dark:text-indigo-300 font-semibold">
                          <strong>Kiểm định hàng hoàn:</strong> {ret.itemConditionLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-2.5 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-xl border border-slate-100 dark:border-slate-700">
                    <div className="flex items-baseline justify-between">
                      <span className="font-semibold text-slate-500">Số tiền hoàn hợp lệ:</span>
                      <span
                        data-testid={`mgmt-return-refund-${ret.id}`}
                        className="text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums"
                      >
                        {formatCurrency(ret.refundAmount)}
                      </span>
                    </div>

                    {ret.attachments?.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700">
                        <p className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" /> Bằng chứng đính kèm ({ret.attachments.length}):
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {ret.attachments.map((att) => (
                            <span
                              key={att.id || att.name}
                              className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                            >
                              {att.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {ret.bankInfo && (
                      <div className="space-y-0.5 pt-1 border-t border-slate-200 dark:border-slate-700">
                        <p className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" /> Tài khoản nhận hoàn (COD):
                        </p>
                        <p>
                          {ret.bankInfo.bankName} — <strong className="font-mono">{ret.bankInfo.accountNumber}</strong>
                        </p>
                        <p>Chủ TK: <strong>{ret.bankInfo.accountHolder}</strong></p>
                      </div>
                    )}

                    {ret.receiptName && (
                      <p className="text-emerald-700 dark:text-emerald-300 font-semibold pt-1 border-t border-slate-200 dark:border-slate-700">
                        Biên lai hoàn tiền: <span className="font-mono">{ret.receiptName}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                  {ret.status === 'PENDING_APPROVAL' && (
                    <>
                      <button
                        type="button"
                        data-testid={`approve-return-btn-${ret.id}`}
                        disabled={isBusy}
                        onClick={() => handleApprove(ret, false)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isBusy ? 'Đang xử lý...' : 'Chấp nhận / Duyệt trả hàng'}</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`open-reject-return-btn-${ret.id}`}
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(ret);
                          setRejectReason('');
                          setRejectError('');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Từ chối trả hàng</span>
                      </button>
                    </>
                  )}

                  {ret.status === 'REJECTED' && actorRole === 'admin' && (
                    <button
                      type="button"
                      data-testid={`admin-override-approve-btn-${ret.id}`}
                      disabled={isBusy}
                      onClick={() => handleApprove(ret, true)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Admin duyệt trực tiếp</span>
                    </button>
                  )}

                  {ret.status === 'APPROVED' && (
                    <button
                      type="button"
                      data-testid={`open-receive-return-btn-${ret.id}`}
                      disabled={isBusy}
                      onClick={() => {
                        setReceiveTarget(ret);
                        setItemCondition('RESTOCK');
                        setReceiveNote('');
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <PackageCheck className="w-4 h-4" />
                      <span>Đã nhận hàng hoàn</span>
                    </button>
                  )}

                  {ret.status === 'RECEIVED' && (
                    <button
                      type="button"
                      data-testid={`open-refund-return-btn-${ret.id}`}
                      disabled={isBusy}
                      onClick={() => {
                        setRefundTarget(ret);
                        setRefundMethod(
                          ret.paymentMethod === 'COD'
                            ? 'Chuyển khoản ngân hàng (24/7)'
                            : `Hoàn về cổng thanh toán (${ret.paymentMethod})`
                        );
                        setReceiptName(`BL-${ret.id}.png`);
                        setRefundNote('');
                      }}
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>Xác nhận Hoàn tiền ({formatCurrency(ret.refundAmount)})</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal (RT15) */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Từ chối yêu cầu trả hàng #${rejectTarget?.id || ''}`}
        size="sm"
      >
        <form onSubmit={handleConfirmReject} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Lý do từ chối (bắt buộc) <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              data-testid="reject-return-reason-input"
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                setRejectError('');
              }}
              placeholder="VD: Sản phẩm đã qua sử dụng, không còn nguyên tem niêm phong..."
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            {rejectError && (
              <p data-testid="error-reject-reason" role="alert" className="mt-1 text-xs text-rose-500 font-semibold">
                {rejectError}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRejectTarget(null)}>
              Hủy
            </Button>
            <button
              type="submit"
              data-testid="confirm-reject-return-btn"
              disabled={busyId === rejectTarget?.id}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Xác nhận Từ chối
            </button>
          </div>
        </form>
      </Modal>

      {/* Receive & Inventory Inspection Modal (RT20, RT21) */}
      <Modal
        isOpen={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Xác nhận đã nhận hàng hoàn #${receiveTarget?.id || ''}`}
        size="sm"
      >
        <form onSubmit={handleConfirmReceive} className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Chọn tình trạng hàng hoàn để cập nhật tồn kho:
            </p>
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer text-xs">
              <input
                type="radio"
                name="itemCondition"
                data-testid="condition-restock"
                checked={itemCondition === 'RESTOCK'}
                onChange={() => setItemCondition('RESTOCK')}
                className="mt-0.5 accent-emerald-600"
              />
              <div>
                <p className="font-bold text-emerald-700 dark:text-emerald-300">
                  Nhập lại kho bán (Sản phẩm còn nguyên vẹn)
                </p>
                <p className="text-[11px] text-slate-500">
                  Cộng đúng số lượng trả lại vào tồn kho bán được của sản phẩm.
                </p>
              </div>
            </label>
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer text-xs">
              <input
                type="radio"
                name="itemCondition"
                data-testid="condition-damaged"
                checked={itemCondition === 'DAMAGED'}
                onChange={() => setItemCondition('DAMAGED')}
                className="mt-0.5 accent-rose-600"
              />
              <div>
                <p className="font-bold text-rose-700 dark:text-rose-300">
                  Hàng lỗi / hỏng (Không cộng kho bán)
                </p>
                <p className="text-[11px] text-slate-500">
                  Chuyển vào kho hàng lỗi, không cộng lại vào tồn kho bán.
                </p>
              </div>
            </label>
          </div>
          <textarea
            rows={2}
            value={receiveNote}
            onChange={(e) => setReceiveNote(e.target.value)}
            placeholder="Ghi chú kiểm tra hàng hoàn (tùy chọn)..."
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setReceiveTarget(null)}>
              Hủy
            </Button>
            <button
              type="submit"
              data-testid="confirm-receive-return-btn"
              disabled={busyId === receiveTarget?.id}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Xác nhận Đã nhận hàng hoàn
            </button>
          </div>
        </form>
      </Modal>

      {/* Refund Confirmation Modal (RT23) */}
      <Modal
        isOpen={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Xác nhận hoàn tiền #${refundTarget?.id || ''}`}
        size="sm"
      >
        <form onSubmit={handleConfirmRefund} className="space-y-4">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs flex justify-between items-center">
            <span className="font-bold text-emerald-800 dark:text-emerald-200">
              Số tiền hoàn (tính từ DB):
            </span>
            <span className="text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatCurrency(refundTarget?.refundAmount || 0)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Phương thức hoàn tiền
            </label>
            <select
              data-testid="refund-method-select"
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Chuyển khoản ngân hàng (24/7)">Chuyển khoản ngân hàng (24/7)</option>
              <option value="Hoàn về cổng thanh toán (VNPAY)">Hoàn về cổng thanh toán (VNPAY)</option>
              <option value="Hoàn về ví điện tử MoMo">Hoàn về ví điện tử MoMo</option>
              <option value="Hoàn về ví Petosory">Hoàn về ví Petosory</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mã / Tên tệp biên lai chuyển khoản (tùy chọn)
            </label>
            <input
              type="text"
              data-testid="refund-receipt-input"
              value={receiptName}
              onChange={(e) => setReceiptName(e.target.value)}
              placeholder="VD: UNC-VCB-123456.png"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <textarea
            rows={2}
            value={refundNote}
            onChange={(e) => setRefundNote(e.target.value)}
            placeholder="Ghi chú hoàn tiền..."
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRefundTarget(null)}>
              Hủy
            </Button>
            <button
              type="submit"
              data-testid="confirm-refund-return-btn"
              disabled={busyId === refundTarget?.id}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Xác nhận Hoàn tiền thành công
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ReturnManagementPanel;
