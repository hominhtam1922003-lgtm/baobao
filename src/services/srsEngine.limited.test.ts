import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import {
  buyShopItem,
  buyShopItemWithJade,
  ensureProgress,
  getCoins,
  recordStudyActivity,
} from './srsEngine';
import { refreshLimitedStatus } from './shopApi';
import { resetDbForTests } from './db';

/**
 * Hành vi mua với bảng giá 02/12:
 * - Món LIMITED đang đóng → chặn ở tầng xử lý, không trừ tiền (cả Xu lẫn Ngọc).
 * - Món LIMITED đang mở bán → mua Xu bình thường.
 * - Món Ngọc (xe/nhà) đi đường spend-jade — buyShopItem TUYỆT ĐỐI không
 *   âm thầm trừ Xu thay thế khi đường Ngọc chưa đi được.
 */
const origFetch = globalThis.fetch;

function stubLimitedFetch(open: Record<string, boolean>) {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/shop/limited')) {
      return new Response(JSON.stringify({ ok: true, open }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    throw new Error(`unexpected fetch in test: ${url}`);
  }) as typeof fetch;
}

const ALL_CLOSED = {
  'lau-dai': false,
  'thuyen-rong': false,
  'xe-lua': false,
  'dragon-dance-set': false,
  'starry-night': false,
  'forbidden-city-bg': false,
};

describe('srsEngine — LIMITED + tiền tệ Ngọc (bảng giá 02/12)', () => {
  beforeEach(async () => {
    await resetDbForTests();
  });
  afterEach(() => {
    globalThis.fetch = origFetch;
    vi.restoreAllMocks();
  });

  it('món Xu LIMITED đang đóng: chặn mua, không trừ Xu', async () => {
    stubLimitedFetch(ALL_CLOSED);
    await refreshLimitedStatus();
    await recordStudyActivity({ xpEarned: 20, coinsEarned: 1000, skill: 'giaoTiep' });
    const before = await ensureProgress();

    const res = await buyShopItem('starry-night');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('giới hạn');
    expect(getCoins(res.progress)).toBe(getCoins(before));
    expect(res.progress.ownedItems ?? []).not.toContain('starry-night');
  });

  it('món Xu LIMITED đang mở bán: mua được, trừ đúng 6.600 Xu (bảng mục 7)', async () => {
    stubLimitedFetch({ ...ALL_CLOSED, 'starry-night': true });
    await refreshLimitedStatus();
    await recordStudyActivity({
      xpEarned: 40,
      coinsEarned: 7000,
      skill: 'giaoTiep',
      completedLessonId: 't1-giao-tiep',
    });
    const before = await ensureProgress();
    expect(getCoins(before)).toBeGreaterThanOrEqual(6600);

    const res = await buyShopItem('starry-night');
    expect(res.ok).toBe(true);
    expect(res.progress.ownedItems ?? []).toContain('starry-night');
    expect(getCoins(res.progress)).toBe(getCoins(before) - 6600);
  });

  it('món Ngọc LIMITED đang đóng: chặn cả đường Ngọc trước khi hỏi token', async () => {
    stubLimitedFetch(ALL_CLOSED);
    await refreshLimitedStatus();

    const res = await buyShopItemWithJade('lau-dai');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('giới hạn');
    expect(res.progress.ownedItems ?? []).not.toContain('lau-dai');
  });

  it('buyShopItem với món Ngọc: rẽ đường Ngọc, KHÔNG âm thầm trừ Xu', async () => {
    stubLimitedFetch(ALL_CLOSED);
    await refreshLimitedStatus();
    await recordStudyActivity({ xpEarned: 20, coinsEarned: 1000, skill: 'giaoTiep' });
    const before = await ensureProgress();

    // Môi trường test không có token Firebase → đường Ngọc dừng ở bước
    // xác thực; điều quan trọng: Xu không bị trừ, món không lọt vào tủ.
    const res = await buyShopItem('xe-may');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('kết nối tài khoản');
    expect(getCoins(res.progress)).toBe(getCoins(before));
    expect(res.progress.ownedItems ?? []).not.toContain('xe-may');
  });

  it('mở nhanh bằng Ngọc cho món Xu vẫn tra được giá (vương miện 60 Ngọc)', async () => {
    stubLimitedFetch(ALL_CLOSED);
    await refreshLimitedStatus();

    const res = await buyShopItemWithJade('crown');
    // Không dừng ở lỗi "không hỗ trợ mở bằng Ngọc" → giá mở nhanh còn hiệu lực;
    // dừng ở bước xác thực tài khoản như mọi giao dịch Ngọc trong test.
    expect(res.ok).toBe(false);
    expect(res.error).toContain('kết nối tài khoản');
  });
});
