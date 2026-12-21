import React, { useEffect, useState } from 'react';
import {
  Handshake,
  Package,
  Ticket,
  ShoppingBag,
  CheckCircle2,
  AlertTriangle,
  Lock,
  PlusCircle,
  Truck,
  MapPin,
} from 'lucide-react';
import {
  ecosystemService,
  B2B_ORDER_STATUS_META,
  CLICK_COLLECT_PURPOSES,
  CLICK_COLLECT_STATUS_META,
  LIABILITY_PARTY_META,
} from '../../services/ecosystemService';
import { formatCurrency } from '../../utils/helpers';

export const ShopEcosystemPanel = () => {
  const [eco, setEco] = useState(() => ecosystemService.getStateSync());
  const [subTab, setSubTab] = useState('b2b'); // 'b2b' | 'comarketing' | 'affiliate'
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState('');

  // New B2B Wholesale item form
  const [name, setName] = useState('');
  const [unitLabel, setUnitLabel] = useState('Bao 15kg');
  const [retailPrice, setRetailPrice] = useState('950000');
  const [wholesalePrice, setWholesalePrice] = useState('720000');
  const [minOrderQty, setMinOrderQty] = useState('2');
  const [tier2Qty, setTier2Qty] = useState('5');
  const [tier2Price, setTier2Price] = useState('660000');

  // Co-marketing proposal from Shop -> Spa
  const [cmTitle, setCmTitle] = useState('Mua đơn Shop từ 300.000₫ → Tặng mã giảm 20% tắm Spa đối tác');
  const [cmCode, setCmCode] = useState('SHOPTOSPA20');
  const [cmValue, setCmValue] = useState('20');

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const loadEco = async () => {
    const data = await ecosystemService.getState();
    setEco(data);
  };

  useEffect(() => {
    loadEco();
    const handler = () => loadEco();
    window.addEventListener('petosory:ecosystem-updated', handler);
    return () => window.removeEventListener('petosory:ecosystem-updated', handler);
  }, []);

  const handleCreateB2BItem = async (e) => {
    e.preventDefault();
    if (name.trim().length < 4) return;
    setBusy('create-b2b');
    try {
      await ecosystemService.upsertB2BItem({
        name: name.trim(),
        unitLabel: unitLabel.trim(),
        retailPrice: Number(retailPrice),
        wholesalePrice: Number(wholesalePrice),
        minOrderQty: Number(minOrderQty),
        tier2Qty: Number(tier2Qty),
        tier2Price: Number(tier2Price),
      });
      setName('');
      await loadEco();
      notify('success', 'Đã niêm yết vật tư sỉ B2B (chỉ hiển thị độc quyền cho tài khoản đối tác Spa Owner)!');
    } catch (err) {
      notify('error', err?.message || 'Không thể thêm bảng giá sỉ.');
    } finally {
      setBusy('');
    }
  };

  const handleUpdateB2BStatus = async (orderId, status) => {
    setBusy(`ord-${orderId}`);
    try {
      await ecosystemService.updateB2BOrderStatus(orderId, { status });
      await loadEco();
      notify('success', `Đã cập nhật đơn nhập sỉ ${orderId} sang trạng thái ${status}!`);
    } catch (err) {
      notify('error', err?.message || 'Không thể cập nhật trạng thái đơn sỉ.');
    } finally {
      setBusy('');
    }
  };

  const handleProposeShopToSpa = async (e) => {
    e.preventDefault();
    setBusy('comkt');
    try {
      await ecosystemService.proposeComarketing({
        title: cmTitle.trim(),
        direction: 'SHOP_TO_SPA',
        voucherCode: cmCode.trim().toUpperCase(),
        discountType: Number(cmValue) <= 100 ? 'percent' : 'fixed',
        discountValue: Number(cmValue) || 20,
        minTriggerAmount: 300000,
        minRedeemAmount: 150000,
      });
      await loadEco();
      notify('success', 'Đã gửi đề xuất Voucher chéo SHOP → SPA sang Chủ Spa bắt tay kích hoạt!');
    } catch (err) {
      notify('error', err?.message || 'Không thể tạo đề xuất.');
    } finally {
      setBusy('');
    }
  };

  const handleAcceptComkt = async (camp) => {
    setBusy(`acc-${camp.id}`);
    try {
      await ecosystemService.acceptComarketing(camp.id);
      await loadEco();
      notify('success', `Đã bắt tay kích hoạt Voucher chéo ${camp.voucherCode} cùng Spa!`);
    } catch (err) {
      notify('error', err?.message || 'Không thể bắt tay chiến dịch.');
    } finally {
      setBusy('');
    }
  };

  const b2bCatalog = eco.b2bCatalog || [];
  const b2bOrders = eco.b2bOrders || [];
  const campaigns = eco.comarketingCampaigns || [];
  const affCarts = eco.affiliateCarts || [];
  const clickCollectParcels = eco.clickCollectParcels || [];

  const handleShopDispatchClickCollect = async (parcel) => {
    setBusy(`cc-dispatch-${parcel.id}`);
    try {
      await ecosystemService.shopDispatchClickCollect(parcel.id, {
        note: `Shop đã đóng gói & dán tem mã lịch ${parcel.bookingCode} + tên bé ${parcel.petName}, giao thẳng tới ${parcel.spaName} (${parcel.spaBranchAddress})`,
      });
      await loadEco();
      notify(
        'success',
        `Đã xác nhận giao kiện ${parcel.parcelCode} (Tem lịch ${parcel.bookingCode} • Bé ${parcel.petName}) tới ${parcel.spaName}!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể cập nhật trạng thái giao tới Spa.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {toast && (
        <div
          data-testid="shop-eco-toast"
          className={`p-3.5 rounded-2xl border font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Handshake className="w-5 h-5 text-orange-500" />
            Hệ sinh thái Liên kết Spa Owner (Bán sỉ B2B • Voucher Chéo • Đơn Affiliate)
          </h2>
          <p className="text-slate-500 mt-0.5">
            Phí sàn B2B ưu đãi chỉ <strong>{((eco.config?.b2bPlatformFeeRate || 0.025) * 100).toFixed(1)}%</strong> • Kéo khách chéo từ Spa sang Shop
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'b2b', label: `1. Bán sỉ B2B cho Spa (${b2bOrders.length} đơn)`, icon: Package, testId: 'shop-eco-sub-b2b' },
            { id: 'comarketing', label: `2. Voucher Chéo (${campaigns.length})`, icon: Ticket, testId: 'shop-eco-sub-comkt' },
            { id: 'affiliate', label: `3. Đơn từ Giỏ gợi ý Spa (${affCarts.length})`, icon: ShoppingBag, testId: 'shop-eco-sub-affiliate' },
            { id: 'click_collect', label: `4. Giao hàng tới Spa (${clickCollectParcels.length})`, icon: Truck, testId: 'shop-eco-sub-click-collect' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={t.testId}
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== SUB-TAB 1: B2B WHOLESALE ==================== */}
      {subTab === 'b2b' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Add B2B Wholesale Catalog Item */}
            <form
              onSubmit={handleCreateB2BItem}
              className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-orange-500" />
                Thiết lập Bảng giá sỉ B2B (Chỉ hiển thị cho Spa Owner)
              </h3>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <Lock className="w-3 h-3 text-sky-600 shrink-0" />
                Khách hàng mua lẻ không thể xem danh mục hay mức chiết khấu sỉ này.
              </p>
              <input
                type="text"
                required
                data-testid="shop-b2b-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Hạt dự phòng cho khách sạn chó Royal Canin (Bao 15kg)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="Đơn vị (Can 5L / Bao 15kg)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
                <input
                  type="number"
                  value={retailPrice}
                  onChange={(e) => setRetailPrice(e.target.value)}
                  placeholder="Giá bán lẻ (₫)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  data-testid="shop-b2b-wholesale"
                  value={wholesalePrice}
                  onChange={(e) => setWholesalePrice(e.target.value)}
                  placeholder="Giá sỉ MOQ (₫)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold text-emerald-600"
                />
                <input
                  type="number"
                  min="1"
                  value={minOrderQty}
                  onChange={(e) => setMinOrderQty(e.target.value)}
                  placeholder="SL tối thiểu (MOQ)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={tier2Qty}
                  onChange={(e) => setTier2Qty(e.target.value)}
                  placeholder="Mốc chiết khấu bậc 2 (SL)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
                <input
                  type="number"
                  value={tier2Price}
                  onChange={(e) => setTier2Price(e.target.value)}
                  placeholder="Giá sỉ bậc 2 (₫)"
                  className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold text-purple-600"
                />
              </div>
              <button
                type="submit"
                data-testid="shop-b2b-create-btn"
                disabled={busy === 'create-b2b'}
                className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer"
              >
                + Niêm yết Vật tư sỉ cho Spa ({b2bCatalog.length} SKU đang mở)
              </button>
            </form>

            {/* Incoming B2B Orders from Spas */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Đơn nhập sỉ B2B từ Đối tác Spa ({b2bOrders.length})
              </h3>
              {b2bOrders.length === 0 ? (
                <p className="text-slate-400 py-8 text-center">Chưa có đơn nhập sỉ nào từ Spa.</p>
              ) : (
                b2bOrders.map((o) => {
                  const st = B2B_ORDER_STATUS_META[o.status] || B2B_ORDER_STATUS_META.PENDING_SHOP;
                  return (
                    <div
                      key={o.id}
                      data-testid={`shop-b2b-order-${o.id}`}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-black text-slate-900 dark:text-white">
                          {o.id} • {o.spaName}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {o.items.map((it) => `${it.name} (x${it.quantity} @ ${formatCurrency(it.unitPrice)})`).join('; ')}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px]">
                          Tổng hàng: <strong>{formatCurrency(o.subtotal)}</strong> • Phí sàn B2B ({(o.b2bFeeRate * 100).toFixed(1)}%):{' '}
                          <strong>-{formatCurrency(o.b2bPlatformFee)}</strong> → Shop thực nhận:{' '}
                          <strong className="text-emerald-600">{formatCurrency(o.netPayoutToShop)}</strong>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {o.status === 'PENDING_SHOP' && (
                            <button
                              type="button"
                              data-testid={`shop-b2b-approve-${o.id}`}
                              disabled={busy === `ord-${o.id}`}
                              onClick={() => handleUpdateB2BStatus(o.id, 'APPROVED')}
                              className="px-3 py-1 rounded-lg bg-sky-600 text-white font-extrabold cursor-pointer"
                            >
                              ✓ Duyệt đơn sỉ
                            </button>
                          )}
                          {o.status === 'APPROVED' && (
                            <button
                              type="button"
                              data-testid={`shop-b2b-ship-${o.id}`}
                              disabled={busy === `ord-${o.id}`}
                              onClick={() => handleUpdateB2BStatus(o.id, 'SHIPPING')}
                              className="px-3 py-1 rounded-lg bg-purple-600 text-white font-extrabold cursor-pointer"
                            >
                              Giao vật tư tới Spa
                            </button>
                          )}
                          {o.status === 'SHIPPING' && (
                            <button
                              type="button"
                              data-testid={`shop-b2b-deliver-${o.id}`}
                              disabled={busy === `ord-${o.id}`}
                              onClick={() => handleUpdateB2BStatus(o.id, 'DELIVERED')}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-extrabold cursor-pointer"
                            >
                              ✓ Hoàn tất giao sỉ
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: CO-MARKETING VOUCHER ==================== */}
      {subTab === 'comarketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleProposeShopToSpa}
            className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Đề xuất Voucher chéo: Mua Shop → Giảm giá tắm Spa
            </h3>
            <input
              type="text"
              required
              data-testid="shop-comkt-title"
              value={cmTitle}
              onChange={(e) => setCmTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                data-testid="shop-comkt-code"
                value={cmCode}
                onChange={(e) => setCmCode(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-mono font-black uppercase"
              />
              <input
                type="number"
                required
                data-testid="shop-comkt-value"
                value={cmValue}
                onChange={(e) => setCmValue(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              />
            </div>
            <button
              type="submit"
              data-testid="shop-comkt-submit-btn"
              disabled={busy === 'comkt'}
              className="w-full py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer"
            >
              Gửi đề xuất sang Spa Owner bắt tay
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Chiến dịch Co-marketing Shop ↔ Spa ({campaigns.length})
            </h3>
            {campaigns.map((c) => (
              <div
                key={c.id}
                data-testid={`shop-comkt-row-${c.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-black text-slate-900 dark:text-white">
                    [{c.direction}] {c.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Mã: <strong className="font-mono text-orange-600">{c.voucherCode}</strong> • Đã nhận: {c.claimedByUsers?.length || 0} • Đã dùng: {c.redeemedCount || 0}
                  </p>
                </div>
                {c.status === 'PROPOSED' && c.initiatorRole === 'spa_owner' ? (
                  <button
                    type="button"
                    data-testid={`shop-comkt-accept-${c.id}`}
                    disabled={busy === `acc-${c.id}`}
                    onClick={() => handleAcceptComkt(c)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                  >
                    ✓ Đồng ý bắt tay kích hoạt
                  </button>
                ) : (
                  <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-black ${c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                    {c.status === 'ACTIVE' ? 'Đang chạy' : 'Chờ Spa xác nhận'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: AFFILIATE ORDERS FROM SPA ==================== */}
      {subTab === 'affiliate' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">
            Đơn hàng phát sinh từ Giỏ gợi ý Spa (Spa-to-Shop Affiliate) ({affCarts.length})
          </h3>
          {affCarts.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">Chưa có giỏ gợi ý nào từ Spa đối tác.</p>
          ) : (
            affCarts.map((c) => (
              <div
                key={c.id}
                data-testid={`shop-aff-row-${c.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-black text-slate-900 dark:text-white">
                    {c.trackingCode} • Nguồn: {c.spaName} → Khách: {c.customerName} (Bé {c.petName})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Sản phẩm: {c.items.map((it) => `${it.name} (x${it.quantity})`).join(', ')} • Tổng:{' '}
                    <strong className="text-orange-600">{formatCurrency(c.subtotal)}</strong>
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-black ${c.status === 'PURCHASED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                  {c.status === 'PURCHASED' ? `✓ Đã tạo đơn ${c.linkedOrderId} (Đóng gói trong tab Đơn hàng)` : 'Đang chờ khách bấm mua'}
                </span>
              </div>
            ))
          )}
        </div>
      )}
      {/* ==================== SUB-TAB 4: CLICK & COLLECT DISPATCH TO SPA ==================== */}
      {subTab === 'click_collect' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-sky-600" />
              Đơn Click &amp; Collect / Gửi đồ lưu trú giao thẳng tới Chi nhánh Spa ({clickCollectParcels.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Bắt buộc dán tem ghi rõ <strong>Mã lịch hẹn &amp; Tên thú cưng</strong> khi giao kiện hàng đến đúng địa chỉ chi nhánh Spa. Sau khi Spa bấm Xác nhận nhận hộ, trách nhiệm bảo quản chuyển sang Spa.
            </p>
          </div>

          {clickCollectParcels.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">
              Chưa có đơn hàng nào yêu cầu giao thẳng tới Chi nhánh Spa.
            </p>
          ) : (
            clickCollectParcels.map((p) => {
              const st = CLICK_COLLECT_STATUS_META[p.status] || CLICK_COLLECT_STATUS_META.ORDER_PLACED;
              const purposeMeta = CLICK_COLLECT_PURPOSES.find((x) => x.id === p.purpose);
              const liabMeta = p.adminLiabilityParty ? LIABILITY_PARTY_META[p.adminLiabilityParty] : null;
              return (
                <div
                  key={p.id}
                  data-testid={`shop-cc-row-${p.id}`}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-sky-700 dark:text-sky-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-sky-200">
                        {p.parcelCode}
                      </span>
                      <span className="font-black text-slate-900 dark:text-white">
                        Đơn {p.orderId} • Tem lịch: {p.bookingCode} • Bé {p.petName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">
                        {purposeMeta?.shortLabel || p.purpose}
                      </span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span>
                      Giao đến chi nhánh: <strong>{p.spaName}</strong> — {p.spaBranchAddress} (Khách: {p.customerName})
                    </span>
                  </p>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Sản phẩm: {p.items.map((it) => `${it.name} (x${it.quantity})`).join(', ')} • Tổng:{' '}
                    <strong className="text-orange-600">{formatCurrency(p.subtotal)}</strong> • Bên đang chịu trách nhiệm:{' '}
                    <strong className="font-mono text-purple-700 dark:text-purple-300">{p.currentCustodian}</strong>
                  </p>

                  {liabMeta && (
                    <p className={`px-2.5 py-1.5 rounded-lg font-bold ${liabMeta.cls}`}>
                      {liabMeta.label} — {p.adminResolutionNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {p.status === 'ORDER_PLACED' ? (
                      <button
                        type="button"
                        data-testid={`shop-cc-dispatch-${p.id}`}
                        disabled={busy === `cc-dispatch-${p.id}`}
                        onClick={() => handleShopDispatchClickCollect(p)}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        ✓ Dán tem mã lịch &amp; Giao kiện tới Chi nhánh Spa
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        ✓ Shop đã xuất kiện lúc {p.shopDispatchedAt || p.updatedAt}: {p.shopDispatchNote}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default ShopEcosystemPanel;
