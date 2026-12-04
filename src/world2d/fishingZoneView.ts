/**
 * Không gian Câu Cá Hán Tự Top-Down 2D rộng lớn (1760 × 1040) cho 3 khu:
 *  - `west_lake`: Ao Sen Hồ Tây (西湖钓场) — ao bầu dục bo đá, 3 cầu gỗ vươn ra hồ, hoa đăng trôi, đèn đường & ghế đá
 *  - `river`: Bến Sông Ngọc Bảo (玉宝江畔) — sông rộng chảy ngang, 3 cầu bến đò, thuyền gỗ & rặng liễu
 *  - `sea`: Vịnh Biển Bắc Minh (北海湾) — bờ cát vàng, biển xanh sâu sóng trắng, 3 cầu tàu, hải đăng (cần cấp 4+)
 *
 * Người chơi đi lại tự do 4 hướng quanh 4 bờ & ra tận đầu 3 cầu gỗ, câu trực tiếp trên mặt nước
 * cùng 12 bạn câu NPC xung quanh; Tiệm Cá (`渔具鱼市`) nằm ngay bờ phải khu câu.
 */

import confetti from 'canvas-confetti';
import { escapeHtml } from '../utils/html';
import { audioService } from '../services/audioPlayer';
import {
  earnWorldCoins,
  ensureProgress,
  getCoins,
  getSignedInIdToken,
  syncFishDexToProgress,
} from '../services/srsEngine';
import { getJadeBreakdown } from '../services/shopApi';
import {
  fetchFishingServerState,
  requestFishingCast,
  resolveFishingCast,
  type FishingAnnouncement,
  type FishingServerState,
} from '../services/fishingApi';
import { drawChibiCharacter } from './characterRenderer';
import {
  DEFAULT_FEMALE_AVATAR,
  DEFAULT_MALE_AVATAR,
  type ChibiAvatarConfig,
  type FacingDir,
} from './types';
import {
  FISH_BY_ID,
  FISH_RARITY_META,
  FISH_SIZE_META,
  FISHING_BAITS,
  FISHING_LINE_BY_ID,
  FISHING_LINES,
  FISHING_ROD_BY_ID,
  FISHING_RODS,
  rollFishingJunk,
  type BaitId,
  type FishRarity,
  type FishZone,
} from './fishingCatalog';
import {
  drawFishIllustration,
  drawFishShopStall,
  drawFishingRod,
  drawWaterFishShadow,
} from './fishingArt';
import { fishingAudio } from './fishingAudio';
import {
  applyStruggleWear,
  canStartCast,
  consumeCastResources,
  countDexProgress,
  getBagCapacity,
  getEquippedRod,
  loadFishingState,
  recordCaughtFish,
  saveFishingState,
  type CaughtFishItem,
  type FishingSaveState,
} from './fishingState';
import { openFishShopModal } from './fishShopModal';
import { openFishDexModal } from './fishDexModal';
import { HUD_SVG, renderUiIcon, type HudIconKey } from './hudIcons';
import { getTileSprite } from './assetLoader';
import { VN_HEALTH_WARNING_TEXT } from './playtimeGuard';

const INK = '#352832';
const WORLD_W = 1760;
const WORLD_H = 1040;

function speakZhTts(hanzi: string): void {
  if (!hanzi || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(hanzi);
    u.lang = 'zh-CN';
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  } catch {
    // Bỏ qua nếu môi trường không hỗ trợ SpeechSynthesis
  }
}

// Vùng mặt nước chính ở trung tâm bản đồ (bao quanh là bờ cỏ/đường dạo đi lại tự do 4 phía)
const WATER_RECT = { x: 240, y: 150, w: 1120, h: 520 };
// 3 cầu gỗ vươn từ bờ Nam sâu vào giữa mặt nước (giống ảnh mẫu, nhiều người đứng câu trên cầu!)
const PIERS = [
  { x: 430, y: 360, w: 96, h: 325 },
  { x: 752, y: 340, w: 96, h: 345 },
  { x: 1074, y: 360, w: 96, h: 325 },
] as const;

// Vị trí Tiệm Cá ngay bên bờ phải khu câu (giống góc "THU MUA CÁ" bên phải ảnh mẫu)
const SHOP_POS = { x: 1555, y: 500 };

export const FISHING_ZONE_META: Record<
  FishZone,
  {
    id: FishZone;
    nameVi: string;
    nameZh: string;
    shopLabelVi: string;
    subtitleVi: string;
    poolHint: string;
    emoji: string;
  }
> = {
  west_lake: {
    id: 'west_lake',
    nameVi: 'Ao Sen Hồ Tây',
    nameZh: '西湖钓场',
    shopLabelVi: 'Tiệm Cá Hồ Tây',
    subtitleVi: 'Bể Cá Sông · 30 loài (gồm 黄金锦鲤)',
    poolHint: '30 loài Cá Sông',
    emoji: '🌸',
  },
  river: {
    id: 'river',
    nameVi: 'Bến Sông Ngọc Bảo',
    nameZh: '玉宝江畔',
    shopLabelVi: 'Tiệm Cá Bờ Sông',
    subtitleVi: 'Bể Cá Sông · 30 loài · Dòng nước chảy',
    poolHint: '30 loài Cá Sông',
    emoji: '🏞️',
  },
  sea: {
    id: 'sea',
    nameVi: 'Vịnh Biển Bắc Minh',
    nameZh: '北海湾',
    shopLabelVi: 'Tiệm Cá Bến Biển',
    subtitleVi: 'Bể Cá Biển · 51 loài (gồm Thần Thoại 鲲) · Cần Biển 4+',
    poolHint: '51 loài Cá Biển',
    emoji: '🌊',
  },
};

/** Toàn bộ câu thoại NPC tại 3 khu câu — export để `pinyinAudit.test.ts` kiểm 100% Hán tự & Pinyin! */
export const FISHING_ZONE_NPC_PHRASES: readonly { zh: string; py: string; vi: string }[] = Object.freeze([
  { zh: '今天鱼儿很爱吃香饵！', py: 'Jīn tiān yú ér hěn ài chī xiāng ěr!', vi: 'Hôm nay cá rất thích ăn Mồi Thơm!' },
  { zh: '钓到黄金锦鲤记得去鱼市卖哦！', py: 'Diào dào huáng jīn jǐn lǐ jì de qù yú shì mài o!', vi: 'Câu được Cá Koi Vàng nhớ qua Tiệm Cá bán nhé!' },
  { zh: '上钩啦！快拉杆！', py: 'Shàng gōu la! Kuài lā gān!', vi: 'Cá cắn câu rồi! Giật cần mau!' },
  { zh: '西湖边吹风钓鱼真舒服！', py: 'Xī Hú biān chuī fēng diào yú zhēn shū fu!', vi: 'Hóng gió câu cá bên Hồ Tây thích thật!' },
  { zh: '海钓竿才能去北海湾钓鲲！', py: 'Hǎi diào gān cái néng qù Běi Hǎi Wān diào Kūn!', vi: 'Phải có Cần Biển cấp 4 trở lên mới ra Vịnh Bắc Minh câu Cá Côn được!' },
  { zh: '钓到稀有鱼拿过来，我高价收！', py: 'Diào dào xī yǒu yú ná guò lái, wǒ gāo jià shōu!', vi: 'Câu được cá hiếm mang qua đây, tôi thu mua giá cao!' },
  { zh: '鱼线断了就来换新的吧！', py: 'Yú xiàn duàn le jiù lái huàn xīn de ba!', vi: 'Đứt dây câu thì ghé tiệm thay cuộn mới nha!' },
  { zh: '加油！再拉一下就上岸了！', py: 'Jiā yóu! Zài lā yí xià jiù shàng àn le!', vi: 'Cố lên! Kéo thêm một nấc nữa là lên bờ rồi!' },
]);

interface AnglerNpc {
  id: string;
  name: string;
  x: number;
  y: number;
  dir: FacingDir;
  rodDirX: 1 | -1;
  rodId: string;
  bobberDx: number;
  bobberDy: number;
  avatar: ChibiAvatarConfig;
  phraseIdx: number;
  phase: number;
}

/** D3.2: Bộ NPC bạn câu RIÊNG BIỆT cho từng khu (Hồ Tây · Bến Sông · Vịnh Biển) — đổi khu không "bay theo"! */
function buildAnglerNpcsForZone(activeZone: FishZone): AnglerNpc[] {
  const m = (patch: Partial<ChibiAvatarConfig>): ChibiAvatarConfig => ({
    ...DEFAULT_MALE_AVATAR,
    prop: 'none',
    rightProp: 'none',
    ...patch,
  });
  const f = (patch: Partial<ChibiAvatarConfig>): ChibiAvatarConfig => ({
    ...DEFAULT_FEMALE_AVATAR,
    prop: 'none',
    rightProp: 'none',
    ...patch,
  });

  if (activeZone === 'river') {
    return [
      { id: 'rv_an_1', name: 'Chú Sáu Sông', x: 190, y: 310, dir: 'right', rodDirX: 1, rodId: 'rod_2', bobberDx: 122, bobberDy: 8, avatar: m({ outfit: 'kungfu_jade', hat: 'bamboo_hat' }), phraseIdx: 1, phase: 0.4 },
      { id: 'rv_an_2', name: 'Hà Mi', x: 478, y: 465, dir: 'right', rodDirX: 1, rodId: 'rod_3', bobberDx: 112, bobberDy: 6, avatar: f({ outfit: 'street_pink', hairStyle: 'ponytail' }), phraseIdx: 2, phase: 1.7 },
      { id: 'rv_an_3', name: 'Quang Huy', x: 800, y: 420, dir: 'left', rodDirX: -1, rodId: 'rod_4', bobberDx: -108, bobberDy: -10, avatar: m({ outfit: 'school_navy', hairStyle: 'boy_short' }), phraseIdx: 5, phase: 2.3 },
      { id: 'rv_an_4', name: 'Thảo Vy', x: 1122, y: 490, dir: 'left', rodDirX: -1, rodId: 'rod_5', bobberDx: -105, bobberDy: 10, avatar: f({ outfit: 'hanfu_sakura', hat: 'sakura_bow' }), phraseIdx: 6, phase: 3.2 },
      { id: 'rv_an_5', name: 'Đức Anh', x: 950, y: 706, dir: 'up', rodDirX: -1, rodId: 'rod_3', bobberDx: -46, bobberDy: -94, avatar: m({ outfit: 'hoodie_panda' }), phraseIdx: 3, phase: 0.9 },
    ];
  }

  if (activeZone === 'sea') {
    return [
      { id: 'se_an_1', name: 'Thuyền Trưởng Hải', x: 188, y: 370, dir: 'right', rodDirX: 1, rodId: 'rod_7', bobberDx: 132, bobberDy: 4, avatar: m({ outfit: 'detective_trench', hat: 'crown' }), phraseIdx: 4, phase: 0.5 },
      { id: 'se_an_2', name: 'San Hô', x: 478, y: 390, dir: 'left', rodDirX: -1, rodId: 'rod_6', bobberDx: -104, bobberDy: -14, avatar: f({ outfit: 'hanfu_midnight', hat: 'cat_ears_bell' }), phraseIdx: 7, phase: 1.9 },
      { id: 'se_an_3', name: 'Nam Phong', x: 800, y: 520, dir: 'right', rodDirX: 1, rodId: 'rod_8', bobberDx: 118, bobberDy: 8, avatar: m({ outfit: 'street_cyber', hairStyle: 'wolf_cut' }), phraseIdx: 0, phase: 2.8 },
      { id: 'se_an_4', name: 'Khánh Linh', x: 1122, y: 410, dir: 'right', rodDirX: 1, rodId: 'rod_5', bobberDx: 116, bobberDy: -8, avatar: f({ outfit: 'dunhuang_silk', hairStyle: 'wavy_princess' }), phraseIdx: 2, phase: 3.6 },
      { id: 'se_an_5', name: 'Tuấn Biển', x: 1250, y: 706, dir: 'up', rodDirX: 1, rodId: 'rod_7', bobberDx: 36, bobberDy: -92, avatar: m({ outfit: 'tang_gold', hat: 'dragon_band' }), phraseIdx: 1, phase: 1.2 },
    ];
  }

  return [
    { id: 'wl_an_1', name: 'Thiên Khánh', x: 188, y: 270, dir: 'right', rodDirX: 1, rodId: 'rod_2', bobberDx: 120, bobberDy: 8, avatar: m({ outfit: 'kungfu_jade', hat: 'bamboo_hat' }), phraseIdx: 0, phase: 0.2 },
    { id: 'wl_an_2', name: 'Ly Xinh', x: 186, y: 455, dir: 'right', rodDirX: 1, rodId: 'rod_4', bobberDx: 132, bobberDy: 10, avatar: f({ outfit: 'hanfu_sakura', hairStyle: 'long_hanfu', hat: 'sakura_bow' }), phraseIdx: 3, phase: 1.5 },
    { id: 'wl_an_3', name: 'Bình An', x: 478, y: 408, dir: 'left', rodDirX: -1, rodId: 'rod_7', bobberDx: -102, bobberDy: -16, avatar: m({ outfit: 'royal_scholar', hat: 'crown' }), phraseIdx: 1, phase: 0.9 },
    { id: 'wl_an_4', name: 'An Nhiên', x: 800, y: 495, dir: 'left', rodDirX: -1, rodId: 'rod_4', bobberDx: -108, bobberDy: 8, avatar: f({ outfit: 'qipao_red', hairStyle: 'ponytail' }), phraseIdx: 0, phase: 4.0 },
    { id: 'wl_an_5', name: 'Gia Bảo', x: 930, y: 120, dir: 'down', rodDirX: 1, rodId: 'rod_3', bobberDx: 55, bobberDy: 95, avatar: m({ outfit: 'school_navy', hairStyle: 'boy_short' }), phraseIdx: 3, phase: 2.5 },
    { id: 'wl_an_6', name: 'Ngọc Lan', x: 960, y: 706, dir: 'up', rodDirX: -1, rodId: 'rod_6', bobberDx: -48, bobberDy: -92, avatar: f({ outfit: 'dunhuang_silk', hairStyle: 'wavy_princess' }), phraseIdx: 1, phase: 0.4 },
  ];
}

