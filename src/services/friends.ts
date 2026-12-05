import { ensureProgress, ensureSettings } from './srsEngine';
import { getCloudFirestore, getCurrentCloudUser, type CloudUser } from './cloudSync';
import type { BaoWardrobe } from './db';
import { resolveWardrobe } from './shopCatalog';

/**
 * Kết bạn bằng Friend ID trên Firestore.
 *
 * Cấu trúc dữ liệu:
 * - friendIds/{uid}            → { friendId } — tra ngược uid → ID của mình (chỉ chủ đọc/ghi).
 * - publicProfiles/{friendId}  → hồ sơ trưng bày tối thiểu (tên, XP, streak,
 *                                cấp) — người đã đăng nhập đọc được để tìm nhau
 *                                theo ID; chỉ chủ (uid trong bản ghi) được ghi.
 * - friendRequests/{pairId}    → 1 tài liệu cho mỗi cặp uid (đã sắp xếp):
 *                                lời mời đang chờ / đã chấp nhận / đã từ chối.
 * - users/{uid}/friends/{uidBạn} → danh sách bạn bè của từng người (ghi bởi
 *                                chính chủ hoặc bởi phía bạn khi chấp nhận).
 *
 * Quy tắc bảo mật nằm ở firestore.rules ở gốc repo — PHẢI dán bản rules đó
 * lên Firebase Console thì tính năng mới chạy thật.
 */

// ---------- Friend ID: hàm thuần (có test) ----------

/** Bảng chữ ID: bỏ 0/O/1/I/L cho khỏi nhầm khi chép tay. */
export const FRIEND_ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const FRIEND_ID_LENGTH = 8;

function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 0x1_0000_0000;
}

export function generateFriendId(random: () => number = secureRandom): string {
  let id = '';
  for (let i = 0; i < FRIEND_ID_LENGTH; i++) {
    const idx = Math.min(FRIEND_ID_ALPHABET.length - 1, Math.floor(random() * FRIEND_ID_ALPHABET.length));
    id += FRIEND_ID_ALPHABET[idx];
  }
  return id;
}

/** Chuẩn hoá ID người dùng gõ: bỏ khoảng trắng/gạch, viết hoa. */
export function normalizeFriendId(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidFriendId(id: string): boolean {
  return id.length === FRIEND_ID_LENGTH && [...id].every((c) => FRIEND_ID_ALPHABET.includes(c));
}

/** Hiển thị dạng XXXX-XXXX cho dễ đọc. */
export function formatFriendId(id: string): string {
  return id.length === FRIEND_ID_LENGTH ? `${id.slice(0, 4)}-${id.slice(4)}` : id;
}

/** Khoá cặp không thứ tự cho 2 uid — 2 phía luôn ra cùng một khoá. */
export function friendPairId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

// ---------- Kiểu dữ liệu ----------

export interface PublicProfile {
  friendId: string;
  uid: string;
  name: string;
  xp: number;
  streak: number;
  level: number;
  wardrobe?: Partial<BaoWardrobe>;
  /** Huy hiệu ghim trưng bày (chỉ id ĐÃ MỞ, tối đa 3) — bạn bè thấy ở Hồ sơ. */
  showcase?: string[];
  /** Tổng số thành tựu đã mở khoá. */
  badgeCount?: number;
  updatedAt: string;
}

export interface FriendRequest {
  pairId: string;
  fromUid: string;
  toUid: string;
  fromFriendId: string;
  toFriendId: string;
  fromName: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  updatedAt: string;
}

export interface FriendEntry {
  uid: string;
  friendId: string;
  name: string;
  xp: number;
  streak: number;
  level: number;
  wardrobe?: Partial<BaoWardrobe>;
  showcase?: string[];
  badgeCount?: number;
  since: string;
}

export type SendResult =
  | { status: 'sent' }
  | { status: 'accepted' }
  | { status: 'already-sent' }
  | { status: 'already-friends' }
  | { status: 'self' };

// ---------- Hạ tầng ----------

async function fs() {
  return import('firebase/firestore');
}

async function myStats(user: CloudUser): Promise<{
  name: string;
  xp: number;
  streak: number;
  level: number;
  wardrobe: BaoWardrobe;
  showcase: string[];
  badgeCount: number;
}> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const emailName = user.email ? user.email.split('@')[0] : '';
  const name = settings.learnerName?.trim() || user.displayName || emailName || 'Bạn học Yubao';
  // Showcase công khai CHỈ chứa huy hiệu đã mở (lọc lại ở đây cho chắc,
  // kể cả khi dữ liệu ghim trong máy có id lạ).
  const unlocked = new Set(progress.unlockedAchievements ?? []);
  const showcase = (progress.showcaseBadges ?? []).filter((id) => unlocked.has(id)).slice(0, 3);
  return {
    name,
    xp: progress.xp,
    streak: progress.streak,
    level: Math.floor(progress.xp / 100) + 1,
    wardrobe: resolveWardrobe(progress),
    showcase,
    badgeCount: unlocked.size,
  };
}

