/**
 * Hệ va chạm AABB & vùng sàn đi được cho Yubao World 2D (A4 — Gói Fix 04/12/2026).
 * - Khóa vùng sàn đi được cho mọi nội thất (trừ dải tường & chân tường phía sau).
 * - Hộp va chạm rắn cho bàn, quầy, kệ đồ, ghế và xe hàng rong ngoài phố.
 * - Tách trục X / Lane để nhân vật chạm cạnh sẽ trượt mượt dọc cạnh (dùng chung cho phím, joystick, chạm-để-đi).
 */
import type { WorldSceneDef } from './worldMaps';

export interface WorldCollider {
  id: string;
  xMin: number;
  xMax: number;
  laneMin: number;
  laneMax: number;
  kind: 'counter' | 'table' | 'cabinet' | 'vendor_cart' | 'prop';
  /** Tọa độ lane dùng để sắp độ sâu Y-sort (cạnh dưới của đồ đạc) */
  sortLane: number;
}

export interface WalkableBounds {
  minX: number;
  maxX: number;
  minLane: number;
  maxLane: number;
}

export const PLAYER_HALF_X = 18;
export const PLAYER_HALF_LANE = 0.04;

/**
 * A4 (bổ sung mặt đường/vỉa hè):
 * - Nội thất: trừ dải tường phía sau (`minLane = 0.22..0.92`).
 * - Phố ngoài trời: tách riêng 2 vùng rõ rệt:
 *   - Người đi bộ (`!mountedVehicle`): đi trên vỉa hè (`lane 0.10..0.46`), không lấn mặt đường nhựa.
 *   - Xe cộ (`mountedVehicle`): chạy trên mặt đường nhựa 2 làn (`lane 0.48..0.93`, đổi làn & vượt tự do).
 */
export function getSceneWalkableBounds(scene: WorldSceneDef, mountedVehicle = false): WalkableBounds {
  if (scene.kind === 'interior') {
    return {
      minX: 60,
      maxX: Math.max(120, scene.width - 60),
      minLane: 0.22,
      maxLane: 0.92,
    };
  }
  if (mountedVehicle) {
    return {
      minX: 48,
      maxX: Math.max(120, scene.width - 48),
      minLane: 0.48,
      maxLane: 0.93,
    };
  }
  return {
    minX: 48,
    maxX: Math.max(120, scene.width - 48),
    minLane: 0.1,
    maxLane: 0.46,
  };
}

/** Danh sách đồ nội thất phụ (bàn ghế giữa phòng, bệ thờ, bàn đọc sách...) theo từng phòng */
const EXTRA_INTERIOR_COLLIDERS: Partial<Record<string, Omit<WorldCollider, 'sortLane'>[]>> = {
  int_shop_realestate: [
    // Bàn tiếp khách giữa sàn trong Tiệm Địa Ốc
    { id: 're-table-center', xMin: 470, xMax: 590, laneMin: 0.64, laneMax: 0.78, kind: 'table' },
    // Kệ sa bàn / tủ hồ sơ sát tường trái & phải
    { id: 're-shelf-left', xMin: 430, xMax: 560, laneMin: 0.16, laneMax: 0.30, kind: 'cabinet' },
    { id: 're-shelf-right', xMin: 1090, xMax: 1220, laneMin: 0.16, laneMax: 0.30, kind: 'cabinet' },
  ],
  int_shop_furniture: [
    { id: 'furn-table-1', xMin: 560, xMax: 680, laneMin: 0.62, laneMax: 0.76, kind: 'table' },
    { id: 'furn-table-2', xMin: 940, xMax: 1060, laneMin: 0.62, laneMax: 0.76, kind: 'table' },
  ],
  int_shop_pet: [
    { id: 'pet-play-table', xMin: 560, xMax: 680, laneMin: 0.64, laneMax: 0.78, kind: 'table' },
  ],
  int_boba: [
    { id: 'boba-table-1', xMin: 400, xMax: 510, laneMin: 0.60, laneMax: 0.74, kind: 'table' },
    { id: 'boba-table-2', xMin: 740, xMax: 850, laneMin: 0.60, laneMax: 0.74, kind: 'table' },
    { id: 'boba-table-3', xMin: 1020, xMax: 1130, laneMin: 0.60, laneMax: 0.74, kind: 'table' },
  ],
  int_library: [
    { id: 'lib-desk-1', xMin: 450, xMax: 610, laneMin: 0.58, laneMax: 0.72, kind: 'table' },
    { id: 'lib-desk-2', xMin: 820, xMax: 980, laneMin: 0.58, laneMax: 0.72, kind: 'table' },
  ],
  int_school: [
    { id: 'school-desk-1', xMin: 460, xMax: 620, laneMin: 0.58, laneMax: 0.72, kind: 'table' },
    { id: 'school-desk-2', xMin: 860, xMax: 1020, laneMin: 0.58, laneMax: 0.72, kind: 'table' },
  ],
  int_cathedral: [
    { id: 'cath-pew-left', xMin: 360, xMax: 560, laneMin: 0.56, laneMax: 0.70, kind: 'table' },
    { id: 'cath-pew-right', xMin: 920, xMax: 1120, laneMin: 0.56, laneMax: 0.70, kind: 'table' },
  ],
  int_temple: [
    { id: 'temple-incense', xMin: 670, xMax: 810, laneMin: 0.44, laneMax: 0.56, kind: 'prop' },
  ],
};

