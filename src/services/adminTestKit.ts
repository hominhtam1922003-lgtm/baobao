/**
 * Bộ cấp quyền Admin Full Đồ — CHỈ DUY NHẤT 1 TÀI KHOẢN: `hominhtam19021991@gmail.com`.
 * - Tuyệt đối không bật cho khách (`Bạn mới`), không bật theo localhost, không bật theo tên nhân vật hay cờ localStorage.
 * - Tuyệt đối không chạy trong unit test (`MODE === 'test'`) để không ảnh hưởng kiểm thử kinh tế.
 */
import { FURNITURE_CATALOG, SURFACE_PACKS, WORLD_HOUSES, type HouseStyleId } from '../world2d/housingCatalog';
import { buildDefaultHouseLayout, nextHousingUid, saveHousingState, type HousingSaveData } from '../world2d/housingState';
import { WORLD_COSMETICS } from '../world2d/types';
import { saveVehicleOwnership, type VehicleOwnershipState } from '../world2d/vehicleOwnership';
import { WORLD_VEHICLES } from '../world2d/vehicles2d';

export const ADMIN_OWNER_EMAIL = 'hominhtam19021991@gmail.com';
const ADMIN_WALLET_FLOOR_XU = 999_999;
const ADMIN_WALLET_FLOOR_JADE_PAID = 99_999;
const ADMIN_WALLET_FLOOR_JADE_LOCKED = 99_999;

function isTestRunnerEnv(): boolean {
  try {
    const mode = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE;
    if (mode === 'test') return true;
  } catch {
    // ignore
  }
  return typeof window === 'undefined' || typeof location === 'undefined';
}

/** Kiểm tra thuần xem email có khớp DUY NHẤT tài khoản Admin chủ sở hữu hay không. */
export function isAdminOwnerEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === ADMIN_OWNER_EMAIL;
}

/** Xác định tài khoản hiện tại có phải tài khoản Admin duy nhất (`hominhtam19021991@gmail.com`) hay không. */
export function isAdminTestAccount(_learnerName?: string | null, email?: string | null): boolean {
  if (isTestRunnerEnv()) return false;
  return isAdminOwnerEmail(email);
}

export interface AdminKitAppliedResult {
  enabled: boolean;
  vehicleOwnership: VehicleOwnershipState;
  housingState: HousingSaveData;
  coins: number;
  jadePaid: number;
  jadeLocked: number;
}

/**
 * Cấp đầy đủ toàn bộ 14 phương tiện, toàn bộ trang phục/tóc/cánh/pet/hào quang/vệt xe,
 * toàn bộ 10 nhà + nội thất + bề mặt và ví Xu/Ngọc test CHỈ cho `hominhtam19021991@gmail.com`.
 */
export function applyAdminFullKit(params: {
  learnerName?: string;
  email?: string | null;
  accountUid?: string | null;
  ownedCosmetics: Set<string>;
  saveCosmetics: () => void;
  vehicleOwnership: VehicleOwnershipState;
  housingState: HousingSaveData;
  coins: number;
  jadePaid: number;
  jadeLocked: number;
}): AdminKitAppliedResult {
  if (!isAdminTestAccount(params.learnerName, params.email)) {
    return {
      enabled: false,
      vehicleOwnership: params.vehicleOwnership,
      housingState: params.housingState,
      coins: params.coins,
      jadePaid: params.jadePaid,
      jadeLocked: params.jadeLocked,
    };
  }

  // 1. Mở khóa toàn bộ trang phục, kiểu tóc, phụ kiện, 10 loài Pet, 6 đồ Pet, hào quang, vệt xe
  let cosmeticsChanged = false;
  for (const item of WORLD_COSMETICS) {
    const key = `${item.category}:${item.id}`;
    if (!params.ownedCosmetics.has(key)) {
      params.ownedCosmetics.add(key);
      cosmeticsChanged = true;
    }
  }
  if (cosmeticsChanged) {
    params.saveCosmetics();
  }

  // 2. Mở khóa đủ 14/14 phương tiện trong Showroom Gara
  const allVehicleIds = WORLD_VEHICLES.map((v) => v.id);
  const ownedVehSet = new Set(params.vehicleOwnership.ownedIds);
  const missingVeh = allVehicleIds.some((id) => !ownedVehSet.has(id));
  let nextVeh = params.vehicleOwnership;
  if (missingVeh || !nextVeh.activeVehicleId) {
    nextVeh = {
      ...nextVeh,
      ownedIds: allVehicleIds,
      activeVehicleId: nextVeh.activeVehicleId ?? 'xe-may',
    };
    saveVehicleOwnership(nextVeh, params.accountUid);
  }

  // 3. Mở khóa đủ 10 kiểu Nhà Riêng, toàn bộ gói bề mặt & toàn bộ mẫu Nội Thất
  let nextHousing = params.housingState;
  const allHouseIds = WORLD_HOUSES.map((h) => h.id as HouseStyleId);
  const ownedHouseSet = new Set(nextHousing.ownedHouses);
  const missingHouse = allHouseIds.some((id) => !ownedHouseSet.has(id));
  const invItemIds = new Set(nextHousing.inventory.map((e) => e.itemId));
  const missingFurn = FURNITURE_CATALOG.filter((f) => !invItemIds.has(f.id));
  const nextSurfaces = { ...nextHousing.ownedSurfacePacks };
  let missingSurf = false;
  for (const s of SURFACE_PACKS) {
    if ((nextSurfaces[s.id] ?? 0) < 5) {
      nextSurfaces[s.id] = 5;
      missingSurf = true;
    }
  }

  if (missingHouse || missingFurn.length > 0 || missingSurf) {
    const layouts = { ...nextHousing.layouts };
    for (const hid of allHouseIds) {
      if (!layouts[hid]) {
        layouts[hid] = buildDefaultHouseLayout(hid);
      }
    }
    const addedInv = missingFurn.map((f) => ({
      uid: nextHousingUid('adm'),
      itemId: f.id,
    }));
    nextHousing = {
      ...nextHousing,
      ownedHouses: allHouseIds,
      ownedSurfacePacks: nextSurfaces,
      inventory: [...nextHousing.inventory, ...addedInv],
      layouts,
    };
    saveHousingState(nextHousing);
  }

  return {
    enabled: true,
    vehicleOwnership: nextVeh,
    housingState: nextHousing,
    coins: Math.max(params.coins, ADMIN_WALLET_FLOOR_XU),
    jadePaid: Math.max(params.jadePaid, ADMIN_WALLET_FLOOR_JADE_PAID),
    jadeLocked: Math.max(params.jadeLocked, ADMIN_WALLET_FLOOR_JADE_LOCKED),
  };
}
