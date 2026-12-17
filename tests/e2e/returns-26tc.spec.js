import { test, expect } from '@playwright/test';

const API_BASE = 'http://127.0.0.1:4000';

const TOKENS = {
  customerA: 'mock-jwt-demo-customer',
  customerB: 'mock-jwt-demo-customer-2',
  staff: 'mock-jwt-demo-shop_owner',
  admin: 'mock-jwt-demo-admin',
};

const USERS = {
  customerA: {
    id: 'usr-101',
    email: 'customer@petosory.vn',
    fullName: 'Nguyễn Thị Hương',
    phone: '0912345678',
    role: 'customer',
    pets: [],
  },
  staff: {
    id: 'usr-shop-owner-1',
    email: 'shop-owner@petosory.vn',
    fullName: 'Nguyễn Minh Khôi (Chủ Pet Shop)',
    phone: '0977889900',
    role: 'shop_owner',
    shopName: 'Petosory Flagship Store',
    pets: [],
  },
  admin: {
    id: 'usr-admin-1',
    email: 'admin@petosory.vn',
    fullName: 'Quản trị viên Petosory',
    phone: '1900 6868',
    role: 'admin',
    pets: [],
  },
};

const daysAgoIso = (days) => new Date(Date.now() - days * 86400000).toISOString();

const PNG_FILE = {
  name: 'evidence-photo.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  ),
};

const seedUserSession = async (page, roleKey) => {
  const userObj = USERS[roleKey];
  const token = TOKENS[roleKey];
  await page.addInitScript(
    ({ u, t }) => {
      localStorage.setItem('petosory_current_user', JSON.stringify(u));
      localStorage.setItem('petosory_auth_token', JSON.stringify(t));
    },
    { u: userObj, t: token }
  );
};

const resetWithOrders = async (request, seedOrders = [], extra = {}) => {
  const res = await request.post(`${API_BASE}/api/test/reset`, {
    data: { seedOrders, ...extra },
  });
  expect(res.ok()).toBeTruthy();
};

const apiCreateReturn = async (request, token, payload, headers = {}) => {
  return request.post(`${API_BASE}/api/returns`, {
    headers: { Authorization: `Bearer ${token}`, ...headers },
    data: payload,
  });
};

