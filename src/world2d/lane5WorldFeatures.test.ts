/**
 * Bộ kiểm chứng Làn 5 — Nhóm A/B/D + BGM E + N-116:
 * - B5 + D2: Đủ 10 khu phố (gồm Khu Giải Trí), không còn "Hồ Tây Hồ", bỏ cửa rạp phụ Phố Cổ (B1.7).
 * - A4: Tách rạch ròi vùng vỉa hè đi bộ (0.10–0.46) và mặt đường nhựa 2 làn xe (0.48–0.93).
 * - B6: Nhiệm vụ mang món chỉ mở trả khi mua SAU lúc nhận nhiệm vụ (món có sẵn trước trong túi không ăn gian được).
 * - D3: Cá thường tối thiểu 2 nấc, cửa sổ giật thu hẹp theo độ hiếm, có câu phải rác bán phế liệu.
 * - D2 + E: Trích ID YouTube, đồng bộ mốc lịch phát công cộng, ánh xạ BGM theo khu.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OUTDOOR_DISTRICTS, WORLD_SCENES } from './worldMaps';
import { getSceneWalkableBounds } from './worldCollision';
import { addSnackToBag, getNpcQuestStatus, loadQuestStore, NPC_QUESTS, saveQuestStore } from './npcQuests';
import {
  computeReelParams,
  FISH_RARITY_META,
  getBiteWindowMsByRarity,
  rollFishingJunk,
} from './fishingCatalog';
import { computePublicSchedulePlayback, extractYouTubeVideoId } from './entertainmentModals';
import { resolveBgmTrackForScene } from '../services/bgmManager';

describe('Làn 5 — Nhóm A/B/D, BGM & Vật lý phố', () => {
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

  it('B5 + D2 + B1.7: Đủ 10 khu phố gồm Khu Giải Trí, hết lỗi "Hồ Tây Hồ" và đã bỏ cửa rạp phụ ở Phố Cổ', () => {
    expect(OUTDOOR_DISTRICTS.length).toBe(10);
    expect(OUTDOOR_DISTRICTS.some((d) => d.id === 'street_entertainment')).toBe(true);
    expect(OUTDOOR_DISTRICTS.some((d) => d.nameVi.includes('Tây Hồ'))).toBe(false);
    expect(WORLD_SCENES.street_culture.portals.some((p) => p.id === 'door-theater')).toBe(false);
    expect(WORLD_SCENES.street_entertainment.stations.map((s) => s.action)).toEqual([
      'open_cinema',
      'open_music_cafe',
      'open_lucky_wheel',
    ]);
  });

  it('A4: Tách biệt vùng vỉa hè đi bộ và vùng mặt đường nhựa 2 làn lái xe', () => {
    const walk = getSceneWalkableBounds(WORLD_SCENES.street_plaza, false);
    const drive = getSceneWalkableBounds(WORLD_SCENES.street_plaza, true);
    expect(walk.maxLane).toBeLessThan(drive.minLane);
    expect(drive.minLane).toBeGreaterThanOrEqual(0.48);
    expect(drive.maxLane).toBeGreaterThanOrEqual(0.9);
  });

  it('B6: Nhiệm vụ kẹo hồ lô không trả được bằng xiên đã có sẵn trước khi nhận — phải mua mới sau khi nhận', () => {
    const foodQuest = NPC_QUESTS.find((q) => q.kind === 'bring_food' && q.requireFoodId)!;
    expect(foodQuest).toBeTruthy();

    // Có sẵn 1 món TRƯỚC khi nhận nhiệm vụ
    addSnackToBag(foodQuest.requireFoodId!, 1);

    // Nhận nhiệm vụ
    const st = loadQuestStore();
    st.active.push(foodQuest.id);
    saveQuestStore(st);

    // Chưa mua mới sau khi nhận → vẫn là 'active' (KHÔNG cho trả tại chỗ!)
    expect(getNpcQuestStatus(foodQuest.npcId)?.status).toBe('active');

    // Mua 1 món mới sau khi đã nhận nhiệm vụ → chuyển sang 'ready'
    addSnackToBag(foodQuest.requireFoodId!, 1);
    expect(getNpcQuestStatus(foodQuest.npcId)?.status).toBe('ready');
  });

  it('D3: Cá thường tối thiểu 2 nấc, cửa sổ giật thu hẹp theo độ hiếm và có roll câu phải rác', () => {
    expect(FISH_RARITY_META.common.baseSteps).toBe(2);
    expect(computeReelParams('common', 'medium', 1, 1).stepsRequired).toBe(2);
    expect(getBiteWindowMsByRarity('mythic')).toBeLessThan(getBiteWindowMsByRarity('common'));

    expect(rollFishingJunk(() => 0.05)).not.toBeNull();
    expect(rollFishingJunk(() => 0.5)).toBeNull();
  });

  it('D2 + E: Trích ID YouTube, đồng bộ lịch phòng công cộng và chọn nhạc nền BGM theo khu', () => {
    expect(extractYouTubeVideoId('https://youtu.be/jfKfPfyJRdk')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=4xDzrJKXOOY&t=10s')).toBe('4xDzrJKXOOY');
    expect(extractYouTubeVideoId('bad-link')).toBeNull();

    const p1 = computePublicSchedulePlayback(1_700_000_000_000);
    const p2 = computePublicSchedulePlayback(1_700_000_000_000);
    expect(p1).toEqual(p2);

    expect(resolveBgmTrackForScene('street_plaza', false, false)).toBe('bgm_pho_ngay');
    expect(resolveBgmTrackForScene('street_plaza', true, false)).toBe('bgm_pho_dem');
    expect(resolveBgmTrackForScene('street_entertainment', false, false)).toBe('bgm_giai_tri');
    expect(resolveBgmTrackForScene('street_lakeside', false, true)).toBe('bgm_ho_cau');
  });
});
