import { test, expect } from '@playwright/test';

const API_URL = 'http://127.0.0.1:4000';

const CUSTOMER_1 = {
  id: 'usr-101',
  email: 'customer@petosory.vn',
  fullName: 'Nguyễn Thị Hương',
  phone: '0912345678',
  address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
  role: 'customer',
  avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
  pets: [],
};

async function resetBackend(request, overrides = {}) {
  const res = await request.post(`${API_URL}/api/test/reset`, { data: overrides });
  expect(res.ok()).toBeTruthy();
}

async function seedBrowserSession(page, { user = CUSTOMER_1, token = 'mock-jwt-demo-customer', cartItems = [] } = {}) {
  await page.goto('/');
  await page.evaluate(
    ({ u, t, items }) => {
      localStorage.clear();
      sessionStorage.clear();
      if (u && t) {
        localStorage.setItem('petosory_auth_token', JSON.stringify(t));
        localStorage.setItem('petosory_current_user', JSON.stringify(u));
        localStorage.setItem(`petosory_cart_items_${u.email.toLowerCase()}`, JSON.stringify(items));
      } else {
        localStorage.setItem('petosory_cart_items_guest', JSON.stringify(items));
      }
      localStorage.setItem('petosory_cart_items', JSON.stringify(items));
    },
    { u: user, t: token, items: cartItems }
  );
  await page.reload();
}

async function getProductApi(request, id) {
  const res = await request.get(`${API_URL}/api/products/${id}`);
  expect(res.ok()).toBeTruthy();
  return res.json();
}

async function getAllOrdersApi(request) {
  const res = await request.get(`${API_URL}/api/orders`);
  expect(res.ok()).toBeTruthy();
  return res.json();
}

