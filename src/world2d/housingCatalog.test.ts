import { describe, expect, it } from 'vitest';
import {
  checkFurnitureEligibility,
  FURNITURE_BY_ID,
  FURNITURE_CATALOG,
  getFurnitureSellRefundXu,
  isHousingItemLockedJadeAllowed,
  LIMITED_HOUSE_IDS,
  normalizeHouseId,
  SURFACE_PACKS,
  WORLD_HOUSE_BY_ID,
  WORLD_HOUSES,
} from './housingCatalog';
import {
  applySurfaceToRoom,
  computeHomeScore,
  createDefaultHousingState,
  getRotatedFootprint,
  nextHousingUid,
  placeInventoryItem,
  rotatePlacedItem,
  sellInventoryFurniture,
  storePlacedItemToInventory,
} from './housingState';

describe('Phần C — Danh mục 10 Nhà Riêng mới & Luật Nội thất phụ thuộc hạ tầng', () => {
  it('chốt đúng 10 loại nhà mới (4 Xu · 4 Ngọc · 2 LIMITED) với đúng giá & số tầng/phòng theo đặc tả', () => {
    expect(WORLD_HOUSES).toHaveLength(10);

    const expected: Array<[string, 'xu' | 'jade', number, number, number, boolean]> = [
      ['leu_tranh_nho', 'xu', 6000, 1, 1, false],
      ['nha_go_ven_ho', 'xu', 18000, 1, 2, false],
      ['nha_pho_2_tang', 'xu', 45000, 2, 4, false],
      ['biet_thu_vuon', 'xu', 90000, 2, 5, false],
      ['can_ho_cao_cap', 'jade', 240, 1, 3, false],
      ['penthouse_ho_tay', 'jade', 450, 2, 4, false],
      ['biet_thu_bien', 'jade', 650, 2, 5, false],
      ['lau_dai_ngoc', 'jade', 900, 3, 7, false],
      ['nha_banh_gung', 'jade', 380, 1, 2, true],
      ['lau_den_long', 'jade', 380, 2, 3, true],
    ];

    for (const [id, currency, price, floors, roomCount, limited] of expected) {
      const h = WORLD_HOUSE_BY_ID.get(id as never);
      expect(h, id).toBeDefined();
      expect(h!.currency, id).toBe(currency);
      expect(h!.price, id).toBe(price);
      expect(h!.infra.floors, id).toBe(floors);
      expect(h!.rooms.length, id).toBe(roomCount);
      expect(Boolean(h!.limited), id).toBe(limited);
    }

    expect(LIMITED_HOUSE_IDS).toEqual(['nha_banh_gung', 'lau_den_long']);
    // 8 mẫu nhà cũ phải chuyển êm về leu_tranh_nho
    expect(normalizeHouseId('nha_tre_co')).toBe('leu_tranh_nho');
    expect(normalizeHouseId('nha_lau_dai')).toBe('leu_tranh_nho');
  });

  it('kiểm tra luật hạ tầng nhà chính xác (máy giặt · máy lạnh · bồn tắm · bếp · TV lớn · piano · bể cá)', () => {
    const leu = WORLD_HOUSE_BY_ID.get('leu_tranh_nho')!;
    const go = WORLD_HOUSE_BY_ID.get('nha_go_ven_ho')!;
    const pho = WORLD_HOUSE_BY_ID.get('nha_pho_2_tang')!;
    const vuon = WORLD_HOUSE_BY_ID.get('biet_thu_vuon')!;
    const bien = WORLD_HOUSE_BY_ID.get('biet_thu_bien')!;

    const washer = FURNITURE_BY_ID.get('washer_front_load')!;
    const ac = FURNITURE_BY_ID.get('ac_bedroom_mint')!;
    const tub = FURNITURE_BY_ID.get('bathtub_ceramic')!;
    const stove = FURNITURE_BY_ID.get('stove_double_induct')!;
    const tv65 = FURNITURE_BY_ID.get('tv_wall_65')!;
    const piano = FURNITURE_BY_ID.get('piano_grand_concert')!;
    const tank = FURNITURE_BY_ID.get('aquarium_large_2m')!;

    // Lều Tranh Nhỏ: không máy lạnh, không máy giặt, không bồn tắm, không TV lớn
    expect(checkFurnitureEligibility(leu, washer).allowed).toBe(false);
    expect(checkFurnitureEligibility(leu, ac).allowed).toBe(false);
    expect(checkFurnitureEligibility(leu, tub).allowed).toBe(false);
    expect(checkFurnitureEligibility(leu, tv65).allowed).toBe(false);

    // Nhà Gỗ Ven Hồ: 1 máy lạnh OK, vượt trần 1 bị chặn; không máy giặt (ghi rõ lý do)
    expect(checkFurnitureEligibility(go, ac, 0).allowed).toBe(true);
    expect(checkFurnitureEligibility(go, ac, 1).allowed).toBe(false);
    const goWasher = checkFurnitureEligibility(go, washer);
    expect(goWasher.allowed).toBe(false);
    expect(goWasher.reasonVi).toContain('Nhà Gỗ Ven Hồ');
    expect(goWasher.reasonVi).toContain('điểm nước');

    // Nhà Phố 2 Tầng: máy giặt ✓, bồn tắm ✓, bếp riêng ✓, máy lạnh ×2, chưa có bể cá lớn / piano
    expect(checkFurnitureEligibility(pho, washer).allowed).toBe(true);
    expect(checkFurnitureEligibility(pho, tub).allowed).toBe(true);
    expect(checkFurnitureEligibility(pho, stove).allowed).toBe(true);
    expect(checkFurnitureEligibility(pho, ac, 1).allowed).toBe(true);
    expect(checkFurnitureEligibility(pho, ac, 2).allowed).toBe(false);
    expect(checkFurnitureEligibility(pho, tank).allowed).toBe(false);
    expect(checkFurnitureEligibility(pho, piano).allowed).toBe(false);

    // Biệt Thự Vườn: có bể cá lớn ✓ nhưng chưa có piano
    expect(checkFurnitureEligibility(vuon, tank).allowed).toBe(true);
    expect(checkFurnitureEligibility(vuon, piano).allowed).toBe(false);

    // Biệt Thự Biển: có cả piano ✓ và bể cá lớn ✓
    expect(checkFurnitureEligibility(bien, piano).allowed).toBe(true);
    expect(checkFurnitureEligibility(bien, tank).allowed).toBe(true);
  });

  it('luật bán lại 50% Xu cho đồ mua thêm; chặn bán đồ mặc định và đồ Ngọc; kiểm tra Ngọc Khóa', () => {
    const sofa = FURNITURE_BY_ID.get('sofa_warm_fabric')!;
    const piano = FURNITURE_BY_ID.get('piano_grand_concert')!;

    expect(getFurnitureSellRefundXu(sofa, true).canSell).toBe(false);
    expect(getFurnitureSellRefundXu(sofa, false)).toEqual({ canSell: true, refundXu: 1200 });
    expect(getFurnitureSellRefundXu(piano, false).canSell).toBe(false);

    // Tất cả 6 nhà Ngọc/LIMITED đều > 150 Ngọc hoặc LIMITED -> KHÔNG dùng Ngọc Khóa
    for (const h of WORLD_HOUSES.filter((x) => x.currency === 'jade')) {
      expect(isHousingItemLockedJadeAllowed(h.currency, h.price, h.limited), h.id).toBe(false);
    }
    // Piano 85 Ngọc không LIMITED -> cho dùng Ngọc Khóa
    expect(isHousingItemLockedJadeAllowed('jade', 85, false)).toBe(true);
  });

  it('đặt đồ theo lưới, xoay 4 hướng, cất kho, ốp 3 lớp bề mặt & tính Điểm Nhà + Bộ sưu tập', () => {
    const state = createDefaultHousingState();
    const uid = nextHousingUid('test');
    state.inventory.push({ uid, itemId: 'desk_study_oak' });

    // Đặt Bàn Học (2x1) vào ô (4, 3) của phòng chung (8x5)
    expect(placeInventoryItem(state, 'common', uid, 4, 3, 0).ok).toBe(true);
    expect(state.inventory.length).toBe(0);

    // Xoay 90° -> footprint thành 1x2 vẫn lọt lưới 8x5
    const rotRes = rotatePlacedItem(state, 'common', uid);
    expect(rotRes.ok).toBe(true);
    expect(rotRes.rot).toBe(1);
    expect(getRotatedFootprint({ widthCells: 2, heightCells: 3 }, 1)).toEqual({ w: 3, h: 2 });

    // Cất kho & bán lại 50% Xu (1600 -> 800 Xu)
    expect(storePlacedItemToInventory(state, 'common', uid).ok).toBe(true);
    const sellRes = sellInventoryFurniture(state, uid);
    expect(sellRes.ok).toBe(true);
    expect(sellRes.refundXu).toBe(800);

    // 7 bộ bề mặt có giá 500–8.000 Xu
    expect(SURFACE_PACKS).toHaveLength(7);
    for (const s of SURFACE_PACKS) {
      expect(s.priceXu).toBeGreaterThanOrEqual(500);
      expect(s.priceXu).toBeLessThanOrEqual(8000);
    }

    // Ốp bề mặt cần sở hữu đủ gói (1 bộ / 1 phòng)
    expect(applySurfaceToRoom(state, 'common', 'wallpaper', 'surf_bien_xanh').ok).toBe(false);
    state.ownedSurfacePacks['surf_bien_xanh'] = 1;
    expect(applySurfaceToRoom(state, 'common', 'wallpaper', 'surf_bien_xanh').ok).toBe(true);

    // Tính Điểm Nhà với bộ chủ đề go_am hoàn thiện (3 lớp go_am + 3 món mặc định go_am)
    state.layouts.leu_tranh_nho!.surfaces.common = {
      wallpaper: 'surf_go_am',
      floor: 'surf_go_am',
      ceiling: 'surf_go_am',
    };
    const score = computeHomeScore(state);
    expect(score.themeBonusScore).toBe(150);
    expect(score.completedThemes.length).toBe(1);
    expect(score.totalScore).toBeGreaterThan(200);
  });

  it('mọi nội thất mặc định của 10 nhà đều tồn tại trong FURNITURE_CATALOG', () => {
    for (const h of WORLD_HOUSES) {
      for (const df of h.defaultFurniture) {
        expect(FURNITURE_BY_ID.has(df.itemId), `${h.id}:${df.itemId}`).toBe(true);
      }
    }
    expect(FURNITURE_CATALOG.length).toBeGreaterThanOrEqual(30);
  });
});
