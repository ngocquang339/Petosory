import { test, expect } from '@playwright/test';

const API_URL = 'http://127.0.0.1:4000';
const CUSTOMER_TOKEN = 'mock-jwt-demo-customer';
const CUSTOMER2_TOKEN = 'mock-jwt-demo-customer-2';

const ONE_PX_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64'
);

const resetBackend = async (request, payload = {}) => {
  const res = await request.post(`${API_URL}/api/test/reset`, { data: payload });
  expect(res.ok()).toBeTruthy();
};

const stubExternalNetwork = async (page) => {
  // Stub external map tiles, IP geolocation, and OSM Overpass so Playwright tests are fast and deterministic
  await page.route('**/*google.com/vt/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: ONE_PX_PNG })
  );
  await page.route('**/*openstreetmap.org/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  );
  await page.route('**/*overpass**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"elements":[]}' })
  );
  await page.route('**/*ipinfo.io/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        loc: '21.0182,105.8245',
        city: 'Hà Nội',
        region: 'Hà Nội',
      }),
    })
  );
  await page.route('**/*freeipapi.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        latitude: 21.0182,
        longitude: 105.8245,
        cityName: 'Hà Nội',
        regionName: 'Hà Nội',
      }),
    })
  );
  await page.route('**/*ipwho.is/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        latitude: 21.0182,
        longitude: 105.8245,
        city: 'Hà Nội',
        region: 'Hà Nội',
      }),
    })
  );
  await page.route('**/*ipapi.co/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ latitude: 21.0182, longitude: 105.8245, city: 'Hà Nội', region: 'Hà Nội' }),
    })
  );
};

const seedDemoCustomerSession = async (page, overrides = {}) => {
  const userObj = {
    id: 'usr-101',
    email: 'customer@petosory.vn',
    fullName: 'Nguyễn Thị Hương',
    phone: '0912345678',
    address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
    role: 'customer',
    pets: [
      { id: 'pet-1', name: 'Mochi', type: 'cat', breed: 'Mèo Anh Lông Ngắn', weight: '4.2 kg', weightKg: 4.2 },
      { id: 'pet-2', name: 'Lucky', type: 'dog', breed: 'Corgi Pembroke', weight: '8.5 kg', weightKg: 8.5 },
      { id: 'pet-3', name: 'Rex', type: 'dog', breed: 'Golden Retriever', weight: '18 kg', weightKg: 18 },
    ],
    ...overrides,
  };
  await page.addInitScript(
    ({ u, token }) => {
      localStorage.setItem('petosory_current_user', JSON.stringify(u));
      localStorage.setItem('petosory_auth_token', JSON.stringify(token));
    },
    { u: userObj, token: overrides.token || CUSTOMER_TOKEN }
  );
};

const apiCreateBooking = async (request, token, body, extraHeaders = {}) => {
  return request.post(`${API_URL}/api/bookings`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    data: body,
  });
};

