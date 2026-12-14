import fs from 'node:fs';
import path from 'node:path';

const mkReq = ({ name, method, urlPath, headers = [], body = null, tests = [] }) => {
  const item = {
    name,
    event: tests.length
      ? [
          {
            listen: 'test',
            script: {
              type: 'text/javascript',
              exec: tests,
            },
          },
        ]
      : [],
    request: {
      method,
      header: [
        { key: 'Content-Type', value: 'application/json' },
        ...headers,
      ],
      url: {
        raw: `{{baseUrl}}${urlPath}`,
        host: ['{{baseUrl}}'],
        path: urlPath.replace(/^\//, '').split('?')[0].split('/'),
      },
    },
  };

  if (body !== null) {
    item.request.body = {
      mode: 'raw',
      raw: JSON.stringify(body, null, 2),
      options: { raw: { language: 'json' } },
    };
  }
  return item;
};

const authCustomer = { key: 'Authorization', value: 'Bearer {{customerToken}}' };
const authCustomer2 = { key: 'Authorization', value: 'Bearer {{customer2Token}}' };
const authBanned = { key: 'Authorization', value: 'Bearer {{bannedToken}}' };
const authExpired = { key: 'Authorization', value: 'Bearer {{expiredToken}}' };

const validReceiver = {
  fullName: 'Nguyễn Thị Hương',
  phone: '0912345678',
  address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội',
  note: 'Giao giờ hành chính',
};

const collection = {
  info: {
    _postman_id: 'petosory-shopping-tc01-tc29',
    name: 'Petosory Shopping Flow API Tests (TC01 - TC29)',
    description:
      'Bộ Postman Collection kiểm thử tự động luồng Mua hàng, Tồn kho, Concurrency, Voucher, Thanh toán Webhook và Bảo mật cho Petosory Checkout API.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://127.0.0.1:4000' },
    { key: 'customerToken', value: 'mock-jwt-demo-customer' },
    { key: 'customer2Token', value: 'mock-jwt-demo-customer-2' },
    { key: 'bannedToken', value: 'mock-jwt-banned' },
    { key: 'expiredToken', value: 'expired-token' },
  ],
  item: [
    {
      name: '01. Happy Path (TC01, TC02)',
      item: [
        mkReq({
          name: 'Setup - Reset Test Fixtures',
          method: 'POST',
          urlPath: '/api/test/reset',
          body: {},
          tests: [
            'pm.test("Reset OK (200)", () => pm.response.to.have.status(200));',
          ],
        }),
        mkReq({
          name: 'TC01 - Đặt 1 sản phẩm COD hợp lệ',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc01-key' }],
          body: {
            items: [{ id: 'prod-1', quantity: 2, expectedPrice: 385000 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
            shippingRegion: 'hanoi_inner',
          },
          tests: [
            'pm.test("TC01: Status 201 Created", () => pm.response.to.have.status(201));',
            'const d = pm.response.json();',
            'pm.test("TC01: Order ID & Free ship >=500k", () => { pm.expect(d.id).to.match(/^ORD-/); pm.expect(d.subtotal).to.eql(770000); pm.expect(d.shippingFee).to.eql(0); pm.expect(d.totalAmount).to.eql(770000); });',
          ],
        }),
        mkReq({
          name: 'TC01 - Verify tồn kho prod-1 đã trừ từ 45 còn 43',
          method: 'GET',
          urlPath: '/api/products/prod-1',
          tests: [
            'pm.test("TC01 Stock: Status 200", () => pm.response.to.have.status(200));',
            'pm.test("TC01 Stock: prod-1 stock = 43", () => pm.expect(pm.response.json().stock).to.eql(43));',
          ],
        }),
        mkReq({
          name: 'TC02 - Đặt nhiều SKU + Voucher PETOSORY20 + Phí ship',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc02-key' }],
          body: {
            items: [
              { id: 'prod-2', quantity: 3, expectedPrice: 22000 },
              { id: 'prod-4', quantity: 1, expectedPrice: 145000 },
            ],
            receiver: validReceiver,
            paymentMethod: 'COD',
            shippingRegion: 'hanoi_inner',
            voucherCode: 'PETOSORY20',
          },
          tests: [
            'pm.test("TC02: Status 201 Created", () => pm.response.to.have.status(201));',
            'const d = pm.response.json();',
            'pm.test("TC02: Tính đúng 66k + 145k + 25k ship - 20k voucher = 216k", () => { pm.expect(d.subtotal).to.eql(211000); pm.expect(d.shippingFee).to.eql(25000); pm.expect(d.discountAmount).to.eql(20000); pm.expect(d.totalAmount).to.eql(216000); });',
          ],
        }),
      ],
    },
    {
      name: '02. Concurrency & Idempotency (TC08, TC09, TC10, TC18)',
      item: [
        mkReq({
          name: 'TC08 Setup - Đặt stock prod-1 = 1',
          method: 'POST',
          urlPath: '/api/test/reset',
          body: { productOverrides: { 'prod-1': { stock: 1 } } },
          tests: ['pm.test("Setup OK", () => pm.response.to.have.status(200));'],
        }),
        mkReq({
          name: 'TC08 - User 1 mua món cuối cùng (201)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc08-u1' }],
          body: { items: [{ id: 'prod-1', quantity: 1 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: ['pm.test("TC08 User 1 wins (201)", () => pm.response.to.have.status(201));'],
        }),
        mkReq({
          name: 'TC08 - User 2 mua cùng sản phẩm (409 OUT_OF_STOCK)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer2, { key: 'Idempotency-Key', value: 'pm-tc08-u2' }],
          body: { items: [{ id: 'prod-1', quantity: 1 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: [
            'pm.test("TC08 User 2 blocked (409)", () => pm.response.to.have.status(409));',
            'pm.test("TC08 Error code OUT_OF_STOCK", () => pm.expect(pm.response.json().code).to.eql("OUT_OF_STOCK"));',
          ],
        }),
        mkReq({
          name: 'TC09 Setup - Đặt stock prod-1 = 5',
          method: 'POST',
          urlPath: '/api/test/reset',
          body: { productOverrides: { 'prod-1': { stock: 5 } } },
          tests: ['pm.test("Setup OK", () => pm.response.to.have.status(200));'],
        }),
        mkReq({
          name: 'TC09 - User A mua 4 sản phẩm (201, còn 1)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc09-a' }],
          body: { items: [{ id: 'prod-1', quantity: 4 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: ['pm.test("TC09 User A succeeds", () => pm.response.to.have.status(201));'],
        }),
        mkReq({
          name: 'TC09 - User B mua 3 sản phẩm (409 chỉ còn 1 trong kho)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer2, { key: 'Idempotency-Key', value: 'pm-tc09-b' }],
          body: { items: [{ id: 'prod-1', quantity: 3 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: [
            'pm.test("TC09 User B blocked (409)", () => pm.response.to.have.status(409));',
            'const d = pm.response.json();',
            'pm.test("TC09 Báo rõ chỉ còn 1 trong kho", () => { pm.expect(d.availableStock).to.eql(1); pm.expect(d.message).to.include("chỉ còn 1 trong kho"); });',
          ],
        }),
        mkReq({
          name: 'TC10 & TC23 - Idempotency Request 1 (201)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc10-same-key' }],
          body: { items: [{ id: 'prod-2', quantity: 2 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: [
            'pm.test("TC10 Req1 201", () => pm.response.to.have.status(201));',
            'pm.environment.set("tc10OrderId", pm.response.json().id);',
          ],
        }),
        mkReq({
          name: 'TC10 & TC23 - Idempotency Request 2 trùng key (200 cùng Order ID)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc10-same-key' }],
          body: { items: [{ id: 'prod-2', quantity: 2 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: [
            'pm.test("TC10 Req2 deduplicated (200)", () => pm.response.to.have.status(200));',
            'const d = pm.response.json();',
            'pm.test("TC10 Trả về đúng 1 đơn duy nhất", () => { pm.expect(d.deduplicated).to.eql(true); pm.expect(d.id).to.eql(pm.environment.get("tc10OrderId")); });',
          ],
        }),
        mkReq({
          name: 'TC18 - User 1 dùng lượt cuối mã LASTONE (201)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer, { key: 'Idempotency-Key', value: 'pm-tc18-u1' }],
          body: {
            items: [{ id: 'prod-4', quantity: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
            voucherCode: 'LASTONE',
          },
          tests: [
            'pm.test("TC18 User 1 applies LASTONE (201)", () => pm.response.to.have.status(201));',
            'pm.test("TC18 Giảm đúng 30k", () => pm.expect(pm.response.json().discountAmount).to.eql(30000));',
          ],
        }),
        mkReq({
          name: 'TC18 - User 2 dùng mã LASTONE đã hết lượt (409 VOUCHER_EXHAUSTED)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer2, { key: 'Idempotency-Key', value: 'pm-tc18-u2' }],
          body: {
            items: [{ id: 'prod-4', quantity: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
            voucherCode: 'LASTONE',
          },
          tests: [
            'pm.test("TC18 User 2 rejected (409)", () => pm.response.to.have.status(409));',
            'pm.test("TC18 Code VOUCHER_EXHAUSTED", () => pm.expect(pm.response.json().code).to.eql("VOUCHER_EXHAUSTED"));',
          ],
        }),
      ],
    },
    {
      name: '03. Tồn kho & Giá cả (TC11, TC12, TC13)',
      item: [
        mkReq({
          name: 'TC11 Setup - Stock prod-5 về 0',
          method: 'PATCH',
          urlPath: '/api/products/prod-5',
          body: { stock: 0 },
          tests: ['pm.test("Patched stock=0", () => pm.response.to.have.status(200));'],
        }),
        mkReq({
          name: 'TC11 - Checkout khi stock vừa về 0 (409 OUT_OF_STOCK)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: { items: [{ id: 'prod-5', quantity: 1 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: [
            'pm.test("TC11 Status 409", () => pm.response.to.have.status(409));',
            'pm.test("TC11 Code OUT_OF_STOCK", () => pm.expect(pm.response.json().code).to.eql("OUT_OF_STOCK"));',
          ],
        }),
        mkReq({
          name: 'TC12 Setup - Admin ẩn prod-6',
          method: 'PATCH',
          urlPath: '/api/products/prod-6',
          body: { isHidden: true },
          tests: ['pm.test("Hidden OK", () => pm.response.to.have.status(200));'],
        }),
        mkReq({
          name: 'TC12 - Checkout sản phẩm bị ẩn (409 PRODUCT_UNAVAILABLE)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: { items: [{ id: 'prod-6', quantity: 1 }], receiver: validReceiver, paymentMethod: 'COD' },
          tests: [
            'pm.test("TC12 Status 409", () => pm.response.to.have.status(409));',
            'pm.test("TC12 Code PRODUCT_UNAVAILABLE", () => pm.expect(pm.response.json().code).to.eql("PRODUCT_UNAVAILABLE"));',
          ],
        }),
        mkReq({
          name: 'TC13 Setup - Admin đổi giá prod-4 lên 199000',
          method: 'PATCH',
          urlPath: '/api/products/prod-4',
          body: { price: 199000 },
          tests: ['pm.test("Price updated", () => pm.response.to.have.status(200));'],
        }),
        mkReq({
          name: 'TC13 - Checkout gửi expectedPrice cũ 145000 (409 PRICE_CHANGED)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            items: [{ id: 'prod-4', quantity: 1, expectedPrice: 145000 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC13 Detects price mismatch (409)", () => pm.response.to.have.status(409));',
            'const d = pm.response.json();',
            'pm.test("TC13 Code PRICE_CHANGED + newPrice 199000", () => { pm.expect(d.code).to.eql("PRICE_CHANGED"); pm.expect(d.changedItems[0].newPrice).to.eql(199000); });',
          ],
        }),
      ],
    },
    {
      name: '04. Địa chỉ, Phí ship & Voucher (TC14, TC15, TC16, TC17, TC19)',
      item: [
        mkReq({
          name: 'TC14 - Thiếu thông tin & SĐT sai định dạng (400 VALIDATION_ERROR)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            items: [{ id: 'prod-2', quantity: 1 }],
            receiver: { fullName: '', phone: '12345', address: 'HN' },
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC14 Status 400", () => pm.response.to.have.status(400));',
            'const errs = pm.response.json().errors;',
            'pm.test("TC14 Trả lỗi rõ từng field", () => { pm.expect(errs.fullName).to.be.a("string"); pm.expect(errs.phone).to.be.a("string"); pm.expect(errs.address).to.be.a("string"); });',
          ],
        }),
        mkReq({
          name: 'TC15 - XSS + Emoji + Chuỗi >500 ký tự được lọc an toàn (201)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            items: [{ id: 'prod-2', quantity: 1 }],
            receiver: {
              fullName: 'Hương 🐶 <script>alert(1)</script>',
              phone: '0912345678',
              address: 'Số 15 Ngõ 91 Nguyễn Chí Thanh 🐾 Hà Nội',
              note: '<b>Giao nhanh</b> ' + 'A'.repeat(600),
            },
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC15 Status 201", () => pm.response.to.have.status(201));',
            'const r = pm.response.json().receiver;',
            'pm.test("TC15 Không chứa <script> & cắt <=500 ký tự", () => { pm.expect(r.fullName).to.not.include("<script>"); pm.expect(r.note.length).to.be.at.most(500); });',
          ],
        }),
        mkReq({
          name: 'TC16 - Phí ship vùng xa remote = 60.000đ',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            items: [{ id: 'prod-2', quantity: 2 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
            shippingRegion: 'remote',
          },
          tests: [
            'pm.test("TC16 Status 201", () => pm.response.to.have.status(201));',
            'pm.test("TC16 Shipping fee = 60000", () => pm.expect(pm.response.json().shippingFee).to.eql(60000));',
          ],
        }),
        mkReq({
          name: 'TC17 - Voucher PETCARE10 không đủ đơn tối thiểu 300K (400)',
          method: 'POST',
          urlPath: '/api/vouchers/validate',
          body: { code: 'PETCARE10', subtotal: 44000, userEmail: 'customer@petosory.vn' },
          tests: [
            'pm.test("TC17 Rejected (400)", () => pm.response.to.have.status(400));',
            'pm.test("TC17 Code VOUCHER_MIN_ORDER", () => pm.expect(pm.response.json().code).to.eql("VOUCHER_MIN_ORDER"));',
          ],
        }),
        mkReq({
          name: 'TC19a - Mã hết hạn EXPIRED2025 (400 VOUCHER_EXPIRED)',
          method: 'POST',
          urlPath: '/api/vouchers/validate',
          body: { code: 'EXPIRED2025', subtotal: 500000, userEmail: 'customer@petosory.vn' },
          tests: [
            'pm.test("TC19a Status 400", () => pm.response.to.have.status(400));',
            'pm.test("TC19a VOUCHER_EXPIRED", () => pm.expect(pm.response.json().code).to.eql("VOUCHER_EXPIRED"));',
          ],
        }),
        mkReq({
          name: 'TC19b - Mã chưa tới giờ hiệu lực FUTURE2099 (400 VOUCHER_NOT_STARTED)',
          method: 'POST',
          urlPath: '/api/vouchers/validate',
          body: { code: 'FUTURE2099', subtotal: 500000, userEmail: 'customer@petosory.vn' },
          tests: [
            'pm.test("TC19b Status 400", () => pm.response.to.have.status(400));',
            'pm.test("TC19b VOUCHER_NOT_STARTED", () => pm.expect(pm.response.json().code).to.eql("VOUCHER_NOT_STARTED"));',
          ],
        }),
        mkReq({
          name: 'TC19c - Mã dành riêng tài khoản khác VIPONLY (400 VOUCHER_FORBIDDEN)',
          method: 'POST',
          urlPath: '/api/vouchers/validate',
          body: { code: 'VIPONLY', subtotal: 500000, userEmail: 'customer@petosory.vn' },
          tests: [
            'pm.test("TC19c Status 400", () => pm.response.to.have.status(400));',
            'pm.test("TC19c VOUCHER_FORBIDDEN", () => pm.expect(pm.response.json().code).to.eql("VOUCHER_FORBIDDEN"));',
          ],
        }),
      ],
    },
    {
      name: '05. Thanh toán Online & Webhook (TC20, TC21, TC22)',
      item: [
        mkReq({
          name: 'Reset trước nhóm Payment',
          method: 'POST',
          urlPath: '/api/test/reset',
          body: {},
          tests: ['pm.test("Reset OK", () => pm.response.to.have.status(200));'],
        }),
        mkReq({
          name: 'TC20a - Tạo đơn VNPAY (PENDING_PAYMENT, trừ tồn kho giữ chỗ)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: { items: [{ id: 'prod-3', quantity: 1 }], receiver: validReceiver, paymentMethod: 'VNPAY' },
          tests: [
            'pm.test("TC20a Created 201", () => pm.response.to.have.status(201));',
            'const d = pm.response.json();',
            'pm.environment.set("tc20OrderId", d.id);',
            'pm.test("TC20a PENDING_PAYMENT", () => pm.expect(d.status).to.eql("PENDING_PAYMENT"));',
          ],
        }),
        mkReq({
          name: 'TC20b - Webhook SUCCESS -> Đã thanh toán Online',
          method: 'POST',
          urlPath: '/api/payments/webhook',
          body: { orderId: '{{tc20OrderId}}', status: 'SUCCESS', gateway: 'VNPAY' },
          tests: [
            'pm.test("TC20b Webhook 200", () => pm.response.to.have.status(200));',
            'const o = pm.response.json().order;',
            'pm.test("TC20b Đã thanh toán", () => { pm.expect(o.status).to.eql("PENDING"); pm.expect(o.paymentStatus).to.include("Đã thanh toán"); });',
          ],
        }),
        mkReq({
          name: 'TC21a - Tạo đơn MOMO (stock prod-3 từ 14 còn 13)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: { items: [{ id: 'prod-3', quantity: 1 }], receiver: validReceiver, paymentMethod: 'MOMO' },
          tests: [
            'pm.test("TC21a Created", () => pm.response.to.have.status(201));',
            'pm.environment.set("tc21OrderId", pm.response.json().id);',
          ],
        }),
        mkReq({
          name: 'TC21b - Webhook CANCELLED -> Hủy đơn & hoàn tồn kho về 14',
          method: 'POST',
          urlPath: '/api/payments/webhook',
          body: { orderId: '{{tc21OrderId}}', status: 'CANCELLED', gateway: 'MOMO' },
          tests: [
            'pm.test("TC21b Webhook 200", () => pm.response.to.have.status(200));',
            'pm.test("TC21b stockRestored = true", () => pm.expect(pm.response.json().stockRestored).to.eql(true));',
          ],
        }),
        mkReq({
          name: 'TC21c - Verify stock prod-3 đã hoàn về 14',
          method: 'GET',
          urlPath: '/api/products/prod-3',
          tests: [
            'pm.test("TC21c Stock restored to 14", () => pm.expect(pm.response.json().stock).to.eql(14));',
          ],
        }),
        mkReq({
          name: 'TC22a - Tạo đơn VNPAY rồi giả lập FAILED -> giữ nguyên đơn',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: { items: [{ id: 'prod-7', quantity: 1 }], receiver: validReceiver, paymentMethod: 'VNPAY' },
          tests: [
            'pm.test("TC22a Created", () => pm.response.to.have.status(201));',
            'pm.environment.set("tc22OrderId", pm.response.json().id);',
          ],
        }),
        mkReq({
          name: 'TC22b - Webhook FAILED (Thẻ không đủ số dư)',
          method: 'POST',
          urlPath: '/api/payments/webhook',
          body: { orderId: '{{tc22OrderId}}', status: 'FAILED', failureReason: 'Thẻ không đủ số dư' },
          tests: [
            'pm.test("TC22b Retryable = true", () => pm.expect(pm.response.json().retryable).to.eql(true));',
          ],
        }),
        mkReq({
          name: 'TC22c - Chuyển đơn thất bại sang COD mà không mất dữ liệu đơn',
          method: 'POST',
          urlPath: '/api/orders/{{tc22OrderId}}/switch-cod',
          headers: [authCustomer],
          body: {},
          tests: [
            'pm.test("TC22c Switched to COD (200)", () => pm.response.to.have.status(200));',
            'const o = pm.response.json();',
            'pm.test("TC22c PaymentMethod COD & Status PENDING", () => { pm.expect(o.paymentMethod).to.eql("COD"); pm.expect(o.status).to.eql("PENDING"); });',
          ],
        }),
      ],
    },
    {
      name: '06. Bảo mật & Quyền hạn (TC26, TC27, TC28, TC29)',
      item: [
        mkReq({
          name: 'TC26 - Sửa giá price = 1đ trong payload -> Backend tự tính đúng giá DB (385.000đ)',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            items: [{ id: 'prod-1', quantity: 1, price: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC26 Status 201", () => pm.response.to.have.status(201));',
            'const d = pm.response.json();',
            'pm.test("TC26 Tuyệt đối không tin giá 1đ từ client", () => { pm.expect(d.items[0].price).to.eql(385000); pm.expect(d.subtotal).to.eql(385000); pm.expect(d.totalAmount).to.eql(410000); });',
          ],
        }),
        mkReq({
          name: 'TC27a - Giả mạo userId của tài khoản khác -> 403 Forbidden',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            userId: 'usr-102',
            items: [{ id: 'prod-2', quantity: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC27a Status 403 Forbidden", () => pm.response.to.have.status(403));',
            'pm.test("TC27a Code FORBIDDEN_USER_MISMATCH", () => pm.expect(pm.response.json().code).to.eql("FORBIDDEN_USER_MISMATCH"));',
          ],
        }),
        mkReq({
          name: 'TC27b - Giả mạo addressId của tài khoản khác -> 403 Forbidden',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            addressId: 'addr-102',
            items: [{ id: 'prod-2', quantity: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC27b Status 403 Forbidden", () => pm.response.to.have.status(403));',
            'pm.test("TC27b Code FORBIDDEN_ADDRESS", () => pm.expect(pm.response.json().code).to.eql("FORBIDDEN_ADDRESS"));',
          ],
        }),
        mkReq({
          name: 'TC28 - Truyền số lượng âm quantity = -5 -> 400 Bad Request',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authCustomer],
          body: {
            items: [{ id: 'prod-1', quantity: -5 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC28 Status 400 Bad Request", () => pm.response.to.have.status(400));',
            'pm.test("TC28 Code INVALID_QUANTITY", () => pm.expect(pm.response.json().code).to.eql("INVALID_QUANTITY"));',
          ],
        }),
        mkReq({
          name: 'TC29a - Token hết hạn (expired-token) -> 401 TOKEN_EXPIRED',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authExpired],
          body: {
            items: [{ id: 'prod-1', quantity: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC29a Status 401 Unauthorized", () => pm.response.to.have.status(401));',
            'pm.test("TC29a Code TOKEN_EXPIRED", () => pm.expect(pm.response.json().code).to.eql("TOKEN_EXPIRED"));',
          ],
        }),
        mkReq({
          name: 'TC29b - Tài khoản bị khóa (banned) -> 403 ACCOUNT_BANNED',
          method: 'POST',
          urlPath: '/api/orders',
          headers: [authBanned],
          body: {
            items: [{ id: 'prod-1', quantity: 1 }],
            receiver: validReceiver,
            paymentMethod: 'COD',
          },
          tests: [
            'pm.test("TC29b Status 403 Forbidden", () => pm.response.to.have.status(403));',
            'pm.test("TC29b Code ACCOUNT_BANNED", () => pm.expect(pm.response.json().code).to.eql("ACCOUNT_BANNED"));',
          ],
        }),
      ],
    },
  ],
};

const outPath = path.resolve('tests/postman/petosory_tc01_tc29.postman_collection.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(collection, null, 2), 'utf8');
console.log('Generated Postman collection:', outPath);
