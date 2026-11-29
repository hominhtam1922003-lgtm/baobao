import { exportBackupJson, importBackupJson } from './progressBackup';
import { FIREBASE_CONFIG, isFirebaseConfigured } from './firebaseConfig';

/**
 * Đăng nhập + đồng bộ dữ liệu người học lên Firestore.
 * - Tài khoản: Google hoặc Email/Mật khẩu (Firebase Auth).
 * - Dữ liệu: toàn bộ sao lưu (tiến độ, tủ đồ, thẻ ôn, nhật ký) được
 *   đóng gói bằng chính định dạng sao lưu của app, chia nhỏ thành
 *   từng đoạn ~700KB trong users/{uid}/chunks để không vướng giới
 *   hạn 1MB mỗi tài liệu Firestore.
 * - Quy tắc xung đột khi đăng nhập: bản nào có XP cao hơn thắng;
 *   hoà XP thì bản trên mây thắng nếu máy này gần như mới.
 * Firebase được nạp động — app vẫn chạy bình thường khi chưa cấu
 * hình hoặc mất mạng.
 */

export interface CloudUser {
  uid: string;
  email: string | null;
  displayName: string | null;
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
let lastSyncedJson: string | null = null;
let autoTimer: number | null = null;

function setState(s: SyncState) {
  state = s;
  listeners.forEach((fn) => fn(s));
}

export function getSyncState(): SyncState {
  return state;
}

export function onSyncState(fn: Listener): () => void {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

async function ensureFirebase() {
  if (fb) return fb;
  if (!isFirebaseConfigured()) {
    setState({ kind: 'unconfigured' });
    throw new Error('unconfigured');
  }
  const [{ initializeApp }, authMod, fsMod] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  fb = { auth: authMod.getAuth(app), db: fsMod.getFirestore(app) };
  return fb;
}

export async function initCloud(): Promise<void> {
  if (!isFirebaseConfigured()) {
    setState({ kind: 'unconfigured' });
    return;
  }
  try {
    const { auth } = await ensureFirebase();
    const authMod = await import('firebase/auth');
    authMod.onAuthStateChanged(auth, async (u) => {
      if (u) {
        currentUser = { uid: u.uid, email: u.email, displayName: u.displayName };
        setState({ kind: 'syncing', user: currentUser });
        try {
          const note = await syncOnSignIn(currentUser.uid);
          setState({
            kind: 'ready',
            user: currentUser,
            lastSyncAt: new Date().toISOString(),
            note,
          });
          startAutoSync();
        } catch (e) {
          setState({ kind: 'error', user: currentUser, message: errMsg(e) });
        }
      } else {
        currentUser = null;
        stopAutoSync();
        setState({ kind: 'signed-out' });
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

export async function registerWithEmail(email: string, password: string): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  await authMod.createUserWithEmailAndPassword(auth, email, password);
}

export async function signOutUser(): Promise<void> {
  const { auth } = await ensureFirebase();
  const authMod = await import('firebase/auth');
  await authMod.signOut(auth);
}

// ---------- Đồng bộ dữ liệu ----------

interface CloudMeta {
  chunks: number;
  xp: number;
  updatedAt: string;
}

async function readCloudMeta(uid: string): Promise<CloudMeta | null> {
  const { db } = await ensureFirebase();
  const fs = await import('firebase/firestore');
  const snap = await fs.getDoc(fs.doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const d = snap.data() as Partial<CloudMeta>;
  return { chunks: d.chunks ?? 0, xp: d.xp ?? 0, updatedAt: d.updatedAt ?? '' };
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

async function uploadBackup(uid: string, json: string, xp: number): Promise<void> {
  const { db } = await ensureFirebase();
  const fs = await import('firebase/firestore');
  const chunks: string[] = [];
  for (let i = 0; i < json.length; i += CHUNK_SIZE) chunks.push(json.slice(i, i + CHUNK_SIZE));
  const batch = fs.writeBatch(db);
  batch.set(fs.doc(db, 'users', uid), {
    chunks: chunks.length,
    xp,
    updatedAt: new Date().toISOString(),
  } satisfies CloudMeta);
  chunks.forEach((text, i) => {
    batch.set(fs.doc(db, 'users', uid, 'chunks', String(i)), { text });
  });
  await batch.commit();
  lastSyncedJson = json;
}

function localXp(json: string): number {
  try {
    const parsed = JSON.parse(json) as { stores?: { progress?: { xp?: number }[] } };
    return parsed.stores?.progress?.[0]?.xp ?? 0;
  } catch {
    return 0;
  }
}

async function syncOnSignIn(uid: string): Promise<string> {
  const localJson = await exportBackupJson();
  const meta = await readCloudMeta(uid);
  if (!meta) {
    await uploadBackup(uid, localJson, localXp(localJson));
    return 'Đã đẩy dữ liệu trên máy này lên mây lần đầu.';
  }
  const xpLocal = localXp(localJson);
  if (xpLocal > meta.xp) {
    await uploadBackup(uid, localJson, xpLocal);
    return 'Dữ liệu trên máy này mới hơn — đã đẩy lên mây.';
  }
  const cloudJson = await downloadBackup(uid, meta);
  if (cloudJson === localJson) {
    lastSyncedJson = localJson;
    return 'Dữ liệu đã khớp với bản trên mây.';
  }
  const res = await importBackupJson(cloudJson);
  if (!res.ok) throw new Error(res.error ?? 'Không đọc được dữ liệu trên mây.');
  lastSyncedJson = cloudJson;
  return 'Đã tải dữ liệu từ mây về máy này.';
}

export async function syncNow(): Promise<void> {
  if (!currentUser) return;
  const user = currentUser;
  setState({ kind: 'syncing', user });
  try {
    const json = await exportBackupJson();
    if (json !== lastSyncedJson) {
      await uploadBackup(user.uid, json, localXp(json));
    }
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
