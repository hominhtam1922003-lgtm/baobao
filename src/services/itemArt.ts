/**
 * Ảnh Bao đất nặn đang mặc/dùng từng món — nguồn duy nhất cho cả Tiệm,
 * sân Bao ở Hồ sơ và hero Bản đồ. Chỉ map món đã có ảnh đất nặn đúng
 * chuẩn (một con Bao duy nhất trong toàn app).
 */
export const ITEM_ART: Record<string, string> = {
  'tang-suit': 'bao/bao-tet.webp',
  'mint-sweater': 'bao/set-muadong.webp',
  'school-uniform': 'bao/set-hocsinh.webp',
  'star-glasses': 'items/art-star-glasses.webp',
  'bamboo-shoot': 'items/art-bamboo-shoot.webp',
  'boba-tea': 'items/art-boba-tea.webp',
  'lantern-pin': 'items/art-lantern-pin.webp',
  'red-sneakers': 'items/art-red-sneakers.webp',
  'xe-dap': 'items/art-xe-dap.webp',
  'xe-may': 'items/art-xe-may.webp',
  'xe-hoi': 'items/art-xe-hoi.webp',
  'xe-lua': 'items/art-xe-lua.webp',
  'thuyen-rong': 'items/art-thuyen-rong.webp',
  'khinh-khi-cau': 'items/art-khinh-khi-cau.webp',
  'nha-tre': 'items/art-nha-tre.webp',
  'nha-co': 'items/art-nha-co.webp',
  'biet-thu': 'items/art-biet-thu.webp',
  'lau-dai': 'items/art-lau-dai.webp',
  'tu-hop-vien': 'items/art-tu-hop-vien.webp',
  'leu-mong-co': 'items/art-leu-mong-co.webp',
  'chef-hat': 'bao/set-daubep.webp',
  'kungfu-set': 'bao/set-kungfu.webp',
  'sakura-bow': 'items/art-sakura-bow.webp',
  'bunny-ears': 'items/art-bunny-ears.webp',
  'orange-backpack': 'items/art-orange-backpack.webp',
  'paper-fan': 'items/art-paper-fan.webp',
  'music-notes': 'items/art-music-notes.webp',
  'bamboo-grove': 'items/art-bamboo-grove.webp',
  'boba-cafe': 'items/art-boba-cafe.webp',
  'lantern-street': 'items/art-lantern-street.webp',
  'pyjama-set': 'bao/set-pyjama.webp',
  'sport-set': 'bao/set-thethao.webp',
  'crown': 'items/art-crown.webp',
  'bamboo-hat': 'items/art-bamboo-hat.webp',
  'qipao-set': 'bao/set-qipao.webp',
  'hanfu-set': 'bao/set-hanfu.webp',
  'starry-night': 'items/art-starry-night.webp',
  'west-lake-bg': 'items/art-west-lake-bg.webp',
  'great-wall-bg': 'items/art-great-wall-bg.webp',
  'forbidden-city-bg': 'items/art-forbidden-city-bg.webp',
  'dragon-dance-set': 'bao/set-dragon-dance.webp',
  'tea-beret': 'items/art-tea-beret.webp',
  'explorer-cap': 'items/art-explorer-cap.webp',
  'grad-cap': 'items/art-grad-cap.webp',
};

export function itemArtFor(itemId: string | undefined): string | undefined {
  if (!itemId || itemId === 'none') return undefined;
  return ITEM_ART[itemId];
}
