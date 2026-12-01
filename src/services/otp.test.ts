import { describe, expect, it, vi } from 'vitest';
import {
  OtpError,
  createOtpClient,
  isOtpConfigured,
  otpErrorVi,
  shouldShowLinkVerifyWarning,
} from './otp';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Fetch giả có khai kiểu tham số để đọc lại được mock.calls khi biên dịch. */
function mockFetch(impl: (url: string, opts?: RequestInit) => Promise<Response>) {
  return vi.fn(impl);
}

const URL_GIA = 'https://otp.example.workers.dev';

describe('otp service — đã cấu hình Worker (trạng thái hiện tại)', () => {
  it('isOtpConfigured() = true khi OTP_WORKER_URL đã điền', () => {
    expect(isOtpConfigured()).toBe(true);
  });

  it('sendOtpCode/verifyOtpCode gọi đúng Worker đã cấu hình (fetch giả, không gọi mạng thật)', async () => {
    vi.resetModules();
    const fetchImpl = mockFetch(async (url: string) =>
      url.endsWith('/send-code')
        ? jsonResponse(200, { ok: true, ttlSeconds: 600 })
        : jsonResponse(200, { ok: true, token: 'payload.sig', expiresInSeconds: 900 }),
    );
    vi.stubGlobal('fetch', fetchImpl);
    try {
      const mod = await import('./otp');
      await mod.sendOtpCode('a@b.co');
      const out = await mod.verifyOtpCode('a@b.co', '123456');
      expect(out.token).toBe('payload.sig');
      expect(fetchImpl.mock.calls[0][0]).toBe(
        'https://yubao-otp.yubao-app.workers.dev/send-code',
      );
      expect(fetchImpl.mock.calls[1][0]).toBe(
        'https://yubao-otp.yubao-app.workers.dev/verify-code',
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('client với baseUrl trống cũng ném not-configured TRƯỚC khi fetch', async () => {
    const fetchImpl = vi.fn();
    const client = createOtpClient('', fetchImpl as never);
    await expect(client.sendCode('a@b.co')).rejects.toMatchObject({ code: 'not-configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('otp client — mock fetch', () => {
  it('sendCode: gọi đúng /send-code với email đã chuẩn hoá', async () => {
    const fetchImpl = mockFetch(async () => jsonResponse(200, { ok: true, ttlSeconds: 600 }));
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    await client.sendCode('  A@B.co ');
    const [url, opts] = fetchImpl.mock.calls[0];
    expect(url).toBe(`${URL_GIA}/send-code`);
    expect(JSON.parse(opts?.body as string)).toEqual({ email: 'a@b.co' });
  });

  it('sendCode: Worker trả 429 cooldown → OtpError giữ retryAfter', async () => {
    const fetchImpl = mockFetch(async () =>
      jsonResponse(429, { ok: false, error: 'cooldown', retryAfter: 30 }),
    );
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    const err = await client.sendCode('a@b.co').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OtpError);
    expect((err as OtpError).code).toBe('cooldown');
    expect((err as OtpError).retryAfter).toBe(30);
  });

  it('sendCode: thành công → trả resendsLeft từ Worker', async () => {
    const fetchImpl = mockFetch(async () =>
      jsonResponse(200, { ok: true, ttlSeconds: 600, resendsLeft: 2 }),
    );
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    const out = await client.sendCode('a@b.co');
    expect(out.resendsLeft).toBe(2);
  });

  it('sendCode: Worker trả 429 resend-limit → OtpError giữ retryAfterSeconds', async () => {
    const fetchImpl = mockFetch(async () =>
      jsonResponse(429, { ok: false, error: 'resend-limit', retryAfterSeconds: 1500 }),
    );
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    const err = await client.sendCode('a@b.co').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OtpError);
    expect((err as OtpError).code).toBe('resend-limit');
    expect((err as OtpError).retryAfterSeconds).toBe(1500);
  });

  it('verifyCode: đúng mã → trả token + hạn', async () => {
    const fetchImpl = mockFetch(async () =>
      jsonResponse(200, { ok: true, token: 'payload.sig', expiresInSeconds: 900 }),
    );
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    const out = await client.verifyCode('a@b.co', ' 123456 ');
    expect(out.token).toBe('payload.sig');
    expect(out.expiresInSeconds).toBe(900);
    const [, opts] = fetchImpl.mock.calls[0];
    expect(JSON.parse(opts?.body as string)).toEqual({
      email: 'a@b.co',
      code: '123456',
    });
  });

  it('verifyCode: sai mã → OtpError wrong-code kèm attemptsLeft', async () => {
    const fetchImpl = mockFetch(async () =>
      jsonResponse(400, { ok: false, error: 'wrong-code', attemptsLeft: 4 }),
    );
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    const err = await client.verifyCode('a@b.co', '000000').catch((e: unknown) => e);
    expect((err as OtpError).code).toBe('wrong-code');
    expect((err as OtpError).attemptsLeft).toBe(4);
  });

  it('mất mạng (fetch ném lỗi) → OtpError network', async () => {
    const fetchImpl = mockFetch(async () => {
      throw new Error('Failed to fetch');
    });
    const client = createOtpClient(URL_GIA, fetchImpl as never);
    await expect(client.sendCode('a@b.co')).rejects.toMatchObject({ code: 'network' });
  });
});

describe('otpErrorVi — dịch lỗi sang tiếng Việt', () => {
  it('cooldown kèm số giây chờ', () => {
    expect(otpErrorVi(new OtpError('cooldown', { retryAfter: 42 }))).toContain('42');
  });
  it('wrong-code kèm số lần thử còn lại', () => {
    expect(otpErrorVi(new OtpError('wrong-code', { attemptsLeft: 3 }))).toContain('3');
  });
  it('code-expired / too-many-attempts / daily-limit đều có câu rõ ràng', () => {
    expect(otpErrorVi(new OtpError('code-expired'))).toContain('hết hạn');
    expect(otpErrorVi(new OtpError('too-many-attempts'))).toContain('huỷ');
    expect(otpErrorVi(new OtpError('daily-limit'))).toContain('ngày mai');
  });
  it('not-configured nói rõ hệ thống mã đang được bật', () => {
    expect(otpErrorVi(new OtpError('not-configured'))).toContain('đang được bật');
  });
  it('resend-limit nói rõ phải đợi bao nhiêu phút', () => {
    const s = otpErrorVi(new OtpError('resend-limit', { retryAfterSeconds: 1500 }));
    expect(s).toContain('gửi lại');
    expect(s).toContain('25 phút');
  });
});

describe('shouldShowLinkVerifyWarning — cảnh báo link chỉ hiện khi chưa xác minh cả 2 đường', () => {
  it('emailVerified=false + đã có cờ OTP → KHÔNG hiện (đã xác minh bằng mã số)', () => {
    expect(shouldShowLinkVerifyWarning(false, true)).toBe(false);
  });
  it('emailVerified=false + chưa có cờ OTP → hiện', () => {
    expect(shouldShowLinkVerifyWarning(false, false)).toBe(true);
  });
  it('emailVerified=true → không hiện bất kể cờ OTP', () => {
    expect(shouldShowLinkVerifyWarning(true, true)).toBe(false);
    expect(shouldShowLinkVerifyWarning(true, false)).toBe(false);
  });
});