/** Sinh danh sách hộp va chạm rắn cho cảnh hiện tại (quầy tương tác, đồ nội thất, xe hàng rong). */
export function buildSceneColliders(scene: WorldSceneDef): WorldCollider[] {
  const out: WorldCollider[] = [];

  if (scene.kind === 'interior') {
    // Mỗi trạm trong nội thất đặt hộp va chạm của thân quầy NGAY PHÍA SAU điểm đứng tương tác `st.yLane`
    // để người chơi đứng trước quầy bấm E tự nhiên nhưng không đi xuyên qua quầy!
    for (const st of scene.stations) {
      const halfW = st.showcaseVehicleId ? 66 : 52;
      const laneMax = Math.max(0.24, Math.min(0.82, st.yLane - 0.05));
      const laneMin = Math.max(0.14, laneMax - 0.14);
      out.push({
        id: `st-col-${st.id}`,
        xMin: st.x - halfW,
        xMax: st.x + halfW,
        laneMin,
        laneMax,
        kind: 'counter',
        sortLane: laneMax,
      });
    }

    const extras = EXTRA_INTERIOR_COLLIDERS[scene.id] ?? [];
    for (const ex of extras) {
      out.push({ ...ex, sortLane: ex.laneMax });
    }
  } else {
    // Ngoài phố: xe hàng rong, sạp chợ đêm, vòng quay có hộp va chạm rắn đặt phía sau điểm mua
    const solidStreetActions = new Set([
      'open_street_vendor',
      'open_food_stall',
      'open_night_fashion_bargain',
      'open_lucky_wheel',
    ]);
    for (const st of scene.stations) {
      if (!solidStreetActions.has(st.action)) continue;
      const laneMax = Math.max(0.14, Math.min(0.84, st.yLane - 0.05));
      const laneMin = Math.max(0.06, laneMax - 0.13);
      out.push({
        id: `vendor-col-${st.id}`,
        xMin: st.x - 46,
        xMax: st.x + 46,
        laneMin,
        laneMax,
        kind: 'vendor_cart',
        sortLane: laneMax,
      });
    }
  }

  return out;
}

function overlaps(
  x: number,
  lane: number,
  c: WorldCollider,
  halfX = PLAYER_HALF_X,
  halfLane = PLAYER_HALF_LANE,
): boolean {
  return (
    x + halfX > c.xMin &&
    x - halfX < c.xMax &&
    lane + halfLane > c.laneMin &&
    lane - halfLane < c.laneMax
  );
}

/**
 * Giải quyết di chuyển từ (prevX, prevLane) → (targetX, targetLane) với va chạm AABB tách trục:
 * - Chạm cạnh ngang → giữ nguyên trục bị chặn, trượt tự do theo trục còn lại.
 * - Dùng chung cho bàn phím, joystick 360° và chạm-để-đi.
 */
export function resolveMovementWithCollision(
  prevX: number,
  prevLane: number,
  targetX: number,
  targetLane: number,
  bounds: WalkableBounds,
  colliders: readonly WorldCollider[],
  ignoreObstacles = false,
): { x: number; lane: number; blockedX: boolean; blockedLane: boolean } {
  let x = Math.max(bounds.minX, Math.min(bounds.maxX, targetX));
  let lane = Math.max(bounds.minLane, Math.min(bounds.maxLane, targetLane));
  let blockedX = x !== targetX;
  let blockedLane = lane !== targetLane;

  if (ignoreObstacles || colliders.length === 0) {
    return { x, lane, blockedX, blockedLane };
  }

  // Bước 1: Giải quyết trục X (giữ prevLane)
  const clampedPrevLane = Math.max(bounds.minLane, Math.min(bounds.maxLane, prevLane));
  for (const c of colliders) {
    if (overlaps(x, clampedPrevLane, c)) {
      blockedX = true;
      if (targetX > prevX) {
        x = Math.min(x, c.xMin - PLAYER_HALF_X);
      } else if (targetX < prevX) {
        x = Math.max(x, c.xMax + PLAYER_HALF_X);
      } else {
        x = prevX;
      }
    }
  }

  // Bước 2: Giải quyết trục Lane/Y (dùng x đã an toàn)
  for (const c of colliders) {
    if (overlaps(x, lane, c)) {
      blockedLane = true;
      if (targetLane > prevLane) {
        lane = Math.min(lane, c.laneMin - PLAYER_HALF_LANE);
      } else if (targetLane < prevLane) {
        lane = Math.max(lane, c.laneMax + PLAYER_HALF_LANE);
      } else {
        lane = prevLane;
      }
    }
  }

  x = Math.max(bounds.minX, Math.min(bounds.maxX, x));
  lane = Math.max(bounds.minLane, Math.min(bounds.maxLane, lane));
  return { x, lane, blockedX, blockedLane };
}
