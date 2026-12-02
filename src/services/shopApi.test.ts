import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProgressRecord } from './db';
import {
  fetchShopReceiptsFromServer,
  getJadeCoins,
  isStudyPassActive,
  redeemGiftWithServer,
  validateShopPurchaseWithServer,
} from './shopApi';

const origFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = origFetch;
  vi.restoreAllMocks();
});

describe('shopApi', () => {
  it('detects active Study Pass and clamps jade coins', () => {
    const base = { id: 'main' } as ProgressRecord;
    expect(isStudyPassActive(base, 1_000_000)).toBe(false);
    expect(
      isStudyPassActive(
        { ...base, studyPassUntil: new Date(Date.now() + 86_400_000).toISOString() },
        Date.now()
      )
    ).toBe(true);
    expect(isStudyPassActive({ ...base, studyPassUntil: '2020-01-01T00:00:00Z' }, Date.now())).toBe(false);
    expect(getJadeCoins({ ...base, jadeCoins: 42.9 })).toBe(42);
    expect(getJadeCoins({ ...base, jadeCoins: -5 })).toBe(0);
  });

  it('sends Authorization Bearer token without client-declared uid and returns signed receipt', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, receipt: 'rcpt.abc', nextBalance: 150 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = fetchSpy;
    const res = await validateShopPurchaseWithServer({
      idToken: 'jwt.header.sig',
      itemId: 'crown',
      balance: 450,
    });
    expect(res).toEqual({
      mode: 'server',
      ok: true,
      receipt: 'rcpt.abc',
      nextBalance: 150,
      error: undefined,
    });
    const [, init] = fetchSpy.mock.calls[0];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jwt.header.sig');
    expect(JSON.parse(init.body as string)).toEqual({ itemId: 'crown', balance: 450 });
  });

  it('falls back gracefully for Xu purchase on route-404/network, and fails closed for gift codes', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('not found', { status: 404 }));
    expect(
      await validateShopPurchaseWithServer({ idToken: 'tok', itemId: 'crown', balance: 450 })
    ).toEqual({
      mode: 'local-fallback',
      ok: true,
    });

    // Gift codes MUST fail-closed when Worker is unreachable/offline
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    expect(await redeemGiftWithServer({ idToken: 'tok', code: 'learnforever' })).toEqual({
      mode: 'server',
      ok: false,
      error: 'network-error',
    });

    // 404 JSON unknown-code returns server rejection (not local-fallback)
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'unknown-code' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    expect(await redeemGiftWithServer({ idToken: 'tok', code: 'WRONG' })).toEqual({
      mode: 'server',
      ok: false,
      rewardXu: undefined,
      rewardItems: undefined,
      receipt: undefined,
      error: 'unknown-code',
    });
  });

  it('propagates 401 unauthorized and 409 already-redeemed from Worker', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const unauth = await validateShopPurchaseWithServer({
      idToken: 'bad-tok',
      itemId: 'crown',
      balance: 500,
    });
    expect(unauth.mode).toBe('server');
    expect(unauth.ok).toBe(false);
    expect(unauth.error).toBe('unauthorized');

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: 'already-redeemed' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const res = await redeemGiftWithServer({ idToken: 'good-tok', code: 'YUBAO2026' });
    expect(res.mode).toBe('server');
    expect(res.ok).toBe(false);
    expect(res.error).toBe('already-redeemed');
  });

  it('reads stored HMAC receipts from GET /shop/receipts with Bearer token', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          uid: 'u1',
          receipts: [{ kind: 'gift', code: 'NIHAOBAO', rewardXu: 80, iat: 1000, receipt: 'r.1' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = fetchSpy;
    const out = await fetchShopReceiptsFromServer('jwt.tok');
    expect(out.ok).toBe(true);
    expect(out.receipts).toHaveLength(1);
    expect(out.receipts[0].receipt).toBe('r.1');
    expect((fetchSpy.mock.calls[0][1].headers as Record<string, string>).Authorization).toBe(
      'Bearer jwt.tok'
    );
  });
});
