/**
 * Quản lý trạng thái Nhà Riêng & Nội Thất (đặt lưới 4 hướng · 3 lớp bề mặt · Kho Nội Thất ·
 * Điểm Nhà · Huy hiệu Bộ sưu tập · Bể cá Sổ Cá · Thăm nhà bạn bè & thả tim).
 */

import { scopedWorldKey } from '../services/accountSlots';
import {
  checkFurnitureEligibility,
  FURNITURE_BY_ID,
  getFurnitureSellRefundXu,
  normalizeHouseId,
  SURFACE_PACK_BY_ID,
  THEME_LABELS,
  WORLD_HOUSE_BY_ID,
  type FurnitureCatalogItem,
  type HouseStyleId,
  type RoomDef,
  type SurfaceLayer,
  type ThemeId,
  type WorldHouseSpec,
} from './housingCatalog';

export interface PlacedFurnitureItem {
  uid: string;
  itemId: string;
  col: number;
  row: number;
  /** 0 = 0°, 1 = 90°, 2 = 180°, 3 = 270° */
  rot: 0 | 1 | 2 | 3;
  isDefault?: boolean;
}

export interface RoomSurfaceAssignment {
  wallpaper?: string;
  floor?: string;
  ceiling?: string;
}

export interface HouseLayoutState {
  /** Bản đồ roomId -> danh sách đồ đã đặt */
  rooms: Record<string, PlacedFurnitureItem[]>;
  /** Bản đồ roomId -> bộ bề mặt 3 lớp đã ốp */
  surfaces: Record<string, RoomSurfaceAssignment>;
  /** Danh sách fishId từ Sổ Cá đang thả trong Bể Cá Lớn (tối đa 8 con) */
  aquariumFishIds: string[];
}

export interface InventoryFurnitureEntry {
  uid: string;
  itemId: string;
  isDefault?: boolean;
}

export interface HousingSaveData {
  version: 2;
  activeHouseId: HouseStyleId;
  ownedHouses: HouseStyleId[];
  /** Kho Nội Thất (không giới hạn số món) */
  inventory: InventoryFurnitureEntry[];
  /** Kho gói bề mặt 3 lớp theo surfacePackId -> số lượng phòng còn lại chưa ốp (hoặc tổng đã mua) */
  ownedSurfacePacks: Record<string, number>;
  /** Layout từng ngôi nhà đã sở hữu */
  layouts: Partial<Record<HouseStyleId, HouseLayoutState>>;
  /** Số tim nhận được từ bạn bè ghé thăm */
  heartsReceived: number;
  /** Danh sách bạn bè đã thả tim (chống spam tim trùng trong phiên) */
  heartedFriendIds: string[];
}

export interface FriendHouseShowcase {
  friendId: string;
  name: string;
  streak: number;
  houseId: HouseStyleId;
  homeScore: number;
  hearts: number;
  themeBadge?: string;
  taglineVi: string;
  aquariumFishIds: string[];
}

const HOUSING_STORAGE_KEY = 'yubao-world2d-housing-v2';

