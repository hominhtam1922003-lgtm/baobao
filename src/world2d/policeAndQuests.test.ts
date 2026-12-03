import { beforeEach, describe, expect, it } from 'vitest';
import {
  addSnackToBag,
  getNpcQuestStatus,
  isLocalFriend,
  loadQuestStore,
  loadSnackBag,
  NIGHT_MARKET_DEALS,
  NPC_QUESTS,
  saveQuestStore,
  sendSafeDm,
  STREET_FOODS,
  toggleLocalFriend,
} from './npcQuests';
import { generatePinyin, validateZhPinyin } from './pinyinEngine';
import { buildBugReportMailto, createPoliceTicket, YUBAO_SUPPORT_EMAIL } from './policeReportModal';

describe('Police Report, NPC Quests, Street Foods, Night Market & Safe DM', () => {
  beforeEach(() => {
    const mem = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => {
          mem.set(k, String(v));
        },
        removeItem: (k: string) => {
          mem.delete(k);
        },
        clear: () => mem.clear(),
      },
    });
  });
  it('tạo phiếu báo cáo lỗi và dựng link mailto tới nihao@yubao.online', () => {
    expect(YUBAO_SUPPORT_EMAIL).toBe('nihao@yubao.online');
    const tk = createPoliceTicket({
      kind: 'bug_report',
      targetOrCategory: 'Đồ họa 2D',
      reason: 'Báo lỗi',
      details: 'Kiểm thử gửi mail báo lỗi',
      sceneName: 'Quảng Trường Ngọc Bảo',
    });
    expect(tk.id).toMatch(/^YB-BUG-\d{4}$/);
    const url = buildBugReportMailto(tk, 'Bao');
    expect(url.startsWith('mailto:nihao@yubao.online?subject=')).toBe(true);
    expect(decodeURIComponent(url)).toContain(tk.id);
  });

  it('toàn bộ câu thoại Nhiệm vụ NPC và Món hot lề đường đều có Pinyin chuẩn khớp Hán tự', () => {
    for (const q of NPC_QUESTS) {
      const pyIntro = generatePinyin(q.introZh);
      const pyDone = generatePinyin(q.doneZh);
      expect(validateZhPinyin(q.introZh, pyIntro).ok).toBe(true);
      expect(validateZhPinyin(q.doneZh, pyDone).ok).toBe(true);
    }
    for (const f of STREET_FOODS) {
      expect(validateZhPinyin(f.nameZh, f.py).ok).toBe(true);
      expect(validateZhPinyin(f.eatZh, generatePinyin(f.eatZh)).ok).toBe(true);
    }
    expect(NIGHT_MARKET_DEALS.length).toBeGreaterThanOrEqual(6);
  });

  it('luồng nhận nhiệm vụ giao món ăn, mua món vào túi -> trạng thái ready', () => {
    saveQuestStore({ active: ['q-an-tanghulu'], completed: [] });
    addSnackToBag('food_tanghulu', 1);
    expect(loadSnackBag().food_tanghulu).toBeGreaterThanOrEqual(1);
    const st = getNpcQuestStatus('plaza-an');
    expect(st?.status).toBe('ready');
    expect(loadQuestStore().active).toContain('q-an-tanghulu');
  });

  it('kết bạn cục bộ và nhắn tin riêng 1-1 có kiểm duyệt an toàn', () => {
    const added = toggleLocalFriend({ id: 'plaza-minh', name: 'Minh Khôi', roleVi: 'Cử Nhân' });
    expect(added).toBe(true);
    expect(isLocalFriend('plaza-minh')).toBe(true);

    const blocked = sendSafeDm('plaza-minh', 'Minh Khôi', 'nhắn zalo 0912345678 nhé');
    expect(blocked.ok).toBe(false);

    const okRes = sendSafeDm('plaza-minh', 'Minh Khôi', '你好！一起去夜市玩吗？');
    expect(okRes.ok).toBe(true);
    expect(okRes.thread.length).toBeGreaterThanOrEqual(2);
    expect(okRes.thread[okRes.thread.length - 1].from).toBe('them');
  });
});