/** Đảm bảo tài khoản có Friend ID cố định; sinh + chiếm ID chưa ai dùng nếu chưa có. */
export async function ensureMyFriendId(user: CloudUser): Promise<string> {
  const db = await getCloudFirestore();
  const f = await fs();
  const linkRef = f.doc(db, 'friendIds', user.uid);
  const linkSnap = await f.getDoc(linkRef);
  if (linkSnap.exists()) {
    const existing = (linkSnap.data() as { friendId?: string }).friendId;
    if (existing && isValidFriendId(existing)) return existing;
  }
  const stats = await myStats(user);
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateFriendId();
    const profileRef = f.doc(db, 'publicProfiles', candidate);
    try {
      await f.runTransaction(db, async (tx) => {
        const taken = await tx.get(profileRef);
        if (taken.exists()) throw new Error('taken');
        // Tạo hồ sơ lần đầu CHỈ ghi trường cơ bản — showcase/badgeCount do
        // publishMyProfile bổ sung sau, để rules cũ chưa có 2 trường này
        // cũng không chặn được việc tạo Friend ID.
        const profile: PublicProfile = {
          friendId: candidate,
          uid: user.uid,
          name: stats.name,
          xp: stats.xp,
          streak: stats.streak,
          level: stats.level,
          wardrobe: stats.wardrobe,
          updatedAt: new Date().toISOString(),
        };
        tx.set(profileRef, profile);
        tx.set(linkRef, { friendId: candidate });
      });
      return candidate;
    } catch (e) {
      if (e instanceof Error && e.message === 'taken') continue;
      throw e;
    }
  }
  throw new Error('Không sinh được ID kết bạn lúc này — thử lại sau nhé.');
}

/** Cập nhật số liệu trưng bày của mình (tên/XP/streak/cấp) lên hồ sơ công khai. */
export async function publishMyProfile(user: CloudUser): Promise<string> {
  const friendId = await ensureMyFriendId(user);
  const db = await getCloudFirestore();
  const f = await fs();
  const stats = await myStats(user);
  const ref = f.doc(db, 'publicProfiles', friendId);
  try {
    await f.setDoc(
      ref,
      { friendId, uid: user.uid, ...stats, updatedAt: new Date().toISOString() } satisfies PublicProfile,
      { merge: true },
    );
  } catch {
    // Rules trên máy chủ chưa cho ghi showcase/badgeCount (bản rules cũ):
    // lùi về ghi các trường cơ bản — bạn bè vẫn thấy tên/XP/tủ đồ, chỉ
    // thiếu huy hiệu trưng bày; tuyệt đối không để lỗi này sập luồng bạn bè.
    await f.setDoc(
      ref,
      {
        friendId,
        uid: user.uid,
        name: stats.name,
        xp: stats.xp,
        streak: stats.streak,
        level: stats.level,
        wardrobe: stats.wardrobe,
        updatedAt: new Date().toISOString(),
      } satisfies PublicProfile,
      { merge: true },
    );
  }
  return friendId;
}

/** cloudSync gọi sau khi đăng nhập xong — lỗi ở đây không được chặn luồng chính. */
export async function onFriendsSignedIn(user: CloudUser): Promise<void> {
  try {
    await publishMyProfile(user);
  } catch {
    // mất mạng/rules chưa lên thì bỏ qua — mục Bạn bè sẽ thử lại khi mở
  }
}

/** Đồng bộ thủ công xong thì làm mới số liệu trưng bày luôn. */
export async function refreshMyPublicProfile(): Promise<void> {
  const user = getCurrentCloudUser();
  if (!user) return;
  await onFriendsSignedIn(user);
}

// ---------- Tìm + gửi / nhận lời mời ----------

export type FindResult =
  | { status: 'found'; profile: PublicProfile }
  | { status: 'not-found' }
  | { status: 'invalid' };

