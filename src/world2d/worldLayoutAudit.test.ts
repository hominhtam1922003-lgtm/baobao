/**
 * Bộ kiểm toán toàn vẹn bản đồ, background 10 khu phố & chống chồng lấn công trình (`worldLayoutAudit.test.ts`).
 */
import { describe, expect, it } from 'vitest';
import { SUPPORTED_BACKDROP_DISTRICTS } from './districtBackdrops';
import { OUTDOOR_DISTRICTS, WORLD_SCENES, type SceneId } from './worldMaps';

describe('worldLayoutAudit — Toàn vẹn 10 khu phố, background riêng & không chồng lấn công trình', () => {
  it('đủ 10/10 khu phố đều có background riêng trong districtBackdrops.ts', () => {
    const backdropSet = new Set<string>(SUPPORTED_BACKDROP_DISTRICTS);
    for (const d of OUTDOOR_DISTRICTS) {
      expect(backdropSet.has(d.id)).toBe(true);
    }
  });

  it('mọi cổng (portal) đều trỏ tới scene hợp lệ và targetX nằm gọn trong biên scene đích', () => {
    for (const scene of Object.values(WORLD_SCENES)) {
      for (const p of scene.portals) {
        const tgt = WORLD_SCENES[p.targetScene as SceneId];
        expect(tgt).toBeTruthy();
        expect(p.targetX).toBeGreaterThanOrEqual(40);
        expect(p.targetX).toBeLessThanOrEqual(tgt.width - 40);
      }
      if (scene.kind === 'interior') {
        expect(scene.portals.some((p) => p.style === 'exit')).toBe(true);
      }
    }
  });

  it('không có công trình chức năng/trạm nào chồng lấn nhau trên cả 10 khu phố', () => {
    for (const d of OUTDOOR_DISTRICTS) {
      const s = WORLD_SCENES[d.id];
      const structures = [
        ...s.portals.map((p) => ({ id: p.id, x: p.x, half: Math.max(p.width, 110) / 2 })),
        ...s.stations.map((st) => ({ id: st.id, x: st.x, half: 75 })),
      ].sort((a, b) => a.x - b.x);

      for (let i = 1; i < structures.length; i++) {
        const prev = structures[i - 1];
        const cur = structures[i];
        const gap = cur.x - cur.half - (prev.x + prev.half);
        expect(gap, `${s.id}: ${prev.id} (x=${prev.x}) vs ${cur.id} (x=${cur.x})`).toBeGreaterThanOrEqual(30);
      }

      if (s.specialDeco === 'plaza_fountain') {
        // Đài phun nước Quảng Trường đặt tại x=2080 — không công trình nào đè lên đài!
        for (const st of structures) {
          expect(Math.abs(st.x - 2080), `${s.id}: ${st.id} overlaps plaza_fountain`).toBeGreaterThanOrEqual(220);
        }
      }
    }
  });

  it('Khu Giải Trí không dùng nhầm specialDeco plaza_fountain đè lên Quán Café 3 Tầng', () => {
    expect(WORLD_SCENES.street_entertainment.specialDeco).not.toBe('plaza_fountain');
  });
});
