import { describe, expect, it } from 'vitest';
import {
  addBoughtRod,
  applyStruggleWear,
  canStartCast,
  consumeCastResources,
  countDexProgress,
  createDefaultFishingState,
  getBagCapacity,
  getEquippedRod,
  recordCaughtFish,
  repairOwnedRod,
  scrapBrokenRod,
} from './fishingState';
import { RIVER_FISH, SEA_FISH } from './fishingCatalog';

describe('fishingState — vòng đời Túi Câu, độ bền, sửa cần & Sổ Cá', () => {
  it('khóa khu Biển khi dùng Cần Tre cấp 1; mở khi trang bị Cần Biển cấp 4', () => {
    let st = createDefaultFishingState();
    expect(canStartCast(st, 'west_lake').ok).toBe(true);
    expect(canStartCast(st, 'river').ok).toBe(true);
    expect(canStartCast(st, 'sea').ok).toBe(false);

    st = addBoughtRod(st, 'rod_4', true);
    expect(canStartCast(st, 'sea').ok).toBe(true);
  });

  it('quăng cần trừ 1 mồi + 1 bền dây + 1 bền cần; giằng cá mạnh & đứt dây trừ thêm đúng mục 3', () => {
    let st = createDefaultFishingState();
    const rod0 = getEquippedRod(st)!;
    const initDur = rod0.durability;
    const initLine = st.lineDurability;
    const initBait = st.baits.bait_common;

    st = consumeCastResources(st);
    expect(getEquippedRod(st)!.durability).toBe(initDur - 1);
    expect(st.lineDurability).toBe(initLine - 1);
    expect(st.baits.bait_common).toBe(initBait - 1);

    // Cá Sức 5 ≥ Power 1 → -2 bền cần; đứt dây → -5 bền cần & bền dây về 0
    st = applyStruggleWear(st, { fishPower: 5, rodPower: 1, lineTier: 1, misses: 3, lineBroke: true });
    expect(getEquippedRod(st)!.durability).toBe(initDur - 1 - 2 - 5);
    expect(st.lineDurability).toBe(0);
    expect(canStartCast(st, 'river').ok).toBe(false);
  });

  it('chặn thả cần khi Túi Câu đầy (20 con Túi Vải); mở khóa Sổ Cá lần đầu +20 Xu, lần 2 +0 Xu', () => {
    let st = createDefaultFishingState();
    expect(getBagCapacity(st)).toBe(20);

    const first = recordCaughtFish(st, { fishId: 'rv_09', size: 'medium', nowMs: 1000 });
    expect(first.isFirstDiscovery).toBe(true);
    expect(first.dexBonusXu).toBe(20);
    st = first.nextState;

    const second = recordCaughtFish(st, { fishId: 'rv_09', size: 'large', nowMs: 2000 });
    expect(second.isFirstDiscovery).toBe(false);
    expect(second.dexBonusXu).toBe(0);
    st = second.nextState;

    // Lấp đầy 20 con
    for (let i = 0; i < 18; i++) {
      st = recordCaughtFish(st, { fishId: 'rv_01', size: 'small', nowMs: 3000 + i }).nextState;
    }
    expect(st.bagFish.length).toBe(20);
    expect(canStartCast(st, 'river').ok).toBe(false);
  });

  it('sửa cần hỏng khôi phục đầy bền (40% giá); bán phế liệu cần hỏng (10% giá)', () => {
    let st = createDefaultFishingState();
    st = addBoughtRod(st, 'rod_6', true); // Cần Titan 45 Ngọc
    const titan = getEquippedRod(st)!;
    // Làm hỏng Cần Titan về 0 bền
    st = {
      ...st,
      rods: st.rods.map((r) => (r.uid === titan.uid ? { ...r, durability: 0 } : r)),
    };
    expect(canStartCast(st, 'sea').ok).toBe(false);

    const rep = repairOwnedRod(st, titan.uid);
    expect(rep.cost).toEqual({ currency: 'locked_jade', amount: 18 });
    expect(getEquippedRod(rep.nextState)!.durability).toBe(550);

    // Bán phế liệu chỉ cho phép khi durability === 0
    const scrapOk = scrapBrokenRod(st, titan.uid);
    expect(scrapOk.scrapValue).toEqual({ currency: 'locked_jade', amount: 5 });
    expect(scrapOk.nextState.rods.some((r) => r.uid === titan.uid)).toBe(false);
  });

  it('đếm tiến độ Sổ Cá đủ 30 Sông & 51 Biển cho 2 huy hiệu sưu tầm', () => {
    const allRiverIds = RIVER_FISH.map((f) => f.id);
    const allSeaIds = SEA_FISH.map((f) => f.id);
    expect(countDexProgress(allRiverIds)).toMatchObject({ riverUnlocked: 30, seaUnlocked: 0, totalUnlocked: 30 });
    expect(countDexProgress([...allRiverIds, ...allSeaIds])).toMatchObject({
      riverUnlocked: 30,
      seaUnlocked: 51,
      totalUnlocked: 81,
    });
  });
});
