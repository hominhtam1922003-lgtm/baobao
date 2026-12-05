import { describe, expect, it } from 'vitest';
import { WORLD_COSMETICS, type PetSpecies } from './types';
import {
  applyHungerDecay,
  computeAffectionTier,
  cuddlePetCare,
  defaultPetCareState,
  feedPetCare,
  pickPetVietnameseSpeech,
} from './petSystem';

describe('petSystem — Mở rộng 10 loài Pet, độ đói, điểm thân thiết & thoại tiếng Việt', () => {
  const expectedSpecies: PetSpecies[] = [
    'panda',
    'cat',
    'corgi',
    'rabbit',
    'duck',
    'parrot',
    'turtle',
    'hamster',
    'fox',
    'dragon',
  ];

  it('catalog Tiệm Thú Cưng có đủ 10 loài Pet và 6 phụ kiện riêng', () => {
    const speciesIds = WORLD_COSMETICS.filter((c) => c.category === 'petSpecies').map((c) => c.id);
    for (const sp of expectedSpecies) {
      expect(speciesIds).toContain(sp);
    }
    const skins = WORLD_COSMETICS.filter((c) => c.category === 'petSkin');
    expect(skins.length).toBeGreaterThanOrEqual(6);
  });

  it('tính giảm độ no, cho ăn tăng no/thân thiết/lên cấp và vuốt ve tăng thân thiết', () => {
    const t0 = 1_765_000_000_000;
    const base = defaultPetCareState(t0);
    const decayed = applyHungerDecay(base, t0 + 120 * 60_000); // 120 phút -> giảm 10 no
    expect(decayed.hunger).toBe(base.hunger - 10);

    const fed = feedPetCare({ ...decayed, exp: 90 }, { hungerGain: 25, affectionGain: 20, expGain: 20 }, t0 + 125 * 60_000);
    expect(fed.leveledUp).toBe(true);
    expect(fed.next.level).toBe(2);
    expect(fed.next.affection).toBe(decayed.affection + 20);

    const cuddled = cuddlePetCare(fed.next, t0 + 130 * 60_000);
    expect(cuddled.affection).toBe(fed.next.affection + 12);
  });

  it('phân 5 bậc thân thiết và sinh thoại tiếng Việt riêng theo loài & độ đói', () => {
    expect(computeAffectionTier(10).tier).toBe(1);
    expect(computeAffectionTier(120).tier).toBe(2);
    expect(computeAffectionTier(300).tier).toBe(3);
    expect(computeAffectionTier(600).tier).toBe(4);
    expect(computeAffectionTier(900).tier).toBe(5);

    const hungryLine = pickPetVietnameseSpeech('rabbit', { hunger: 25, affection: 50 }, () => 0.5);
    expect(hungryLine).toContain('đói');

    for (const sp of expectedSpecies) {
      const line = pickPetVietnameseSpeech(sp, { hunger: 90, affection: 50 }, () => 0.1);
      expect(line.length).toBeGreaterThan(10);
      expect(/[\u4e00-\u9fff]/.test(line)).toBe(false); // 100% thuần tiếng Việt
    }
  });
});
