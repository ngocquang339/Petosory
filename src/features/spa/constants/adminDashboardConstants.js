export const STATUS_TABS = [
  { id: 'ALL', label: 'Tất cả đơn' },
  { id: 'DISPUTE_OPEN', label: 'Tranh chấp mở' },
  { id: 'PENDING', label: 'Chờ duyệt' },
  { id: 'PROCESSING', label: 'Đang đóng gói' },
  { id: 'SHIPPING', label: 'Đang giao' },
  { id: 'DELIVERED', label: 'Đã giao' },
  { id: 'DELIVERY_FAILED', label: 'Giao thất bại' },
  { id: 'REFUNDED', label: 'Đã hoàn tiền' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

export const REFUND_METHODS = [
  'Hoàn về VNPAY / Ví điện tử',
  'Chuyển khoản ngân hàng (24/7)',
  'Quy đổi thành Pet Xu (+100%)',
  'Hoàn tiền mặt qua CSKH',
];

export const FORCE_CANCEL_REASONS = [
  'Phát hiện gian lận / Đơn hàng ảo',
  'Thất lạc hoặc hư hỏng nặng trong quá trình vận chuyển',
  'Cửa hàng vi phạm chính sách / không phản hồi giao hàng',
  'Yêu cầu can thiệp khẩn cấp từ bộ phận CSKH',
  'Khác',
];
