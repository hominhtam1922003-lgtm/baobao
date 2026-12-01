import { describe, expect, it } from 'vitest';
import { buildDynamicVietQrPayload, computeEmvCrc16, renderQrSvg } from './vietqr';

describe('vietqr (EMVCo / NAPAS 247)', () => {
  it('tính CRC-16/CCITT-FALSE khớp chính xác 100% với mã VietQR thật của MB Bank', () => {
    const realMbStaticQr =
      '00020101021138570010A000000727012700069704220113VQRQ0001q30ae0208QRIBFTTA53037045802VN62280107NPS68690813Thanh toan QR63041AD3';
    const body = realMbStaticQr.slice(0, -4);
    const crc = realMbStaticQr.slice(-4);
    expect(computeEmvCrc16(body)).toBe(crc);
  });

  it('dựng chuỗi VietQR động cho MB Bank kèm số tiền và ID giao dịch YUBAOxxxxxx', async () => {
    const payload = buildDynamicVietQrPayload({
      bin: '970422',
      accountNumber: '0866688454',
      amountVnd: 59000,
      transferCode: 'YUBAO847291',
    });
    expect(payload).toContain('010212'); // Dynamic QR
    expect(payload).toContain('000697042201100866688454');
    expect(payload).toContain('5303704'); // VND
    expect(payload).toContain('540559000'); // 59,000 VND
    expect(payload).toContain('0811YUBAO847291'); // Transfer ID
    expect(computeEmvCrc16(payload.slice(0, -4))).toBe(payload.slice(-4));

    const svg = await renderQrSvg(payload);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });
});
