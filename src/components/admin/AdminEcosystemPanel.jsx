import React, { useEffect, useState } from 'react';
import {
  Handshake,
  Wallet,
  Building2,
  Ticket,
  FileText,
  Save,
  CheckCircle2,
  Ban,
  PackageCheck,
  ShieldAlert,
  Scale,
} from 'lucide-react';
import {
  ecosystemService,
  B2B_ORDER_STATUS_META,
  CLICK_COLLECT_PURPOSES,
  CLICK_COLLECT_STATUS_META,
  LIABILITY_PARTY_META,
} from '../../services/ecosystemService';
import { formatCurrency } from '../../utils/helpers';

export const AdminEcosystemPanel = ({ onNotify }) => {
  const [eco, setEco] = useState(() => ecosystemService.getStateSync());
  const [affRatePct, setAffRatePct] = useState('8');
  const [b2bFeePct, setB2bFeePct] = useState('2.5');
  const [allowStacking, setAllowStacking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadEco = async () => {
    const data = await ecosystemService.getState();
    setEco(data);
    if (data?.config) {
      setAffRatePct(String(Math.round((data.config.affiliateCommissionRate ?? 0.08) * 1000) / 10));
      setB2bFeePct(String(Math.round((data.config.b2bPlatformFeeRate ?? 0.025) * 1000) / 10));
      setAllowStacking(Boolean(data.config.allowComarketingStacking));
    }
  };

  useEffect(() => {
    loadEco();
    const handler = () => loadEco();
    window.addEventListener('petosory:ecosystem-updated', handler);
    return () => window.removeEventListener('petosory:ecosystem-updated', handler);
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await ecosystemService.adminUpdateEcosystemConfig({
        affiliateCommissionRate: (Number(affRatePct) || 8) / 100,
        b2bPlatformFeeRate: (Number(b2bFeePct) || 2.5) / 100,
        allowComarketingStacking: allowStacking,
      });
      await loadEco();
      onNotify?.(
        'success',
        `Đã lưu cấu hình Hệ sinh thái: Affiliate ${affRatePct}% • Phí sàn B2B ${b2bFeePct}% • ${allowStacking ? 'Cho phép' : 'Chặn'} cộng dồn Voucher chéo.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  };

  const handleB2BVerify = async (accountId, status) => {
    setBusyId(accountId);
    try {
      await ecosystemService.adminVerifyB2BAccount({ accountId, status });
      await loadEco();
      onNotify?.('info', `Đã chuyển tư cách B2B của ${accountId} sang ${status}.`);
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật trạng thái B2B.');
    } finally {
      setBusyId('');
    }
  };

  const handleIssueInvoice = async (orderId) => {
    setBusyId(orderId);
    try {
      const res = await ecosystemService.adminIssueB2BInvoice(orderId);
      await loadEco();
      onNotify?.('success', `Đã xuất hóa đơn GTGT B2B (${res.order.invoiceCode}) cho đơn sỉ ${orderId}!`);
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể xuất hóa đơn B2B.');
    } finally {
      setBusyId('');
    }
  };

  const handleRuleLiability = async (parcel, liabilityParty) => {
    setBusyId(`cc-${parcel.id}-${liabilityParty}`);
    try {
      await ecosystemService.adminResolveClickCollect(parcel.id, { liabilityParty });
      await loadEco();
      onNotify?.(
        'success',
        `Đã ghi nhận phán quyết trách nhiệm (${liabilityParty}) cho kiện ${parcel.parcelCode} và khóa dấu vết SHA-256!`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể quy trách nhiệm kiện hàng.');
    } finally {
      setBusyId('');
    }
  };

  const affCarts = eco.affiliateCarts || [];
  const wallet = eco.spaAffiliateWallet || { balance: 0, totalEarned: 0, ledger: [] };
  const b2bOrders = eco.b2bOrders || [];
  const verifications = eco.b2bVerifications || [];
  const campaigns = eco.comarketingCampaigns || [];
  const clickCollectParcels = eco.clickCollectParcels || [];

  const totalB2BGmv = b2bOrders.reduce((s, o) => s + (Number(o.subtotal) || 0), 0);
  const totalComktGmv = campaigns.reduce((s, c) => s + (Number(c.attributedGmv) || 0), 0);

  return (
    <div className="space-y-5 text-xs">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Hoa hồng Affiliate đã trích Spa</span>
          <p className="text-xl font-black text-emerald-600 mt-1 tabular-nums">{formatCurrency(wallet.totalEarned)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">GMV Nhập sỉ B2B (Phí {b2bFeePct}%)</span>
          <p className="text-xl font-black text-sky-600 mt-1 tabular-nums">{formatCurrency(totalB2BGmv)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">GMV kéo chéo Co-marketing</span>
          <p className="text-xl font-black text-orange-600 mt-1 tabular-nums">{formatCurrency(totalComktGmv)}</p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Chiến dịch Co-marketing</span>
          <p className="text-2xl font-black text-purple-600 mt-1 tabular-nums">{campaigns.length}</p>
        </div>
      </div>

      {/* Policy Config Bar */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-1.5 font-bold">
            <span>Hoa hồng Affiliate Spa:</span>
            <input
              type="number"
              step="0.5"
              min="1"
              max="30"
              data-testid="admin-eco-aff-rate"
              value={affRatePct}
              onChange={(e) => setAffRatePct(e.target.value)}
              className="w-16 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-center font-black"
            />
            <span>%</span>
          </label>
          <label className="inline-flex items-center gap-1.5 font-bold">
            <span>Biểu phí sàn B2B (thấp hơn bán lẻ 8%):</span>
            <input
              type="number"
              step="0.5"
              min="0"
              max="15"
              data-testid="admin-eco-b2b-fee"
              value={b2bFeePct}
              onChange={(e) => setB2bFeePct(e.target.value)}
              className="w-16 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-center font-black"
            />
            <span>%</span>
          </label>
          <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              data-testid="admin-eco-stacking-chk"
              checked={allowStacking}
              onChange={(e) => setAllowStacking(e.target.checked)}
              className="rounded text-rose-600"
            />
            <span>Cho phép cộng dồn Voucher chéo với mã giảm giá khác</span>
          </label>
        </div>
        <button
          type="submit"
          data-testid="admin-eco-cfg-save-btn"
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-rose-600 text-white font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Lưu chính sách Hệ sinh thái
        </button>
      </form>

      {/* 1. Affiliate Tracking Ledger */}
      <div
        data-testid="admin-eco-affiliate-ledger"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
      >
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Wallet className="w-4 h-4 text-emerald-600" />
          Tracking nguồn giới thiệu Spa-to-Shop Affiliate &amp; Trích hoa hồng ({affCarts.length})
        </h3>
        {affCarts.length === 0 ? (
          <p className="text-slate-400 py-4 text-center">Chưa có giao dịch Affiliate nào.</p>
        ) : (
          affCarts.map((c) => (
            <div
              key={c.id}
              data-testid={`admin-aff-row-${c.id}`}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <p className="font-black text-slate-900 dark:text-white">
                  {c.trackingCode} • {c.spaName} → {c.shopName} (Khách: {c.customerName})
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Đơn hàng: <strong>{c.linkedOrderId || 'Chưa đặt'}</strong> • Giá trị: <strong>{formatCurrency(c.subtotal)}</strong> → Hoa hồng trích Ví Spa ({Math.round(c.commissionRate * 100)}%):{' '}
                  <strong className="text-emerald-600">+{formatCurrency(c.commissionAmount)}</strong>
                </p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${c.status === 'PURCHASED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                {c.status === 'PURCHASED' ? '✓ Đã ghi có Ví Spa' : 'Đang tracking'}
              </span>
            </div>
          ))
        )}
      </div>

      {/* 2. B2B Account Verification & B2B VAT Invoice Reconciliation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div
          data-testid="admin-b2b-verifications"
          className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-sky-600" />
            Xác minh Tư cách Tài khoản B2B ({verifications.length})
          </h3>
          {verifications.map((v) => (
            <div
              key={v.accountId}
              data-testid={`admin-b2b-ver-${v.accountId}`}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-slate-900 dark:text-white">
                  {v.businessName} ({v.role})
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${v.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                  {v.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">MST: {v.taxCode} • {v.adminNote}</p>
              <div className="flex gap-2">
                {v.status !== 'VERIFIED' ? (
                  <button
                    type="button"
                    data-testid={`admin-b2b-verify-${v.accountId}`}
                    disabled={busyId === v.accountId}
                    onClick={() => handleB2BVerify(v.accountId, 'VERIFIED')}
                    className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Xác minh B2B
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={`admin-b2b-suspend-${v.accountId}`}
                    disabled={busyId === v.accountId}
                    onClick={() => handleB2BVerify(v.accountId, 'SUSPENDED')}
                    className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="w-3 h-3" />
                    Đình chỉ B2B
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div
          data-testid="admin-b2b-orders-reconcile"
          className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-purple-600" />
            Đối soát Đơn sỉ B2B &amp; Xuất Hóa đơn GTGT riêng ({b2bOrders.length})
          </h3>
          {b2bOrders.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">Chưa có đơn nhập sỉ B2B nào.</p>
          ) : (
            b2bOrders.map((o) => {
              const st = B2B_ORDER_STATUS_META[o.status] || B2B_ORDER_STATUS_META.PENDING_SHOP;
              return (
                <div
                  key={o.id}
                  data-testid={`admin-b2b-order-${o.id}`}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="font-black text-slate-900 dark:text-white">
                      {o.id} • {o.spaName} ← {o.shopName}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Tiền hàng: {formatCurrency(o.subtotal)} • Phí sàn B2B ({(o.b2bFeeRate * 100).toFixed(1)}%):{' '}
                      <strong>{formatCurrency(o.b2bPlatformFee)}</strong> • VAT 8%: {formatCurrency(o.vatAmount)}
                    </p>
                    <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  {o.invoiceCode ? (
                    <span
                      data-testid={`admin-b2b-inv-code-${o.id}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 font-mono font-black text-[11px]"
                    >
                      ✓ VAT: {o.invoiceCode}
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`admin-b2b-invoice-${o.id}`}
                      disabled={busyId === o.id}
                      onClick={() => handleIssueInvoice(o.id)}
                      className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Xuất Hóa đơn VAT B2B
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Co-marketing Campaign Effectiveness */}
      <div
        data-testid="admin-comkt-metrics"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
      >
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
          <Ticket className="w-4 h-4 text-orange-500" />
          Hiệu quả Chiến dịch Voucher Chéo Co-marketing ({campaigns.length})
        </h3>
        {campaigns.map((c) => (
          <div
            key={c.id}
            data-testid={`admin-comkt-row-${c.id}`}
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <p className="font-black text-slate-900 dark:text-white">
                [{c.direction}] {c.title} (<span className="font-mono text-orange-600">{c.voucherCode}</span>)
              </p>
              <p className="text-[11px] text-slate-500">
                Lượt lưu: <strong>{c.claimedByUsers?.length || 0}</strong> • Lượt áp dụng:{' '}
                <strong>{c.redeemedCount || 0}</strong> • GMV ghi nhận:{' '}
                <strong className="text-emerald-600">{formatCurrency(c.attributedGmv || 0)}</strong>
              </p>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
              {c.status}
            </span>
          </div>
        ))}
      </div>
      {/* 4. Click & Collect Intermediate Handover Chain-of-Custody & Liability Attribution */}
      <div
        data-testid="admin-click-collect-custody"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs"
      >
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <PackageCheck className="w-4 h-4 text-sky-600" />
            Chuỗi giao nhận trung gian Click &amp; Collect / Quy trách nhiệm thất lạc &amp; nhầm đồ ({clickCollectParcels.length})
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Ghi nhận bất biến từng mốc bàn giao Shop → Chi nhánh Spa → Khách hàng kèm mã kiểm chứng SHA-256 để phân định rạch ròi lỗi Shop hay lỗi Spa khi phát sinh thất lạc/nhầm đồ.
          </p>
        </div>

        {clickCollectParcels.length === 0 ? (
          <p className="text-slate-400 py-5 text-center">Chưa có kiện hàng Click &amp; Collect nào trên hệ thống.</p>
        ) : (
          clickCollectParcels.map((p) => {
            const st = CLICK_COLLECT_STATUS_META[p.status] || CLICK_COLLECT_STATUS_META.ORDER_PLACED;
            const purposeMeta = CLICK_COLLECT_PURPOSES.find((x) => x.id === p.purpose);
            const liabMeta = p.adminLiabilityParty ? LIABILITY_PARTY_META[p.adminLiabilityParty] : null;
            return (
              <div
                key={p.id}
                data-testid={`admin-cc-row-${p.id}`}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-sky-700 dark:text-sky-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-sky-200">
                      {p.parcelCode}
                    </span>
                    <span className="font-black text-slate-900 dark:text-white">
                      Đơn {p.orderId} • Lịch {p.bookingCode} • Bé {p.petName} ({p.customerName})
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[10px] font-black">
                      {purposeMeta?.shortLabel || p.purpose}
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                    {st.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    {p.shopName} → <strong>{p.spaName}</strong> • Bên giữ trách nhiệm gần nhất:{' '}
                    <strong data-testid={`admin-cc-custodian-${p.id}`} className="font-mono text-rose-600 dark:text-rose-400">
                      {p.currentCustodian}
                    </strong>
                  </span>
                  <span
                    data-testid={`admin-cc-hash-${p.id}`}
                    className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    title="Dấu vân tay SHA-256 chuỗi bàn giao bất biến"
                  >
                    SHA-256: {p.custodyHash}
                  </span>
                </div>

                {p.status === 'DISPUTE_FLAGGED' && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-bold flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Khiếu nại [{p.issueType}]: {p.issueNote} (Mốc giữ hàng gần nhất: {p.currentCustodian})
                    </span>
                  </div>
                )}

                <div className="pl-3 border-l-2 border-slate-300 dark:border-slate-600 space-y-1 text-[11px]">
                  {(p.custodyTimeline || []).map((ev, idx) => (
                    <div key={idx} className="text-slate-600 dark:text-slate-300">
                      <span className="font-mono text-[10px] text-slate-400">[{ev.at}]</span>{' '}
                      <strong className="text-slate-800 dark:text-white">{ev.stage}</strong> → Custodian:{' '}
                      <span className="font-mono font-bold text-purple-700 dark:text-purple-300">{ev.custodian}</span> ({ev.actor}): {ev.note}
                    </div>
                  ))}
                </div>

                {liabMeta ? (
                  <div
                    data-testid={`admin-cc-ruling-${p.id}`}
                    className={`p-2.5 rounded-xl font-black flex items-center gap-2 ${liabMeta.cls}`}
                  >
                    <Scale className="w-4 h-4 shrink-0" />
                    <span>
                      {liabMeta.label} ({p.adminResolvedAt}): {p.adminResolutionNote}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid={`admin-cc-rule-shop-${p.id}`}
                      disabled={busyId === `cc-${p.id}-SHOP_LIABLE`}
                      onClick={() => handleRuleLiability(p, 'SHOP_LIABLE')}
                      className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      Quy trách nhiệm Shop
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-cc-rule-spa-${p.id}`}
                      disabled={busyId === `cc-${p.id}-SPA_LIABLE`}
                      onClick={() => handleRuleLiability(p, 'SPA_LIABLE')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      Quy trách nhiệm Spa
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-cc-rule-clear-${p.id}`}
                      disabled={busyId === `cc-${p.id}-RESOLVED_NO_FAULT`}
                      onClick={() => handleRuleLiability(p, 'RESOLVED_NO_FAULT')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      Khớp minh bạch (Không lỗi)
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default AdminEcosystemPanel;
