import { storage } from './storage';

const VIETQR_CONFIG_KEY = 'petosory_vietqr_merchant_config';

export const VIETNAM_BANKS = [
  { bin: '970422', shortName: 'MB Bank', name: 'Ngân hàng TMCP Quân Đội (MB)' },
  { bin: '970436', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam (VCB)' },
  { bin: '970407', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam (TCB)' },
  { bin: '970418', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
  { bin: '970415', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam' },
  { bin: '970416', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu (ACB)' },
  { bin: '970432', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong (TPBank)' },
  { bin: '970403', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970405', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn' },
];

const DEFAULT_MERCHANT_CONFIG = {
  bankBin: import.meta.env?.VITE_VIETQR_BANK_BIN || '970422',
  bankShortName: import.meta.env?.VITE_VIETQR_BANK_SHORT_NAME || 'MB Bank',
  bankName: import.meta.env?.VITE_VIETQR_BANK_NAME || 'Ngân hàng TMCP Quân Đội (MB)',
  accountNo: import.meta.env?.VITE_VIETQR_ACCOUNT_NO || '0368889999',
  accountName: import.meta.env?.VITE_VIETQR_ACCOUNT_NAME || 'PETOSORY VIET NAM',
};

export const getVietQrMerchantConfig = () => {
  const saved = storage.get(VIETQR_CONFIG_KEY, null);
  if (saved && saved.bankBin && saved.accountNo) {
    return { ...DEFAULT_MERCHANT_CONFIG, ...saved };
  }
  return DEFAULT_MERCHANT_CONFIG;
};

export const saveVietQrMerchantConfig = (cfg) => {
  const matchedBank = VIETNAM_BANKS.find((b) => b.bin === cfg.bankBin);
  const next = {
    bankBin: String(cfg.bankBin || DEFAULT_MERCHANT_CONFIG.bankBin).replace(/\D/g, '').slice(0, 6),
    bankShortName: matchedBank?.shortName || cfg.bankShortName || DEFAULT_MERCHANT_CONFIG.bankShortName,
    bankName: matchedBank?.name || cfg.bankName || DEFAULT_MERCHANT_CONFIG.bankName,
    accountNo: String(cfg.accountNo || '').trim().replace(/\s+/g, ''),
    accountName: stripVietnameseAccents(cfg.accountName || DEFAULT_MERCHANT_CONFIG.accountName),
  };
  storage.set(VIETQR_CONFIG_KEY, next);
  return next;
};

/**
 * Normalize Vietnamese text to clean uppercase ASCII for EMVCo Tag 62-08
 */
export const stripVietnameseAccents = (input = '') =>
  String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .replace(/[^A-Za-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

const tlv = (id, value) => {
  const strVal = String(value);
  const len = String(strVal.length).padStart(2, '0');
  return `${id}${len}${strVal}`;
};

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) per EMVCo QR Code Specification
 */
export const crc16CcittFalse = (payload) => {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= (payload.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
};

/**
 * Generate a 100% standards-compliant NAPAS 247 / VietQR (EMVCo) dynamic QR string.
 * When scanned by any Vietnamese Mobile Banking app (VCB, MB, TCB, BIDV, VPBank, ACB,
 * TPBank, MoMo, VNPAY...), the app automatically fills:
 * - Beneficiary Bank (BIN) & Account Number
 * - Exact Transaction Amount (Tag 54, VND)
 * - Transfer Reference / Order Code (Tag 62-08)
 */
export const buildVietQrPayload = ({ bankBin, accountNo, amount = 0, addInfo = '' }) => {
  const cleanBin = String(bankBin || '').replace(/\D/g, '');
  const cleanAccount = String(accountNo || '').trim().replace(/\s+/g, '');
  if (cleanBin.length !== 6 || !cleanAccount) {
    throw new Error('Thông tin ngân hàng thụ hưởng (BIN 6 số & số tài khoản) không hợp lệ');
  }

  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleanInfo = stripVietnameseAccents(addInfo).slice(0, 50);

  // Tag 38: NAPAS 247 Merchant Account Information (Transfer to Account = QRIBFTTA)
  const beneficiaryInfo = tlv('00', cleanBin) + tlv('01', cleanAccount);
  const napasField =
    tlv('00', 'A000000727') +
    tlv('01', beneficiaryInfo) +
    tlv('02', 'QRIBFTTA');

  let body = '';
  body += tlv('00', '01'); // Payload Format Indicator
  body += tlv('01', safeAmount > 0 ? '12' : '11'); // 12 = Dynamic QR (amount locked), 11 = Static
  body += tlv('38', napasField);
  body += tlv('53', '704'); // ISO 4217 Currency Code: 704 = VND
  if (safeAmount > 0) {
    body += tlv('54', String(safeAmount));
  }
  body += tlv('58', 'VN'); // Country Code
  if (cleanInfo) {
    body += tlv('62', tlv('08', cleanInfo)); // Purpose of Transaction / Transfer Reference
  }

  const payloadWithCrcHeader = `${body}6304`;
  const checksum = crc16CcittFalse(payloadWithCrcHeader);
  return `${payloadWithCrcHeader}${checksum}`;
};

export default {
  VIETNAM_BANKS,
  getVietQrMerchantConfig,
  saveVietQrMerchantConfig,
  stripVietnameseAccents,
  crc16CcittFalse,
  buildVietQrPayload,
};
