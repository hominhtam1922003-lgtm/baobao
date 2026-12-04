import { describe, expect, it } from 'vitest';
import { WORLD_SCENES } from './worldMaps';
import {
  buildSceneColliders,
  getSceneWalkableBounds,
  PLAYER_HALF_LANE,
  PLAYER_HALF_X,
  resolveMovementWithCollision,
} from './worldCollision';

describe('A4: Vùng sàn đi được & va chạm đồ đạc/xe hàng rong', () => {
  it('trong Tiệm Địa Ốc không thể đi trèo lên tường phía sau', () => {
    const scene = WORLD_SCENES.int_shop_realestate;
    const bounds = getSceneWalkableBounds(scene);
    const colliders = buildSceneColliders(scene);

    const res = resolveMovementWithCollision(300, 0.45, 300, 0.05, bounds, colliders);
    expect(res.lane).toBeGreaterThanOrEqual(bounds.minLane);
    expect(res.blockedLane).toBe(true);
  });

  it('trong Tiệm Địa Ốc chạm bàn tiếp khách bị chặn và trượt dọc theo cạnh bàn', () => {
    const scene = WORLD_SCENES.int_shop_realestate;
    const bounds = getSceneWalkableBounds(scene);
    const colliders = buildSceneColliders(scene);
    const table = colliders.find((c) => c.id === 're-table-center');
    expect(table).toBeTruthy();

    // Đứng bên trái bàn (x = 440, lane = 0.70), đi chéo vào trong bàn (x = 510, lane = 0.74)
    const res = resolveMovementWithCollision(440, 0.70, 510, 0.74, bounds, colliders);
    expect(res.blockedX).toBe(true);
    expect(res.x).toBeLessThanOrEqual(table!.xMin - PLAYER_HALF_X + 0.001);
    // Trục dọc (lane) vẫn trượt mượt dọc cạnh bàn
    expect(res.lane).toBeCloseTo(0.74, 3);
  });

  it('điểm đứng tương tác trước quầy trong nội thất không bị chặn, nhưng đi xuyên vào thân quầy bị chặn', () => {
    const scene = WORLD_SCENES.int_shop_realestate;
    const bounds = getSceneWalkableBounds(scene);
    const colliders = buildSceneColliders(scene);
    const st = scene.stations[0];

    // Đứng ngay trước quầy (st.yLane + 0.02) → đi tự do
    const inFront = resolveMovementWithCollision(st.x, st.yLane + 0.1, st.x, st.yLane + 0.02, bounds, colliders);
    expect(inFront.blockedLane).toBe(false);
    expect(inFront.lane).toBeCloseTo(st.yLane + 0.02, 3);

    // Cố đi xuyên lên thân quầy (st.yLane - 0.12) → bị chặn lại ở mép quầy
    const intoCounter = resolveMovementWithCollision(
      st.x,
      st.yLane + 0.02,
      st.x,
      st.yLane - 0.14,
      bounds,
      colliders,
    );
    expect(intoCounter.blockedLane).toBe(true);
    const col = colliders.find((c) => c.id === `st-col-${st.id}`)!;
    expect(intoCounter.lane).toBeGreaterThanOrEqual(col.laneMax + PLAYER_HALF_LANE - 0.001);
  });

  it('xe hàng rong ngoài phố (Khu Người Hoa / Chợ Đêm) sinh hộp va chạm rắn', () => {
    const ctCols = buildSceneColliders(WORLD_SCENES.street_chinatown);
    expect(ctCols.some((c) => c.kind === 'vendor_cart')).toBe(true);
  });
});