export async function findByFriendId(rawId: string): Promise<FindResult> {
  const id = normalizeFriendId(rawId);
  if (!isValidFriendId(id)) return { status: 'invalid' };
  const db = await getCloudFirestore();
  const f = await fs();
  const snap = await f.getDoc(f.doc(db, 'publicProfiles', id));
  if (!snap.exists()) return { status: 'not-found' };
  return { status: 'found', profile: snap.data() as PublicProfile };
}

async function getPairRequest(me: CloudUser, otherUid: string): Promise<FriendRequest | null> {
  const db = await getCloudFirestore();
  const f = await fs();
  const pairId = friendPairId(me.uid, otherUid);
  try {
    const snap = await f.getDoc(f.doc(db, 'friendRequests', pairId));
    if (!snap.exists()) return null;
    return { pairId, ...(snap.data() as Omit<FriendRequest, 'pairId'>) };
  } catch {
    // Với firestore.rules cũ: getDoc trên tài liệu chưa tồn tại (resource == null) trả permission-denied.
    // Coi như chưa có lời mời để sendFriendRequest tạo mới bằng setDoc cleanly.
    return null;
  }
}

export async function areFriends(me: CloudUser, otherUid: string): Promise<boolean> {
  const db = await getCloudFirestore();
  const f = await fs();
  const snap = await f.getDoc(f.doc(db, 'users', me.uid, 'friends', otherUid));
  return snap.exists();
}

export async function sendFriendRequest(me: CloudUser, target: PublicProfile): Promise<SendResult> {
  if (target.uid === me.uid) return { status: 'self' };
  if (await areFriends(me, target.uid)) return { status: 'already-friends' };
  const existing = await getPairRequest(me, target.uid);
  if (existing) {
    if (existing.status === 'accepted') return { status: 'already-friends' };
    if (existing.status === 'pending') {
      if (existing.fromUid === me.uid) return { status: 'already-sent' };
      // Phía kia đã mời mình trước — gửi lại nghĩa là đồng ý luôn.
      await acceptFriendRequest(me, existing.pairId);
      return { status: 'accepted' };
    }
    // declined: mở lại lời mời theo chiều mới
    const db = await getCloudFirestore();
    const f = await fs();
    const myId = await ensureMyFriendId(me);
    const stats = await myStats(me);
    await f.updateDoc(f.doc(db, 'friendRequests', existing.pairId), {
      fromUid: me.uid,
      toUid: target.uid,
      fromFriendId: myId,
      toFriendId: target.friendId,
      fromName: stats.name,
      toName: target.name,
      status: 'pending',
      updatedAt: new Date().toISOString(),
    });
    return { status: 'sent' };
  }
  const db = await getCloudFirestore();
  const f = await fs();
  const myId = await ensureMyFriendId(me);
  const stats = await myStats(me);
  const [userA, userB] = [me.uid, target.uid].sort();
  const now = new Date().toISOString();
  await f.setDoc(f.doc(db, 'friendRequests', friendPairId(me.uid, target.uid)), {
    userA,
    userB,
    fromUid: me.uid,
    toUid: target.uid,
    fromFriendId: myId,
    toFriendId: target.friendId,
    fromName: stats.name,
    toName: target.name,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  });
  return { status: 'sent' };
}

export async function listIncomingRequests(me: CloudUser): Promise<FriendRequest[]> {
  const db = await getCloudFirestore();
  const f = await fs();
  // Chỉ truy vấn 1 trường (`toUid`) để dùng single-field index mặc định của Firestore (không lỗi thiếu composite index).
  const q = f.query(
    f.collection(db, 'friendRequests'),
    f.where('toUid', '==', me.uid),
  );
  const snap = await f.getDocs(q);
  return snap.docs
    .map((d) => ({ pairId: d.id, ...(d.data() as Omit<FriendRequest, 'pairId'>) }))
    .filter((r) => r.status === 'pending');
}

export async function listOutgoingRequests(me: CloudUser): Promise<FriendRequest[]> {
  const db = await getCloudFirestore();
  const f = await fs();
  const q = f.query(
    f.collection(db, 'friendRequests'),
    f.where('fromUid', '==', me.uid),
  );
  const snap = await f.getDocs(q);
  return snap.docs
    .map((d) => ({ pairId: d.id, ...(d.data() as Omit<FriendRequest, 'pairId'>) }))
    .filter((r) => r.status === 'pending');
}

