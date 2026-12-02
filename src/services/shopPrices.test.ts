import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  JADE_QUICK_PRICES,
  JADE_SHOP_PRICES,
  LIMITED_ITEM_IDS,
  SHOP_BY_ID,
  SHOP_CATALOG,
} from './shopCatalog';
import { isLimitedItemOpen, refreshLimitedStatus } from './shopApi';

/**
 * Đối chiếu bảng giá 02/12 (bản sửa đã duyệt) — phía app phải khớp 100%
 * hợp đồng Worker: JADE_SHOP_PRICES 15 mục + SHOP_ITEM_CATALOG (giá Xu /
 * currency / jadePrice). Lệch một số là mua lỗi ở server.
 */
const JADE_CONTRACT: Record<string, number> = {
  // 14 món xe/nhà — giá Ngọc chính thức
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
  // 5 món Xu — giá mở nhanh bằng Ngọc
  crown: 60,
  'hanfu-set': 55,
  'dragon-dance-set': 70,
  'great-wall-bg': 50,
  'forbidden-city-bg': 60,
};

const XU_EXPECTED: Record<string, number> = {
  'xe-dap': 1500,
  'nha-tre': 2500,
  'bamboo-hat': 50,
  'sakura-bow': 100,
  'tea-beret': 220,
  'bunny-ears': 280,
  'chef-hat': 340,
  'explorer-cap': 450,
  'grad-cap': 550,
  crown: 3000,
  'red-scarf': 90,
  'peach-hoodie': 260,
  'mint-sweater': 320,
  'school-uniform': 450,
  'tang-suit': 750,
  'panda-hoodie': 390,
  'raincoat': 460,
  'red-tang-top': 340,
  'bamboo-cape': 1900,
  'heart-blush': 110,
  'round-scholar': 240,
  'star-glasses': 350,
  'cool-shades': 1500,
  'bamboo-shoot': 45,
  'boba-tea': 160,
  'lantern-pin': 300,
  'orange-backpack': 400,
  'paper-fan': 560,
  'music-notes': 1700,
  'bamboo-grove': 190,
  'boba-cafe': 320,
  'lantern-street': 550,
  'starry-night': 2200,
  'panda-earmuffs': 180,
  'tiger-hat': 240,
  'jade-hairpin': 300,
  'winter-fur-hat': 320,
  'dragon-headband': 380,
  'zhuangyuan-hat': 650,
  'plum-sticker': 60,
  'sleep-mask': 130,
  'opera-mask': 620,
  'pyjama-set': 300,
  'sport-set': 360,
  'kungfu-set': 480,
  'qipao-set': 700,
  'hanfu-set': 850,
  'dragon-dance-set': 2600,
  tanghulu: 100,
  'rattle-drum': 140,
  'calligraphy-brush': 220,
  'paper-kite': 340,
  'oil-paper-umbrella': 480,
  'jade-flute': 650,
  'rattan-slippers': 50,
  'rain-boots': 170,
  'tiger-shoes': 210,
  'red-sneakers': 230,
  'kungfu-cloth-shoes': 250,
  'embroidered-shoes': 290,
  'west-lake-bg': 480,
  'great-wall-bg': 750,
  'forbidden-city-bg': 900,
  // Đợt Tết 02/12 — 8 món mới của Hades
  'lion-dance-hat': 560,
  'tangerine-hat': 260,
  'peach-blossom-crown': 420,
  'couplet-headband': 160,
  'red-envelope': 120,
  'peach-branch': 340,
  'mini-lantern': 280,
  'red-embroidered-shoes': 270,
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
    expect(SHOP_CATALOG.length).toBe(97);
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
