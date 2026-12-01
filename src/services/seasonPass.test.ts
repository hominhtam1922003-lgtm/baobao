import { describe, expect, it } from 'vitest';
import {
  BILLING_PACKS,
  computePassProgress,
  formatVnd,
  MOON_SET_ITEM_IDS,
  PASS_MAX_LEVEL,
  PASS_XP_PER_LEVEL,
  SEASON_PASS_TIERS,
} from './seasonPass';
import { SHOP_BY_ID } from './shopCatalog';
// @ts-expect-error Worker ESM module tested directly in Vitest
import { BILLING_PRODUCTS, SEASON_PASS_TIERS as WORKER_TIERS } from '../../otp-worker/src/worker.js';

describe('seasonPass parity & progression', () => {
  it('matches all 15 Pass tiers and billing prices 1-to-1 with Cloudflare Worker', () => {
    expect(SEASON_PASS_TIERS).toHaveLength(PASS_MAX_LEVEL);
    expect(WORKER_TIERS).toHaveLength(PASS_MAX_LEVEL);
    for (let i = 0; i < PASS_MAX_LEVEL; i++) {
      expect(SEASON_PASS_TIERS[i]).toEqual(WORKER_TIERS[i]);
    }
    for (const pack of BILLING_PACKS) {
      const srv = BILLING_PRODUCTS[pack.id];
      expect(srv, `Missing worker billing product ${pack.id}`).toBeDefined();
      expect(srv.amountVnd).toBe(pack.amountVnd);
    }
  });

  it('includes all 5 exclusive 3D Moon Set pieces inside the paid Pass track and SHOP_CATALOG', () => {
    const paidItems = SEASON_PASS_TIERS.map((t) => t.paid.itemId).filter(Boolean);
    expect(paidItems).toEqual([...MOON_SET_ITEM_IDS]);
    for (const id of MOON_SET_ITEM_IDS) {
      const item = SHOP_BY_ID.get(id);
      expect(item, `Missing shop item ${id}`).toBeDefined();
      expect(item?.exclusiveSource).toBe('monthly-pass');
    }
  });

  it('computes Pass level progression and VND formatting accurately', () => {
    expect(computePassProgress(0).level).toBe(0);
    expect(computePassProgress(PASS_XP_PER_LEVEL * 3 + 20)).toMatchObject({
      level: 3,
      xpInLevel: 20,
      pct: 25,
    });
    expect(computePassProgress(99_999).level).toBe(PASS_MAX_LEVEL);
    expect(formatVnd(59000)).toMatch(/59[.,]000đ/);
  });
});
