/**
 * Hệ thống sở hữu Phương Tiện 2D bền vững (A1 — Gói Fix 04/12/2026).
 * - Tài khoản mới mặc định chưa sở hữu xe nào (`ownedIds = []`).
 * - Chỉ lái được xe đã mua (hoặc mở khóa hợp lệ như Phi Kiếm Trạng Nguyên).
 * - Lưu bền theo tài khoản (`uid` hoặc `'guest'`) trong `localStorage` để đăng xuất/đăng nhập lại không mất xe.
 */
import { WORLD_VEHICLE_BY_ID, type WorldVehicleSpec } from './vehicles2d';

const STORAGE_PREFIX = 'yubao-world2d-owned-vehicles-v1';

export interface VehicleOwnershipState {
  ownedIds: string[];
  activeVehicleId: string | null;
  paintColors: Record<string, string>;
}

function storageKeyForAccount(accountId?: string | null): string {
  const clean = (accountId ?? '').trim();
  return clean ? `${STORAGE_PREFIX}:${clean}` : `${STORAGE_PREFIX}:guest`;
}

export function loadVehicleOwnership(accountId?: string | null): VehicleOwnershipState {
  try {
    const raw = localStorage.getItem(storageKeyForAccount(accountId));
    if (!raw) return { ownedIds: [], activeVehicleId: null, paintColors: {} };
    const parsed = JSON.parse(raw) as Partial<VehicleOwnershipState>;
    const ownedIds = Array.isArray(parsed.ownedIds)
      ? Array.from(new Set(parsed.ownedIds.filter((id) => typeof id === 'string' && WORLD_VEHICLE_BY_ID.has(id))))
      : [];
    const activeVehicleId =
      typeof parsed.activeVehicleId === 'string' && ownedIds.includes(parsed.activeVehicleId)
        ? parsed.activeVehicleId
        : (ownedIds[0] ?? null);
    const paintColors: Record<string, string> = {};
    if (parsed.paintColors && typeof parsed.paintColors === 'object') {
      for (const [k, v] of Object.entries(parsed.paintColors)) {
        if (WORLD_VEHICLE_BY_ID.has(k) && typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v)) {
          paintColors[k] = v;
        }
      }
    }
    return { ownedIds, activeVehicleId, paintColors };
  } catch {
    return { ownedIds: [], activeVehicleId: null, paintColors: {} };
  }
}

export function saveVehicleOwnership(state: VehicleOwnershipState, accountId?: string | null): void {
  try {
    const cleanOwned = Array.from(new Set(state.ownedIds.filter((id) => WORLD_VEHICLE_BY_ID.has(id))));
    const active = state.activeVehicleId && cleanOwned.includes(state.activeVehicleId)
      ? state.activeVehicleId
      : (cleanOwned[0] ?? null);
    const payload: VehicleOwnershipState = {
      ownedIds: cleanOwned,
      activeVehicleId: active,
      paintColors: state.paintColors,
    };
    localStorage.setItem(storageKeyForAccount(accountId), JSON.stringify(payload));
  } catch {
    // Bỏ qua khi storage bị chặn
  }
}

export function isVehicleOwned(state: VehicleOwnershipState, vehicleId: string): boolean {
  return state.ownedIds.includes(vehicleId);
}

export interface VehiclePurchaseWalletOps {
  spendXu: (amount: number) => Promise<{ ok: boolean; error?: string }>;
  spendJade: (amount: number, opts: { allowLocked: boolean }) => Promise<{ ok: boolean; error?: string }>;
  isTrangNguyenRank?: boolean;
}

export interface VehiclePurchaseResult {
  ok: boolean;
  alreadyOwned?: boolean;
  nextState: VehicleOwnershipState;
  error?: string;
  vehicle?: WorldVehicleSpec;
}

/**
 * Mua xe tại Showroom Gara (A1):
 * - Xe Xu → trừ Xu thật qua `spendXu`.
 * - Xe Ngọc thường → trừ Ngọc (ưu tiên Ngọc Khóa, thiếu bù Ngọc nạp).
 * - Xe Huyền Thoại (Siêu Xe · Trực Thăng · Phi Kiếm) → CHỈ trừ Ngọc nạp (`allowLocked: false`);
 *   riêng Phi Kiếm được mở miễn phí nếu người chơi đã đạt Học vị Trạng Nguyên.
 */
export async function purchaseVehicleFromShowroom(
  state: VehicleOwnershipState,
  vehicleId: string,
  wallet: VehiclePurchaseWalletOps,
  accountId?: string | null,
): Promise<VehiclePurchaseResult> {
  const spec = WORLD_VEHICLE_BY_ID.get(vehicleId);
  if (!spec) {
    return { ok: false, nextState: state, error: 'Mẫu xe không tồn tại trong Showroom.' };
  }
  if (state.ownedIds.includes(vehicleId)) {
    return { ok: true, alreadyOwned: true, nextState: state, vehicle: spec };
  }

  // Phi Kiếm: mở miễn phí nếu đạt Học vị Trạng Nguyên, ngược lại mua bằng Ngọc nạp
  const freeByRank = Boolean(spec.unlockRankTitle && wallet.isTrangNguyenRank);

  if (!freeByRank) {
    if (spec.currency === 'xu') {
      const res = await wallet.spendXu(spec.price);
      if (!res.ok) {
        return {
          ok: false,
          nextState: state,
          error: res.error ?? `Chưa đủ ${spec.price.toLocaleString('vi-VN')} Xu để mua ${spec.nameVi}!`,
        };
      }
    } else if (spec.currency === 'jade') {
      const res = await wallet.spendJade(spec.price, { allowLocked: true });
      if (!res.ok) {
        return {
          ok: false,
          nextState: state,
          error: res.error ?? `Chưa đủ ${spec.price.toLocaleString('vi-VN')} Ngọc để mua ${spec.nameVi}!`,
        };
      }
    } else {
      // Huyền Thoại: CHỈ dùng Ngọc nạp (`allowLocked: false`)
      const res = await wallet.spendJade(spec.price, { allowLocked: false });
      if (!res.ok) {
        return {
          ok: false,
          nextState: state,
          error:
            res.error ??
            `${spec.nameVi} là xe Huyền Thoại — chỉ mua bằng ${spec.price.toLocaleString('vi-VN')} Ngọc nạp (không dùng Ngọc Khóa)!`,
        };
      }
    }
  }

  const nextState: VehicleOwnershipState = {
    ownedIds: [...state.ownedIds, spec.id],
    activeVehicleId: spec.id,
    paintColors: { ...state.paintColors },
  };
  saveVehicleOwnership(nextState, accountId);
  return { ok: true, nextState, vehicle: spec };
}

export function formatVehiclePriceBadge(v: WorldVehicleSpec): string {
  if (v.currency === 'xu') return `${v.price.toLocaleString('vi-VN')} Xu`;
  if (v.currency === 'jade') return `${v.price.toLocaleString('vi-VN')} Ngọc`;
  if (v.unlockRankTitle) return `${v.price.toLocaleString('vi-VN')} Ngọc nạp · hoặc ${v.unlockRankTitle}`;
  return `${v.price.toLocaleString('vi-VN')} Ngọc nạp`;
}