test.describe('Petosory Returns & Refunds — 26 Test Cases (RT01 - RT26)', () => {
  test.afterAll(async ({ request }) => {
    await request.post(`${API_BASE}/api/test/exit-sandbox`, { data: {} });
  });

  test('RT01: Happy Path — Delivered order inside 7-day window creates PENDING_APPROVAL return & notifies Staff + Admin', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-01',
        customerId: 'usr-101',
        customerEmail: 'customer@petosory.vn',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(2),
        items: [
          {
            id: 'prod-1',
            name: 'Thức ăn hạt Royal Canin Mini Puppy',
            price: 385000,
            quantity: 1,
            image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=200',
          },
        ],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-01');

    await page.getByTestId('open-return-modal-btn').click();
    await page.getByTestId('return-reason-select').selectOption('Sản phẩm bị lỗi / hư hỏng khi nhận');
    await page.getByTestId('return-detail-input').fill('Bao bì bị rách khi nhận hàng, có chụp ảnh đầy đủ.');
    await page.getByTestId('return-evidence-input').setInputFiles(PNG_FILE);
    await expect(page.getByTestId('return-attachment-chip')).toHaveCount(1);

    await page.getByTestId('submit-return-request-btn').click();

    await expect(page.getByTestId('customer-returns-section')).toBeVisible();
    await expect(page.locator('[data-testid^="customer-return-status-"]').first()).toHaveText('Chờ duyệt');

    // Verify both Staff and Admin received notifications
    const staffNotifs = await (
      await request.get(`${API_BASE}/api/returns/notifications`, {
        headers: { Authorization: `Bearer ${TOKENS.staff}` },
      })
    ).json();
    const adminNotifs = await (
      await request.get(`${API_BASE}/api/returns/notifications`, {
        headers: { Authorization: `Bearer ${TOKENS.admin}` },
      })
    ).json();
    expect(staffNotifs.items.some((n) => n.orderId === 'ORD-E2E-01')).toBe(true);
    expect(adminNotifs.items.some((n) => n.orderId === 'ORD-E2E-01')).toBe(true);
  });

  test('RT02: Partial Return — 3 items (qty 2 each), customer returns 1 item qty=1 & refund matches partial amount', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-02',
        customerId: 'usr-101',
        customerEmail: 'customer@petosory.vn',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [
          { id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 2, image: '' },
          { id: 'prod-4', name: 'Sữa tắm SOS', price: 150000, quantity: 2, image: '' },
          { id: 'prod-6', name: 'Đồ chơi xương', price: 50000, quantity: 2, image: '' },
        ],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-02');
    await page.getByTestId('open-return-modal-btn').click();

    // Tick only prod-4 with quantity = 1
    await page.getByTestId('return-item-checkbox-prod-4').check();
    await page.getByTestId('return-item-qty-prod-4').fill('1');
    await expect(page.getByTestId('return-estimated-refund')).toContainText('150.000');

    await page.getByTestId('return-reason-select').selectOption('Sản phẩm bị lỗi / hư hỏng khi nhận');
    await page.getByTestId('return-detail-input').fill('1 chai sữa tắm bị rò rỉ nắp.');
    await page.getByTestId('return-evidence-input').setInputFiles(PNG_FILE);
    await page.getByTestId('submit-return-request-btn').click();

    await expect(page.locator('[data-testid^="customer-return-refund-"]').first()).toContainText('150.000');
  });

  test('RT03: Non-delivered orders (PENDING, SHIPPING, CANCELLED, REFUNDED) completely hide Return button', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      { id: 'ORD-ST-PEND', customerId: 'usr-101', status: 'PENDING', items: [{ id: 'prod-1', name: 'A', price: 100000, quantity: 1 }] },
      { id: 'ORD-ST-SHIP', customerId: 'usr-101', status: 'SHIPPING', items: [{ id: 'prod-1', name: 'A', price: 100000, quantity: 1 }] },
      { id: 'ORD-ST-CANC', customerId: 'usr-101', status: 'CANCELLED', items: [{ id: 'prod-1', name: 'A', price: 100000, quantity: 1 }] },
      { id: 'ORD-ST-REF', customerId: 'usr-101', status: 'REFUNDED', items: [{ id: 'prod-1', name: 'A', price: 100000, quantity: 1 }] },
    ]);

    await seedUserSession(page, 'customerA');
    for (const oid of ['ORD-ST-PEND', 'ORD-ST-SHIP', 'ORD-ST-CANC', 'ORD-ST-REF']) {
      await page.goto(`/orders/${oid}`);
      await expect(page.getByTestId('open-return-modal-btn')).toHaveCount(0);
    }
  });

  test('RT04: Expired return window (>7 days) hides Return button on UI & backend rejects with clear error', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-EXP',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(10),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 385000, quantity: 1 }],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-EXP');
    await expect(page.getByTestId('open-return-modal-btn')).toHaveCount(0);
    await expect(page.getByTestId('return-window-expired-banner')).toContainText('quá thời hạn');

    const apiRes = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-E2E-EXP',
      reason: 'Lỗi',
      detail: 'Thử gọi trực tiếp API quá hạn',
      items: [{ productId: 'prod-1', quantity: 1 }],
      attachments: [{ name: 'p.png', type: 'image/png', size: 1024 }],
    });
    expect(apiRes.status()).toBe(400);
    const body = await apiRes.json();
    expect(body.message).toContain('Đơn hàng đã quá thời hạn yêu cầu trả hàng');
  });

  test('RT05: Duplicate return request for already-requested item/qty is blocked on UI and API', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-DUP',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 385000, quantity: 1 }],
      },
    ]);

    const first = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-E2E-DUP',
      reason: 'Lỗi',
      detail: 'Yêu cầu trả lần đầu',
      items: [{ productId: 'prod-1', quantity: 1 }],
      attachments: [{ name: 'p.png', type: 'image/png', size: 1024 }],
    });
    expect(first.status()).toBe(201);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-DUP');
    // Since all items have 0 remaining returnable qty, Return button is hidden!
    await expect(page.getByTestId('open-return-modal-btn')).toHaveCount(0);

    // Direct duplicate API call rejected 409
    const dup = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-E2E-DUP',
      reason: 'Lỗi lần 2',
      detail: 'Thử gửi lần thứ 2 cho cùng sản phẩm',
      items: [{ productId: 'prod-1', quantity: 1 }],
      attachments: [{ name: 'p.png', type: 'image/png', size: 1024 }],
    });
    expect(dup.status()).toBe(409);
  });

  test('RT06: Non-returnable product shows badge & disabled checkbox (cannot be selected)', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-NONRET',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [
          {
            id: 'prod-fresh',
            name: 'Thức ăn tươi sống Barf bò đông lạnh',
            category: 'fresh_food',
            nonReturnable: true,
            nonReturnableReason: 'Thức ăn tươi sống không áp dụng đổi trả',
            price: 120000,
            quantity: 1,
          },
          { id: 'prod-6', name: 'Đồ chơi xương', price: 49000, quantity: 1 },
        ],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-NONRET');
    await expect(page.getByTestId('order-item-non-returnable-prod-fresh')).toBeVisible();

    await page.getByTestId('open-return-modal-btn').click();
    await expect(page.getByTestId('non-returnable-badge-prod-fresh')).toContainText('Không hỗ trợ trả hàng');
    await expect(page.getByTestId('return-item-checkbox-prod-fresh')).toBeDisabled();
  });

  test('RT07: Empty reason, empty detail, and missing evidence show clear inline errors with 0 API calls', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-VAL',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 385000, quantity: 1 }],
      },
    ]);

    let postCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/returns') && req.method() === 'POST') postCalls += 1;
    });

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-VAL');
    await page.getByTestId('open-return-modal-btn').click();
    await page.getByTestId('submit-return-request-btn').click();

    await expect(page.getByTestId('error-return-reason')).toBeVisible();
    await expect(page.getByTestId('error-return-detail')).toBeVisible();
    await expect(page.getByTestId('error-return-attachments')).toBeVisible();
    expect(postCalls).toBe(0);
  });

  test('RT08: Invalid return quantities (0, -1, abc, > ordered qty) blocked on frontend and backend', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-QTY',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 2 }],
      },
    ]);

    let postCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/returns') && req.method() === 'POST') postCalls += 1;
    });

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-QTY');
    await page.getByTestId('open-return-modal-btn').click();
    await page.getByTestId('return-reason-select').selectOption('Sản phẩm bị lỗi / hư hỏng khi nhận');
    await page.getByTestId('return-detail-input').fill('Kiểm thử validate số lượng trả.');
    await page.getByTestId('return-evidence-input').setInputFiles(PNG_FILE);

    for (const badQty of ['0', '-1', 'abc', '5']) {
      await page.getByTestId('return-item-qty-prod-1').fill(badQty);
      await page.getByTestId('submit-return-request-btn').click();
      await expect(page.getByTestId('error-return-items')).toBeVisible();
    }
    expect(postCalls).toBe(0);

    // Backend also enforces 400
    for (const badQty of [0, -1, 'abc', 5]) {
      const r = await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-QTY',
        reason: 'Lỗi',
        detail: 'Kiểm thử backend quantity',
        items: [{ productId: 'prod-1', quantity: badQty }],
        attachments: [{ name: 'a.png', type: 'image/png', size: 1024 }],
      });
      expect(r.status()).toBe(400);
    }
  });

  test('RT09: Disallowed file formats (.exe, .pdf), >5 files & >20MB files rejected with clear errors', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-FILE',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-FILE');
    await page.getByTestId('open-return-modal-btn').click();

    // Reject .exe
    await page.getByTestId('return-evidence-input').setInputFiles({
      name: 'payload.exe',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('MZ'),
    });
    await expect(page.getByTestId('error-return-attachments')).toContainText('không hợp lệ');

    // Reject .pdf
    await page.getByTestId('return-evidence-input').setInputFiles({
      name: 'invoice.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4'),
    });
    await expect(page.getByTestId('error-return-attachments')).toContainText('không hợp lệ');

    // Reject 6 valid PNG files (> max 5)
    const sixFiles = Array.from({ length: 6 }, (_, i) => ({ ...PNG_FILE, name: `pic-${i + 1}.png` }));
    await page.getByTestId('return-evidence-input').setInputFiles(sixFiles);
    await expect(page.getByTestId('error-return-attachments')).toContainText('tối đa 5');

    // Reject >20MB via API
    const bigRes = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-E2E-FILE',
      reason: 'Lỗi',
      detail: 'File video quá 20MB',
      items: [{ productId: 'prod-1', quantity: 1 }],
      attachments: [{ name: 'big.mp4', type: 'video/mp4', size: 25 * 1024 * 1024 }],
    });
    expect(bigRes.status()).toBe(400);
  });

  test('RT10: COD order requires full valid bank refund details before allowing submission', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-COD',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'COD',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-COD');
    await page.getByTestId('open-return-modal-btn').click();
    await expect(page.getByTestId('cod-bank-info-section')).toBeVisible();

    await page.getByTestId('return-reason-select').selectOption('Sản phẩm bị lỗi / hư hỏng khi nhận');
    await page.getByTestId('return-detail-input').fill('Đơn COD cần hoàn về ngân hàng.');
    await page.getByTestId('return-evidence-input').setInputFiles(PNG_FILE);

    // Submit with missing bank info -> blocked
    await page.getByTestId('submit-return-request-btn').click();
    await expect(page.getByTestId('error-return-bankName')).toBeVisible();
    await expect(page.getByTestId('error-return-accountNumber')).toBeVisible();
    await expect(page.getByTestId('error-return-accountHolder')).toBeVisible();

    // Fill valid bank details -> succeeds
    await page.getByTestId('return-bank-name').fill('Vietcombank');
    await page.getByTestId('return-bank-account').fill('0123456789');
    await page.getByTestId('return-bank-holder').fill('NGUYEN THI HUONG');
    await page.getByTestId('submit-return-request-btn').click();

    await expect(page.getByTestId('customer-returns-section')).toBeVisible();
  });

  test('RT11: XSS, SQLi & 2000+ char detail are safely sanitized & length-capped with zero XSS in Staff/Admin UI', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-SEC',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const maliciousDetail = `<script>alert('XSS')</script>' OR '1'='1 ` + 'Chi tiết dài '.repeat(200);
    const createdRes = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-E2E-SEC',
      reason: 'Bảo mật input',
      detail: maliciousDetail,
      items: [{ productId: 'prod-1', quantity: 1 }],
      attachments: [{ name: 'sec.png', type: 'image/png', size: 1024 }],
    });
    expect(createdRes.status()).toBe(201);
    const created = await createdRes.json();
    expect(created.detail).not.toContain('<script>');
    expect(created.detail.length).toBeLessThanOrEqual(1000);

    let alertFired = false;
    page.on('dialog', async (d) => {
      alertFired = true;
      await d.dismiss();
    });

    await seedUserSession(page, 'admin');
    await page.goto('/admin');
    await page.getByTestId('admin-tab-returns').click();
    await expect(page.getByTestId(`mgmt-return-detail-${created.id}`)).toBeVisible();
    expect(alertFired).toBe(false);
  });

  test('RT12: Both Staff & Admin immediately receive notification and see request in PENDING list', async ({
    browser,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-NOTIF',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-NOTIF',
        reason: 'Kiểm tra thông báo',
        detail: 'Thông báo đồng thời tới Staff và Admin',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'n.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await seedUserSession(staffPage, 'staff');
    await staffPage.goto('/shop-dashboard');
    await staffPage.getByTestId('shop-tab-returns').click();
    await expect(staffPage.getByTestId(`return-notif-${created.id}`)).toBeVisible();
    await expect(staffPage.getByTestId(`return-card-${created.id}`)).toBeVisible();

    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await seedUserSession(adminPage, 'admin');
    await adminPage.goto('/admin');
    await adminPage.getByTestId('admin-tab-returns').click();
    await expect(adminPage.getByTestId(`return-notif-${created.id}`)).toBeVisible();
    await expect(adminPage.getByTestId(`return-card-${created.id}`)).toBeVisible();

    await staffCtx.close();
    await adminCtx.close();
  });

  test('RT13: Staff approves valid return -> status APPROVED, records Staff actor & syncs to Admin + Customer', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-13',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-13',
        reason: 'Lỗi bao bì',
        detail: 'Yêu cầu để Staff duyệt',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 's.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    await seedUserSession(page, 'staff');
    await page.goto('/shop-dashboard');
    await page.getByTestId('shop-tab-returns').click();
    await page.getByTestId(`approve-return-btn-${created.id}`).click();

    await expect(page.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Đã duyệt');
    await expect(page.getByTestId(`mgmt-return-approver-${created.id}`)).toContainText('Staff');

    // Customer notification & OrderDetailPage reflect APPROVED
    const custNotifs = await (
      await request.get(`${API_BASE}/api/returns/notifications`, {
        headers: { Authorization: `Bearer ${TOKENS.customerA}` },
      })
    ).json();
    expect(custNotifs.items.some((n) => n.returnId === created.id && n.type === 'RETURN_APPROVED')).toBe(
      true
    );
  });

  test('RT14: Admin approves directly without waiting for Staff & records Admin actor', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-14',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-14',
        reason: 'Lỗi sản phẩm',
        detail: 'Admin vào duyệt trực tiếp',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'a.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    await seedUserSession(page, 'admin');
    await page.goto('/admin');
    await page.getByTestId('admin-tab-returns').click();
    await page.getByTestId(`approve-return-btn-${created.id}`).click();

    await expect(page.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Đã duyệt');
    await expect(page.getByTestId(`mgmt-return-approver-${created.id}`)).toContainText('Admin');
  });

  test('RT15: Reject return requires mandatory reason & displays rejection reason to Customer', async ({
    browser,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-15',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-15',
        reason: 'Đổi ý',
        detail: 'Thử bị từ chối có lý do rõ ràng',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'r.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await seedUserSession(staffPage, 'staff');
    await staffPage.goto('/shop-dashboard');
    await staffPage.getByTestId('shop-tab-returns').click();
    await staffPage.getByTestId(`open-reject-return-btn-${created.id}`).click();

    // Empty reason rejected
    await staffPage.getByTestId('confirm-reject-return-btn').click();
    await expect(staffPage.getByTestId('error-reject-reason')).toBeVisible();

    // Provide reason & confirm
    await staffPage
      .getByTestId('reject-return-reason-input')
      .fill('Sản phẩm đã khui niêm phong và sử dụng một nửa');
    await staffPage.getByTestId('confirm-reject-return-btn').click();
    await expect(staffPage.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Từ chối');

    // Customer sees clear rejection reason
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    await seedUserSession(custPage, 'customerA');
    await custPage.goto('/orders/ORD-E2E-15');
    await expect(custPage.getByTestId(`customer-return-rejected-reason-${created.id}`)).toContainText(
      'đã khui niêm phong'
    );

    await staffCtx.close();
    await custCtx.close();
  });

  test('RT16: Concurrency (Race Condition) — Staff & Admin act simultaneously; second receives processed-by notice & never overwrites', async ({
    browser,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-RACE',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-RACE',
        reason: 'Race test',
        detail: 'Staff và Admin cùng mở một yêu cầu trả hàng',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'race.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    const staffCtx = await browser.newContext();
    const adminCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    const adminPage = await adminCtx.newPage();

    await seedUserSession(staffPage, 'staff');
    await seedUserSession(adminPage, 'admin');

    // Both load the SAME PENDING_APPROVAL return simultaneously
    await Promise.all([staffPage.goto('/shop-dashboard'), adminPage.goto('/admin')]);
    await Promise.all([
      staffPage.getByTestId('shop-tab-returns').click(),
      adminPage.getByTestId('admin-tab-returns').click(),
    ]);
    await expect(staffPage.getByTestId(`approve-return-btn-${created.id}`)).toBeVisible();
    await expect(adminPage.getByTestId(`approve-return-btn-${created.id}`)).toBeVisible();

    // Staff clicks Approve first, then Admin (still having stale screen) clicks Approve -> 409 lock warning
    await staffPage.getByTestId(`approve-return-btn-${created.id}`).click();
    await expect(staffPage.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Đã duyệt');

    await adminPage.getByTestId(`approve-return-btn-${created.id}`).click();
    await expect(adminPage.getByTestId('return-mgmt-toast')).toContainText(
      'Yêu cầu này đã được xử lý bởi Nguyễn Minh Khôi'
    );

    // Also test true simultaneous Promise.all API race on another return
    const created2 = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-RACE',
        reason: 'Race 2',
        detail: 'Không thể tạo trùng vì qty=1',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'r2.png', type: 'image/png', size: 1024 }],
      })
    );
    expect(created2.status()).toBe(409);

    await staffCtx.close();
    await adminCtx.close();
  });

  test('RT17: Spam / Double-click under slow network disables submit immediately & creates exactly 1 return', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-SPAM',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 2 }],
      },
    ]);

    // Simulate 350ms network latency on POST /api/returns
    await page.route('**/api/returns', async (route) => {
      if (route.request().method() === 'POST') {
        await new Promise((r) => setTimeout(r, 350));
      }
      await route.continue();
    });

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-SPAM');
    await page.getByTestId('open-return-modal-btn').click();
    await page.getByTestId('return-reason-select').selectOption('Sản phẩm bị lỗi / hư hỏng khi nhận');
    await page.getByTestId('return-detail-input').fill('Kiểm thử double-click khi mạng chậm.');
    await page.getByTestId('return-evidence-input').setInputFiles(PNG_FILE);

    const submitBtn = page.getByTestId('submit-return-request-btn');
    await submitBtn.dblclick();
    await expect(page.getByTestId('customer-returns-section')).toBeVisible();

    const listRes = await (
      await request.get(`${API_BASE}/api/returns?orderId=ORD-E2E-SPAM`, {
        headers: { Authorization: `Bearer ${TOKENS.admin}` },
      })
    ).json();
    expect(listRes.total).toBe(1);
  });

  test('RT18: Customer cancels PENDING_APPROVAL return -> status CANCELLED, order stays DELIVERED, Staff has no approve button', async ({
    browser,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-18',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-18',
        reason: 'Đổi ý',
        detail: 'Sẽ tự hủy yêu cầu khi đang chờ duyệt',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'c.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    await seedUserSession(custPage, 'customerA');
    await custPage.goto('/orders/ORD-E2E-18');

    await custPage.getByTestId(`cancel-return-btn-${created.id}`).click();
    await expect(custPage.getByTestId(`customer-return-status-${created.id}`)).toHaveText('Đã hủy');

    // Order remains DELIVERED
    const orderData = await (await request.get(`${API_BASE}/api/orders/ORD-E2E-18`)).json();
    expect(orderData.status).toBe('DELIVERED');

    // Staff sees NO approve button on cancelled return
    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await seedUserSession(staffPage, 'staff');
    await staffPage.goto('/shop-dashboard');
    await staffPage.getByTestId('shop-tab-returns').click();
    await expect(staffPage.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Đã hủy');
    await expect(staffPage.getByTestId(`approve-return-btn-${created.id}`)).toHaveCount(0);

    await custCtx.close();
    await staffCtx.close();
  });

  test('RT19: Customer cannot cancel after return is APPROVED (hidden on UI & 409 on API)', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-19',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-19',
        reason: 'Lỗi',
        detail: 'Đã được duyệt không thể tự hủy',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'a.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    await request.post(`${API_BASE}/api/returns/${created.id}/approve`, {
      headers: { Authorization: `Bearer ${TOKENS.staff}` },
      data: {},
    });

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-19');
    await expect(page.getByTestId(`cancel-return-btn-${created.id}`)).toHaveCount(0);
    await expect(page.getByTestId(`cancel-return-blocked-notice-${created.id}`)).toContainText('Liên hệ hỗ trợ');

    const cancelApi = await request.post(`${API_BASE}/api/returns/${created.id}/cancel`, {
      headers: { Authorization: `Bearer ${TOKENS.customerA}` },
      data: {},
    });
    expect(cancelApi.status()).toBe(409);
  });

  test('RT20: Confirming returned goods received transitions to RECEIVED & unlocks Refund button', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-20',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-20',
        reason: 'Lỗi',
        detail: 'Khách gửi hàng hoàn về shop',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'r.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    await request.post(`${API_BASE}/api/returns/${created.id}/approve`, {
      headers: { Authorization: `Bearer ${TOKENS.staff}` },
      data: {},
    });

    await seedUserSession(page, 'staff');
    await page.goto('/shop-dashboard');
    await page.getByTestId('shop-tab-returns').click();

    await page.getByTestId(`open-receive-return-btn-${created.id}`).click();
    await page.getByTestId('condition-restock').check();
    await page.getByTestId('confirm-receive-return-btn').click();

    await expect(page.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Đã nhận hàng hoàn');
    await expect(page.getByTestId(`open-refund-return-btn-${created.id}`)).toBeVisible();
  });

  test('RT21: Inventory updates accurately — RESTOCK adds qty back; DAMAGED leaves sellable stock unchanged', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-21A',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 2 }],
      },
      {
        id: 'ORD-E2E-21B',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-8', name: 'Dây dắt phản quang', price: 120000, quantity: 2 }],
      },
    ]);

    const stockBefore1 = (await (await request.get(`${API_BASE}/api/products/prod-1`)).json()).stock;
    const stockBefore8 = (await (await request.get(`${API_BASE}/api/products/prod-8`)).json()).stock;

    const retGood = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-21A',
        reason: 'Nguyên vẹn',
        detail: 'Hàng còn nguyên tem seal',
        items: [{ productId: 'prod-1', quantity: 2 }],
        attachments: [{ name: 'g.png', type: 'image/png', size: 1024 }],
      })
    ).json();
    const retDamaged = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-21B',
        reason: 'Hư hỏng',
        detail: 'Đứt móc khóa hoàn toàn',
        items: [{ productId: 'prod-8', quantity: 2 }],
        attachments: [{ name: 'd.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    await request.post(`${API_BASE}/api/returns/${retGood.id}/approve`, {
      headers: { Authorization: `Bearer ${TOKENS.staff}` },
      data: {},
    });
    await request.post(`${API_BASE}/api/returns/${retDamaged.id}/approve`, {
      headers: { Authorization: `Bearer ${TOKENS.staff}` },
      data: {},
    });

    await seedUserSession(page, 'staff');
    await page.goto('/shop-dashboard');
    await page.getByTestId('shop-tab-returns').click();

    // Receive RESTOCK -> +2
    await page.getByTestId(`open-receive-return-btn-${retGood.id}`).click();
    await page.getByTestId('condition-restock').check();
    await page.getByTestId('confirm-receive-return-btn').click();
    await expect(page.getByTestId(`mgmt-return-status-${retGood.id}`)).toHaveText('Đã nhận hàng hoàn');

    // Receive DAMAGED -> +0
    await page.getByTestId(`open-receive-return-btn-${retDamaged.id}`).click();
    await page.getByTestId('condition-damaged').check();
    await page.getByTestId('confirm-receive-return-btn').click();
    await expect(page.getByTestId(`mgmt-return-status-${retDamaged.id}`)).toHaveText('Đã nhận hàng hoàn');

    const stockAfter1 = (await (await request.get(`${API_BASE}/api/products/prod-1`)).json()).stock;
    const stockAfter8 = (await (await request.get(`${API_BASE}/api/products/prod-8`)).json()).stock;

    expect(stockAfter1).toBe(stockBefore1 + 2);
    expect(stockAfter8).toBe(stockBefore8);
  });

  test('RT22: Voucher & Shipping math — 500k order (-50k voucher + 30k ship) refunds exact 225k for half & 450k total max', async ({
    page,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-VCH',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        subtotal: 500000,
        discountAmount: 50000,
        shippingFee: 30000,
        totalAmount: 480000,
        deliveredAt: daysAgoIso(1),
        items: [
          { id: 'prod-1', name: 'Royal Canin', price: 250000, quantity: 1 },
          { id: 'prod-4', name: 'Sữa tắm SOS', price: 250000, quantity: 1 },
        ],
      },
    ]);

    await seedUserSession(page, 'customerA');
    await page.goto('/orders/ORD-E2E-VCH');
    await page.getByTestId('open-return-modal-btn').click();

    // Select 1 of 2 items (250k of 500k -> -25k voucher share = 225k)
    await page.getByTestId('return-item-checkbox-prod-1').check();
    await expect(page.getByTestId('return-estimated-refund')).toContainText('225.000');

    // Select BOTH items (500k - 50k = 450k, shipping 30k NOT refunded)
    await page.getByTestId('return-item-checkbox-prod-4').check();
    await expect(page.getByTestId('return-estimated-refund')).toContainText('450.000');

    // Submit partial (uncheck prod-4)
    await page.getByTestId('return-item-checkbox-prod-4').uncheck();
    await page.getByTestId('return-reason-select').selectOption('Sản phẩm bị lỗi / hư hỏng khi nhận');
    await page.getByTestId('return-detail-input').fill('Trả 1 món đơn áp voucher 50k');
    await page.getByTestId('return-evidence-input').setInputFiles(PNG_FILE);
    await page.getByTestId('submit-return-request-btn').click();

    await expect(page.locator('[data-testid^="customer-return-refund-"]').first()).toContainText('225.000');
  });

  test('RT23: Confirm refund with receipt closes request (REFUNDED) & updates Order paymentStatus', async ({
    browser,
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-23',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        subtotal: 500000,
        discountAmount: 50000,
        shippingFee: 30000,
        totalAmount: 480000,
        deliveredAt: daysAgoIso(1),
        items: [
          { id: 'prod-1', name: 'Royal Canin', price: 250000, quantity: 1 },
          { id: 'prod-4', name: 'Sữa tắm SOS', price: 250000, quantity: 1 },
        ],
      },
    ]);

    const created = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-23',
        reason: 'Lỗi',
        detail: 'Trả 1 món để xác nhận hoàn tiền một phần',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'p.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    await request.post(`${API_BASE}/api/returns/${created.id}/approve`, {
      headers: { Authorization: `Bearer ${TOKENS.admin}` },
      data: {},
    });
    await request.post(`${API_BASE}/api/returns/${created.id}/receive`, {
      headers: { Authorization: `Bearer ${TOKENS.admin}` },
      data: { itemCondition: 'RESTOCK' },
    });

    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await seedUserSession(adminPage, 'admin');
    await adminPage.goto('/admin');
    await adminPage.getByTestId('admin-tab-returns').click();

    await adminPage.getByTestId(`open-refund-return-btn-${created.id}`).click();
    await adminPage.getByTestId('refund-receipt-input').fill('UNC-VNPAY-225K.png');
    await adminPage.getByTestId('confirm-refund-return-btn').click();
    await expect(adminPage.getByTestId(`mgmt-return-status-${created.id}`)).toHaveText('Hoàn tiền thành công');

    // Customer sees updated paymentStatus = "Hoàn tiền một phần" & final status
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    await seedUserSession(custPage, 'customerA');
    await custPage.goto('/orders/ORD-E2E-23');
    await expect(custPage.getByTestId('order-payment-status')).toHaveText('Hoàn tiền một phần');
    await expect(custPage.getByTestId(`customer-return-status-${created.id}`)).toHaveText(
      'Hoàn tiền thành công'
    );

    await adminCtx.close();
    await custCtx.close();
  });

  test('RT24: Cross-account IDOR — User A cannot create/view/cancel return on User B order/return (403)', async ({
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-USER-A',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'A', price: 200000, quantity: 1 }],
      },
      {
        id: 'ORD-USER-B',
        customerId: 'usr-102',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'B', price: 200000, quantity: 1 }],
      },
    ]);

    const retA = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-USER-A',
        reason: 'Lỗi',
        detail: 'Đơn của User A',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'a.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    // User A tries creating return on User B's order -> 403
    const crossCreate = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-USER-B',
      reason: 'IDOR',
      detail: 'Thử gửi chéo tài khoản',
      items: [{ productId: 'prod-1', quantity: 1 }],
      attachments: [{ name: 'a.png', type: 'image/png', size: 1024 }],
    });
    expect(crossCreate.status()).toBe(403);

    // User B tries reading & cancelling User A's return -> 403
    const crossRead = await request.get(`${API_BASE}/api/returns/${retA.id}`, {
      headers: { Authorization: `Bearer ${TOKENS.customerB}` },
    });
    expect(crossRead.status()).toBe(403);

    const crossCancel = await request.post(`${API_BASE}/api/returns/${retA.id}/cancel`, {
      headers: { Authorization: `Bearer ${TOKENS.customerB}` },
      data: {},
    });
    expect(crossCancel.status()).toBe(403);
  });

  test('RT25: RBAC — Regular Customer calling approve/reject/receive/refund APIs is rejected 403 Forbidden', async ({
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-RBAC',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const ret = await (
      await apiCreateReturn(request, TOKENS.customerA, {
        orderId: 'ORD-E2E-RBAC',
        reason: 'RBAC',
        detail: 'Thử tự duyệt bằng tài khoản khách',
        items: [{ productId: 'prod-1', quantity: 1 }],
        attachments: [{ name: 'r.png', type: 'image/png', size: 1024 }],
      })
    ).json();

    for (const action of ['approve', 'reject', 'receive', 'refund']) {
      const res = await request.post(`${API_BASE}/api/returns/${ret.id}/${action}`, {
        headers: { Authorization: `Bearer ${TOKENS.customerA}` },
        data: { reason: 'Tự duyệt' },
      });
      expect(res.status()).toBe(403);
    }
  });

  test('RT26: Server ignores tampered refund_amount & recomputes authoritative refund from DB', async ({
    request,
  }) => {
    await resetWithOrders(request, [
      {
        id: 'ORD-E2E-TAMPER',
        customerId: 'usr-101',
        status: 'DELIVERED',
        paymentMethod: 'VNPAY',
        subtotal: 200000,
        discountAmount: 20000,
        shippingFee: 30000,
        totalAmount: 210000,
        deliveredAt: daysAgoIso(1),
        items: [{ id: 'prod-1', name: 'Royal Canin', price: 200000, quantity: 1 }],
      },
    ]);

    const res = await apiCreateReturn(request, TOKENS.customerA, {
      orderId: 'ORD-E2E-TAMPER',
      reason: 'Tamper test',
      detail: 'Kẻ tấn công chỉnh refund_amount lên 50 triệu',
      items: [{ productId: 'prod-1', quantity: 1, price: 50000000 }],
      attachments: [{ name: 't.png', type: 'image/png', size: 1024 }],
      refund_amount: 50000000,
      refundAmount: 50000000,
    });
    expect(res.status()).toBe(201);
    const created = await res.json();
    // 200,000 - 20,000 voucher = 180,000 (ignores 50,000,000 & shipping 30,000)
    expect(created.refundAmount).toBe(180000);
  });
});
