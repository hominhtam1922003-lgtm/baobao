import QRCode from 'qrcode';

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/** Tính checksum CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) theo chuẩn EMVCo / NAPAS VietQR. */
export function computeEmvCrc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface DynamicVietQrParams {
  bin: string;
  accountNumber: string;
  amountVnd: number;
  transferCode: string;
}

/**
 * Dựng chuỗi VietQR động chuẩn EMVCo / NAPAS 247 (QRIBFTTA) điền sẵn số tiền và mã giao dịch.
 * Quét được trực tiếp bằng mọi app Ngân hàng VN (MB, VCB, TCB, BIDV...) và ví MoMo / ZaloPay.
 */
export function buildDynamicVietQrPayload(params: DynamicVietQrParams): string {
  const bin = params.bin.trim();
  const accountNumber = params.accountNumber.trim();
  const amount = Math.max(0, Math.floor(params.amountVnd));
  const purpose = params.transferCode
    .trim()
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .slice(0, 25);

  const receiverOrg = tlv('00', bin) + tlv('01', accountNumber);
  const merchantAccountInfo = tlv('00', 'A000000727') + tlv('01', receiverOrg) + tlv('02', 'QRIBFTTA');

  let body = '';
  body += tlv('00', '01'); // Payload Format Indicator
  body += tlv('01', amount > 0 ? '12' : '11'); // 12 = Dynamic QR
  body += tlv('38', merchantAccountInfo); // NAPAS VietQR
  body += tlv('53', '704'); // VND
  if (amount > 0) {
    body += tlv('54', String(amount));
  }
  body += tlv('58', 'VN');
  if (purpose) {
    body += tlv('62', tlv('08', purpose));
  }
  const withCrcTag = `${body}6304`;
  return `${withCrcTag}${computeEmvCrc16(withCrcTag)}`;
}

/** Dựng mã QR thành chuỗi SVG sắc nét chạy cục bộ trong trình duyệt (không phụ thuộc máy chủ ảnh ngoài). */
export async function renderQrSvg(payload: string): Promise<string> {
  return QRCode.toString(payload, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 230,
    color: {
      dark: '#18181B',
      light: '#FFFFFF',
    },
  });
}
