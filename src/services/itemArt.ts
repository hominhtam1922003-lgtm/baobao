/**
 * Ảnh Bao đất nặn đang mặc/dùng từng món — nguồn duy nhất cho cả Tiệm,
 * sân Bao ở Hồ sơ và hero Bản đồ. Chỉ map món đã có ảnh đất nặn đúng
 * chuẩn (một con Bao duy nhất trong toàn app).
 */
export const ITEM_ART: Record<string, string> = {
  'tang-suit': 'bao/bao-tet.webp',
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
  'tiger-hat': 'items/art-tiger-hat.webp',
  'cool-shades': 'items/art-cool-shades.webp',
  'rain-boots': 'items/art-rain-boots.webp',
  'rattan-slippers': 'items/art-rattan-slippers.webp',
  'tiger-shoes': 'items/art-tiger-shoes.webp',
  'kungfu-cloth-shoes': 'items/art-kungfu-cloth-shoes.webp',
  'embroidered-shoes': 'items/art-embroidered-shoes.webp',
  'tanghulu': 'items/art-tanghulu.webp',
  'winter-fur-hat': 'items/art-winter-fur-hat.webp',
  'round-scholar': 'items/art-round-scholar.webp',
  'panda-earmuffs': 'items/art-panda-earmuffs.webp',
  'jade-hairpin': 'items/art-jade-hairpin.webp',
  'dragon-headband': 'items/art-dragon-headband.webp',
  'zhuangyuan-hat': 'items/art-zhuangyuan-hat.webp',
  'red-scarf': 'items/art-red-scarf.webp',
  'peach-hoodie': 'items/art-peach-hoodie.webp',
  'mint-sweater': 'items/art-mint-sweater.webp',
  'bamboo-cape': 'items/art-bamboo-cape.webp',
  'heart-blush': 'items/art-heart-blush.webp',
  'plum-sticker': 'items/art-plum-sticker.webp',
  'sleep-mask': 'items/art-sleep-mask.webp',
  'opera-mask': 'items/art-opera-mask.webp',
  'rattle-drum': 'items/art-rattle-drum.webp',
  'calligraphy-brush': 'items/art-calligraphy-brush.webp',
  'paper-kite': 'items/art-paper-kite.webp',
  'oil-paper-umbrella': 'items/art-oil-paper-umbrella.webp',
  'jade-flute': 'items/art-jade-flute.webp',
};

export function itemArtFor(itemId: string | undefined): string | undefined {
  if (!itemId || itemId === 'none') return undefined;
  return ITEM_ART[itemId];
}

/**
 * Lớp trong suốt full-canvas của từng món mặc được (hệ lớp): cùng khung
 * 640×640 với bao/bao-goc.webp, xếp chồng lên Bao gốc theo thứ tự slot.
 * Món có lớp ở đây thì mặc/gỡ/đổi ngay trên sân khấu, không cần ảnh chụp sẵn.
 */
export const ITEM_LAYER: Record<string, string> = {
  'bamboo-hat': 'layers/bamboo-hat.webp',
  'sakura-bow': 'layers/sakura-bow.webp',
  'tea-beret': 'layers/tea-beret.webp',
  'bunny-ears': 'layers/bunny-ears.webp',
  'chef-hat': 'layers/chef-hat.webp',
  'winter-fur-hat': 'layers/winter-fur-hat.webp',
  'panda-earmuffs': 'layers/panda-earmuffs.webp',
  'jade-hairpin': 'layers/jade-hairpin.webp',
  'dragon-headband': 'layers/dragon-headband.webp',
  'zhuangyuan-hat': 'layers/zhuangyuan-hat.webp',
  'explorer-cap': 'layers/explorer-cap.webp',
  'grad-cap': 'layers/grad-cap.webp',
  'crown': 'layers/crown.webp',
  'tiger-hat': 'layers/tiger-hat.webp',
  'school-uniform': 'layers/school-uniform.webp',
  'red-scarf': 'layers/red-scarf.webp',
  'peach-hoodie': 'layers/peach-hoodie.webp',
  'mint-sweater': 'layers/mint-sweater.webp',
  'bamboo-cape': 'layers/bamboo-cape.webp',
  'tang-suit': 'layers/tang-suit.webp',
  'pyjama-set': 'layers/pyjama-set.webp',
  'sport-set': 'layers/sport-set.webp',
  'kungfu-set': 'layers/kungfu-set.webp',
  'qipao-set': 'layers/qipao-set.webp',
  'hanfu-set': 'layers/hanfu-set.webp',
  'dragon-dance-set': 'layers/dragon-dance-set.webp',
  'heart-blush': 'layers/heart-blush.webp',
  'plum-sticker': 'layers/plum-sticker.webp',
  'sleep-mask': 'layers/sleep-mask.webp',
  'opera-mask': 'layers/opera-mask.webp',
  'star-glasses': 'layers/star-glasses.webp',
  'round-scholar': 'layers/round-scholar.webp',
  'cool-shades': 'layers/cool-shades.webp',
  'red-sneakers': 'layers/red-sneakers.webp',
  'rain-boots': 'layers/rain-boots.webp',
  'rattan-slippers': 'layers/rattan-slippers.webp',
  'tiger-shoes': 'layers/tiger-shoes.webp',
  'kungfu-cloth-shoes': 'layers/kungfu-cloth-shoes.webp',
  'embroidered-shoes': 'layers/embroidered-shoes.webp',
  'bamboo-shoot': 'layers/bamboo-shoot.webp',
  'boba-tea': 'layers/boba-tea.webp',
  'lantern-pin': 'layers/lantern-pin.webp',
  'orange-backpack': 'layers/orange-backpack.webp',
  'paper-fan': 'layers/paper-fan.webp',
  'music-notes': 'layers/music-notes.webp',
  'tanghulu': 'layers/tanghulu.webp',
  'rattle-drum': 'layers/rattle-drum.webp',
  'calligraphy-brush': 'layers/calligraphy-brush.webp',
  'paper-kite': 'layers/paper-kite.webp',
  'oil-paper-umbrella': 'layers/oil-paper-umbrella.webp',
  'jade-flute': 'layers/jade-flute.webp',
};

export function itemLayerFor(itemId: string | undefined): string | undefined {
  if (!itemId || itemId === 'none') return undefined;
  return ITEM_LAYER[itemId];
}

/**
 * Các món nền mà ảnh KHÔNG chứa Bao (cảnh trống) — chỉ những món này mới
 * được dùng làm phông sau lưng Bao trên sân khấu. Nền còn lại trong ảnh
 * đã có một Bao khác vẽ sẵn, đem làm phông sẽ thành hai Bao.
 */
export const EMPTY_BG: Record<string, true> = {
  'starry-night': true,
  'west-lake-bg': true,
  'great-wall-bg': true,
  'forbidden-city-bg': true,
};

/** true nếu nền này là cảnh trống, dùng làm phông sân khấu được. */
export function isEmptyBg(id: string): boolean {
  return EMPTY_BG[id] === true;
}

/** Đường dẫn bản thu nhỏ 208×208 của một lớp phụ kiện (layers/thumbs/…)
 * — chỉ dùng cho thẻ món ở Tiệm (hiển thị 104px); sân khấu vẫn dùng
 * lớp gốc 640×640. Sinh bằng tools/make_thumbs.py. */
export function layerThumbPath(layerPath: string): string {
  return layerPath.replace('layers/', 'layers/thumbs/');
}
