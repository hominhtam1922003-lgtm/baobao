import { exportBackupJson, importBackupJson, isCurrentEpochBackup, mergeBackupJson } from './progressBackup';
import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebaseConfig';
import {
  GUEST_OWNER,
  clearLiveState,
  getActiveOwner,
  hasSlot,
  loadSlot,
  planSignIn,
  saveSlot,
  setActiveOwner,
} from './accountSlots';

/**
 * Đăng nhập + đồng bộ dữ liệu người học lên Firestore.
 * - Tài khoản: Google hoặc Email/Mật khẩu (Firebase Auth).
 * - Dữ liệu: toàn bộ sao lưu (tiến độ, tủ đồ, thẻ ôn, nhật ký) được
 *   đóng gói bằng chính định dạng sao lưu của app, chia nhỏ thành
 *   từng đoạn ~700KB trong users/{uid}/chunks để không vướng giới
 *   hạn 1MB mỗi tài liệu Firestore.
 * - Quy tắc xung đột khi đăng nhập: GỘP hai bản (mergeBackupJson) —
 *   tiến độ đã đạt được ở bất kỳ phía nào cũng không bao giờ mất.
 *   (Bản cũ so XP rồi đè toàn bộ đã làm mất các thay đổi 0-XP như
 *   nút Pass — sửa 01/12/2026.)
 * Firebase được nạp động — app vẫn chạy bình thường khi chưa cấu
 * hình hoặc mất mạng.
 */

export interface CloudUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

export type SyncState =
  | { kind: 'unconfigured' }
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'syncing'; user: CloudUser }
  | { kind: 'ready'; user: CloudUser; lastSyncAt: string | null; note?: string }
  | { kind: 'error'; user?: CloudUser; message: string };

type Listener = (s: SyncState) => void;

const CHUNK_SIZE = 700_000;
let state: SyncState = { kind: 'loading' };
const listeners = new Set<Listener>();
let fb: {
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
} | null = null;
let currentUser: CloudUser | null = null;
let lastUid: string | null = null;
let lastSyncedJson: string | null = null;
let autoTimer: number | null = null;

function setState(s: SyncState) {
  state = s;
  listeners.forEach((fn) => fn(s));
}

// Chống kẹt vĩnh viễn ở 'loading': trước đây không có bất kỳ mốc
// chờ nào — chunk Firebase nạp kẹt (mạng yếu, Chrome Android bận)
// là state đứng ở 'loading' mãi, popup chào không hiện và Hồ sơ
// kẹt dòng "Đang kiểm tra tài khoản…". Nay: nạp Firebase có mốc
// chờ cứng, và có đồng hồ canh — quá giờ mà auth chưa trả lời thì
// kết luận 'error' kèm đường thử lại.
const AUTH_LOAD_TIMEOUT_MS = 15_000;
const AUTH_WATCHDOG_MS = 12_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('auth/timeout')), ms);
    }),
  ]);
}

let authWatchdog: ReturnType<typeof setTimeout> | null = null;
let authListenerStarted = false;

function armAuthWatchdog(): void {
  if (authWatchdog) clearTimeout(authWatchdog);
  authWatchdog = setTimeout(() => {
    authWatchdog = null;
    if (state.kind === 'loading') {
      setState({
        kind: 'error',
        message:
          'Không tải được dịch vụ tài khoản (chờ quá lâu). Kiểm tra mạng rồi bấm "Thử kiểm tra lại".',
      });
    }
  }, AUTH_WATCHDOG_MS);
}

function clearAuthWatchdog(): void {
  if (authWatchdog) {
    clearTimeout(authWatchdog);
    authWatchdog = null;
  }
}

export function getSyncState(): SyncState {
  return state;
}

/**
 * "Khách" = trạng thái signed-out: người dùng chưa đăng nhập (hoặc vừa
 * đăng xuất — lúc đó app lật dữ liệu về ngăn khách). Các trạng thái
 * 'loading' / 'error' / 'unconfigured' KHÔNG tính là khách để tránh
 * khoá nhầm trong lúc đang nạp hoặc khi dịch vụ tài khoản lỗi.
 * Khách vẫn học bình thường, nhưng không tích lũy XP / Xu và
 * không mua sắm được — xem guard ở srsEngine và khoá ở ShopScreen.
 */
export function isGuestSyncState(s: SyncState): boolean {
  return s.kind === 'signed-out';
}

/** Trạng thái khách tại thời điểm gọi (đọc state hiện tại của cloudSync). */
export function isGuest(): boolean {
  return isGuestSyncState(state);
}