function isPointOnPier(x: number, y: number): boolean {
  for (const p of PIERS) {
    if (x >= p.x + 8 && x <= p.x + p.w - 8 && y >= p.y + 8 && y <= p.y + p.h + 14) {
      return true;
    }
  }
  return false;
}

function isPointInWater(x: number, y: number): boolean {
  if (isPointOnPier(x, y)) return false;
  // Bo tròn nhẹ 4 góc ao/vịnh
  const rx = WATER_RECT.w / 2;
  const ry = WATER_RECT.h / 2;
  const cx = WATER_RECT.x + rx;
  const cy = WATER_RECT.y + ry;
  const dx = Math.abs(x - cx);
  const dy = Math.abs(y - cy);
  if (dx > rx || dy > ry) return false;
  const cornerW = 110;
  const cornerH = 110;
  if (dx > rx - cornerW && dy > ry - cornerH) {
    const nx = (dx - (rx - cornerW)) / cornerW;
    const ny = (dy - (ry - cornerH)) / cornerH;
    return nx * nx + ny * ny <= 1;
  }
  return true;
}

function canWalkAt(x: number, y: number): boolean {
  if (x < 64 || x > WORLD_W - 64 || y < 90 || y > WORLD_H - 64) return false;
  // Không đi xuyên qua thân quầy Tiệm Cá
  if (x > SHOP_POS.x - 102 && x < SHOP_POS.x + 102 && y > SHOP_POS.y - 115 && y < SHOP_POS.y - 8) {
    return false;
  }
  return !isPointInWater(x, y);
}

/** Kiểm tra người chơi có đứng gần mép nước để thả cần không, đồng thời trả vị trí phao đẹp trên mặt nước. */
function findCastSpot(px: number, py: number): {
  canFish: boolean;
  waterDir: FacingDir;
  rodDirX: 1 | -1;
  bobberX: number;
  bobberY: number;
} {
  const probes: { dir: FacingDir; rodDirX: 1 | -1; dx: number; dy: number }[] = [
    { dir: 'up', rodDirX: 1, dx: 24, dy: -110 },
    { dir: 'down', rodDirX: 1, dx: 24, dy: 110 },
    { dir: 'right', rodDirX: 1, dx: 122, dy: 6 },
    { dir: 'left', rodDirX: -1, dx: -122, dy: 6 },
  ];
  for (const pr of probes) {
    const bx = px + pr.dx;
    const by = py + pr.dy;
    const nearEdge = isPointInWater(px + pr.dx * 0.48, py + pr.dy * 0.48);
    if (nearEdge && isPointInWater(bx, by)) {
      return { canFish: true, waterDir: pr.dir, rodDirX: pr.rodDirX, bobberX: bx, bobberY: by };
    }
  }
  return { canFish: false, waterDir: 'up', rodDirX: 1, bobberX: px, bobberY: py - 90 };
}

type FishingPhase = 'idle' | 'waiting' | 'bite' | 'reeling';

interface ActiveCastRuntime {
  castId: string;
  zone: FishZone;
  rodTier: number;
  lineTier: number;
  shadowTier: number;
  isGiant: boolean;
  fishPower: number;
  greenZonePct: number;
  stepsRequired: number;
  canBreakLine: boolean;
  waitMs: number;
  elapsedWaitMs: number;
  biteElapsedMs: number;
  bobberX: number;
  bobberY: number;
  rodDirX: 1 | -1;
  waterDir: FacingDir;
  // Bước 2: thanh lực
  currentStep: number;
  misses: number;
  needlePos: number; // 0..100
  needleDir: 1 | -1;
  greenStart: number; // 0..100 - greenZonePct
  nibbleTimer: number;
}

export interface FishingZoneViewOptions {
  initialZone: FishZone;
  avatar: ChibiAvatarConfig;
  playerName: string;
  night: boolean;
  onExit: (wallet: { coins: number; jadePaid: number; jadeLocked: number }) => void;
}

