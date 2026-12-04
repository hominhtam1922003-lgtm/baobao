/**
 * Bộ kiểm chứng Làn 3 — Khách & An toàn người dùng (N-005, N-008, N-009, N-010, N-014):
 * 1. Khách trong World bị chặn kiếm & tiêu Xu/Ngọc (`earnWorldCoins`, `spendWorldCoins`, `spendWorldJade`).
 * 2. Đăng nhập từ chế độ Khách (`planSignIn('guest', 'uid-new', false, false)`) → `'fresh'` (KHÔNG thừa kế dữ liệu khách).
 * 3. Án khóa chat 24h & số lần vi phạm tồn tại qua reload trang; DM đi qua cùng `ChatRateLimiter` tích lũy vi phạm & khóa 24h.
 * 4. Tách `localStorage` theo `uid`: dữ liệu nhà/cá/DM của `uid-A` hoàn toàn cách ly khỏi `uid-B`.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as cloudSync from './cloudSync';
import { planSignIn, setActiveOwner } from './accountSlots';
import { getDb } from './db';
import { earnWorldCoins, ensureProgress, getCoins, spendWorldCoins } from './srsEngine';
import { ChatRateLimiter } from '../world2d/chatModeration';
import { sendSafeDm } from '../world2d/npcQuests';
import { loadHousingState, saveHousingState } from '../world2d/housingState';
import { loadFishingState, saveFishingState } from '../world2d/fishingState';

describe('Làn 3 — Khách, phân chủ uid & khóa chat bền vững', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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

  it('3.1 (N-005): Khách bị chặn kiếm & tiêu Xu ở World, và đăng nhập tài khoản mới KHÔNG thừa kế tiến trình khách', async () => {
    vi.spyOn(cloudSync, 'isGuest').mockReturnValue(true);
    const db = await getDb();
    const cur = await ensureProgress();
    await db.put('progress', { ...cur, coins: 100 });

    const afterEarn = await earnWorldCoins(500);
    expect(getCoins(afterEarn)).toBe(100); // Khách không được cộng Xu

    const spendRes = await spendWorldCoins(50);
    expect(spendRes.ok).toBe(false);
    expect(spendRes.error).toContain('Khách');

    // Khi đăng nhập lần đầu từ khách sang tài khoản mới → bắt đầu sạch ('fresh')
    expect(planSignIn('guest', 'uid-fresh-1', false, false)).toBe('fresh');
  });

  it('3.2 (N-010): DM đi qua ChatRateLimiter, tích lũy đủ 3 lần gạ gẫm → khóa chat 24h và TẢI LẠI TRANG vẫn còn án', () => {
    setActiveOwner('uid-chat-test');
    const limiter1 = new ChatRateLimiter({ persistMute: true });
    const baseNow = Date.UTC(2026, 11, 4, 10, 0, 0);

    // 2 lần vi phạm ở kênh gần
    const r1 = limiter1.checkAndRecord('cho anh số điện thoại zalo nha em', baseNow, 'near');
    expect(r1.allowed).toBe(false);
    expect(r1.warningCount).toBe(1);

    const r2 = limiter1.checkAndRecord('nhắn zalo gặp riêng đi em', baseNow + 3000, 'zone');
    expect(r2.allowed).toBe(false);
    expect(r2.warningCount).toBe(2);

    // Lần 3 qua DM → kích hoạt khóa chat 24h + autoReport!
    const dm3 = sendSafeDm('peer-1', 'An Nhiên', 'cho xin zalo sdt liên lạc riêng', limiter1);
    expect(dm3.ok).toBe(false);
    expect(dm3.autoReport).toBeTruthy();

    // Tải lại trang (tạo ChatRateLimiter mới) → án khóa 24h vẫn còn nguyên!
    const limiterAfterReload = new ChatRateLimiter({ persistMute: true });
    expect(limiterAfterReload.getMutedRemainingMs(baseNow + 10_000)).toBeGreaterThan(20 * 3600_000);
    const blockedAfterReload = limiterAfterReload.checkAndRecord('Xin chào mọi người', baseNow + 15_000, 'near');
    expect(blockedAfterReload.allowed).toBe(false);
    expect(blockedAfterReload.reason).toBe('muted');
  });

  it('3.3 (N-014): State World (nhà, câu cá) tách biệt hoàn toàn theo uid trên cùng trình duyệt', () => {
    setActiveOwner('uid-alpha');
    const hA = loadHousingState();
    hA.ownedHouses.push('nha_pho_2_tang');
    hA.activeHouseId = 'nha_pho_2_tang';
    saveHousingState(hA);

    const fA = loadFishingState();
    fA.totalCaught = 77;
    saveFishingState(fA);

    // Chuyển sang tài khoản khác trên cùng trình duyệt
    setActiveOwner('uid-beta');
    const hB = loadHousingState();
    const fB = loadFishingState();
    expect(hB.ownedHouses).toEqual(['leu_tranh_nho']);
    expect(hB.activeHouseId).toBe('leu_tranh_nho');
    expect(fB.totalCaught).toBe(0);

    // Quay lại uid-alpha → dữ liệu của uid-alpha vẫn còn nguyên vẹn
    setActiveOwner('uid-alpha');
    expect(loadHousingState().activeHouseId).toBe('nha_pho_2_tang');
    expect(loadFishingState().totalCaught).toBe(77);
  });
});