/** Dòng gợi ý chuẩn hiện cho khách ở các màn hoàn thành / khoá tính năng. */
export const GUEST_ACCUMULATION_HINT = 'Đăng nhập để tích lũy XP và Xu nhé!';

/** Tài khoản đang đăng nhập (cho tính năng Bạn bè) — null nếu chưa đăng nhập. */
export function getCurrentCloudUser(): CloudUser | null {
  return currentUser;
}

/** Lấy Firebase ID Token (JWT ký RS256 bởi Google) để gọi các API có xác thực trên Worker. */
export async function getFirebaseIdToken(): Promise<string | null> {
  if (!fb?.auth?.currentUser) return null;
  try {
    return await fb.auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

/** Firestore dùng chung của app (cho tính năng Bạn bè). */
export async function getCloudFirestore(): Promise<import('firebase/firestore').Firestore> {
  const { db } = await ensureFirebase();
  return db;
}

export function onSyncState(fn: Listener): () => void {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

// Sau khi ngăn dữ liệu đã hoán đổi xong (đăng nhập hoặc đăng xuất), báo cho
// các màn đang mở nạp lại dữ liệu — nếu không, màn Hồ sơ vẫn hiển thị số
// liệu của tài khoản cũ sau khi đăng xuất.
function notifyAccountChanged(): void {
  try {
    window.dispatchEvent(new Event('baobao-account-changed'));
  } catch {
    // môi trường không có window (test) thì bỏ qua
  }
}

async function ensureFirebase() {
  if (fb) return fb;
  if (!isFirebaseConfigured()) {
    setState({ kind: 'unconfigured' });
    throw new Error('unconfigured');
  }
  const [{ initializeApp }, authMod, fsMod] = await withTimeout(
    Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]),
    AUTH_LOAD_TIMEOUT_MS,
  );
  const app = initializeApp(FIREBASE_CONFIG);
  fb = { auth: authMod.getAuth(app), db: fsMod.getFirestore(app) };
  return fb;
}

export async function initCloud(): Promise<void> {
  if (!isFirebaseConfigured()) {
    setState({ kind: 'unconfigured' });
    return;
  }
  if (authListenerStarted) {
    // Đã có listener auth đang sống — chỉ canh lại đồng hồ, không
    // đăng ký thêm listener trùng.
    armAuthWatchdog();
    return;
  }
  armAuthWatchdog();
  try {
    const { auth } = await ensureFirebase();
    const authMod = await import('firebase/auth');
    authListenerStarted = true;
    authMod.onAuthStateChanged(auth, async (u) => {
      clearAuthWatchdog();
      if (u) {
        currentUser = { uid: u.uid, email: u.email, displayName: u.displayName, emailVerified: u.emailVerified };
        lastUid = u.uid;
        setState({ kind: 'syncing', user: currentUser });
        try {
          const swapNote = await prepareAccountSpace(currentUser.uid);
          const note = await syncOnSignIn(currentUser.uid);
          setState({
            kind: 'ready',
            user: currentUser,
            lastSyncAt: new Date().toISOString(),
            note: swapNote + note,
          });
          notifyAccountChanged();
          // Bạn bè: cấp Friend ID + đăng hồ sơ công khai (nạp động để
          // tránh vòng phụ thuộc; lỗi ở đây không chặn đồng bộ chính).
          void import('./friends')
            .then((m) => m.onFriendsSignedIn(currentUser!))
            .catch(() => {});
          startAutoSync();
        } catch (e) {
          setState({ kind: 'error', user: currentUser, message: errMsg(e) });
        }
      } else {
        // Đăng xuất (hoặc phiên cũ hết hạn): cất dữ liệu của tài khoản
        // vào ngăn riêng rồi trả máy về ngăn khách — không để dữ liệu
        // của tài khoản nằm lại cho người dùng tiếp theo trên máy này.
        const prevOwner = lastUid ?? getActiveOwner();
        lastUid = null;
        currentUser = null;
        stopAutoSync();
        if (prevOwner !== GUEST_OWNER) {
          try {
            await saveSlot(prevOwner);
            if (await hasSlot(GUEST_OWNER)) {
              await loadSlot(GUEST_OWNER);
            } else {
              await clearLiveState();
            }
          } catch {
            // cất dữ liệu lỗi thì giữ nguyên hiện trạng, không chặn app
          }
          setActiveOwner(GUEST_OWNER);
        }
        setState({ kind: 'signed-out' });
        notifyAccountChanged();
      }
    });
  } catch (e) {
    setState({ kind: 'error', message: errMsg(e) });
  }
}

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

export async function signInWithGoogle(): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  const provider = new authMod.GoogleAuthProvider();
  try {
    await authMod.signInWithPopup(auth, provider);
  } catch {
    // Safari iPhone hay chặn popup — chuyển sang redirect.
    await authMod.signInWithRedirect(auth, provider);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  await authMod.signInWithEmailAndPassword(auth, email, password);
}

/** Gửi email đặt lại mật khẩu cho tài khoản email/mật khẩu (Firebase Auth). */
export async function resetPasswordWithEmail(email: string): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  await authMod.sendPasswordResetEmail(auth, email);
}