test.describe('Petosory Shopping Flow E2E & API Suite (TC01 - TC29)', () => {
  test.beforeEach(async ({ request }) => {
    await resetBackend(request);
  });

  test.afterAll(async ({ request }) => {
    await request.post(`${API_URL}/api/test/exit-sandbox`);
  });

  // =========================================================================
  // NHÓM 1: HAPPY PATH (TC01 - TC03)
  // =========================================================================

  test('TC01 - Đặt hàng thành công với 1 sản phẩm (COD), trừ tồn kho & xóa giỏ', async ({ page, request }) => {
    await seedBrowserSession(page);
    await page.goto('/product/prod-1');
    await page.getByTestId('add-to-cart-btn').click();

    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-prod-1')).toBeVisible();
    await page.getByTestId('proceed-checkout-btn').click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.getByTestId('submit-order-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);
    await expect(page.locator('h1')).toContainText(/ORD-\d+/);

    // Verify stock deducted from 45 -> 44
    const prod1 = await getProductApi(request, 'prod-1');
    expect(prod1.stock).toBe(44);

    // Verify cart is now empty
    await page.goto('/cart');
    await expect(page.getByText('Giỏ hàng của bạn đang trống!')).toBeVisible();
  });

  test('TC02 - Đặt hàng thành công với nhiều sản phẩm + phí ship - voucher, trừ kho từng SKU', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [
        {
          id: 'prod-2',
          name: 'Pate Me-O vị cá hồi thơm ngon cho mèo',
          price: 22000,
          quantity: 2,
          image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600',
          brand: 'Me-O',
        },
        {
          id: 'prod-4',
          name: 'Sữa tắm SOS chuyên dụng làm mềm mượt lông chó mèo',
          price: 145000,
          quantity: 1,
          image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600',
          brand: 'SOS',
        },
      ],
    });

    await page.goto('/cart');
    await page.getByTestId('promo-input').fill('PETOSORY20');
    await page.getByTestId('apply-promo-btn').click();
    await expect(page.getByTestId('promo-message')).toContainText('thành công');

    await page.getByTestId('proceed-checkout-btn').click();
    // 44,000 + 145,000 = 189,000 + 25,000 ship - 20,000 voucher = 194,000
    await expect(page.getByTestId('checkout-total')).toContainText('194.000');

    await page.getByTestId('submit-order-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);

    const prod2 = await getProductApi(request, 'prod-2');
    const prod4 = await getProductApi(request, 'prod-4');
    expect(prod2.stock).toBe(118); // 120 - 2
    expect(prod4.stock).toBe(79); // 80 - 1
  });

  test('TC03 - Mua ngay (Buy Now) từ trang chi tiết không lẫn với giỏ hàng hiện có', async ({ page }) => {
    await seedBrowserSession(page, {
      cartItems: [
        {
          id: 'prod-1',
          name: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
          price: 385000,
          quantity: 1,
          image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600',
          brand: 'Royal Canin',
        },
      ],
    });

    await page.goto('/product/prod-2');
    await page.getByTestId('buy-now-btn').click();
    await expect(page).toHaveURL(/\/checkout\?mode=buynow/);

    // Checkout ONLY contains prod-2, NOT prod-1
    await expect(page.getByTestId('checkout-item-prod-2')).toBeVisible();
    await expect(page.getByTestId('checkout-item-prod-1')).toHaveCount(0);

    await page.getByTestId('submit-order-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);

    // Existing cart item prod-1 must still be untouched in /cart
    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-prod-1')).toBeVisible();
  });

  // =========================================================================
  // NHÓM 2: GIỎ HÀNG (TC04 - TC07)
  // =========================================================================

  test('TC04 - Thêm cùng 1 sản phẩm nhiều lần sẽ cộng dồn trên 1 dòng duy nhất', async ({ page }) => {
    await seedBrowserSession(page);
    await page.goto('/product/prod-1');
    await page.getByTestId('add-to-cart-btn').click();
    await page.getByTestId('add-to-cart-btn').click();
    await page.getByTestId('add-to-cart-btn').click();

    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-prod-1')).toHaveCount(1);
    await expect(page.getByTestId('qty-input-prod-1')).toHaveValue('3');
  });

  test('TC05 - Đổi số lượng trong giỏ: tăng/giảm, chặn chữ abc & số âm -1, nhập 0 hỏi xác nhận xóa', async ({ page }) => {
    await seedBrowserSession(page, {
      cartItems: [
        {
          id: 'prod-2',
          name: 'Pate Me-O vị cá hồi thơm ngon cho mèo',
          price: 22000,
          quantity: 2,
          image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600',
          brand: 'Me-O',
        },
      ],
    });

    await page.goto('/cart');
    // Increase to 3 -> 66,000
    await page.getByTestId('qty-inc-prod-2').click();
    await expect(page.getByTestId('qty-input-prod-2')).toHaveValue('3');
    await expect(page.getByTestId('item-subtotal-prod-2')).toContainText('66.000');

    // Decrease to 2 -> 44,000
    await page.getByTestId('qty-dec-prod-2').click();
    await expect(page.getByTestId('qty-input-prod-2')).toHaveValue('2');
    await expect(page.getByTestId('item-subtotal-prod-2')).toContainText('44.000');

    // Invalid letters "abc" -> blocked & error message
    const qtyInput = page.getByTestId('qty-input-prod-2');
    await qtyInput.fill('abc');
    await qtyInput.press('Enter');
    await expect(page.getByTestId('qty-error-prod-2')).toContainText('không hợp lệ');
    await expect(qtyInput).toHaveValue('2');

    // Negative "-1" -> blocked & error message
    await qtyInput.fill('-1');
    await qtyInput.press('Enter');
    await expect(page.getByTestId('qty-error-prod-2')).toContainText('số âm');
    await expect(qtyInput).toHaveValue('2');

    // Enter 0 -> opens confirm delete modal
    await qtyInput.fill('0');
    await qtyInput.press('Enter');
    await expect(page.getByTestId('confirm-delete-modal')).toBeVisible();
    await page.getByTestId('confirm-delete-yes').click();
    await expect(page.getByText('Giỏ hàng của bạn đang trống!')).toBeVisible();
  });

  test('TC06 - Chọn 2 trên 5 sản phẩm trong giỏ để thanh toán, giữ nguyên 3 sản phẩm còn lại', async ({ page, request }) => {
    const fiveItems = [
      { id: 'prod-1', name: 'Royal Canin', price: 385000, quantity: 1, image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600' },
      { id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 1, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' },
      { id: 'prod-3', name: 'Cat Tree', price: 650000, quantity: 1, image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600' },
      { id: 'prod-4', name: 'Sữa tắm SOS', price: 145000, quantity: 1, image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600' },
      { id: 'prod-5', name: 'Gel Nourse', price: 165000, quantity: 1, image: 'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=600' },
    ];
    await seedBrowserSession(page, { cartItems: fiveItems });

    await page.goto('/cart');
    // Uncheck prod-3, prod-4, prod-5
    await page.getByTestId('select-item-prod-3').uncheck();
    await page.getByTestId('select-item-prod-4').uncheck();
    await page.getByTestId('select-item-prod-5').uncheck();

    await page.getByTestId('proceed-checkout-btn').click();
    await expect(page.getByTestId('checkout-item-prod-1')).toBeVisible();
    await expect(page.getByTestId('checkout-item-prod-2')).toBeVisible();
    await expect(page.getByTestId('checkout-item-prod-3')).toHaveCount(0);

    await page.getByTestId('submit-order-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);

    // Verify stock deducted ONLY for prod-1 & prod-2, NOT prod-3/4/5
    expect((await getProductApi(request, 'prod-1')).stock).toBe(44);
    expect((await getProductApi(request, 'prod-2')).stock).toBe(119);
    expect((await getProductApi(request, 'prod-3')).stock).toBe(15);
    expect((await getProductApi(request, 'prod-4')).stock).toBe(80);
    expect((await getProductApi(request, 'prod-5')).stock).toBe(60);

    // Verify 3 unselected items remain in cart
    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-prod-1')).toHaveCount(0);
    await expect(page.getByTestId('cart-item-prod-2')).toHaveCount(0);
    await expect(page.getByTestId('cart-item-prod-3')).toBeVisible();
    await expect(page.getByTestId('cart-item-prod-4')).toBeVisible();
    await expect(page.getByTestId('cart-item-prod-5')).toBeVisible();
  });

  test('TC07 - Thêm giỏ khi chưa đăng nhập (Guest), sau đó đăng nhập sẽ tự gộp (merge) vào giỏ tài khoản', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
      // Pre-existing item in customer account's saved cart
      localStorage.setItem(
        'petosory_cart_items_customer@petosory.vn',
        JSON.stringify([
          {
            id: 'prod-4',
            name: 'Sữa tắm SOS chuyên dụng làm mềm mượt lông chó mèo',
            price: 145000,
            quantity: 1,
            image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600',
          },
        ])
      );
    });
    await page.reload();

    // As Guest, add prod-2 to cart
    await page.goto('/product/prod-2');
    await page.getByTestId('add-to-cart-btn').click();

    // Log in as Customer via Demo Login button
    await page.goto('/login');
    await page.getByRole('button', { name: 'Khách hàng', exact: true }).click();
    await page.waitForURL('/');

    // Go to /cart -> both guest item (prod-2) AND account item (prod-4) are merged!
    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-prod-2')).toBeVisible();
    await expect(page.getByTestId('cart-item-prod-4')).toBeVisible();
  });

  // =========================================================================
  // NHÓM 3: CONCURRENCY & IDEMPOTENCY (TC08 - TC10)
  // =========================================================================

  test('TC08 - 2 người dùng bấm Đặt hàng sản phẩm stock=1 tại cùng 1 mili-giây: 1 thành công, 1 báo hết hàng', async ({ request }) => {
    await resetBackend(request, { productOverrides: { 'prod-1': { stock: 1 } } });

    const payload = {
      items: [{ id: 'prod-1', quantity: 1 }],
      receiver: { fullName: 'Test Race', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' },
      paymentMethod: 'COD',
      simulateLatencyMs: 60,
    };

    const [res1, res2] = await Promise.all([
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer', 'Idempotency-Key': 'race-tc08-1' },
        data: payload,
      }),
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer-2', 'Idempotency-Key': 'race-tc08-2' },
        data: payload,
      }),
    ]);

    const statuses = [res1.status(), res2.status()].sort();
    expect(statuses).toEqual([201, 409]);

    const failedBody = res1.status() === 409 ? await res1.json() : await res2.json();
    expect(failedBody.code).toBe('OUT_OF_STOCK');

    // Stock must be 0, never negative, and strictly 1 order created
    const prod1 = await getProductApi(request, 'prod-1');
    expect(prod1.stock).toBe(0);
    expect((await getAllOrdersApi(request)).length).toBe(1);
  });

  test('TC09 - Tồn kho còn 5: User A mua 4 và User B mua 3 cùng lúc -> 1 thành công (còn 1), người sau báo chỉ còn 1', async ({ request }) => {
    await resetBackend(request, { productOverrides: { 'prod-1': { stock: 5 } } });

    const receiver = { fullName: 'Race User', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' };
    const [resA, resB] = await Promise.all([
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer', 'Idempotency-Key': 'race-tc09-a' },
        data: { items: [{ id: 'prod-1', quantity: 4 }], receiver, paymentMethod: 'COD', simulateLatencyMs: 60 },
      }),
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer-2', 'Idempotency-Key': 'race-tc09-b' },
        data: { items: [{ id: 'prod-1', quantity: 3 }], receiver, paymentMethod: 'COD', simulateLatencyMs: 60 },
      }),
    ]);

    expect([resA.status(), resB.status()].sort()).toEqual([201, 409]);
    const winnerQty = resA.status() === 201 ? 4 : 3;
    const expectedRemaining = 5 - winnerQty;
    const loserBody = resA.status() === 409 ? await resA.json() : await resB.json();

    expect(loserBody.code).toBe('INSUFFICIENT_STOCK');
    expect(loserBody.availableStock).toBe(expectedRemaining);
    expect(loserBody.message).toContain(`chỉ còn ${expectedRemaining} trong kho`);

    const prod1 = await getProductApi(request, 'prod-1');
    expect(prod1.stock).toBe(expectedRemaining);
  });

  test('TC10 - 1 người mở 2 request/tab cùng 1 Idempotency-Key đặt hàng đồng thời -> chỉ tạo duy nhất 1 đơn', async ({ request }) => {
    const receiver = { fullName: 'Nguyễn Thị Hương', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' };
    const sharedKey = 'tab-shared-idempotency-tc10';

    const [r1, r2] = await Promise.all([
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer', 'Idempotency-Key': sharedKey },
        data: { items: [{ id: 'prod-2', quantity: 2 }], receiver, paymentMethod: 'COD', simulateLatencyMs: 50 },
      }),
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer', 'Idempotency-Key': sharedKey },
        data: { items: [{ id: 'prod-2', quantity: 2 }], receiver, paymentMethod: 'COD', simulateLatencyMs: 50 },
      }),
    ]);

    const b1 = await r1.json();
    const b2 = await r2.json();
    expect(b1.id).toBe(b2.id);
    expect((await getAllOrdersApi(request)).length).toBe(1);
    expect((await getProductApi(request, 'prod-2')).stock).toBe(118); // deducted only once
  });

  // =========================================================================
  // NHÓM 4: TỒN KHO & GIÁ CẢ (TC11 - TC13)
  // =========================================================================

  test('TC11 - Sản phẩm vừa hết hàng (stock = 0) ngay lúc đang ở Checkout -> chặn đặt hàng & báo hết hàng', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [
        { id: 'prod-5', name: 'Gel dinh dưỡng Nourse 21', price: 165000, quantity: 1, image: 'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=600' },
      ],
    });

    await page.goto('/checkout');
    // Stock drops to 0 on backend right while customer is on Checkout
    await request.patch(`${API_URL}/api/products/prod-5`, { data: { stock: 0 } });

    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByTestId('checkout-error-alert')).toContainText('vừa hết hàng');
    expect((await getAllOrdersApi(request)).length).toBe(0);
  });

  test('TC12 - Sản phẩm bị Admin ẩn khi đang nằm trong giỏ -> hiển thị không còn khả dụng & chặn thanh toán', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [
        { id: 'prod-6', name: 'Đồ chơi gặm nhấm hình xương', price: 49000, quantity: 1, image: 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=600' },
      ],
    });

    // Admin hides prod-6
    await request.patch(`${API_URL}/api/products/prod-6`, { data: { isHidden: true } });

    await page.goto('/cart');
    await expect(page.getByTestId('unavailable-badge-prod-6')).toContainText('Sản phẩm không còn khả dụng');
    await expect(page.getByTestId('unavailable-checkout-warning')).toBeVisible();
    await expect(page.getByTestId('proceed-checkout-btn')).toBeDisabled();
  });

  test('TC13 - Admin đổi giá sản phẩm khi khách đang ở Checkout -> cảnh báo lệch giá & yêu cầu xác nhận giá mới', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [
        { id: 'prod-4', name: 'Sữa tắm SOS', price: 145000, quantity: 1, image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600' },
      ],
    });

    await page.goto('/checkout');
    // Admin increases price from 145,000 -> 199,000
    await request.patch(`${API_URL}/api/products/prod-4`, { data: { price: 199000 } });

    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByTestId('price-changed-alert')).toBeVisible();
    await expect(page.getByTestId('price-changed-alert')).toContainText('199.000');

    // Confirm new price -> order created with new price (199k + 25k ship = 224k)
    await page.getByTestId('confirm-new-price-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);
    const orders = await getAllOrdersApi(request);
    expect(orders[0].subtotal).toBe(199000);
    expect(orders[0].totalAmount).toBe(224000);
  });

  // =========================================================================
  // NHÓM 5: ĐỊA CHỈ & PHÍ SHIP (TC14 - TC16)
  // =========================================================================

  test('TC14 - Bỏ trống trường bắt buộc hoặc SĐT sai định dạng -> báo lỗi tại field, không tạo đơn', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 1, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' }],
    });

    await page.goto('/checkout');
    await page.getByTestId('checkout-fullname').fill('');
    await page.getByTestId('checkout-phone').fill('12345abc');
    await page.getByTestId('checkout-address').fill('');

    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByText(/Vui lòng nhập họ tên người nhận/i)).toBeVisible();
    await expect(page.getByText(/Vui lòng nhập số điện thoại hợp lệ/i)).toBeVisible();
    await expect(page.getByText(/Vui lòng nhập địa chỉ giao hàng chi tiết/i)).toBeVisible();
    expect((await getAllOrdersApi(request)).length).toBe(0);
  });

  test('TC15 - Nhập ký tự đặc biệt, emoji, XSS & chuỗi >500 ký tự vào ghi chú/địa chỉ -> an toàn không lỗi XSS', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 1, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' }],
    });

    await page.goto('/checkout');
    await page.getByTestId('checkout-fullname').fill('Hương 🐶 <script>window.__xss=1</script>');
    await page.getByTestId('checkout-address').fill('Số 15 Ngõ 91 Nguyễn Chí Thanh 🐾 Hà Nội');
    await page.getByTestId('checkout-note').fill('Ghi chú 🐱 ' + 'X'.repeat(550));

    await page.getByTestId('submit-order-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);

    const xssFired = await page.evaluate(() => Boolean(window.__xss));
    expect(xssFired).toBe(false);

    const orders = await getAllOrdersApi(request);
    expect(orders[0].receiver.fullName).not.toContain('<script>');
    expect(orders[0].receiver.note.length).toBeLessThanOrEqual(500);
  });

  test('TC16 - Đổi khu vực giao hàng từ nội thành sang ngoại tỉnh / vùng xa -> phí ship & tổng tiền tính lại chính xác', async ({ page }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 2, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' }],
    });

    await page.goto('/checkout');
    // Default hanoi_inner: 44,000 + 25,000 = 69,000
    await expect(page.getByTestId('checkout-shipping')).toContainText('25.000');
    await expect(page.getByTestId('checkout-total')).toContainText('69.000');

    // Switch to other_province: 44,000 + 45,000 = 89,000
    await page.getByTestId('shipping-region-select').selectOption('other_province');
    await expect(page.getByTestId('checkout-shipping')).toContainText('45.000');
    await expect(page.getByTestId('checkout-total')).toContainText('89.000');

    // Switch to remote: 44,000 + 60,000 = 104,000
    await page.getByTestId('shipping-region-select').selectOption('remote');
    await expect(page.getByTestId('checkout-shipping')).toContainText('60.000');
    await expect(page.getByTestId('checkout-total')).toContainText('104.000');
  });

  // =========================================================================
  // NHÓM 6: VOUCHER (TC17 - TC19)
  // =========================================================================

  test('TC17 - Áp mã giảm giá rồi giảm số lượng khiến đơn dưới giá trị tối thiểu -> tự gỡ mã & thông báo', async ({ page }) => {
    await seedBrowserSession(page, {
      cartItems: [
        { id: 'prod-4', name: 'Sữa tắm SOS', price: 145000, quantity: 3, image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600' },
      ],
    });

    await page.goto('/cart');
    // Subtotal = 435,000 >= 300,000 -> PETCARE10 valid
    await page.getByTestId('promo-input').fill('PETCARE10');
    await page.getByTestId('apply-promo-btn').click();
    await expect(page.getByTestId('promo-message')).toContainText('thành công');

    // Reduce qty from 3 -> 2 (Subtotal = 290,000 < 300,000)
    await page.getByTestId('qty-dec-prod-4').click();
    await expect(page.getByTestId('promo-auto-removed-notice')).toContainText('tự động gỡ mã PETCARE10');
    // Total recalculated cleanly: 290,000 + 25,000 ship = 315,000
    await expect(page.getByTestId('cart-total')).toContainText('315.000');
  });

  test('TC18 - 2 người dùng cùng đặt hàng với 1 mã giảm giá còn đúng 1 lượt cuối -> chỉ 1 đơn thành công', async ({ request }) => {
    const receiver = { fullName: 'Voucher Race', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' };
    const [r1, r2] = await Promise.all([
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer', 'Idempotency-Key': 'tc18-u1' },
        data: { items: [{ id: 'prod-4', quantity: 1 }], receiver, paymentMethod: 'COD', voucherCode: 'LASTONE', simulateLatencyMs: 50 },
      }),
      request.post(`${API_URL}/api/orders`, {
        headers: { Authorization: 'Bearer mock-jwt-demo-customer-2', 'Idempotency-Key': 'tc18-u2' },
        data: { items: [{ id: 'prod-4', quantity: 1 }], receiver, paymentMethod: 'COD', voucherCode: 'LASTONE', simulateLatencyMs: 50 },
      }),
    ]);

    expect([r1.status(), r2.status()].sort()).toEqual([201, 409]);
    const loser = r1.status() === 409 ? await r1.json() : await r2.json();
    expect(loser.code).toBe('VOUCHER_EXHAUSTED');
    expect(loser.message).toContain('hết lượt sử dụng');
  });

  test('TC19 - Nhập mã hết hạn, chưa tới giờ hiệu lực, sai mã hoặc mã của người khác -> báo đúng nguyên nhân', async ({ page }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-1', name: 'Royal Canin', price: 385000, quantity: 1, image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600' }],
    });

    await page.goto('/cart');

    const cases = [
      { code: 'EXPIRED2025', expected: 'hết hạn' },
      { code: 'FUTURE2099', expected: 'chưa đến thời gian hiệu lực' },
      { code: 'SAIMA9999', expected: 'không hợp lệ' },
      { code: 'VIPONLY', expected: 'tài khoản khác' },
    ];

    for (const c of cases) {
      await page.getByTestId('promo-input').fill(c.code);
      await page.getByTestId('apply-promo-btn').click();
      await expect(page.getByTestId('promo-message')).toContainText(c.expected);
    }
    // No discount applied (385,000 + 25,000 = 410,000)
    await expect(page.getByTestId('cart-total')).toContainText('410.000');
  });

  // =========================================================================
  // NHÓM 7: THANH TOÁN ONLINE (TC20 - TC22)
  // =========================================================================

  test('TC20 - Thanh toán online (VNPAY) thành công qua webhook -> Đã thanh toán & giữ trừ tồn kho', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-3', name: 'Cat Tree', price: 650000, quantity: 1, image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600' }],
    });

    await page.goto('/checkout');
    await page.getByTestId('payment-option-VNPAY').click();
    await page.getByTestId('submit-order-btn').click();

    await expect(page.getByTestId('payment-gateway-modal')).toBeVisible();
    await page.getByTestId('pay-success-btn').click();

    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);
    await expect(page.getByText(/Đã thanh toán Online/i)).toBeVisible();
    expect((await getProductApi(request, 'prod-3')).stock).toBe(14);
  });

  test('TC21 - Hủy giao dịch thanh toán online giữa chừng -> hủy đơn & hoàn trả tồn kho giữ chỗ', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-3', name: 'Cat Tree', price: 650000, quantity: 1, image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600' }],
    });

    await page.goto('/checkout');
    await page.getByTestId('payment-option-MOMO').click();
    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByTestId('payment-gateway-modal')).toBeVisible();

    // While modal is open, stock is reserved (15 -> 14)
    expect((await getProductApi(request, 'prod-3')).stock).toBe(14);

    // User cancels payment midway -> stock restored back to 15!
    await page.getByTestId('pay-cancel-btn').click();
    await expect(page.getByTestId('checkout-error-alert')).toContainText('hoàn trả lại tồn kho');
    expect((await getProductApi(request, 'prod-3')).stock).toBe(15);
  });

  test('TC22 - Thanh toán thất bại (sai OTP / không đủ số dư) -> thông báo lỗi & cho đổi sang COD không mất đơn', async ({ page }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-7', name: 'Cát vệ sinh Cature', price: 135000, quantity: 1, image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600' }],
    });

    await page.goto('/checkout');
    await page.getByTestId('payment-option-VNPAY').click();
    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByTestId('payment-gateway-modal')).toBeVisible();

    // Simulate payment failure
    await page.getByTestId('pay-fail-btn').click();
    await expect(page.getByTestId('payment-failed-alert')).toContainText('không đủ số dư');

    // Switch to COD without losing order data
    await page.getByTestId('pay-switch-cod-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);
    await expect(page.getByText(/COD/i).first()).toBeVisible();
  });

  // =========================================================================
  // NHÓM 8: MẠNG & RETRY (TC23 - TC25)
  // =========================================================================

  test('TC23 - Double-click / spam click nút Đặt hàng khi mạng chậm -> disable ngay & chỉ tạo 1 đơn', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 1, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' }],
    });

    await page.route('**/api/orders', async (route) => {
      if (route.request().method() === 'POST') {
        await new Promise((r) => setTimeout(r, 350));
      }
      await route.continue();
    });

    await page.goto('/checkout');
    const submitBtn = page.getByTestId('submit-order-btn');
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled();
    // Attempt forced second click while in-flight
    await submitBtn.click({ force: true });

    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);
    expect((await getAllOrdersApi(request)).length).toBe(1);
    expect((await getProductApi(request, 'prod-2')).stock).toBe(119);
  });

  test('TC24 - Mất kết nối mạng khi bấm Đặt hàng -> báo lỗi, khi có mạng lại KHÔNG tự gửi lại gây đúp đơn', async ({ page, context, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 1, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' }],
    });

    await page.goto('/checkout');
    await context.setOffline(true);
    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByTestId('checkout-error-alert')).toContainText(/Mất kết nối/i);

    // Restore network -> wait and verify NO auto-resubmit happened
    await context.setOffline(false);
    await page.waitForTimeout(800);
    expect((await getAllOrdersApi(request)).length).toBe(0);
  });

  test('TC25 - Bấm nút Back sau khi đặt hàng thành công -> không quay lại form checkout đặt trùng', async ({ page, request }) => {
    await seedBrowserSession(page, {
      cartItems: [{ id: 'prod-2', name: 'Pate Me-O', price: 22000, quantity: 1, image: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600' }],
    });

    await page.goto('/cart');
    await page.getByTestId('proceed-checkout-btn').click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.getByTestId('submit-order-btn').click();
    await expect(page).toHaveURL(/\/orders\/ORD-\d+\?new=true/);

    // Browser Back should NOT show checkout form (replace: true skipped /checkout in history)
    await page.goBack();
    await expect(page).not.toHaveURL(/\/checkout$/);
    expect((await getAllOrdersApi(request)).length).toBe(1);
  });

  // =========================================================================
  // NHÓM 9: BẢO MẬT & QUYỀN HẠN (TC26 - TC29)
  // =========================================================================

  test('TC26 - Giả mạo price = 0 hoặc 1đ trong payload API -> Backend tự lấy giá DB (385.000đ)', async ({ request }) => {
    const res = await request.post(`${API_URL}/api/orders`, {
      headers: { Authorization: 'Bearer mock-jwt-demo-customer' },
      data: {
        items: [{ id: 'prod-1', quantity: 1, price: 1 }],
        receiver: { fullName: 'Hacker', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' },
        paymentMethod: 'COD',
      },
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.items[0].price).toBe(385000);
    expect(body.subtotal).toBe(385000);
    expect(body.totalAmount).toBe(410000);
  });

  test('TC27 - Sửa userId hoặc addressId sang ID tài khoản khác -> Backend trả về 403 Forbidden', async ({ request }) => {
    const baseData = {
      items: [{ id: 'prod-2', quantity: 1 }],
      receiver: { fullName: 'Hacker', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' },
      paymentMethod: 'COD',
    };

    const resUser = await request.post(`${API_URL}/api/orders`, {
      headers: { Authorization: 'Bearer mock-jwt-demo-customer' },
      data: { ...baseData, userId: 'usr-102' },
    });
    expect(resUser.status()).toBe(403);

    const resAddr = await request.post(`${API_URL}/api/orders`, {
      headers: { Authorization: 'Bearer mock-jwt-demo-customer' },
      data: { ...baseData, addressId: 'addr-102' },
    });
    expect(resAddr.status()).toBe(403);
  });

  test('TC28 - Truyền số lượng âm (quantity = -5) qua API -> từ chối 400 Bad Request', async ({ request }) => {
    const res = await request.post(`${API_URL}/api/orders`, {
      headers: { Authorization: 'Bearer mock-jwt-demo-customer' },
      data: {
        items: [{ id: 'prod-1', quantity: -5 }],
        receiver: { fullName: 'Hacker', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' },
        paymentMethod: 'COD',
      },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.code).toBe('INVALID_QUANTITY');
  });

  test('TC29 - Token hết hạn hoặc tài khoản bị khóa ngay trước lúc bấm Đặt hàng -> chặn tạo đơn, giữ nguyên giỏ hàng', async ({ page, request }) => {
    const cartSeed = [
      { id: 'prod-1', name: 'Royal Canin', price: 385000, quantity: 1, image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600' },
    ];
    await seedBrowserSession(page, { cartItems: cartSeed });

    await page.goto('/checkout');
    // Simulate token expiring right before user clicks Submit
    await page.evaluate(() => {
      localStorage.setItem('petosory_auth_token', JSON.stringify('expired-token'));
    });

    await page.getByTestId('submit-order-btn').click();
    await expect(page.getByTestId('checkout-error-alert')).toContainText('hết hạn');
    await expect(page.getByTestId('relogin-btn')).toBeVisible();
    expect((await getAllOrdersApi(request)).length).toBe(0);

    // Cart items must remain preserved!
    await page.goto('/cart');
    await expect(page.getByTestId('cart-item-prod-1')).toBeVisible();

    // Also verify banned account returns 403
    const bannedRes = await request.post(`${API_URL}/api/orders`, {
      headers: { Authorization: 'Bearer mock-jwt-banned' },
      data: {
        items: [{ id: 'prod-1', quantity: 1 }],
        receiver: { fullName: 'Banned', phone: '0912345678', address: '15 Nguyễn Chí Thanh, Hà Nội' },
        paymentMethod: 'COD',
      },
    });
    expect(bannedRes.status()).toBe(403);
    expect((await bannedRes.json()).code).toBe('ACCOUNT_BANNED');
  });
});
