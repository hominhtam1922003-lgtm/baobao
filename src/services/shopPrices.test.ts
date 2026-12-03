import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  JADE_QUICK_PRICES,
  JADE_SHOP_PRICES,
  LIMITED_ITEM_IDS,
  SHOP_BY_ID,
  SHOP_CATALOG,
  isShopItemLockedJadeAllowed,
  scaleShopXuPrice,
} from './shopCatalog';
import { isLimitedItemOpen, refreshLimitedStatus } from './shopApi';

/**
 * Đối chiếu bảng giá 03/12 (SPEC-CAU-CA-YUBAO.md mục 7):
 * - Giá Ngọc giữ nguyên 19 mục hợp đồng Worker.
 * - Giá Xu nâng theo bảng hệ số: <200 ×5 · 200–1.000 ×4 · 1.001–5.000 ×3 · >5.000 ×2,5
 *   (riêng 2 ví dụ in đậm trong spec: xe-dap 1.500 → 6.000, nha-tre 2.500 → 10.000).
 */
const JADE_CONTRACT: Record<string, number> = {
  // 14 món xe/nhà — giá Ngọc chính thức (GIỮ NGUYÊN)
  'xe-may': 120,
  'leu-mong-co': 150,
  'nha-co': 180,
  'thuyen-rong': 220,
  'nha-bang': 240,
  'xe-hoi': 260,
  'khinh-khi-cau': 320,
  'xe-buyt': 340,
  'xe-lua': 380,
  'biet-thu': 450,
  'nha-cay': 620,
  'tu-hop-vien': 650,
  'nha-may': 780,
  'lau-dai': 900,
  // 5 món Xu — giá mở nhanh bằng Ngọc (GIỮ NGUYÊN)
  crown: 60,
  'hanfu-set': 55,
  'dragon-dance-set': 70,
  'great-wall-bg': 50,
  'forbidden-city-bg': 60,
};

const XU_EXPECTED: Record<string, number> = {
  'xe-dap': 6000,
  'nha-tre': 10000,
  'bamboo-hat': 250,
  'sakura-bow': 500,
  'tea-beret': 880,
  'bunny-ears': 1120,
  'chef-hat': 1360,
  'explorer-cap': 1800,
  'grad-cap': 2200,
  crown: 9000,
  'red-scarf': 450,
  'peach-hoodie': 1040,
  'mint-sweater': 1280,
  'school-uniform': 1800,
  'tang-suit': 3000,
  'panda-hoodie': 1560,
  'raincoat': 1840,
  'red-tang-top': 1360,
  'bamboo-cape': 5700,
  'heart-blush': 550,
  'round-scholar': 960,
  'star-glasses': 1400,
  'cool-shades': 4500,
  'bamboo-shoot': 225,
  'boba-tea': 800,
  'lantern-pin': 1200,
  'orange-backpack': 1600,
  'paper-fan': 2240,
  'music-notes': 5100,
  'bamboo-grove': 950,
  'boba-cafe': 1280,
  'lantern-street': 2200,
  'starry-night': 6600,
  'panda-earmuffs': 900,
  'tiger-hat': 960,
  'jade-hairpin': 1200,
  'winter-fur-hat': 1280,
  'dragon-headband': 1520,
  'zhuangyuan-hat': 2600,
  'plum-sticker': 300,
  'sleep-mask': 650,
  'opera-mask': 2480,
  'pyjama-set': 1200,
  'sport-set': 1440,
  'kungfu-set': 1920,
  'qipao-set': 2800,
  'hanfu-set': 3400,
  'dragon-dance-set': 7800,
  tanghulu: 500,
  'rattle-drum': 700,
  'calligraphy-brush': 880,
  'paper-kite': 1360,
  'oil-paper-umbrella': 1920,
  'jade-flute': 2600,
  'rattan-slippers': 250,
  'rain-boots': 850,
  'tiger-shoes': 840,
  'red-sneakers': 920,
  'kungfu-cloth-shoes': 1000,
  'embroidered-shoes': 1160,
  'west-lake-bg': 1920,
  'great-wall-bg': 3000,
  'forbidden-city-bg': 3600,
  'lion-dance-hat': 2240,
  'tangerine-hat': 1040,
  'peach-blossom-crown': 1680,
  'couplet-headband': 800,
  'red-envelope': 600,
  'peach-branch': 1360,
  'mini-lantern': 1120,
  'red-embroidered-shoes': 1080,
};

const POSE_XU_EXPECTED: Record<string, number> = {
  'pose-walk': 600,
  'pose-sit': 800,
  'pose-use-prop': 950,
  'pose-sleep': 880,
  'pose-photo': 1040,
  'pose-dance': 1280,
  'pose-kungfu': 1520,
};

const LIMITED_EXPECTED = [
  'lau-dai',
  'thuyen-rong',
  'xe-lua',
  'dragon-dance-set',
  'starry-night',
  'forbidden-city-bg',
];