/**
 * Đăng ký tài khoản email mới + gửi ngay thư xác nhận về hộp thư
 * (Firebase gửi thư chứa link xác nhận). Trả về true nếu thư xác
 * nhận đã được gửi đi.
 */
export async function registerWithEmail(email: string, password: string): Promise<boolean> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
  try {
    await authMod.sendEmailVerification(cred.user);
    return true;
  } catch {
    return false;
  }
}

/** Gửi lại thư xác nhận email cho tài khoản đang đăng nhập. */
export async function resendVerificationEmail(): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  const u = auth.currentUser;
  if (!u) throw new Error('Chưa đăng nhập.');
  await authMod.sendEmailVerification(u);
}

/** Nạp lại trạng thái tài khoản từ Firebase — dùng sau khi người
 * học đã bấm link xác nhận trong thư. Trả về emailVerified mới. */
export async function refreshEmailVerified(): Promise<boolean> {
  const { auth } = await ensureFirebase();
  const u = auth.currentUser;
  if (!u) return false;
  await u.reload();
  if (currentUser) currentUser = { ...currentUser, emailVerified: u.emailVerified };
  // Phát lại state với emailVerified mới — nếu không, giao diện vẫn
  // giữ bản chụp cũ và cứ báo "chưa xác nhận" dù đã bấm link rồi.
  if (state.kind === 'ready' && currentUser) setState({ ...state, user: currentUser });
  return u.emailVerified;
}

/**
 * Thử kiểm tra lại tài khoản khi lần nạp đầu bị kẹt ở 'loading'
 * hoặc rơi 'error' — nút "Thử kiểm tra lại" ở Hồ sơ gọi vào đây.
 */
export function retryCloudInit(): void {
  if (state.kind === 'ready' || state.kind === 'syncing') return;
  setState({ kind: 'loading' });
  void initCloud();
}

export async function signOutUser(): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  await authMod.signOut(auth);
  // Làn 3.3 (N-014): Xóa trạng thái phiên khách/tài khoản để cổng đăng nhập 2D luôn hiện lại sau khi đăng xuất
  try {
    localStorage.removeItem('yubao-world-visit-mode');
    localStorage.removeItem('baobao-visit-mode');
  } catch {
    // ignore storage errors
  }
  setActiveOwner(GUEST_OWNER);
}

/**
 * Xóa vĩnh viễn tài khoản hiện tại (yêu cầu bắt buộc của Google Play / Apple App Store & bảo mật dữ liệu):
 * - Dọn tài liệu Firestore thuộc chính chủ (`users/{uid}/chunks/*`, `users/{uid}`, `friendIds/{uid}`).
 * - Xóa tài khoản khỏi Firebase Auth (nếu phiên đăng nhập quá cũ, Firebase sẽ báo `auth/requires-recent-login`).
 * - Dọn sạch dữ liệu cục bộ trên máy.
 */
