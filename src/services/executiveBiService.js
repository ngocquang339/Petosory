// Self-contained Executive BI & Market Gap Analytics Service (Module 8).
// NOTE: Zero Vite-only imports so both Node ESM (server/checkoutServer.mjs) and Vite import cleanly.

const API_BASE = '/api';

export const FUNNEL_STAGES = [
  {
    id: 'VISIT',
    label: '1. Truy cập nền tảng',
    shortLabel: 'Truy cập',
    uxHint: 'Tối ưu tốc độ tải trang (LCP), SEO landing page và thông điệp ưu đãi trang chủ.',
  },
  {
    id: 'SEARCH',
    label: '2. Tìm kiếm / Lọc danh mục',
    shortLabel: 'Tìm kiếm',
    uxHint: 'Cải thiện thanh tìm kiếm gợi ý từ khóa, bộ lọc theo loài/giống thú cưng và danh mục nổi bật.',
  },
  {
    id: 'VIEW_DETAIL',
    label: '3. Xem chi tiết SP / Spa',
    shortLabel: 'Xem chi tiết',
    uxHint: 'Bổ sung ảnh thực tế, đánh giá xác thực, giá minh bạch theo cân nặng và khoảng cách tới tiệm.',
  },
  {
    id: 'ADD_TO_CART_OR_SLOT',
    label: '4. Thêm giỏ hàng / Chọn khung giờ',
    shortLabel: 'Thêm giỏ / Chọn giờ',
    uxHint: 'Hiển thị rõ tồn kho, khung giờ trống gần nhất, combo gợi ý và nút CTA nổi bật trên mobile.',
  },
  {
    id: 'ENTER_INFO',
    label: '5. Nhập thông tin nhận hàng / Bé cưng',
    shortLabel: 'Nhập thông tin',
    uxHint: 'Tự động điền sẵn địa chỉ & Hộ chiếu thú cưng (Shared Pet Passport) để giảm bước nhập tay.',
  },
  {
    id: 'PAYMENT_SUCCESS',
    label: '6. Thanh toán thành công',
    shortLabel: 'Thanh toán thành công',
    uxHint: 'Rút gọn luồng VietQR tự xác nhận, bổ sung ví MoMo/ZaloPay và hiển thị rõ phí ship/voucher trước khi bấm trả tiền.',
  },
];

export const VALID_FUNNEL_EVENTS = new Set(FUNNEL_STAGES.map((s) => s.id));

// Realistic 30-day behavioral funnel baselines (live telemetry events & live orders/bookings add directly on top!)
export const BASELINE_FUNNEL_COUNTS = {
  SHOP: {
    VISIT: 14800,
    SEARCH: 8920,
    VIEW_DETAIL: 5340,
    ADD_TO_CART_OR_SLOT: 2180,
    ENTER_INFO: 1290,
    PAYMENT_SUCCESS: 865,
  },
  SPA: {
    VISIT: 9400,
    SEARCH: 6150,
    VIEW_DETAIL: 3820,
    ADD_TO_CART_OR_SLOT: 1490,
    ENTER_INFO: 740,
    PAYMENT_SUCCESS: 548,
  },
};

