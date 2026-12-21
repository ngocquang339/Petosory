import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Filter,
  Users,
  SearchX,
  MapPin,
  AlertTriangle,
  TrendingUp,
  Target,
  Download,
  Save,
  RefreshCw,
  CheckCircle2,
  UserPlus,
  Flame,
} from 'lucide-react';
import {
  DEFAULT_BI_ASSUMPTIONS,
  executiveBiService,
} from '../../services/executiveBiService';
import { formatCurrency } from '../../utils/helpers';

const cohortCellClass = (pct) => {
  if (pct === null || pct === undefined) return 'bg-slate-100 dark:bg-slate-800 text-slate-400';
  if (pct >= 45) return 'bg-emerald-600 text-white font-black';
  if (pct >= 32) return 'bg-emerald-500/85 text-white font-bold';
  if (pct >= 22) return 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 font-bold';
  return 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 font-bold';
};

const heatFillColor = (d) => {
  if (d.heatLevel === 'CRITICAL_GAP') return '#e11d48'; // rose-600 — hot demand + severe supply shortage
  if (d.heatLevel === 'HOT') return '#f97316'; // orange-500 — dense demand
  if (d.heatLevel === 'MEDIUM') return '#0ea5e9'; // sky-500
  return '#64748b'; // slate-500
};