export async function deleteCurrentAccount(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { auth, db } = await ensureFirebase();
    const u = auth.currentUser;
    if (!u) return { ok: false, error: 'Bạn chưa đăng nhập tài khoản nào.' };
    const uid = u.uid;
    const fs = await import('firebase/firestore');
    const authMod = await import('firebase/auth');

    // 1. Dọn các chunk sao lưu + meta của user
    try {
      const metaSnap = await fs.getDoc(fs.doc(db, 'users', uid));
      const chunkCount = metaSnap.exists() ? Number((metaSnap.data() as { chunks?: number }).chunks ?? 0) : 0;
      for (let i = 0; i < Math.min(chunkCount, 50); i++) {
        await fs.deleteDoc(fs.doc(db, 'users', uid, 'chunks', String(i))).catch(() => {});
      }
      await fs.deleteDoc(fs.doc(db, 'users', uid)).catch(() => {});
      const friendIdSnap = await fs.getDoc(fs.doc(db, 'friendIds', uid)).catch(() => null);
      const friendId = friendIdSnap?.exists()
        ? (friendIdSnap.data() as { friendId?: string }).friendId
        : undefined;
      if (friendId) {
        await fs.deleteDoc(fs.doc(db, 'publicProfiles', friendId)).catch(() => {});
      }
      await fs.deleteDoc(fs.doc(db, 'friendIds', uid)).catch(() => {});
    } catch {
      // Vẫn tiếp tục xóa Auth user ngay cả khi 1 doc phụ đã trống
    }

    // 2. Xóa tài khoản Firebase Auth
    await authMod.deleteUser(u);

    // 3. Dọn trạng thái cục bộ
    await clearLiveState().catch(() => {});
    setActiveOwner(GUEST_OWNER);
    currentUser = null;
    lastUid = null;
    stopAutoSync();
    setState({ kind: 'signed-out' });
    notifyAccountChanged();
    return { ok: true };
  } catch (e) {
    const code = (e as { code?: string })?.code ?? '';
    if (code === 'auth/requires-recent-login') {
      return {
        ok: false,
        error: 'Vì lý do bảo mật, bạn hãy đăng xuất rồi đăng nhập lại trước khi bấm Xóa tài khoản nhé.',
      };
    }
    return { ok: false, error: errMsg(e) };
  }
}

// ---------- Đồng bộ dữ liệu ----------

interface CloudMeta {
  chunks: number;
  xp: number;
  passSeasonId?: string;
  passXp?: number;
  updatedAt: string;
}

