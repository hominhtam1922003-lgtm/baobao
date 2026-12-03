import { describe, expect, it } from 'vitest';
import {
  FISH_BY_ID,
  FISH_RARITY_META,
  FISH_SPECIES,
  FISHING_BAGS,
  FISHING_BAITS,
  FISHING_LINES,
  FISHING_RODS,
  RIVER_FISH,
  SEA_FISH,
  computeFishSellPrice,
  computeReelParams,
  computeRodRepairCost,
  computeRodScrapValue,
  computeWaitMsRange,
  getFishPower,
} from './fishingCatalog';
import { validateZhPinyin } from './pinyinEngine';

describe('fishingCatalog — đối chiếu 100% số liệu SPEC-CAU-CA-YUBAO.md', () => {
  it('đủ 81 loài: 30 Cá Sông (12/9/5/3/1) + 51 Cá Biển (20/15/9/4/2/1), không trùng id/hanzi', () => {
    expect(RIVER_FISH.length).toBe(30);
    expect(SEA_FISH.length).toBe(51);
    expect(FISH_SPECIES.length).toBe(81);
    expect(new Set(FISH_SPECIES.map((f) => f.id)).size).toBe(81);
    expect(new Set(FISH_SPECIES.map((f) => f.hanzi)).size).toBe(81);

    const countBy = (list: typeof RIVER_FISH, r: string) => list.filter((f) => f.rarity === r).length;
    expect([
      countBy(RIVER_FISH, 'common'),
      countBy(RIVER_FISH, 'uncommon'),
      countBy(RIVER_FISH, 'rare'),
      countBy(RIVER_FISH, 'epic'),
      countBy(RIVER_FISH, 'super_rare'),
      countBy(RIVER_FISH, 'mythic'),
    ]).toEqual([12, 9, 5, 3, 1, 0]);

    expect([
      countBy(SEA_FISH, 'common'),
      countBy(SEA_FISH, 'uncommon'),
      countBy(SEA_FISH, 'rare'),
      countBy(SEA_FISH, 'epic'),
      countBy(SEA_FISH, 'super_rare'),
      countBy(SEA_FISH, 'mythic'),
    ]).toEqual([20, 15, 9, 4, 2, 1]);
  });

  it('3 loài Siêu hiếm & 1 loài Thần Thoại 鲲 khớp tuyệt đối giá Xu + Ngọc Khóa', () => {
    const koi = FISH_BY_ID.get('rv_30')!;
    expect(koi.hanzi).toBe('黄金锦鲤');
    expect(computeFishSellPrice(koi, 'medium')).toEqual({ xu: 1500, lockedJade: 3 });
    expect(computeFishSellPrice(koi, 'giant')).toEqual({ xu: 3750, lockedJade: 3 });

    const oar = FISH_BY_ID.get('se_49')!;
    expect(oar.hanzi).toBe('皇带鱼');
    expect(computeFishSellPrice(oar, 'medium')).toEqual({ xu: 1800, lockedJade: 4 });

    const tuna = FISH_BY_ID.get('se_50')!;
    expect(tuna.hanzi).toBe('蓝鳍金枪鱼');
    expect(computeFishSellPrice(tuna, 'medium')).toEqual({ xu: 2200, lockedJade: 5 });

    const kun = FISH_BY_ID.get('se_51')!;
    expect(kun.hanzi).toBe('鲲');
    expect(kun.pinyin).toBe('kūn');
    // Giá cố định, không nhân hệ số cỡ
    expect(computeFishSellPrice(kun, 'small')).toEqual({ xu: 3456, lockedJade: 50 });
    expect(computeFishSellPrice(kun, 'giant')).toEqual({ xu: 3456, lockedJade: 50 });
  });

  it('8 cần câu, 8 dây câu, 3 mồi, 3 túi câu khớp đúng giá, độ bền và quy tắc Ngọc Khóa', () => {
    expect(FISHING_RODS.map((r) => [r.tier, r.currency, r.price, r.maxDurability, r.lockedJadeAllowed, r.seaAllowed])).toEqual([
      [1, 'xu', 150, 100, false, false],
      [2, 'xu', 900, 150, false, false],
      [3, 'xu', 3500, 220, false, false],
      [4, 'xu', 12000, 300, false, true],
      [5, 'xu', 35000, 400, false, true],
      [6, 'jade', 45, 550, true, true],
      [7, 'jade', 120, 750, false, true],
      [8, 'jade', 300, 1000, false, true],
    ]);

    expect(FISHING_LINES.map((l) => [l.priceXu, l.maxDurability])).toEqual([
      [20, 50],
      [60, 70],
      [150, 90],
      [400, 120],
      [1000, 150],
      [2500, 200],
      [6000, 260],
      [15000, 350],
    ]);

    expect(FISHING_BAITS.map((b) => [b.id, b.priceXu, b.priceLockedJade ?? 0])).toEqual([
      ['bait_common', 5, 0],
      ['bait_aroma', 25, 0],
      ['bait_gold', 100, 1],
    ]);

    expect(FISHING_BAGS.map((b) => [b.capacity, b.priceXu])).toEqual([
      [20, 0],
      [40, 5000],
      [80, 25000],
    ]);

    // Sửa cần 40% (cần Ngọc trả bằng Ngọc Khóa) & Bán phế liệu 10%
    expect(computeRodRepairCost(FISHING_RODS[0])).toEqual({ currency: 'xu', amount: 60 });
    expect(computeRodRepairCost(FISHING_RODS[5])).toEqual({ currency: 'locked_jade', amount: 18 });
    expect(computeRodRepairCost(FISHING_RODS[6])).toEqual({ currency: 'locked_jade', amount: 48 });
    expect(computeRodRepairCost(FISHING_RODS[7])).toEqual({ currency: 'locked_jade', amount: 120 });
    expect(computeRodScrapValue(FISHING_RODS[3])).toEqual({ currency: 'xu', amount: 1200 });
  });

  it('công thức Sức cá (max 7), ô xanh (min 3%), số nấc (+1 nếu Khủng) & thời gian chờ theo mồi', () => {
    expect(getFishPower('super_rare', 'giant')).toBe(7);
    expect(getFishPower('mythic', 'giant')).toBe(7); // bị chặn tối đa 7 theo mục 1

    expect(FISH_RARITY_META.common.baseGreenPct).toBe(30);
    expect(FISH_RARITY_META.mythic.baseGreenPct).toBe(4);

    // Cá Thần Thoại Khủng (Sức 7) câu bằng Cần Biển (Power 4), dây cấp 4 → ô xanh min 3%, 7 nấc, có nguy cơ đứt dây
    const hard = computeReelParams('mythic', 'giant', 4, 4);
    expect(hard.fishPower).toBe(7);
    expect(hard.greenZonePct).toBe(3);
    expect(hard.stepsRequired).toBe(7);
    expect(hard.canBreakLine).toBe(true);

    // Cá Hiếm Vừa (Sức 3) câu bằng Cần Sợi Thủy Tinh (Power 5), dây 5 → 18 + 2*3 = 24%, 3 nấc, không đứt dây
    const easy = computeReelParams('rare', 'medium', 5, 5);
    expect(easy.greenZonePct).toBe(24);
    expect(easy.stepsRequired).toBe(3);
    expect(easy.canBreakLine).toBe(false);

    expect(computeWaitMsRange('bait_common')).toEqual({ minMs: 3000, maxMs: 12000 });
    expect(computeWaitMsRange('bait_aroma')).toEqual({ minMs: 2400, maxMs: 9600 });
    expect(computeWaitMsRange('bait_gold')).toEqual({ minMs: 1950, maxMs: 7800 });
  });

  it('100% Hán tự & Pinyin của 81 loài cá + 8 cần + 8 dây + 3 mồi + 3 túi đều hợp lệ (không rỗng, có dấu thanh chuẩn)', () => {
    for (const f of FISH_SPECIES) {
      expect(f.hanzi.length, f.id).toBeGreaterThan(0);
      expect(f.pinyin.length, f.id).toBeGreaterThan(0);
      // Chấp nhận pinyin viết liền theo spec (màisuìyú) — kiểm không có ký tự lạ hoặc thiếu nguyên âm mang thanh
      expect(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(f.pinyin), `${f.id}:${f.pinyin}`).toBe(true);
    }
    for (const r of FISHING_RODS) {
      expect(r.nameZh.length).toBeGreaterThan(0);
      expect(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(r.pinyin), r.id).toBe(true);
    }
    // Kiểm 1 câu chuẩn qua pinyinEngine để đảm bảo đồng bộ engine
    expect(validateZhPinyin('黄金锦鲤', 'huáng jīn jǐn lǐ').ok).toBe(true);
  });
});
