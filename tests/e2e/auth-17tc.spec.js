import { test, expect } from '@playwright/test';

const API_BASE = 'http://127.0.0.1:4000';

const resetSandbox = async (request) => {
  const res = await request.post(`${API_BASE}/api/test/reset`, { data: {} });
  expect(res.ok()).toBeTruthy();
};

const clearBrowserAuth = async (page) => {
  await page.addInitScript(() => {
    localStorage.removeItem('petosory_current_user');
    localStorage.removeItem('petosory_auth_token');
    localStorage.removeItem('petosory_pending_registration');
  });
};

test.describe('Petosory Auth — 17 Test Cases (RG01-RG09 & LG01-LG08)', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetSandbox(request);
    await clearBrowserAuth(page);
  });

  test.afterAll(async ({ request }) => {
    await request.post(`${API_BASE}/api/test/exit-sandbox`, { data: {} });
  });

  // ==================== REGISTER (RG01 - RG09) ====================

  test('RG01: Submit empty register form blocks submission, shows all field errors & focuses first invalid field', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-submit-btn').click();

    await expect(page.getByTestId('error-register-fullName')).toBeVisible();
    await expect(page.getByTestId('error-register-email')).toBeVisible();
    await expect(page.getByTestId('error-register-phone')).toBeVisible();
    await expect(page.getByTestId('error-register-password')).toBeVisible();
    await expect(page.getByTestId('error-register-confirmPassword')).toBeVisible();
    await expect(page.getByTestId('error-register-terms')).toBeVisible();

    // First invalid field receives focus
    await expect(page.getByTestId('register-fullname')).toBeFocused();
    expect(apiCalls).toBe(0);
  });

  test('RG02: Invalid email & phone formats are blocked client-side with zero API calls', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('Nguyễn Văn An');
    await page.getByTestId('register-password').fill('Password@123');
    await page.getByTestId('register-confirm-password').fill('Password@123');
    await page.getByTestId('register-terms-checkbox').check();

    // Invalid emails
    for (const badEmail of ['abc', 'user@', 'user@domain', 'a b@c.com']) {
      await page.getByTestId('register-email').fill(badEmail);
      await page.getByTestId('register-phone').fill('0911223344');
      await page.getByTestId('register-submit-btn').click();
      await expect(page.getByTestId('error-register-email')).toContainText('email không hợp lệ');
    }

    // Invalid phones
    await page.getByTestId('register-email').fill('valid.user@gmail.com');
    for (const badPhone of ['123', '0123456789012', '0912abc890']) {
      await page.getByTestId('register-phone').fill(badPhone);
      await page.getByTestId('register-submit-btn').click();
      await expect(page.getByTestId('error-register-phone')).toContainText('Số điện thoại không hợp lệ');
    }

    expect(apiCalls).toBe(0);
  });

  test('RG03: Duplicate email (case-insensitive) & duplicate phone rejected with clear notice', async ({
    page,
  }) => {
    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('Nguyễn Văn Trùng');
    await page.getByTestId('register-email').fill('Customer@Petosory.VN');
    await page.getByTestId('register-phone').fill('0911223388');
    await page.getByTestId('register-password').fill('Password@123');
    await page.getByTestId('register-confirm-password').fill('Password@123');
    await page.getByTestId('register-terms-checkbox').check();

    await page.getByTestId('register-submit-btn').click();
    await expect(page.getByTestId('error-register-email')).toContainText('đã được sử dụng');
    await expect(page.getByTestId('register-error-banner')).toContainText('Email này đã được sử dụng');

    // Duplicate phone with unique email
    await page.getByTestId('register-email').fill('unique.user99@gmail.com');
    await page.getByTestId('register-phone').fill('0912 345 678');
    await page.getByTestId('register-submit-btn').click();
    await expect(page.getByTestId('error-register-phone')).toContainText('đã được đăng ký');
    await expect(page.getByTestId('register-otp-step')).toHaveCount(0);
  });

  test('RG04: Weak or short passwords fail strength check with clear policy prompt', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('Nguyễn Văn Bình');
    await page.getByTestId('register-email').fill('binh.test@gmail.com');
    await page.getByTestId('register-phone').fill('0911223345');
    await page.getByTestId('register-terms-checkbox').check();

    for (const weakPass of ['123456', 'abcdef', 'abcdefgh', 'Abcdefgh']) {
      await page.getByTestId('register-password').fill(weakPass);
      await page.getByTestId('register-confirm-password').fill(weakPass);
      await page.getByTestId('register-submit-btn').click();
      await expect(page.getByTestId('error-register-password')).toBeVisible();
    }

    expect(apiCalls).toBe(0);
  });

  test('RG05: Whitespace-only & >128-char passwords rejected cleanly without crash', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('Nguyễn Văn Cường');
    await page.getByTestId('register-email').fill('cuong.test@gmail.com');
    await page.getByTestId('register-phone').fill('0911223346');
    await page.getByTestId('register-terms-checkbox').check();

    // Whitespace-only password
    await page.getByTestId('register-password').fill('        ');
    await page.getByTestId('register-confirm-password').fill('        ');
    await page.getByTestId('register-submit-btn').click();
    await expect(page.getByTestId('error-register-password')).toContainText('khoảng trắng');

    // Over-long password (200 chars)
    const hugePass = 'Aa1@' + 'x'.repeat(196);
    await page.getByTestId('register-password').fill(hugePass);
    await page.getByTestId('register-confirm-password').fill(hugePass);
    await page.getByTestId('register-submit-btn').click();
    await expect(page.getByTestId('error-register-password')).toContainText('128 ký tự');

    expect(apiCalls).toBe(0);
  });

  test('RG06: Password & Confirm Password mismatch (incl. case diff) shows inline error with 0 API calls', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('Nguyễn Văn Dũng');
    await page.getByTestId('register-email').fill('dung.test@gmail.com');
    await page.getByTestId('register-phone').fill('0911223347');
    await page.getByTestId('register-password').fill('Password@123');
    await page.getByTestId('register-confirm-password').fill('password@123');
    await page.getByTestId('register-terms-checkbox').check();

    await page.getByTestId('register-submit-btn').click();
    await expect(page.getByTestId('error-register-confirmPassword')).toContainText(
      'Mật khẩu xác nhận không khớp'
    );
    expect(apiCalls).toBe(0);
  });

  test('RG07: XSS script tags, emoji, special chars, and whitespace-only fullName are rejected safely', async ({
    page,
  }) => {
    let apiCalls = 0;
    let alertTriggered = false;
    page.on('dialog', async (d) => {
      alertTriggered = true;
      await d.dismiss();
    });
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-email').fill('safe.name@gmail.com');
    await page.getByTestId('register-phone').fill('0911223348');
    await page.getByTestId('register-password').fill('Password@123');
    await page.getByTestId('register-confirm-password').fill('Password@123');
    await page.getByTestId('register-terms-checkbox').check();

    for (const badName of ['<script>alert(1)</script>', 'Nguyen 😀', '@User#123!', '     ']) {
      await page.getByTestId('register-fullname').fill(badName);
      await page.getByTestId('register-submit-btn').click();
      await expect(page.getByTestId('error-register-fullName')).toBeVisible();
    }

    expect(alertTriggered).toBe(false);
    expect(apiCalls).toBe(0);
  });

  test('RG08: Unchecked Terms of Service checkbox blocks registration and prompts consent', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register')) apiCalls += 1;
    });

    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('Nguyễn Thị Lan');
    await page.getByTestId('register-email').fill('lan.terms@gmail.com');
    await page.getByTestId('register-phone').fill('0911223349');
    await page.getByTestId('register-password').fill('Password@123');
    await page.getByTestId('register-confirm-password').fill('Password@123');

    await expect(page.getByTestId('register-terms-checkbox')).not.toBeChecked();
    await page.getByTestId('register-submit-btn').click();

    await expect(page.getByTestId('error-register-terms')).toContainText('Điều khoản dịch vụ');
    expect(apiCalls).toBe(0);
  });

  test('RG09: Leading/trailing whitespace in email & fullName is auto-trimmed and normalized', async ({
    page,
  }) => {
    let sentPayload = null;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/register') && req.method() === 'POST') {
        sentPayload = req.postDataJSON();
      }
    });

    await page.goto('/register');
    await page.getByTestId('register-fullname').fill('   Nguyễn Văn Trim   ');
    await page.getByTestId('register-email').fill('   TrimUser.E2E@Gmail.com   ');
    await page.getByTestId('register-phone').fill('0911223350');
    await page.getByTestId('register-password').fill('Password@123');
    await page.getByTestId('register-confirm-password').fill('Password@123');
    await page.getByTestId('register-terms-checkbox').check();

    await page.getByTestId('register-submit-btn').click();

    await expect(page.getByTestId('register-otp-step')).toBeVisible();
    await expect(page.getByTestId('register-otp-email-notice')).toContainText(
      'trimuser.e2e@gmail.com'
    );
    expect(sentPayload?.email).toBe('trimuser.e2e@gmail.com');
    expect(sentPayload?.fullName).toBe('Nguyễn Văn Trim');
  });

  // ==================== LOGIN (LG01 - LG08) ====================

  test('LG01: Empty identifier and/or empty password shows inline required errors with 0 API calls', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/login')) apiCalls += 1;
    });

    await page.goto('/login');
    await page.getByTestId('login-submit-btn').click();

    await expect(page.getByTestId('error-login-identifier')).toBeVisible();
    await expect(page.getByTestId('error-login-password')).toBeVisible();
    await expect(page.getByTestId('login-identifier')).toBeFocused();

    // Fill identifier only, leave password empty
    await page.getByTestId('login-identifier').fill('customer@petosory.vn');
    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('error-login-password')).toBeVisible();
    await expect(page.getByTestId('login-password')).toBeFocused();

    expect(apiCalls).toBe(0);
  });

  test('LG02: Invalid email/phone format in login shows format error without calling API', async ({
    page,
  }) => {
    let apiCalls = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/login')) apiCalls += 1;
    });

    await page.goto('/login');
    await page.getByTestId('login-password').fill('Petosory@123');

    for (const badId of ['abc', 'user@', '123']) {
      await page.getByTestId('login-identifier').fill(badId);
      await page.getByTestId('login-submit-btn').click();
      await expect(page.getByTestId('error-login-identifier')).toContainText(
        'Định dạng email hoặc số điện thoại không hợp lệ'
      );
    }

    expect(apiCalls).toBe(0);
  });

  test('LG03: Valid email + wrong password (incl. CapsLock mismatch) returns generic error & no token', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByTestId('login-identifier').fill('customer@petosory.vn');
    await page.getByTestId('login-password').fill('pETOSORY@123');
    await page.getByTestId('login-submit-btn').click();

    await expect(page.getByTestId('login-error-banner')).toHaveText(
      'Email/SĐT hoặc mật khẩu không chính xác.'
    );
    await expect(page).toHaveURL(/\/login$/);
    const token = await page.evaluate(() => localStorage.getItem('petosory_auth_token'));
    expect(token).toBeNull();
  });

  test('LG04: Non-existent account returns identical generic error (anti-enumeration) & no session', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByTestId('login-identifier').fill('nonexistent.account@petosory.vn');
    await page.getByTestId('login-password').fill('Petosory@123');
    await page.getByTestId('login-submit-btn').click();

    await expect(page.getByTestId('login-error-banner')).toHaveText(
      'Email/SĐT hoặc mật khẩu không chính xác.'
    );
    await expect(page).toHaveURL(/\/login$/);
    const currentUser = await page.evaluate(() => localStorage.getItem('petosory_current_user'));
    expect(currentUser).toBeNull();
  });

  test('LG05: Banned and unverified accounts are blocked with clear status messages', async ({
    page,
  }) => {
    await page.goto('/login');

    // Banned account
    await page.getByTestId('login-identifier').fill('banned@petosory.vn');
    await page.getByTestId('login-password').fill('Petosory@123');
    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('login-error-banner')).toContainText('đã bị khóa');
    await expect(page).toHaveURL(/\/login$/);

    // Unverified account
    await page.getByTestId('login-identifier').fill('unverified@petosory.vn');
    await page.getByTestId('login-password').fill('Petosory@123');
    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('login-error-banner')).toContainText('chưa được xác thực');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('LG06: SQL injection & XSS payloads in login are safely rejected with zero 500s and zero XSS', async ({
    page,
  }) => {
    const server500s = [];
    let alertTriggered = false;
    page.on('dialog', async (d) => {
      alertTriggered = true;
      await d.dismiss();
    });
    page.on('response', (res) => {
      if (res.url().includes('/api/auth/login') && res.status() >= 500) {
        server500s.push(res.status());
      }
    });

    await page.goto('/login');

    // SQL Injection
    await page.getByTestId('login-identifier').fill("' OR '1'='1");
    await page.getByTestId('login-password').fill("' OR '1'='1");
    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('login-error-banner')).toContainText('không chính xác');

    // XSS Payload
    await page.getByTestId('login-identifier').fill('<script>alert(1)</script>');
    await page.getByTestId('login-password').fill('test123');
    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('login-error-banner')).toContainText('không chính xác');

    expect(server500s).toHaveLength(0);
    expect(alertTriggered).toBe(false);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('LG07: 5 consecutive failed logins trigger brute-force rate limit & temporary lockout warning', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByTestId('login-identifier').fill('customer2@petosory.vn');

    for (let i = 1; i <= 4; i += 1) {
      await page.getByTestId('login-password').fill(`WrongPass@${i}`);
      await page.getByTestId('login-submit-btn').click();
      await expect(page.getByTestId('login-error-banner')).toContainText('không chính xác');
    }

    // 5th consecutive wrong attempt triggers 429 lockout
    await page.getByTestId('login-password').fill('WrongPass@5');
    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('login-error-banner')).toContainText('tạm khóa 15 phút');
  });

  test('LG08: Password show/hide toggle reveals & hides without losing input; paste works normally', async ({
    page,
  }) => {
    await page.goto('/login');
    const pwInput = page.getByTestId('login-password');
    const toggleBtn = page.getByTestId('toggle-login-password');

    // Initially masked
    await expect(pwInput).toHaveAttribute('type', 'password');

    // Simulate paste via clipboard / fill + dispatch paste event to confirm paste is never blocked
    await pwInput.focus();
    const pasteAllowed = await pwInput.evaluate((el) => {
      const evt = new Event('paste', { bubbles: true, cancelable: true });
      return el.dispatchEvent(evt);
    });
    expect(pasteAllowed).toBe(true);

    await pwInput.fill('Petosory@123');
    await expect(pwInput).toHaveValue('Petosory@123');

    // Show password
    await toggleBtn.click();
    await expect(pwInput).toHaveAttribute('type', 'text');
    await expect(pwInput).toHaveValue('Petosory@123');

    // Hide password again
    await toggleBtn.click();
    await expect(pwInput).toHaveAttribute('type', 'password');
    await expect(pwInput).toHaveValue('Petosory@123');

    // Login succeeds with the intact pasted password
    await page.getByTestId('login-identifier').fill('customer@petosory.vn');
    await page.getByTestId('login-submit-btn').click();
    await expect(page).toHaveURL(/\/$/);
  });
});
