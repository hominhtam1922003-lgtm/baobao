import { describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { redeemGiftCode, ensureProgress, equipWardrobeItem } from './srsEngine';
import { resetDbForTests } from './db';
import { resolveWardrobe, getOwnedItemIds } from './shopCatalog';

describe('repro: gift code granting lau-dai', () => {
  it('adds lau-dai to ownedItems and allows equipping the house', async () => {
    await resetDbForTests();
    const cloudSync = await import('./cloudSync');
    const tokenSpy = vi.spyOn(cloudSync, 'getFirebaseIdToken').mockResolvedValue('mock-tok');
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { code?: string };
      const c = String(body.code ?? '').toLowerCase();
      if (c === 'laudai-e3c47whc') {
        return new Response(
          JSON.stringify({ ok: true, rewardXu: 0, rewardItems: ['lau-dai'], receipt: 'rcpt.castle' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ ok: false, error: 'unknown-code' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;
    try {
      const res = await redeemGiftCode('LAUDAI-E3C47WHC');
      console.log('redeem ok:', res.ok, 'error:', res.error);
      expect(res.ok).toBe(true);
      console.log('owned after redeem:', Array.from(getOwnedItemIds(res.progress)));
      expect(getOwnedItemIds(res.progress).has('lau-dai')).toBe(true);
      const stored = await ensureProgress();
      console.log('owned persisted:', Array.from(getOwnedItemIds(stored)));
      expect(getOwnedItemIds(stored).has('lau-dai')).toBe(true);
      const equipped = await equipWardrobeItem('nha', 'lau-dai');
      expect(resolveWardrobe(equipped).nha).toBe('lau-dai');
    } finally {
      globalThis.fetch = origFetch;
      tokenSpy.mockRestore();
    }
  });
});

describe('gift code granting jade + xu', () => {
  it('credits 520 jade and 1000 xu', async () => {
    await resetDbForTests();
    const cloudSync = await import('./cloudSync');
    const tokenSpy = vi.spyOn(cloudSync, 'getFirebaseIdToken').mockResolvedValue('mock-tok');
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { code?: string };
      if (String(body.code ?? '').toLowerCase() === 'ngoc520-test') {
        return new Response(
          JSON.stringify({ ok: true, rewardXu: 1000, rewardJade: 520, rewardItems: [], receipt: 'rcpt.jade' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ ok: false, error: 'unknown-code' }), { status: 404 });
    }) as typeof fetch;
    try {
      const before = await ensureProgress();
      const res = await redeemGiftCode('NGOC520-TEST');
      expect(res.ok).toBe(true);
      expect(res.amount).toBe(1000);
      expect(res.jadeAmount).toBe(520);
      const after = await ensureProgress();
      expect((after.jadeCoins ?? 0) - (before.jadeCoins ?? 0)).toBe(520);
      const { getCoins } = await import('./srsEngine');
      expect(getCoins(after) - getCoins(before)).toBe(1000);
    } finally {
      globalThis.fetch = origFetch;
      tokenSpy.mockRestore();
    }
  });
});
