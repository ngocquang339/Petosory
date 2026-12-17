import { test, expect } from '@playwright/test';

const API_URL = 'http://127.0.0.1:4000';
const ONE_PX_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64'
);

const stubExternal = async (page) => {
  await page.route('**/*google.com/vt/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: ONE_PX_PNG })
  );
  await page.route('**/*ipinfo.io/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ loc: '21.0182,105.8245', city: 'Hà Nội', region: 'Hà Nội' }),
    })
  );
  await page.route('**/*freeipapi.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ latitude: 21.0182, longitude: 105.8245, cityName: 'Hà Nội', regionName: 'Hà Nội' }),
    })
  );
  await page.route('**/*ipwho.is/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, latitude: 21.0182, longitude: 105.8245, city: 'Hà Nội', region: 'Hà Nội' }),
    })
  );
};

test.describe('Spa Detail Panel, Spa Owner Setup & Customer Reviews E2E', () => {
  test.beforeEach(async ({ page, request }) => {
    await request.post(`${API_URL}/api/test/reset`, { data: {} });
    await stubExternal(page);
  });

  test.afterAll(async ({ request }) => {
    await request.post(`${API_URL}/api/test/exit-sandbox`).catch(() => {});
  });

  test('SD01 - Left card Chi tiết button opens centered horizontal detail panel with rating, services & reviews', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/map');

    await page.getByTestId('detail-btn-real-pethealth-tqd').click();

    const modal = page.getByTestId('spa-detail-modal');
    await expect(modal).toBeVisible();

    // Verify horizontal rectangular shape (width > height) on desktop AND header/X button are completely unobstructed
    const dialogBox = await modal.locator('> div').nth(1).boundingBox();
    expect(dialogBox).toBeTruthy();
    expect(dialogBox.width).toBeGreaterThan(dialogBox.height);
    expect(dialogBox.y).toBeGreaterThanOrEqual(8);

    const closeBtn = page.getByTestId('close-spa-detail-btn');
    await expect(closeBtn).toBeVisible();
    const closeBox = await closeBtn.boundingBox();
    expect(closeBox).toBeTruthy();
    const hitCloseBtn = await page.evaluate(({ cx, cy }) => {
      const topEl = document.elementFromPoint(cx, cy);
      return Boolean(topEl && topEl.closest('[data-testid="close-spa-detail-btn"]'));
    }, { cx: closeBox.x + closeBox.width / 2, cy: closeBox.y + closeBox.height / 2 });
    expect(hitCloseBtn).toBe(true);

    await expect(page.getByTestId('spa-detail-name')).toContainText('PetHealth');
    await expect(page.getByTestId('spa-detail-address')).toContainText('55 Trần Quang Diệu');
    await expect(page.getByTestId('spa-detail-avg-rating')).toContainText('—');
    await expect(page.getByTestId('spa-detail-review-count')).toContainText('0');
    await expect(page.getByTestId('spa-detail-services')).toContainText('Nổi bật');
    await expect(page.getByTestId('spa-detail-reviews-list')).toContainText('Chưa có đánh giá nào');

    // Verify clicking X closes the modal cleanly
    await closeBtn.click();
    await expect(modal).toHaveCount(0);
  });

  test('SD02 - Spa Owner updates description, gallery & featured service -> reflects live in Customer Detail Panel', async ({ page }) => {
    // Log in as SPA_OWNER
    await page.addInitScript(() => {
      localStorage.setItem(
        'petosory_current_user',
        JSON.stringify({
          id: 'usr-spa-owner-1',
          email: 'spa-owner@petosory.vn',
          fullName: 'Trần Văn Quản Lý (Chủ Spa)',
          role: 'spa_owner',
        })
      );
      localStorage.setItem('petosory_auth_token', JSON.stringify('mock-jwt-demo-spa_owner'));
    });

    await page.goto('/owner-dashboard');
    await page.getByRole('button', { name: /Định vị cơ sở & Menu dịch vụ/i }).click();

    // Select Kún Miu Spa & customize detail info
    await page.getByTestId('owner-select-spa-real-kunmiu-antrach').click();
    await page
      .getByTestId('owner-spa-description')
      .fill('Phòng tắm sục ozon Nhật Bản mới nâng cấp 2026, không gian khử khuẩn chuẩn thú y.');
    await page.getByTestId('owner-new-service-name').fill('Tắm bùn khoáng Organic VIP');
    await page.getByTestId('owner-new-service-price').fill('350000');
    await page.getByTestId('owner-add-service-btn').click();
    await page.getByTestId('owner-save-spa-btn').click();
    await expect(page.getByText(/Đã lưu & cập nhật hồ sơ chi tiết/i)).toBeVisible();

    // Now open /map as customer and click "Chi tiết" on Kún Miu Spa
    await page.goto('/map');
    await page.getByTestId('detail-btn-real-kunmiu-antrach').click();

    await expect(page.getByTestId('spa-detail-description')).toContainText('Phòng tắm sục ozon Nhật Bản mới nâng cấp 2026');
    await expect(page.getByTestId('spa-detail-services')).toContainText('Tắm bùn khoáng Organic VIP');
    await expect(page.getByTestId('spa-detail-services')).toContainText('350.000');
  });

  test('SD03 - Customer votes stars and submits review inside Detail Panel -> updates list & count live', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'petosory_current_user',
        JSON.stringify({
          id: 'usr-101',
          email: 'customer@petosory.vn',
          fullName: 'Nguyễn Thị Hương',
          role: 'customer',
          pets: [{ id: 'pet-1', name: 'Mochi', type: 'cat', weightKg: 4.2 }],
        })
      );
      localStorage.setItem('petosory_auth_token', JSON.stringify('mock-jwt-demo-customer'));
    });

    await page.goto('/map');
    await page.getByTestId('detail-btn-real-kunmiu-antrach').click();

    const beforeCount = Number(await page.getByTestId('spa-detail-review-count').textContent());
    await page.getByTestId('review-star-5').click();
    await page.getByTestId('review-petname-input').fill('Bé Mochi (Mèo Anh)');
    await page
      .getByTestId('review-comment-input')
      .fill('Dịch vụ rất chuyên nghiệp, nhân viên nhẹ tay và phòng tắm thơm sạch!');
    await page.getByTestId('submit-review-btn').click();

    await expect(page.getByTestId('review-success')).toBeVisible();
    await expect(page.getByTestId('spa-detail-reviews-list')).toContainText(
      'Dịch vụ rất chuyên nghiệp, nhân viên nhẹ tay'
    );
    await expect(page.getByTestId('spa-detail-avg-rating')).toContainText('5.0');
    const afterCount = Number(await page.getByTestId('spa-detail-review-count').textContent());
    expect(afterCount).toBe(beforeCount + 1);
  });
});
