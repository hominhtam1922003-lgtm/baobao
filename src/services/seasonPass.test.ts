import { describe, expect, it } from 'vitest';
import {
  BILLING_PACKS,
  computePassProgress,
  formatVnd,
  MOON_SET_ITEM_IDS,
  PASS_BONUS_NORMAL_ITEM_IDS,
  PASS_MAX_LEVEL,
  PASS_XP_PER_LEVEL,
  SEASON_PASS_TIERS,
} from './seasonPass';
import { SHOP_BY_ID } from './shopCatalog';
import { computeVipProgress, VIP_TIERS } from './vip';
// @ts-expect-error Worker ESM module tested directly in Vitest
import { BILLING_PRODUCTS, SEASON_PASS_TIERS as WORKER_TIERS, VIP_TIERS as WORKER_VIP_TIERS } from '../../otp-worker/src/worker.js';

describe('seasonPass & VIP parity & progression', () => {
  it('matches all 40 Pass tiers, 6 billing packs (including Sổ VVIP) and 8 VIP tiers 1-to-1 with Cloudflare Worker', () => {
    expect(PASS_MAX_LEVEL).toBe(40);
    expect(SEASON_PASS_TIERS).toHaveLength(40);
    expect(WORKER_TIERS).toHaveLength(40);
    for (let i = 0; i < PASS_MAX_LEVEL; i++) {
      expect(SEASON_PASS_TIERS[i]).toEqual(WORKER_TIERS[i]);
    }
    for (const pack of BILLING_PACKS) {
      const srv = BILLING_PRODUCTS[pack.id];
      expect(srv, `Missing worker billing product ${pack.id}`).toBeDefined();
      expect(srv.amountVnd).toBe(pack.amountVnd);
    }
    expect(BILLING_PRODUCTS['pass-vvip'].bonusLevels).toBe(20);

    expect(VIP_TIERS).toHaveLength(15);
    expect(WORKER_VIP_TIERS).toHaveLength(15);
    for (let i = 0; i < VIP_TIERS.length; i++) {
      expect(VIP_TIERS[i].level).toBe(WORKER_VIP_TIERS[i].level);
      expect(VIP_TIERS[i].minExp).toBe(WORKER_VIP_TIERS[i].minExp);
      expect(VIP_TIERS[i].xuBonusPct).toBe(WORKER_VIP_TIERS[i].xuBonusPct);
      expect(VIP_TIERS[i].reward).toEqual(WORKER_VIP_TIERS[i].reward);
    }
  });

  it('includes all 5 exclusive 3D Moon Set pieces + 4 normal 3D bonus items inside the 40-level paid Pass track', () => {
    const paidItems = SEASON_PASS_TIERS.map((t) => t.paid.itemId).filter(Boolean) as string[];
    expect(paidItems).toHaveLength(9);
    for (const id of MOON_SET_ITEM_IDS) {
      expect(paidItems).toContain(id);
      const item = SHOP_BY_ID.get(id);
      expect(item, `Missing shop item ${id}`).toBeDefined();
      expect(item?.exclusiveSource).toBe('monthly-pass');
    }
    for (const id of PASS_BONUS_NORMAL_ITEM_IDS) {
      expect(paidItems).toContain(id);
      const item = SHOP_BY_ID.get(id);
      expect(item, `Missing normal shop item ${id}`).toBeDefined();
      expect(item?.exclusiveSource).toBeUndefined();
    }
  });

  it('computes Pass level progression, VIP tiers (from topup EXP or Jade) and VND formatting accurately', () => {
    expect(computePassProgress(0).level).toBe(0);
    expect(computePassProgress(PASS_XP_PER_LEVEL * 20)).toMatchObject({
      level: 20,
      xpInLevel: 0,
      pct: 0,
    });
    expect(computePassProgress(99_999).level).toBe(PASS_MAX_LEVEL);
    expect(formatVnd(149000)).toMatch(/149[.,]000đ/);

    // VIP từ nạp tiền (Pass Tháng 59k -> 59 EXP VIP -> VIP 2)
    expect(computeVipProgress(59, 0)).toMatchObject({ level: 2, xuBonusPct: 10 });
    // Hoặc đủ Ngọc Tre tích lũy (150 Ngọc -> VIP 3)
    expect(computeVipProgress(0, 150)).toMatchObject({ level: 3, xuBonusPct: 15 });
    // Max VIP 15
    expect(computeVipProgress(25000, 0)).toMatchObject({ level: 15, xuBonusPct: 80, nextTier: null });
  });
});