export async function acceptFriendRequest(me: CloudUser, pairId: string): Promise<void> {
  const db = await getCloudFirestore();
  const f = await fs();
  const reqRef = f.doc(db, 'friendRequests', pairId);
  const snap = await f.getDoc(reqRef);
  if (!snap.exists()) throw new Error('Lời mời không còn nữa.');
  const req = snap.data() as Omit<FriendRequest, 'pairId'>;
  if (req.toUid !== me.uid || req.status !== 'pending') throw new Error('Lời mời này không chờ bạn duyệt.');
  const now = new Date().toISOString();
  // Số liệu mới nhất của phía kia từ hồ sơ công khai (có thì dùng).
  let otherStats: {
    name: string;
    xp: number;
    streak: number;
    level: number;
    wardrobe?: Partial<BaoWardrobe>;
    showcase?: string[];
    badgeCount?: number;
  } = {
    name: req.fromName,
    xp: 0,
    streak: 0,
    level: 1,
  };
  try {
    const prof = await f.getDoc(f.doc(db, 'publicProfiles', req.fromFriendId));
    if (prof.exists()) {
      const p = prof.data() as PublicProfile;
      otherStats = {
        name: p.name,
        xp: p.xp,
        streak: p.streak,
        level: p.level,
        ...(p.wardrobe ? { wardrobe: p.wardrobe } : {}),
        ...(Array.isArray(p.showcase) ? { showcase: p.showcase } : {}),
        ...(typeof p.badgeCount === 'number' ? { badgeCount: p.badgeCount } : {}),
      };
    }
  } catch {
    // không đọc được hồ sơ thì dùng số liệu trong lời mời
  }
  const mine = await myStats(me);
  const myId = await ensureMyFriendId(me);
  const batch = f.writeBatch(db);
  batch.update(reqRef, { status: 'accepted', updatedAt: now });
  batch.set(f.doc(db, 'users', me.uid, 'friends', req.fromUid), {
    uid: req.fromUid,
    friendId: req.fromFriendId,
    ...otherStats,
    since: now,
  } satisfies FriendEntry);
  batch.set(f.doc(db, 'users', req.fromUid, 'friends', me.uid), {
    uid: me.uid,
    friendId: myId,
    ...mine,
    since: now,
  } satisfies FriendEntry);
  await batch.commit();
}

export async function declineFriendRequest(me: CloudUser, pairId: string): Promise<void> {
  const db = await getCloudFirestore();
  const f = await fs();
  const reqRef = f.doc(db, 'friendRequests', pairId);
  const snap = await f.getDoc(reqRef);
  if (!snap.exists()) return;
  const req = snap.data() as Omit<FriendRequest, 'pairId'>;
  if (req.toUid !== me.uid) return;
  await f.updateDoc(reqRef, { status: 'declined', updatedAt: new Date().toISOString() });
}

// ---------- Danh sách bạn ----------

export async function listFriends(me: CloudUser): Promise<FriendEntry[]> {
  const db = await getCloudFirestore();
  const f = await fs();
  const snap = await f.getDocs(f.collection(db, 'users', me.uid, 'friends'));
  const entries = snap.docs.map((d) => d.data() as FriendEntry);
  // Làm mới số liệu trưng bày từ hồ sơ công khai của từng bạn.
  await Promise.all(
    entries.map(async (e) => {
      try {
        const prof = await f.getDoc(f.doc(db, 'publicProfiles', e.friendId));
        if (prof.exists()) {
          const p = prof.data() as PublicProfile;
          e.name = p.name;
          e.xp = p.xp;
          e.streak = p.streak;
          e.level = p.level;
          if (p.wardrobe) e.wardrobe = p.wardrobe;
          if (Array.isArray(p.showcase)) e.showcase = p.showcase;
          if (typeof p.badgeCount === 'number') e.badgeCount = p.badgeCount;
        }
      } catch {
        // giữ số liệu đã lưu trong danh sách
      }
    }),
  );
  return entries.sort((a, b) => b.xp - a.xp);
}

export async function removeFriend(me: CloudUser, friendUid: string): Promise<void> {
  const db = await getCloudFirestore();
  const f = await fs();
  const batch = f.writeBatch(db);
  batch.delete(f.doc(db, 'users', me.uid, 'friends', friendUid));
  batch.delete(f.doc(db, 'users', friendUid, 'friends', me.uid));
  batch.delete(f.doc(db, 'friendRequests', friendPairId(me.uid, friendUid)));
  await batch.commit();
}