async function readCloudMeta(uid: string): Promise<CloudMeta | null> {
  const { db } = await ensureFirebase();
  const fs = await import('firebase/firestore');
  const snap = await fs.getDoc(fs.doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const d = snap.data() as Partial<CloudMeta>;
  return {
    chunks: d.chunks ?? 0,
    xp: d.xp ?? 0,
    passSeasonId: typeof d.passSeasonId === 'string' ? d.passSeasonId : undefined,
    passXp: typeof d.passXp === 'number' ? d.passXp : undefined,
    updatedAt: d.updatedAt ?? '',
  };
}

async function downloadBackup(uid: string, meta: CloudMeta): Promise<string> {
  const { db } = await ensureFirebase();
  const fs = await import('firebase/firestore');
  const parts: string[] = [];
  for (let i = 0; i < meta.chunks; i++) {
    const snap = await fs.getDoc(fs.doc(db, 'users', uid, 'chunks', String(i)));
    if (!snap.exists()) throw new Error(`Thiếu đoạn dữ liệu ${i} trên mây.`);
    parts.push((snap.data() as { text: string }).text);
  }
  return parts.join('');
}

async function uploadBackup(
  uid: string,
  json: string,
  meta: { xp: number; passSeasonId?: string; passXp?: number },
): Promise<void> {
  const { db } = await ensureFirebase();
  const fs = await import('firebase/firestore');
  const chunks: string[] = [];
  for (let i = 0; i < json.length; i += CHUNK_SIZE) chunks.push(json.slice(i, i + CHUNK_SIZE));
  const batch = fs.writeBatch(db);
  const docData: CloudMeta = {
    chunks: chunks.length,
    xp: meta.xp,
    updatedAt: new Date().toISOString(),
  };
  // Làn 1.2 (N-002): KHÔNG ghi `passXp`/`passSeasonId` lên users/{uid} nữa — XP Sổ Mùa do Worker KV quản lý.
  batch.set(fs.doc(db, 'users', uid), docData);
  chunks.forEach((text, i) => {
    batch.set(fs.doc(db, 'users', uid, 'chunks', String(i)), { text });
  });
  await batch.commit();
  lastSyncedJson = json;
}

function localProgressMeta(json: string): { xp: number; passSeasonId?: string; passXp?: number } {
  try {
    const parsed = JSON.parse(json) as {
      stores?: { progress?: { xp?: number; passSeasonId?: string; passXp?: number }[] };
    };
    const p = parsed.stores?.progress?.[0];
    return {
      xp: Math.max(0, Math.floor(Number(p?.xp) || 0)),
      passSeasonId: typeof p?.passSeasonId === 'string' && p.passSeasonId ? p.passSeasonId : undefined,
      passXp: typeof p?.passXp === 'number' && Number.isFinite(p.passXp) ? Math.max(0, Math.floor(p.passXp)) : 0,
    };
  } catch {
    return { xp: 0 };
  }
}

/**
 * Đảm bảo dữ liệu đang chạy trên máy là của đúng tài khoản vừa đăng
 * nhập: cất dữ liệu của chủ cũ vào ngăn của họ, nạp đúng ngăn/mây của
 * tài khoản mới. Trả về ghi chú ngắn để hiện cho người dùng.
 */
async function prepareAccountSpace(uid: string): Promise<string> {
  const active = getActiveOwner();
  if (active === uid) return '';
  await saveSlot(active);
  const slotExists = await hasSlot(uid);
  let cloudExists = false;
  if (!slotExists) {
    try {
      cloudExists = (await readCloudMeta(uid)) !== null;
    } catch {
      cloudExists = false;
    }
  }
  const plan = planSignIn(active, uid, slotExists, cloudExists);
  setActiveOwner(uid);
  if (plan === 'load-slot') {
    await loadSlot(uid);
    lastSyncedJson = null;
    return 'Đã nạp đúng dữ liệu của tài khoản này trên máy. ';
  }
  if (plan === 'fresh') {
    await clearLiveState();
    lastSyncedJson = null;
    return 'Tài khoản mới trên máy này — bắt đầu từ đầu. ';
  }
  // 'keep' (dữ liệu khách thành dữ liệu đầu của tài khoản) và
  // 'load-cloud' (bước đồng bộ ngay sau sẽ tải bản mây về) — không
  // cần đổi dữ liệu đang chạy ở bước này.
  return '';
}

async function syncOnSignIn(uid: string): Promise<string> {
  const localJson = await exportBackupJson();
  const meta = await readCloudMeta(uid);
  if (!meta) {
    await uploadBackup(uid, localJson, localProgressMeta(localJson));
    return 'Đã đẩy dữ liệu trên máy này lên mây lần đầu.';
  }
  const cloudJson = await downloadBackup(uid, meta);
  if (!cloudJson || !isCurrentEpochBackup(cloudJson)) {
    // Dữ liệu trên mây thuộc app Yubao cũ (chưa có cờ gameEpoch của game mới) → bỏ qua,
    // ghi đè bằng dữ liệu sạch của Yubao World 2D.
    await uploadBackup(uid, localJson, localProgressMeta(localJson));
    return 'Đã khởi tạo dữ liệu sạch cho Yubao World 2D.';
  }
  if (cloudJson === localJson) {
    lastSyncedJson = localJson;
    return 'Dữ liệu đã khớp với bản trên mây.';
  }
  // GỘP thay vì ĐÈ: bản gộp giữ mọi tiến độ của cả hai phía (bài đã
  // xong, Xu/XP lấy max…) nên thay đổi 0-XP như nút Pass không còn
  // bị bản mây cũ xoá mất sau khi tải lại trang.
  const merged = mergeBackupJson(localJson, cloudJson);
  if (merged !== localJson) {
    const res = await importBackupJson(merged);
    if (!res.ok) throw new Error(res.error ?? 'Không đọc được dữ liệu trên mây.');
  }
  lastSyncedJson = merged;
  if (merged !== cloudJson) {
    await uploadBackup(uid, merged, localProgressMeta(merged));
    return 'Đã gộp dữ liệu trên máy này với bản trên mây.';
  }
  return 'Đã tải dữ liệu từ mây về máy này.';
}

export async function syncNow(): Promise<void> {
  if (!currentUser) return;
  const user = currentUser;
  setState({ kind: 'syncing', user });
  try {
    const json = await exportBackupJson();
    if (json !== lastSyncedJson) {
      await uploadBackup(user.uid, json, localProgressMeta(json));
    }
    void import('./friends')
      .then((m) => m.refreshMyPublicProfile())
      .catch(() => {});
    setState({ kind: 'ready', user, lastSyncAt: new Date().toISOString(), note: 'Đã đồng bộ xong.' });
  } catch (e) {
    setState({ kind: 'error', user, message: errMsg(e) });
  }
}

function startAutoSync() {
  stopAutoSync();
  autoTimer = window.setInterval(() => {
    void (async () => {
      if (!currentUser) return;
      try {
        const json = await exportBackupJson();
        if (json !== lastSyncedJson) await syncNow();
      } catch {
        // mất mạng thì bỏ qua, lần sau thử lại
      }
    })();
  }, 60_000);
  document.addEventListener('visibilitychange', onVis);
}

function onVis() {
  if (document.visibilityState === 'hidden') void syncNow();
}

function stopAutoSync() {
  if (autoTimer !== null) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  document.removeEventListener('visibilitychange', onVis);
}
