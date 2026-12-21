import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Handshake,
  ShoppingBag,
  Ticket,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  PackageCheck,
  MapPin,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import {
  ecosystemService,
  CLICK_COLLECT_PURPOSES,
  CLICK_COLLECT_STATUS_META,
  LIABILITY_PARTY_META,
} from '../../services/ecosystemService';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/helpers';

const DEFAULT_SPA_BRANCHES = [
  {
    id: 'real-pethealth-tqd',
    name: 'Bệnh viện Thú y PetHealth – 55 Trần Quang Diệu',
    address: '55 Trần Quang Diệu, Ô Chợ Dừa, Đống Đa, Hà Nội',
  },
  {
    id: 'real-2vet-caug',
    name: 'Hệ thống Thú y 2Vet – 335 Kim Mã',
    address: '335 Kim Mã, Ngọc Khánh, Ba Đình, Hà Nội',
  },
];

export const CustomerEcosystemHub = ({ onToast }) => {
  const [eco, setEco] = useState(() => ecosystemService.getStateSync());
  const [products, setProducts] = useState([]);
  const [busy, setBusy] = useState('');

  // Quick Click & Collect / Boarding Supply parcel form
  const [ccProdId, setCcProdId] = useState('');
  const [ccQty, setCcQty] = useState('1');
  const [ccSpaId, setCcSpaId] = useState(DEFAULT_SPA_BRANCHES[0].id);
  const [ccPurpose, setCcPurpose] = useState('USE_FOR_BOARDING');
  const [ccBookingCode, setCcBookingCode] = useState('SPA-0001');
  const [ccPetName, setCcPetName] = useState('Mochi');

  const loadEco = async () => {
    const [data, prodList] = await Promise.all([
      ecosystemService.getState(),
      productService.getProducts().catch(() => []),
    ]);
    setEco(data);
    if (Array.isArray(prodList) && prodList.length > 0) {
      setProducts(prodList.slice(0, 8));
      setCcProdId((prev) => prev || prodList[0].id);
    }
  };

  useEffect(() => {
    loadEco();
    const onUpd = () => loadEco();
    window.addEventListener('petosory:ecosystem-updated', onUpd);
    return () => window.removeEventListener('petosory:ecosystem-updated', onUpd);
  }, []);

  const affCarts = eco.affiliateCarts || [];
  const campaigns = eco.comarketingCampaigns || [];
  const clickCollectParcels = eco.clickCollectParcels || [];

  const handleCreateClickCollect = async (e) => {
    e.preventDefault();
    const selectedProd = products.find((p) => p.id === ccProdId) || products[0];
    if (!selectedProd) return;
    const spa = DEFAULT_SPA_BRANCHES.find((s) => s.id === ccSpaId) || DEFAULT_SPA_BRANCHES[0];
    setBusy('create-cc');
    try {
      const res = await ecosystemService.createClickCollectParcel({
        items: [
          {
            productId: selectedProd.id,
            name: selectedProd.name,
            price: selectedProd.price,
            quantity: Math.max(1, Number(ccQty) || 1),
            image: selectedProd.image || '',
          },
        ],
        spaId: spa.id,
        spaName: spa.name,
        spaBranchAddress: spa.address,
        bookingCode: ccBookingCode.trim() || 'SPA-0001',
        petName: ccPetName.trim() || 'Mochi',
        purpose: ccPurpose,
      });
      await loadEco();
      onToast?.(
        `Đã đặt giao kiện hàng ${res.parcel.parcelCode} thẳng tới ${spa.name} (Mã lịch ${res.parcel.bookingCode} • Bé ${res.parcel.petName})!`
      );
    } catch (err) {
      alert(err?.message || 'Không thể tạo kiện hàng Click & Collect.');
    } finally {
      setBusy('');
    }
  };

  const handleCustomerParcelAction = async (parcel, action) => {
    setBusy(`cc-${action}-${parcel.id}`);
    try {
      await ecosystemService.customerConfirmClickCollect(
        parcel.id,
        action === 'REPORT_ISSUE'
          ? {
              action: 'REPORT_ISSUE',
              issueType: 'MISSING_OR_WRONG_ITEM',
              note: `Khách báo thiếu/nhầm đồ đối với kiện ${parcel.parcelCode} gửi tại ${parcel.spaName}`,
            }
          : {
              action: 'CONFIRM_RECEIVED',
              note: `Khách xác nhận đã nhận đủ kiện ${parcel.parcelCode} / Spa đã dùng đúng đồ riêng cho bé ${parcel.petName}`,
            }
      );
      await loadEco();
      onToast?.(
        action === 'REPORT_ISSUE'
          ? `Đã gửi khiếu nại thất lạc/nhầm đồ cho kiện ${parcel.parcelCode} tới Admin đối chiếu chuỗi giao nhận!`
          : `Đã xác nhận nhận đủ kiện hàng ${parcel.parcelCode} thành công!`
      );
    } catch (err) {
      alert(err?.message || 'Không thể cập nhật trạng thái kiện hàng.');
    } finally {
      setBusy('');
    }
  };

  const handleBuyAffCart = async (cart) => {
    setBusy(`buy-${cart.id}`);
    try {
      const res = await ecosystemService.purchaseAffiliateCart(cart.id);
      await loadEco();
      onToast?.(
        `Đã đặt mua thẳng Giỏ gợi ý từ Spa! Mã đơn Shop: ${res.order.id} — Shop sẽ đóng gói và giao hàng ngay.`
      );
    } catch (err) {
      alert(err?.message || 'Không thể mua giỏ hàng gợi ý.');
    } finally {
      setBusy('');
    }
  };

  const handleClaimVoucher = async (camp) => {
    setBusy(`claim-${camp.id}`);
    try {
      await ecosystemService.claimComarketingVoucher(camp.id);
      await loadEco();
      onToast?.(`Đã lưu mã ưu đãi chéo ${camp.voucherCode} vào tài khoản của bạn!`);
    } catch (err) {
      alert(err?.message || 'Không thể nhận voucher chéo.');
    } finally {
      setBusy('');
    }
  };

  const handleRedeemVoucher = async (camp) => {
    setBusy(`redeem-${camp.id}`);
    try {
      await ecosystemService.redeemComarketingVoucher(camp.id, {
        orderValue: Math.max(camp.minRedeemAmount || 250000, 350000),
      });
      await loadEco();
      onToast?.(`Đã áp dụng thành công mã khuyến mãi chéo ${camp.voucherCode}!`);
    } catch (err) {
      alert(err?.message || 'Không thể áp dụng mã khuyến mãi chéo.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div
      data-testid="customer-ecosystem-hub"
      className="bg-white dark:bg-[#111928] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5 text-xs"
    >
      <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Handshake className="w-5 h-5 text-emerald-600" />
          Ưu đãi Hệ sinh thái Spa ↔ Shop: Giỏ hàng Spa gợi ý &amp; Voucher Chéo
        </h2>
        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
          Mua thẳng sản phẩm dưỡng da/hạt do bác sĩ &amp; thợ Spa kê gợi ý trong 1 chạm • Nhận Voucher qua lại giữa Spa &amp; Shop đối tác
        </p>
      </div>

      {/* 1. Spa-Recommended Affiliate Carts */}
      <div className="space-y-3">
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
          <ShoppingBag className="w-4 h-4 text-purple-600" />
          Giỏ hàng sản phẩm do Spa gợi ý riêng cho bé ({affCarts.length})
        </h3>
        {affCarts.length === 0 ? (
          <p className="text-slate-400 p-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
            Chưa có giỏ hàng gợi ý nào từ Spa. Khi Spa đề xuất sữa tắm hoặc hạt phù hợp cho bé, bạn có thể bấm mua thẳng tại đây.
          </p>
        ) : (
          <div className="space-y-3">
            {affCarts.map((cart) => (
              <div
                key={cart.id}
                data-testid={`cust-aff-cart-${cart.id}`}
                className="p-4 rounded-2xl border-2 border-purple-200 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-950/20 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-black text-purple-900 dark:text-purple-200 flex items-center gap-1.5 text-sm">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      Gợi ý từ {cart.spaName} cho bé {cart.petName}
                    </span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 italic mt-0.5">
                      "{cart.clinicalReason}"
                    </p>
                  </div>
                  <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-purple-200 text-purple-700 dark:text-purple-300">
                    Ref: {cart.trackingCode}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {cart.items.map((it) => (
                    <div
                      key={it.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center gap-2.5"
                    >
                      {it.image && (
                        <img src={it.image} alt={it.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-800 dark:text-white truncate">{it.name}</p>
                        <p className="text-[11px] text-orange-600 font-black">
                          {formatCurrency(it.price)} × {it.quantity}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-purple-200/70 dark:border-purple-800/60">
                  <span className="text-slate-700 dark:text-slate-300">
                    Bán bởi <strong>{cart.shopName}</strong> • Tổng giỏ gợi ý:{' '}
                    <strong className="text-orange-600 text-sm">{formatCurrency(cart.subtotal)}</strong>
                  </span>

                  {cart.status === 'PURCHASED' ? (
                    <Link
                      to="/orders"
                      data-testid={`cust-aff-ordered-${cart.id}`}
                      className="px-3.5 py-2 rounded-xl bg-emerald-100 text-emerald-700 font-black inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Đã đặt đơn {cart.linkedOrderId} • Theo dõi đơn →
                    </Link>
                  ) : (
                    <button
                      type="button"
                      data-testid={`cust-aff-buy-${cart.id}`}
                      disabled={busy === `buy-${cart.id}`}
                      onClick={() => handleBuyAffCart(cart)}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{busy === `buy-${cart.id}` ? 'Đang đặt đơn...' : `Mua thẳng giỏ gợi ý (${formatCurrency(cart.subtotal)})`}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Co-marketing Cross Vouchers (Spa <-> Shop) */}
      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Ticket className="w-4 h-4 text-orange-500" />
            Voucher Khuyến mãi Chéo giữa Spa &amp; Shop đối tác ({campaigns.length})
          </h3>
          <span className="text-[11px] text-slate-500">
            Cộng dồn mã: <strong>{eco.config?.allowComarketingStacking ? 'Được phép' : 'Không cộng dồn (quy tắc Admin)'}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {campaigns.map((c) => {
            const isShopToSpa = c.direction === 'SHOP_TO_SPA';
            return (
              <div
                key={c.id}
                data-testid={`cust-comkt-card-${c.id}`}
                className="p-4 rounded-2xl border border-orange-200 dark:border-orange-800/60 bg-orange-50/40 dark:bg-orange-950/15 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${isShopToSpa ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'}`}>
                      {isShopToSpa ? 'MUA SHOP → GIẢM ĐẶT LỊCH SPA' : 'ĐI SPA → GIẢM MUA SẮM SHOP'}
                    </span>
                    <span className="font-mono font-black text-orange-600 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-orange-200">
                      {c.voucherCode}
                    </span>
                  </div>
                  <p className="font-black text-slate-900 dark:text-white text-sm">{c.title}</p>
                  <p className="text-[11px] text-slate-500">
                    Giảm{' '}
                    <strong className="text-orange-600">
                      {c.discountType === 'percent' ? `${c.discountValue}%` : formatCurrency(c.discountValue)}
                    </strong>{' '}
                    • Đơn tối thiểu {formatCurrency(c.minRedeemAmount || 0)} • {c.areaTag}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-orange-200/70 dark:border-orange-800/40">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`cust-comkt-claim-${c.id}`}
                      disabled={busy === `claim-${c.id}`}
                      onClick={() => handleClaimVoucher(c)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-orange-300 text-orange-700 dark:text-orange-300 font-extrabold cursor-pointer"
                    >
                      Lưu mã
                    </button>
                    <button
                      type="button"
                      data-testid={`cust-comkt-redeem-${c.id}`}
                      disabled={busy === `redeem-${c.id}`}
                      onClick={() => handleRedeemVoucher(c)}
                      className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer"
                    >
                      Áp dụng ngay
                    </button>
                  </div>
                  <Link
                    to={isShopToSpa ? '/map' : '/shop'}
                    className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-orange-600 inline-flex items-center gap-0.5"
                  >
                    <span>{isShopToSpa ? 'Đặt lịch Spa' : 'Mua sắm Shop'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* 3. Click & Collect / Gửi đồ kèm lưu trú tại Chi nhánh Spa */}
      <div
        data-testid="cust-click-collect-section"
        className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800"
      >
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <PackageCheck className="w-4 h-4 text-sky-600" />
            Điểm nhận hàng kết hợp tại Spa (Click &amp; Collect / Gửi đồ kèm lưu trú) ({clickCollectParcels.length})
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Mua bao hạt nặng, cát mèo hoặc đồ ăn/đồ chơi riêng từ Shop giao thẳng tới Chi nhánh Spa nơi bạn có lịch hẹn cuối tuần hoặc bé đang lưu trú — Admin giám sát chuỗi bảo quản chống thất lạc.
          </p>
        </div>

        {/* Quick Create Click & Collect Form */}
        <form
          onSubmit={handleCreateClickCollect}
          className="p-4 rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 dark:bg-sky-950/20 space-y-3"
        >
          <p className="font-black text-sky-900 dark:text-sky-200">
            + Đặt đồ Shop giao thẳng tới Chi nhánh Spa kèm mã lịch hẹn / lưu trú
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <select
              data-testid="cust-cc-product-select"
              value={ccProdId}
              onChange={(e) => setCcProdId(e.target.value)}
              className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCurrency(p.price)}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              max="10"
              data-testid="cust-cc-qty"
              value={ccQty}
              onChange={(e) => setCcQty(e.target.value)}
              className="sm:col-span-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-2 text-center font-black"
              title="Số lượng"
            />
            <select
              data-testid="cust-cc-spa-select"
              value={ccSpaId}
              onChange={(e) => setCcSpaId(e.target.value)}
              className="sm:col-span-6 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            >
              {DEFAULT_SPA_BRANCHES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <select
              data-testid="cust-cc-purpose-select"
              value={ccPurpose}
              onChange={(e) => setCcPurpose(e.target.value)}
              className="sm:col-span-6 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            >
              {CLICK_COLLECT_PURPOSES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              data-testid="cust-cc-booking-code"
              value={ccBookingCode}
              onChange={(e) => setCcBookingCode(e.target.value)}
              placeholder="Mã lịch hẹn (SPA-0001)"
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-mono font-bold"
            />
            <input
              type="text"
              data-testid="cust-cc-pet-name"
              value={ccPetName}
              onChange={(e) => setCcPetName(e.target.value)}
              placeholder="Tên bé (Mochi)"
              className="sm:col-span-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            />
          </div>

          <button
            type="submit"
            data-testid="cust-cc-submit-btn"
            disabled={busy === 'create-cc' || products.length === 0}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <PackageCheck className="w-4 h-4" />
            <span>{busy === 'create-cc' ? 'Đang gửi đơn giao tới Spa...' : 'Đặt giao thẳng tới Chi nhánh Spa'}</span>
          </button>
        </form>

        {/* Customer Click & Collect Parcels Custody List */}
        {clickCollectParcels.length === 0 ? (
          <p className="text-slate-400 p-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
            Chưa có kiện hàng Click &amp; Collect nào. Bạn có thể chọn "Giao tới Chi nhánh Spa" ngay tại trang Thanh toán hoặc đặt nhanh ở khung phía trên.
          </p>
        ) : (
          <div className="space-y-3">
            {clickCollectParcels.map((p) => {
              const st = CLICK_COLLECT_STATUS_META[p.status] || CLICK_COLLECT_STATUS_META.ORDER_PLACED;
              const purposeMeta = CLICK_COLLECT_PURPOSES.find((x) => x.id === p.purpose);
              const liabMeta = p.adminLiabilityParty ? LIABILITY_PARTY_META[p.adminLiabilityParty] : null;
              return (
                <div
                  key={p.id}
                  data-testid={`cust-cc-card-${p.id}`}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-sky-700 dark:text-sky-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-sky-200 dark:border-sky-800">
                        {p.parcelCode}
                      </span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        Đơn {p.orderId} • Lịch {p.bookingCode} • Bé {p.petName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">
                        {purposeMeta?.shortLabel || p.purpose}
                      </span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-black ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span>
                      Điểm nhận: <strong>{p.spaName}</strong> ({p.spaBranchAddress}) • Bên đang giữ trách nhiệm:{' '}
                      <strong className="font-mono text-purple-700 dark:text-purple-300">{p.currentCustodian}</strong>
                    </span>
                  </p>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Kiện hàng: {p.items.map((it) => `${it.name} (x${it.quantity})`).join(', ')} •{' '}
                    <strong className="text-orange-600">{formatCurrency(p.subtotal)}</strong>
                  </p>

                  {/* Custody Timeline */}
                  <div className="pl-3 border-l-2 border-sky-300 dark:border-sky-700 space-y-1 text-[11px]">
                    {(p.custodyTimeline || []).map((ev, idx) => (
                      <div key={idx} className="text-slate-600 dark:text-slate-300">
                        <span className="font-mono text-[10px] text-slate-400">[{ev.at}]</span>{' '}
                        <strong className="text-slate-800 dark:text-white">{ev.stage}</strong> ({ev.actor}): {ev.note}
                      </div>
                    ))}
                  </div>

                  {liabMeta && (
                    <div className={`p-2.5 rounded-xl font-bold flex items-center gap-2 ${liabMeta.cls}`}>
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>
                        {liabMeta.label}: {p.adminResolutionNote}
                      </span>
                    </div>
                  )}

                  {/* Customer Confirm or Report Missing/Wrong Item */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    {p.customerConfirmedHandover ? (
                      <span
                        data-testid={`cust-cc-confirmed-${p.id}`}
                        className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 font-black inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Đã xác nhận nhận đủ đồ an toàn lúc {p.customerConfirmedAt}
                      </span>
                    ) : p.status === 'DISPUTE_FLAGGED' ? (
                      <span
                        data-testid={`cust-cc-disputed-${p.id}`}
                        className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-700 font-black inline-flex items-center gap-1.5"
                      >
                        <AlertTriangle className="w-4 h-4" />
                        Đang khiếu nại thất lạc/nhầm đồ — Admin đã nhận hồ sơ đối chiếu
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {(p.status === 'HANDED_TO_CUSTOMER' || p.status === 'SPA_USED_FOR_BOARDING' || p.status === 'SPA_RECEIVED_PROXY') && (
                          <button
                            type="button"
                            data-testid={`cust-cc-confirm-${p.id}`}
                            disabled={busy === `cc-CONFIRM_RECEIVED-${p.id}`}
                            onClick={() => handleCustomerParcelAction(p, 'CONFIRM_RECEIVED')}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Xác nhận đã nhận đủ đồ / Spa dùng đúng đồ
                          </button>
                        )}
                        {p.status !== 'ORDER_PLACED' && (
                          <button
                            type="button"
                            data-testid={`cust-cc-report-${p.id}`}
                            disabled={busy === `cc-REPORT_ISSUE-${p.id}`}
                            onClick={() => handleCustomerParcelAction(p, 'REPORT_ISSUE')}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Báo thất lạc / nhầm đồ (Gửi Admin)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerEcosystemHub;