export const AdminExecutiveBiPanel = ({ initialSection = 'funnel', onNotify }) => {
  const [section, setSection] = useState(initialSection); // 'funnel' | 'retention' | 'search_gap' | 'heatmap'
  const [channel, setChannel] = useState('ALL'); // 'ALL' | 'SHOP' | 'SPA'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // CAC/LTV assumption form
  const [assumptionsDraft, setAssumptionsDraft] = useState(DEFAULT_BI_ASSUMPTIONS);
  const [savingAssumptions, setSavingAssumptions] = useState(false);

  // Search gap filters & inline BD assignment state
  const [gapChannelFilter, setGapChannelFilter] = useState('ALL');
  const [gapStatusFilter, setGapStatusFilter] = useState('ALL');
  const [bdAssignees, setBdAssignees] = useState({});
  const [updatingGapKey, setUpdatingGapKey] = useState(null);

  // Demand heatmap selected district
  const [selectedDistrictName, setSelectedDistrictName] = useState('Hà Đông');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const loadBi = useCallback(
    async (ch = channel) => {
      setLoading(true);
      try {
        const res = await executiveBiService.getOverview(ch);
        setData(res);
        if (res?.assumptions) setAssumptionsDraft(res.assumptions);
      } catch (err) {
        onNotify?.('error', err.message || 'Không thể tải dữ liệu Executive BI');
      } finally {
        setLoading(false);
      }
    },
    [channel, onNotify]
  );

  useEffect(() => {
    loadBi(channel);
  }, [loadBi, channel]);

  const funnel = data?.funnel || null;
  const retentionLtv = data?.retentionLtv || null;
  const searchGaps = data?.searchGaps || { rows: [] };
  const heatmap = data?.demandHeatmap || { districts: [] };

  const filteredGaps = useMemo(() => {
    return (searchGaps.rows || []).filter((r) => {
      if (gapChannelFilter !== 'ALL' && r.channel !== gapChannelFilter) return false;
      if (gapStatusFilter !== 'ALL' && r.bdStatus !== gapStatusFilter) return false;
      return true;
    });
  }, [searchGaps.rows, gapChannelFilter, gapStatusFilter]);

  const selectedDistrict = useMemo(() => {
    const list = heatmap.districts || [];
    return list.find((d) => d.district === selectedDistrictName) || list[0] || null;
  }, [heatmap.districts, selectedDistrictName]);

  const handleSaveAssumptions = async (e) => {
    e.preventDefault();
    setSavingAssumptions(true);
    try {
      const res = await executiveBiService.saveAssumptions({
        monthlyMarketingSpendVnd: Number(assumptionsDraft.monthlyMarketingSpendVnd),
        newCustomersAcquired: Number(assumptionsDraft.newCustomersAcquired),
        avgGrossMarginPct: Number(assumptionsDraft.avgGrossMarginPct),
        avgCustomerLifespanMonths: Number(assumptionsDraft.avgCustomerLifespanMonths),
        targetLtvCacRatio: Number(assumptionsDraft.targetLtvCacRatio),
        channel,
      });
      setData(res);
      if (res?.assumptions) setAssumptionsDraft(res.assumptions);
      onNotify?.('success', 'Đã cập nhật tham số Marketing Spend & tính lại mô hình CAC / LTV!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu tham số CAC / LTV');
    } finally {
      setSavingAssumptions(false);
    }
  };

  const handleGapAction = async (gap, nextStatus) => {
    setUpdatingGapKey(gap.normalizedKeyword);
    try {
      const res = await executiveBiService.updateSearchGapAction(gap.keyword, {
        keyword: gap.keyword,
        channel: gap.channel,
        district: gap.district,
        categoryHint: gap.categoryHint,
        searchCount: gap.searchCount,
        avgResultCount: gap.avgResultCount,
        bdStatus: nextStatus,
        bdAssignee: bdAssignees[gap.normalizedKeyword]?.trim() || gap.bdAssignee || 'Đội BD Mở rộng Thị trường',
        bdNote: gap.bdNote || '',
        channelFilter: channel,
      });
      setData(res);
      onNotify?.(
        'success',
        nextStatus === 'PARTNER_ONBOARDED'
          ? `Đã đánh dấu "${gap.keyword}" (${gap.district}) đã có đối tác cung ứng!`
          : `Đã giao đội BD săn đối tác cho từ khóa "${gap.keyword}" (${gap.district})!`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật trạng thái khoảng trống tìm kiếm');
    } finally {
      setUpdatingGapKey(null);
    }
  };

  const handleExportSearchGapsCsv = () => {
    const header = [
      'TuKhoa',
      'Kenh',
      'KhuVuc',
      'GoiYNganhHang',
      'LuotTimKiem',
      'KetQuaTrungBinh',
      'DiemCoHoiBD',
      'TrangThaiBD',
      'NguoiPhuTrach',
      'GhiChuBD',
    ];
    const rows = filteredGaps.map((g) => [
      `"${String(g.keyword || '').replace(/"/g, '""')}"`,
      g.channel,
      `"${String(g.district || '').replace(/"/g, '""')}"`,
      `"${String(g.categoryHint || '').replace(/"/g, '""')}"`,
      g.searchCount,
      g.avgResultCount,
      g.opportunityScore,
      g.bdStatus,
      `"${String(g.bdAssignee || '').replace(/"/g, '""')}"`,
      `"${String(g.bdNote || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petosory-search-gap-bd-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-xs font-bold text-slate-500">
        Đang tổng hợp dữ liệu Executive BI &amp; Bản đồ khoảng trống thị trường...
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs" data-testid="admin-executive-bi-panel">
      {/* ==================== SECTION 1: FUNNEL ANALYTICS ==================== */}
      {section === 'funnel' && funnel && (
        <div className="space-y-5" data-testid="admin-bi-funnel-section">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Filter className="w-5 h-5 text-rose-500 shrink-0" />
                  Phân tích Hành vi &amp; Phễu Chuyển đổi 6 Bước (Funnel Analytics)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Theo dõi tỷ lệ chuyển đổi và rơi rớt (Drop-off) qua từng điểm chạm từ Truy cập đến Thanh toán thành công để phát hiện chính xác nút thắt UX.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'Toàn sàn (Shop + Spa)' },
                  { id: 'SHOP', label: 'Mua sắm Pet Shop' },
                  { id: 'SPA', label: 'Đặt lịch Spa / Thú y' },
                ].map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`admin-bi-funnel-ch-${ch.id}`}
                    onClick={() => setChannel(ch.id)}
                    className={`px-3 py-1.5 rounded-xl font-extrabold cursor-pointer transition-colors ${
                      channel === ch.id
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => loadBi(channel)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
                  title="Làm mới dữ liệu"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Funnel Executive Summary + Biggest Bottleneck Alert */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-bold text-slate-500">Tổng lượt truy cập</div>
                <div className="text-lg font-black text-slate-900 dark:text-white mt-1" data-testid="admin-bi-funnel-visits">
                  {Number(funnel.totalVisits || 0).toLocaleString('vi-VN')}
                </div>
                <div className="text-[11px] text-slate-500">Live telemetry: +{funnel.liveTrackedEventsCount || 0} sự kiện</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Thanh toán thành công</div>
                <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1" data-testid="admin-bi-funnel-success">
                  {Number(funnel.totalSuccess || 0).toLocaleString('vi-VN')}
                </div>
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300">
                  Tỷ lệ chuyển đổi tổng: <strong>{funnel.overallConversionPct}%</strong>
                </div>
              </div>
              {funnel.biggestBottleneck && (
                <div
                  data-testid="admin-bi-funnel-bottleneck"
                  className="md:col-span-2 p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 space-y-1"
                >
                  <div className="text-[11px] font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    NÚT THẮT UX LỚN NHẤT: {funnel.biggestBottleneck.label} (Rơi {funnel.biggestBottleneck.dropOffPct}%)
                  </div>
                  <p className="text-[11px] font-semibold text-rose-900/90 dark:text-rose-200">
                    Đề xuất ưu tiên Product/UX: {funnel.biggestBottleneck.uxHint}
                  </p>
                </div>
              )}
            </div>

            {/* 6-Stage Horizontal Funnel Bars */}
            <div className="space-y-3 pt-2 tabular-nums">
              {funnel.stages.map((st, idx) => {
                const isWorst = funnel.biggestBottleneck?.id === st.id;
                const widthPct = Math.max(8, Math.round((st.count / Math.max(1, funnel.totalVisits)) * 100));
                return (
                  <div
                    key={st.id}
                    data-testid={`admin-bi-funnel-stage-${st.id}`}
                    className={`p-3.5 rounded-2xl border ${
                      isWorst
                        ? 'border-rose-300 dark:border-rose-700 bg-rose-50/30 dark:bg-rose-950/15'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{st.label}</span>
                        {isWorst && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                            DROP-OFF CAO NHẤT
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px]">
                        <span className="font-black text-slate-900 dark:text-white text-xs">
                          {Number(st.count).toLocaleString('vi-VN')} lượt
                        </span>
                        {idx > 0 && (
                          <>
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-bold">
                              Chuyển tiếp: {st.stepConversionPct}%
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300 font-bold">
                              Rơi: -{st.dropOffPct}% ({Number(st.dropOffCount).toLocaleString('vi-VN')})
                            </span>
                          </>
                        )}
                        <span className="text-slate-500 font-semibold">Tích lũy: {st.cumulativePct}%</span>
                      </div>
                    </div>
                    <div className="w-full h-3.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full rounded-full transition-all ${
                          isWorst
                            ? 'bg-gradient-to-r from-rose-500 to-rose-600'
                            : idx === 5
                            ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                            : 'bg-gradient-to-r from-sky-500 to-indigo-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SECTION 2: COHORT RETENTION & CAC vs LTV ==================== */}
      {section === 'retention' && retentionLtv && (
        <div className="space-y-5" data-testid="admin-bi-retention-section">
          {/* Top 5 Retention & LTV/CAC KPIs */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-500 shrink-0" />
                Chỉ số Giữ chân (Cohort Retention 7/30/90 ngày) &amp; Kinh tế Khách hàng (CAC vs LTV)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đo lường tỷ lệ khách quay lại theo từng tháng gia nhập, tần suất mua lặp lại và tỷ số sức khỏe tăng trưởng LTV / CAC.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 tabular-nums">
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Retention D7 / D30 / D90</div>
                <div className="text-base font-black text-emerald-900 dark:text-emerald-100 mt-1">
                  {retentionLtv.summary.avgD7Pct}% / {retentionLtv.summary.avgD30Pct}% / {retentionLtv.summary.avgD90Pct}%
                </div>
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300">Trung bình 6 cohort gần nhất</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60">
                <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">Tần suất mua lặp lại</div>
                <div className="text-base font-black text-sky-900 dark:text-sky-100 mt-1">
                  {retentionLtv.summary.repeatPurchaseFrequencyPerQuarter} đơn / quý
                </div>
                <div className="text-[11px] text-sky-700/80 dark:text-sky-300">
                  Khách quay lại: {retentionLtv.summary.repeatCustomerRatePct}% • AOV: {formatCurrency(retentionLtv.summary.aov)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
                <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Chi phí thu hút 1 khách (CAC)</div>
                <div className="text-base font-black text-rose-900 dark:text-rose-100 mt-1" data-testid="admin-bi-cac-value">
                  {formatCurrency(retentionLtv.summary.cacVnd)}
                </div>
                <div className="text-[11px] text-rose-700/80 dark:text-rose-300">
                  Hoàn vốn CAC: {retentionLtv.summary.cacPaybackMonths} tháng
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60">
                <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Giá trị vòng đời ròng (LTV)</div>
                <div className="text-base font-black text-indigo-900 dark:text-indigo-100 mt-1" data-testid="admin-bi-ltv-value">
                  {formatCurrency(retentionLtv.summary.contributionLtvVnd)}
                </div>
                <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300">
                  GMV vòng đời: {formatCurrency(retentionLtv.summary.grossLtvVnd)}
                </div>
              </div>

              <div
                className={`p-3.5 rounded-2xl border col-span-2 lg:col-span-1 ${
                  retentionLtv.summary.isHealthyUnitEcon
                    ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                    : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
                }`}
              >
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Target className="w-3.5 h-3.5" /> Tỷ số LTV / CAC
                </div>
                <div className="text-xl font-black text-slate-900 dark:text-white mt-1" data-testid="admin-bi-ltv-cac-ratio">
                  {retentionLtv.summary.ltvCacRatio}x
                </div>
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {retentionLtv.summary.isHealthyUnitEcon
                    ? `Đạt chuẩn (>= ${retentionLtv.summary.targetLtvCacRatio}x)`
                    : `Dưới ngưỡng mục tiêu (${retentionLtv.summary.targetLtvCacRatio}x)`}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Cohort Retention Matrix */}
            <div className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Ma trận Cohort Retention theo tháng gia nhập (D7 / D30 / D90)
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                      <th className="py-2 pr-3 font-extrabold">Cohort tháng</th>
                      <th className="py-2 px-2 font-extrabold text-right">Khách mới</th>
                      <th className="py-2 px-2 font-extrabold text-center">Sau 7 ngày (D7)</th>
                      <th className="py-2 px-2 font-extrabold text-center">Sau 30 ngày (D30)</th>
                      <th className="py-2 px-2 font-extrabold text-center">Sau 90 ngày (D90)</th>
                      <th className="py-2 pl-2 font-extrabold text-right">Đơn TB/khách</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {(retentionLtv.cohorts || []).map((c) => (
                      <tr key={c.cohort}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-slate-900 dark:text-white">{c.cohort}</td>
                        <td className="py-2.5 px-2 text-right font-bold">{c.newUsers}</td>
                        <td className="py-2 px-1.5 text-center">
                          <span className={`inline-block w-16 py-1 rounded-lg text-[11px] ${cohortCellClass(c.d7Pct)}`}>
                            {c.d7Pct !== null ? `${c.d7Pct}%` : '—'}
                          </span>
                        </td>
                        <td className="py-2 px-1.5 text-center">
                          <span className={`inline-block w-16 py-1 rounded-lg text-[11px] ${cohortCellClass(c.d30Pct)}`}>
                            {c.d30Pct !== null ? `${c.d30Pct}%` : 'Chờ đủ 30d'}
                          </span>
                        </td>
                        <td className="py-2 px-1.5 text-center">
                          <span className={`inline-block w-16 py-1 rounded-lg text-[11px] ${cohortCellClass(c.d90Pct)}`}>
                            {c.d90Pct !== null ? `${c.d90Pct}%` : 'Chờ đủ 90d'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right font-bold text-slate-700 dark:text-slate-200">
                          {c.repeatOrdersPerUser}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live CAC / LTV Scenario Modeler */}
            <form
              onSubmit={handleSaveAssumptions}
              className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
            >
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-rose-500" />
                Tham số Đầu vào Mô hình CAC / LTV
              </h4>
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Ngân sách Marketing thu hút khách mới / tháng (đ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100000"
                    data-testid="admin-bi-cfg-spend"
                    value={assumptionsDraft.monthlyMarketingSpendVnd ?? 42000000}
                    onChange={(e) =>
                      setAssumptionsDraft((p) => ({ ...p, monthlyMarketingSpendVnd: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Khách mới / tháng</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    data-testid="admin-bi-cfg-acquired"
                    value={assumptionsDraft.newCustomersAcquired ?? 620}
                    onChange={(e) =>
                      setAssumptionsDraft((p) => ({ ...p, newCustomersAcquired: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Biên gộp sàn (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="95"
                    step="0.5"
                    data-testid="admin-bi-cfg-margin"
                    value={assumptionsDraft.avgGrossMarginPct ?? 22}
                    onChange={(e) =>
                      setAssumptionsDraft((p) => ({ ...p, avgGrossMarginPct: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Vòng đời TB (tháng)</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    step="1"
                    data-testid="admin-bi-cfg-lifespan"
                    value={assumptionsDraft.avgCustomerLifespanMonths ?? 14}
                    onChange={(e) =>
                      setAssumptionsDraft((p) => ({ ...p, avgCustomerLifespanMonths: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Mục tiêu LTV/CAC</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    step="0.5"
                    value={assumptionsDraft.targetLtvCacRatio ?? 3}
                    onChange={(e) =>
                      setAssumptionsDraft((p) => ({ ...p, targetLtvCacRatio: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                data-testid="admin-bi-save-assumptions-btn"
                disabled={savingAssumptions}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingAssumptions ? 'Đang tính lại...' : 'Lưu tham số & Tính lại CAC / LTV'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== SECTION 3: SEARCH GAP ANALYSIS (BD SUPPLY QUEUE) ==================== */}
      {section === 'search_gap' && (
        <div className="space-y-5" data-testid="admin-bi-search-gap-section">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <SearchX className="w-5 h-5 text-rose-500 shrink-0" />
                  Phân tích Từ khóa &amp; Khoảng trống Nguồn cung (Search Gap Analysis)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tự động gom các từ khóa khách hàng tìm nhiều trên Cửa hàng &amp; Bản đồ Spa nhưng trả về 0–2 kết quả — giúp đội Phát triển Thị trường (BD) săn đúng đối tác theo quận/ngành hàng.
                </p>
              </div>
              <button
                type="button"
                data-testid="admin-bi-export-gaps-btn"
                onClick={handleExportSearchGapsCsv}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất danh sách BD (CSV)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
                <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Nhu cầu chưa được đáp ứng</div>
                <div className="text-lg font-black text-rose-900 dark:text-rose-100 mt-1" data-testid="admin-bi-unmet-volume">
                  {Number(searchGaps.totalUnmetSearchVolume || 0).toLocaleString('vi-VN')} lượt tìm
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Khoảng trống đang mở</div>
                <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1" data-testid="admin-bi-open-gaps">
                  {searchGaps.openGapsCount || 0} từ khóa
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60">
                <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">Đội BD đang săn đối tác</div>
                <div className="text-lg font-black text-sky-900 dark:text-sky-100 mt-1">
                  {searchGaps.bdAssignedCount || 0} từ khóa
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Đã bổ sung nguồn cung</div>
                <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1">
                  {searchGaps.onboardedCount || 0} từ khóa
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {['ALL', 'SHOP', 'SPA'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setGapChannelFilter(c)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                      gapChannelFilter === c
                        ? 'bg-slate-900 text-white dark:bg-rose-600'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {c === 'ALL' ? 'Tất cả kênh' : c === 'SHOP' ? 'Sản phẩm (Shop)' : 'Dịch vụ (Spa)'}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'ALL', label: 'Tất cả' },
                  { id: 'OPEN', label: 'Chưa xử lý' },
                  { id: 'BD_ASSIGNED', label: 'BD đang săn' },
                  { id: 'PARTNER_ONBOARDED', label: 'Đã có cung' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setGapStatusFilter(st.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                      gapStatusFilter === st.id
                        ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Gap Rows */}
            <div className="space-y-2.5">
              {filteredGaps.map((gap) => (
                <div
                  key={gap.normalizedKeyword}
                  data-testid={`admin-bi-gap-row-${gap.normalizedKeyword}`}
                  data-bd-status={gap.bdStatus}
                  className={`p-4 rounded-2xl border ${
                    gap.bdStatus === 'PARTNER_ONBOARDED'
                      ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/30 dark:bg-emerald-950/15'
                      : gap.isLiveDiscovered
                      ? 'border-rose-300 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          &ldquo;{gap.keyword}&rdquo;
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-[10px] font-black">
                          {gap.channel === 'SPA' ? 'SPA' : 'SHOP'}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-900/40 text-sky-800 dark:text-sky-300 text-[10px] font-extrabold">
                          {gap.district}
                        </span>
                        {gap.isLiveDiscovered && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                            LIVE MỚI PHÁT HIỆN
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            gap.bdStatus === 'PARTNER_ONBOARDED'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : gap.bdStatus === 'BD_ASSIGNED'
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                          }`}
                        >
                          {gap.bdStatus === 'PARTNER_ONBOARDED'
                            ? 'ĐÃ CÓ NGUỒN CUNG'
                            : gap.bdStatus === 'BD_ASSIGNED'
                            ? `BD ĐANG SĂN • ${gap.bdAssignee}`
                            : 'CHƯA CÓ NGUỒN CUNG'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 tabular-nums">
                        <span>
                          Lượt tìm: <strong className="text-rose-600 dark:text-rose-400">{gap.searchCount}</strong>
                        </span>
                        <span>
                          KQ trả về TB: <strong>{gap.avgResultCount}</strong>
                        </span>
                        <span>
                          Điểm ưu tiên BD: <strong>{gap.opportunityScore}/100</strong>
                        </span>
                        <span>Gợi ý ngành: {gap.categoryHint}</span>
                      </div>
                      {gap.bdNote && (
                        <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                          Ghi chú BD: {gap.bdNote}
                        </p>
                      )}
                    </div>

                    {gap.bdStatus !== 'PARTNER_ONBOARDED' && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                        <input
                          type="text"
                          data-testid={`admin-bi-gap-assignee-${gap.normalizedKeyword}`}
                          value={bdAssignees[gap.normalizedKeyword] ?? gap.bdAssignee ?? ''}
                          onChange={(e) =>
                            setBdAssignees((p) => ({ ...p, [gap.normalizedKeyword]: e.target.value }))
                          }
                          placeholder="Tên nhân sự BD phụ trách..."
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs w-44"
                        />
                        <button
                          type="button"
                          data-testid={`admin-bi-gap-assign-${gap.normalizedKeyword}`}
                          disabled={updatingGapKey === gap.normalizedKeyword}
                          onClick={() => handleGapAction(gap, 'BD_ASSIGNED')}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Giao BD</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-bi-gap-onboard-${gap.normalizedKeyword}`}
                          disabled={updatingGapKey === gap.normalizedKeyword}
                          onClick={() => handleGapAction(gap, 'PARTNER_ONBOARDED')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Đã có cung</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SECTION 4: DEMAND HEATMAP (12 HANOI DISTRICTS) ==================== */}
      {section === 'heatmap' && (
        <div className="space-y-5" data-testid="admin-bi-heatmap-section">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-rose-500 shrink-0" />
                  Bản đồ nhiệt Nhu cầu theo Quận/Huyện Hà Nội (Demand Heatmap)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Hiển thị mật độ truy cập, tìm kiếm, tỷ lệ tìm kiếm không có kết quả và số đối tác hiện có tại từng quận để ra quyết định vùng ưu tiên chạy Ads &amp; mở rộng mạng lưới.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-rose-600">
                  <span className="w-3 h-3 rounded-full bg-rose-600" /> Thiếu cung nặng (Ưu tiên BD)
                </span>
                <span className="inline-flex items-center gap-1.5 text-orange-500">
                  <span className="w-3 h-3 rounded-full bg-orange-500" /> Nhu cầu rất nóng (Đẩy Ads)
                </span>
                <span className="inline-flex items-center gap-1.5 text-sky-500">
                  <span className="w-3 h-3 rounded-full bg-sky-500" /> Ổn định
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Interactive Spatial SVG Demand Heatmap of Hanoi Districts */}
              <div className="xl:col-span-7 rounded-2xl bg-slate-950 p-4 border border-slate-800 relative overflow-hidden">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 mb-2">
                  <span>Bản đồ nhiệt Mật độ Nhu cầu • 12 Quận Nội &amp; Ven Đô Hà Nội</span>
                  <span>Bấm vào từng quận để xem phân tích chi tiết</span>
                </div>
                <svg
                  viewBox="0 0 600 380"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Bản đồ nhiệt nhu cầu thú cưng theo 12 quận Hà Nội"
                >
                  {/* Red River visual contour */}
                  <path
                    d="M 270 15 Q 355 95 405 155 T 490 365"
                    fill="none"
                    stroke="#1e3a5f"
                    strokeWidth="16"
                    strokeLinecap="round"
                    opacity="0.7"
                  />
                  <text x="415" y="75" fill="#38bdf8" fontSize="10" fontWeight="700" opacity="0.75">
                    Sông Hồng
                  </text>

                  {(heatmap.districts || []).map((d) => {
                    const radius = 22 + Math.round((d.demandScore / 100) * 24);
                    const color = heatFillColor(d);
                    const isSelected = selectedDistrict?.district === d.district;
                    return (
                      <g
                        key={d.district}
                        data-testid={`admin-bi-heatmap-pin-${d.district}`}
                        onClick={() => setSelectedDistrictName(d.district)}
                        className="cursor-pointer"
                      >
                        <circle cx={d.x} cy={d.y} r={radius + 12} fill={color} opacity={isSelected ? 0.35 : 0.16} />
                        <circle
                          cx={d.x}
                          cy={d.y}
                          r={radius}
                          fill={color}
                          opacity={isSelected ? 0.95 : 0.78}
                          stroke={isSelected ? '#ffffff' : '#0f172a'}
                          strokeWidth={isSelected ? 3 : 1.5}
                        />
                        <text
                          x={d.x}
                          y={d.y - 2}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="800"
                        >
                          {d.district}
                        </text>
                        <text
                          x={d.x}
                          y={d.y + 11}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="9"
                          fontWeight="700"
                        >
                          {d.demandScore}đ • {d.unmetDemandPct}% hụt
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Right: Selected District Executive Card + Top Expansion Signals */}
              <div className="xl:col-span-5 space-y-4">
                {selectedDistrict && (
                  <div
                    data-testid="admin-bi-heatmap-selected-card"
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3 tabular-nums"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-slate-500">Quận đang chọn ({selectedDistrict.zone})</div>
                        <h4 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Flame className="w-4 h-4 text-rose-500" />
                          Quận {selectedDistrict.district}
                        </h4>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white font-black text-xs">
                        Điểm nhiệt: {selectedDistrict.demandScore}/100
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold text-slate-500">Lượt truy cập</div>
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          {Number(selectedDistrict.visits).toLocaleString('vi-VN')}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold text-slate-500">Lượt tìm kiếm</div>
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          {Number(selectedDistrict.searches).toLocaleString('vi-VN')}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold text-slate-500">Tìm kiếm hụt (0 KQ)</div>
                        <div className="text-sm font-black text-rose-600">
                          {selectedDistrict.zeroResultSearches} ({selectedDistrict.unmetDemandPct}%)
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold text-slate-500">Đối tác Spa/Shop hiện có</div>
                        <div className="text-sm font-black text-emerald-600">
                          {selectedDistrict.activePartners} cơ sở
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-bold text-[11px]">
                      Khuyến nghị Ban điều hành: {selectedDistrict.strategicAction}
                    </div>
                  </div>
                )}

                {/* Ranked Table of All 12 Districts */}
                <div className="max-h-64 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                    <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="py-2 px-3 font-extrabold">Quận</th>
                        <th className="py-2 px-2 font-extrabold text-right">Tìm kiếm</th>
                        <th className="py-2 px-2 font-extrabold text-right">Hụt cung</th>
                        <th className="py-2 px-3 font-extrabold text-right">Đối tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                      {(heatmap.districts || []).map((d) => (
                        <tr
                          key={d.district}
                          onClick={() => setSelectedDistrictName(d.district)}
                          className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/40 ${
                            selectedDistrict?.district === d.district ? 'bg-rose-50/70 dark:bg-rose-950/30 font-bold' : ''
                          }`}
                        >
                          <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{d.district}</td>
                          <td className="py-2 px-2 text-right">{Number(d.searches).toLocaleString('vi-VN')}</td>
                          <td className="py-2 px-2 text-right text-rose-600 font-bold">{d.unmetDemandPct}%</td>
                          <td className="py-2 px-3 text-right">{d.activePartners}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminExecutiveBiPanel;
