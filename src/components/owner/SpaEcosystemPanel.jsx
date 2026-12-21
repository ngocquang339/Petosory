import React, { useEffect, useState } from 'react';
import {
  Handshake,
  ShoppingBag,
  Package,
  Ticket,
  Wallet,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  FileText,
  PackageCheck,
  MapPin,
} from 'lucide-react';
import {
  ecosystemService,
  resolveB2BUnitPrice,
  B2B_ORDER_STATUS_META,
  CLICK_COLLECT_PURPOSES,
  CLICK_COLLECT_STATUS_META,
  LIABILITY_PARTY_META,
} from '../../services/ecosystemService';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/helpers';

export const SpaEcosystemPanel = () => {
  const [eco, setEco] = useState(() => ecosystemService.getStateSync());
  const [products, setProducts] = useState([]);
  const [subTab, setSubTab] = useState('affiliate'); // 'affiliate' | 'b2b' | 'comarketing'
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState('');

  // Affiliate Cart builder
  const [selectedProdIds, setSelectedProdIds] = useState([]);
  const [clinicalReason, setClinicalReason] = useState(
    'Bé Mochi có dấu hiệu nấm da nhẹ & rụng lông mùa nắng — khuyên dùng sữa tắm dịu nhẹ kết hợp hạt không ngũ cốc.'
  );

  // B2B restock quantities & cycle
  const [b2bQtys, setB2bQtys] = useState({});
  const [restockCycle, setRestockCycle] = useState('30');

  // Co-marketing proposal
  const [cmTitle, setCmTitle] = useState('Tắm Spa xong nhận Voucher giảm 60.000₫ tại Petosory Flagship Store');
  const [cmCode, setCmCode] = useState('SPASHOP60');
  const [cmDirection, setCmDirection] = useState('SPA_TO_SHOP');
  const [cmValue, setCmValue] = useState('60000');

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  const loadAll = async () => {
    const [ecoData, prodList] = await Promise.all([
      ecosystemService.getState(),
      productService.getProducts().catch(() => []),
    ]);
    setEco(ecoData);
    if (Array.isArray(prodList)) {
      setProducts(prodList.slice(0, 8));
      setSelectedProdIds((prev) => (prev.length > 0 ? prev : prodList.slice(0, 2).map((p) => p.id)));
    }
  };

  useEffect(() => {
    loadAll();
    const handler = () => loadAll();
    window.addEventListener('petosory:ecosystem-updated', handler);
    return () => window.removeEventListener('petosory:ecosystem-updated', handler);
  }, []);

  const toggleProduct = (pid) => {
    setSelectedProdIds((prev) =>
      prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
    );
  };

  const handleCreateAffiliateCart = async (e) => {
    e.preventDefault();
    if (selectedProdIds.length === 0) return;
    setBusy('aff');
    try {
      const res = await ecosystemService.createAffiliateCart({
        petPassportId: 'pp-mochi-1',
        petName: 'Mochi',
        clinicalReason: clinicalReason.trim(),
        items: selectedProdIds.map((id) => ({ productId: id, quantity: 1 })),
      });
      await loadAll();
      notify(
        'success',
        `Đã gửi Giỏ hàng gợi ý (${res.cart.trackingCode}) sang hồ sơ Khách hàng! Khi khách mua, ví Spa tự động nhận +${formatCurrency(res.cart.commissionAmount)} hoa hồng Affiliate.`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể tạo giỏ hàng gợi ý.');
    } finally {
      setBusy('');
    }
  };

  const handlePlaceB2BOrder = async (item) => {
    const qty = Number(b2bQtys[item.id] ?? item.tier2Qty ?? item.minOrderQty) || item.minOrderQty;
    setBusy(`b2b-${item.id}`);
    try {
      const res = await ecosystemService.createB2BOrder({
        items: [{ itemId: item.id, quantity: qty }],
        restockCycleDays: Number(restockCycle) || 0,
        note: `Nhập sỉ vật tư định kỳ ${restockCycle} ngày cho Petosory Flagship Spa`,
      });
      await loadAll();
      notify(
        'success',
        `Đã đặt đơn nhập sỉ ${res.order.id} (${qty} ${item.unitLabel} • ${formatCurrency(res.order.totalPayable)} gồm VAT 8%) gửi Shop duyệt!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể đặt đơn nhập sỉ B2B.');
    } finally {
      setBusy('');
    }
  };

  const handleProposeComkt = async (e) => {
    e.preventDefault();
    setBusy('comkt');
    try {
      await ecosystemService.proposeComarketing({
        title: cmTitle.trim(),
        direction: cmDirection,
        voucherCode: cmCode.trim().toUpperCase(),
        discountType: Number(cmValue) <= 100 ? 'percent' : 'fixed',
        discountValue: Number(cmValue) || 50000,
      });
      await loadAll();
      notify('success', 'Đã gửi đề xuất bắt tay Voucher chéo tới Shop Owner xác nhận kích hoạt!');
    } catch (err) {
      notify('error', err?.message || 'Không thể đề xuất chiến dịch voucher chéo.');
    } finally {
      setBusy('');
    }
  };

  const handleAcceptComkt = async (camp) => {
    setBusy(`acc-${camp.id}`);
    try {
      await ecosystemService.acceptComarketing(camp.id);
      await loadAll();
      notify('success', `Đã bắt tay kích hoạt Voucher chéo ${camp.voucherCode}! Khách hàng đã có thể nhận & dùng ngay.`);
    } catch (err) {
      notify('error', err?.message || 'Không thể xác nhận chiến dịch.');
    } finally {
      setBusy('');
    }
  };

  const wallet = eco.spaAffiliateWallet || { balance: 0, totalEarned: 0, ledger: [] };
  const affCarts = eco.affiliateCarts || [];
  const b2bCatalog = eco.b2bCatalog || [];
  const b2bOrders = eco.b2bOrders || [];
  const spaVer = (eco.b2bVerifications || []).find((v) => v.accountId === 'spa-acct-1');
  const campaigns = eco.comarketingCampaigns || [];
  const clickCollectParcels = eco.clickCollectParcels || [];

  const handleSpaParcelAction = async (parcel, action) => {
    setBusy(`spa-cc-${action}-${parcel.id}`);
    try {
      const noteMap = {
        RECEIVE_PROXY: `Lễ tân Spa xác nhận nhận hộ nguyên vẹn kiện ${parcel.parcelCode} (Lịch ${parcel.bookingCode} • Bé ${parcel.petName})`,
        USE_FOR_BOARDING: `Đã mở dùng đúng thức ăn/đồ chơi riêng trong kiện ${parcel.parcelCode} cho bé ${parcel.petName} trong ca lưu trú`,
        HANDOVER_TO_CUSTOMER: `Đã bàn giao tận tay kiện ${parcel.parcelCode} cùng bé ${parcel.petName} cho khách lúc đón bé`,
      };
      await ecosystemService.spaActionClickCollect(parcel.id, {
        action,
        note: noteMap[action],
      });
      await loadAll();
      notify('success', noteMap[action]);
    } catch (err) {
      notify('error', err?.message || 'Không thể cập nhật trạng thái kiện hàng nhận hộ.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {toast && (
        <div
          data-testid="spa-eco-toast"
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

      {/* Header & Sub-Tabs */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Handshake className="w-5 h-5 text-purple-600" />
            Liên kết chéo Hệ sinh thái Shop ↔ Spa (Affiliate • Nhập sỉ B2B • Co-marketing)
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            Gợi ý giỏ sản phẩm nhận hoa hồng Affiliate {Math.round((eco.config?.affiliateCommissionRate || 0.08) * 100)}% • Nhập sỉ vật tư tiêu hao giá đối tác • Bắt tay tạo Voucher chéo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'affiliate', label: `1. Giỏ gợi ý Affiliate (${affCarts.length})`, icon: ShoppingBag, testId: 'spa-eco-sub-affiliate' },
            { id: 'b2b', label: `2. Nhập sỉ B2B (${b2bOrders.length})`, icon: Package, testId: 'spa-eco-sub-b2b' },
            { id: 'comarketing', label: `3. Voucher Chéo (${campaigns.length})`, icon: Ticket, testId: 'spa-eco-sub-comkt' },
            { id: 'click_collect', label: `4. Nhận hộ & Lưu trú (${clickCollectParcels.length})`, icon: PackageCheck, testId: 'spa-eco-sub-click-collect' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={t.testId}
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== SUB-TAB 1: SPA-TO-SHOP AFFILIATE ==================== */}
      {subTab === 'affiliate' && (
        <div className="space-y-5">
          {/* Spa Affiliate Wallet Strip */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-300 dark:border-emerald-700 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase">
                  Ví Hoa hồng Affiliate Spa-to-Shop ({Math.round((eco.config?.affiliateCommissionRate || 0.08) * 100)}% / đơn gợi ý)
                </p>
                <p
                  data-testid="spa-aff-wallet-balance"
                  className="text-xl font-black text-emerald-700 dark:text-emerald-200 tabular-nums"
                >
                  {formatCurrency(wallet.balance)}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              Admin tự động tracking &amp; trích hoa hồng khi khách bấm mua thẳng từ Giỏ gợi ý của Spa.
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateAffiliateCart}
              className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-purple-600" />
                Tạo nhanh "Giỏ hàng gợi ý" sản phẩm Shop gửi Khách (Bé Mochi)
              </h3>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nhận định tình trạng bé / Lý do tư vấn sản phẩm
                </label>
                <textarea
                  rows={2}
                  required
                  data-testid="spa-aff-reason"
                  value={clinicalReason}
                  onChange={(e) => setClinicalReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Chọn sản phẩm đang bán trên sàn ({selectedProdIds.length} đã chọn):
                </label>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {products.map((p) => {
                    const checked = selectedProdIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer ${
                          checked
                            ? 'border-purple-500 bg-purple-50 dark:bg-purple-950/30'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            data-testid={`spa-aff-prod-${p.id}`}
                            checked={checked}
                            onChange={() => toggleProduct(p.id)}
                            className="rounded text-purple-600"
                          />
                          <span className="font-bold text-slate-800 dark:text-white truncate">{p.name}</span>
                        </span>
                        <strong className="text-orange-600 shrink-0">{formatCurrency(p.price || 0)}</strong>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                data-testid="spa-aff-submit-btn"
                disabled={busy === 'aff' || selectedProdIds.length === 0}
                className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
              >
                Gửi Giỏ hàng gợi ý gắn Tracking Affiliate cho Khách
              </button>
            </form>

            {/* Sent Affiliate Carts */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Giỏ gợi ý đã gửi &amp; Hoa hồng Affiliate ({affCarts.length})
              </h3>
              {affCarts.length === 0 ? (
                <p className="text-slate-400 py-8 text-center">Chưa có giỏ hàng gợi ý nào.</p>
              ) : (
                affCarts.map((c) => (
                  <div
                    key={c.id}
                    data-testid={`spa-aff-cart-row-${c.id}`}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-black text-purple-700 dark:text-purple-300">
                        {c.trackingCode} • Bé {c.petName} ({c.customerName})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          c.status === 'PURCHASED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.status === 'PURCHASED' ? `✓ Đã mua (${c.linkedOrderId})` : 'Chờ khách đặt mua'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">"{c.clinicalReason}"</p>
                    <p className="text-[11px]">
                      Giá trị giỏ: <strong>{formatCurrency(c.subtotal)}</strong> → Hoa hồng Spa ({Math.round(c.commissionRate * 100)}%):{' '}
                      <strong className="text-emerald-600">+{formatCurrency(c.commissionAmount)}</strong>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: B2B WHOLESALE CONSUMABLES ==================== */}
      {subTab === 'b2b' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-bold text-sky-900 dark:text-sky-200">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                Tư cách tài khoản nhập sỉ B2B (Admin xác minh):{' '}
                <strong data-testid="spa-b2b-ver-status" className={spaVer?.status === 'VERIFIED' ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600'}>
                  {spaVer?.status || 'PENDING'}
                </strong>{' '}
                • Phí sàn B2B ưu đãi: <strong>{((eco.config?.b2bPlatformFeeRate || 0.025) * 100).toFixed(1)}%</strong> (thấp hơn bán lẻ 8%)
              </span>
            </div>
            <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
              <span>Chu kỳ nhập định kỳ:</span>
              <select
                data-testid="spa-b2b-cycle"
                value={restockCycle}
                onChange={(e) => setRestockCycle(e.target.value)}
                className="rounded-lg border border-sky-300 bg-white dark:bg-slate-900 px-2.5 py-1 font-bold"
              >
                <option value="0">Mua 1 lần</option>
                <option value="14">Định kỳ mỗi 14 ngày</option>
                <option value="30">Định kỳ mỗi 30 ngày</option>
              </select>
            </label>
          </div>

          {/* Exclusive Wholesale Catalog */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {b2bCatalog.map((item) => {
              const qty = Number(b2bQtys[item.id] ?? item.tier2Qty ?? item.minOrderQty) || item.minOrderQty;
              const unitP = resolveB2BUnitPrice(item, qty);
              return (
                <div
                  key={item.id}
                  data-testid={`spa-b2b-item-${item.id}`}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col justify-between gap-3 shadow-xs"
                >
                  <div className="space-y-2">
                    {item.image && (
                      <img src={item.image} alt={item.name} className="w-full h-28 object-cover rounded-xl border border-slate-100" />
                    )}
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-mono font-bold text-sky-700 bg-sky-100 px-2 py-0.5 rounded">{item.sku}</span>
                      <span className="font-bold text-slate-500">MOQ ≥ {item.minOrderQty} {item.unitLabel}</span>
                    </div>
                    <h4 className="font-black text-slate-900 dark:text-white text-sm">{item.name}</h4>
                    <div className="space-y-0.5 text-[11px]">
                      <p className="text-slate-400 line-through">Giá bán lẻ: {formatCurrency(item.retailPrice)}</p>
                      <p className="font-black text-emerald-600">
                        Giá sỉ Spa: {formatCurrency(item.wholesalePrice)} / {item.unitLabel}
                      </p>
                      <p className="text-purple-700 dark:text-purple-300 font-bold">
                        Mua ≥ {item.tier2Qty} {item.unitLabel}: chỉ còn {formatCurrency(item.tier2Price)}!
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center gap-2">
                    <input
                      type="number"
                      min={item.minOrderQty}
                      data-testid={`spa-b2b-qty-${item.id}`}
                      value={qty}
                      onChange={(e) => setB2bQtys((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      className="w-16 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-center font-black"
                    />
                    <button
                      type="button"
                      data-testid={`spa-b2b-buy-${item.id}`}
                      disabled={busy === `b2b-${item.id}`}
                      onClick={() => handlePlaceB2BOrder(item)}
                      className="flex-1 py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      Đặt sỉ ({formatCurrency(unitP * qty)})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* B2B Order History */}
          {b2bOrders.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-2.5 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Đơn nhập sỉ vật tư của Spa ({b2bOrders.length})
              </h3>
              {b2bOrders.map((o) => {
                const st = B2B_ORDER_STATUS_META[o.status] || B2B_ORDER_STATUS_META.PENDING_SHOP;
                return (
                  <div
                    key={o.id}
                    data-testid={`spa-b2b-order-${o.id}`}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-black text-slate-900 dark:text-white">
                        {o.id} • {o.items.map((it) => `${it.name} (x${it.quantity})`).join(', ')}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Tiền hàng sỉ: {formatCurrency(o.subtotal)} + VAT 8% ({formatCurrency(o.vatAmount)}) ={' '}
                        <strong className="text-orange-600">{formatCurrency(o.totalPayable)}</strong>
                        {o.restockCycleDays > 0 && ` • Nhập định kỳ ${o.restockCycleDays} ngày`}
                      </p>
                      {o.invoiceCode && (
                        <p className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 mt-0.5">
                          <FileText className="w-3 h-3" />
                          Hóa đơn GTGT B2B Admin đã xuất: {o.invoiceCode} ({o.invoiceIssuedAt})
                        </p>
                      )}
                    </div>
                    <span className={`px-2.5 py-1 rounded-full border text-[10.5px] font-black ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 3: CO-MARKETING CROSS VOUCHERS ==================== */}
      {subTab === 'comarketing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleProposeComkt}
            className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Đề xuất bắt tay tạo Voucher chéo với Shop đối tác
            </h3>
            <select
              value={cmDirection}
              onChange={(e) => setCmDirection(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            >
              <option value="SPA_TO_SHOP">Đi Spa xong → Tặng Voucher mua hàng tại Shop</option>
              <option value="SHOP_TO_SPA">Mua đơn tại Shop → Tặng Voucher tắm tại Spa</option>
            </select>
            <input
              type="text"
              required
              data-testid="spa-comkt-title"
              value={cmTitle}
              onChange={(e) => setCmTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                data-testid="spa-comkt-code"
                value={cmCode}
                onChange={(e) => setCmCode(e.target.value)}
                placeholder="Mã Voucher"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-mono font-black uppercase"
              />
              <input
                type="number"
                required
                data-testid="spa-comkt-value"
                value={cmValue}
                onChange={(e) => setCmValue(e.target.value)}
                placeholder="Giá trị giảm (₫ hoặc %)"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              />
            </div>
            <button
              type="submit"
              data-testid="spa-comkt-submit-btn"
              disabled={busy === 'comkt'}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer"
            >
              Gửi đề xuất bắt tay sang Shop Owner
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Chiến dịch Voucher Chéo Shop ↔ Spa ({campaigns.length})
            </h3>
            {campaigns.map((c) => (
              <div
                key={c.id}
                data-testid={`spa-comkt-row-${c.id}`}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-black text-slate-900 dark:text-white">
                    [{c.direction}] {c.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Mã: <strong className="font-mono text-orange-600">{c.voucherCode}</strong> • Đã nhận:{' '}
                    <strong>{c.claimedByUsers?.length || 0}</strong> • Đã dùng: <strong>{c.redeemedCount || 0}</strong> • GMV kéo chéo:{' '}
                    <strong className="text-emerald-600">{formatCurrency(c.attributedGmv || 0)}</strong>
                  </p>
                </div>
                {c.status === 'PROPOSED' && c.initiatorRole === 'shop_owner' ? (
                  <button
                    type="button"
                    data-testid={`spa-comkt-accept-${c.id}`}
                    disabled={busy === `acc-${c.id}`}
                    onClick={() => handleAcceptComkt(c)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                  >
                    ✓ Đồng ý bắt tay kích hoạt
                  </button>
                ) : (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-black ${
                      c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {c.status === 'ACTIVE' ? 'Đang chạy' : 'Chờ Shop xác nhận'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {/* ==================== SUB-TAB 4: CLICK & COLLECT PROXY RECEIPT & BOARDING SUPPLIES ==================== */}
      {subTab === 'click_collect' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <PackageCheck className="w-4 h-4 text-purple-600" />
              Quầy Nhận hộ hàng Click &amp; Collect &amp; Đồ ăn/Đồ chơi riêng gửi kèm lưu trú ({clickCollectParcels.length})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Kiểm tra tem <strong>Mã lịch hẹn &amp; Tên bé</strong> trước khi bấm Xác nhận nhận hộ (trách nhiệm bảo quản sẽ chuyển từ Shop → Spa). Dùng đúng đồ ăn riêng nếu bé đang lưu trú khách sạn, và bàn giao tận tay khi khách đến đón bé.
            </p>
          </div>

          {clickCollectParcels.length === 0 ? (
            <p className="text-slate-400 py-8 text-center">
              Chưa có kiện hàng Click &amp; Collect hoặc đồ gửi kèm lưu trú nào gửi tới chi nhánh Spa.
            </p>
          ) : (
            clickCollectParcels.map((p) => {
              const st = CLICK_COLLECT_STATUS_META[p.status] || CLICK_COLLECT_STATUS_META.ORDER_PLACED;
              const purposeMeta = CLICK_COLLECT_PURPOSES.find((x) => x.id === p.purpose);
              const liabMeta = p.adminLiabilityParty ? LIABILITY_PARTY_META[p.adminLiabilityParty] : null;
              return (
                <div
                  key={p.id}
                  data-testid={`spa-cc-row-${p.id}`}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-purple-200">
                        {p.parcelCode}
                      </span>
                      <span className="font-black text-slate-900 dark:text-white">
                        Lịch {p.bookingCode} • Bé {p.petName} (Khách: {p.customerName})
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black">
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
                      Đơn {p.orderId} từ {p.shopName}: {p.items.map((it) => `${it.name} (x${it.quantity})`).join(', ')} • Trách nhiệm hiện tại:{' '}
                      <strong data-testid={`spa-cc-custodian-${p.id}`} className="font-mono text-purple-700 dark:text-purple-300">
                        {p.currentCustodian}
                      </strong>
                    </span>
                  </p>

                  {p.shopDispatchNote && (
                    <p className="text-[11px] text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/30 px-3 py-1.5 rounded-lg">
                      Tem giao Shop ({p.shopDispatchedAt}): {p.shopDispatchNote}
                    </p>
                  )}

                  {liabMeta && (
                    <p className={`px-3 py-1.5 rounded-lg font-bold ${liabMeta.cls}`}>
                      {liabMeta.label} — {p.adminResolutionNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {p.status === 'ORDER_PLACED' && (
                      <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800 font-bold">
                        Đang chờ Shop dán tem &amp; giao kiện tới Chi nhánh Spa
                      </span>
                    )}
                    {p.status === 'SHOP_DISPATCHED_TO_SPA' && (
                      <button
                        type="button"
                        data-testid={`spa-cc-receive-${p.id}`}
                        disabled={busy === `spa-cc-RECEIVE_PROXY-${p.id}`}
                        onClick={() => handleSpaParcelAction(p, 'RECEIVE_PROXY')}
                        className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        ✓ Xác nhận nhận hộ kiện hàng (Chuyển trách nhiệm Shop → Spa)
                      </button>
                    )}
                    {p.status === 'SPA_RECEIVED_PROXY' && p.purpose === 'USE_FOR_BOARDING' && (
                      <button
                        type="button"
                        data-testid={`spa-cc-use-${p.id}`}
                        disabled={busy === `spa-cc-USE_FOR_BOARDING-${p.id}`}
                        onClick={() => handleSpaParcelAction(p, 'USE_FOR_BOARDING')}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        ✓ Xác nhận đã dùng đúng đồ riêng cho bé lưu trú
                      </button>
                    )}
                    {(p.status === 'SPA_RECEIVED_PROXY' || p.status === 'SPA_USED_FOR_BOARDING') && (
                      <button
                        type="button"
                        data-testid={`spa-cc-handover-${p.id}`}
                        disabled={busy === `spa-cc-HANDOVER_TO_CUSTOMER-${p.id}`}
                        onClick={() => handleSpaParcelAction(p, 'HANDOVER_TO_CUSTOMER')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        ✓ Bàn giao tận tay khi Khách đón bé
                      </button>
                    )}
                    {p.status === 'HANDED_TO_CUSTOMER' && (
                      <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 font-black">
                        ✓ Đã bàn giao tận tay lúc {p.spaHandedOverAt}
                        {p.customerConfirmedHandover ? ' • Khách đã xác nhận nhận đủ' : ' • Chờ khách xác nhận'}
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

export default SpaEcosystemPanel;