const formatOffsetDate = (daysOffset = 2) => {
  const d = new Date(Date.now() + daysOffset * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test.describe('Petosory Map & Spa/Vet Booking Complete E2E Suite', () => {
  test.beforeEach(async ({ page, request }) => {
    await resetBackend(request);
    await stubExternalNetwork(page);
  });

  test.afterAll(async ({ request }) => {
    await request.post(`${API_URL}/api/test/exit-sandbox`).catch(() => {});
  });

  // =========================================================================
  // MAP TESTS (MP01 - MP07)
  // =========================================================================

  test('MP01 - Spa & Vet pins stand out prominently above unrelated POIs', async ({ page }) => {
    await page.goto('/map');
    await expect(page.locator('[data-pin-type="spa"]').first()).toBeVisible();
    await expect(page.locator('[data-pin-type="vet"]').first()).toBeVisible();
    await expect(page.locator('[data-pin-type="unrelated"]').first()).toBeVisible();

    const metrics = await page.evaluate(() => {
      const spaPin = document.querySelector('.petosory-spa-pin');
      const vetPin = document.querySelector('.petosory-vet-pin');
      const poiPin = document.querySelector('.unrelated-poi-pin');
      const spaZ = Number(getComputedStyle(spaPin).zIndex) || 0;
      const vetZ = Number(getComputedStyle(vetPin).zIndex) || 0;
      const poiZ = Number(getComputedStyle(poiPin).zIndex) || 0;
      const spaText = spaPin.textContent || '';
      const vetText = vetPin.textContent || '';
      return { spaZ, vetZ, poiZ, spaText, vetText };
    });

    expect(metrics.spaZ).toBeGreaterThan(metrics.poiZ);
    expect(metrics.vetZ).toBeGreaterThan(metrics.poiZ);
    expect(metrics.spaText).toContain('Spa');
    expect(metrics.vetText).toContain('Thú y');
  });

  test('MP02 - Clicking Spa/Vet marker shows summary card with hours, rating & Quick Book', async ({ page }) => {
    await page.goto('/map');
    const vetMarker = page.locator('[data-testid="pet-marker-real-pethealth-tqd"]');
    await expect(vetMarker).toBeVisible();
    await vetMarker.click({ force: true });

    const preview = page.getByTestId('map-spa-preview-card');
    await expect(preview).toBeVisible();
    await expect(preview).toContainText('PetHealth');
    await expect(preview).toContainText('Phòng khám Thú y');
    await expect(preview).toContainText('08:00');
    await expect(preview.getByTestId('preview-quick-book-btn')).toBeVisible();
  });

  test('MP03 - Clicking unrelated POI shows basic info only with NO booking button', async ({ page }) => {
    await page.goto('/map');
    const cafeMarker = page.getByTestId('unrelated-poi-poi-cafe-hoangcau');
    await expect(cafeMarker).toBeVisible();
    await cafeMarker.click({ force: true });

    const poiCard = page.getByTestId('unrelated-poi-card');
    await expect(poiCard).toBeVisible();
    await expect(poiCard).toContainText('Highlands Coffee Hoàng Cầu');
    await expect(poiCard).toContainText('Quán cà phê');
    await expect(poiCard).not.toContainText('Đặt lịch ngay');
    await expect(poiCard).not.toContainText('Đặt lịch nhanh');
    // Nearby Spa/Vet marker remains visible & unobstructed
    await expect(page.getByTestId('pet-marker-real-pethealth-tqd')).toBeVisible();
  });

  test('MP04 - GPS granted updates user location & distances vs GPS denied falls back cleanly', async ({ browser }) => {
    // Branch A: GPS Granted inside Hanoi (Kim Mã, Ba Đình)
    const ctxGranted = await browser.newContext({
      permissions: ['geolocation'],
      geolocation: { latitude: 21.0318, longitude: 105.8246 },
    });
    const pageA = await ctxGranted.newPage();
    await stubExternalNetwork(pageA);
    await pageA.goto('/map');

    await pageA.getByRole('button', { name: /Theo dõi vị trí thực/i }).click();
    await expect(pageA.locator('.user-location-marker')).toBeVisible();
    await expect(pageA.getByTestId('location-notice')).toContainText('21.0318');
    // Pet Mart Kim Mã is right at 21.031849, 105.824664 (~10m away) -> should be top card!
    const firstCard = pageA.locator('[data-testid^="spa-card-"]').first();
    await expect(firstCard).toContainText('Kim Mã');
    await ctxGranted.close();

    // Branch B: GPS Denied -> fallback to default Hanoi + manual district selection works
    const ctxDenied = await browser.newContext();
    const pageB = await ctxDenied.newPage();
    await stubExternalNetwork(pageB);
    await pageB.addInitScript(() => {
      const mockGeo = {
        watchPosition: (_ok, err) => {
          setTimeout(() => err({ code: 1, message: 'User denied Geolocation' }), 30);
          return 1;
        },
        clearWatch: () => {},
        getCurrentPosition: (_ok, err) => err({ code: 1, message: 'User denied Geolocation' }),
      };
      Object.defineProperty(navigator, 'geolocation', { value: mockGeo, configurable: true });
    });
    await pageB.goto('/map');
    await pageB.getByRole('button', { name: /Theo dõi vị trí thực/i }).click();
    await expect(pageB.getByTestId('gps-fallback-notice')).toBeVisible();
    await expect(pageB.getByTestId('gps-fallback-notice')).toContainText('từ chối');

    // Manual district change still works smoothly
    await pageB.getByTestId('district-select').selectOption('Cầu Giấy, Hà Nội');
    await expect(pageB.locator('[data-testid^="spa-card-"]').first()).toContainText('Cầu Giấy');
    await ctxDenied.close();
  });

  test('MP05 - Pan & zoom triggers Search This Area and renders zero duplicate markers', async ({ page }) => {
    await page.goto('/map');
    await page.waitForSelector('.leaflet-container');

    const mapBox = await page.locator('.leaflet-container').boundingBox();
    expect(mapBox).toBeTruthy();

    // Drag map smoothly to a new viewport
    await page.mouse.move(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(mapBox.x + mapBox.width / 2 - 140, mapBox.y + mapBox.height / 2 + 120, { steps: 8 });
    await page.mouse.up();

    const searchAreaBtn = page.getByTestId('search-this-area-btn');
    await expect(searchAreaBtn).toBeVisible();
    await searchAreaBtn.click();

    // Zoom in and out twice
    await page.locator('.leaflet-control-zoom-in').click();
    await page.waitForTimeout(250);
    await page.locator('.leaflet-control-zoom-out').click();
    await page.waitForTimeout(250);

    // Ensure ZERO duplicate pet marker IDs in DOM
    const markerIds = await page
      .locator('[data-testid^="pet-marker-"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
    expect(markerIds.length).toBeGreaterThan(0);
    expect(new Set(markerIds).size).toBe(markerIds.length);
  });

  test('MP06 - Far zoom clusters dense markers and clicking cluster splits them apart', async ({ page }) => {
    await page.goto('/map');
    // Select 20km radius -> zooms out to level 11 where dense Hanoi facilities cluster
    await page.getByTestId('radius-select').selectOption('20');
    const cluster = page.getByTestId('map-cluster-marker').first();
    await expect(cluster).toBeVisible();

    const clusterCount = Number(await cluster.getAttribute('data-cluster-count'));
    expect(clusterCount).toBeGreaterThanOrEqual(2);

    // Click cluster -> zooms in and splits into individual markers
    await cluster.click({ force: true });
    await expect(page.locator('[data-testid^="pet-marker-"]').first()).toBeVisible();
  });

  test('MP07 - Empty area shows clear empty state with expand radius & switch area actions', async ({ page }) => {
    await page.goto('/map');
    await page.getByTestId('district-select').selectOption('Sóc Sơn, Hà Nội');
    await page.getByTestId('radius-select').selectOption('2');

    const emptyState = page.getByTestId('map-empty-state');
    await expect(emptyState).toBeVisible();
    await expect(emptyState).toContainText('Chưa có tiệm spa hoặc thú y nào trong phạm vi này');
    await expect(page.getByTestId('expand-radius-btn')).toBeVisible();
    await expect(page.getByTestId('switch-area-btn')).toBeVisible();

    // Clicking switch area restores Đống Đa facilities immediately
    await page.getByTestId('switch-area-btn').click();
    await expect(page.locator('[data-testid^="spa-card-"]').first()).toBeVisible();
  });

  // =========================================================================
  // FILTER & SEARCH TESTS (FL01 - FL05)
  // =========================================================================

  test('FL01 - Radius selector (2km, 5km, 10km, 20km) filters results accurately', async ({ page }) => {
    await page.goto('/map');
    await page.getByTestId('radius-select').selectOption('2');
    const dists2km = await page
      .locator('[data-testid^="spa-card-"]')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-spa-distance'))));
    expect(dists2km.length).toBeGreaterThan(0);
    dists2km.forEach((d) => expect(d).toBeLessThanOrEqual(2));

    await page.getByTestId('radius-select').selectOption('20');
    const dists20km = await page
      .locator('[data-testid^="spa-card-"]')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-spa-distance'))));
    expect(dists20km.length).toBeGreaterThan(dists2km.length);
    dists20km.forEach((d) => expect(d).toBeLessThanOrEqual(20));
  });

  test('FL02 - Type filter switches cleanly between Spa only, Vet only, and All', async ({ page }) => {
    await page.goto('/map');
    await page.getByTestId('radius-select').selectOption('5');

    await page.getByTestId('filter-type-vet').click();
    const vetCats = await page
      .locator('[data-testid^="spa-card-"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-spa-category')));
    expect(vetCats.length).toBeGreaterThan(0);
    expect(vetCats.every((c) => c === 'vet')).toBe(true);

    await page.getByTestId('filter-type-spa').click();
    const spaCats = await page
      .locator('[data-testid^="spa-card-"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-spa-category')));
    expect(spaCats.length).toBeGreaterThan(0);
    expect(spaCats.every((c) => c === 'spa')).toBe(true);

    await page.getByTestId('filter-type-all').click();
    const allCount = await page.locator('[data-testid^="spa-card-"]').count();
    expect(allCount).toBe(vetCats.length + spaCats.length);
  });

  test('FL03 - Open Now and Slots Available Today filters exclude closed & full facilities', async ({ page }) => {
    await page.goto('/map');
    await page.getByTestId('radius-select').selectOption('5');

    // Before filter, closed spa & full-today vet are visible
    await expect(page.getByTestId('spa-card-real-spa-closed-dongda')).toBeVisible();
    await expect(page.getByTestId('spa-card-real-vet-budget-dongda')).toBeVisible();

    await page.getByTestId('filter-open-now').click();
    await expect(page.getByTestId('spa-card-real-spa-closed-dongda')).toHaveCount(0);

    await page.getByTestId('filter-slots-today').click();
    await expect(page.getByTestId('spa-card-real-vet-budget-dongda')).toHaveCount(0);
  });

  test('FL04 - Service keyword search & Sort by Distance vs Rating', async ({ page, request }) => {
    await resetBackend(request, {
      spaOverrides: {
        'real-pethealth-tqd': { rating: 4.9, reviewCount: 12 },
        'real-2vet-duonglang': { rating: 4.7, reviewCount: 8 },
        'real-tropicpet-kimma': { rating: 4.5, reviewCount: 5 },
      },
    });
    await page.goto('/map');
    await page.getByTestId('radius-select').selectOption('10');

    await page.getByTestId('map-search-input').fill('cạo lông');
    await expect(page.getByTestId('spa-card-real-meocun-truongchinh')).toBeVisible();

    await page.getByTestId('map-search-input').fill('tiêm phòng');
    await page.getByTestId('sort-select').selectOption('rating');

    const ratings = await page
      .locator('[data-testid^="spa-card-"]')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-spa-rating'))));
    expect(ratings.length).toBeGreaterThan(1);
    for (let i = 1; i < ratings.length; i++) {
      expect(ratings[i]).toBeLessThanOrEqual(ratings[i - 1]);
    }

    await page.getByTestId('sort-select').selectOption('distance');
    const dists = await page
      .locator('[data-testid^="spa-card-"]')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-spa-distance'))));
    for (let i = 1; i < dists.length; i++) {
      expect(dists[i]).toBeGreaterThanOrEqual(dists[i - 1]);
    }
  });

  test('FL05 - Combined filters (5km + Vet + Open + >=4.0★) and Reset Filters', async ({ page, request }) => {
    await resetBackend(request, {
      spaOverrides: {
        'real-pethealth-tqd': { rating: 4.9, reviewCount: 12 },
        'real-2vet-duonglang': { rating: 4.6, reviewCount: 6 },
        'real-vet-budget-dongda': { rating: 3.5, reviewCount: 2 },
      },
    });
    await page.goto('/map');
    await page.getByTestId('radius-select').selectOption('5');
    await page.getByTestId('filter-type-vet').click();
    await page.getByTestId('filter-open-now').click();
    await page.getByTestId('filter-min-rating').click();

    const cards = await page.locator('[data-testid^="spa-card-"]').evaluateAll((els) =>
      els.map((e) => ({
        id: e.getAttribute('data-testid'),
        cat: e.getAttribute('data-spa-category'),
        rating: Number(e.getAttribute('data-spa-rating')),
        dist: Number(e.getAttribute('data-spa-distance')),
      }))
    );
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((c) => {
      expect(c.cat).toBe('vet');
      expect(c.rating).toBeGreaterThanOrEqual(4.0);
      expect(c.dist).toBeLessThanOrEqual(5);
    });
    // Budget vet (3.7★) & closed spa excluded
    expect(cards.some((c) => c.id === 'spa-card-real-vet-budget-dongda')).toBe(false);

    // Reset filters returns to default state (3km, All)
    await page.getByTestId('reset-filters-btn').click();
    await expect(page.getByTestId('radius-select')).toHaveValue('3');
    await expect(page.getByTestId('spa-card-real-spa-closed-dongda')).toBeVisible();
  });

  // =========================================================================
  // BOOKING FLOW TESTS (BK01 - BK07)
  // =========================================================================

  test('BK01 - Happy Path: Book Pet Spa on open slot shows confirmation with ID', async ({ page }) => {
    await seedDemoCustomerSession(page);
    await page.goto('/map');

    await page.getByTestId('book-btn-real-kunmiu-antrach').click();
    const targetDate = formatOffsetDate(3);
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-09:00').click();
    await page.getByTestId('confirm-booking-btn').click();

    const success = page.getByTestId('booking-success-view');
    await expect(success).toBeVisible();
    await expect(page.getByTestId('booking-success-id')).toContainText(/^BK-/);
    await expect(success).toContainText('Kún Miu Pet Shop & Spa');
    await expect(page.getByTestId('booking-success-pets')).toContainText('Mochi');
    await expect(page.getByTestId('booking-success-datetime')).toContainText(`09:00 ngày ${targetDate}`);
  });

  test('BK02 - Happy Path: Book Vet Clinic saves symptom note and shows status', async ({ page }) => {
    await seedDemoCustomerSession(page);
    await page.goto('/map');

    await page.getByTestId('book-btn-real-pethealth-tqd').click();
    const targetDate = formatOffsetDate(3);
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-10:00').click();
    await page.getByTestId('booking-note-input').fill('Bé Lucky ho nhẹ 2 ngày, biếng ăn, cần khám phổi');
    await page.getByTestId('confirm-booking-btn').click();

    await expect(page.getByTestId('booking-success-view')).toBeVisible();
    await expect(page.getByTestId('booking-success-status')).toContainText(/CHỜ XÁC NHẬN|ĐÃ XÁC NHẬN/);
    await expect(page.getByTestId('booking-success-note')).toContainText('ho nhẹ 2 ngày');
  });

  test('BK03 - Multi-pet booking attaches 2 selected pet profiles accurately', async ({ page }) => {
    await seedDemoCustomerSession(page);
    await page.goto('/map');

    await page.getByTestId('book-btn-real-kunmiu-antrach').click();
    // pet-1 (Mochi) is pre-selected; add pet-2 (Lucky) as well!
    await page.getByTestId('pet-option-pet-2').click();
    const targetDate = formatOffsetDate(3);
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-11:00').click();
    await page.getByTestId('confirm-booking-btn').click();

    const petsSummary = page.getByTestId('booking-success-pets');
    await expect(petsSummary).toBeVisible();
    await expect(petsSummary).toContainText('Mochi');
    await expect(petsSummary).toContainText('Lucky');
  });

  test('BK04 - Booked and past slots are disabled and cannot be picked', async ({ page, request }) => {
    await resetBackend(request, { nowIso: '2026-12-20T10:30:00' });
    // Pre-book 14:00 on 2026-12-20 by customer 2
    const r = await apiCreateBooking(request, CUSTOMER2_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-201'],
      bookingDate: '2026-12-20',
      bookingTime: '14:00',
    });
    expect(r.status()).toBe(201);

    await seedDemoCustomerSession(page);
    await page.goto('/map');
    await page.getByTestId('book-btn-real-kunmiu-antrach').click();
    await page.getByTestId('booking-date-input').fill('2026-12-20');

    // Past slot 09:00 is disabled & marked "Đã qua giờ"
    const pastSlot = page.getByTestId('slot-btn-09:00');
    await expect(pastSlot).toBeDisabled();
    await expect(pastSlot).toHaveAttribute('data-slot-status', 'past');

    // Full slot 14:00 is disabled & marked "Đã kín"
    const bookedSlot = page.getByTestId('slot-btn-14:00');
    await expect(bookedSlot).toBeDisabled();
    await expect(bookedSlot).toHaveAttribute('data-slot-status', 'booked');

    // Open slot 15:00 is enabled
    const openSlot = page.getByTestId('slot-btn-15:00');
    await expect(openSlot).toBeEnabled();
  });

  test('BK05 - Out-of-range booking (>20km) is blocked with clear notice', async ({ page, request }) => {
    // Also verify server enforcement (>20km from Sóc Sơn to Thanh Xuân ~29km)
    const apiRes = await apiCreateBooking(request, CUSTOMER_TOKEN, {
      spaId: 'real-samyang-kdt',
      serviceName: 'Khám bệnh & Tư vấn thú y Hàn Quốc',
      petIds: ['pet-1'],
      bookingDate: formatOffsetDate(3),
      bookingTime: '10:00',
      userLat: 21.258,
      userLng: 105.849,
    });
    expect(apiRes.status()).toBe(400);
    expect((await apiRes.json()).code).toBe('OUT_OF_SERVICE_RANGE');

    // UI flow: select Sóc Sơn (21.258, 105.849) -> switch to 20km? Even further, open Samyang via search/map
    await seedDemoCustomerSession(page);
    await page.goto('/map');
    // Select Samyang first (while in Đống Đa) so preview card stays on Samyang, then move district to Sóc Sơn (~29km away)
    await page.getByTestId('radius-select').selectOption('5');
    await page.getByTestId('spa-card-real-samyang-kdt').click();
    await page.getByTestId('district-select').selectOption('Sóc Sơn, Hà Nội');
    await page.getByTestId('preview-quick-book-btn').click();

    await expect(page.getByTestId('out-of-range-warning')).toBeVisible();
    await page.getByTestId('slot-btn-10:00').click();
    await page.getByTestId('confirm-booking-btn').click();
    await expect(page.getByTestId('booking-error-banner')).toContainText('vượt quá phạm vi|ngoài phạm vi'.split('|')[1]);
  });

  test('BK06 - Missing required fields displays inline warnings and sends zero requests', async ({ page }) => {
    await seedDemoCustomerSession(page);
    let bookingPosts = 0;
    await page.route('**/api/bookings', (route) => {
      if (route.request().method() === 'POST') bookingPosts += 1;
      route.continue();
    });

    await page.goto('/map');
    await page.getByTestId('book-btn-real-kunmiu-antrach').click();

    // Clear service, deselect pet, leave slot empty
    await page.getByTestId('booking-service-select').selectOption('');
    await page.getByTestId('pet-option-pet-1').click();
    await page.getByTestId('confirm-booking-btn').click();

    await expect(page.getByTestId('error-service')).toBeVisible();
    await expect(page.getByTestId('error-pet')).toBeVisible();
    await expect(page.getByTestId('error-slot')).toBeVisible();
    expect(bookingPosts).toBe(0);
  });

  test('BK07 - Dynamic price and duration update by pet weight/species (dog >15kg vs cat <5kg)', async ({ page }) => {
    await seedDemoCustomerSession(page);
    await page.goto('/map');
    await page.getByTestId('book-btn-real-kunmiu-antrach').click();

    // Default pet-1 (Mochi, cat 4.2kg): base 180.000₫, 60 phút
    const catPriceText = await page.getByTestId('booking-estimated-price').textContent();
    const catDurText = await page.getByTestId('booking-estimated-duration').textContent();
    expect(catPriceText).toContain('180.000');
    expect(catDurText).toContain('60 phút');

    // Switch to pet-3 (Rex, dog 18kg > 15kg): +35% price (243.000₫) & +30 phút (90 phút)
    await page.getByTestId('pet-option-pet-1').click(); // deselect Mochi
    await page.getByTestId('pet-option-pet-3').click(); // select Rex

    const dogPriceText = await page.getByTestId('booking-estimated-price').textContent();
    const dogDurText = await page.getByTestId('booking-estimated-duration').textContent();
    expect(dogPriceText).toContain('243.000');
    expect(dogDurText).toContain('90 phút');
  });

  // =========================================================================
  // CONCURRENCY & FACILITY STATUS TESTS (CC01 - CC03)
  // =========================================================================

  test('CC01 - Atomic slot lock: 2 concurrent users booking last slot -> 1 wins, 1 gets 409 SLOT_FULL', async ({ request }) => {
    const targetDate = formatOffsetDate(4);
    const [resA, resB] = await Promise.all([
      apiCreateBooking(request, CUSTOMER_TOKEN, {
        spaId: 'real-kunmiu-antrach',
        serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
        petIds: ['pet-1'],
        bookingDate: targetDate,
        bookingTime: '15:00',
        simulateLatencyMs: 60,
      }),
      apiCreateBooking(request, CUSTOMER2_TOKEN, {
        spaId: 'real-kunmiu-antrach',
        serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
        petIds: ['pet-201'],
        bookingDate: targetDate,
        bookingTime: '15:00',
        simulateLatencyMs: 60,
      }),
    ]);

    const statuses = [resA.status(), resB.status()].sort();
    expect(statuses).toEqual([201, 409]);

    const failedBody = resA.status() === 409 ? await resA.json() : await resB.json();
    expect(failedBody.code).toBe('SLOT_FULL');
  });

  test('CC02 - Same user submitting from 2 tabs simultaneously with same Idempotency-Key creates only 1 booking', async ({ request }) => {
    const targetDate = formatOffsetDate(4);
    const sharedKey = `cc02-idem-${Date.now()}`;
    const payload = {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-1'],
      bookingDate: targetDate,
      bookingTime: '16:00',
      simulateLatencyMs: 50,
    };

    const [r1, r2] = await Promise.all([
      apiCreateBooking(request, CUSTOMER_TOKEN, payload, { 'Idempotency-Key': sharedKey }),
      apiCreateBooking(request, CUSTOMER_TOKEN, payload, { 'Idempotency-Key': sharedKey }),
    ]);

    const b1 = await r1.json();
    const b2 = await r2.json();
    expect([r1.status(), r2.status()].sort()).toEqual([200, 201]);
    expect(b1.id).toBe(b2.id);

    const listRes = await request.get(`${API_URL}/api/bookings`, {
      headers: { Authorization: `Bearer ${CUSTOMER_TOKEN}` },
    });
    const list = await listRes.json();
    expect(list.filter((b) => b.bookingTime === '16:00' && b.bookingDate === targetDate).length).toBe(1);
  });

  test('CC03 - Facility pauses or changes working hours mid-booking -> rejected cleanly on submit', async ({ page, request }) => {
    await seedDemoCustomerSession(page);
    await page.goto('/map');

    await page.getByTestId('book-btn-real-cutepets-khamthien').click();
    const targetDate = formatOffsetDate(4);
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-09:00').click();

    // While user is on confirm screen, Spa temporarily suspends bookings
    await request.patch(`${API_URL}/api/spas/real-cutepets-khamthien`, {
      data: { acceptingBookings: false },
    });

    await page.getByTestId('confirm-booking-btn').click();
    await expect(page.getByTestId('booking-error-banner')).toContainText('tạm ngưng nhận lịch');

    // Now spa reopens with narrowed working hours (14:00 - 18:00), rejecting 09:00
    await request.patch(`${API_URL}/api/spas/real-cutepets-khamthien`, {
      data: { acceptingBookings: true, openTime: '14:00 - 18:00' },
    });
    const resHours = await apiCreateBooking(request, CUSTOMER_TOKEN, {
      spaId: 'real-cutepets-khamthien',
      serviceName: 'Combo tắm gội dưỡng lông & Cắt móng',
      petIds: ['pet-1'],
      bookingDate: targetDate,
      bookingTime: '09:00',
    });
    expect(resHours.status()).toBe(409);
    expect((await resHours.json()).code).toBe('OUTSIDE_WORKING_HOURS');
  });

  // =========================================================================
  // RESCHEDULE TESTS (RS01 - RS02)
  // =========================================================================

  test('RS01 - Reschedule booking to open slot updates time, preserves ID & frees old slot', async ({ page, request }) => {
    const targetDate = formatOffsetDate(4);
    const createRes = await apiCreateBooking(request, CUSTOMER_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-1'],
      bookingDate: targetDate,
      bookingTime: '09:00',
    });
    const created = await createRes.json();

    await seedDemoCustomerSession(page);
    await page.goto('/bookings');
    await expect(page.getByTestId(`booking-card-${created.id}`)).toBeVisible();

    await page.getByTestId(`reschedule-btn-${created.id}`).click();
    await page.getByTestId('reschedule-slot-15:00').click();
    await page.getByTestId('confirm-reschedule-btn').click();

    await expect(page.getByTestId(`booking-slot-${created.id}`)).toContainText('15:00');
    await expect(page.getByTestId(`booking-history-${created.id}`)).toContainText('09:00');

    // Verify old 09:00 slot is released so Customer 2 can book it!
    const freedRes = await apiCreateBooking(request, CUSTOMER2_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-201'],
      bookingDate: targetDate,
      bookingTime: '09:00',
    });
    expect(freedRes.status()).toBe(201);
  });

  test('RS02 - Reschedule to already-full slot is rejected and keeps original slot intact', async ({ page, request }) => {
    const targetDate = formatOffsetDate(4);
    const bk1 = await (
      await apiCreateBooking(request, CUSTOMER_TOKEN, {
        spaId: 'real-kunmiu-antrach',
        serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
        petIds: ['pet-1'],
        bookingDate: targetDate,
        bookingTime: '09:00',
      })
    ).json();
    await apiCreateBooking(request, CUSTOMER2_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-201'],
      bookingDate: targetDate,
      bookingTime: '14:00',
    });

    await seedDemoCustomerSession(page);
    await page.goto('/bookings');
    await page.getByTestId(`reschedule-btn-${bk1.id}`).click();
    await page.getByTestId('reschedule-slot-14:00').click();
    await page.getByTestId('confirm-reschedule-btn').click();

    await expect(page.getByTestId('reschedule-error')).toContainText('hết chỗ');
    await expect(page.getByTestId(`booking-slot-${bk1.id}`)).toContainText('09:00');
  });

  // =========================================================================
  // CANCELLATION TESTS (CN01 - CN02)
  // =========================================================================

  test('CN01 - On-time cancel (>24h) cancels with 0 fee and reopens slot for others', async ({ page, request }) => {
    const targetDate = formatOffsetDate(5);
    const bk = await (
      await apiCreateBooking(request, CUSTOMER_TOKEN, {
        spaId: 'real-kunmiu-antrach',
        serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
        petIds: ['pet-1'],
        bookingDate: targetDate,
        bookingTime: '10:00',
      })
    ).json();

    await seedDemoCustomerSession(page);
    await page.goto('/bookings');
    await page.getByTestId(`cancel-btn-${bk.id}`).click();

    await expect(page.getByTestId('cancel-policy-free')).toContainText('Miễn phí hủy');
    await page.getByTestId('confirm-cancel-booking-btn').click();

    await expect(page.getByTestId(`booking-card-${bk.id}`)).toContainText('BẠN ĐÃ HỦY');
    await expect(page.getByTestId(`free-cancel-badge-${bk.id}`)).toContainText('Miễn phí hủy');

    // Verify 10:00 slot is released so another user can book it!
    const rebookRes = await apiCreateBooking(request, CUSTOMER2_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-201'],
      bookingDate: targetDate,
      bookingTime: '10:00',
    });
    expect(rebookRes.status()).toBe(201);
  });

  test('CN02 - Late cancel (<24h) displays late-fee warning before confirming and records fee', async ({ page, request }) => {
    // Schedule an appointment ~5 hours from now (always < 24h away, never in the past!)
    const soon = new Date(Date.now() + 5 * 3600 * 1000);
    const soonDate = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(
      soon.getDate()
    ).padStart(2, '0')}`;
    const validHours = [8, 9, 10, 11, 14, 15, 16, 17, 18, 19];
    const pickedHour = validHours.find((h) => h > soon.getHours()) || 19;
    // Use tomorrow 09:00 if late at night so it is strictly < 24h in future and inside 08:00-20:00
    const apptDate =
      soon.getHours() >= 19 ? formatOffsetDate(1) : soonDate;
    const apptTime =
      soon.getHours() >= 19 ? '09:00' : `${String(pickedHour).padStart(2, '0')}:00`;

    const createRes = await apiCreateBooking(request, CUSTOMER_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-1'],
      bookingDate: apptDate,
      bookingTime: apptTime,
    });
    const bk = await createRes.json();
    expect(createRes.status()).toBe(201);

    await seedDemoCustomerSession(page);
    await page.goto('/bookings');
    await page.getByTestId(`cancel-btn-${bk.id}`).click();

    await expect(page.getByTestId('cancel-policy-late-warning')).toBeVisible();
    await expect(page.getByTestId('cancel-policy-late-warning')).toContainText('phí hủy trễ 20%');

    // Trying to confirm without ticking checkbox is blocked
    await page.getByTestId('confirm-cancel-booking-btn').click();
    await expect(page.getByTestId('cancel-error')).toBeVisible();

    // Tick confirmation checkbox and cancel
    await page.getByTestId('confirm-late-fee-checkbox').check();
    await page.getByTestId('confirm-cancel-booking-btn').click();

    await expect(page.getByTestId(`booking-card-${bk.id}`)).toContainText('BẠN ĐÃ HỦY');
    await expect(page.getByTestId(`late-fee-badge-${bk.id}`)).toContainText('Phí hủy sát giờ');
  });

  // =========================================================================
  // NETWORK, AUTH & SECURITY TESTS (SC01 - SC04)
  // =========================================================================

  test('SC01 - Double-click disables submit on slow network & offline never auto-resubmits', async ({ page, context }) => {
    await seedDemoCustomerSession(page);
    let postCount = 0;
    await page.route('**/api/bookings', async (route) => {
      if (route.request().method() === 'POST') {
        postCount += 1;
        await new Promise((r) => setTimeout(r, 350));
      }
      await route.continue();
    });

    await page.goto('/map');
    await page.getByTestId('book-btn-real-kunmiu-antrach').click();
    const targetDate = formatOffsetDate(4);
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-09:00').click();

    // Rapid double-click on slow network -> button disables immediately and only 1 POST sent
    const submitBtn = page.getByTestId('confirm-booking-btn');
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled();
    await submitBtn.click({ force: true });
    await expect(page.getByTestId('booking-success-view')).toBeVisible();
    expect(postCount).toBe(1);

    // Offline mid-submit -> clear error, NO auto-resubmit on reconnect
    await page.goto('/map');
    await page.getByTestId('book-btn-real-pethealth-tqd').click();
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-10:00').click();

    await context.setOffline(true);
    await page.getByTestId('confirm-booking-btn').click();
    await expect(page.getByTestId('booking-error-banner')).toContainText(/Mất kết nối mạng|Không thể kết nối/);

    const countBeforeReconnect = postCount;
    await context.setOffline(false);
    await page.waitForTimeout(800);
    expect(postCount).toBe(countBeforeReconnect);
  });

  test('SC02 - IDOR protection blocks booking foreign pet or modifying foreign booking (403)', async ({ request }) => {
    const targetDate = formatOffsetDate(4);
    // Customer 1 tries using Customer 2's pet-201
    const foreignPetRes = await apiCreateBooking(request, CUSTOMER_TOKEN, {
      spaId: 'real-kunmiu-antrach',
      serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
      petIds: ['pet-201'],
      bookingDate: targetDate,
      bookingTime: '10:00',
    });
    expect(foreignPetRes.status()).toBe(403);
    expect((await foreignPetRes.json()).code).toBe('FORBIDDEN_PET');

    // Create legitimate booking for Customer 1
    const bk = await (
      await apiCreateBooking(request, CUSTOMER_TOKEN, {
        spaId: 'real-kunmiu-antrach',
        serviceName: 'Tắm spa sục ozon & Sấy tạo kiểu',
        petIds: ['pet-1'],
        bookingDate: targetDate,
        bookingTime: '10:00',
      })
    ).json();

    // Customer 2 tries GET, PATCH reschedule, POST cancel on Customer 1's booking
    const [getRes, reschRes, cancelRes] = await Promise.all([
      request.get(`${API_URL}/api/bookings/${bk.id}`, {
        headers: { Authorization: `Bearer ${CUSTOMER2_TOKEN}` },
      }),
      request.patch(`${API_URL}/api/bookings/${bk.id}/reschedule`, {
        headers: { Authorization: `Bearer ${CUSTOMER2_TOKEN}` },
        data: { bookingDate: targetDate, bookingTime: '15:00' },
      }),
      request.post(`${API_URL}/api/bookings/${bk.id}/cancel`, {
        headers: { Authorization: `Bearer ${CUSTOMER2_TOKEN}` },
        data: { reason: 'IDOR attempt' },
      }),
    ]);

    expect(getRes.status()).toBe(403);
    expect(reschRes.status()).toBe(403);
    expect(cancelRes.status()).toBe(403);
  });

  test('SC03 - Unauthenticated booking redirects to login and preserves spa/service/slot selection', async ({ page }) => {
    await page.goto('/map');
    await page.getByTestId('book-btn-real-kunmiu-antrach').click();

    const targetDate = formatOffsetDate(5);
    await page.getByTestId('booking-service-select').selectOption('Cắt tỉa grooming trọn gói chó mèo');
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-15:00').click();
    // Guest has custom pet input -> fill name so validation passes
    await page.locator('input[placeholder="VD: Mochi..."]').fill('Mochi');
    await page.getByTestId('booking-note-input').fill('Giữ nguyên lựa chọn sau khi đăng nhập');

    await page.getByTestId('confirm-booking-btn').click();

    // Redirected to /login with booking preservation banner
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByTestId('login-booking-preserve-banner')).toBeVisible();

    // Log in via Demo Customer button -> automatically returns to /map with BookingModal restored!
    await page.getByRole('button', { name: /Khách hàng/i }).click();
    await expect(page).toHaveURL(/\/map/);
    await expect(page.getByTestId('booking-draft-restored-banner')).toBeVisible();
    await expect(page.getByTestId('booking-service-select')).toHaveValue('Cắt tỉa grooming trọn gói chó mèo');
    await expect(page.getByTestId('booking-date-input')).toHaveValue(targetDate);
    await expect(page.getByTestId('booking-note-input')).toHaveValue('Giữ nguyên lựa chọn sau khi đăng nhập');
  });

  test('SC04 - XSS script payload & over-length note sanitized safely with zero script execution', async ({ page }) => {
    await seedDemoCustomerSession(page);
    await page.goto('/map');

    await page.getByTestId('book-btn-real-pethealth-tqd').click();
    const targetDate = formatOffsetDate(4);
    await page.getByTestId('booking-date-input').fill(targetDate);
    await page.getByTestId('slot-btn-11:00').click();

    const longXssPayload =
      `<script>window.__xssFired = true;</script><img src=x onerror="window.__xssFired=true"> Bé bị ngứa tai ` +
      'A'.repeat(650);
    await page.getByTestId('booking-note-input').fill(longXssPayload);
    await page.getByTestId('confirm-booking-btn').click();

    await expect(page.getByTestId('booking-success-view')).toBeVisible();
    const savedId = (await page.getByTestId('booking-success-id').textContent()).trim();
    const savedNote = await page.getByTestId('booking-success-note').textContent();
    expect(savedNote).not.toContain('<script');
    expect(savedNote).not.toContain('<img');
    expect(savedNote).toContain('Bé bị ngứa tai');

    // Verify rendering on Customer /bookings view executes zero XSS and length <= 500
    await page.goto('/bookings');
    const noteCard = page.getByTestId(`booking-note-${savedId}`);
    await expect(noteCard).toBeVisible();
    const renderedNote = await noteCard.textContent();
    expect(renderedNote.length).toBeLessThanOrEqual(520);
    const xssFired = await page.evaluate(() => Boolean(window.__xssFired));
    expect(xssFired).toBe(false);
  });
});
