import React, { useMemo, useState } from 'react';
import {
  Truck,
  Zap,
  Box,
  Save,
  Repeat,
  CalendarClock,
  Scale,
  Video,
  Send,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { fulfillmentService } from '@/features/spa/services/fulfillmentService';
import { formatCurrency } from '@/shared/utils/helpers';
import Button from '@/shared/components/common/Button';

export const ShopFulfillmentTabs = ({
  view, // 'shipping' | 'autoship' | 'disputes'
  fulfillmentState,
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
  onUpdated,
  onNotify,
}) => {
  const platformCarriers = fulfillmentState?.platformCarriers || [];
  const currentShipping = useMemo(() => {
    const list = fulfillmentState?.shopShippingConfigs || [];
    return (
      list.find((c) => c.shopId === shopId) ||
      list[0] || {
        shopId,
        shopName,
        enabledCarriers: ['ghn', 'ghtk', 'ahamove', 'self_express'],
        express2hEnabled: true,
        express2hFee: 35000,
        heavyThresholdKg: 10,
        bulkySurcharge: 20000,
        defaultLengthCm: 40,
        defaultWidthCm: 30,
        defaultHeightCm: 25,
        defaultWeightKg: 3.0,
        selfArrangeNote:
          'Chủ Shop tự liên hệ & sắp xếp hãng vận chuyển hoặc tài xế giao hỏa tốc nội thành.',
      }
    );
  }, [fulfillmentState, shopId, shopName]);

  // 1. Shipping Config form
  const [shipCfg, setShipCfg] = useState(currentShipping);
  const [savingShip, setSavingShip] = useState(false);

  // 2. Weight Discrepancy form
  const [wdForm, setWdForm] = useState({
    orderId: '',
    carrierName: 'Giao Hàng Nhanh (GHN)',
    trackingCode: '',
    declaredWeightKg: '10',
    carrierWeightKg: '13.5',
    extraFeeVnd: '24000',
    shopEvidenceNote: '',
  });
  const [submittingWd, setSubmittingWd] = useState(false);

  // 3. Counter-Dispute Arbitration form (Packing Video)
  const [arbForm, setArbForm] = useState({
    orderId: '',
    customerClaimReason: '',
    shopCounterReason: '',
    shopPackingVideo: 'video_dong_goi_kho_shop.mp4',
    orderAmount: '385000',
  });
  const [submittingArb, setSubmittingArb] = useState(false);

  const toggleCarrier = (cid) => {
    setShipCfg((prev) => {
      const exists = (prev.enabledCarriers || []).includes(cid);
      const next = exists
        ? prev.enabledCarriers.filter((c) => c !== cid)
        : [...(prev.enabledCarriers || []), cid];
      return { ...prev, enabledCarriers: next.length > 0 ? next : [cid] };
    });
  };

  const handleSaveShipping = async (e) => {
    e.preventDefault();
    setSavingShip(true);
    try {
      await fulfillmentService.saveShopShippingConfig(shopId, { ...shipCfg, shopName });
      if (onUpdated) await onUpdated();
      if (onNotify) onNotify('Đã lưu cấu hình Vận chuyển hàng nặng & Hỏa tốc 2H cho gian hàng!');
    } catch (err) {
      if (onNotify) onNotify(err.message || 'Không thể lưu cấu hình vận chuyển.', 'error');
    } finally {
      setSavingShip(false);
    }
  };

  const handleSubmitWeightDispute = async (e) => {
    e.preventDefault();
    setSubmittingWd(true);
    try {
      await fulfillmentService.createWeightDispute({
        ...wdForm,
        shopId,
        shopName,
        declaredWeightKg: Number(wdForm.declaredWeightKg),
        carrierWeightKg: Number(wdForm.carrierWeightKg),
        extraFeeVnd: Number(wdForm.extraFeeVnd),
      });
      setWdForm({
        orderId: '',
        carrierName: 'Giao Hàng Nhanh (GHN)',
        trackingCode: '',
        declaredWeightKg: '10',
        carrierWeightKg: '13.5',
        extraFeeVnd: '24000',
        shopEvidenceNote: '',
      });
      if (onUpdated) await onUpdated();
      if (onNotify) onNotify('Đã gửi yêu cầu đối soát sai lệch cân nặng lên Admin!');
    } catch (err) {
      if (onNotify) onNotify(err.message || 'Không thể gửi phiếu đối soát.', 'error');
    } finally {
      setSubmittingWd(false);
    }
  };

  const handleSubmitArbitration = async (e) => {
    e.preventDefault();
    setSubmittingArb(true);
    try {
      await fulfillmentService.createArbitrationCase({
        ...arbForm,
        shopId,
        shopName,
        orderAmount: Number(arbForm.orderAmount) || 0,
      });
      setArbForm({
        orderId: '',
        customerClaimReason: '',
        shopCounterReason: '',
        shopPackingVideo: 'video_dong_goi_kho_shop.mp4',
        orderAmount: '385000',
      });
      if (onUpdated) await onUpdated();
      if (onNotify) {
        onNotify('Đã gửi khiếu nại ngược kèm video đóng gói lên Trọng tài Admin phân xử!');
      }
    } catch (err) {
      if (onNotify) onNotify(err.message || 'Không thể gửi khiếu nại ngược.', 'error');
    } finally {
      setSubmittingArb(false);
    }
  };

  // Upcoming Auto-ships & Inventory Prep Aggregation
  const shopAutoships = useMemo(() => {
    return (fulfillmentState?.autoships || []).filter(
      (a) =>
        a.shopId === shopId ||
        String(a.shopName || '').toLowerCase() === String(shopName || '').toLowerCase()
    );
  }, [fulfillmentState, shopId, shopName]);

  const inventoryPrepSummary = useMemo(() => {
    const map = new Map();
    shopAutoships
      .filter((a) => a.status === 'ACTIVE')
      .forEach((a) => {
        const key = `${a.productName}${a.variantLabel ? ` (${a.variantLabel})` : ''}`;
        map.set(key, (map.get(key) || 0) + (Number(a.quantity) || 1));
      });
    return Array.from(map.entries());
  }, [shopAutoships]);

  // VIEW 1: HEAVY / BULKY & SELF-ARRANGED SHIPPING CONFIG
  if (view === 'shipping') {
    return (
      <form onSubmit={handleSaveShipping} className="space-y-5">
        <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-black">Mô hình vận hành không dùng Role Shipper trên web</p>
            <p className="mt-0.5 opacity-90">
              Chủ Shop tự chọn &amp; liên hệ hãng vận chuyển (GHN, GHTK, Ahamove, SPX) hoặc gọi tài xế hỏa tốc nội thành chở hàng nặng/cồng kềnh, sau đó cập nhật mã vận đơn lên đơn hàng. Admin hỗ trợ hợp đồng giá cước, trợ giá ship và đối soát khi ĐVVC báo sai cân nặng.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-orange-500" />
            Bật / Tắt đơn vị vận chuyển hỗ trợ tại Gian hàng
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {platformCarriers.map((c) => {
              const checked = (shipCfg.enabledCarriers || []).includes(c.id);
              return (
                <label
                  key={c.id}
                  data-testid={`shop-carrier-toggle-${c.id}`}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    checked
                      ? 'border-orange-400 bg-orange-50/50 dark:bg-orange-950/25'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 opacity-75'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCarrier(c.id)}
                    className="mt-1 accent-orange-500"
                  />
                  <div className="flex-1 space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-slate-900 dark:text-white">{c.name}</strong>
                      {c.supportsExpress2H && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                          Hỏa tốc 2H
                        </span>
                      )}
                      {c.supportsBulky && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                          Hàng nặng 10–20kg
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.note}</p>
                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Cước sàn: {formatCurrency(c.baseFee)} • Phụ phí cồng kềnh: +{formatCurrency(c.perKgBulkyFee)}/kg
                      {c.subsidyAmount > 0
                        ? ` • Admin trợ giá ${formatCurrency(c.subsidyAmount)} (đơn ≥ ${formatCurrency(c.subsidyMinOrder)})`
                        : ''}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Express 2H & Heavy Cargo */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5 text-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              Giao Hỏa tốc Nội thành &amp; Hàng nặng cồng kềnh
            </h3>
            <label className="flex items-center gap-2.5 font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                data-testid="shop-express2h-toggle"
                checked={shipCfg.express2hEnabled}
                onChange={(e) => setShipCfg({ ...shipCfg, express2hEnabled: e.target.checked })}
                className="accent-orange-500"
              />
              <span>Bật giao Hỏa tốc 2H (Thức ăn tươi sống, bao cát 10–20kg, chuồng lồng)</span>
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Phí hỏa tốc (₫)
                </label>
                <input
                  type="number"
                  data-testid="shop-express2h-fee"
                  value={shipCfg.express2hFee}
                  onChange={(e) => setShipCfg({ ...shipCfg, express2hFee: Number(e.target.value) })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Ngưỡng nặng (kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={shipCfg.heavyThresholdKg}
                  onChange={(e) =>
                    setShipCfg({ ...shipCfg, heavyThresholdKg: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Phụ phí cồng kềnh
                </label>
                <input
                  type="number"
                  value={shipCfg.bulkySurcharge}
                  onChange={(e) =>
                    setShipCfg({ ...shipCfg, bulkySurcharge: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Standard Package Dimensions */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5 text-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Box className="w-4 h-4 text-sky-500" />
              Kích thước đóng gói mặc định (Tính cước &amp; In AWB)
            </h3>
            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Dài (cm)</label>
                <input
                  type="number"
                  data-testid="shop-pkg-length"
                  value={shipCfg.defaultLengthCm}
                  onChange={(e) =>
                    setShipCfg({ ...shipCfg, defaultLengthCm: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Rộng (cm)</label>
                <input
                  type="number"
                  value={shipCfg.defaultWidthCm}
                  onChange={(e) =>
                    setShipCfg({ ...shipCfg, defaultWidthCm: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Cao (cm)</label>
                <input
                  type="number"
                  value={shipCfg.defaultHeightCm}
                  onChange={(e) =>
                    setShipCfg({ ...shipCfg, defaultHeightCm: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Nặng (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={shipCfg.defaultWeightKg}
                  onChange={(e) =>
                    setShipCfg({ ...shipCfg, defaultWeightKg: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                Quy trình tự điều phối vận chuyển của Shop
              </label>
              <input
                type="text"
                value={shipCfg.selfArrangeNote}
                onChange={(e) => setShipCfg({ ...shipCfg, selfArrangeNote: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            size="md"
            icon={Save}
            data-testid="shop-shipping-save-btn"
            loading={savingShip}
          >
            Lưu cấu hình Vận chuyển &amp; Đóng gói
          </Button>
        </div>
      </form>
    );
  }

  // VIEW 2: UPCOMING AUTO-SHIP SUBSCRIPTIONS & INVENTORY PREPARATION
  if (view === 'autoship') {
    return (
      <div className="space-y-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Repeat className="w-4 h-4 text-emerald-500" />
                Dự trù tồn kho cho Đơn hàng định kỳ (Auto-ship) sắp đến hạn
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hệ thống Admin tự nhắc thanh toán và đẩy đơn định kỳ về Shop trước ngày giao{' '}
                <strong>{fulfillmentState?.slaConfig?.autoshipLeadDays || 3} ngày</strong>.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-black">
              {shopAutoships.filter((a) => a.status === 'ACTIVE').length} gói đang hoạt động
            </span>
          </div>

          {inventoryPrepSummary.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {inventoryPrepSummary.map(([name, qty]) => (
                <span
                  key={name}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200"
                >
                  Cần chuẩn bị sẵn: <strong>×{qty}</strong> {name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3" data-testid="shop-autoship-list">
          {shopAutoships.length === 0 ? (
            <div className="p-10 text-center bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs text-slate-400">
              Chưa có khách hàng đăng ký Mua định kỳ (Auto-ship) tại gian hàng này.
            </div>
          ) : (
            shopAutoships.map((sub) => (
              <div
                key={sub.id}
                data-testid={`shop-autoship-card-${sub.id}`}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-3">
                  {sub.productImage && (
                    <img
                      src={sub.productImage}
                      alt={sub.productName}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-slate-900 dark:text-white text-sm">
                        {sub.productName}
                      </strong>
                      {sub.variantLabel && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 text-[10px] font-bold">
                          {sub.variantLabel}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
                        Mỗi {sub.intervalDays} ngày • ×{sub.quantity}
                      </span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">
                      Khách: <strong>{sub.customerName}</strong> ({sub.customerPhone}) • {sub.shippingAddress}
                    </p>
                    <p className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5" />
                      Ngày giao dự kiến kế tiếp: <strong>{sub.nextDeliveryDate}</strong>
                      {sub.lastOrderId ? ` • Đã đẩy đơn gần nhất: #${sub.lastOrderId}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold shrink-0 ${
                    sub.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-700'
                      : sub.status === 'PAUSED'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {sub.status === 'ACTIVE' ? 'Đang chạy định kỳ' : sub.status === 'PAUSED' ? 'Tạm dừng' : 'Đã hủy'}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // VIEW 3: WEIGHT DISCREPANCY & COUNTER-DISPUTE ARBITRATION
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Panel A: Weight Discrepancy Reconciliation */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-sky-500" />
            Gửi Admin đối soát sai lệch cân nặng ĐVVC
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Khi ĐVVC tính cân nặng quy đổi cao hơn thực tế (bao hạt, cát mèo), gửi phiếu để Admin đối soát hoàn chênh lệch.
          </p>
        </div>

        <form onSubmit={handleSubmitWeightDispute} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              data-testid="shop-wd-order-id"
              value={wdForm.orderId}
              onChange={(e) => setWdForm({ ...wdForm, orderId: e.target.value })}
              placeholder="Mã đơn hàng (VD: ORD-8921)"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
            <input
              type="text"
              value={wdForm.carrierName}
              onChange={(e) => setWdForm({ ...wdForm, carrierName: e.target.value })}
              placeholder="Đơn vị vận chuyển"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              step="0.1"
              required
              data-testid="shop-wd-declared-kg"
              value={wdForm.declaredWeightKg}
              onChange={(e) => setWdForm({ ...wdForm, declaredWeightKg: e.target.value })}
              placeholder="Shop cân (kg)"
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
            <input
              type="number"
              step="0.1"
              required
              data-testid="shop-wd-carrier-kg"
              value={wdForm.carrierWeightKg}
              onChange={(e) => setWdForm({ ...wdForm, carrierWeightKg: e.target.value })}
              placeholder="ĐVVC báo (kg)"
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
            <input
              type="number"
              data-testid="shop-wd-extra-fee"
              value={wdForm.extraFeeVnd}
              onChange={(e) => setWdForm({ ...wdForm, extraFeeVnd: e.target.value })}
              placeholder="Phụ thu (₫)"
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
          <textarea
            rows={2}
            required
            data-testid="shop-wd-note"
            value={wdForm.shopEvidenceNote}
            onChange={(e) => setWdForm({ ...wdForm, shopEvidenceNote: e.target.value })}
            placeholder="Mô tả ảnh chụp kiện hàng trên cân điện tử..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            icon={Send}
            data-testid="shop-submit-weight-dispute-btn"
            loading={submittingWd}
          >
            Gửi Admin đối soát cân nặng
          </Button>
        </form>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2">
          {(fulfillmentState?.weightDisputes || []).map((wd) => (
            <div
              key={wd.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="font-mono">#{wd.orderId} • {wd.carrierName}</strong>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    wd.status === 'REFUNDED_TO_SHOP'
                      ? 'bg-emerald-100 text-emerald-700'
                      : wd.status === 'UPHELD_CARRIER'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {wd.status === 'REFUNDED_TO_SHOP'
                    ? 'Admin đã hoàn phụ thu'
                    : wd.status === 'UPHELD_CARRIER'
                    ? 'Giữ nguyên cước ĐVVC'
                    : 'Chờ Admin đối soát'}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                Shop khai: <strong>{wd.declaredWeightKg}kg</strong> vs ĐVVC báo: <strong>{wd.carrierWeightKg}kg</strong> (Chênh {formatCurrency(wd.extraFeeVnd)})
              </p>
              {wd.adminResolutionNote && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  Kết quả Admin: {wd.adminResolutionNote}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Panel B: Shop Counter-Dispute with Packing Video to Admin Arbitrator */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Video className="w-4 h-4 text-rose-500" />
            Khiếu nại ngược lên Trọng tài Admin (Video đóng gói)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Khi khách trả thiếu hàng, hàng đã qua sử dụng hoặc không đồng ý lý do trả hàng — gửi video đóng gói để Admin phân xử cuối cùng.
          </p>
        </div>

        <form onSubmit={handleSubmitArbitration} className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              data-testid="shop-arb-order-id"
              value={arbForm.orderId}
              onChange={(e) => setArbForm({ ...arbForm, orderId: e.target.value })}
              placeholder="Mã đơn tranh chấp (VD: ORD-8704)"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
            <input
              type="text"
              data-testid="shop-arb-packing-video"
              value={arbForm.shopPackingVideo}
              onChange={(e) => setArbForm({ ...arbForm, shopPackingVideo: e.target.value })}
              placeholder="File/Link video đóng gói của Shop"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
            />
          </div>
          <input
            type="text"
            value={arbForm.customerClaimReason}
            onChange={(e) => setArbForm({ ...arbForm, customerClaimReason: e.target.value })}
            placeholder="Lý do khách khiếu nại trả hàng..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />
          <textarea
            rows={2}
            required
            data-testid="shop-arb-counter-reason"
            value={arbForm.shopCounterReason}
            onChange={(e) => setArbForm({ ...arbForm, shopCounterReason: e.target.value })}
            placeholder="Phản biện của Shop (VD: khách trả thiếu 2 gói pate / bao hạt đã bị mở dùng)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />
          <Button
            type="submit"
            variant="danger"
            size="sm"
            icon={Send}
            data-testid="shop-submit-arbitration-btn"
            loading={submittingArb}
          >
            Gửi Trọng tài Admin phân xử
          </Button>
        </form>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2">
          {(fulfillmentState?.arbitrationCases || []).map((c) => (
            <div
              key={c.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="font-mono">#{c.orderId} • {c.customerName}</strong>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    c.status === 'RESOLVED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : c.status === 'EVIDENCE_REQUESTED'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {c.status === 'RESOLVED'
                    ? c.verdict === 'RELEASE_TO_SHOP'
                      ? 'Phán quyết: Giải ngân Shop'
                      : c.verdict === 'REFUND_CUSTOMER'
                      ? 'Phán quyết: Hoàn tiền Khách'
                      : 'Phán quyết: Chia 50/50'
                    : c.status === 'EVIDENCE_REQUESTED'
                    ? 'Admin yêu cầu bổ sung video'
                    : 'Chờ Trọng tài Admin'}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">Phản biện Shop: {c.shopCounterReason}</p>
              {c.evidenceRequestNote && c.status === 'EVIDENCE_REQUESTED' && (
                <p className="text-[11px] text-rose-600 font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {c.evidenceRequestNote}
                </p>
              )}
              {c.verdictNote && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {c.verdictNote}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ShopFulfillmentTabs;
