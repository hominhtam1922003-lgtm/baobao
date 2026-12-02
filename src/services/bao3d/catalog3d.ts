import type { Bao3DItemSpec } from './types';

/**
 * Đặc tả 3D cho các món trong SHOP_CATALOG.
 * - Khi chưa có file .glb, engine tự dựng bản 3D đất nặn chi tiết từ proceduralItems.ts.
 * - Khi bạn xuất file .glb từ Blender/TRELLIS vào public/models/<id>.glb và điền glbPath,
 *   engine tự động ưu tiên nạp .glb mà không cần sửa code sân khấu.
 */
export const CATALOG_3D: Record<string, Bao3DItemSpec> = {
  // ===== MŨ & ĐẦU (hat) =====
  'bamboo-hat': {
    id: 'bamboo-hat',
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    chromas: [
      { id: 'gold', label: 'Tre vàng', hex: '#E9C46A', accentHex: '#E76F51' },
      { id: 'mint', label: 'Tre non', hex: '#A7D7A7', accentHex: '#2A9D8F' },
      { id: 'peach', label: 'Hoa đào', hex: '#F4B6C2', accentHex: '#FF6B81' },
    ],
    interaction: { zh: '戴上竹笠出发吧！', py: 'Dài shàng zhú lì chū fā ba!', vi: 'Đội nón lá tre lên đường thôi!', anim: 'bounce' },
  },
  'sakura-bow': {
    id: 'sakura-bow',
    slot: 'hat',
    socket: 'socket_hat',
    rarityFx: 'sakura',
    chromas: [
      { id: 'sakura', label: 'Hồng đào', hex: '#FF8FAB', accentHex: '#FFE5EC' },
      { id: 'sky', label: 'Xanh mây', hex: '#7BDFF2', accentHex: '#EFF7F6' },
      { id: 'gold', label: 'Vàng nắng', hex: '#FFD166', accentHex: '#FFF6D6' },
    ],
    interaction: { zh: '樱花结真好看！', py: 'Yīng huā jié zhēn hǎo kàn!', vi: 'Nơ hoa anh đào xinh quá đi!', anim: 'sparkle' },
  },
  'tea-beret': {
    id: 'tea-beret',
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    chromas: [
      { id: 'matcha', label: 'Trà xanh', hex: '#52B788', accentHex: '#2D6A4F' },
      { id: 'berry', label: 'Dâu đỏ', hex: '#E63946', accentHex: '#9B2226' },
      { id: 'cream', label: 'Kem sữa', hex: '#E9D8A6', accentHex: '#CA6702' },
    ],
  },
  'bunny-ears': {
    id: 'bunny-ears',
    glbPath: 'models/bunny-ears.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    hideEars: true,
    hideHairTuft: true,
    chromas: [
      { id: 'white', label: 'Thỏ trắng', hex: '#FFF9F2', accentHex: '#FF9EB5' },
      { id: 'pink', label: 'Thỏ hồng', hex: '#FFC2D4', accentHex: '#FF6B81' },
      { id: 'lavender', label: 'Tím pastel', hex: '#D8BBFF', accentHex: '#9D4EDD' },
    ],
    interaction: { zh: '小兔子跳跳跳！', py: 'Xiǎo tù zi tiào tiào tiào!', vi: 'Thỏ con nhảy tưng tưng nè!', anim: 'bounce' },
  },
  'chef-hat': {
    id: 'chef-hat',
    glbPath: 'models/chef-hat.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    interaction: { zh: '今天做小笼包！', py: 'Jīn tiān zuò xiǎo lóng bāo!', vi: 'Hôm nay đầu bếp Bao làm tiểu long bao!', anim: 'bounce' },
  },
  'grad-cap': {
    id: 'grad-cap',
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    rarityFx: 'stars',
    interaction: { zh: '学霸上线！', py: 'Xué bà shàng xiàn!', vi: 'Học bá tiếng Trung lên sóng!', anim: 'sparkle' },
  },
  crown: {
    id: 'crown',
    glbPath: 'models/crown.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    metallic: true,
    rarityFx: 'gold',
    chromas: [
      { id: 'gold', label: 'Hoàng kim', hex: '#FFD147', accentHex: '#E63946' },
      { id: 'rose', label: 'Vàng hồng', hex: '#F4A29E', accentHex: '#56CFE1' },
      { id: 'ice', label: 'Bạch kim', hex: '#D6ECFA', accentHex: '#4EA8DE' },
    ],
    interaction: { zh: '我是中文小国王！', py: 'Wǒ shì Zhōng wén xiǎo guó wáng!', vi: 'Bao là vị vua tiếng Trung tí hon!', anim: 'sparkle' },
  },
  'winter-fur-hat': {
    id: 'winter-fur-hat',
    glbPath: 'models/winter-fur-hat.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    hideEars: true,
    hideHairTuft: true,
    chromas: [
      { id: 'red', label: 'Đỏ ấm', hex: '#D94E4E', accentHex: '#FFF5E8' },
      { id: 'navy', label: 'Xanh đêm', hex: '#3D5A80', accentHex: '#FFF5E8' },
    ],
  },

  // ===== KÍNH & MẶT (glasses) =====
  'cool-shades': {
    id: 'cool-shades',
    glbPath: 'models/cool-shades.glb',
    glbFit: { preservePivot: true },
    slot: 'glasses',
    socket: 'socket_glasses',
    rarityFx: 'stars',
    chromas: [
      { id: 'noir', label: 'Đen ngầu', hex: '#24252E', accentHex: '#3B82F6' },
      { id: 'sunset', label: 'Hoàng hôn', hex: '#FF6B6B', accentHex: '#FFD166' },
    ],
    interaction: { zh: '酷不酷？', py: 'Kù bu kù?', vi: 'Ngầu không bạn ơi?', anim: 'sparkle' },
  },
  'star-glasses': {
    id: 'star-glasses',
    glbPath: 'models/star-glasses.glb',
    glbFit: { preservePivot: true },
    slot: 'glasses',
    socket: 'socket_glasses',
    rarityFx: 'stars',
    chromas: [
      { id: 'cyan', label: 'Sao xanh', hex: '#1CB0F6', accentHex: '#FFD166' },
      { id: 'pink', label: 'Sao hồng', hex: '#FF6B81', accentHex: '#FFE066' },
    ],
  },
  'round-scholar': {
    id: 'round-scholar',
    slot: 'glasses',
    socket: 'socket_glasses',
    metallic: true,
  },
  'heart-blush': {
    id: 'heart-blush',
    slot: 'glasses',
    socket: 'socket_glasses',
    rarityFx: 'sakura',
  },

  // ===== TRANG PHỤC (outfit — ôm dáng quả lê + tay áo đi theo tay!) =====
  'red-scarf': {
    id: 'red-scarf',
    slot: 'outfit',
    chromas: [
      { id: 'red', label: 'Đào ấm', hex: '#E64961', accentHex: '#FFD166' },
      { id: 'mint', label: 'Lá tre', hex: '#1FC8A9', accentHex: '#FFF6D6' },
      { id: 'sky', label: 'Xanh dương', hex: '#1CB0F6', accentHex: '#FFFFFF' },
    ],
  },
  'peach-hoodie': {
    id: 'peach-hoodie',
    slot: 'outfit',
    chromas: [
      { id: 'peach', label: 'Đào pastel', hex: '#FF9EAA', accentHex: '#FFF7F0' },
      { id: 'mint', label: 'Xanh mint', hex: '#6EE7B7', accentHex: '#FFF7F0' },
      { id: 'butter', label: 'Vàng bơ', hex: '#FDE047', accentHex: '#FFF7F0' },
      { id: 'lilac', label: 'Tím sữa', hex: '#C4B5FD', accentHex: '#FFF7F0' },
    ],
    interaction: { zh: '卫衣软乎乎的！', py: 'Wèi yī ruǎn hū hū de!', vi: 'Áo hoodie mềm ấm quá trời!', anim: 'bounce' },
  },
  'mint-sweater': {
    id: 'mint-sweater',
    slot: 'outfit',
    chromas: [
      { id: 'mint', label: 'Lá tre', hex: '#4AD6B8', accentHex: '#FFF9F0' },
      { id: 'coral', label: 'San hô', hex: '#FF8577', accentHex: '#FFF9F0' },
      { id: 'cream', label: 'Sữa ấm', hex: '#F5E6CC', accentHex: '#2A9D8F' },
    ],
  },
  'tang-suit': {
    id: 'tang-suit',
    slot: 'outfit',
    rarityFx: 'lantern',
    chromas: [
      { id: 'imperial', label: 'Đỏ lễ hội', hex: '#D62828', accentHex: '#FFC531' },
      { id: 'jade', label: 'Ngọc bích', hex: '#1B998B', accentHex: '#FFD166' },
      { id: 'royal', label: 'Lam hoàng gia', hex: '#2B59C3', accentHex: '#FFD166' },
    ],
    interaction: { zh: '新年好，恭喜发财！', py: 'Xīn nián hǎo, gōng xǐ fā cái!', vi: 'Chúc mừng năm mới, học giỏi phát tài!', anim: 'sparkle' },
  },
  'bamboo-cape': {
    id: 'bamboo-cape',
    slot: 'outfit',
    socket: 'socket_back',
    rarityFx: 'gold',
    chromas: [
      { id: 'hero-green', label: 'Siêu nhân tre', hex: '#1FC8A9', accentHex: '#FFD147' },
      { id: 'hero-red', label: 'Siêu nhân đỏ', hex: '#FF4D6D', accentHex: '#FFD147' },
    ],
    interaction: { zh: '超级熊猫出发！', py: 'Chāo jí xióng māo chū fā!', vi: 'Siêu nhân gấu trúc cất cánh!', anim: 'sparkle' },
  },

  // ===== PHỤ KIỆN CẦM TAY (prop) =====
  'boba-tea': {
    id: 'boba-tea',
    glbPath: 'models/boba-tea.glb',
    glbFit: { preservePivot: true },
    slot: 'prop',
    socket: 'socket_hand_R',
    chromas: [
      { id: 'classic', label: 'Trà sữa truyền thống', hex: '#E3B282', accentHex: '#3A2618' },
      { id: 'matcha', label: 'Matcha đậu đỏ', hex: '#95D5B2', accentHex: '#2D6A4F' },
      { id: 'taro', label: 'Khoai môn', hex: '#D8BBFF', accentHex: '#5A189A' },
      { id: 'strawberry', label: 'Dâu sữa', hex: '#FFB3C6', accentHex: '#FF4D6D' },
    ],
    interaction: { zh: '珍珠奶茶太好喝了！', py: 'Zhēn zhū nǎi chá tài hǎo hē le!', vi: 'Trà sữa trân châu ngon xỉu luôn!', anim: 'sip' },
  },
  'bamboo-shoot': {
    id: 'bamboo-shoot',
    slot: 'prop',
    socket: 'socket_hand_R',
    interaction: { zh: '咔嚓咔嚓，嫩竹真香！', py: 'Kā chā kā chā, nèn zhú zhēn xiāng!', vi: 'Rộp rộp, măng tre non thơm quá!', anim: 'sip' },
  },
  'lantern-pin': {
    id: 'lantern-pin',
    slot: 'prop',
    glbPath: 'models/lantern-pin.glb',
    glbFit: { targetSize: 0.38, position: [0.02, -0.05, 0.04], groundY: false },
    socket: 'socket_hand_R',
    rarityFx: 'lantern',
    interaction: { zh: '红灯笼亮起来啦！', py: 'Hóng dēng long liàng qǐ lái la!', vi: 'Đèn lồng đỏ sáng lung linh rồi kìa!', anim: 'wave_prop' },
  },
  tanghulu: {
    id: 'tanghulu',
    glbPath: 'models/tanghulu.glb',
    glbFit: { preservePivot: true },
    slot: 'prop',
    socket: 'socket_hand_R',
    interaction: { zh: '酸酸甜甜的糖葫芦！', py: 'Suān suān tián tián de táng hú lu!', vi: 'Kẹo hồ lô chua chua ngọt ngọt!', anim: 'sip' },
  },
  'paper-fan': {
    id: 'paper-fan',
    glbPath: 'models/paper-fan.glb',
    glbFit: { preservePivot: true },
    slot: 'prop',
    socket: 'socket_hand_R',
    rarityFx: 'sakura',
    interaction: { zh: '凉快一点啦！', py: 'Liáng kuai yì diǎn la!', vi: 'Quạt mát quá trời luôn!', anim: 'wave_prop' },
  },

  // ===== GIÀY DÉP (shoes) =====
  'red-sneakers': {
    id: 'red-sneakers',
    glbPath: 'models/red-sneakers-v2.glb',
    glbFit: { preservePivot: true },
    slot: 'shoes',
    chromas: [
      { id: 'red', label: 'Đỏ năng động', hex: '#EF476F', accentHex: '#FFFFFF' },
      { id: 'blue', label: 'Xanh biển', hex: '#1CB0F6', accentHex: '#FFFFFF' },
      { id: 'gold', label: 'Vàng chanh', hex: '#FFC531', accentHex: '#FFFFFF' },
    ],
    interaction: { zh: '穿上红运动鞋跑起来！', py: 'Chuān shàng hóng yùndòng xié pǎo qǐlái!', vi: 'Mang giày thể thao đỏ chạy thôi!', anim: 'bounce' },
  },
  'rain-boots': {
    id: 'rain-boots',
    glbPath: 'models/rain-boots-v2.glb',
    glbFit: { preservePivot: true },
    slot: 'shoes',
    chromas: [
      { id: 'duck', label: 'Vàng vịt con', hex: '#FFD147', accentHex: '#FF7B00' },
      { id: 'mint', label: 'Xanh mưa', hex: '#4ECDC4', accentHex: '#FFFFFF' },
    ],
    interaction: { zh: '穿雨靴去踩水坑！', py: 'Chuān yǔxuē qù cǎi shuǐkēng!', vi: 'Mang ủng mưa đi dẫm vũng nước nào!', anim: 'bounce' },
  },

  // ===== XE CỘ (xe) =====
  'xe-dap': {
    id: 'xe-dap',
    slot: 'xe',
    poseOverride: 'sit_bike',
    chromas: [
      { id: 'mint', label: 'Tre xanh', hex: '#2EC4B6', accentHex: '#E9C46A' },
      { id: 'peach', label: 'Hồng đào', hex: '#FF8FAB', accentHex: '#FFE5EC' },
    ],
    interaction: { zh: '叮铃铃！骑车逛古城！', py: 'Dīng líng líng! Qí chē guàng gǔ chéng!', vi: 'Kính coong! Đạp xe dạo phố cổ thôi!', anim: 'bounce' },
  },
  'xe-hoi': {
    id: 'xe-hoi',
    slot: 'xe',
    glbPath: 'models/xe-hoi.glb',
    glbFit: { targetSize: 1.6, position: [-1.18, 0, 0.18], rotationY: 0.62, groundY: true },
    poseOverride: 'sit_car',
    rarityFx: 'stars',
    chromas: [
      { id: 'sun', label: 'Vàng nắng', hex: '#FFC531', accentHex: '#FF6B81' },
      { id: 'mint', label: 'Mint cổ điển', hex: '#2EC4B6', accentHex: '#FFF6D6' },
      { id: 'sakura', label: 'Hồng kẹo', hex: '#FF758F', accentHex: '#FFF6D6' },
      { id: 'red', label: 'Đỏ thể thao', hex: '#E63946', accentHex: '#FFD166' },
    ],
    interaction: { zh: '嘀嘀！系好安全带出发！', py: 'Dī dī! Jì hǎo ān quán dài chū fā!', vi: 'Bíp bíp! Thắt dây an toàn đi du lịch Trung Quốc nào!', anim: 'sparkle' },
  },

  // ===== NHÀ CỬA (nha) =====
  'nha-tre': {
    id: 'nha-tre',
    slot: 'nha',
    glbPath: 'models/nha-tre.glb',
    glbFit: { targetSize: 2.4, position: [0, 0, -1.6], rotationY: 0, groundY: true },
    chromas: [
      { id: 'spring', label: 'Vườn tre xuân', hex: '#74C69D', accentHex: '#D8A35D' },
      { id: 'autumn', label: 'Tre thu vàng', hex: '#E9C46A', accentHex: '#E76F51' },
    ],
    interaction: { zh: '欢迎来我的竹屋做客！', py: 'Huān yíng lái wǒ de zhú wū zuò kè!', vi: 'Chào mừng bạn ghé chơi nhà tre của Bao!', anim: 'bounce' },
  },

  // ===== KHUNG NỀN (bg) =====
  'bamboo-grove': { id: 'bamboo-grove', slot: 'bg' },
  'boba-cafe': { id: 'boba-cafe', slot: 'bg' },
  'lantern-street': { id: 'lantern-street', slot: 'bg', rarityFx: 'lantern' },
  'starry-night': { id: 'starry-night', slot: 'bg', rarityFx: 'stars' },
  'west-lake-bg': { id: 'west-lake-bg', slot: 'bg', rarityFx: 'sakura' },
  'great-wall-bg': { id: 'great-wall-bg', slot: 'bg', rarityFx: 'stars' },
  'forbidden-city-bg': { id: 'forbidden-city-bg', slot: 'bg', rarityFx: 'gold' },

  // ===== 36 MÓN MỞ RỘNG PHỦ 100% 70/70 MÓN SHOP =====
  'explorer-cap': {
    id: 'explorer-cap',
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    chromas: [
      { id: 'orange', label: 'Cam khám phá', hex: '#F77F00', accentHex: '#FFE5B4' },
      { id: 'khaki', label: 'Khaki cổ điển', hex: '#C2A878', accentHex: '#FFF8E7' },
    ],
    interaction: { zh: '去探险吧！', py: 'Qù tàn xiǎn ba!', vi: 'Cùng Bao đi thám hiểm nào!', anim: 'bounce' },
  },
  'panda-earmuffs': {
    id: 'panda-earmuffs',
    glbPath: 'models/panda-earmuffs.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    chromas: [
      { id: 'classic', label: 'Gấu trúc bông', hex: '#FFFAF2', accentHex: '#2B2D42' },
      { id: 'pink', label: 'Bông hồng', hex: '#FFD6E0', accentHex: '#FF6B81' },
    ],
  },
  'tiger-hat': {
    id: 'tiger-hat',
    glbPath: 'models/tiger-hat.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    hideEars: true,
    hideHairTuft: true,
    rarityFx: 'lantern',
    chromas: [
      { id: 'tiger', label: 'Hổ cam may mắn', hex: '#F4A261', accentHex: '#E63946' },
      { id: 'gold', label: 'Hổ vàng lễ hội', hex: '#FFC531', accentHex: '#C1121F' },
    ],
    interaction: { zh: '虎虎生威！', py: 'Hǔ hǔ shēng wēi!', vi: 'Đội mũ hổ mạnh mẽ lên đường!', anim: 'bounce' },
  },
  'jade-hairpin': {
    id: 'jade-hairpin',
    slot: 'hat',
    socket: 'socket_hat',
    rarityFx: 'sakura',
    chromas: [
      { id: 'jade', label: 'Ngọc bích', hex: '#2EC4B6', accentHex: '#FFD166' },
      { id: 'rose', label: 'Ngọc hồng', hex: '#FF8FAB', accentHex: '#FFD166' },
    ],
  },
  'dragon-headband': {
    id: 'dragon-headband',
    glbPath: 'models/dragon-headband.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    metallic: true,
    rarityFx: 'gold',
    chromas: [
      { id: 'gold', label: 'Rồng vàng', hex: '#FFC531', accentHex: '#E63946' },
      { id: 'jade', label: 'Rồng ngọc', hex: '#2EC4B6', accentHex: '#FFD166' },
    ],
  },
  'zhuangyuan-hat': {
    id: 'zhuangyuan-hat',
    glbPath: 'models/zhuangyuan-hat.glb',
    glbFit: { preservePivot: true },
    slot: 'hat',
    socket: 'socket_hat',
    hideHairTuft: true,
    rarityFx: 'gold',
    chromas: [
      { id: 'crimson', label: 'Trạng nguyên đỏ', hex: '#C1121F', accentHex: '#FFC531' },
      { id: 'royal', label: 'Trạng nguyên lam', hex: '#1D3557', accentHex: '#FFC531' },
    ],
    interaction: { zh: '金榜题名！', py: 'Jīn bǎng tí míng!', vi: 'Học giỏi đỗ đầu bảng vàng nhé!', anim: 'sparkle' },
  },
  'plum-sticker': { id: 'plum-sticker', slot: 'glasses', socket: 'socket_glasses', rarityFx: 'sakura' },
  'sleep-mask': {
    id: 'sleep-mask',
    slot: 'glasses',
    socket: 'socket_glasses',
    chromas: [
      { id: 'sky', label: 'Mây xanh', hex: '#90E0EF', accentHex: '#FFFFFF' },
      { id: 'peach', label: 'Hồng mơ', hex: '#FFB3C6', accentHex: '#FFFFFF' },
    ],
  },
  'opera-mask': {
    id: 'opera-mask',
    slot: 'glasses',
    socket: 'socket_glasses',
    rarityFx: 'lantern',
    chromas: [
      { id: 'red', label: 'Kinh kịch đỏ', hex: '#D62828', accentHex: '#FFFAF2' },
      { id: 'blue', label: 'Kinh kịch lam', hex: '#1D3557', accentHex: '#FFD166' },
    ],
  },
  'school-uniform': {
    id: 'school-uniform',
    slot: 'outfit',
    chromas: [
      { id: 'classic', label: 'Thủy thủ trắng', hex: '#FFFDF9', accentHex: '#1D3557' },
      { id: 'sky', label: 'Xanh lớp học', hex: '#E0F2FE', accentHex: '#1D3557' },
    ],
  },
  'pyjama-set': {
    id: 'pyjama-set',
    slot: 'outfit',
    rarityFx: 'stars',
    chromas: [
      { id: 'night', label: 'Sao xanh', hex: '#8ECAE6', accentHex: '#FFD166' },
      { id: 'lavender', label: 'Tím mộng mơ', hex: '#D8BBFF', accentHex: '#FFF3B0' },
    ],
  },
  'sport-set': {
    id: 'sport-set',
    slot: 'outfit',
    chromas: [
      { id: 'blue', label: 'Xanh năng động', hex: '#1CB0F6', accentHex: '#FFFFFF' },
      { id: 'coral', label: 'Đỏ thể thao', hex: '#FF595E', accentHex: '#FFFFFF' },
    ],
  },
  'kungfu-set': {
    id: 'kungfu-set',
    slot: 'outfit',
    chromas: [
      { id: 'jade', label: 'Kung Fu ngọc', hex: '#1B998B', accentHex: '#FFD166' },
      { id: 'gold', label: 'Thiếu Lâm vàng', hex: '#F4A261', accentHex: '#222228' },
    ],
    interaction: { zh: '功夫熊猫来啦！', py: 'Gōng fu xióng māo lái la!', vi: 'Gấu trúc Kung Fu xuất chiêu!', anim: 'bounce' },
  },
  'qipao-set': {
    id: 'qipao-set',
    slot: 'outfit',
    rarityFx: 'sakura',
    chromas: [
      { id: 'crimson', label: 'Sườn xám đỏ', hex: '#E63946', accentHex: '#FFC8DD' },
      { id: 'jade', label: 'Sườn xám ngọc', hex: '#2A9D8F', accentHex: '#FFE5EC' },
    ],
  },
  'hanfu-set': {
    id: 'hanfu-set',
    slot: 'outfit',
    rarityFx: 'sakura',
    chromas: [
      { id: 'celadon', label: 'Lụa xanh ngọc', hex: '#72EFDD', accentHex: '#FFF8F0' },
      { id: 'peach', label: 'Lụa hoa đào', hex: '#FFB3C6', accentHex: '#FFF8F0' },
    ],
    interaction: { zh: '汉服飘飘真优雅！', py: 'Hàn fú piāo piāo zhēn yōu yǎ!', vi: 'Hán phục thướt tha quá đi!', anim: 'sparkle' },
  },
  'dragon-dance-set': {
    id: 'dragon-dance-set',
    slot: 'outfit',
    rarityFx: 'gold',
    chromas: [
      { id: 'imperial', label: 'Múa rồng đỏ vàng', hex: '#D90429', accentHex: '#FFD147' },
      { id: 'gold', label: 'Hoàng kim', hex: '#FFC531', accentHex: '#D90429' },
    ],
    interaction: { zh: '舞龙迎好运！', py: 'Wǔ lóng yíng hǎo yùn!', vi: 'Múa rồng rước may mắn nào!', anim: 'sparkle' },
  },
  'orange-backpack': {
    id: 'orange-backpack',
    glbPath: 'models/orange-backpack.glb',
    glbFit: { preservePivot: true },
    slot: 'prop',
    socket: 'socket_back',
    chromas: [
      { id: 'orange', label: 'Cam du hành', hex: '#F77F00', accentHex: '#FFD166' },
      { id: 'mint', label: 'Xanh mint', hex: '#2EC4B6', accentHex: '#FFF6D6' },
    ],
  },
  'music-notes': {
    id: 'music-notes',
    slot: 'prop',
    socket: 'socket_back',
    rarityFx: 'stars',
    interaction: { zh: '一起听中文歌吧！', py: 'Yì qǐ tīng Zhōng wén gē ba!', vi: 'Cùng nghe nhạc luyện nghe tiếng Trung nhé!', anim: 'sparkle' },
  },
  'rattle-drum': {
    id: 'rattle-drum',
    slot: 'prop',
    socket: 'socket_hand_R',
    interaction: { zh: '咚咚咚，真好玩！', py: 'Dōng dōng dōng, zhēn hǎo wán!', vi: 'Tùng tùng tùng, trống lắc vui quá!', anim: 'wave_prop' },
  },
  'calligraphy-brush': {
    id: 'calligraphy-brush',
    slot: 'prop',
    socket: 'socket_hand_R',
    interaction: { zh: '一起写汉字吧！', py: 'Yì qǐ xiě Hàn zì ba!', vi: 'Cùng luyện viết chữ Hán thật đẹp nào!', anim: 'wave_prop' },
  },
  'paper-kite': {
    id: 'paper-kite',
    slot: 'prop',
    socket: 'socket_hand_R',
    interaction: { zh: '风筝飞高高！', py: 'Fēng zheng fēi gāo gāo!', vi: 'Diều giấy bay cao quá kìa!', anim: 'wave_prop' },
  },
  'oil-paper-umbrella': {
    id: 'oil-paper-umbrella',
    slot: 'prop',
    socket: 'socket_hand_R',
    rarityFx: 'sakura',
    chromas: [
      { id: 'sakura', label: 'Hoa đào', hex: '#FFB3C6', accentHex: '#8D5B2D' },
      { id: 'jade', label: 'Tây Hồ xanh', hex: '#90E0EF', accentHex: '#8D5B2D' },
    ],
  },
  'jade-flute': {
    id: 'jade-flute',
    glbPath: 'models/jade-flute.glb',
    glbFit: { preservePivot: true },
    slot: 'prop',
    socket: 'socket_hand_R',
    rarityFx: 'stars',
    interaction: { zh: '听一首古风曲子吧！', py: 'Tīng yì shǒu gǔ fēng qǔ zi ba!', vi: 'Nghe Bao thổi một khúc sáo cổ phong nha!', anim: 'sip' },
  },
  'rattan-slippers': { id: 'rattan-slippers', slot: 'shoes' },
  'tiger-shoes': {
    id: 'tiger-shoes',
    slot: 'shoes',
    glbPath: 'models/tiger-shoes-v2.glb',
    glbFit: { preservePivot: true },
    chromas: [
      { id: 'cam-ho', label: 'Cam hổ', hex: '#F4842B', accentHex: '#FFF1D6' },
      { id: 'vang', label: 'Vàng', hex: '#FFC531', accentHex: '#F4842B' },
      { id: 'hong', label: 'Hồng', hex: '#FFB3C6', accentHex: '#F4842B' },
    ],
    interaction: { zh: '虎头鞋好威风！', py: 'Hǔtóu xié hǎo wēifēng!', vi: 'Giày đầu hổ oai quá đi!', anim: 'bounce' },
  },
  'kungfu-cloth-shoes': {
    id: 'kungfu-cloth-shoes',
    slot: 'shoes',
    glbPath: 'models/kungfu-cloth-shoes-v2.glb',
    glbFit: { preservePivot: true },
    chromas: [
      { id: 'den', label: 'Đen', hex: '#2E2E2E', accentHex: '#FFF1D6' },
      { id: 'do', label: 'Đỏ', hex: '#FF6B81', accentHex: '#FFF1D6' },
      { id: 'ngoc', label: 'Xanh ngọc', hex: '#1FC8A9', accentHex: '#FFF1D6' },
    ],
    interaction: { zh: '穿上布鞋练功夫！', py: 'Chuān shàng bùxié liàn gōngfu!', vi: 'Mang giày vải luyện Kung Fu nào!', anim: 'bounce' },
  },
  'embroidered-shoes': {
    id: 'embroidered-shoes',
    slot: 'shoes',
    glbPath: 'models/embroidered-shoes-v2.glb',
    glbFit: { preservePivot: true },
    rarityFx: 'sakura',
    chromas: [
      { id: 'hong-lua', label: 'Hồng lụa', hex: '#FFE9F0', accentHex: '#FF6B81' },
      { id: 'kem', label: 'Kem', hex: '#FFFBF3', accentHex: '#1FC8A9' },
      { id: 'mint', label: 'Xanh mint', hex: '#1FC8A9', accentHex: '#FFC531' },
    ],
    interaction: { zh: '绣花鞋好漂亮！', py: 'Xiùhuā xié hǎo piàoliang!', vi: 'Giày thêu đẹp quá đi!', anim: 'sparkle' },
  },
  'xe-may': {
    id: 'xe-may',
    slot: 'xe',
    glbPath: 'models/xe-may.glb',
    glbFit: { targetSize: 1.3, position: [-1.1, 0, 0.16], rotationY: 0.58, groundY: true },
    poseOverride: 'sit_bike',
    chromas: [
      { id: 'red', label: 'Đỏ dạo phố', hex: '#E63946', accentHex: '#FFF8EE' },
      { id: 'mint', label: 'Mint cổ điển', hex: '#2EC4B6', accentHex: '#FFF8EE' },
    ],
    interaction: { zh: '骑小摩托去打卡！', py: 'Qí xiǎo mó tuō qù dǎ kǎ!', vi: 'Đi xe mini check-in 34 thành phố thôi!', anim: 'bounce' },
  },
  'xe-lua': {
    id: 'xe-lua',
    slot: 'xe',
    glbPath: 'models/xe-lua.glb',
    glbFit: { targetSize: 1.9, position: [-1.35, 0, 0.12], rotationY: 0.62, groundY: true },
    poseOverride: 'sit_car',
    rarityFx: 'gold',
    chromas: [
      { id: 'royal', label: 'Lam du hành', hex: '#2B59C3', accentHex: '#FFC531' },
      { id: 'red', label: 'Đỏ tốc hành', hex: '#C1121F', accentHex: '#FFC531' },
    ],
    interaction: { zh: '呜呜！下一站北京！', py: 'Wū wū! Xià yí zhàn Běi jīng!', vi: 'Tu tu! Ga tiếp theo: Bắc Kinh!', anim: 'sparkle' },
  },
  'thuyen-rong': {
    id: 'thuyen-rong',
    slot: 'xe',
    glbPath: 'models/thuyen-rong.glb',
    glbFit: { targetSize: 1.9, position: [-1.35, 0, 0.12], rotationY: 0.52, groundY: true },
    poseOverride: 'sit_car',
    rarityFx: 'lantern',
    interaction: { zh: '端午节划龙舟！', py: 'Duān wǔ jié huá lóng zhōu!', vi: 'Chèo thuyền rồng lễ hội Đoan Ngọ!', anim: 'bounce' },
  },
  'khinh-khi-cau': {
    id: 'khinh-khi-cau',
    slot: 'xe',
    poseOverride: 'sit_car',
    rarityFx: 'stars',
    chromas: [
      { id: 'red', label: 'Sọc đỏ lễ hội', hex: '#E63946', accentHex: '#FFF3D6' },
      { id: 'sky', label: 'Xanh bầu trời', hex: '#1CB0F6', accentHex: '#FFF3D6' },
    ],
    interaction: { zh: '飞上蓝天看风景！', py: 'Fēi shàng lán tiān kàn fēng jǐng!', vi: 'Bay lên trời ngắm toàn cảnh Trung Quốc!', anim: 'sparkle' },
  },
  'nha-co': {
    id: 'nha-co',
    slot: 'nha',
    glbPath: 'models/nha-co.glb',
    glbFit: { targetSize: 2.6, position: [0, 0, -1.7], rotationY: 0, groundY: true },
    rarityFx: 'lantern',
  },
  'biet-thu': {
    id: 'biet-thu',
    slot: 'nha',
    glbPath: 'models/biet-thu.glb',
    glbFit: { targetSize: 2.6, position: [0, 0, -1.7], rotationY: 0, groundY: true },
    rarityFx: 'sakura',
  },
  'lau-dai': {
    id: 'lau-dai',
    slot: 'nha',
    glbPath: 'models/lau-dai.glb',
    glbFit: { targetSize: 2.9, position: [0, 0, -1.75], rotationY: 0, groundY: true },
    rarityFx: 'gold',
  },
  'tu-hop-vien': {
    id: 'tu-hop-vien',
    slot: 'nha',
    glbPath: 'models/tu-hop-vien.glb',
    glbFit: { targetSize: 2.6, position: [0, 0, -1.7], rotationY: 0, groundY: true },
    rarityFx: 'lantern',
  },
  'leu-mong-co': {
    id: 'leu-mong-co',
    slot: 'nha',
    glbPath: 'models/leu-mong-co.glb',
    glbFit: { targetSize: 2.2, position: [0, 0, -1.55], rotationY: 0, groundY: true },
  },

  // ===== SET NGUYỆT THẦN — 5 MÓN ĐỘC QUYỀN SỔ MÙA / PASS THÁNG =====
  'moon-boots': {
    id: 'moon-boots',
    slot: 'shoes',
    rarityFx: 'gold',
    chromas: [
      { id: 'moon-gold', label: 'Trăng vàng', hex: '#FFC531', accentHex: '#2A2D64' },
      { id: 'jade-mist', label: 'Ngọc sương', hex: '#4CC9F0', accentHex: '#1D2D50' },
    ],
  },
  'moon-glasses': {
    id: 'moon-glasses',
    slot: 'glasses',
    socket: 'socket_glasses',
    metallic: true,
    rarityFx: 'stars',
    chromas: [
      { id: 'gold', label: 'Viền trăng vàng', hex: '#FFD166', accentHex: '#4361EE' },
      { id: 'rose', label: 'Ánh hồng sao', hex: '#FF8FAB', accentHex: '#7209B7' },
    ],
  },
  'moon-staff': {
    id: 'moon-staff',
    slot: 'prop',
    socket: 'socket_hand_R',
    metallic: true,
    rarityFx: 'gold',
    chromas: [
      { id: 'gold', label: 'Ngọc Thố vàng', hex: '#FFC531', accentHex: '#4CC9F0' },
      { id: 'lunar', label: 'Ánh trăng bạc', hex: '#E0E7FF', accentHex: '#7209B7' },
    ],
    interaction: { zh: '月神魔杖闪闪发光！', py: 'Yuè shén mó zhàng shǎn shǎn fā guāng!', vi: 'Quyền trượng Nguyệt Thần tỏa sáng lung linh!', anim: 'sparkle' },
  },
  'moon-robe': {
    id: 'moon-robe',
    slot: 'outfit',
    rarityFx: 'stars',
    chromas: [
      { id: 'midnight', label: 'Đêm trăng vàng', hex: '#262A56', accentHex: '#FFC531' },
      { id: 'crimson', label: 'Lễ hội đỏ vàng', hex: '#B5173B', accentHex: '#FFD166' },
    ],
    interaction: { zh: '穿上月神礼服太帅啦！', py: 'Chuān shàng yuè shén lǐ fú tài shuài la!', vi: 'Khoác áo choàng Nguyệt Thần oách quá đi!', anim: 'sparkle' },
  },
  'moon-crown': {
    id: 'moon-crown',
    slot: 'hat',
    socket: 'socket_hat',
    metallic: true,
    hideHairTuft: true,
    rarityFx: 'gold',
    chromas: [
      { id: 'imperial', label: 'Nguyệt Hoàng Kim', hex: '#FFD147', accentHex: '#4361EE' },
      { id: 'sakura-moon', label: 'Nguyệt Anh Đào', hex: '#FF8FAB', accentHex: '#FFD147' },
    ],
    interaction: { zh: '我是月神小熊猫！', py: 'Wǒ shì yuè shén xiǎo xióng māo!', vi: 'Bao là Nguyệt Thần gấu trúc đây!', anim: 'sparkle' },
  },

  // ===== TƯ THẾ TƯƠNG TÁC 3D (pose — mở khóa trong mục Tư thế ở Tiệm) =====
  'pose-walk': { id: 'pose-walk', slot: 'pose' },
  'pose-sit': { id: 'pose-sit', slot: 'pose' },
  'pose-use-prop': { id: 'pose-use-prop', slot: 'pose' },
  'pose-sleep': { id: 'pose-sleep', slot: 'pose' },
  'pose-photo': { id: 'pose-photo', slot: 'pose' },
  'pose-dance': { id: 'pose-dance', slot: 'pose', rarityFx: 'stars' },
  'pose-kungfu': { id: 'pose-kungfu', slot: 'pose', rarityFx: 'gold' },
  'nha-cay': {
    id: 'nha-cay',
    slot: 'nha',
    glbPath: 'models/nha-cay.glb',
    glbFit: { targetSize: 2.6, position: [0, 0, 0], rotationY: 0, groundY: true },
    rarityFx: 'stars',
    chromas: [
      { id: 'peach', label: 'Mái hồng đào', hex: '#FFFBF3', accentHex: '#FF6B81' },
      { id: 'mint', label: 'Mái bạc hà', hex: '#FFFBF3', accentHex: '#1FC8A9' },
      { id: 'sunny', label: 'Mái nắng vàng', hex: '#FFF3D6', accentHex: '#FFC531' },
    ],
    interaction: { zh: '爬上树屋看星星！', py: 'Pá shàng shù wū kàn xīngxing!', vi: 'Leo lên nhà cây ngắm sao thôi!', anim: 'sparkle' },
  },
  'nha-may': {
    id: 'nha-may',
    slot: 'nha',
    glbPath: 'models/nha-may.glb',
    glbFit: { targetSize: 2.9, position: [0, 0, 0], rotationY: 0, groundY: true },
    rarityFx: 'stars',
    chromas: [
      { id: 'peach', label: 'Mái hồng đào', hex: '#FFFBF3', accentHex: '#FF6B81' },
      { id: 'sky', label: 'Mái trời xanh', hex: '#FFFFFF', accentHex: '#7BDFF2' },
      { id: 'mint', label: 'Mái bạc hà', hex: '#FFFBF3', accentHex: '#1FC8A9' },
    ],
    interaction: { zh: '云上的家好梦幻！', py: 'Yún shàng de jiā hǎo mènghuàn!', vi: 'Nhà trên mây mộng mơ quá đi!', anim: 'sparkle' },
  },
  'nha-bang': {
    id: 'nha-bang',
    slot: 'nha',
    glbPath: 'models/nha-bang.glb',
    glbFit: { targetSize: 2.4, position: [0, 0, 0], rotationY: 0, groundY: true },
    chromas: [
      { id: 'ice', label: 'Băng xanh nhạt', hex: '#BFE3FF', accentHex: '#FFFFFF' },
      { id: 'mint', label: 'Băng bạc hà', hex: '#C9F2E4', accentHex: '#FFFFFF' },
      { id: 'pink', label: 'Băng hồng phấn', hex: '#FFD6E0', accentHex: '#FFFFFF' },
    ],
    interaction: { zh: '冰屋里暖暖的！', py: 'Bīng wū lǐ nuǎn nuǎn de!', vi: 'Trong nhà băng ấm áp quá!', anim: 'bounce' },
  },
  'xe-buyt': {
    id: 'xe-buyt',
    slot: 'xe',
    glbPath: 'models/xe-buyt.glb',
    glbFit: { targetSize: 3.5, position: [-1.35, 0, 0.12], rotationY: 0.62, groundY: true },
    poseOverride: 'sit_car',
    chromas: [
      { id: 'peach', label: 'Hồng đào', hex: '#FF6B81', accentHex: '#FFFBF3' },
      { id: 'mint', label: 'Bạc hà', hex: '#1FC8A9', accentHex: '#FFFBF3' },
      { id: 'sky', label: 'Trời xanh', hex: '#7BDFF2', accentHex: '#FFFBF3' },
    ],
    interaction: { zh: '坐双层巴士逛城市！', py: 'Zuò shuāngcéng bāshì guàng chéngshì!', vi: 'Ngồi xe buýt hai tầng dạo thành phố!', anim: 'sparkle' },
  },

};

export function getBao3DSpec(itemId: string | undefined): Bao3DItemSpec | undefined {
  if (!itemId || itemId === 'none') return undefined;
  return CATALOG_3D[itemId];
}

export function has3DSupport(itemId: string | undefined): boolean {
  return !!getBao3DSpec(itemId);
}