describe('bảng giá Tiệm 02/12 — đối chiếu hợp đồng Worker', () => {
  it('JADE_SHOP_PRICES phía app khớp đúng 19 mục hợp đồng', () => {
    expect(JADE_SHOP_PRICES).toEqual(JADE_CONTRACT);
    expect(JADE_QUICK_PRICES).toEqual({
      crown: 60,
      'hanfu-set': 55,
      'dragon-dance-set': 70,
      'great-wall-bg': 50,
      'forbidden-city-bg': 60,
    });
  });

  it('mọi món có currency tường minh; đúng 14 món Ngọc với giá chính thức', () => {
    for (const item of SHOP_CATALOG) {
      expect(['xu', 'jade'], item.id).toContain(item.currency);
    }
    const jadeItems = SHOP_CATALOG.filter((i) => i.currency === 'jade');
    expect(jadeItems.map((i) => i.id).sort()).toEqual(
      ['xe-may', 'leu-mong-co', 'nha-co', 'thuyen-rong', 'xe-hoi', 'khinh-khi-cau', 'xe-lua', 'biet-thu', 'tu-hop-vien', 'lau-dai', 'nha-cay', 'nha-may', 'nha-bang', 'xe-buyt'].sort()
    );
    for (const item of jadeItems) {
      expect(item.price, item.id).toBe(JADE_CONTRACT[item.id]);
    }
    // Ngoại lệ giữ Xu trong nhóm xe/nhà:
    expect(SHOP_BY_ID.get('xe-dap')?.currency).toBe('xu');
    expect(SHOP_BY_ID.get('nha-tre')?.currency).toBe('xu');
  });

  it('68 món Xu khớp bảng giá mới (gồm 4 món giữ nguyên + xe đạp/nhà tre đắt + 8 món Tết 02/12)', () => {
    const xuItems = SHOP_CATALOG.filter((i) => i.currency === 'xu' && !i.exclusiveSource && i.slot !== 'pose');
    expect(xuItems.length).toBe(71);
    for (const item of xuItems) {
      expect(item.price, item.id).toBe(XU_EXPECTED[item.id]);
    }
  });

  it('đúng 6 món LIMITED; Set Nguyệt Thần giữ giá 0 + độc quyền Sổ Mùa', () => {
    expect([...LIMITED_ITEM_IDS].sort()).toEqual([...LIMITED_EXPECTED].sort());
    const moon = SHOP_CATALOG.filter((i) => i.exclusiveSource === 'monthly-pass');
    expect(moon.length).toBe(5);
    for (const item of moon) {
      expect(item.price).toBe(0);
    }
    const poseItems = SHOP_CATALOG.filter((i) => i.slot === 'pose');
    expect(poseItems.length).toBe(7);
    for (const item of poseItems) {
      expect(item.price, item.id).toBe(POSE_XU_EXPECTED[item.id]);
    }
    expect(SHOP_CATALOG.length).toBe(97);
  });

  it('quy tắc Ngọc Khóa OK (mục 7) & hàm scaleShopXuPrice khớp đặc tả', () => {
    expect(scaleShopXuPrice(100)).toBe(500);
    expect(scaleShopXuPrice(500)).toBe(2000);
    expect(scaleShopXuPrice(1500, 'xe-dap')).toBe(6000);
    expect(scaleShopXuPrice(2500, 'nha-tre')).toBe(10000);
    expect(scaleShopXuPrice(2000)).toBe(6000);
    expect(scaleShopXuPrice(6000)).toBe(15000);

    // Không LIMITED và ≤ 150 Ngọc → cho dùng Ngọc Khóa
    expect(isShopItemLockedJadeAllowed('xe-may')).toBe(true);
    expect(isShopItemLockedJadeAllowed('leu-mong-co')).toBe(true);
    expect(isShopItemLockedJadeAllowed('crown')).toBe(true);
    expect(isShopItemLockedJadeAllowed('hanfu-set')).toBe(true);
    expect(isShopItemLockedJadeAllowed('great-wall-bg')).toBe(true);
    // LIMITED hoặc > 150 Ngọc → CHỈ Ngọc nạp
    expect(isShopItemLockedJadeAllowed('nha-co')).toBe(false);
    expect(isShopItemLockedJadeAllowed('xe-hoi')).toBe(false);
    expect(isShopItemLockedJadeAllowed('lau-dai')).toBe(false);
    expect(isShopItemLockedJadeAllowed('dragon-dance-set')).toBe(false);
    expect(isShopItemLockedJadeAllowed('forbidden-city-bg')).toBe(false);
  });
});

describe('shopApi — trạng thái LIMITED fail-closed', () => {
  const origFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = origFetch;
    vi.restoreAllMocks();
  });

  it('chưa đọc dữ liệu → mọi món limited đều khoá', () => {
    expect(isLimitedItemOpen('lau-dai')).toBe(false);
  });

  it('Worker báo đóng → khoá; báo mở → mở đúng món đó', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, open: { 'lau-dai': false, 'xe-lua': true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    await refreshLimitedStatus();
    expect(isLimitedItemOpen('lau-dai')).toBe(false);
    expect(isLimitedItemOpen('xe-lua')).toBe(true);
    expect(isLimitedItemOpen('thuyen-rong')).toBe(false);
  });

  it('đọc lỗi (mạng / HTTP) → khoá hết, không ném lỗi ra ngoài', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(refreshLimitedStatus()).resolves.toEqual({});
    expect(isLimitedItemOpen('xe-lua')).toBe(false);

    globalThis.fetch = vi.fn().mockResolvedValue(new Response('err', { status: 500 }));
    await expect(refreshLimitedStatus()).resolves.toEqual({});
    expect(isLimitedItemOpen('lau-dai')).toBe(false);
  });
});
