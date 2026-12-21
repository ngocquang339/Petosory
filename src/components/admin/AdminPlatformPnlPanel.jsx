import React, { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  DollarSign,
  Flame,
  Calculator,
  Layers,
  Plus,
  Save,
  Download,
  RefreshCw,
  Building2,
} from 'lucide-react';
import {
  DEFAULT_PNL_CONFIG,
  platformFinanceService,
} from '../../services/platformFinanceService';
import { formatCurrency } from '../../utils/helpers';

export const AdminPlatformPnlPanel = ({ onNotify }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingCfg, setSavingCfg] = useState(false);
  const [addingSub, setAddingSub] = useState(false);

  const [cfgDraft, setCfgDraft] = useState(DEFAULT_PNL_CONFIG);
  const [subForm, setSubForm] = useState({
    partnerName: '',
    partnerType: 'SHOP',
    planName: 'Gói Petosory Pro SaaS',
    monthlyFee: '1200000',
    billingPeriod: '2026-12',
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformFinanceService.getOverview();
      setData(res);
      if (res?.pnl?.config) setCfgDraft(res.pnl.config);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải báo cáo P&L cấp sàn');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const pnl = data?.pnl || null;
  const subscriptions = data?.subscriptions || [];

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      const res = await platformFinanceService.savePnlConfig({
        vnpayMdrPct: Number(cfgDraft.vnpayMdrPct),
        momoMdrPct: Number(cfgDraft.momoMdrPct),
        zalopayMdrPct: Number(cfgDraft.zalopayMdrPct),
        bankMdrPct: Number(cfgDraft.bankMdrPct),
        defaultShopCommissionPct: Number(cfgDraft.defaultShopCommissionPct),
        defaultSpaCommissionPct: Number(cfgDraft.defaultSpaCommissionPct),
        freeshipSubsidyPerOrder: Number(cfgDraft.freeshipSubsidyPerOrder),
        operatingFixedCost: Number(cfgDraft.operatingFixedCost),
      });
      setData((prev) => ({ ...(prev || {}), pnl: res.pnl }));
      if (res.pnl?.config) setCfgDraft(res.pnl.config);
      onNotify?.('success', 'Đã cập nhật tham số MDR cổng thanh toán, hoa hồng & chi phí P&L!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình P&L');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleAddSubscription = async (e) => {
    e.preventDefault();
    if (!subForm.partnerName.trim() || Number(subForm.monthlyFee) <= 0) {
      onNotify?.('error', 'Vui lòng nhập tên đối tác và phí gói thuê bao hợp lệ.');
      return;
    }
    setAddingSub(true);
    try {
      const res = await platformFinanceService.addSubscription({
        partnerName: subForm.partnerName.trim(),
        partnerType: subForm.partnerType,
        planName: subForm.planName.trim() || 'Gói SaaS Đối tác',
        monthlyFee: Number(subForm.monthlyFee),
        billingPeriod: subForm.billingPeriod.trim() || '2026-12',
        status: 'PAID',
      });
      setData((prev) => ({
        ...(prev || {}),
        subscriptions: res.subscriptions || [res.subscription, ...(prev?.subscriptions || [])],
        pnl: res.pnl || prev?.pnl,
      }));
      setSubForm((prev) => ({ ...prev, partnerName: '', monthlyFee: '1200000' }));
      onNotify?.('success', `Đã ghi nhận doanh thu gói thuê bao từ ${res.subscription?.partnerName}!`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể thêm doanh thu gói thuê bao');
    } finally {
      setAddingSub(false);
    }
  };

  const handleExportPnlCsv = () => {
    if (!pnl) return;
    const rows = [
      ['ChiTieu', 'GiaTriVND', 'GhiChu'],
      ['GMV_Shop', pnl.gmv.shopGmv, 'Tong gia tri giao dich don Shop (khong phai DT cong ty)'],
      ['GMV_Spa', pnl.gmv.spaGmv, 'Tong gia tri giao dich lich hen Spa'],
      ['Tong_GMV', pnl.gmv.totalGmv, 'Gross Merchandise Value'],
      ['DT_HoaHong_Shop', pnl.revenue.shopCommissionRevenue, 'Phi hoa hong tu Shop'],
      ['DT_HoaHong_Spa', pnl.revenue.spaCommissionRevenue, 'Phi hoa hong tu Spa'],
      ['DT_QuangCao_NoiSan', pnl.revenue.totalAdsRevenue, 'Shop Sponsored Ads + Spa Hyper-local Ads'],
      ['DT_GoiThueBao_SaaS', pnl.revenue.saasSubscriptionRevenue, 'Doanh thu SaaS doi tac da thanh toan'],
      ['Tong_DoanhThu_Gop_Startup', pnl.revenue.platformGrossRevenue, `Gross Take Rate ${pnl.profitability.grossTakeRatePct}%`],
      ['ChiPhi_TroGia_Voucher_Xu', -pnl.costs.voucherAndCoinBurn, 'Burn Voucher san & Pet Xu'],
      ['ChiPhi_TroGia_Freeship', -pnl.costs.freeshipSubsidyCost, `${pnl.costs.freeshipEligibleOrders} don duoc tro gia ship`],
      ['DoanhThu_Thuan_NetRevenue', pnl.revenue.netRevenue, 'Doanh thu gop tru tro gia'],
      ['ChiPhi_CongThanhToan_MDR', -pnl.costs.paymentGatewayFees, 'VNPay / MoMo / ZaloPay / Bank MDR'],
      ['ChiPhi_DenBu_HoanHuy', -pnl.costs.compensationAndRefundCost, 'Den bu van chuyen & ton that hoan huy'],
      ['LoiNhuan_DongGop_Platform_PnL', pnl.profitability.contributionProfit, `Contribution Margin ${pnl.profitability.contributionMarginPct}%`],
      ['DinhPhi_VanHanh_Thang', -pnl.costs.operatingFixedCost, 'Chi phi co dinh'],
      ['EBITDA_UocTinh', pnl.profitability.estimatedEbitda, 'Contribution Profit - Operating Fixed Cost'],
      ['UnitEcon_AOV', pnl.unitEconomics.aov, 'Gia tri don trung binh'],
      ['UnitEcon_DoanhThuSan_TrenDon', pnl.unitEconomics.grossRevenuePerOrder, 'Gross Revenue / Transaction'],
      ['UnitEcon_TroGia_TrenDon', pnl.unitEconomics.subsidyBurnPerOrder, 'Subsidy Burn / Transaction'],
      ['UnitEcon_LoiNhuanDongGop_TrenDon', pnl.unitEconomics.contributionPerOrder, 'Contribution Profit / Transaction'],
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petosory-platform-pnl-unit-economics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !pnl) {
    return (
      <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-xs font-bold text-slate-500">
        Đang tổng hợp báo cáo P&amp;L &amp; Kinh tế đơn vị cấp sàn...
      </div>
    );
  }

  const gmv = pnl?.gmv || {};
  const rev = pnl?.revenue || {};
  const costs = pnl?.costs || {};
  const prof = pnl?.profitability || {};
  const ue = pnl?.unitEconomics || {};
  const isContributionPositive = (prof.contributionProfit || 0) >= 0;

  return (
    <div className="space-y-5 text-xs" data-testid="admin-platform-pnl-panel">
      {/* Header */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-rose-500 shrink-0" />
              Báo cáo Doanh thu thuần &amp; Kinh tế đơn vị (Platform P&amp;L / Unit Economics)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tách bạch hoàn toàn tổng giá trị giao dịch qua sàn (GMV) khỏi doanh thu thực của Startup (Hoa hồng + Quảng cáo + Gói thuê bao SaaS), đối chiếu trực tiếp với chi phí đốt trợ giá, phí cổng thanh toán và đền bù hoàn hủy.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadOverview}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              data-testid="admin-pnl-export-csv-btn"
              onClick={handleExportPnlCsv}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-rose-600 dark:hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất Báo cáo P&amp;L (CSV)</span>
            </button>
          </div>
        </div>

        {/* 5 Executive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500">Tổng GMV qua sàn</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[9px] font-black text-slate-600 dark:text-slate-300">
                PASS-THROUGH
              </span>
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-1.5" data-testid="admin-pnl-total-gmv">
              {formatCurrency(gmv.totalGmv || 0)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Shop: {formatCurrency(gmv.shopGmv || 0)} • Spa: {formatCurrency(gmv.spaGmv || 0)}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5" /> Doanh thu gộp Startup
              </span>
            </div>
            <div className="text-lg font-black text-sky-900 dark:text-sky-100 tabular-nums mt-1.5" data-testid="admin-pnl-gross-revenue">
              {formatCurrency(rev.platformGrossRevenue || 0)}
            </div>
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300 mt-1 tabular-nums">
              Gross Take Rate: {prof.grossTakeRatePct || 0}% GMV
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Tổng Đốt trợ giá &amp; Phí trực tiếp
            </div>
            <div className="text-lg font-black text-rose-800 dark:text-rose-200 tabular-nums mt-1.5" data-testid="admin-pnl-total-costs">
              {formatCurrency(costs.totalDirectCosts || 0)}
            </div>
            <div className="text-[11px] text-rose-700/90 dark:text-rose-300 mt-1 tabular-nums">
              Burn trợ giá / GMV: {prof.burnToGmvPct || 0}%
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" /> Doanh thu thuần (Net Rev)
            </div>
            <div className="text-lg font-black text-indigo-900 dark:text-indigo-100 tabular-nums mt-1.5" data-testid="admin-pnl-net-revenue">
              {formatCurrency(rev.netRevenue || 0)}
            </div>
            <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300 mt-1">
              Sau trừ Voucher, Pet Xu &amp; Freeship
            </div>
          </div>

          <div
            className={`p-4 rounded-2xl border ${
              isContributionPositive
                ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70'
                : 'bg-amber-50/80 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70'
            }`}
          >
            <div
              className={`text-[11px] font-bold flex items-center gap-1 ${
                isContributionPositive
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" /> Lợi nhuận đóng góp (P&amp;L)
            </div>
            <div
              data-testid="admin-pnl-contribution-profit"
              className={`text-lg font-black tabular-nums mt-1.5 ${
                isContributionPositive
                  ? 'text-emerald-800 dark:text-emerald-200'
                  : 'text-amber-800 dark:text-amber-200'
              }`}
            >
              {formatCurrency(prof.contributionProfit || 0)}
            </div>
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
              Biên đóng góp: {prof.contributionMarginPct || 0}%
            </div>
          </div>
        </div>
      </div>

      {/* P&L Waterfall + Unit Economics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Waterfall P&L Table */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Bảng đối chiếu Doanh thu thuần &amp; Chi phí Cấp Sàn (P&amp;L Waterfall)
            </h4>
            <span className="text-[11px] font-bold text-slate-400">Đơn vị: VNĐ</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                  <th className="py-2 pr-3 font-extrabold">Khoản mục kế toán quản trị</th>
                  <th className="py-2 px-2 font-extrabold text-right">Giá trị</th>
                  <th className="py-2 pl-2 font-extrabold text-right">Ghi chú / Tỷ trọng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 tabular-nums">
                <tr className="bg-slate-50/70 dark:bg-slate-900/40 font-extrabold text-slate-700 dark:text-slate-200">
                  <td className="py-2.5 pr-3">I. Quy mô giao dịch qua sàn (GMV — Không hạch toán DT)</td>
                  <td className="py-2.5 px-2 text-right">{formatCurrency(gmv.totalGmv || 0)}</td>
                  <td className="py-2.5 pl-2 text-right text-[11px] font-semibold text-slate-500">100% GMV</td>
                </tr>

                <tr className="font-bold text-sky-700 dark:text-sky-300 bg-sky-50/30 dark:bg-sky-950/20">
                  <td className="py-2 pr-3" colSpan={3}>II. Doanh thu thực tế của Startup (Platform Gross Revenue)</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(+) Phí hoa hồng sàn — Đơn hàng Shop</td>
                  <td className="py-2 px-2 text-right font-bold text-slate-900 dark:text-white">{formatCurrency(rev.shopCommissionRevenue || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">{cfgDraft.defaultShopCommissionPct}% Shop GMV</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(+) Phí hoa hồng sàn — Lịch hẹn Spa</td>
                  <td className="py-2 px-2 text-right font-bold text-slate-900 dark:text-white">{formatCurrency(rev.spaCommissionRevenue || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">Theo hạng đối tác Spa</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(+) Phí quảng cáo nội sàn (Shop Ads + Spa Hyper-local)</td>
                  <td className="py-2 px-2 text-right font-bold text-slate-900 dark:text-white">{formatCurrency(rev.totalAdsRevenue || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">
                    Shop {formatCurrency(rev.shopAdsRevenue || 0)} / Spa {formatCurrency(rev.spaAdsRevenue || 0)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(+) Doanh thu Gói thuê bao / SaaS đối tác</td>
                  <td className="py-2 px-2 text-right font-bold text-emerald-700 dark:text-emerald-300" data-testid="admin-pnl-saas-revenue">
                    {formatCurrency(rev.saasSubscriptionRevenue || 0)}
                  </td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">{rev.paidSubscriptionsCount || 0} gói đã thu</td>
                </tr>
                <tr className="font-black bg-sky-50/60 dark:bg-sky-950/35 text-sky-900 dark:text-sky-100">
                  <td className="py-2.5 pr-3">= Tổng Doanh thu gộp Startup</td>
                  <td className="py-2.5 px-2 text-right">{formatCurrency(rev.platformGrossRevenue || 0)}</td>
                  <td className="py-2.5 pl-2 text-right text-[11px]">Take Rate {prof.grossTakeRatePct || 0}%</td>
                </tr>

                <tr className="font-bold text-rose-700 dark:text-rose-300 bg-rose-50/30 dark:bg-rose-950/20">
                  <td className="py-2 pr-3" colSpan={3}>III. Chi phí Đốt tiền Trợ giá &amp; Chi phí Trực tiếp</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(-) Trợ giá Voucher sàn &amp; Pet Xu</td>
                  <td className="py-2 px-2 text-right font-bold text-rose-600 dark:text-rose-400">-{formatCurrency(costs.voucherAndCoinBurn || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">Đốt khuyến mãi</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(-) Trợ giá Freeship / Vận chuyển</td>
                  <td className="py-2 px-2 text-right font-bold text-rose-600 dark:text-rose-400">-{formatCurrency(costs.freeshipSubsidyCost || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">{costs.freeshipEligibleOrders || 0} đơn freeship</td>
                </tr>
                <tr className="font-extrabold bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-100">
                  <td className="py-2 pr-3">= Doanh thu thuần (Net Revenue)</td>
                  <td className="py-2 px-2 text-right">{formatCurrency(rev.netRevenue || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px]">Sau trợ giá</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(-) Phí cổng thanh toán MDR (VNPay/MoMo/ZaloPay/Bank)</td>
                  <td className="py-2 px-2 text-right font-bold text-rose-600 dark:text-rose-400">-{formatCurrency(costs.paymentGatewayFees || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">MDR thực tế &amp; sao kê</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 pl-3 text-slate-700 dark:text-slate-300">(-) Chi phí đền bù vận chuyển &amp; Tổn thất hoàn hủy</td>
                  <td className="py-2 px-2 text-right font-bold text-rose-600 dark:text-rose-400">-{formatCurrency(costs.compensationAndRefundCost || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px] text-slate-500">
                    Đền bù: {formatCurrency(costs.approvedShippingCompensations || 0)}
                  </td>
                </tr>
                <tr className="font-black text-sm bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100">
                  <td className="py-3 pr-3">= LỢI NHUẬN ĐÓNG GÓP RÒNG (Contribution Profit)</td>
                  <td className="py-3 px-2 text-right">{formatCurrency(prof.contributionProfit || 0)}</td>
                  <td className="py-3 pl-2 text-right text-[11px]">Margin {prof.contributionMarginPct || 0}%</td>
                </tr>
                <tr className="text-slate-600 dark:text-slate-400">
                  <td className="py-2 pr-3 pl-3">(-) Định phí vận hành tháng (Server, Nhân sự lõi...)</td>
                  <td className="py-2 px-2 text-right">-{formatCurrency(costs.operatingFixedCost || 0)}</td>
                  <td className="py-2 pl-2 text-right text-[11px]">
                    EBITDA ước tính: <strong className="text-slate-900 dark:text-white">{formatCurrency(prof.estimatedEbitda || 0)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Unit Economics per Transaction */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-rose-500" />
              Kinh tế đơn vị trên mỗi giao dịch (Unit Economics)
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Đo lường hiệu quả tạo lợi nhuận trung bình trên từng đơn hàng / ca đặt lịch ({ue.transactionCount || 0} giao dịch ghi nhận).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] font-bold text-slate-500">Giá trị đơn TB (AOV)</div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-1">
                {formatCurrency(ue.aov || 0)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60">
              <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">Doanh thu sàn / đơn</div>
              <div className="text-base font-black text-sky-900 dark:text-sky-100 mt-1">
                {formatCurrency(ue.grossRevenuePerOrder || 0)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Đốt trợ giá / đơn</div>
              <div className="text-base font-black text-rose-800 dark:text-rose-200 mt-1">
                -{formatCurrency(ue.subsidyBurnPerOrder || 0)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
              <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Phí cổng &amp; Đền bù / đơn</div>
              <div className="text-base font-black text-amber-800 dark:text-amber-200 mt-1">
                -{formatCurrency(ue.gatewayAndRiskCostPerOrder || 0)}
              </div>
            </div>
            <div className="col-span-2 p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
                  Lợi nhuận đóng góp ròng / đơn (Contribution / Order)
                </div>
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400">
                  Net Take Rate: {prof.netTakeRatePct || 0}% GMV
                </div>
              </div>
              <div
                data-testid="admin-pnl-contribution-per-order"
                className="text-xl font-black text-emerald-800 dark:text-emerald-200"
              >
                {formatCurrency(ue.contributionPerOrder || 0)}
              </div>
            </div>
          </div>

          {/* Revenue Mix Visual Bar */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              Cơ cấu Doanh thu Startup (Hoa hồng vs Quảng cáo vs SaaS)
            </div>
            {(() => {
              const total = Math.max(1, rev.platformGrossRevenue || 0);
              const pctComm = Math.round(((rev.totalCommissionRevenue || 0) / total) * 100);
              const pctAds = Math.round(((rev.totalAdsRevenue || 0) / total) * 100);
              const pctSaas = Math.max(0, 100 - pctComm - pctAds);
              return (
                <>
                  <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700">
                    <div style={{ width: `${pctComm}%` }} className="bg-sky-500 h-full" title={`Hoa hồng ${pctComm}%`} />
                    <div style={{ width: `${pctAds}%` }} className="bg-amber-500 h-full" title={`Quảng cáo ${pctAds}%`} />
                    <div style={{ width: `${pctSaas}%` }} className="bg-emerald-500 h-full" title={`SaaS ${pctSaas}%`} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="text-sky-600 dark:text-sky-400">Hoa hồng: {pctComm}%</span>
                    <span className="text-amber-600 dark:text-amber-400">Quảng cáo: {pctAds}%</span>
                    <span className="text-emerald-600 dark:text-emerald-400">Gói SaaS: {pctSaas}%</span>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Bottom Row: SaaS Subscriptions & MDR/Subsidy Config */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* SaaS Partner Subscriptions */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-500" />
            Doanh thu Gói thuê bao / SaaS đối tác ({subscriptions.length})
          </h4>

          <form
            onSubmit={handleAddSubscription}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700"
          >
            <input
              type="text"
              data-testid="admin-pnl-sub-partner"
              value={subForm.partnerName}
              onChange={(e) => setSubForm((p) => ({ ...p, partnerName: e.target.value }))}
              placeholder="Tên Shop / Spa đăng ký gói..."
              className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
            />
            <select
              value={subForm.partnerType}
              onChange={(e) => setSubForm((p) => ({ ...p, partnerType: e.target.value }))}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold"
            >
              <option value="SHOP">Shop</option>
              <option value="SPA">Spa</option>
            </select>
            <input
              type="text"
              data-testid="admin-pnl-sub-plan"
              value={subForm.planName}
              onChange={(e) => setSubForm((p) => ({ ...p, planName: e.target.value }))}
              placeholder="Tên gói SaaS..."
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
            />
            <input
              type="number"
              min="10000"
              step="10000"
              data-testid="admin-pnl-sub-fee"
              value={subForm.monthlyFee}
              onChange={(e) => setSubForm((p) => ({ ...p, monthlyFee: e.target.value }))}
              placeholder="Phí (đ)"
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold tabular-nums"
            />
            <div className="sm:col-span-12 flex justify-end">
              <button
                type="submit"
                data-testid="admin-pnl-add-sub-btn"
                disabled={addingSub}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingSub ? 'Đang ghi nhận...' : 'Ghi nhận doanh thu gói SaaS'}</span>
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {subscriptions.map((sub) => (
              <div
                key={sub.id}
                data-testid={`admin-pnl-sub-row-${sub.id}`}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px] font-black">
                      {sub.partnerType}
                    </span>
                    <span>{sub.partnerName}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {sub.planName} • Kỳ {sub.billingPeriod}
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="font-black text-emerald-700 dark:text-emerald-300">
                    +{formatCurrency(sub.monthlyFee || 0)}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400">{sub.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* MDR & Subsidy Config */}
        <form
          onSubmit={handleSaveConfig}
          className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
        >
          <h4 className="text-sm font-black text-slate-900 dark:text-white">
            Tham số Phí cổng MDR &amp; Chi phí Trợ giá P&amp;L
          </h4>
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: 'vnpayMdrPct', label: 'VNPay MDR (%)' },
              { key: 'momoMdrPct', label: 'MoMo MDR (%)' },
              { key: 'zalopayMdrPct', label: 'ZaloPay MDR (%)' },
              { key: 'bankMdrPct', label: 'Ngân hàng / VietQR (%)' },
              { key: 'defaultShopCommissionPct', label: 'Hoa hồng Shop chuẩn (%)' },
              { key: 'defaultSpaCommissionPct', label: 'Hoa hồng Spa chuẩn (%)' },
            ].map((f) => (
              <div key={f.key}>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">{f.label}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="35"
                  data-testid={`admin-pnl-cfg-${f.key}`}
                  value={cfgDraft[f.key] ?? 0}
                  onChange={(e) => setCfgDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold tabular-nums"
                />
              </div>
            ))}
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Trợ giá Freeship / đơn (đ)</label>
              <input
                type="number"
                step="1000"
                min="0"
                data-testid="admin-pnl-cfg-freeshipSubsidyPerOrder"
                value={cfgDraft.freeshipSubsidyPerOrder ?? 0}
                onChange={(e) => setCfgDraft((p) => ({ ...p, freeshipSubsidyPerOrder: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Định phí vận hành / tháng (đ)</label>
              <input
                type="number"
                step="500000"
                min="0"
                data-testid="admin-pnl-cfg-operatingFixedCost"
                value={cfgDraft.operatingFixedCost ?? 0}
                onChange={(e) => setCfgDraft((p) => ({ ...p, operatingFixedCost: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            data-testid="admin-pnl-save-cfg-btn"
            disabled={savingCfg}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingCfg ? 'Đang lưu...' : 'Lưu tham số & Tính lại P&L'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminPlatformPnlPanel;