let uidSeq = 1;
export function nextHousingUid(prefix = 'furn'): string {
  uidSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidSeq.toString(36)}`;
}

export function buildDefaultHouseLayout(houseId: HouseStyleId): HouseLayoutState {
  const house = WORLD_HOUSE_BY_ID.get(houseId) ?? WORLD_HOUSE_BY_ID.get('leu_tranh_nho')!;
  const rooms: Record<string, PlacedFurnitureItem[]> = {};
  const surfaces: Record<string, RoomSurfaceAssignment> = {};
  const defaultSurfId = `surf_${house.themeId}`;

  for (const r of house.rooms) {
    rooms[r.id] = [];
    surfaces[r.id] = {
      wallpaper: defaultSurfId,
      floor: defaultSurfId,
      ceiling: defaultSurfId,
    };
  }

  house.defaultFurniture.forEach((d, idx) => {
    if (!rooms[d.roomId]) rooms[d.roomId] = [];
    rooms[d.roomId].push({
      uid: `def_${house.id}_${d.roomId}_${idx}`,
      itemId: d.itemId,
      col: d.col,
      row: d.row,
      rot: d.rot,
      isDefault: true,
    });
  });

  return {
    rooms,
    surfaces,
    aquariumFishIds: [],
  };
}

export function createDefaultHousingState(): HousingSaveData {
  return {
    version: 2,
    activeHouseId: 'leu_tranh_nho',
    ownedHouses: ['leu_tranh_nho'],
    inventory: [],
    ownedSurfacePacks: { surf_go_am: 1 },
    layouts: {
      leu_tranh_nho: buildDefaultHouseLayout('leu_tranh_nho'),
    },
    heartsReceived: 12,
    heartedFriendIds: [],
  };
}

export function normalizeHousingState(raw?: Partial<HousingSaveData> | null): HousingSaveData {
  const base = createDefaultHousingState();
  if (!raw || typeof raw !== 'object') return base;

  const ownedSet = new Set<HouseStyleId>(['leu_tranh_nho']);
  if (Array.isArray(raw.ownedHouses)) {
    for (const h of raw.ownedHouses) {
      const id = normalizeHouseId(h);
      ownedSet.add(id);
    }
  }
  const activeHouseId = normalizeHouseId(raw.activeHouseId);
  ownedSet.add(activeHouseId);

  const layouts: Partial<Record<HouseStyleId, HouseLayoutState>> = {};
  for (const hId of ownedSet) {
    const existing = raw.layouts?.[hId];
    if (existing && typeof existing === 'object' && existing.rooms) {
      const def = buildDefaultHouseLayout(hId);
      layouts[hId] = {
        rooms: { ...def.rooms, ...existing.rooms },
        surfaces: { ...def.surfaces, ...(existing.surfaces ?? {}) },
        aquariumFishIds: Array.isArray(existing.aquariumFishIds) ? existing.aquariumFishIds.slice(0, 8) : [],
      };
    } else {
      layouts[hId] = buildDefaultHouseLayout(hId);
    }
  }

  return {
    version: 2,
    activeHouseId,
    ownedHouses: Array.from(ownedSet),
    inventory: Array.isArray(raw.inventory)
      ? raw.inventory.filter((e) => e && typeof e.itemId === 'string' && FURNITURE_BY_ID.has(e.itemId))
      : [],
    ownedSurfacePacks:
      raw.ownedSurfacePacks && typeof raw.ownedSurfacePacks === 'object'
        ? { surf_go_am: 1, ...raw.ownedSurfacePacks }
        : { surf_go_am: 1 },
    layouts,
    heartsReceived: Math.max(0, Math.floor(Number(raw.heartsReceived) || 0)),
    heartedFriendIds: Array.isArray(raw.heartedFriendIds) ? raw.heartedFriendIds : [],
  };
}

export function loadHousingState(): HousingSaveData {
  try {
    const raw = localStorage.getItem(scopedWorldKey(HOUSING_STORAGE_KEY));
    if (!raw) return createDefaultHousingState();
    return normalizeHousingState(JSON.parse(raw) as Partial<HousingSaveData>);
  } catch {
    return createDefaultHousingState();
  }
}

export function saveHousingState(state: HousingSaveData): void {
  try {
    localStorage.setItem(scopedWorldKey(HOUSING_STORAGE_KEY), JSON.stringify(state));
  } catch {
    // Bỏ qua khi storage bị hạn chế
  }
}

export function getActiveHouseSpec(state: HousingSaveData): WorldHouseSpec {
  return WORLD_HOUSE_BY_ID.get(state.activeHouseId) ?? WORLD_HOUSE_BY_ID.get('leu_tranh_nho')!;
}

export function getHouseLayout(state: HousingSaveData, houseId = state.activeHouseId): HouseLayoutState {
  if (!state.layouts[houseId]) {
    state.layouts[houseId] = buildDefaultHouseLayout(houseId);
  }
  return state.layouts[houseId]!;
}

/** Đếm số máy lạnh đang đặt + đang sở hữu cho nhà hiện tại để kiểm tra trần máy lạnh. */
export function countPlacedAcInHouse(state: HousingSaveData, houseId = state.activeHouseId): number {
  const layout = getHouseLayout(state, houseId);
  let count = 0;
  for (const list of Object.values(layout.rooms)) {
    for (const p of list) {
      const spec = FURNITURE_BY_ID.get(p.itemId);
      if (spec?.requirement === 'ac_slot') count += 1;
    }
  }
  return count;
}

/** Kích thước chiếm ô lưới sau khi xoay 4 hướng (0/180 giữ nguyên W×H; 90/270 đảo thành H×W). */
export function getRotatedFootprint(
  item: Pick<FurnitureCatalogItem, 'widthCells' | 'heightCells'>,
  rot: 0 | 1 | 2 | 3,
): { w: number; h: number } {
  if (rot === 1 || rot === 3) {
    return { w: item.heightCells, h: item.widthCells };
  }
  return { w: item.widthCells, h: item.heightCells };
}

/** Kiểm tra có thể đặt 1 món nội thất vào vị trí (col, row, rot) trong phòng hay không. */
export function canPlaceFurnitureInRoom(
  house: WorldHouseSpec,
  room: RoomDef,
  existing: PlacedFurnitureItem[],
  item: FurnitureCatalogItem,
  col: number,
  row: number,
  rot: 0 | 1 | 2 | 3,
  placedAcInHouse: number,
  ignoreUid?: string,
): { ok: boolean; reasonVi?: string } {
  const elig = checkFurnitureEligibility(house, item, placedAcInHouse);
  if (!elig.allowed) {
    return { ok: false, reasonVi: elig.reasonVi };
  }
  if (!item.allowedRooms.includes(room.kind)) {
    return {
      ok: false,
      reasonVi: `${item.nameVi} không phù hợp đặt ở ${room.nameVi}.`,
    };
  }
  const { w, h } = getRotatedFootprint(item, rot);
  if (col < 0 || row < 0 || col + w > room.cols || row + h > room.rows) {
    return { ok: false, reasonVi: 'Vị trí nằm ngoài lưới phòng.' };
  }
  // Thảm trải sàn không chặn các đồ khác đặt đè lên
  const isRug = item.spriteKind === 'rug';
  if (!isRug) {
    for (const other of existing) {
      if (ignoreUid && other.uid === ignoreUid) continue;
      const otherSpec = FURNITURE_BY_ID.get(other.itemId);
      if (!otherSpec || otherSpec.spriteKind === 'rug') continue;
      const ofp = getRotatedFootprint(otherSpec, other.rot);
      const overlap =
        col < other.col + ofp.w &&
        col + w > other.col &&
        row < other.row + ofp.h &&
        row + h > other.row;
      if (overlap) {
        return { ok: false, reasonVi: `Bị chồng lên ${otherSpec.nameVi}.` };
      }
    }
  }
  return { ok: true };
}

/** Đặt món đồ từ Kho Nội Thất vào lưới phòng. */
export function placeInventoryItem(
  state: HousingSaveData,
  roomId: string,
  inventoryUid: string,
  col: number,
  row: number,
  rot: 0 | 1 | 2 | 3,
): { ok: boolean; errorVi?: string } {
  const idx = state.inventory.findIndex((i) => i.uid === inventoryUid);
  if (idx < 0) return { ok: false, errorVi: 'Không tìm thấy món đồ trong Kho Nội Thất.' };
  const entry = state.inventory[idx];
  const item = FURNITURE_BY_ID.get(entry.itemId);
  if (!item) return { ok: false, errorVi: 'Món nội thất không hợp lệ.' };

  const house = getActiveHouseSpec(state);
  const room = house.rooms.find((r) => r.id === roomId);
  if (!room) return { ok: false, errorVi: 'Phòng không tồn tại trong nhà hiện tại.' };

  const layout = getHouseLayout(state);
  const list = layout.rooms[roomId] ?? (layout.rooms[roomId] = []);
  const acCount = countPlacedAcInHouse(state);
  const check = canPlaceFurnitureInRoom(house, room, list, item, col, row, rot, acCount);
  if (!check.ok) return { ok: false, errorVi: check.reasonVi };

  state.inventory.splice(idx, 1);
  list.push({
    uid: entry.uid,
    itemId: entry.itemId,
    col,
    row,
    rot,
    isDefault: entry.isDefault,
  });
  return { ok: true };
}

/** Cất 1 món đã đặt về Kho Nội Thất. */
export function storePlacedItemToInventory(
  state: HousingSaveData,
  roomId: string,
  placedUid: string,
): { ok: boolean; errorVi?: string } {
  const layout = getHouseLayout(state);
  const list = layout.rooms[roomId];
  if (!list) return { ok: false, errorVi: 'Không tìm thấy phòng.' };
  const idx = list.findIndex((p) => p.uid === placedUid);
  if (idx < 0) return { ok: false, errorVi: 'Không tìm thấy món đồ đang đặt.' };
  const [removed] = list.splice(idx, 1);
  state.inventory.push({
    uid: removed.uid,
    itemId: removed.itemId,
    isDefault: removed.isDefault,
  });
  return { ok: true };
}

/** Xoay 1 món đã đặt thêm 90° (4 hướng). */
export function rotatePlacedItem(
  state: HousingSaveData,
  roomId: string,
  placedUid: string,
): { ok: boolean; rot?: 0 | 1 | 2 | 3; errorVi?: string } {
  const house = getActiveHouseSpec(state);
  const room = house.rooms.find((r) => r.id === roomId);
  if (!room) return { ok: false, errorVi: 'Phòng không tồn tại.' };
  const layout = getHouseLayout(state);
  const list = layout.rooms[roomId] ?? [];
  const target = list.find((p) => p.uid === placedUid);
  if (!target) return { ok: false, errorVi: 'Không tìm thấy món đồ.' };
  const item = FURNITURE_BY_ID.get(target.itemId);
  if (!item) return { ok: false, errorVi: 'Dữ liệu đồ lỗi.' };

  const nextRot = ((target.rot + 1) % 4) as 0 | 1 | 2 | 3;
  // Khi xoay chính món đó, không tự tính thêm 1 AC slot mới
  const acCount = countPlacedAcInHouse(state) - (item.requirement === 'ac_slot' ? 1 : 0);
  const check = canPlaceFurnitureInRoom(house, room, list, item, target.col, target.row, nextRot, acCount, target.uid);
  if (!check.ok) return { ok: false, errorVi: check.reasonVi };

  target.rot = nextRot;
  return { ok: true, rot: nextRot };
}

/** Ốp 1 lớp bề mặt (giấy dán tường / gạch sàn / trần) từ gói đã sở hữu cho 1 phòng. */
export function applySurfaceToRoom(
  state: HousingSaveData,
  roomId: string,
  layer: SurfaceLayer,
  surfacePackId: string,
): { ok: boolean; errorVi?: string } {
  if (!SURFACE_PACK_BY_ID.has(surfacePackId)) {
    return { ok: false, errorVi: 'Gói bề mặt không tồn tại.' };
  }
  const owned = state.ownedSurfacePacks[surfacePackId] ?? 0;
  const layout = getHouseLayout(state);
  const house = getActiveHouseSpec(state);
  const defaultSurfId = `surf_${house.themeId}`;

  // Đếm số phòng đang dùng gói bề mặt này ở lớp đang chọn (mỗi gói dùng cho 1 phòng)
  let usedRooms = 0;
  for (const [rId, surf] of Object.entries(layout.surfaces)) {
    if (rId === roomId) continue;
    if (surf.wallpaper === surfacePackId || surf.floor === surfacePackId || surf.ceiling === surfacePackId) {
      usedRooms += 1;
    }
  }
  const isFreeDefault = surfacePackId === defaultSurfId;
  if (!isFreeDefault && owned <= usedRooms) {
    return {
      ok: false,
      errorVi: `Bạn cần mua thêm gói bề mặt này tại Tiệm Nội Thất (1 bộ dùng cho 1 phòng, đang dùng ${usedRooms}/${owned} phòng).`,
    };
  }

  if (!layout.surfaces[roomId]) layout.surfaces[roomId] = {};
  layout.surfaces[roomId][layer] = surfacePackId;
  return { ok: true };
}

/** Bán lại đồ mua thêm trong Kho Nội Thất (50% giá Xu; chặn đồ mặc định & đồ Ngọc). */
export function sellInventoryFurniture(
  state: HousingSaveData,
  inventoryUid: string,
): { ok: boolean; refundXu: number; errorVi?: string } {
  const idx = state.inventory.findIndex((e) => e.uid === inventoryUid);
  if (idx < 0) return { ok: false, refundXu: 0, errorVi: 'Không tìm thấy món đồ trong Kho.' };
  const entry = state.inventory[idx];
  const item = FURNITURE_BY_ID.get(entry.itemId);
  if (!item) return { ok: false, refundXu: 0, errorVi: 'Món nội thất không hợp lệ.' };

  const rule = getFurnitureSellRefundXu(item, Boolean(entry.isDefault));
  if (!rule.canSell) {
    return { ok: false, refundXu: 0, errorVi: rule.reasonVi };
  }
  state.inventory.splice(idx, 1);
  return { ok: true, refundXu: rule.refundXu };
}

export interface HomeScoreReport {
  totalScore: number;
  baseHouseScore: number;
  furnitureScore: number;
  surfaceScore: number;
  themeBonusScore: number;
  completedThemes: { themeId: ThemeId; badgeVi: string; roomNameVi: string }[];
  rankBadgeVi: string;
}

/**
 * Tính Điểm Nhà (Phần C mục 5 & 6):
 * - Tổng điểm nhà đang ở + điểm nội thất đã đặt + điểm 3 lớp bề mặt + thưởng hoàn thiện bộ chủ đề 1 phòng (+150).
 */
export function computeHomeScore(state: HousingSaveData, houseId = state.activeHouseId): HomeScoreReport {
  const house = WORLD_HOUSE_BY_ID.get(houseId) ?? WORLD_HOUSE_BY_ID.get('leu_tranh_nho')!;
  const layout = getHouseLayout(state, houseId);

  let furnitureScore = 0;
  let surfaceScore = 0;
  let themeBonusScore = 0;
  const completedThemes: { themeId: ThemeId; badgeVi: string; roomNameVi: string }[] = [];

  for (const room of house.rooms) {
    const items = layout.rooms[room.id] ?? [];
    const surf = layout.surfaces[room.id] ?? {};
    const themeCounts = new Map<ThemeId, number>();

    for (const p of items) {
      const spec = FURNITURE_BY_ID.get(p.itemId);
      if (!spec) continue;
      furnitureScore += spec.score;
      themeCounts.set(spec.themeId, (themeCounts.get(spec.themeId) ?? 0) + 1);
    }

    const wp = surf.wallpaper ? SURFACE_PACK_BY_ID.get(surf.wallpaper) : undefined;
    const fl = surf.floor ? SURFACE_PACK_BY_ID.get(surf.floor) : undefined;
    const cl = surf.ceiling ? SURFACE_PACK_BY_ID.get(surf.ceiling) : undefined;
    if (wp) surfaceScore += Math.round(wp.score * 0.4);
    if (fl) surfaceScore += Math.round(fl.score * 0.4);
    if (cl) surfaceScore += Math.round(cl.score * 0.2);

    // Đủ bộ chủ đề 1 phòng: cả 3 lớp bề mặt cùng 1 chủ đề + tối thiểu 3 món nội thất cùng chủ đề
    if (wp && fl && cl && wp.themeId === fl.themeId && fl.themeId === cl.themeId) {
      const countSame = themeCounts.get(wp.themeId) ?? 0;
      if (countSame >= 3) {
        themeBonusScore += 150;
        completedThemes.push({
          themeId: wp.themeId,
          badgeVi: THEME_LABELS[wp.themeId].badgeVi,
          roomNameVi: room.nameVi,
        });
      }
    }
  }

  const totalScore = house.baseScore + furnitureScore + surfaceScore + themeBonusScore;
  const rankBadgeVi =
    totalScore >= 2200
      ? '👑 Kiến Trúc Sư Hoàng Gia'
      : totalScore >= 1300
        ? '💎 Chủ Biệt Thự Danh Tiếng'
        : totalScore >= 650
          ? '🏡 Nhà Trang Trí Tài Hoa'
          : totalScore >= 250
            ? '🌿 Tổ Ấm Khang Trang'
            : '🏠 Người Mới Lập Nghiệp';

  return {
    totalScore,
    baseHouseScore: house.baseScore,
    furnitureScore,
    surfaceScore,
    themeBonusScore,
    completedThemes,
    rankBadgeVi,
  };
}

/** Danh sách nhà mẫu của bạn bè/cư dân Hồ Tây để ghé thăm & thả tim (danh vọng, 0 tài nguyên). */
export const SAMPLE_FRIEND_HOUSES: FriendHouseShowcase[] = [
  {
    friendId: 'friend_giahan',
    name: 'Gia Hân',
    streak: 90,
    houseId: 'lau_dai_ngoc',
    homeScore: 2540,
    hearts: 148,
    themeBadge: 'Bộ sưu tập Cổ Điển',
    taglineVi: 'Lâu Đài Ngọc 3 tầng có Thư phòng & Phòng nhạc cực đẹp!',
    aquariumFishIds: ['river_30', 'sea_49', 'sea_51'],
  },
  {
    friendId: 'friend_minhkhoi',
    name: 'Minh Khôi',
    streak: 42,
    houseId: 'biet_thu_bien',
    homeScore: 1780,
    hearts: 86,
    themeBadge: 'Bộ sưu tập Biển Xanh',
    taglineVi: 'Biệt Thự Biển có hồ bơi mini, đàn piano & bể cá 2m!',
    aquariumFishIds: ['sea_36', 'sea_37', 'sea_46'],
  },
  {
    friendId: 'friend_khanhvy',
    name: 'Khánh Vy',
    streak: 62,
    houseId: 'penthouse_ho_tay',
    homeScore: 1290,
    hearts: 64,
    themeBadge: 'Bộ sưu tập Hiện Đại',
    taglineVi: 'Penthouse view trọn Hồ Tây cùng bộ sofa kem tối giản.',
    aquariumFishIds: [],
  },
  {
    friendId: 'friend_annhien',
    name: 'An Nhiên',
    streak: 18,
    houseId: 'biet_thu_vuon',
    homeScore: 890,
    hearts: 39,
    themeBadge: 'Bộ sưu tập Gỗ Ấm',
    taglineVi: 'Biệt Thự Vườn 2 tầng có sân cây xanh và bể cá Koi!',
    aquariumFishIds: ['river_09', 'river_22', 'river_30'],
  },
];