export function openFishingZoneView(
  parent: HTMLElement,
  opts: FishingZoneViewOptions,
): () => void {
  let zone: FishZone = opts.initialZone;
  let night = opts.night;
  let state: FishingSaveState = loadFishingState();
  let serverState: FishingServerState | null = null;
  let coins = 0;
  let jadePaid = 0;
  let jadeLocked = 0;

  let playerX = 798;
  let playerY = 445; // Khởi đầu ngay trên cầu gỗ giữa Ao Sen để vào là câu được ngay!
  let playerDir: FacingDir = 'left';
  let walkTarget: { x: number; y: number } | null = null;
  let time = 0;
  let shakeTimer = 0;
  let phase: FishingPhase = 'idle';
  let activeCast: ActiveCastRuntime | null = null;
  let splashParticles: { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }[] = [];
  let waterRipples: { x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string }[] = [];
  const spawnRipple = (x: number, y: number, maxR = 44, color = 'rgba(255,255,255,0.78)') => {
    waterRipples.push({ x, y, r: 6, maxR, life: 0.9, maxLife: 0.9, color });
  };
  // 12 bóng cá bơi tự nhiên dưới mặt nước (4 kích cỡ tương ứng 4 độ hiếm: Thường / Hiếm / Cực hiếm / Thần thoại)
  let ambientFish: { x: number; y: number; vx: number; vy: number; tier: number; phase: number }[] = Array.from(
    { length: 12 },
    (_, i) => ({
      x: WATER_RECT.x + 120 + (i * 97) % (WATER_RECT.w - 240),
      y: WATER_RECT.y + 80 + (i * 71) % (WATER_RECT.h - 160),
      vx: (i % 2 === 0 ? 1 : -1) * (15 + (i % 4) * 5),
      vy: ((i % 3) - 1) * 6,
      tier: [1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 6][i % 12],
      phase: i * 1.13,
    }),
  );
  // Ambient Juice: chuồn chuồn ban ngày & đom đóm ban đêm
  const dragonflies = Array.from({ length: 6 }, (_, i) => ({
    baseX: WATER_RECT.x + 140 + i * 175,
    baseY: WATER_RECT.y + 90 + (i % 3) * 140,
    phase: i * 1.7,
    hue: i % 2 === 0 ? '#38BDF8' : '#F472B6',
  }));
  const fireflies = Array.from({ length: 18 }, (_, i) => ({
    x: 120 + ((i * 197) % (WORLD_W - 240)),
    y: 100 + ((i * 131) % (WORLD_H - 180)),
    phase: i * 0.9,
  }));
  // Hitbox nút loa trên bong bóng thoại NPC đang hiện (để bấm nghe phát âm tiếng Trung!)
  let activeNpcSpeakerHitbox: { x: number; y: number; r: number; zh: string } | null = null;
  let guestTooltipOpen = false;
  let npcs = buildAnglerNpcsForZone(zone);
  const keys = new Set<string>();
  let activeSubModalCleanup: (() => void) | null = null;
  let closed = false;
  let rafId = 0;
  let lastTs = performance.now();

  const root = document.createElement('div');
  root.className = 'yw-fishing-zone-root';
  root.style.cssText =
    'position:fixed;inset:0;z-index:75;background:#121826;overflow:hidden;user-select:none;font-family:"Baloo 2","Segoe UI",sans-serif;';

  const zoneIconKey = (z: FishZone): HudIconKey => (z === 'west_lake' ? 'lotus' : z === 'river' ? 'river' : 'sea');
  const baitIconKey = (b: BaitId): HudIconKey =>
    b === 'bait_gold' ? 'baitGold' : b === 'bait_aroma' ? 'baitFragrant' : 'baitCommon';

  root.innerHTML = `
    <canvas data-fz-canvas style="position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;"></canvas>

    <!-- HUD TRÊN (100% Icon Vector/WebP — 0 Emoji hệ thống) -->
    <div style="position:absolute;top:10px;left:12px;right:12px;z-index:10;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;pointer-events:none;">
      <div style="display:flex;flex-direction:column;gap:6px;pointer-events:auto;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <button type="button" data-fz-exit style="display:inline-flex;align-items:center;gap:5px;padding:7px 13px;border-radius:14px;border:2.5px solid #5C4033;background:#FAF6F0;color:#352832;font:800 13px inherit;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.2);">◀ Về Thành Phố</button>
          <div style="display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:14px;border:2.5px solid #5C4033;background:rgba(250,246,240,0.96);font-size:13px;font-weight:800;color:#352832;">
            <span style="display:inline-flex;align-items:center;gap:4px;">${renderUiIcon('coin', 'ui-coin', 16)}<span data-fz-coins>0</span> Xu</span>
            <span style="opacity:.25;">|</span>
            <span style="display:inline-flex;align-items:center;gap:3px;">${renderUiIcon('jade', 'ui-jade', 16)}<span data-fz-jade-paid>0</span></span>
            <span style="opacity:.25;">|</span>
            <span style="display:inline-flex;align-items:center;gap:3px;color:#0D826C;">${renderUiIcon('lock', 'ui-lock', 13)}${renderUiIcon('jade', 'ui-jade', 15)}<span data-fz-jade-locked>0</span></span>
          </div>
          <button type="button" data-fz-daynight title="Đổi Ngày / Đêm" style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;border-radius:12px;border:2px solid #5C4033;background:rgba(250,246,240,0.95);color:#352832;font:800 12.5px inherit;cursor:pointer;">${HUD_SVG.moon}<span>Đêm</span></button>
        </div>

        <!-- Chuyển nhanh 3 khu câu -->
        <div style="display:flex;gap:6px;flex-wrap:wrap;" data-fz-zone-tabs>
          ${(['west_lake', 'river', 'sea'] as FishZone[])
            .map(
              (z) => `<button type="button" data-fz-zone="${z}" style="display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:12px;border:2px solid #5C4033;font:800 12.5px inherit;cursor:pointer;">${HUD_SVG[zoneIconKey(z)]}<span>${FISHING_ZONE_META[z].nameVi}</span></button>`,
            )
            .join('')}
        </div>

        <!-- Badge gọn trạng thái server + Khuyến cáo sức khỏe 180 phút -->
        <div style="position:relative;display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" data-fz-server-bar style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:10px;border:1.5px solid rgba(255,255,255,0.22);background:rgba(28,38,69,0.82);color:#FFFFFF;font:800 11.5px inherit;cursor:pointer;text-shadow:0 1px 2px rgba(0,0,0,0.35);">
            ${HUD_SVG.info}<span>Đang đồng bộ...</span>
          </button>
          <span style="font-size:10.5px;font-weight:700;color:#FFFDF8;background:rgba(24,20,38,0.56);padding:2px 9px;border-radius:999px;text-shadow:0 1px 2px rgba(0,0,0,0.45);">${VN_HEALTH_WARNING_TEXT}</span>
          <div data-fz-server-tip style="display:none;position:absolute;top:calc(100% + 6px);left:0;width:min(340px,80vw);padding:8px 11px;border-radius:12px;background:#FAF6F0;border:2px solid #5C4033;color:#352832;font-size:12px;font-weight:700;line-height:1.45;box-shadow:0 10px 24px rgba(15,23,42,0.32);z-index:20;"></div>
        </div>
      </div>

      <!-- Các nút tiện ích bên phải (dưới Mini-map) -->
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;margin-top:114px;pointer-events:auto;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
          <button type="button" data-fz-open-shop style="display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:13px;border:2.5px solid #5C4033;background:#10B981;color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.35);font:800 12.5px inherit;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.22);">${renderUiIcon('fish', 'ui-fish-market', 16)}<span>Tiệm Cá (<span data-fz-bag-count>0/20</span>)</span></button>
          <button type="button" data-fz-open-dex style="display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:13px;border:2.5px solid #5C4033;background:#F43F5E;color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.35);font:800 12.5px inherit;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.22);">${renderUiIcon('book', 'ui-fish-dex', 15)}<span>Sổ Cá (<span data-fz-dex-count>0/81</span>)</span></button>
        </div>
      </div>
    </div>

    <!-- BANNER THÔNG BÁO TOÀN SERVER (SIÊU HIẾM / THẦN THOẠI 鲲) -->
    <div data-fz-announce style="display:none;position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:12;padding:7px 16px;border-radius:99px;background:linear-gradient(90deg,#B45309,#D97706,#B45309);border:2.5px solid #FEF08A;color:#FFFBEB;font-size:13px;font-weight:800;box-shadow:0 8px 24px rgba(0,0,0,0.35);white-space:nowrap;"></div>

    <!-- TOAST -->
    <div data-fz-toast style="display:none;position:absolute;top:126px;left:50%;transform:translateX(-50%);z-index:14;padding:8px 16px;border-radius:14px;background:rgba(31,27,46,0.92);color:#FFFDF8;border:2px solid #F5B82E;font-size:13px;font-weight:800;box-shadow:0 8px 22px rgba(0,0,0,0.28);text-align:center;max-width:min(520px,90vw);"></div>

    <!-- THANH LỰC KÉO CÁ (BƯỚC 2 — gọn đẹp ngay phía dưới, không che khuất hồ câu!) -->
    <div data-fz-reel-box style="display:none;position:absolute;bottom:94px;left:50%;transform:translateX(-50%);z-index:13;width:min(520px,92vw);background:rgba(250,246,240,0.97);border:3px solid #5C4033;border-radius:18px;padding:12px 16px;box-shadow:0 14px 36px rgba(15,23,42,0.38);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:13px;font-weight:800;">
        <span data-fz-reel-title style="color:#186E8C;">Giằng cá! Chạm đúng ô xanh!</span>
        <span data-fz-reel-steps style="color:#DC2626;">Nấc 0/1 · Trượt 0/3</span>
      </div>
      <div data-fz-reel-track style="position:relative;height:28px;border-radius:99px;background:#FEE2E2;border:2.5px solid #5C4033;overflow:hidden;">
        <div data-fz-reel-green style="position:absolute;top:0;bottom:0;background:#10B981;border-left:2px solid #065F46;border-right:2px solid #065F46;"></div>
        <div data-fz-reel-needle style="position:absolute;top:-2px;bottom:-2px;width:8px;margin-left:-4px;border-radius:4px;background:#352832;border:2px solid #FFD147;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:10px;">
        <span data-fz-reel-hint style="font-size:11.5px;color:#57534E;font-weight:700;">Bấm Space hoặc nút KÉO khi kim vào ô xanh!</span>
        <button type="button" data-fz-reel-hit style="padding:8px 22px;border-radius:12px;border:2.5px solid #5C4033;background:#F43F5E;color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.35);font:900 14px inherit;cursor:pointer;">KÉO! (Space)</button>
      </div>
    </div>

    <!-- THANH ĐIỀU KHIỂN ĐÁY (Cần · Dây · Chọn Mồi · Nút Thả Cần / Giật Cần) -->
    <div style="position:absolute;bottom:12px;left:12px;right:12px;z-index:11;display:flex;justify-content:space-between;align-items:flex-end;gap:10px;pointer-events:none;flex-wrap:wrap;">
      <div style="display:flex;flex-direction:column;gap:6px;background:rgba(250,246,240,0.96);border:2.5px solid #5C4033;border-radius:16px;padding:8px 12px;pointer-events:auto;box-shadow:0 8px 20px rgba(0,0,0,0.2);">
        <div data-fz-gear-summary style="font-size:12px;font-weight:800;color:#352832;">Cần Tre (P1 · 100/100) · Dây C1 (50/50)</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;" data-fz-bait-bar></div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;pointer-events:auto;">
        <button type="button" data-fz-action-btn style="display:inline-flex;align-items:center;gap:7px;padding:12px 24px;border-radius:18px;border:3px solid #5C4033;background:#10B981;color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.35);font:900 16px inherit;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,0.28);">
          ${HUD_SVG.rod}<span>Thả cần (Space)</span>
        </button>
      </div>
    </div>

    <!-- THẺ CÁ LÊN BỜ (BƯỚC 3 — giảm mờ nền dịu mắt chuẩn V4) -->
    <div data-fz-catch-card style="display:none;position:fixed;inset:0;z-index:88;background:rgba(15,23,42,0.48);backdrop-filter:blur(5px);align-items:center;justify-content:center;padding:16px;"></div>
  `;

  parent.appendChild(root);

  const canvas = root.querySelector<HTMLCanvasElement>('[data-fz-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const coinsEl = root.querySelector<HTMLElement>('[data-fz-coins]')!;
  const jadePaidEl = root.querySelector<HTMLElement>('[data-fz-jade-paid]')!;
  const jadeLockedEl = root.querySelector<HTMLElement>('[data-fz-jade-locked]')!;
  const bagCountEl = root.querySelector<HTMLElement>('[data-fz-bag-count]')!;
  const dexCountEl = root.querySelector<HTMLElement>('[data-fz-dex-count]')!;
  const serverBarEl = root.querySelector<HTMLButtonElement>('[data-fz-server-bar]')!;
  const serverTipEl = root.querySelector<HTMLElement>('[data-fz-server-tip]')!;
  const announceEl = root.querySelector<HTMLElement>('[data-fz-announce]')!;
  const toastEl = root.querySelector<HTMLElement>('[data-fz-toast]')!;
  const gearSummaryEl = root.querySelector<HTMLElement>('[data-fz-gear-summary]')!;
  const baitBarEl = root.querySelector<HTMLElement>('[data-fz-bait-bar]')!;
  const actionBtn = root.querySelector<HTMLButtonElement>('[data-fz-action-btn]')!;
  const reelBox = root.querySelector<HTMLElement>('[data-fz-reel-box]')!;
  const reelTitle = root.querySelector<HTMLElement>('[data-fz-reel-title]')!;
  const reelSteps = root.querySelector<HTMLElement>('[data-fz-reel-steps]')!;
  const reelGreen = root.querySelector<HTMLElement>('[data-fz-reel-green]')!;
  const reelNeedle = root.querySelector<HTMLElement>('[data-fz-reel-needle]')!;
  const reelHint = root.querySelector<HTMLElement>('[data-fz-reel-hint]')!;
  const reelHitBtn = root.querySelector<HTMLButtonElement>('[data-fz-reel-hit]')!;
  const catchCardHost = root.querySelector<HTMLElement>('[data-fz-catch-card]')!;
  const dayNightBtn = root.querySelector<HTMLButtonElement>('[data-fz-daynight]')!;

  let toastTimer = 0;
  const showToast = (msg: string) => {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.style.display = 'none';
    }, 3200);
  };

  let annTimer = 0;
  const showAnnouncement = (ann: FishingAnnouncement) => {
    const tag = ann.rarity === 'mythic' ? '🐉 THẦN THOẠI BẮC MINH' : '🌟 SIÊU HIẾM TOÀN SERVER';
    announceEl.textContent = `${tag}: ${ann.playerName} vừa câu được ${ann.hanzi} (${ann.nameVi})!`;
    announceEl.style.display = 'block';
    window.clearTimeout(annTimer);
    annTimer = window.setTimeout(() => {
      announceEl.style.display = 'none';
    }, 6500);
  };

  const syncWalletHud = async () => {
    const p = await ensureProgress();
    coins = getCoins(p);
    const jb = getJadeBreakdown(p);
    jadePaid = jb.paid;
    jadeLocked = jb.locked;
    coinsEl.textContent = coins.toLocaleString('vi-VN');
    jadePaidEl.textContent = String(jadePaid);
    jadeLockedEl.textContent = String(jadeLocked);
  };

  const refreshServerState = async () => {
    const idToken = await getSignedInIdToken();
    serverState = await fetchFishingServerState(idToken);
    if (serverState.mode === 'server') {
      const detail = `Cổng Siêu hiếm: ${serverState.castsSinceLastSuperRare}/${serverState.minCastsForSuperRare} lượt · Tuần này: ${serverState.accountSuperRareWeekCount}/3 (Server ${serverState.serverSuperRareWeekCount}/100) · 鲲: ${serverState.serverMythicWeekCount}/3`;
      serverBarEl.innerHTML = `${HUD_SVG.shield}<span>Online · ${serverState.accountSuperRareWeekCount}/3</span>`;
      serverBarEl.title = detail;
      serverTipEl.textContent = detail;
      const lastAnn = serverState.announcements[serverState.announcements.length - 1];
      if (lastAnn && Date.now() / 1000 - lastAnn.iat < 120) {
        showAnnouncement(lastAnn);
      }
    } else {
      const detail = 'Chế độ Khách (cục bộ): câu bể Thường → Cực hiếm bằng Xu · Đăng nhập để mở cổng Siêu hiếm & Thần Thoại 鲲.';
      serverBarEl.innerHTML = `${HUD_SVG.info}<span>Khách</span>`;
      serverBarEl.title = detail;
      serverTipEl.textContent = detail;
    }
  };
  serverBarEl.addEventListener('click', () => {
    guestTooltipOpen = !guestTooltipOpen;
    serverTipEl.style.display = guestTooltipOpen ? 'block' : 'none';
  });
  serverBarEl.addEventListener('mouseenter', () => {
    serverTipEl.style.display = 'block';
  });
  serverBarEl.addEventListener('mouseleave', () => {
    if (!guestTooltipOpen) serverTipEl.style.display = 'none';
  });

  const refreshGearAndHud = () => {
    const cap = getBagCapacity(state);
    bagCountEl.textContent = `${state.bagFish.length}/${cap}`;
    const dexProg = countDexProgress(state.dex);
    dexCountEl.textContent = `${dexProg.totalUnlocked}/81`;
    const rod = getEquippedRod(state);
    const rodDef = rod ? FISHING_ROD_BY_ID.get(rod.rodId) : FISHING_RODS[0];
    const lineDef = FISHING_LINE_BY_ID.get(state.lineId) ?? FISHING_LINES[0];
    gearSummaryEl.textContent = `${rodDef?.nameVi ?? 'Cần Tre'} (P${rodDef?.power ?? 1} · ${rod?.durability ?? 0}/${rod?.maxDurability ?? 100}) · ${lineDef.nameVi} (${state.lineDurability}/${lineDef.maxDurability})`;

    root.querySelectorAll<HTMLButtonElement>('[data-fz-zone]').forEach((b) => {
      const z = b.dataset.fzZone as FishZone;
      const active = z === zone;
      b.style.background = active ? (z === 'sea' ? '#1D4ED8' : '#10B981') : 'rgba(250,246,240,0.94)';
      b.style.color = active ? '#FFFFFF' : '#352832';
      b.style.textShadow = active ? '0 1px 2px rgba(0,0,0,0.35)' : 'none';
    });

    baitBarEl.innerHTML = FISHING_BAITS.map((b) => {
      const count = state.baits[b.id] ?? 0;
      const active = state.selectedBait === b.id;
      return `<button type="button" data-select-bait="${b.id}" style="display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:10px;border:2px solid #5C4033;background:${
        active ? '#FFD147' : '#FAF6F0'
      };font:800 11.5px inherit;cursor:pointer;color:#352832;">${renderUiIcon(baitIconKey(b.id), `fishing-${b.id}`, 16)}<span>${escapeHtml(b.nameVi)} (${count})</span></button>`;
    }).join('');
    baitBarEl.querySelectorAll<HTMLElement>('[data-select-bait]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (phase !== 'idle') return;
        state = { ...state, selectedBait: btn.dataset.selectBait as BaitId };
        saveFishingState(state);
        refreshGearAndHud();
      });
    });

    dayNightBtn.innerHTML = night ? `${HUD_SVG.sun}<span>Ngày</span>` : `${HUD_SVG.moon}<span>Đêm</span>`;
    updateActionButton();
  };

  const spawnSplash = (x: number, y: number, color = '#FFFFFF', count = 10) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 88;
      splashParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        life: 0.45 + Math.random() * 0.35,
        color,
        r: 2.5 + Math.random() * 3.5,
      });
    }
  };

  const updateActionButton = () => {
    const nearShop = Math.hypot(playerX - SHOP_POS.x, playerY - SHOP_POS.y) < 135;
    actionBtn.style.color = '#FFFFFF';
    actionBtn.style.textShadow = '0 1px 2px rgba(0,0,0,0.35)';
    if (phase === 'waiting') {
      actionBtn.innerHTML = `${HUD_SVG.rod}<span>Đang chờ cá ăn...</span>`;
      actionBtn.style.background = '#64748B';
      return;
    }
    if (phase === 'bite') {
      actionBtn.innerHTML = `${HUD_SVG.sparkle}<span>GIẬT CẦN NGAY! (Space)</span>`;
      actionBtn.style.background = '#F43F5E';
      return;
    }
    if (phase === 'reeling') {
      actionBtn.innerHTML = `${HUD_SVG.rod}<span>Đang kéo cá...</span>`;
      actionBtn.style.background = '#D97706';
      return;
    }
    if (nearShop) {
      actionBtn.innerHTML = `${HUD_SVG.fish}<span>Vào Tiệm Cá (Space)</span>`;
      actionBtn.style.background = '#186E8C';
      return;
    }
    const spot = findCastSpot(playerX, playerY);
    if (spot.canFish) {
      actionBtn.innerHTML = `${HUD_SVG.rod}<span>Thả cần (Space)</span>`;
      actionBtn.style.background = '#10B981';
    } else {
      actionBtn.innerHTML = `${HUD_SVG.pin}<span>Đi sát bờ / cầu gỗ để câu</span>`;
      actionBtn.style.background = '#64748B';
    }
  };

  const showCatchResultCard = (
    caught: CaughtFishItem,
    isFirst: boolean,
    dexBonusXu: number,
    specialEffect?: 'mythic_kun' | null,
  ) => {
    const sp = FISH_BY_ID.get(caught.fishId);
    if (!sp) return;
    const rm = FISH_RARITY_META[sp.rarity];
    const sm = FISH_SIZE_META[caught.size];
    const isGiant = caught.size === 'giant';
    catchCardHost.style.display = 'flex';
    catchCardHost.innerHTML = `
      <div style="width:min(440px,100%);background:#FFFDF8;border:3px solid #3B2A2E;border-radius:22px;padding:18px;text-align:center;box-shadow:0 24px 56px rgba(0,0,0,0.42);">
        ${
          specialEffect === 'mythic_kun'
            ? '<div style="margin-bottom:8px;padding:5px 12px;border-radius:99px;background:#DBEAFE;border:2px solid #2563EB;color:#1E40AF;font-weight:900;font-size:13px;">🐉 THẦN THOẠI BẮC MINH HIỆN THẾ!</div>'
            : isGiant
              ? '<div style="margin-bottom:8px;padding:5px 12px;border-radius:99px;background:#FEF3C7;border:2px solid #F59E0B;color:#B45309;font-weight:900;font-size:13px;">🔥 CÁ KHỦNG! (×2,5 giá trị)</div>'
              : ''
        }
        <div style="display:inline-block;padding:3px 10px;border-radius:99px;background:${rm.bg};color:${rm.color};font-weight:800;font-size:12px;margin-bottom:8px;">
          ${rm.labelVi} · Cỡ ${sm.labelVi} · ${caught.weightKg} kg
        </div>
        <canvas data-caught-canvas width="280" height="146" style="width:240px;height:125px;margin:0 auto 8px;display:block;background:#EAF6FC;border-radius:16px;border:2px solid #3B2A2E;"></canvas>
        <!-- B1.8: Thẻ kết quả bắt được cá CHỈ hiện tên tiếng Việt; chữ Hán & Pinyin sống trong Sổ Cá (lớp học) -->
        <div style="font-size:22px;font-weight:900;color:#352832;margin-bottom:10px;">${escapeHtml(sp.nameVi)}</div>
        <div style="background:#F7F2E8;border-radius:12px;padding:8px 12px;font-size:13px;font-weight:700;color:#44403C;margin-bottom:10px;">
          Giá tham khảo tại Tiệm Cá: <b>${caught.xuPrice.toLocaleString('vi-VN')} Xu</b>${
            caught.lockedJade > 0 ? ` + <b style="color:#0D826C;">🔒 ${caught.lockedJade} Ngọc Khóa</b>` : ''
          }
          <div style="font-size:11.5px;color:#78716C;margin-top:2px;">Cá đã cất vào Túi Câu (${state.bagFish.length}/${getBagCapacity(state)}) — ghé Tiệm Cá bên phải để bán!</div>
        </div>
        ${
          isFirst
            ? `<div style="margin-bottom:10px;padding:6px 10px;border-radius:10px;background:#DCFCE7;border:1.5px solid #15B89A;color:#065F46;font-size:12.5px;font-weight:800;">✨ Mở thẻ mới trong Sổ Cá! Thưởng ngay +${dexBonusXu} Xu!</div>`
            : ''
        }
        <button type="button" data-close-catch style="width:100%;padding:10px;border-radius:14px;border:2.5px solid #3B2A2E;background:#15B89A;color:#fff;font:900 15px inherit;cursor:pointer;">✓ Cất vào Túi Câu & Câu tiếp</button>
      </div>
    `;
    const cv = catchCardHost.querySelector<HTMLCanvasElement>('[data-caught-canvas]');
    if (cv) {
      const c2 = cv.getContext('2d');
      if (c2) drawFishIllustration(c2, sp, cv.width / 2, cv.height / 2, 1.55, 0.5);
    }
    catchCardHost.querySelector('[data-close-catch]')?.addEventListener('click', () => {
      catchCardHost.style.display = 'none';
    });
  };

  const finishCastOutcome = async (outcome: 'caught' | 'escaped' | 'line_broke' | 'late_hook') => {
    if (!activeCast) return;
    const cast = activeCast;
    activeCast = null;
    phase = 'idle';
    reelBox.style.display = 'none';

    if (outcome !== 'caught') {
      state = applyStruggleWear(state, {
        fishPower: cast.fishPower,
        rodPower: cast.rodTier,
        lineTier: cast.lineTier,
        misses: cast.misses,
        lineBroke: outcome === 'line_broke',
      });
      saveFishingState(state);
      refreshGearAndHud();
      const idToken = await getSignedInIdToken();
      await resolveFishingCast(idToken, { castId: cast.castId, outcome, playerName: opts.playerName });
      if (outcome === 'line_broke') {
        fishingAudio.playLineBreak();
        showToast('💥 Phựt! Dây câu quá yếu bị cá giật đứt! Mất cá + mất mồi + trừ 5 bền cần!');
      } else if (outcome === 'late_hook') {
        audioService.playSfx('err');
        showToast('💦 Giật trễ quá rồi! Cá nhả móc mất 1 mồi.');
      } else {
        audioService.playSfx('err');
        showToast('💦 Trượt 3 lần — cá tuột mất rồi! (Mất 1 mồi; siêu hiếm tuột không tính trần tuần)');
      }
      void refreshServerState();
      return;
    }

    // Câu thành công!
    state = applyStruggleWear(state, {
      fishPower: cast.fishPower,
      rodPower: cast.rodTier,
      lineTier: cast.lineTier,
      misses: cast.misses,
      lineBroke: false,
    });
    const idToken = await getSignedInIdToken();
    const res = await resolveFishingCast(idToken, {
      castId: cast.castId,
      outcome: 'caught',
      playerName: opts.playerName,
    });
    if (!res.ok || !res.fishId || !res.size) {
      saveFishingState(state);
      refreshGearAndHud();
      showToast('Chưa xác nhận được kết quả câu từ máy chủ. Thử lại nhé!');
      return;
    }

    const rec = recordCaughtFish(state, {
      fishId: res.fishId,
      size: res.size,
      catchToken: res.catchToken,
    });
    state = rec.nextState;
    saveFishingState(state);
    if (rec.dexBonusXu > 0) {
      await earnWorldCoins(rec.dexBonusXu);
    }
    await syncFishDexToProgress(Object.keys(state.dex));
    await syncWalletHud();
    refreshGearAndHud();

    const sp = FISH_BY_ID.get(res.fishId);
    const rarity: FishRarity = sp?.rarity ?? 'common';
    if (rarity === 'common') {
      const junk = rollFishingJunk();
      if (junk) {
        await earnWorldCoins(junk.scrapXu);
        await syncWalletHud();
        refreshGearAndHud();
        showToast(`Ôi! Câu trúng "${junk.nameVi}" — bán phế liệu tại Tiệm Cá được +${junk.scrapXu} Xu!`);
        void refreshServerState();
        return;
      }
    }
    fishingAudio.playCatchFanfare(rarity, res.size === 'giant');
    if (rarity === 'super_rare' || rarity === 'mythic' || res.size === 'giant') {
      confetti({ particleCount: rarity === 'mythic' ? 140 : 75, spread: 80, origin: { y: 0.55 } });
    }
    if (res.announcement) {
      showAnnouncement(res.announcement);
    }
    showCatchResultCard(rec.caught, rec.isFirstDiscovery, rec.dexBonusXu, res.specialEffect);
    void refreshServerState();
  };

  const randomizeGreenZone = (cast: ActiveCastRuntime) => {
    const maxStart = Math.max(2, 100 - cast.greenZonePct - 2);
    cast.greenStart = 2 + Math.random() * maxStart;
    reelGreen.style.left = `${cast.greenStart}%`;
    reelGreen.style.width = `${cast.greenZonePct}%`;
  };

  const updateReelUi = () => {
    if (!activeCast) return;
    const rodDef = FISHING_RODS[activeCast.rodTier - 1];
    reelTitle.textContent = `${activeCast.isGiant ? '🔥 CÁ KHỦNG! ' : ''}Giằng cá (Sức ${activeCast.fishPower} vs ${rodDef?.nameVi ?? 'Cần'} P${activeCast.rodTier})`;
    reelSteps.textContent = `Nấc ${activeCast.currentStep}/${activeCast.stepsRequired} · Trượt ${activeCast.misses}/3`;
    reelHint.textContent = activeCast.canBreakLine
      ? '⚠️ Dây yếu hơn cá từ 2 cấp trở lên — trượt mạnh có nguy cơ đứt dây!'
      : `Ô xanh ${activeCast.greenZonePct}% · Bấm Space hoặc nút KÉO đúng lúc!`;
    reelNeedle.style.left = `${activeCast.needlePos}%`;
  };

  const handleReelStrike = () => {
    if (phase !== 'reeling' || !activeCast) return;
    const c = activeCast;
    const inGreen = c.needlePos >= c.greenStart && c.needlePos <= c.greenStart + c.greenZonePct;
    if (inGreen) {
      c.currentStep += 1;
      fishingAudio.playReelByRodTier(c.rodTier);
      const particleColor =
        c.rodTier >= 8 ? '#A78BFA' : c.rodTier === 7 ? '#FDE047' : c.rodTier === 5 ? '#E0F2FE' : '#7DD3FC';
      spawnSplash(c.bobberX, c.bobberY, particleColor, c.rodTier >= 4 ? 14 : 8);
      spawnRipple(c.bobberX, c.bobberY, 48, 'rgba(255,255,255,0.85)');
      if (c.rodTier === 8 && c.isGiant) shakeTimer = 0.28;
      if (c.currentStep >= c.stepsRequired) {
        void finishCastOutcome('caught');
        return;
      }
      randomizeGreenZone(c);
      updateReelUi();
    } else {
      c.misses += 1;
      c.currentStep = Math.max(0, c.currentStep - 1);
      fishingAudio.playLineTension();
      shakeTimer = 0.2;
      spawnSplash(c.bobberX, c.bobberY, '#FCA5A5', 10);
      if (c.canBreakLine && (c.misses >= 2 || Math.random() < 0.45)) {
        void finishCastOutcome('line_broke');
        return;
      }
      if (c.misses >= 3) {
        void finishCastOutcome('escaped');
        return;
      }
      updateReelUi();
    }
  };

  const startCastAction = async () => {
    if (phase === 'reeling') {
      handleReelStrike();
      return;
    }
    if (phase === 'bite' && activeCast) {
      fishingAudio.playHookSnap();
      spawnSplash(activeCast.bobberX, activeCast.bobberY, '#FFFFFF', 18);
      spawnRipple(activeCast.bobberX, activeCast.bobberY, 62, 'rgba(255, 224, 102, 0.9)');
      phase = 'reeling';
      reelBox.style.display = 'block';
      randomizeGreenZone(activeCast);
      updateReelUi();
      updateActionButton();
      return;
    }
    if (phase !== 'idle') return;

    // Nếu đứng ngay trước Tiệm Cá thì mở Tiệm Cá
    if (Math.hypot(playerX - SHOP_POS.x, playerY - SHOP_POS.y) < 135) {
      openShop();
      return;
    }

    const spot = findCastSpot(playerX, playerY);
    if (!spot.canFish) {
      showToast('Hãy bước sát mép bờ hoặc lên 1 trong 3 cầu gỗ rồi bấm Thả cần nhé!');
      return;
    }
    const check = canStartCast(state, zone);
    if (!check.ok) {
      audioService.playSfx('err');
      showToast(check.reason);
      return;
    }

    // Bước 1: trừ ngay 1 mồi + 1 bền dây + 1 bền cần
    state = consumeCastResources(state);
    saveFishingState(state);
    refreshGearAndHud();

    playerDir = spot.waterDir;
    walkTarget = null;
    fishingAudio.playCastSplash();
    spawnSplash(spot.bobberX, spot.bobberY, '#E0F2FE', 14);
    spawnRipple(spot.bobberX, spot.bobberY, 54, 'rgba(255,255,255,0.88)');

    const idToken = await getSignedInIdToken();
    const castRes = await requestFishingCast(idToken, {
      zone,
      rodTier: check.rodTier,
      lineTier: check.lineTier,
      baitId: state.selectedBait,
    });
    if (!castRes.ok || !castRes.castId) {
      audioService.playSfx('err');
      showToast(
        castRes.error === 'sea-rod-required'
          ? 'Khu Biển bắt buộc Cần Biển cấp 4 trở lên!'
          : 'Không thả được cần lúc này. Thử lại nhé!',
      );
      return;
    }

    activeCast = {
      castId: castRes.castId,
      zone,
      rodTier: check.rodTier,
      lineTier: check.lineTier,
      shadowTier: castRes.shadowTier ?? 1,
      isGiant: Boolean(castRes.isGiant),
      fishPower: castRes.fishPower ?? 1,
      greenZonePct: castRes.greenZonePct ?? 30,
      stepsRequired: castRes.stepsRequired ?? 1,
      canBreakLine: Boolean(castRes.canBreakLine),
      waitMs: castRes.waitMs ?? 4500,
      elapsedWaitMs: 0,
      biteElapsedMs: 0,
      bobberX: spot.bobberX,
      bobberY: spot.bobberY,
      rodDirX: spot.rodDirX,
      waterDir: spot.waterDir,
      currentStep: 0,
      misses: 0,
      needlePos: 12,
      needleDir: 1,
      greenStart: 35,
      nibbleTimer: 1.2,
    };
    phase = 'waiting';
    updateActionButton();
  };

  const openShop = () => {
    if (activeSubModalCleanup) activeSubModalCleanup();
    activeSubModalCleanup = openFishShopModal(root, FISHING_ZONE_META[zone].shopLabelVi, {
      getState: () => state,
      setState: (next) => {
        state = next;
        refreshGearAndHud();
      },
      onWalletChanged: (c, jp, jl) => {
        coins = c;
        jadePaid = jp;
        jadeLocked = jl;
        coinsEl.textContent = coins.toLocaleString('vi-VN');
        jadePaidEl.textContent = String(jadePaid);
        jadeLockedEl.textContent = String(jadeLocked);
      },
      onToast: showToast,
    });
  };

  const openDex = () => {
    if (activeSubModalCleanup) activeSubModalCleanup();
    activeSubModalCleanup = openFishDexModal(root, state);
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(rafId);
    if (activeSubModalCleanup) activeSubModalCleanup();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resizeCanvas);
    root.remove();
    opts.onExit({ coins, jadePaid, jadeLocked });
  };

  // Gắn sự kiện UI
  root.querySelector('[data-fz-exit]')?.addEventListener('click', cleanup);
  root.querySelector('[data-fz-open-shop]')?.addEventListener('click', openShop);
  root.querySelector('[data-fz-open-dex]')?.addEventListener('click', openDex);
  dayNightBtn.addEventListener('click', () => {
    night = !night;
    refreshGearAndHud();
  });
  actionBtn.addEventListener('click', () => void startCastAction());
  reelHitBtn.addEventListener('click', handleReelStrike);

  root.querySelectorAll<HTMLElement>('[data-fz-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (phase !== 'idle') {
        showToast('Đang thả cần — hoàn thành lượt câu này trước khi đổi khu nhé!');
        return;
      }
      const target = btn.dataset.fzZone as FishZone;
      zone = target;
      npcs = buildAnglerNpcsForZone(zone);
      refreshGearAndHud();
      showToast(`Đã chuyển tới ${FISHING_ZONE_META[zone].nameVi} (${FISHING_ZONE_META[zone].poolHint})!`);
    });
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (catchCardHost.style.display === 'flex') {
        catchCardHost.style.display = 'none';
      } else if (activeSubModalCleanup) {
        activeSubModalCleanup();
        activeSubModalCleanup = null;
      }
      return;
    }
    if (e.code === 'Space' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      if (catchCardHost.style.display === 'flex') {
        catchCardHost.style.display = 'none';
        return;
      }
      void startCastAction();
      return;
    }
    keys.add(e.key.toLowerCase());
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Click/chạm trên canvas: di chuyển tới điểm đi được hoặc bấm thẳng vào Tiệm Cá
  let camX = 0;
  let camY = 0;
  canvas.addEventListener('pointerdown', (ev) => {
    if (phase === 'reeling') {
      handleReelStrike();
      return;
    }
    if (phase === 'bite') {
      void startCastAction();
      return;
    }
    if (phase !== 'idle') return;
    const rect = canvas.getBoundingClientRect();
    const wx = ev.clientX - rect.left + camX;
    const wy = ev.clientY - rect.top + camY;
    // Bấm icon loa nhỏ trên bong bóng thoại NPC để nghe phát âm tiếng Trung (TTS)
    if (
      activeNpcSpeakerHitbox &&
      Math.hypot(wx - activeNpcSpeakerHitbox.x, wy - activeNpcSpeakerHitbox.y) <= activeNpcSpeakerHitbox.r + 6
    ) {
      speakZhTts(activeNpcSpeakerHitbox.zh);
      audioService.playSfx('pop');
      return;
    }
    if (Math.hypot(wx - SHOP_POS.x, wy - (SHOP_POS.y - 45)) < 110) {
      openShop();
      return;
    }
    if (canWalkAt(wx, wy)) {
      walkTarget = { x: wx, y: wy };
    }
  });

  const resizeCanvas = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(320, Math.floor(window.innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // ---------- RENDER THẾ GIỚI AO / SÔNG / BIỂN TOP-DOWN ----------
  const drawWorld = (viewW: number, viewH: number) => {
    const shakeX = shakeTimer > 0 ? (Math.random() - 0.5) * 9 : 0;
    const shakeY = shakeTimer > 0 ? (Math.random() - 0.5) * 7 : 0;

    camX = Math.max(0, Math.min(WORLD_W - viewW, playerX - viewW / 2));
    camY = Math.max(0, Math.min(WORLD_H - viewH, playerY - viewH / 2));

    ctx.save();
    ctx.translate(-camX + shakeX, -camY + shakeY);

    // 1. Mặt đất 4 phía chuẩn Art Bible V4 (Cỏ xanh cốm tươi #62B26B–#82CF76, XÓA SẠCH nền cỏ caro tối!)
    const groundTile = getTileSprite(zone === 'sea' ? 'sand-tile' : 'grass-tile');
    if (groundTile) {
      const pat = ctx.createPattern(groundTile, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }
    } else {
      const groundGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      if (zone === 'sea') {
        groundGrad.addColorStop(0, '#F6E2B3');
        groundGrad.addColorStop(0.55, '#EED198');
        groundGrad.addColorStop(1, '#E3C082');
      } else if (zone === 'river') {
        groundGrad.addColorStop(0, '#7FD078');
        groundGrad.addColorStop(0.55, '#68BA6F');
        groundGrad.addColorStop(1, '#58AA64');
      } else {
        groundGrad.addColorStop(0, '#82CF76');
        groundGrad.addColorStop(0.5, '#6EC16E');
        groundGrad.addColorStop(1, '#62B26B');
      }
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Các mảng ánh nắng ấm & cụm cỏ mảnh / hoa trắng nhỏ tự nhiên (không có ô caro checkerboard!)
      ctx.fillStyle = zone === 'sea' ? 'rgba(255,250,232,0.22)' : 'rgba(180,242,145,0.22)';
      for (let i = 0; i < 24; i++) {
        const px = 90 + ((i * 233) % (WORLD_W - 180));
        const py = 70 + ((i * 157) % (WORLD_H - 140));
        if (isPointInWater(px, py)) continue;
        ctx.beginPath();
        ctx.ellipse(px, py, 68 + (i % 3) * 24, 34 + (i % 2) * 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 65; i++) {
        const tx = 70 + ((i * 191) % (WORLD_W - 140));
        const ty = 65 + ((i * 127) % (WORLD_H - 130));
        if (isPointInWater(tx, ty)) continue;
        if (zone === 'sea') {
          // Vỏ sò & chấm cát sáng
          ctx.fillStyle = i % 3 === 0 ? '#FFF7E8' : '#E5B27A';
          ctx.beginPath();
          ctx.arc(tx, ty, i % 3 === 0 ? 3.2 : 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Cụm ngọn cỏ mảnh & hoa cúc trắng nhỏ
          ctx.strokeStyle = '#3F8E4E';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 4, ty - 7);
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + 1, ty - 9);
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + 5, ty - 6);
          ctx.stroke();
          if (i % 4 === 0) {
            ctx.fillStyle = '#FFFDF7';
            ctx.beginPath();
            ctx.arc(tx + 6, ty - 5, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFD046';
            ctx.beginPath();
            ctx.arc(tx + 6, ty - 5, 1.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Đường dạo lát đá kem ấm phía Nam mặt nước (chi tiết khe đá mềm)
    ctx.fillStyle = zone === 'sea' ? '#E4C494' : zone === 'river' ? '#D6DFDA' : '#E3CAA6';
    ctx.strokeStyle = '#5C4033';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(140, WATER_RECT.y + WATER_RECT.h + 18, 1340, 86, 16);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 64, 51, 0.2)';
    ctx.lineWidth = 1.4;
    for (let sx = 176; sx < 1450; sx += 58) {
      ctx.beginPath();
      ctx.moveTo(sx, WATER_RECT.y + WATER_RECT.h + 22);
      ctx.lineTo(sx, WATER_RECT.y + WATER_RECT.h + 100);
      ctx.stroke();
    }

    // 2. Kè đá 2.5D có thành đứng rêu phong & Mặt nước 3 tầng sống động (#45A9C4 -> #2A85A5 -> #1E6A8A)
    ctx.fillStyle = zone === 'sea' ? '#F3DFB8' : '#C8D0C5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(WATER_RECT.x - 18, WATER_RECT.y - 18, WATER_RECT.w + 36, WATER_RECT.h + 36, 118);
    ctx.fill();
    ctx.stroke();

    // Thành kè đá đứng 2.5D ở mép trên hồ tạo chiều sâu
    ctx.fillStyle = zone === 'sea' ? '#CFAF7D' : '#85948A';
    ctx.beginPath();
    ctx.roundRect(WATER_RECT.x - 4, WATER_RECT.y - 4, WATER_RECT.w + 8, WATER_RECT.h + 10, 110);
    ctx.fill();

    // Mặt nước Gradient 3 tầng chuẩn Art Bible (gần bờ sáng -> tầng giữa -> sâu thẳm tâm hồ)
    const cxW = WATER_RECT.x + WATER_RECT.w / 2;
    const cyW = WATER_RECT.y + WATER_RECT.h / 2;
    const waterGrad = ctx.createRadialGradient(
      cxW,
      cyW,
      Math.min(WATER_RECT.w, WATER_RECT.h) * 0.14,
      cxW,
      cyW,
      Math.max(WATER_RECT.w, WATER_RECT.h) * 0.58,
    );
    if (zone === 'sea') {
      waterGrad.addColorStop(0, '#165A85');
      waterGrad.addColorStop(0.56, '#2382B0');
      waterGrad.addColorStop(1, '#49B4D4');
    } else if (zone === 'river') {
      waterGrad.addColorStop(0, '#1C6C86');
      waterGrad.addColorStop(0.55, '#2A8FA8');
      waterGrad.addColorStop(1, '#49B6C9');
    } else {
      waterGrad.addColorStop(0, '#1E6A8A');
      waterGrad.addColorStop(0.55, '#2A85A5');
      waterGrad.addColorStop(1, '#45A9C4');
    }
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.roundRect(WATER_RECT.x, WATER_RECT.y + 6, WATER_RECT.w, WATER_RECT.h - 6, 106);
    ctx.fill();
    ctx.stroke();

    // Sóng lăn tăn, vòng sóng lan tỏa & bóng cá bơi dưới mặt nước
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(WATER_RECT.x, WATER_RECT.y + 6, WATER_RECT.w, WATER_RECT.h - 6, 106);
    ctx.clip();

    // Dải bọt sóng mềm ôm sát bờ kè
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(WATER_RECT.x + 8, WATER_RECT.y + 14, WATER_RECT.w - 16, WATER_RECT.h - 22, 98);
    ctx.stroke();

    // Vệt gợn sóng lăn tăn 60fps
    ctx.strokeStyle = zone === 'sea' ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.26)';
    ctx.lineWidth = 2;
    const flowShift = zone === 'river' ? (time * 42) % 180 : Math.sin(time * 1.5) * 18;
    for (let i = 0; i < 24; i++) {
      const wx = WATER_RECT.x + ((i * 127 + flowShift + WATER_RECT.w) % WATER_RECT.w);
      const wy = WATER_RECT.y + 38 + ((i * 79) % (WATER_RECT.h - 76));
      const amp = 3 + Math.sin(time * 2.4 + i) * 1.5;
      ctx.beginPath();
      ctx.moveTo(wx - 20, wy);
      ctx.quadraticCurveTo(wx - 6, wy - amp, wx, wy);
      ctx.quadraticCurveTo(wx + 6, wy + amp * 0.6, wx + 20, wy);
      ctx.stroke();
    }

    // Vòng sóng lan tỏa (`waterRipples`) khi thả phao / cá rỉa / cá cắn / giật cá
    for (const rp of waterRipples) {
      const a = Math.max(0, rp.life / rp.maxLife);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Bóng cá bơi tự nhiên dưới mặt nước (4 kích cỡ tương ứng 4 độ hiếm)
    for (const af of ambientFish) {
      drawWaterFishShadow(ctx, af.x, af.y, af.tier, Math.atan2(af.vy, af.vx), time + af.phase);
    }

    // Nếu đang chờ cá ăn → bóng cá mục tiêu bơi uốn lượn & quay đầu rỉa phao!
    if (activeCast && (phase === 'waiting' || phase === 'bite')) {
      const progressWait = Math.min(1, activeCast.elapsedWaitMs / Math.max(1, activeCast.waitMs));
      const orbitA = time * (phase === 'bite' ? 6.4 : 2.1);
      const orbitR = phase === 'bite' ? 10 : Math.max(18, 46 - progressWait * 26);
      const sx = activeCast.bobberX + Math.cos(orbitA) * orbitR;
      const sy = activeCast.bobberY + Math.sin(orbitA) * (orbitR * 0.58);
      const headAngle =
        phase === 'bite' || progressWait > 0.72
          ? Math.atan2(activeCast.bobberY - sy, activeCast.bobberX - sx)
          : orbitA + Math.PI / 2;
      drawWaterFishShadow(ctx, sx, sy, activeCast.shadowTier, headAngle, time);
    }

    // Vệt phản chiếu ánh sáng rung rinh trên mặt nước vào ban đêm (#FFB84D)
    if (night) {
      for (const lx of [350, 620, 890, 1160]) {
        const reflY = WATER_RECT.y + WATER_RECT.h - 24;
        for (let k = 0; k < 5; k++) {
          const rw = 22 - k * 3 + Math.sin(time * 5 + k + lx) * 4;
          ctx.fillStyle = `rgba(255, 184, 77, ${(0.28 - k * 0.045).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(lx + Math.sin(time * 3.2 + k) * 4, reflY - k * 11, Math.max(4, rw), 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Hoa đăng & lá sen trên Ao Sen Hồ Tây
    if (zone === 'west_lake') {
      const lanterns = [
        [340, 220], [560, 260], [660, 480], [920, 250], [990, 460], [1190, 270], [1260, 520],
      ];
      for (const [idx, [lx, ly]] of lanterns.entries()) {
        const dx = Math.sin(time * 0.9 + idx) * 8;
        const dy = Math.cos(time * 0.7 + idx) * 4;
        // Lá sen 2 tông
        ctx.fillStyle = '#38A169';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(lx + dx, ly + dy, 17, 11.5, 0, 0.25, Math.PI * 1.9);
        ctx.lineTo(lx + dx, ly + dy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Hoa sen / hoa đăng phát sáng ấm
        ctx.fillStyle = night ? 'rgba(255, 184, 77, 0.42)' : 'rgba(255, 192, 203, 0.35)';
        ctx.beginPath();
        ctx.arc(lx + dx, ly + dy - 2, night ? 24 : 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFD6E0';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(lx + dx, ly + dy - 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(lx + dx, ly + dy - 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // D3.1: 3 môi trường tách biệt hoàn toàn (Ao sen Hồ Tây · Dòng sông chảy & liễu · Sóng biển & bờ cát vàng)
    if (zone === 'west_lake') {
      for (const [lx, ly, r] of [
        [360, 290, 26], [620, 240, 22], [930, 260, 28], [1190, 320, 24],
        [340, 560, 25], [660, 590, 27], [1020, 565, 24], [1230, 540, 22],
      ]) {
        const sway = Math.sin(time * 1.4 + lx) * 2.5;
        ctx.fillStyle = '#3B9E5C';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(lx + sway, ly, r, 0.25, Math.PI * 2 - 0.25);
        ctx.lineTo(lx + sway, ly);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (r >= 25) {
          ctx.fillStyle = '#FF99B8';
          for (let p = 0; p < 5; p++) {
            const ang = (p * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.ellipse(lx + sway + Math.cos(ang) * 6, ly - 3 + Math.sin(ang) * 4, 6, 3.5, ang, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#FFE066';
          ctx.beginPath();
          ctx.arc(lx + sway, ly - 3, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (zone === 'river') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 14; i++) {
        const rx = WATER_RECT.x + 60 + (((time * 68 + i * 190) % (WATER_RECT.w - 120)));
        const ry = WATER_RECT.y + 45 + (i % 7) * 66;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + 28, ry - 4, rx + 56, ry);
        ctx.stroke();
      }
      for (const wx of [340, 580, 920, 1180]) {
        ctx.strokeStyle = '#3B8F56';
        ctx.lineWidth = 2.6;
        for (let k = -2; k <= 2; k++) {
          const swing = Math.sin(time * 2 + wx + k) * 4;
          ctx.beginPath();
          ctx.moveTo(wx + k * 7, WATER_RECT.y - 6);
          ctx.quadraticCurveTo(wx + k * 8 + swing, WATER_RECT.y + 22, wx + k * 9 + swing * 1.4, WATER_RECT.y + 44);
          ctx.stroke();
        }
      }
    } else if (zone === 'sea') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 3;
      for (let w = 0; w < 6; w++) {
        const wy = WATER_RECT.y + 50 + w * 78 + Math.sin(time * 2.2 + w) * 6;
        ctx.beginPath();
        for (let x = WATER_RECT.x + 36; x < WATER_RECT.x + WATER_RECT.w - 36; x += 48) {
          ctx.moveTo(x, wy);
          ctx.quadraticCurveTo(x + 16, wy - 7, x + 32, wy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3. Cầu gỗ 3 tầng 2.5D chuẩn Art Bible (Cọc cắm nước có bọt sóng trắng + Thành đứng #8A5830 + Mặt ván #C48752 có vân & đinh)
    for (const pier of PIERS) {
      // Tầng 1: Cọc gỗ cắm nước + vòng bọt sóng trắng quanh chân cọc
      const pilingXs = [pier.x + 10, pier.x + pier.w - 18];
      const pilingYs = [pier.y + 22, pier.y + Math.floor(pier.h * 0.48), pier.y + pier.h - 14];
      for (const py of pilingYs) {
        for (const px of pilingXs) {
          // Vòng bọt sóng trắng dao động quanh chân cọc
          const foamR = 9 + Math.sin(time * 3.8 + px + py) * 1.8;
          ctx.strokeStyle = 'rgba(255,255,255,0.68)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(px + 4, py + 24, foamR, 3.6, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Thân cọc gỗ dưới nước
          ctx.fillStyle = '#5C3A21';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.fillRect(px, py + 4, 8, 22);
          ctx.strokeRect(px, py + 4, 8, 22);
        }
      }

      // Tầng 2: Thành đứng tối màu `#8A5830` tạo độ dày 2.5D cho sàn cầu
      ctx.fillStyle = '#8A5830';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(pier.x, pier.y + 8, pier.w, pier.h + 6, 8);
      ctx.fill();
      ctx.stroke();

      // Tầng 3: Mặt ván gỗ mật ong `#C48752` có vân gỗ & đinh đồng
      ctx.fillStyle = '#C48752';
      ctx.beginPath();
      ctx.roundRect(pier.x, pier.y, pier.w, pier.h, 8);
      ctx.fill();
      ctx.stroke();

      // Vệt highlight ấm mép trái trên mặt cầu (nắng Trên-Trái)
      ctx.fillStyle = 'rgba(255, 240, 210, 0.24)';
      ctx.fillRect(pier.x + 3, pier.y + 3, 14, pier.h - 6);

      // Các khe ván ngang, vân gỗ nhẹ và đinh tán đồng 2 đầu ván
      for (let py = pier.y + 18; py < pier.y + pier.h - 8; py += 18) {
        ctx.strokeStyle = 'rgba(53, 40, 50, 0.36)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pier.x + 3, py);
        ctx.lineTo(pier.x + pier.w - 3, py);
        ctx.stroke();
        // Vân gỗ mờ
        ctx.strokeStyle = 'rgba(138, 88, 48, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pier.x + 18, py - 9);
        ctx.lineTo(pier.x + pier.w - 22, py - 8);
        ctx.stroke();
        // 2 đinh tán mỗi tấm ván
        ctx.fillStyle = '#5C4033';
        ctx.beginPath();
        ctx.arc(pier.x + 9, py - 9, 1.5, 0, Math.PI * 2);
        ctx.arc(pier.x + pier.w - 9, py - 9, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cọc lan can đầu & cuối cầu bo tròn
      ctx.fillStyle = '#E5B27A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (const [cx, cy] of [
        [pier.x + 8, pier.y + 10],
        [pier.x + pier.w - 8, pier.y + 10],
        [pier.x + 8, pier.y + pier.h - 12],
        [pier.x + pier.w - 8, pier.y + pier.h - 12],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 4. Đèn đường ấm & ghế đá công viên phía Nam (giống ảnh mẫu!)
    for (const lx of [350, 620, 890, 1160, 1410]) {
      const ly = WATER_RECT.y + WATER_RECT.h + 52;
      ctx.fillStyle = '#4B3A3E';
      ctx.fillRect(lx - 3, ly - 38, 6, 38);
      if (night) {
        ctx.fillStyle = 'rgba(255, 220, 115, 0.28)';
        ctx.beginPath();
        ctx.arc(lx, ly - 42, 32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFE082';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx, ly - 42, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    for (const bx of [540, 1020]) {
      const by = WATER_RECT.y + WATER_RECT.h + 148;
      ctx.fillStyle = '#8C593B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(bx - 48, by - 14, 96, 18, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Hải đăng ở bờ trên bên phải nếu là Vịnh Biển (nhìn thấy ngay khi vào khu Biển)
    if (zone === 'sea') {
      const hx = 1235;
      const hy = 98;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(hx - 24, hy + 40);
      ctx.lineTo(hx - 14, hy - 55);
      ctx.lineTo(hx + 14, hy - 55);
      ctx.lineTo(hx + 24, hy + 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EE4B6A';
      ctx.fillRect(hx - 18, hy - 22, 36, 18);
      ctx.fillRect(hx - 21, hy + 10, 42, 16);
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(hx, hy - 64, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 5. Tiệm Cá ngay bên bờ phải khu câu (`渔具鱼市`)
    drawFishShopStall(ctx, SHOP_POS.x, SHOP_POS.y, night, time, FISHING_ZONE_META[zone].shopLabelVi);
    // Bóng đổ tiếp đất (`rgba(20, 15, 30, 0.28)`) + NPC Chủ Tiệm Cá đứng chào khách
    ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
    ctx.beginPath();
    ctx.ellipse(SHOP_POS.x - 108, SHOP_POS.y + 19, 17, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    drawChibiCharacter(
      ctx,
      { ...DEFAULT_MALE_AVATAR, outfit: 'tang_gold', hat: 'bamboo_hat', prop: 'none', rightProp: 'none' },
      SHOP_POS.x - 108,
      SHOP_POS.y + 18,
      { dir: 'left', pose: 'walk', walking: false, time, scale: 0.96, hideShadow: true },
    );

    // 6. Vẽ 12 NPC câu cá & Nhân vật người chơi theo thứ tự Y-sort chuẩn 2.5D
    type ActorItem = { y: number; draw: () => void };
    const actors: ActorItem[] = [];
    activeNpcSpeakerHitbox = null;

    for (const npc of npcs) {
      actors.push({
        y: npc.y,
        draw: () => {
          // Bóng đổ tiếp đất elip mờ chuẩn Art Bible (`rgba(20, 15, 30, 0.28)`)
          ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
          ctx.beginPath();
          ctx.ellipse(npc.x, npc.y + 1.5, 16, 5.8, 0, 0, Math.PI * 2);
          ctx.fill();
          drawChibiCharacter(ctx, npc.avatar, npc.x, npc.y, {
            dir: npc.dir,
            pose: 'walk',
            walking: false,
            time: time + npc.phase,
            scale: 0.9,
            hideShadow: true,
          });
          // Cần câu + phao nổi trên mặt nước của từng NPC (dây câu Bézier chùng tự nhiên)
          const handX = npc.x + npc.rodDirX * 12;
          const handY = npc.y - 26;
          drawFishingRod(ctx, npc.rodId, handX, handY, {
            dirX: npc.rodDirX,
            bend: 0.14 + Math.sin(time * 2.2 + npc.phase) * 0.05,
            scale: 0.78,
            time: time + npc.phase,
            showLine: true,
            lineTension: 0.1,
            bobberOffset: {
              dx: npc.bobberDx * npc.rodDirX,
              dy: npc.bobberDy + Math.sin(time * 4 + npc.phase) * 2.5,
            },
          });
          // Thẻ tên gọn trên đầu NPC
          ctx.save();
          ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
          const tw = ctx.measureText(npc.name).width + 14;
          ctx.fillStyle = 'rgba(250,246,240,0.94)';
          ctx.strokeStyle = '#5C4033';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(npc.x - tw / 2, npc.y - 84, tw, 18, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#352832';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(npc.name, npc.x, npc.y - 75);
          ctx.restore();

          // B1.3: Bong bóng thoại NPC bạn câu thuần tiếng Việt (#FFFDF7, viền #5C4033, đuôi nhọn)
          const cycle = Math.floor((time + npc.phase * 3) / 7) % npcs.length;
          if (cycle === npcs.indexOf(npc)) {
            const p = FISHING_ZONE_NPC_PHRASES[npc.phraseIdx % FISHING_ZONE_NPC_PHRASES.length];
            const viText = p.vi;
            ctx.save();
            ctx.font = '700 11.5px "Baloo 2", "Segoe UI", sans-serif';
            const w1 = ctx.measureText(viText).width;
            const bw = Math.min(255, Math.max(110, w1 + 22));
            const bx = npc.x - bw / 2;
            const by = npc.y - 122;
            const bh = 30;
            ctx.fillStyle = '#FFFDF7';
            ctx.strokeStyle = '#5C4033';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 11);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFFDF7';
            ctx.beginPath();
            ctx.moveTo(npc.x - 6, by + bh - 1);
            ctx.lineTo(npc.x + 6, by + bh - 1);
            ctx.lineTo(npc.x, by + bh + 7);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(npc.x - 6, by + bh);
            ctx.lineTo(npc.x, by + bh + 7);
            ctx.lineTo(npc.x + 6, by + bh);
            ctx.stroke();
            ctx.fillStyle = '#352832';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(viText, npc.x, by + bh / 2, bw - 16);
            ctx.restore();
          }
        },
      });
    }

    // Nhân vật của người chơi
    const equippedRod = getEquippedRod(state);
    const moving = keys.size > 0 || walkTarget !== null;
    actors.push({
      y: playerY,
      draw: () => {
        // Bóng đổ tiếp đất elip mờ chuẩn Art Bible (`rgba(20, 15, 30, 0.28)`)
        ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
        ctx.beginPath();
        ctx.ellipse(playerX, playerY + 2, 18.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        drawChibiCharacter(
          ctx,
          { ...opts.avatar, prop: 'none', rightProp: 'none' },
          playerX,
          playerY,
          {
            dir: playerDir,
            pose: 'walk',
            walking: moving && phase === 'idle',
            time,
            scale: 1.0,
            hideShadow: true,
          },
        );

        // Vẽ cần câu đang cầm trên tay người chơi (Z=13) với dây câu Bézier chùng/căng theo lực kéo
        if (equippedRod) {
          const rodDirX: 1 | -1 = activeCast
            ? activeCast.rodDirX
            : playerDir === 'left'
              ? -1
              : 1;
          const handX = playerX + rodDirX * 14;
          const handY = playerY - 30;
          const bend =
            phase === 'reeling'
              ? 0.45 + Math.sin(time * 18) * 0.12
              : phase === 'bite'
                ? 0.34
                : 0.12;
          const lineTension = phase === 'reeling' ? 0.94 : phase === 'bite' ? 0.65 : 0.08;
          drawFishingRod(ctx, equippedRod.rodId, handX, handY, {
            dirX: rodDirX,
            bend,
            scale: 0.92,
            time,
            showLine: phase !== 'idle' && Boolean(activeCast),
            lineTension,
            bobberOffset: activeCast
              ? {
                  dx: (activeCast.bobberX - handX) * rodDirX / 0.92,
                  dy:
                    (activeCast.bobberY - handY + (phase === 'bite' ? 10 : Math.sin(time * 5) * 3)) /
                    0.92,
                }
              : undefined,
          });
        }

        // Dấu "!" to trên đầu khi cá cắn câu (Bước 1)
        if (phase === 'bite') {
          ctx.save();
          ctx.fillStyle = '#F43F5E';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(playerX, playerY - 108, 19, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', playerX, playerY - 107);
          ctx.restore();
        }

        // Thẻ tên người chơi nổi bật màu đỏ san hô `#F43F5E` (không dùng emoji hệ thống)
        ctx.save();
        ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
        const label = opts.playerName;
        const tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = '#F43F5E';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(playerX - tw / 2, playerY - 92, tw, 20, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, playerX, playerY - 82);
        ctx.restore();
      },
    });

    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.draw();

    // 7. Hạt tia nước (splash particles)
    for (const pt of splashParticles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7b. Ambient Juice: Chuồn chuồn bay / đậu lá sen ban ngày; Lớp tint xanh đêm `rgba(28, 38, 69, 0.45)` + nguồn sáng `#FFB84D` + Đom đóm ban đêm!
    if (!night) {
      for (const df of dragonflies) {
        const dx = df.baseX + Math.sin(time * 1.1 + df.phase) * 44;
        const dy = df.baseY + Math.cos(time * 1.5 + df.phase) * 24;
        const wingFlap = Math.sin(time * 28 + df.phase) * 3.5;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(-3, -2, 6, Math.max(1.2, 2.5 + wingFlap * 0.4), -0.35, 0, Math.PI * 2);
        ctx.ellipse(3, -2, 6, Math.max(1.2, 2.5 - wingFlap * 0.4), 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = df.hue;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(0, 6);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // Phủ lớp xanh đêm dịu chuẩn Art Bible (`rgba(28, 38, 69, 0.45)`)
      ctx.fillStyle = 'rgba(28, 38, 69, 0.45)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Bật nguồn sáng cộng màu vàng cam ấm `#FFB84D` cho đèn đường, Tiệm Cá & hải đăng
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowLights: [number, number, number][] = [
        ...[350, 620, 890, 1160, 1410].map((lx): [number, number, number] => [lx, WATER_RECT.y + WATER_RECT.h + 10, 72]),
        [SHOP_POS.x - 88, SHOP_POS.y - 76, 54],
        [SHOP_POS.x + 88, SHOP_POS.y - 76, 54],
        [SHOP_POS.x, SHOP_POS.y - 64, 68],
      ];
      if (zone === 'sea') glowLights.push([1235, 34, 115]);
      for (const [gx, gy, gr] of glowLights) {
        const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, gr);
        g.addColorStop(0, 'rgba(255, 184, 77, 0.52)');
        g.addColorStop(0.55, 'rgba(255, 184, 77, 0.16)');
        g.addColorStop(1, 'rgba(255, 184, 77, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Đom đóm bay nhẹ ban đêm
      for (const ff of fireflies) {
        const fx = ff.x + Math.sin(time * 0.9 + ff.phase) * 28;
        const fy = ff.y + Math.cos(time * 1.1 + ff.phase) * 22;
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.8 + ff.phase));
        const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 11);
        fg.addColorStop(0, `rgba(255, 240, 150, ${(0.9 * pulse).toFixed(2)})`);
        fg.addColorStop(0.5, `rgba(255, 184, 77, ${(0.35 * pulse).toFixed(2)})`);
        fg.addColorStop(1, 'rgba(255, 184, 77, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // 8. MINI-MAP GÓC PHẢI TRÊN (giống ảnh mẫu!)
    const mmW = 166;
    const mmH = 98;
    const mmX = viewW - mmW - 14;
    const mmY = 12;
    const sx = mmW / WORLD_W;
    const sy = mmH / WORLD_H;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 28, 42, 0.85)';
    ctx.strokeStyle = '#FFFDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(mmX, mmY, mmW, mmH, 12);
    ctx.fill();
    ctx.stroke();

    // Mặt nước trên mini-map
    ctx.fillStyle = zone === 'sea' ? '#38BDF8' : '#2C9AB7';
    ctx.beginPath();
    ctx.roundRect(mmX + WATER_RECT.x * sx, mmY + WATER_RECT.y * sy, WATER_RECT.w * sx, WATER_RECT.h * sy, 10);
    ctx.fill();
    // 3 cầu gỗ trên mini-map
    ctx.fillStyle = '#D99B52';
    for (const p of PIERS) {
      ctx.fillRect(mmX + p.x * sx, mmY + p.y * sy, p.w * sx, p.h * sy);
    }
    // Tiệm Cá trên mini-map
    ctx.fillStyle = '#F5B82E';
    ctx.fillRect(mmX + SHOP_POS.x * sx - 5, mmY + SHOP_POS.y * sy - 5, 10, 10);
    // NPC câu cá (chấm trắng)
    ctx.fillStyle = '#FFFFFF';
    for (const n of npcs) {
      ctx.beginPath();
      ctx.arc(mmX + n.x * sx, mmY + n.y * sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bạn (chấm hồng lớn)
    ctx.fillStyle = '#FF4D6D';
    ctx.beginPath();
    ctx.arc(mmX + playerX * sx, mmY + playerY * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // ---------- VÒNG LẶP CẬP NHẬT ----------
  const tick = (now: number) => {
    if (closed) return;
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    time += dt;
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    // Cá bóng dưới nước bơi uốn lượn tự nhiên (quay nhẹ & rỉa phao nếu gần)
    for (const af of ambientFish) {
      af.vy += Math.sin(time * 1.4 + af.phase) * 4 * dt;
      af.vy = Math.max(-18, Math.min(18, af.vy));
      af.x += af.vx * dt;
      af.y += af.vy * dt;
      if (af.x < WATER_RECT.x + 80 || af.x > WATER_RECT.x + WATER_RECT.w - 80) af.vx *= -1;
      if (af.y < WATER_RECT.y + 60 || af.y > WATER_RECT.y + WATER_RECT.h - 60) af.vy *= -1;
    }

    // Cập nhật vòng sóng lan tỏa (`waterRipples`)
    waterRipples = waterRipples.filter((rp) => {
      rp.life -= dt;
      rp.r += ((rp.maxR - 6) / rp.maxLife) * dt;
      return rp.life > 0;
    });

    // Hạt tia nước
    splashParticles = splashParticles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      p.life -= dt;
      return p.life > 0;
    });

    // Di chuyển nhân vật khi đang ở trạng thái idle
    if (phase === 'idle') {
      const speed = 215;
      let vx = 0;
      let vy = 0;
      if (keys.has('arrowleft') || keys.has('a')) vx -= 1;
      if (keys.has('arrowright') || keys.has('d')) vx += 1;
      if (keys.has('arrowup') || keys.has('w')) vy -= 1;
      if (keys.has('arrowdown') || keys.has('s')) vy += 1;

      if (vx !== 0 || vy !== 0) {
        walkTarget = null;
        const mag = Math.hypot(vx, vy);
        const nx = playerX + (vx / mag) * speed * dt;
        const ny = playerY + (vy / mag) * speed * dt;
        if (canWalkAt(nx, playerY)) playerX = nx;
        if (canWalkAt(playerX, ny)) playerY = ny;
        playerDir = Math.abs(vx) >= Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
        updateActionButton();
      } else if (walkTarget) {
        const dx = walkTarget.x - playerX;
        const dy = walkTarget.y - playerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 8) {
          walkTarget = null;
        } else {
          const nx = playerX + (dx / dist) * speed * dt;
          const ny = playerY + (dy / dist) * speed * dt;
          if (canWalkAt(nx, ny)) {
            playerX = nx;
            playerY = ny;
            playerDir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
            updateActionButton();
          } else {
            walkTarget = null;
          }
        }
      }
    }

    // Cập nhật vòng chơi câu cá (Bước 1 & Bước 2)
    if (activeCast) {
      if (phase === 'waiting') {
        activeCast.elapsedWaitMs += dt * 1000;
        activeCast.nibbleTimer -= dt;
        if (activeCast.nibbleTimer <= 0) {
          activeCast.nibbleTimer = 1.6 + Math.random() * 1.4;
          fishingAudio.playBobberNibble();
          spawnSplash(activeCast.bobberX, activeCast.bobberY, '#FFFFFF', 5);
          spawnRipple(activeCast.bobberX, activeCast.bobberY, 34, 'rgba(255,255,255,0.75)');
        }
        if (activeCast.elapsedWaitMs >= activeCast.waitMs) {
          phase = 'bite';
          activeCast.biteElapsedMs = 0;
          fishingAudio.playCastSplash();
          spawnSplash(activeCast.bobberX, activeCast.bobberY, '#FDE047', 16);
          spawnRipple(activeCast.bobberX, activeCast.bobberY, 58, 'rgba(253, 224, 71, 0.9)');
          updateActionButton();
        }
      } else if (phase === 'bite') {
        activeCast.biteElapsedMs += dt * 1000;
        if (activeCast.biteElapsedMs >= 2400) {
          void finishCastOutcome('late_hook');
        }
      } else if (phase === 'reeling') {
        // Kim chạy qua lại nhanh dần theo từng nấc (SPEC mục 9 Bước 2)
        const baseSpeed = 72 + activeCast.shadowTier * 14 + activeCast.currentStep * 18;
        activeCast.needlePos += activeCast.needleDir * baseSpeed * dt;
        if (activeCast.needlePos >= 98) {
          activeCast.needlePos = 98;
          activeCast.needleDir = -1;
        } else if (activeCast.needlePos <= 2) {
          activeCast.needlePos = 2;
          activeCast.needleDir = 1;
        }
        reelNeedle.style.left = `${activeCast.needlePos}%`;
      }
    }

    drawWorld(window.innerWidth, window.innerHeight);
    rafId = requestAnimationFrame(tick);
  };

  void syncWalletHud();
  void refreshServerState();
  refreshGearAndHud();
  rafId = requestAnimationFrame(tick);

  return cleanup;
}
