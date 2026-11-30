import { getDb } from './db';
import { exportBackupJson, importBackupJson } from './progressBackup';

/**
 * Mỗi tài khoản một bộ tiến độ riêng — ngay trên máy này.
 *
 * Dữ liệu đang chạy (4 kho cards/reviewLog/progress/settings) là của
 * "chủ hiện tại": khách (guest) hoặc uid đang đăng nhập. Khi đổi chủ,
 * toàn bộ dữ liệu hiện tại được cất vào "ngăn" của chủ cũ (kho slots
 * trong IndexedDB) và dữ liệu của chủ mới được nạp ra. Nhờ vậy hai
 * tài khoản dùng chung một máy không bao giờ lẫn dữ liệu của nhau,
 * và đăng xuất thì dữ liệu của tài khoản được cất đi an toàn.
 */

export const GUEST_OWNER = 'guest';
const OWNER_KEY = 'baobao-active-owner';

export function getActiveOwner(): string {
  try {
    return localStorage.getItem(OWNER_KEY) ?? GUEST_OWNER;
  } catch {
    return GUEST_OWNER;
  }
}

export function setActiveOwner(owner: string): void {
  try {
    localStorage.setItem(OWNER_KEY, owner);
  } catch {
    // localStorage không dùng được thì bỏ qua — chủ mặc định là khách
  }
}

/** Cất toàn bộ dữ liệu đang chạy vào ngăn của chủ `owner`. */
export async function saveSlot(owner: string): Promise<void> {
  const db = await getDb();
  const json = await exportBackupJson();
  await db.put('slots', { id: owner, json, updatedAt: new Date().toISOString() });
}

/** Nạp dữ liệu từ ngăn của `owner` ra dữ liệu đang chạy. false nếu chưa có ngăn. */
export async function loadSlot(owner: string): Promise<boolean> {
  const db = await getDb();
  const rec = await db.get('slots', owner);
  if (!rec) return false;
  const res = await importBackupJson(rec.json);
  return res.ok;
}

export async function hasSlot(owner: string): Promise<boolean> {
  const db = await getDb();
  const rec = await db.get('slots', owner);
  return rec !== undefined;
}

/** Xoá sạch dữ liệu đang chạy (app tự tạo lại dữ liệu mặc định khi cần). */
export async function clearLiveState(): Promise<void> {
  const empty = JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    stores: { cards: [], reviewLog: [], progress: [], settings: [] },
  });
  await importBackupJson(empty);
}

export type SignInPlan = 'keep' | 'load-slot' | 'load-cloud' | 'fresh';

/**
 * Quyết định khi `uid` đăng nhập trong lúc dữ liệu đang chạy thuộc về
 * `activeOwner`:
 * - keep: dữ liệu đang chạy đã là của uid, hoặc là của khách và đây là
 *   lần đăng nhập đầu — dữ liệu khách thành dữ liệu đầu của tài khoản.
 * - load-slot: uid đã có ngăn riêng trên máy này — nạp ngăn đó.
 * - load-cloud: uid chưa có ngăn nhưng đã có dữ liệu trên mây — bước
 *   đồng bộ ngay sau đó sẽ tải về.
 * - fresh: uid hoàn toàn mới trên máy này và dữ liệu đang chạy là của
 *   một tài khoản khác — bắt đầu trắng, tuyệt đối không lấy dữ liệu
 *   của tài khoản kia.
 */
export function planSignIn(
  activeOwner: string,
  uid: string,
  slotExists: boolean,
  cloudExists: boolean,
): SignInPlan {
  if (activeOwner === uid) return 'keep';
  if (slotExists) return 'load-slot';
  if (cloudExists) return 'load-cloud';
  if (activeOwner === GUEST_OWNER) return 'keep';
  return 'fresh';
}
