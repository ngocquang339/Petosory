import React, { useEffect, useState, useCallback } from 'react';
import { Truck, CheckCircle2, XCircle, Camera, RefreshCw } from 'lucide-react';
import { deliveryService } from '@/features/delivery/services/deliveryService';
import Button from '@/shared/components/common/Button';

const STATUS_BADGE = {
  ASSIGNED: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  PICKED_UP: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  IN_TRANSIT: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  DELIVERED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  FAILED: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
};

export const DeliveryDashboardPage = () => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [notes, setNotes] = useState({});
  const [proofUrls, setProofUrls] = useState({});

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const list = await deliveryService.getMyTasks();
      setTasks(Array.isArray(list) ? list : []);
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleUploadProof = async (deliveryId, file) => {
    if (!file) return;
    try {
      const res = await deliveryService.uploadProofImage(file);
      if (res?.url) {
        setProofUrls((prev) => ({ ...prev, [deliveryId]: res.url }));
      }
    } catch (err) {
      alert(err?.message || 'Không thể tải ảnh chứng minh');
    }
  };

  const handleUpdateStatus = async (deliveryId, status) => {
    setUpdatingId(deliveryId);
    try {
      await deliveryService.updateStatus(deliveryId, {
        status,
        proofImageUrl: proofUrls[deliveryId] || '',
        note: notes[deliveryId] || '',
      });
      await loadTasks();
    } catch (err) {
      alert(err?.message || 'Cập nhật trạng thái thất bại');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Truck className="w-6 h-6 text-orange-500" />
            <span>Cổng Giao Vận (Shipper)</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Nhận chuyến, cập nhật tiến trình giao hàng và tải ảnh xác nhận hoàn thành
          </p>
        </div>
        <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadTasks}>
          Làm mới
        </Button>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-400">Đang tải danh sách chuyến giao...</div>
      ) : tasks.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <Truck className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            Hiện chưa có đơn hàng nào được phân công cho bạn.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Đơn hàng #{task.orderId}
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Shipper: {task.shipperName || task.shipperId}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    STATUS_BADGE[task.status] || STATUS_BADGE.ASSIGNED
                  }`}
                >
                  {task.status}
                </span>
              </div>

              {task.status !== 'DELIVERED' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    placeholder="Ghi chú giao hàng..."
                    value={notes[task.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [task.id]: e.target.value }))}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
                  />

                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-orange-400">
                    <Camera className="w-4 h-4 text-orange-500 shrink-0" />
                    <span className="truncate">
                      {proofUrls[task.id] ? 'Đã tải ảnh xác nhận' : 'Chọn ảnh chứng minh giao hàng'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadProof(task.id, e.target.files?.[0])}
                    />
                  </label>
                </div>
              )}

              {task.status !== 'DELIVERED' && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={updatingId === task.id}
                    onClick={() => handleUpdateStatus(task.id, 'IN_TRANSIT')}
                  >
                    Đang giao
                  </Button>
                  <Button
                    size="sm"
                    variant="success"
                    icon={CheckCircle2}
                    loading={updatingId === task.id}
                    onClick={() => handleUpdateStatus(task.id, 'DELIVERED')}
                  >
                    Xác nhận đã giao
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    icon={XCircle}
                    loading={updatingId === task.id}
                    onClick={() => handleUpdateStatus(task.id, 'FAILED')}
                  >
                    Giao thất bại
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DeliveryDashboardPage;
