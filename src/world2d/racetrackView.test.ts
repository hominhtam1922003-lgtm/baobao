import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeDriftCharge,
  computeRaceRewardXu,
  detectSlipstream,
  RACETRACK_LENGTH_PX,
  rankRacers,
  resolveRaceVehicle,
  saveTimeTrialBest,
  type RacerState,
} from './racetrackView';
import { DEFAULT_CHIBI_AVATAR } from './types';

describe('racetrackView — Trường Đua 16.000px (3 chế độ · Drift tích Boost · Núp Gió)', () => {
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

  it('đường đua dài đúng chuẩn 15.000–20.000px và chặn xe bay vào đường đua nhựa', () => {
    expect(RACETRACK_LENGTH_PX).toBeGreaterThanOrEqual(15_000);
    expect(RACETRACK_LENGTH_PX).toBeLessThanOrEqual(20_000);

    const flying = resolveRaceVehicle(['truc-thang', 'xe-may'], 'truc-thang');
    expect(flying.spec.id).toBe('xe-may');
    expect(flying.isLoaner).toBe(false);
    expect(flying.warningVi).toContain('bay');

    const noneOwned = resolveRaceVehicle([], null);
    expect(noneOwned.spec.id).toBe('xe-dap');
    expect(noneOwned.isLoaner).toBe(true);
  });

  it('Drift tích Turbo Boost đúng khi chạy nhanh và Núp Gió chỉ kích hoạt khi bám sát cùng làn', () => {
    expect(computeDriftCharge(0, true, 0.8, 1)).toBeGreaterThan(30);
    expect(computeDriftCharge(10, true, 0.2, 1)).toBe(10); // Chạy chậm không tích drift
    expect(computeDriftCharge(90, true, 0.9, 1)).toBe(100); // Trần 100

    const player = { id: 'p', x: 1000, lane: 1 };
    expect(detectSlipstream(player, [player, { id: 'ai1', x: 1150, lane: 1.1 }])).toBe(true);
    expect(detectSlipstream(player, [player, { id: 'ai1', x: 1150, lane: 2 }])).toBe(false); // Khác làn
    expect(detectSlipstream(player, [player, { id: 'ai1', x: 1500, lane: 1 }])).toBe(false); // Quá xa
  });

  it('xếp hạng tay đua, thưởng Xu và lưu kỷ lục Time Trial tốt nhất', () => {
    const mk = (id: string, x: number, finishedAtMs: number | null): RacerState => ({
      id,
      name: id,
      isPlayer: id === 'p',
      vehicleId: 'xe-may',
      paintColor: '#DC2F4A',
      avatar: DEFAULT_CHIBI_AVATAR,
      x,
      lane: 1,
      targetLane: 1,
      speedPx: 500,
      baseMaxPx: 500,
      driftCharge: 0,
      drifting: false,
      boostTimer: 0,
      slipstreaming: false,
      finishedAtMs,
    });
    const ranked = rankRacers([mk('a', 15000, null), mk('p', 16000, 32000), mk('b', 16000, 29500)]);
    expect(ranked.map((r) => r.id)).toEqual(['b', 'p', 'a']);

    expect(computeRaceRewardXu('npc', 1)).toBeGreaterThan(computeRaceRewardXu('npc', 2));
    expect(computeRaceRewardXu('time_trial', 1)).toBe(20);

    const r1 = saveTimeTrialBest('xe-may', 35_000, 'u1');
    expect(r1.isNewRecord).toBe(true);
    const r2 = saveTimeTrialBest('xe-may', 37_000, 'u1');
    expect(r2.isNewRecord).toBe(false);
    expect(r2.bestMs).toBe(35_000);
    const r3 = saveTimeTrialBest('xe-may', 31_200, 'u1');
    expect(r3.isNewRecord).toBe(true);
    expect(r3.bestMs).toBe(31_200);
  });
});
