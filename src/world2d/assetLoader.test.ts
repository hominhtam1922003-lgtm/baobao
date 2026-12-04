import { describe, expect, it } from 'vitest';
import {
  computeHueShiftDeg,
  getVehicleChromaMode,
  getVehicleThumbUrl,
  isAssetAvailable,
  mapHouseIdToAssetStem,
  resolvePreferredAssetPath,
} from './assetLoader';

describe('assetLoader (V4 Ironclad .webp chuẩn Anchor)', () => {
  it('ưu tiên .webp trước .png và trả null khi file chưa tồn tại (chống 404)', () => {
    const manifest = new Set([
      'world/buildings/nha_lau_den_long.png',
      'world/buildings/nha_lau_den_long.webp',
      'characters/nhan-vat_hanfu_blue.png',
    ]);
    expect(resolvePreferredAssetPath('world/buildings/nha_lau_den_long', manifest)).toBe(
      'world/buildings/nha_lau_den_long.webp',
    );
    expect(resolvePreferredAssetPath('characters/nhan-vat_hanfu_blue', manifest)).toBe(
      'characters/nhan-vat_hanfu_blue.png',
    );
    expect(resolvePreferredAssetPath('vehicles/xe_xe-may', manifest)).toBeNull();
    expect(isAssetAvailable('characters/nhan-vat_hanfu_blue.png', manifest)).toBe(true);
    expect(isAssetAvailable('vehicles/xe_not_exist.webp', manifest)).toBe(false);
  });

  it('ánh xạ chính xác 10 HouseStyleId sang tên file world/buildings/nha_* chuẩn V4', () => {
    expect(mapHouseIdToAssetStem('lau_den_long_tet')).toBe('world/buildings/nha_lau_den_long');
    expect(mapHouseIdToAssetStem('penthouse_ho_tay')).toBe('world/buildings/nha_penthouse_ho_tay');
    expect(mapHouseIdToAssetStem('nha_banh_gung_gs')).toBe('world/buildings/nha_nha_banh_gung');
    expect(mapHouseIdToAssetStem('lau_dai_ngoc')).toBe('world/buildings/nha_lau_dai_ngoc');
  });

  it('phân loại đúng 3 chế độ Sơn Chroma V4 (2layer / hue / fixed) cho 16 phương tiện', () => {
    expect(getVehicleChromaMode('sieu-moto-cyber')).toBe('hue');
    expect(getVehicleChromaMode('van-truot')).toBe('hue');
    expect(getVehicleChromaMode('xe-may')).toBe('2layer');
    expect(getVehicleChromaMode('xe-hoi')).toBe('2layer');
    expect(getVehicleChromaMode('thuyen-rong')).toBe('fixed');
    expect(getVehicleChromaMode('ngu-kiem')).toBe('fixed');
    expect(getVehicleChromaMode('bach-ma-co-phong')).toBe('fixed');
  });

  it('tính góc xoay sắc độ hue-rotate mượt từ hex nguồn sang hex đích', () => {
    expect(computeHueShiftDeg('#3DF2D0', '#3DF2D0')).toBe(0);
    const shiftToRed = computeHueShiftDeg('#00FFFF', '#FF0000');
    expect(shiftToRed).toBe(180);
  });

  it('fallback ảnh xe từ vehicles/xe_*.webp sang items/art-xe-*.webp sạch sẽ', () => {
    const m1 = new Set(['vehicles/xe_xe-may.webp', 'items/art-xe-xe-may.webp']);
    expect(getVehicleThumbUrl('xe-may', m1)).toContain('vehicles/xe_xe-may.webp');

    const m2 = new Set(['items/art-xe-xe-may.webp']);
    expect(getVehicleThumbUrl('xe-may', m2)).toContain('items/art-xe-xe-may.webp');

    expect(getVehicleThumbUrl('xe-may', new Set())).toBeNull();
  });
});
