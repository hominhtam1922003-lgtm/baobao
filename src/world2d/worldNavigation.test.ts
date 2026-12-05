import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OUTDOOR_DISTRICTS, WORLD_SCENES } from './worldMaps';
import {
  computeNavigationGuide,
  estimateDistrictOccupancy,
  findShortestScenePath,
  formatRouteBreadcrumbs,
  loadActiveDistrictId,
  saveActiveDistrictId,
  WORLD_DISTRICT_CHANNELS,
} from './worldNavigation';

describe('worldNavigation — 10 Khu Phố >= 3600px, 10 Quận & Dẫn đường 3 cấp', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    });
  });

  it('toàn bộ 10 khu phố ngoài trời đều có chiều dài tối thiểu 3.600px', () => {
    expect(OUTDOOR_DISTRICTS.length).toBe(10);
    for (const d of OUTDOOR_DISTRICTS) {
      const scene = WORLD_SCENES[d.id];
      expect(scene.width).toBeGreaterThanOrEqual(3600);
      for (const p of scene.portals) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(scene.width);
      }
    }
  });

  it('có đủ 10 Quận (mỗi Quận tối đa 150 người) và lưu chọn Quận bền vững', () => {
    expect(WORLD_DISTRICT_CHANNELS.length).toBe(10);
    for (const ch of WORLD_DISTRICT_CHANNELS) {
      expect(ch.capacity).toBe(150);
      const occ = estimateDistrictOccupancy(ch.id, 1_765_000_000_000);
      expect(occ.online).toBeGreaterThanOrEqual(1);
      expect(occ.online).toBeLessThanOrEqual(150);
    }
    expect(loadActiveDistrictId('u1')).toBe(1);
    saveActiveDistrictId(5, 'u1');
    expect(loadActiveDistrictId('u1')).toBe(5);
    expect(loadActiveDistrictId('u2')).toBe(1);
  });

  it('tính toán mũi tên dẫn đường chính xác (trái / phải / đã tới / khác khu)', () => {
    const right = computeNavigationGuide('street_plaza', 400, {
      sceneId: 'street_plaza',
      x: 1600,
      labelVi: 'Khu Giải Trí',
    });
    expect(right?.sameScene).toBe(true);
    expect(right?.direction).toBe('right');
    expect(right?.distanceM).toBe(100);

    const left = computeNavigationGuide('street_plaza', 2000, {
      sceneId: 'street_plaza',
      x: 1020,
      labelVi: 'Quán Trà Sữa',
    });
    expect(left?.direction).toBe('left');

    const arrived = computeNavigationGuide('street_plaza', 1000, {
      sceneId: 'street_plaza',
      x: 1030,
      labelVi: 'Quán Trà Sữa',
    });
    expect(arrived?.direction).toBe('arrived');

    const other = computeNavigationGuide('street_plaza', 500, {
      sceneId: 'street_garage',
      x: 1320,
      labelVi: 'Trường Đua',
    });
    expect(other?.sameScene).toBe(false);
    expect(other?.nextPortal?.targetScene).toBe('street_school');
    expect(other?.hops).toBe(3);
    expect(other?.routePath).toEqual(['street_plaza', 'street_school', 'street_chinatown', 'street_garage']);
    expect(formatRouteBreadcrumbs(other?.routePath ?? [])).toBe('Q1 → Q2 → Q3 → Q4');
  });

  it('tìm đường ngắn nhất BFS (đi vòng trái/phải ngắn hơn & tự ra khỏi phòng nội thất)', () => {
    const shortLeft = findShortestScenePath('street_plaza', 'street_shopping');
    expect(shortLeft?.hops).toBe(2);
    expect(shortLeft?.scenePath).toEqual(['street_plaza', 'street_entertainment', 'street_shopping']);
    expect(shortLeft?.firstPortal.style).toBe('gate');

    const fromInterior = findShortestScenePath('int_boba', 'street_school');
    expect(fromInterior?.firstPortal.style).toBe('exit');
    expect(fromInterior?.scenePath).toEqual(['int_boba', 'street_plaza', 'street_school']);
  });
});
