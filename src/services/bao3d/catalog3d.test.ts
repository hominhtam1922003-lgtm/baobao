import { describe, expect, it } from 'vitest';
// @ts-expect-error Cloudflare Worker là module JS thuần không có .d.ts
import { SHOP_ITEM_CATALOG } from '../../../otp-worker/src/worker.js';
import { SHOP_BY_ID, SHOP_CATALOG } from '../shopCatalog';
import { CATALOG_3D, getBao3DSpec, has3DSupport } from './catalog3d';
import { buildProceduralItem } from './proceduralItems';

describe('CATALOG_3D modular specs', () => {
  it('phủ đủ 100% toàn bộ 70/70 món trong SHOP_CATALOG và khớp đúng id + slot', () => {
    for (const shopItem of SHOP_CATALOG) {
      const spec = CATALOG_3D[shopItem.id];
      expect(spec, `Thiếu cấu hình 3D trong CATALOG_3D cho "${shopItem.id}"`).toBeDefined();
      expect(spec.slot).toBe(shopItem.slot);
    }
    for (const [id, spec] of Object.entries(CATALOG_3D)) {
      expect(spec.id).toBe(id);
      const shopItem = SHOP_BY_ID.get(id);
      expect(shopItem, `Missing SHOP_CATALOG item for 3D id "${id}"`).toBeDefined();
      expect(shopItem?.slot).toBe(spec.slot);
    }
  });

  it('mọi món không phải bg/pose và chưa có glbPath đều dựng được hình học 3D procedural', () => {
    for (const spec of Object.values(CATALOG_3D)) {
      if (spec.slot === 'bg' || spec.slot === 'pose' || spec.glbPath) continue;
      const obj = buildProceduralItem(spec.id);
      expect(obj, `Expected procedural 3D mesh for "${spec.id}"`).not.toBeNull();
    }
  });

  it('mọi bảng màu Chroma đều có mã hex hợp lệ', () => {
    const hexRe = /^#[0-9A-Fa-f]{6}$/;
    for (const spec of Object.values(CATALOG_3D)) {
      if (!spec.chromas) continue;
      expect(spec.chromas.length).toBeGreaterThan(0);
      for (const c of spec.chromas) {
        expect(c.hex).toMatch(hexRe);
        if (c.accentHex) expect(c.accentHex).toMatch(hexRe);
      }
    }
  });

  it('has3DSupport và getBao3DSpec xử lý an toàn giá trị none/undefined', () => {
    expect(has3DSupport(undefined)).toBe(false);
    expect(has3DSupport('none')).toBe(false);
    expect(getBao3DSpec('none')).toBeUndefined();
    expect(has3DSupport('crown')).toBe(true);
    expect(getBao3DSpec('boba-tea')?.socket).toBe('socket_hand_R');
  });

  it('bảng giá Shop API trên Worker khớp 100% đủ 70/70 món với SHOP_CATALOG', () => {
    const serverCatalog = SHOP_ITEM_CATALOG as Record<string, { price: number; currency: string }>;
    expect(Object.keys(serverCatalog).length).toBe(SHOP_CATALOG.length);
    for (const item of SHOP_CATALOG) {
      expect(serverCatalog[item.id], `Thiếu giá phía server cho "${item.id}"`).toBeDefined();
      expect(serverCatalog[item.id].price).toBe(item.price);
    }
  });
});