export const DEFAULT_BI_ASSUMPTIONS = {
  id: 'default',
  monthlyMarketingSpendVnd: 42000000,
  newCustomersAcquired: 620,
  avgGrossMarginPct: 22,
  avgCustomerLifespanMonths: 14,
  targetLtvCacRatio: 3.0,
  updatedBy: 'System Seed',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

// Monthly cohort retention benchmarks (D7 / D30 / D90 %)
export const SEED_COHORT_RETENTION = [
  { cohort: '2026-07', newUsers: 390, d7Pct: 41.2, d30Pct: 28.5, d90Pct: 19.4, repeatOrdersPerUser: 2.8 },
  { cohort: '2026-08', newUsers: 435, d7Pct: 43.0, d30Pct: 30.1, d90Pct: 21.2, repeatOrdersPerUser: 2.9 },
  { cohort: '2026-09', newUsers: 488, d7Pct: 45.5, d30Pct: 32.4, d90Pct: 23.0, repeatOrdersPerUser: 3.1 },
  { cohort: '2026-10', newUsers: 530, d7Pct: 47.1, d30Pct: 34.8, d90Pct: null, repeatOrdersPerUser: 2.5 },
  { cohort: '2026-11', newUsers: 585, d7Pct: 49.4, d30Pct: 36.2, d90Pct: null, repeatOrdersPerUser: 2.1 },
  { cohort: '2026-12', newUsers: 620, d7Pct: 52.3, d30Pct: null, d90Pct: null, repeatOrdersPerUser: 1.6 },
];

export const SEED_SEARCH_GAPS = [
  {
    id: 'gap-cat-go-thong',
    keyword: 'cát gỗ thông',
    normalizedKeyword: 'cat go thong',
    channel: 'SHOP',
    district: 'Cầu Giấy',
    categoryHint: 'Vệ sinh & Cát mèo hữu cơ',
    searchCount: 318,
    avgResultCount: 0,
    bdStatus: 'OPEN',
    bdAssignee: '',
    bdNote: '',
  },
  {
    id: 'gap-spa-tho',
    keyword: 'spa thỏ',
    normalizedKeyword: 'spa tho',
    channel: 'SPA',
    district: 'Đống Đa',
    categoryHint: 'Spa thú nhỏ / Exotic Pet',
    searchCount: 245,
    avgResultCount: 0,
    bdStatus: 'OPEN',
    bdAssignee: '',
    bdNote: '',
  },
  {
    id: 'gap-tam-cho-to-ha-dong',
    keyword: 'tắm chó to quận Hà Đông',
    normalizedKeyword: 'tam cho to quan ha dong',
    channel: 'SPA',
    district: 'Hà Đông',
    categoryHint: 'Grooming chó giống lớn (>25kg)',
    searchCount: 212,
    avgResultCount: 1,
    bdStatus: 'BD_ASSIGNED',
    bdAssignee: 'Lê Minh Tú (BD Tây Nam HN)',
    bdNote: 'Đang đàm phán onboard 2 tiệm có bồn lớn chuyên Alaska/Golden tại KĐT Văn Phú.',
  },
  {
    id: 'gap-hat-khong-ngu-coc-meo-than',
    keyword: 'hạt không ngũ cốc cho mèo bị thận',
    normalizedKeyword: 'hat khong ngu coc cho meo bi than',
    channel: 'SHOP',
    district: 'Hai Bà Trưng',
    categoryHint: 'Thức ăn thú y đặc trị (Renal)',
    searchCount: 184,
    avgResultCount: 0,
    bdStatus: 'OPEN',
    bdAssignee: '',
    bdNote: '',
  },
  {
    id: 'gap-khach-san-meo-long-bien',
    keyword: 'khách sạn mèo phòng kính Long Biên',
    normalizedKeyword: 'khach san meo phong kinh long bien',
    channel: 'SPA',
    district: 'Long Biên',
    categoryHint: 'Boarding tách khu riêng cho mèo',
    searchCount: 162,
    avgResultCount: 0,
    bdStatus: 'OPEN',
    bdAssignee: '',
    bdNote: '',
  },
  {
    id: 'gap-cat-long-alaska-nam-tu-liem',
    keyword: 'cắt lông chó Alaska tại nhà Nam Từ Liêm',
    normalizedKeyword: 'cat long cho alaska tai nha nam tu liem',
    channel: 'SPA',
    district: 'Nam Từ Liêm',
    categoryHint: 'Grooming tận nhà / Pet Taxi',
    searchCount: 139,
    avgResultCount: 1,
    bdStatus: 'OPEN',
    bdAssignee: '',
    bdNote: '',
  },
];

// Hanoi 12-district demand heatmap metadata & spatial positions (viewBox 0 0 600 380)
export const HANOI_HEATMAP_DISTRICTS = [
  { id: 'Bắc Từ Liêm', baseVisits: 1320, baseSearches: 780, baseZeroResults: 145, x: 155, y: 78, zone: 'Tây Bắc' },
  { id: 'Tây Hồ', baseVisits: 2480, baseSearches: 1590, baseZeroResults: 112, x: 285, y: 72, zone: 'Nội thành Bắc' },
  { id: 'Long Biên', baseVisits: 2150, baseSearches: 1410, baseZeroResults: 265, x: 455, y: 122, zone: 'Đông sông Hồng' },
  { id: 'Nam Từ Liêm', baseVisits: 2390, baseSearches: 1520, baseZeroResults: 284, x: 125, y: 175, zone: 'Tây HN' },
  { id: 'Cầu Giấy', baseVisits: 4320, baseSearches: 2890, baseZeroResults: 310, x: 218, y: 145, zone: 'Trung tâm Tây' },
  { id: 'Ba Đình', baseVisits: 2890, baseSearches: 1740, baseZeroResults: 96, x: 295, y: 142, zone: 'Lõi trung tâm' },
  { id: 'Hoàn Kiếm', baseVisits: 2640, baseSearches: 1620, baseZeroResults: 82, x: 365, y: 158, zone: 'Lõi trung tâm' },
  { id: 'Đống Đa', baseVisits: 4680, baseSearches: 3120, baseZeroResults: 220, x: 285, y: 205, zone: 'Lõi trung tâm' },
  { id: 'Hai Bà Trưng', baseVisits: 3420, baseSearches: 2210, baseZeroResults: 178, x: 375, y: 222, zone: 'Trung tâm Đông' },
  { id: 'Thanh Xuân', baseVisits: 3560, baseSearches: 2380, baseZeroResults: 195, x: 235, y: 262, zone: 'Tây Nam' },
  { id: 'Hoàng Mai', baseVisits: 2510, baseSearches: 1640, baseZeroResults: 298, x: 375, y: 300, zone: 'Nam HN' },
  { id: 'Hà Đông', baseVisits: 3180, baseSearches: 2240, baseZeroResults: 412, x: 155, y: 312, zone: 'Tây Nam Mở rộng' },
];

export function normalizeVietnameseKeyword(raw = '') {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchHanoiDistrict(rawText = '') {
  const norm = normalizeVietnameseKeyword(rawText);
  if (!norm) return null;
  for (const d of HANOI_HEATMAP_DISTRICTS) {
    if (norm.includes(normalizeVietnameseKeyword(d.id))) return d.id;
  }
  return null;
}

/**
 * 1. Funnel Analytics Engine (6 stages, step-to-step conversion & drop-off bottleneck detection).
 */
export function computeFunnelAnalytics({
  telemetryEvents = [],
  orders = [],
  bookings = [],
  channel = 'ALL',
}) {
  const ch = ['SHOP', 'SPA'].includes(String(channel || '').toUpperCase())
    ? String(channel).toUpperCase()
    : 'ALL';

  const counts = {};
  for (const st of FUNNEL_STAGES) {
    if (ch === 'SHOP') counts[st.id] = BASELINE_FUNNEL_COUNTS.SHOP[st.id];
    else if (ch === 'SPA') counts[st.id] = BASELINE_FUNNEL_COUNTS.SPA[st.id];
    else counts[st.id] = BASELINE_FUNNEL_COUNTS.SHOP[st.id] + BASELINE_FUNNEL_COUNTS.SPA[st.id];
  }

  for (const ev of telemetryEvents || []) {
    if (!VALID_FUNNEL_EVENTS.has(ev.eventType)) continue;
    if (ch !== 'ALL' && ev.channel !== ch) continue;
    counts[ev.eventType] = (counts[ev.eventType] || 0) + 1;
  }

  // Blend live completed Shop orders & Spa bookings into PAYMENT_SUCCESS
  const paidOrders = (orders || []).filter(
    (o) => !['CANCELLED', 'REFUNDED'].includes(String(o?.status || '').toUpperCase())
  ).length;
  const confirmedBookings = (bookings || []).filter(
    (b) => !['CANCELLED', 'REJECTED'].includes(String(b?.status || '').toUpperCase())
  ).length;
  if (ch === 'ALL' || ch === 'SHOP') counts.PAYMENT_SUCCESS += paidOrders;
  if (ch === 'ALL' || ch === 'SPA') counts.PAYMENT_SUCCESS += confirmedBookings;

  const topCount = Math.max(1, counts.VISIT);
  const stages = FUNNEL_STAGES.map((st, idx) => {
    const val = counts[st.id] || 0;
    const prevVal = idx === 0 ? val : Math.max(1, counts[FUNNEL_STAGES[idx - 1].id] || 1);
    const stepConversionPct = idx === 0 ? 100 : Number(Math.min(100, (val / prevVal) * 100).toFixed(1));
    const dropOffCount = idx === 0 ? 0 : Math.max(0, prevVal - val);
    const dropOffPct = idx === 0 ? 0 : Number(Math.max(0, 100 - stepConversionPct).toFixed(1));
    const cumulativePct = Number(Math.min(100, (val / topCount) * 100).toFixed(2));
    return {
      ...st,
      count: val,
      stepConversionPct,
      dropOffCount,
      dropOffPct,
      cumulativePct,
    };
  });

  const bottleneckCandidates = stages.slice(1);
  const biggestBottleneck = bottleneckCandidates.reduce(
    (worst, cur) => (cur.dropOffPct > (worst?.dropOffPct ?? -1) ? cur : worst),
    bottleneckCandidates[0]
  );

  const overallConversionPct = Number(((counts.PAYMENT_SUCCESS / topCount) * 100).toFixed(2));

  return {
    channel: ch,
    overallConversionPct,
    totalVisits: counts.VISIT,
    totalSuccess: counts.PAYMENT_SUCCESS,
    liveTrackedEventsCount: (telemetryEvents || []).length,
    stages,
    biggestBottleneck,
  };
}

/**
 * 2. Cohort Retention (D7/D30/D90) & Customer Lifetime Value (LTV vs CAC) Engine.
 */
export function computeRetentionAndLtvCac({
  orders = [],
  bookings = [],
  assumptions = DEFAULT_BI_ASSUMPTIONS,
}) {
  const cfg = { ...DEFAULT_BI_ASSUMPTIONS, ...(assumptions || {}) };

  const activeOrders = (orders || []).filter(
    (o) => !['CANCELLED', 'REFUNDED'].includes(String(o?.status || '').toUpperCase())
  );
  const activeBookings = (bookings || []).filter(
    (b) => !['CANCELLED', 'REJECTED'].includes(String(b?.status || '').toUpperCase())
  );

  // Measure live repeat frequency if real transactions exist, blended smoothly with baseline
  const txByCustomer = new Map();
  let liveTotalValue = 0;
  let liveTxCount = 0;
  for (const o of activeOrders) {
    const cid = String(o.userId || o.receiver?.phone || o.id);
    txByCustomer.set(cid, (txByCustomer.get(cid) || 0) + 1);
    liveTotalValue += Number(o.totalAmount) || 0;
    liveTxCount += 1;
  }
  for (const b of activeBookings) {
    const cid = String(b.userId || b.customerPhone || b.id);
    txByCustomer.set(cid, (txByCustomer.get(cid) || 0) + 1);
    liveTotalValue += Number(b.finalPrice ?? b.price) || 0;
    liveTxCount += 1;
  }

  const baselineAov = 415000;
  const aov =
    liveTxCount >= 3 ? Math.round((liveTotalValue + baselineAov * 10) / (liveTxCount + 10)) : baselineAov;

  const avgD7Pct = Number(
    (SEED_COHORT_RETENTION.reduce((s, c) => s + c.d7Pct, 0) / SEED_COHORT_RETENTION.length).toFixed(1)
  );
  const d30Rows = SEED_COHORT_RETENTION.filter((c) => c.d30Pct !== null);
  const avgD30Pct = Number((d30Rows.reduce((s, c) => s + c.d30Pct, 0) / d30Rows.length).toFixed(1));
  const d90Rows = SEED_COHORT_RETENTION.filter((c) => c.d90Pct !== null);
  const avgD90Pct = Number((d90Rows.reduce((s, c) => s + c.d90Pct, 0) / d90Rows.length).toFixed(1));

  // Repeat purchase frequency (orders per active customer per quarter / lifespan)
  const repeatPurchaseFrequencyPerQuarter = Number(
    (SEED_COHORT_RETENTION.reduce((s, c) => s + c.repeatOrdersPerUser, 0) / SEED_COHORT_RETENTION.length).toFixed(2)
  );
  const liveRepeatCustomers = Array.from(txByCustomer.values()).filter((n) => n >= 2).length;
  const repeatCustomerRatePct =
    txByCustomer.size >= 4
      ? Number(((liveRepeatCustomers / txByCustomer.size) * 100).toFixed(1))
      : 38.6;

  // CAC vs LTV math
  const spend = Math.max(0, Number(cfg.monthlyMarketingSpendVnd) || 0);
  const acquired = Math.max(1, Number(cfg.newCustomersAcquired) || 1);
  const cacVnd = Math.round(spend / acquired);

  const grossMarginRate = Math.max(0.01, Math.min(0.95, (Number(cfg.avgGrossMarginPct) || 22) / 100));
  const lifespanMonths = Math.max(1, Number(cfg.avgCustomerLifespanMonths) || 14);
  // Annualized purchases per month derived from quarterly repeat frequency (~0.85 orders/month for pet food + spa)
  const monthlyOrderRate = repeatPurchaseFrequencyPerQuarter / 3;
  const grossLtvVnd = Math.round(aov * monthlyOrderRate * lifespanMonths);
  const contributionLtvVnd = Math.round(grossLtvVnd * grossMarginRate);
  const ltvCacRatio = cacVnd > 0 ? Number((contributionLtvVnd / cacVnd).toFixed(2)) : 0;
  const monthlyContributionPerUser = Math.max(1, Math.round(aov * monthlyOrderRate * grossMarginRate));
  const cacPaybackMonths = Number((cacVnd / monthlyContributionPerUser).toFixed(1));

  return {
    assumptions: cfg,
    cohorts: SEED_COHORT_RETENTION,
    summary: {
      avgD7Pct,
      avgD30Pct,
      avgD90Pct,
      repeatPurchaseFrequencyPerQuarter,
      repeatCustomerRatePct,
      aov,
      cacVnd,
      grossLtvVnd,
      contributionLtvVnd,
      ltvCacRatio,
      targetLtvCacRatio: Number(cfg.targetLtvCacRatio) || 3.0,
      cacPaybackMonths,
      isHealthyUnitEcon: ltvCacRatio >= (Number(cfg.targetLtvCacRatio) || 3.0),
    },
  };
}

/**
 * 3. Search Gap Analysis Engine (Zero / Low-Result Keywords -> BD Supply Action Queue).
 */
export function computeSearchGapAnalysis({
  telemetryEvents = [],
  searchGapActions = [],
}) {
  const byNorm = new Map();

  // Start with persisted/seeded gap entries
  for (const item of searchGapActions || []) {
    const norm = item.normalizedKeyword || normalizeVietnameseKeyword(item.keyword);
    if (!norm) continue;
    byNorm.set(norm, {
      ...item,
      normalizedKeyword: norm,
      liveSearchesAdded: 0,
    });
  }

  // Merge REAL customer search events that returned <= 2 results!
  for (const ev of telemetryEvents || []) {
    if (ev.eventType !== 'SEARCH') continue;
    const rawQ = String(ev.searchQuery || '').trim();
    if (rawQ.length < 2) continue;
    const resCnt = Number(ev.resultCount) || 0;
    if (resCnt > 2) continue;

    const norm = normalizeVietnameseKeyword(rawQ);
    if (!norm) continue;

    const existing = byNorm.get(norm);
    const inferredDistrict = matchHanoiDistrict(rawQ) || matchHanoiDistrict(ev.district) || ev.district || 'Toàn Hà Nội';

    if (existing) {
      const prevCount = Number(existing.searchCount) || 0;
      const nextCount = prevCount + 1;
      const nextAvg = Number((((Number(existing.avgResultCount) || 0) * prevCount + resCnt) / nextCount).toFixed(2));
      existing.searchCount = nextCount;
      existing.avgResultCount = nextAvg;
      existing.liveSearchesAdded = (existing.liveSearchesAdded || 0) + 1;
      existing.lastSearchedAt = ev.createdAt || new Date().toISOString();
    } else {
      byNorm.set(norm, {
        id: `gap-live-${norm.replace(/\s+/g, '-').slice(0, 32)}`,
        keyword: rawQ,
        normalizedKeyword: norm,
        channel: ev.channel === 'SPA' ? 'SPA' : 'SHOP',
        district: inferredDistrict,
        categoryHint: ev.channel === 'SPA' ? 'Dịch vụ Spa / Thú y mới phát sinh' : 'Sản phẩm Pet Shop thiếu nguồn cung',
        searchCount: 1,
        avgResultCount: resCnt,
        bdStatus: 'OPEN',
        bdAssignee: '',
        bdNote: '',
        liveSearchesAdded: 1,
        isLiveDiscovered: true,
        lastSearchedAt: ev.createdAt || new Date().toISOString(),
      });
    }
  }

  const rows = Array.from(byNorm.values())
    .map((r) => {
      const isZero = Number(r.avgResultCount) === 0;
      const opportunityScore = Math.min(
        100,
        Math.round((isZero ? 45 : 25) + Math.min(55, (Number(r.searchCount) || 0) / 5) + (r.isLiveDiscovered ? 25 : 0))
      );
      const priority =
        r.bdStatus === 'PARTNER_ONBOARDED'
          ? 'RESOLVED'
          : opportunityScore >= 75 || (r.isLiveDiscovered && isZero)
          ? 'CRITICAL'
          : opportunityScore >= 55
          ? 'HIGH'
          : 'MEDIUM';
      return { ...r, opportunityScore, priority };
    })
    .sort((a, b) => {
      // Show live newly discovered gaps + highest search counts prominently
      if (Boolean(b.isLiveDiscovered) !== Boolean(a.isLiveDiscovered)) {
        return b.isLiveDiscovered ? 1 : -1;
      }
      return (Number(b.searchCount) || 0) - (Number(a.searchCount) || 0);
    });

  return {
    totalGaps: rows.length,
    openGapsCount: rows.filter((r) => r.bdStatus === 'OPEN').length,
    bdAssignedCount: rows.filter((r) => r.bdStatus === 'BD_ASSIGNED').length,
    onboardedCount: rows.filter((r) => r.bdStatus === 'PARTNER_ONBOARDED').length,
    totalUnmetSearchVolume: rows
      .filter((r) => r.bdStatus !== 'PARTNER_ONBOARDED' && r.bdStatus !== 'DISMISSED')
      .reduce((s, r) => s + (Number(r.searchCount) || 0), 0),
    rows,
  };
}

/**
 * 4. Demand Heatmap Engine (12 Hanoi Districts: Visits, Searches, Live Supply Partners & Expansion Priority).
 */
export function computeDemandHeatmap({
  telemetryEvents = [],
  spas = [],
  shopProfiles = [],
  orders = [],
  bookings = [],
}) {
  const liveByDistrict = new Map();
  for (const d of HANOI_HEATMAP_DISTRICTS) {
    liveByDistrict.set(d.id, { visits: 0, searches: 0, zeroResults: 0, partners: 0, conversions: 0 });
  }

  for (const ev of telemetryEvents || []) {
    const dist = matchHanoiDistrict(ev.district) || matchHanoiDistrict(ev.searchQuery) || 'Đống Đa';
    const bucket = liveByDistrict.get(dist);
    if (!bucket) continue;
    if (ev.eventType === 'VISIT') bucket.visits += 1;
    if (ev.eventType === 'SEARCH') {
      bucket.searches += 1;
      if ((Number(ev.resultCount) || 0) === 0) bucket.zeroResults += 1;
    }
    if (ev.eventType === 'PAYMENT_SUCCESS') bucket.conversions += 1;
  }

  // Count real active Spa & Shop partners per district
  for (const sp of spas || []) {
    const dist = matchHanoiDistrict(`${sp.address || ''} ${sp.district || ''} ${sp.name || ''}`);
    if (dist && liveByDistrict.has(dist)) liveByDistrict.get(dist).partners += 1;
  }
  for (const sh of shopProfiles || []) {
    const addr = (sh.warehouses || []).map((w) => w.address).join(' ') + ' ' + (sh.address || '');
    const dist = matchHanoiDistrict(addr);
    if (dist && liveByDistrict.has(dist)) liveByDistrict.get(dist).partners += 1;
  }
  for (const o of orders || []) {
    const dist = matchHanoiDistrict(o.receiver?.address || '');
    if (dist && liveByDistrict.has(dist)) liveByDistrict.get(dist).conversions += 1;
  }
  for (const b of bookings || []) {
    const dist = matchHanoiDistrict(b.spaName || '');
    if (dist && liveByDistrict.has(dist)) liveByDistrict.get(dist).conversions += 1;
  }

  const rawDistricts = HANOI_HEATMAP_DISTRICTS.map((d) => {
    const live = liveByDistrict.get(d.id);
    const visits = d.baseVisits + live.visits;
    const searches = d.baseSearches + live.searches;
    const zeroResultSearches = d.baseZeroResults + live.zeroResults;
    const activePartners = live.partners;
    const supplyGapRatio = Number((searches / Math.max(1, activePartners * 450)).toFixed(2));
    return {
      district: d.id,
      zone: d.zone,
      x: d.x,
      y: d.y,
      visits,
      searches,
      zeroResultSearches,
      unmetDemandPct: searches > 0 ? Number(((zeroResultSearches / searches) * 100).toFixed(1)) : 0,
      activePartners,
      liveEventsCount: live.visits + live.searches,
      supplyGapRatio,
    };
  });

  const maxDemand = Math.max(...rawDistricts.map((d) => d.visits + d.searches), 1);
  const districts = rawDistricts
    .map((d) => {
      const demandScore = Math.round(((d.visits + d.searches) / maxDemand) * 100);
      let strategicAction = 'Tối ưu giữ chân & Upsell';
      let heatLevel = 'MEDIUM';
      if (d.unmetDemandPct >= 14 || (demandScore >= 60 && d.activePartners <= 2)) {
        strategicAction = 'Ưu tiên BD tuyển đối tác mới (Thiếu cung nặng)';
        heatLevel = 'CRITICAL_GAP';
      } else if (demandScore >= 75) {
        strategicAction = 'Đẩy mạnh Quảng cáo mở rộng & Hyper-local Ads';
        heatLevel = 'HOT';
      } else if (demandScore < 45) {
        strategicAction = 'Thử nghiệm voucher kích cầu khu vực mới';
        heatLevel = 'EMERGING';
      }
      return { ...d, demandScore, strategicAction, heatLevel };
    })
    .sort((a, b) => b.demandScore - a.demandScore);

  const hottestDistrict = districts[0] || null;
  const biggestSupplyGapDistrict =
    [...districts].sort((a, b) => b.unmetDemandPct - a.unmetDemandPct)[0] || null;

  return {
    totalVisits: districts.reduce((s, d) => s + d.visits, 0),
    totalSearches: districts.reduce((s, d) => s + d.searches, 0),
    hottestDistrict,
    biggestSupplyGapDistrict,
    districts,
  };
}

// ============================================================================
// Frontend REST Client & Zero-PII Anonymous Telemetry Helper
// ============================================================================
const readStoredJson = (store, key) => {
  try {
    if (!store) return null;
    const raw = store.getItem(`petosory_${key}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return null;
  }
};

const getAuthHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  if (typeof window === 'undefined') return headers;
  const token =
    readStoredJson(window.sessionStorage, 'auth_token') ||
    readStoredJson(window.localStorage, 'auth_token');
  const user =
    readStoredJson(window.sessionStorage, 'current_user') ||
    readStoredJson(window.localStorage, 'current_user');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  if (user?.role) headers['x-user-role'] = user.role;
  return headers;
};

const getAnonymousSessionId = () => {
  if (typeof window === 'undefined') return 'ssr-session';
  try {
    let sid = window.sessionStorage.getItem('petosory_bi_sid');
    if (!sid) {
      sid = `sid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem('petosory_bi_sid', sid);
    }
    return sid;
  } catch {
    return 'anon-session';
  }
};

async function apiReq(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Lỗi API (${res.status})`);
  }
  return data;
}

export const executiveBiService = {
  // Public fire-and-forget anonymous telemetry (zero PII, never throws)
  trackEvent({ eventType, channel = 'SHOP', district = '', searchQuery = '', resultCount = 0, targetId = '' }) {
    if (typeof window === 'undefined' || !VALID_FUNNEL_EVENTS.has(eventType)) return;
    fetch(`${API_BASE}/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: getAnonymousSessionId(),
        eventType,
        channel: channel === 'SPA' ? 'SPA' : 'SHOP',
        district: String(district || '').slice(0, 80),
        searchQuery: String(searchQuery || '').slice(0, 120),
        resultCount: Math.max(0, Math.round(Number(resultCount) || 0)),
        targetId: String(targetId || '').slice(0, 80),
      }),
    }).catch(() => {});
  },

  // Admin-only Executive BI APIs
  getOverview: (channel = 'ALL') =>
    apiReq(`/admin/executive-bi/overview?channel=${encodeURIComponent(channel)}`),
  saveAssumptions: (payload) =>
    apiReq('/admin/executive-bi/assumptions', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateSearchGapAction: (keyword, payload) =>
    apiReq(`/admin/executive-bi/search-gaps/${encodeURIComponent(keyword)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
