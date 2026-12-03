/**
 * Engine 2.5D Side-View cho "Phố Yubao" (HTML5 Canvas 2D thuần — 60 FPS, zero WebGL overhead).
 * Hỗ trợ:
 * - Di chuyển 2.5D (trái/phải + đổi làn chiều sâu trên/dưới + click-to-move).
 * - Cơ chế "Lên phụ kiện lái" (6 phương tiện tách lớp back/front + 3 chế độ ground/hover/fly).
 * - Chở bạn ngồi ghế phụ (xe mui trần 2 chỗ / thuyền rồng).
 * - NPC & bạn bè dạo phố mặc đúng lớp WebP thật từ `public/layers/*.webp`.
 * - Cổng tương tác (Quán Trà Sữa, Khu Nhà, Lôi Đài Hán Tự, Trạm Hành Trình).
 */

import type { BaoWardrobe } from '../db';
import { getComposedBaoCanvas, preloadWardrobeSprites, setSpriteAssetReadyListener } from './baoSprite';
import {
  drawVehicleBack,
  drawVehicleFront,
  TOWN_VEHICLES,
  VEHICLE_BY_ID,
  type VehicleSpec,
} from './vehicles';

export type TownEmote = 'none' | 'wave' | 'dance' | 'kungfu' | 'heart';

export interface SpeechBubbleData {
  zh: string;
  py: string;
  vi: string;
  until: number;
}

export interface TownCityTheme {
  id: string;
  nameVi: string;
  nameZh: string;
  sceneImg: string;
  skyTop: string;
  skyBottom: string;
  night: boolean;
  roadTop: string;
  roadBottom: string;
  petalColor: string;
}

export const TOWN_THEMES: TownCityTheme[] = [
  {
    id: 'beijing',
    nameVi: 'Phố Bắc Kinh',
    nameZh: '北京胡同',
    sceneImg: 'scenes/bac-kinh.webp',
    skyTop: '#FFDFB8',
    skyBottom: '#FFF5E1',
    night: false,
    roadTop: '#E9DFD2',
    roadBottom: '#D6C7B5',
    petalColor: '#FF9EB5',
  },
  {
    id: 'hangzhou',
    nameVi: 'Tây Hồ Hàng Châu',
    nameZh: '杭州西湖',
    sceneImg: 'scenes/hang-chau.webp',
    skyTop: '#C5ECFF',
    skyBottom: '#EEFBF5',
    night: false,
    roadTop: '#E4E7DE',
    roadBottom: '#CFD6C5',
    petalColor: '#8CE0B8',
  },
  {
    id: 'lijiang',
    nameVi: 'Phố Cổ Lệ Giang',
    nameZh: '丽江古城',
    sceneImg: 'scenes/le-giang.webp',
    skyTop: '#241B3E',
    skyBottom: '#6E355A',
    night: true,
    roadTop: '#6A5D76',
    roadBottom: '#4E435A',
    petalColor: '#FFD166',
  },
  {
    id: 'shanghai',
    nameVi: 'Thượng Hải Đêm',
    nameZh: '上海外滩',
    sceneImg: 'scenes/thuong-hai.webp',
    skyTop: '#161C38',
    skyBottom: '#334678',
    night: true,
    roadTop: '#565D75',
    roadBottom: '#3D4357',
    petalColor: '#7BE0FF',
  },
];

export interface TownBuilding {
  id: 'boba-shop' | 'my-home' | 'hanzi-arena' | 'journey-bus';
  x: number;
  width: number;
  nameZh: string;
  nameVi: string;
  ctaLabel: string;
  accent: string;
  roofColor: string;
  wallColor: string;
  emoji: string;
}

export const TOWN_BUILDINGS: TownBuilding[] = [
  {
    id: 'boba-shop',
    x: 380,
    width: 240,
    nameZh: '奶茶小店',
    nameVi: 'Quán Trà Sữa',
    ctaLabel: 'Gọi đồ (E)',
    accent: '#EE5270',
    roofColor: '#D94362',
    wallColor: '#FFF5F0',
    emoji: '🧋',
  },
  {
    id: 'my-home',
    x: 1020,
    width: 250,
    nameZh: '我的家',
    nameVi: 'Nhà Của Bao',
    ctaLabel: 'Vào nhà (E)',
    accent: '#15B89A',
    roofColor: '#139A82',
    wallColor: '#F2FCF9',
    emoji: '🏠',
  },
  {
    id: 'hanzi-arena',
    x: 1700,
    width: 260,
    nameZh: '汉字擂台',
    nameVi: 'Lôi Đài Hán Tự',
    ctaLabel: 'Đấu chữ (E)',
    accent: '#F59414',
    roofColor: '#CE7708',
    wallColor: '#FFF9EC',
    emoji: '⚔️',
  },
  {
    id: 'journey-bus',
    x: 2360,
    width: 240,
    nameZh: '出发站',
    nameVi: 'Trạm Học 34 Ngày',
    ctaLabel: 'Học bài (E)',
    accent: '#1AA3E8',
    roofColor: '#1285C2',
    wallColor: '#EFF9FF',
    emoji: '🚌',
  },
];

export interface TownNpc {
  id: string;
  name: string;
  titleVi: string;
  streak: number;
  x: number;
  y: number;
  homeX: number;
  vx: number;
  facing: 1 | -1;
  wardrobe: Partial<BaoWardrobe>;
  vehicleId: string | null;
  altitude: number;
  phase: number;
  emote: TownEmote;
  emoteUntil: number;
  phrases: { zh: string; py: string; vi: string }[];
  phraseIdx: number;
  bubble: SpeechBubbleData | null;
  nextTalkAt: number;
  /** Nếu đang ngồi ghế phụ trên xe của người chơi */
  ridingPlayerCar: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'circle' | 'heart' | 'star' | 'leaf';
}

export interface TownCallbacks {
  onSelectNpc?: (npc: TownNpc, screenX: number, screenY: number) => void;
  onEnterBuilding?: (building: TownBuilding) => void;
  onNearBuildingChange?: (building: TownBuilding | null) => void;
  onPlayerStateChange?: (st: {
    mounted: boolean;
    vehicleId: string;
    passengerName: string | null;
    speedKmh: number;
    altitudeM: number;
  }) => void;
}

const WORLD_WIDTH = 2760;

export function createDefaultNpcs(): TownNpc[] {
  return [
    {
      id: 'npc-linh',
      name: 'Tiểu Linh',
      titleVi: 'Chủ quán Trà Sữa',
      streak: 42,
      x: 510,
      y: 0.25,
      homeX: 510,
      vx: 0,
      facing: -1,
      wardrobe: {
        outfit: 'qipao-set',
        hat: 'sakura-bow',
        prop: 'boba-tea',
        glasses: 'heart-blush',
        shoes: 'embroidered-shoes',
      },
      vehicleId: null,
      altitude: 0,
      phase: 0.4,
      emote: 'none',
      emoteUntil: 0,
      phrases: [
        { zh: '你好！想喝珍珠奶茶吗？', py: 'Nǐ hǎo! Xiǎng hē zhēn zhū nǎi chá ma?', vi: 'Chào bạn! Muốn uống trà sữa trân châu không?' },
        { zh: '少糖少冰最好喝！', py: 'Shǎo táng shǎo bīng zuì hǎo hē!', vi: 'Ít đường ít đá là ngon nhất!' },
      ],
      phraseIdx: 0,
      bubble: null,
      nextTalkAt: 1.2,
      ridingPlayerCar: false,
    },
    {
      id: 'npc-minh',
      name: 'Minh Khôi',
      titleVi: 'Bạn học · Hán phục',
      streak: 19,
      x: 880,
      y: 0.62,
      homeX: 900,
      vx: 55,
      facing: 1,
      wardrobe: {
        outfit: 'hanfu-set',
        hat: 'jade-hairpin',
        prop: 'paper-fan',
        shoes: 'kungfu-cloth-shoes',
      },
      vehicleId: 'xe-dap',
      altitude: 0,
      phase: 1.5,
      emote: 'none',
      emoteUntil: 0,
      phrases: [
        { zh: '你的汉服真漂亮！', py: 'Nǐ de Hàn fú zhēn piào liang!', vi: 'Hán phục của bạn đẹp thật đó!' },
        { zh: '一起去西湖骑自行车吧！', py: 'Yì qǐ qù Xī Hú qí zì xíng chē ba!', vi: 'Cùng ra Tây Hồ đạp xe nha!' },
      ],
      phraseIdx: 0,
      bubble: null,
      nextTalkAt: 2.8,
      ridingPlayerCar: false,
    },
    {
      id: 'npc-su-phu',
      name: 'Bao Võ Sư',
      titleVi: 'Cao thủ Lôi Đài',
      streak: 88,
      x: 1580,
      y: 0.48,
      homeX: 1620,
      vx: 0,
      facing: -1,
      wardrobe: {
        outfit: 'kungfu-set',
        hat: 'dragon-headband',
        glasses: 'cool-shades',
        shoes: 'kungfu-cloth-shoes',
      },
      vehicleId: null,
      altitude: 0,
      phase: 2.3,
      emote: 'kungfu',
      emoteUntil: 999999,
      phrases: [
        { zh: '来汉字擂台比试一下吧！', py: 'Lái Hàn zì lèi tái bǐ shì yí xià ba!', vi: 'Lên Lôi Đài Hán Tự so tài chút nào!' },
        { zh: '每天复习，一定成功！', py: 'Měi tiān fù xí, yí dìng chéng gōng!', vi: 'Mỗi ngày ôn tập, nhất định thành công!' },
      ],
      phraseIdx: 0,
      bubble: null,
      nextTalkAt: 4.0,
      ridingPlayerCar: false,
    },
    {
      id: 'npc-an',
      name: 'An Nhiên',
      titleVi: 'Học bá Sổ Mùa',
      streak: 31,
      x: 1290,
      y: 0.36,
      homeX: 1320,
      vx: -38,
      facing: -1,
      wardrobe: {
        outfit: 'school-uniform',
        hat: 'grad-cap',
        prop: 'tanghulu',
        glasses: 'round-scholar',
        shoes: 'red-sneakers',
      },
      vehicleId: null,
      altitude: 0,
      phase: 3.1,
      emote: 'none',
      emoteUntil: 0,
      phrases: [
        { zh: '今天的作业做完了吗？', py: 'Jīn tiān de zuò yè zuò wán le ma?', vi: 'Bài hôm nay bạn học xong chưa?' },
        { zh: '可以坐你的车兜风吗？', py: 'Kě yǐ zuò nǐ de chē dōu fēng ma?', vi: 'Cho tớ ngồi ké xe bạn dạo phố nhé?' },
      ],
      phraseIdx: 0,
      bubble: null,
      nextTalkAt: 2.0,
      ridingPlayerCar: false,
    },
    {
      id: 'npc-long',
      name: 'Tiểu Long',
      titleVi: 'Đội trưởng Lễ Hội',
      streak: 65,
      x: 2140,
      y: 0.35,
      homeX: 2120,
      vx: 35,
      facing: 1,
      wardrobe: {
        outfit: 'dragon-dance-set',
        hat: 'crown',
        prop: 'lantern-pin',
        glasses: 'star-glasses',
        shoes: 'tiger-shoes',
      },
      vehicleId: 'khinh-khi-cau',
      altitude: 110,
      phase: 4.2,
      emote: 'none',
      emoteUntil: 0,
      phrases: [
        { zh: '上面的风景超级美！', py: 'Shàng miàn de fēng jǐng chāo jí měi!', vi: 'Cảnh trên cao siêu đẹp luôn!' },
        { zh: '加油！马上到北京啦！', py: 'Jiā yóu! Mǎ shàng dào Běi jīng la!', vi: 'Cố lên! Sắp tới Bắc Kinh rồi!' },
      ],
      phraseIdx: 0,
      bubble: null,
      nextTalkAt: 3.4,
      ridingPlayerCar: false,
    },
  ];
}

export class TownEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private disposed = false;

  // Viewport
  private viewW = 960;
  private viewH = 540;
  private dpr = 1;
  private camX = 120;

  // Theme & Backdrop cache
  private theme: TownCityTheme = TOWN_THEMES[0];
  private sceneImages = new Map<string, HTMLImageElement>();

  // Player state
  private playerName = 'Bao của bạn';
  private playerWardrobe: Partial<BaoWardrobe> = {};
  private playerX = 640;
  /** Vị trí làn đường chuẩn hóa 0..1 (0 = sát vỉa hè trên, 1 = sát lề dưới). */
  private playerLane = 0.56;
  private playerVx = 0;
  private playerVy = 0;
  private playerFacing: 1 | -1 = 1;
  private playerAlt = 0;
  private playerAltVel = 0;
  private playerWheelAngle = 0;
  private playerBoost = 0;
  private playerEmote: TownEmote = 'none';
  private playerEmoteUntil = 0;
  private playerBubble: SpeechBubbleData | null = null;

  // Drivable accessory state ("Lên phụ kiện lái")
  private mounted = false;
  private activeVehicleId = 'xe-hoi';
  private passengerNpcId: string | null = null;

  // Input state
  private keys = new Set<string>();
  private touchMove: { x: number; y: number } = { x: 0, y: 0 };
  private clickTarget: { x: number; lane: number; alt?: number } | null = null;

  // World entities
  private npcs: TownNpc[] = createDefaultNpcs();
  private particles: Particle[] = [];
  private petals: { x: number; y: number; r: number; speed: number; sway: number }[] = [];
  private nearBuilding: TownBuilding | null = null;
  private lastStateBroadcast = 0;

  private callbacks: TownCallbacks;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    opts: {
      playerName: string;
      wardrobe: Partial<BaoWardrobe>;
      initialVehicleId?: string;
      callbacks?: TownCallbacks;
    },
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không khởi tạo được Canvas 2D');
    this.ctx = ctx;
    this.playerName = opts.playerName;
    this.playerWardrobe = { ...opts.wardrobe };
    if (opts.initialVehicleId && VEHICLE_BY_ID.has(opts.initialVehicleId)) {
      this.activeVehicleId = opts.initialVehicleId;
    }
    this.callbacks = opts.callbacks ?? {};

    // Preload ảnh thật của Bao + NPCs + cảnh thành phố
    preloadWardrobeSprites([this.playerWardrobe, ...this.npcs.map((n) => n.wardrobe)]);
    for (const th of TOWN_THEMES) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `${import.meta.env.BASE_URL ?? '/'}${th.sceneImg}`;
      this.sceneImages.set(th.id, img);
    }

    // Khởi tạo cánh hoa / lá rơi nhẹ nhàng
    for (let i = 0; i < 24; i++) {
      this.petals.push({
        x: Math.random() * 1400,
        y: Math.random() * 520,
        r: 3 + Math.random() * 3.5,
        speed: 18 + Math.random() * 24,
        sway: Math.random() * Math.PI * 2,
      });
    }

    setSpriteAssetReadyListener(() => {
      // Sẽ tự vẽ lại ở frame kế tiếp trong RAF loop
    });

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundResize = this.resize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);

    this.resize();
    this.sayPlayer({
      zh: '欢迎来到玉宝街！',
      py: 'Huān yíng lái dào Yù bǎo jiē!',
      vi: 'Chào mừng đến Phố Yubao! Bấm Lên xe để lái thử nhé!',
    });
    this.broadcastPlayerState(true);
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    this.viewW = Math.round(rect.width);
    this.viewH = Math.round(rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
  }

  public setTheme(themeId: string) {
    const found = TOWN_THEMES.find((t) => t.id === themeId);
    if (found) this.theme = found;
  }

  public setWardrobe(wardrobe: Partial<BaoWardrobe>) {
    this.playerWardrobe = { ...wardrobe };
    preloadWardrobeSprites([this.playerWardrobe]);
    this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - this.playerAlt - 48, '#FFC83D', 'star', 10);
  }

  public setVehicle(vehicleId: string, autoMount = true) {
    if (!VEHICLE_BY_ID.has(vehicleId)) return;
    const prevVeh = VEHICLE_BY_ID.get(this.activeVehicleId);
    const nextVeh = VEHICLE_BY_ID.get(vehicleId)!;
    this.activeVehicleId = vehicleId;

    // Nếu xe mới không có ghế phụ thì thả bạn xuống nhẹ nhàng
    if (!nextVeh.passengerSeat && this.passengerNpcId) {
      this.dropPassenger();
    }

    if (autoMount) {
      this.mounted = true;
      this.playerEmote = 'none';
      if (nextVeh.mode === 'fly' && this.playerAlt < nextVeh.baseHoverY) {
        this.playerAlt = nextVeh.baseHoverY;
        this.playerAltVel = 0;
      } else if (nextVeh.mode === 'ground' && prevVeh?.mode === 'fly') {
        this.playerAlt = 0;
        this.playerAltVel = 0;
      }
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - this.playerAlt - 30, '#15B89A', 'star', 12);
    }
    this.broadcastPlayerState(true);
  }

  public toggleMount(): boolean {
    const veh = this.getActiveVehicle();
    this.mounted = !this.mounted;
    if (this.mounted) {
      this.playerEmote = 'none';
      if (veh.mode === 'fly') {
        this.playerAlt = Math.max(this.playerAlt, veh.baseHoverY);
        this.playerAltVel = 0;
      }
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - this.playerAlt - 30, '#15B89A', 'star', 12);
    } else {
      this.dropPassenger();
      // Nhảy nhẹ xuống đường nếu đang bay
      this.playerAltVel = -40;
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 18, '#FFFFFF', 'circle', 8);
    }
    this.broadcastPlayerState(true);
    return this.mounted;
  }

  public triggerPrimaryAction() {
    if (this.mounted) {
      const veh = this.getActiveVehicle();
      this.playerBoost = 0.75;
      if (veh.mode === 'fly') {
        this.playerAlt = Math.min(200, this.playerAlt + 28);
      } else {
        this.playerVx += this.playerFacing * 150;
      }
      this.sayPlayer(veh.actionBubble);
      this.spawnBurst(
        this.playerX - this.playerFacing * 36,
        this.laneToY(this.playerLane) - this.playerAlt - 24,
        veh.id === 'ngu-kiem' ? '#15B89A' : '#FFC83D',
        veh.id === 'xe-may' ? 'heart' : 'star',
        12,
      );
    } else if (this.playerAlt <= 1) {
      // Nhảy lên khi đang đi bộ
      this.playerAltVel = 390;
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 6, '#FFFFFF', 'circle', 6);
    }
  }

  public triggerEmote(emote: TownEmote) {
    this.playerEmote = emote;
    this.playerEmoteUntil = this.time + 3.2;
    const py = this.laneToY(this.playerLane) - this.playerAlt - 65;
    if (emote === 'heart') {
      this.spawnBurst(this.playerX, py, '#EE5270', 'heart', 10);
      this.sayPlayer({ zh: '太喜欢大家了！', py: 'Tài xǐ huan dà jiā le!', vi: 'Thích mọi người quá đi!' });
    } else if (emote === 'wave') {
      this.sayPlayer({ zh: '大家好！你好呀！', py: 'Dà jiā hǎo! Nǐ hǎo ya!', vi: 'Chào mọi người! Xin chào nha!' });
    } else if (emote === 'dance') {
      this.spawnBurst(this.playerX, py, '#7E6FD1', 'star', 8);
      this.sayPlayer({ zh: '一起跳舞吧！', py: 'Yì qǐ tiào wǔ ba!', vi: 'Cùng nhảy múa nào!' });
    } else if (emote === 'kungfu') {
      this.spawnBurst(this.playerX, py, '#F5B82E', 'star', 10);
      this.sayPlayer({ zh: '看我的熊猫功夫！', py: 'Kàn wǒ de xióng māo gōng fu!', vi: 'Xem Kung Fu Gấu Trúc của tớ đây!' });
    }
  }

  public sayPlayer(phrase: { zh: string; py: string; vi: string }) {
    this.playerBubble = { ...phrase, until: this.time + 4.8 };
  }

  public inviteNpcToVehicle(npcId: string): { ok: boolean; msg: string } {
    const npc = this.npcs.find((n) => n.id === npcId);
    if (!npc) return { ok: false, msg: 'Không tìm thấy bạn này.' };
    if (!this.mounted) {
      // Tự động gọi xe mui trần 2 chỗ luôn cho sướng!
      this.setVehicle('xe-hoi', true);
    }
    const veh = this.getActiveVehicle();
    if (!veh.passengerSeat) {
      this.setVehicle('xe-hoi', true);
    }
    if (this.passengerNpcId && this.passengerNpcId !== npcId) {
      this.dropPassenger();
    }
    npc.ridingPlayerCar = true;
    npc.vehicleId = null;
    this.passengerNpcId = npc.id;
    npc.bubble = {
      zh: '太好了！一起兜风吧！',
      py: 'Tài hǎo le! Yì qǐ dōu fēng ba!',
      vi: 'Tuyệt quá! Cùng đi hóng gió thôi!',
      until: this.time + 4.5,
    };
    this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 48, '#EE5270', 'heart', 12);
    this.broadcastPlayerState(true);
    return { ok: true, msg: `${npc.name} đã nhảy lên ghế phụ cùng Bao!` };
  }

  public dropPassenger() {
    if (!this.passengerNpcId) return;
    const npc = this.npcs.find((n) => n.id === this.passengerNpcId);
    if (npc) {
      npc.ridingPlayerCar = false;
      npc.x = this.playerX - this.playerFacing * 56;
      npc.y = this.playerLane;
      npc.homeX = npc.x;
      npc.altitude = 0;
    }
    this.passengerNpcId = null;
    this.broadcastPlayerState(true);
  }

  public interactWithNpc(npcId: string, action: 'wave' | 'dance') {
    const npc = this.npcs.find((n) => n.id === npcId);
    if (!npc) return;
    npc.emote = action;
    npc.emoteUntil = this.time + 3.5;
    npc.facing = this.playerX >= npc.x ? 1 : -1;
    const phrase = npc.phrases[npc.phraseIdx % npc.phrases.length];
    npc.phraseIdx++;
    npc.bubble = { ...phrase, until: this.time + 5.0 };
    this.triggerEmote(action);
    this.spawnBurst(npc.x, this.laneToY(npc.y) - npc.altitude - 65, '#EE5270', 'heart', 8);
  }

  public setTouchMove(dx: number, dy: number) {
    this.touchMove.x = dx;
    this.touchMove.y = dy;
    if (dx !== 0 || dy !== 0) this.clickTarget = null;
  }

  public getNearBuilding(): TownBuilding | null {
    return this.nearBuilding;
  }

  public getActiveVehicle(): VehicleSpec {
    return VEHICLE_BY_ID.get(this.activeVehicleId) ?? TOWN_VEHICLES[0];
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    setSpriteAssetReadyListener(null);
  }

  private roadTopY(): number {
    return Math.round(this.viewH * 0.64);
  }

  private roadBottomY(): number {
    return Math.round(this.viewH * 0.91);
  }

  private laneToY(lane: number): number {
    const top = this.roadTopY();
    const bot = this.roadBottomY();
    return top + Math.max(0, Math.min(1, lane)) * (bot - top);
  }

  private handleKeyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
      e.preventDefault();
    }
    this.keys.add(k);
    if (['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
      this.clickTarget = null;
    }
    if (k === ' ' && !e.repeat) {
      this.triggerPrimaryAction();
    } else if (k === 'f' && !e.repeat) {
      this.toggleMount();
    } else if (k === 'e' && !e.repeat && this.nearBuilding) {
      this.callbacks.onEnterBuilding?.(this.nearBuilding);
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.key.toLowerCase());
  }

  private handlePointerDown(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const worldX = sx + this.camX;

    // 1. Kiểm tra click trúng NPC/Bạn bè (ưu tiên người gần màn hình trước)
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const npc = this.npcs[i];
      if (npc.ridingPlayerCar) continue;
      const ny = this.laneToY(npc.y) - npc.altitude;
      if (Math.abs(worldX - npc.x) < 48 && sy >= ny - 108 && sy <= ny + 14) {
        this.callbacks.onSelectNpc?.(npc, sx, sy);
        return;
      }
    }

    // 2. Kiểm tra click trúng cổng tòa nhà
    const roadTop = this.roadTopY();
    for (const b of TOWN_BUILDINGS) {
      if (Math.abs(worldX - b.x) < b.width * 0.45 && sy >= roadTop - 175 && sy <= roadTop + 25) {
        this.callbacks.onEnterBuilding?.(b);
        return;
      }
    }

    // 3. Click-to-move: đi bộ / lái xe / bay tới điểm chạm
    const veh = this.getActiveVehicle();
    const top = this.roadTopY();
    const bot = this.roadBottomY();
    if (this.mounted && veh.mode === 'fly' && sy < top) {
      const desiredAlt = Math.max(40, Math.min(200, top - sy + 30));
      this.clickTarget = { x: Math.max(70, Math.min(WORLD_WIDTH - 70, worldX)), lane: this.playerLane, alt: desiredAlt };
    } else {
      const lane = Math.max(0.08, Math.min(0.95, (sy - top) / Math.max(1, bot - top)));
      this.clickTarget = { x: Math.max(70, Math.min(WORLD_WIDTH - 70, worldX)), lane };
    }
    this.spawnBurst(worldX, sy, '#1AA3E8', 'circle', 5);
  }

  private spawnBurst(x: number, y: number, color: string, kind: Particle['kind'], count: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 95;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        size: 4 + Math.random() * 5,
        color,
        kind,
      });
    }
  }

  private loop = (ts: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;

    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    // --- 1. Đọc input di chuyển ---
    let ix = this.touchMove.x;
    let iy = this.touchMove.y;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) iy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iy += 1;

    const veh = this.getActiveVehicle();
    const isFlying = this.mounted && veh.mode === 'fly';

    if (ix === 0 && iy === 0 && this.clickTarget) {
      const dx = this.clickTarget.x - this.playerX;
      const dlane = this.clickTarget.lane - this.playerLane;
      if (Math.abs(dx) > 12) ix = Math.sign(dx);
      if (isFlying && this.clickTarget.alt !== undefined) {
        const dAlt = this.clickTarget.alt - this.playerAlt;
        if (Math.abs(dAlt) > 10) iy = -Math.sign(dAlt);
      } else if (Math.abs(dlane) > 0.03) {
        iy = Math.sign(dlane);
      }
      if (Math.abs(dx) <= 14 && (isFlying ? Math.abs((this.clickTarget.alt ?? this.playerAlt) - this.playerAlt) <= 12 : Math.abs(dlane) <= 0.04)) {
        this.clickTarget = null;
      }
    }

    // --- 2. Vật lý nhân vật / Lên phụ kiện lái ---
    if (this.mounted) {
      const maxSpd = veh.maxSpeed * (this.playerBoost > 0 ? 1.35 : 1);
      if (ix !== 0) {
        this.playerVx += ix * veh.accel * dt;
        this.playerFacing = ix > 0 ? 1 : -1;
      } else {
        this.playerVx -= this.playerVx * Math.min(1, veh.friction * dt);
        if (Math.abs(this.playerVx) < 4) this.playerVx = 0;
      }
      this.playerVx = Math.max(-maxSpd, Math.min(maxSpd, this.playerVx));
      this.playerX = Math.max(70, Math.min(WORLD_WIDTH - 70, this.playerX + this.playerVx * dt));
      this.playerWheelAngle += (this.playerVx * dt) / 16;

      if (veh.mode === 'fly') {
        // W/S hoặc ↑/↓ điều khiển độ cao bay tự do lên bầu trời!
        if (iy !== 0) {
          this.playerAlt = Math.max(36, Math.min(205, this.playerAlt - iy * 150 * dt));
        }
      } else {
        // Chuyển làn chiều sâu 2.5D trên mặt đường
        this.playerLane = Math.max(0.1, Math.min(0.95, this.playerLane + iy * 0.72 * dt));
        const targetAlt = veh.mode === 'hover' ? veh.baseHoverY : 0;
        this.playerAlt += (targetAlt - this.playerAlt) * Math.min(1, 8 * dt);
      }

      // Khói / tia tốc độ khi chạy nhanh
      if (Math.abs(this.playerVx) > 120 && Math.random() < 0.35) {
        const px = this.playerX - this.playerFacing * 44;
        const py = this.laneToY(this.playerLane) - this.playerAlt - 14;
        this.particles.push({
          x: px,
          y: py,
          vx: -this.playerFacing * (30 + Math.random() * 40),
          vy: -12 - Math.random() * 18,
          life: 0,
          maxLife: 0.45,
          size: veh.id === 'ngu-kiem' ? 5 : 6,
          color: veh.id === 'ngu-kiem' ? '#15B89A' : veh.id === 'xe-may' ? '#FFD9DF' : 'rgba(255,255,255,0.85)',
          kind: veh.id === 'ngu-kiem' ? 'leaf' : 'circle',
        });
      }
    } else {
      // Đi bộ bình thường
      const walkSpeed = 195;
      this.playerVx = ix * walkSpeed;
      this.playerVy = iy * 0.78;
      if (ix !== 0) this.playerFacing = ix > 0 ? 1 : -1;
      this.playerX = Math.max(60, Math.min(WORLD_WIDTH - 60, this.playerX + this.playerVx * dt));
      this.playerLane = Math.max(0.1, Math.min(0.95, this.playerLane + this.playerVy * dt));

      // Trọng lực nhảy / hạ cánh khi xuống khinh khí cầu
      if (this.playerAlt > 0 || this.playerAltVel !== 0) {
        this.playerAlt += this.playerAltVel * dt;
        this.playerAltVel -= 1050 * dt;
        if (this.playerAlt <= 0) {
          this.playerAlt = 0;
          this.playerAltVel = 0;
        }
      }
    }

    if (this.playerBoost > 0) this.playerBoost = Math.max(0, this.playerBoost - dt);
    if (this.playerEmote !== 'none' && this.time > this.playerEmoteUntil) this.playerEmote = 'none';
    if (this.playerBubble && this.time > this.playerBubble.until) this.playerBubble = null;

    // --- 3. Camera bám mượt theo Bao ---
    const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - this.viewW, this.playerX - this.viewW * 0.46));
    this.camX += (targetCamX - this.camX) * Math.min(1, 7.5 * dt);

    // --- 4. Kiểm tra tòa nhà gần nhất ---
    let closest: TownBuilding | null = null;
    for (const b of TOWN_BUILDINGS) {
      if (Math.abs(this.playerX - b.x) < 115 && this.playerAlt < 70) {
        closest = b;
        break;
      }
    }
    if (closest?.id !== this.nearBuilding?.id) {
      this.nearBuilding = closest;
      this.callbacks.onNearBuildingChange?.(closest);
    }

    // --- 5. Cập nhật NPC / Bạn bè dạo phố ---
    for (const npc of this.npcs) {
      if (npc.ridingPlayerCar) {
        npc.x = this.playerX;
        npc.y = this.playerLane;
        npc.facing = this.playerFacing;
        if (npc.bubble && this.time > npc.bubble.until) npc.bubble = null;
        continue;
      }

      if (npc.vx !== 0) {
        npc.x += npc.vx * dt;
        if (npc.x > npc.homeX + 160) {
          npc.vx = -Math.abs(npc.vx);
          npc.facing = -1;
        } else if (npc.x < npc.homeX - 160) {
          npc.vx = Math.abs(npc.vx);
          npc.facing = 1;
        }
      }

      if (npc.bubble && this.time > npc.bubble.until) {
        npc.bubble = null;
        npc.nextTalkAt = this.time + 4.5 + Math.random() * 5;
      } else if (!npc.bubble && this.time > npc.nextTalkAt) {
        const phrase = npc.phrases[npc.phraseIdx % npc.phrases.length];
        npc.phraseIdx++;
        npc.bubble = { ...phrase, until: this.time + 4.2 };
      }

      if (npc.emote !== 'none' && this.time > npc.emoteUntil) {
        npc.emote = 'none';
      }
    }

    // --- 6. Hạt hiệu ứng & cánh hoa bay ---
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (const pt of this.petals) {
      pt.y += pt.speed * dt;
      pt.x += Math.sin(this.time * 1.6 + pt.sway) * 16 * dt;
      if (pt.y > this.viewH) {
        pt.y = -10;
        pt.x = Math.random() * (this.viewW + 100);
      }
    }

    if (this.time - this.lastStateBroadcast > 0.12) {
      this.broadcastPlayerState(false);
    }
  }

  private broadcastPlayerState(force: boolean) {
    if (!force && this.time - this.lastStateBroadcast < 0.1) return;
    this.lastStateBroadcast = this.time;
    const passenger = this.passengerNpcId
      ? this.npcs.find((n) => n.id === this.passengerNpcId)?.name ?? null
      : null;
    this.callbacks.onPlayerStateChange?.({
      mounted: this.mounted,
      vehicleId: this.activeVehicleId,
      passengerName: passenger,
      speedKmh: Math.round(Math.abs(this.playerVx) * 0.14),
      altitudeM: Math.round(this.playerAlt * 0.25),
    });
  }

  // ==================== RENDER ====================

  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawSkyAndParallax(ctx);
    this.drawRoadAndProps(ctx);
    this.drawBuildings(ctx);

    // Sắp xếp chiều sâu 2.5D theo tọa độ Y làn đường (người ở làn dưới vẽ đè lên làn trên)
    type Drawable = { sortY: number; draw: () => void };
    const queue: Drawable[] = [];

    for (const npc of this.npcs) {
      if (npc.ridingPlayerCar) continue;
      queue.push({
        sortY: this.laneToY(npc.y),
        draw: () => this.drawNpc(ctx, npc),
      });
    }

    queue.push({
      sortY: this.laneToY(this.playerLane) + 1,
      draw: () => this.drawPlayer(ctx),
    });

    queue.sort((a, b) => a.sortY - b.sortY);
    for (const item of queue) item.draw();

    this.drawParticles(ctx);
    this.drawAmbientPetals(ctx);
    this.drawLanternGarland(ctx);

    ctx.restore();
  }

  private drawSkyAndParallax(ctx: CanvasRenderingContext2D) {
    const roadTop = this.roadTopY();
    const grad = ctx.createLinearGradient(0, 0, 0, roadTop);
    grad.addColorStop(0, this.theme.skyTop);
    grad.addColorStop(1, this.theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, roadTop + 20);

    // Ảnh nền thành phố thật từ `public/scenes/*.webp` chạy parallax nhẹ
    const bgImg = this.sceneImages.get(this.theme.id);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = this.theme.night ? 0.52 : 0.44;
      const scale = Math.max((this.viewW * 1.25) / bgImg.naturalWidth, (roadTop + 40) / bgImg.naturalHeight);
      const drawW = bgImg.naturalWidth * scale;
      const drawH = bgImg.naturalHeight * scale;
      const offsetX = -((this.camX * 0.22) % Math.max(1, drawW - this.viewW));
      ctx.drawImage(bgImg, offsetX, roadTop - drawH + 24, drawW, drawH);
      ctx.restore();
    }

    // Mặt trời hoặc vầng trăng dịu
    ctx.save();
    if (this.theme.night) {
      ctx.fillStyle = '#FFF3B0';
      ctx.shadowColor = '#FFF3B0';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(this.viewW - 110, 74, 28, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 245, 200, 0.85)';
      ctx.beginPath();
      ctx.arc(this.viewW - 120, 72, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Đám mây đất nặn trôi chậm
    ctx.fillStyle = this.theme.night ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 340 + this.time * 9 - this.camX * 0.18) % (this.viewW + 260)) - 120;
      const cy = 54 + (i % 3) * 32;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 6, 26, 0, Math.PI * 2);
      ctx.arc(cx + 46, cy, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawRoadAndProps(ctx: CanvasRenderingContext2D) {
    const roadTop = this.roadTopY();
    const roadBot = this.roadBottomY();

    // Thảm cỏ & vỉa hè lát đá
    ctx.fillStyle = this.theme.night ? '#2E4B45' : '#9ED9A0';
    ctx.fillRect(0, roadTop - 20, this.viewW, 24);

    // Mặt phố đi bộ 2.5D
    const rGrad = ctx.createLinearGradient(0, roadTop, 0, this.viewH);
    rGrad.addColorStop(0, this.theme.roadTop);
    rGrad.addColorStop(1, this.theme.roadBottom);
    ctx.fillStyle = rGrad;
    ctx.fillRect(0, roadTop, this.viewW, this.viewH - roadTop);

    // Viền vỉa hè trên
    ctx.fillStyle = this.theme.night ? '#7D708B' : '#FBF7F0';
    ctx.fillRect(0, roadTop, this.viewW, 8);

    // Đường kẻ gạch phố lát chạy theo camera
    ctx.strokeStyle = this.theme.night ? 'rgba(255,255,255,0.08)' : 'rgba(130,110,85,0.14)';
    ctx.lineWidth = 2;
    const step = 92;
    const startX = -(this.camX % step);
    for (let x = startX; x < this.viewW + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, roadTop + 10);
      ctx.lineTo(x - 24, this.viewH);
      ctx.stroke();
    }

    // Làn đường đứt khúc giữa phố
    ctx.strokeStyle = this.theme.night ? 'rgba(255, 225, 130, 0.28)' : 'rgba(255, 255, 255, 0.65)';
    ctx.setLineDash([28, 24]);
    ctx.lineWidth = 4;
    const midY = (roadTop + roadBot) * 0.52;
    ctx.beginPath();
    ctx.moveTo(-(this.camX % 52), midY);
    ctx.lineTo(this.viewW + 52, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ghế đá, cây tre, biển "KHU 0" trang trí dọc vỉa hè
    const propsX = [170, 740, 1380, 2040, 2620];
    for (const wx of propsX) {
      const sx = wx - this.camX;
      if (sx < -120 || sx > this.viewW + 120) continue;
      // Cây tre mini
      ctx.fillStyle = '#15B89A';
      ctx.fillRect(sx - 4, roadTop - 68, 8, 56);
      ctx.fillStyle = '#0E967D';
      ctx.beginPath();
      ctx.ellipse(sx - 12, roadTop - 52, 13, 6, -0.4, 0, Math.PI * 2);
      ctx.ellipse(sx + 14, roadTop - 62, 13, 6, 0.4, 0, Math.PI * 2);
      ctx.ellipse(sx + 10, roadTop - 38, 11, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Ghế gỗ công viên
      ctx.fillStyle = '#C98A4B';
      ctx.fillRect(sx + 34, roadTop - 22, 56, 9);
      ctx.fillStyle = '#8F5B2C';
      ctx.fillRect(sx + 34, roadTop - 13, 56, 7);
      ctx.fillRect(sx + 40, roadTop - 6, 6, 12);
      ctx.fillRect(sx + 78, roadTop - 6, 6, 12);
    }

    // Biển báo KHU 0 phong cách Yubao
    const signX = 685 - this.camX;
    if (signX > -80 && signX < this.viewW + 80) {
      ctx.fillStyle = '#8F5B2C';
      ctx.fillRect(signX - 3, roadTop - 44, 6, 48);
      ctx.fillStyle = '#FFFBF3';
      ctx.strokeStyle = '#EE5270';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(signX - 28, roadTop - 72, 56, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#C5314E';
      ctx.font = '800 12px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KHU 0', signX, roadTop - 52);
    }
  }

  private drawBuildings(ctx: CanvasRenderingContext2D) {
    const roadTop = this.roadTopY();

    for (const b of TOWN_BUILDINGS) {
      const sx = b.x - this.camX;
      if (sx < -220 || sx > this.viewW + 220) continue;
      const isNear = this.nearBuilding?.id === b.id;

      ctx.save();
      ctx.translate(sx, roadTop - 4);

      const w = b.width;
      const h = 136;

      // Bóng dưới chân nhà
      ctx.fillStyle = 'rgba(31, 27, 46, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 4, w * 0.52, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Thân nhà đất nặn bo tròn
      ctx.fillStyle = b.wallColor;
      ctx.strokeStyle = '#EAE2D7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h, w, h, [16, 16, 6, 6]);
      ctx.fill();
      ctx.stroke();

      // Mái ngói cong phong cách phố Hoa hiện đại
      ctx.fillStyle = b.roofColor;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 18, -h + 12);
      ctx.quadraticCurveTo(0, -h - 42, w / 2 + 18, -h + 12);
      ctx.lineTo(w / 2 + 8, -h + 24);
      ctx.lineTo(-w / 2 - 8, -h + 24);
      ctx.closePath();
      ctx.fill();

      // Đèn lồng đỏ 2 bên mái nhà
      const sway = Math.sin(this.time * 2.5 + b.x) * 3;
      for (const side of [-1, 1]) {
        const lx = side * (w / 2 - 10);
        ctx.strokeStyle = '#F5B82E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lx, -h + 22);
        ctx.lineTo(lx + sway, -h + 36);
        ctx.stroke();
        ctx.fillStyle = '#EE5270';
        ctx.beginPath();
        ctx.ellipse(lx + sway, -h + 46, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        if (this.theme.night) {
          ctx.fillStyle = 'rgba(255, 190, 90, 0.35)';
          ctx.beginPath();
          ctx.arc(lx + sway, -h + 46, 20, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Biển hiệu Hán tự + Tiếng Việt
      ctx.fillStyle = b.accent;
      ctx.beginPath();
      ctx.roundRect(-78, -h + 28, 156, 40, 11);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '700 17px "Noto Sans SC", sans-serif';
      ctx.fillText(`${b.emoji} ${b.nameZh}`, 0, -h + 49);
      ctx.font = '700 11px "Baloo 2", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(b.nameVi, 0, -h + 63);

      // Cửa ra vào ấm áp
      ctx.fillStyle = isNear ? '#FFF3B0' : '#433A59';
      ctx.beginPath();
      ctx.roundRect(-28, -56, 56, 56, [24, 24, 0, 0]);
      ctx.fill();

      // Cổng vàng nhấp nháy "Vào" trước cửa (gợi nhớ Avatar nhưng gọn đẹp)
      const pulse = Math.sin(this.time * 5) * 4;
      ctx.fillStyle = isNear ? '#FFC83D' : 'rgba(255, 200, 61, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, 16, isNear ? 34 : 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1F1B2E';
      ctx.font = '800 12px "Baloo 2", sans-serif';
      ctx.fillText(isNear ? `▼ ${b.ctaLabel}` : '▼ Vào', 0, 4 + pulse * 0.5);

      ctx.restore();
    }
  }

  private drawShadow(ctx: CanvasRenderingContext2D, sx: number, sy: number, width: number, alt: number) {
    const scale = Math.max(0.35, 1 - alt / 260);
    ctx.save();
    ctx.fillStyle = `rgba(31, 27, 46, ${(0.24 * scale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, width * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBaoCharacter(
    ctx: CanvasRenderingContext2D,
    wardrobe: Partial<BaoWardrobe>,
    x: number,
    y: number,
    opts: {
      scale: number;
      facing: 1 | -1;
      walking: boolean;
      emote: TownEmote;
      phase: number;
    },
  ) {
    const sprite = getComposedBaoCanvas(wardrobe);
    const size = 104 * opts.scale;
    const t = this.time + opts.phase;

    let bobY = 0;
    let rot = 0;
    let sx = opts.facing;
    let sy = 1;

    if (opts.emote === 'dance') {
      bobY = -Math.abs(Math.sin(t * 9)) * 12;
      rot = Math.sin(t * 9) * 0.16;
      sy = 1 + Math.sin(t * 18) * 0.06;
    } else if (opts.emote === 'kungfu') {
      bobY = -Math.abs(Math.sin(t * 11)) * 16;
      rot = Math.sin(t * 11) * 0.24;
      sx = opts.facing * (1 + Math.sin(t * 11) * 0.08);
    } else if (opts.emote === 'wave') {
      rot = Math.sin(t * 10) * 0.1;
      bobY = -Math.abs(Math.sin(t * 5)) * 4;
    } else if (opts.walking) {
      bobY = -Math.abs(Math.sin(t * 11)) * 9;
      rot = Math.sin(t * 11) * 0.08;
      sy = 1 - Math.abs(Math.sin(t * 11)) * 0.05;
    } else {
      // Nhịp thở nhẹ tự nhiên
      sy = 1 + Math.sin(t * 2.8) * 0.025;
      bobY = Math.sin(t * 2.8) * 1.2;
    }

    ctx.save();
    ctx.translate(x, y + bobY);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.drawImage(sprite, -size / 2, -size + 10, size, size);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const sx = this.playerX - this.camX;
    const groundY = this.laneToY(this.playerLane);

    if (this.mounted) {
      const veh = this.getActiveVehicle();
      const bob =
        veh.mode === 'fly' || veh.mode === 'hover'
          ? Math.sin(this.time * 3.4) * veh.bobAmp
          : Math.abs(this.playerVx) > 20
            ? Math.sin(this.time * 18) * veh.bobAmp
            : Math.sin(this.time * 3) * 0.8;
      const bodyY = groundY - this.playerAlt + bob;

      this.drawShadow(ctx, sx, groundY + 2, veh.id === 'xe-hoi' || veh.id === 'thuyen-rong' ? 58 : 42, this.playerAlt);

      const speedRatio = this.playerVx / Math.max(1, veh.maxSpeed);
      const drawState = {
        time: this.time,
        speedRatio,
        wheelAngle: this.playerWheelAngle * this.playerFacing,
        boostTimer: this.playerBoost,
        altitude: this.playerAlt,
      };

      ctx.save();
      ctx.translate(sx, bodyY);
      // Nghiêng nhẹ khi tăng tốc / bốc đầu
      const tilt =
        -speedRatio * veh.tiltAmount * this.playerFacing -
        (this.playerBoost > 0 && veh.id === 'xe-may' ? 0.16 * this.playerFacing : 0);
      ctx.rotate(tilt);
      ctx.scale(this.playerFacing, 1);

      // LỚP 1: Phần sau của xe
      drawVehicleBack(ctx, veh.id, drawState);

      // LỚP 2A: Bạn bè ngồi ghế phụ (nếu có!)
      if (veh.passengerSeat && this.passengerNpcId) {
        const friend = this.npcs.find((n) => n.id === this.passengerNpcId);
        if (friend) {
          this.drawBaoCharacter(ctx, friend.wardrobe, veh.passengerSeat.x, veh.passengerSeat.y, {
            scale: veh.passengerSeat.scale,
            facing: 1,
            walking: false,
            emote: 'wave',
            phase: friend.phase,
          });
        }
      }

      // LỚP 2B: Chính Bao của người chơi mặc FULL đồ thật ngồi đúng ghế lái!
      this.drawBaoCharacter(ctx, this.playerWardrobe, veh.driverSeat.x, veh.driverSeat.y, {
        scale: veh.driverSeat.scale,
        facing: 1,
        walking: false,
        emote: this.playerEmote,
        phase: 0,
      });

      // LỚP 3: Phần trước của xe che gọn thân dưới của Bao
      drawVehicleFront(ctx, veh.id, drawState);
      ctx.restore();

      // Tên & bóng thoại nổi phía trên
      const labelTopY = veh.id === 'khinh-khi-cau' ? bodyY - 222 : bodyY - 122;
      this.drawNameTag(ctx, sx, groundY + 20, `${this.playerName} (${veh.emoji})`, true);
      if (this.playerBubble) {
        this.drawSpeechBubble(ctx, sx, labelTopY, this.playerBubble);
      }
      if (this.passengerNpcId) {
        const friend = this.npcs.find((n) => n.id === this.passengerNpcId);
        if (friend?.bubble) {
          this.drawSpeechBubble(ctx, sx - this.playerFacing * 48, labelTopY - 34, friend.bubble);
        }
      }
    } else {
      const walking = Math.abs(this.playerVx) > 8 || Math.abs(this.playerVy) > 0.05;
      this.drawShadow(ctx, sx, groundY + 2, 30, this.playerAlt);
      this.drawBaoCharacter(ctx, this.playerWardrobe, sx, groundY - this.playerAlt, {
        scale: 1,
        facing: this.playerFacing,
        walking,
        emote: this.playerEmote,
        phase: 0,
      });
      this.drawNameTag(ctx, sx, groundY + 20, this.playerName, true);
      if (this.playerBubble) {
        this.drawSpeechBubble(ctx, sx, groundY - this.playerAlt - 112, this.playerBubble);
      }
    }
  }

  private drawNpc(ctx: CanvasRenderingContext2D, npc: TownNpc) {
    const sx = npc.x - this.camX;
    if (sx < -140 || sx > this.viewW + 140) return;
    const groundY = this.laneToY(npc.y);

    if (npc.vehicleId) {
      const veh = VEHICLE_BY_ID.get(npc.vehicleId)!;
      const bob = Math.sin(this.time * 3 + npc.phase) * veh.bobAmp;
      const bodyY = groundY - npc.altitude + bob;
      this.drawShadow(ctx, sx, groundY + 2, 38, npc.altitude);

      const st = {
        time: this.time + npc.phase,
        speedRatio: npc.vx / veh.maxSpeed,
        wheelAngle: this.time * 4 * npc.facing,
        boostTimer: 0,
        altitude: npc.altitude,
      };
      ctx.save();
      ctx.translate(sx, bodyY);
      ctx.scale(npc.facing, 1);
      drawVehicleBack(ctx, veh.id, st);
      this.drawBaoCharacter(ctx, npc.wardrobe, veh.driverSeat.x, veh.driverSeat.y, {
        scale: veh.driverSeat.scale,
        facing: 1,
        walking: false,
        emote: npc.emote,
        phase: npc.phase,
      });
      drawVehicleFront(ctx, veh.id, st);
      ctx.restore();

      const bubbleY = veh.id === 'khinh-khi-cau' ? bodyY - 220 : bodyY - 118;
      this.drawNameTag(ctx, sx, groundY + 20, `${npc.name} 🔥${npc.streak}`, false);
      if (npc.bubble) this.drawSpeechBubble(ctx, sx, bubbleY, npc.bubble);
    } else {
      this.drawShadow(ctx, sx, groundY + 2, 28, 0);
      this.drawBaoCharacter(ctx, npc.wardrobe, sx, groundY, {
        scale: 0.96,
        facing: npc.facing,
        walking: Math.abs(npc.vx) > 5,
        emote: npc.emote,
        phase: npc.phase,
      });
      this.drawNameTag(ctx, sx, groundY + 20, `${npc.name} 🔥${npc.streak}`, false);
      if (npc.bubble) this.drawSpeechBubble(ctx, sx, groundY - 108, npc.bubble);
    }
  }

  private drawNameTag(ctx: CanvasRenderingContext2D, sx: number, sy: number, text: string, isSelf: boolean) {
    ctx.save();
    ctx.font = '800 12px "Baloo 2", sans-serif';
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = isSelf ? 'rgba(238, 82, 112, 0.92)' : 'rgba(255, 251, 243, 0.9)';
    ctx.beginPath();
    ctx.roundRect(sx - w / 2, sy - 12, w, 20, 999);
    ctx.fill();
    ctx.fillStyle = isSelf ? '#FFFFFF' : '#1F1B2E';
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, sy + 2);
    ctx.restore();
  }

  private drawSpeechBubble(ctx: CanvasRenderingContext2D, sx: number, sy: number, b: SpeechBubbleData) {
    ctx.save();
    ctx.font = '700 14px "Noto Sans SC", sans-serif';
    const zhW = ctx.measureText(b.zh).width;
    ctx.font = '600 11px "Baloo 2", sans-serif';
    const pyW = ctx.measureText(b.py).width;
    const boxW = Math.min(250, Math.max(zhW, pyW) + 24);
    const boxH = 44;
    const clampedX = Math.max(boxW / 2 + 8, Math.min(this.viewW - boxW / 2 - 8, sx));
    const topY = Math.max(12, sy - boxH);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = '#EAE2D7';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(31, 27, 46, 0.14)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(clampedX - boxW / 2, topY, boxW, boxH, 13);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();

    // Đuôi bóng thoại
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.moveTo(clampedX - 6, topY + boxH - 1);
    ctx.lineTo(clampedX + 6, topY + boxH - 1);
    ctx.lineTo(clampedX, topY + boxH + 7);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1F1B2E';
    ctx.font = '700 14px "Noto Sans SC", sans-serif';
    ctx.fillText(b.zh, clampedX, topY + 19, boxW - 14);
    ctx.fillStyle = '#6A637B';
    ctx.font = '600 11px "Baloo 2", sans-serif';
    ctx.fillText(b.py, clampedX, topY + 35, boxW - 14);
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      const sx = p.x - this.camX;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, p.y);
      ctx.fillStyle = p.color;
      if (p.kind === 'heart') {
        ctx.font = `${Math.round(p.size * 2.2)}px sans-serif`;
        ctx.fillText('❤', -p.size, p.size);
      } else if (p.kind === 'star') {
        ctx.font = `${Math.round(p.size * 2.2)}px sans-serif`;
        ctx.fillText('✦', -p.size, p.size);
      } else if (p.kind === 'leaf') {
        ctx.rotate(p.life * 6);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.6, p.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawAmbientPetals(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = this.theme.petalColor;
    ctx.globalAlpha = 0.6;
    for (const pt of this.petals) {
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, pt.r, pt.r * 0.55, this.time + pt.sway, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLanternGarland(ctx: CanvasRenderingContext2D) {
    // Dây đèn lồng đỏ treo nhẹ phía mép trên màn hình tạo không khí Phố Hoa
    ctx.save();
    const spacing = 190;
    const offset = -((this.camX * 0.65) % spacing);
    ctx.strokeStyle = 'rgba(160, 40, 60, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(this.viewW, 8);
    ctx.stroke();

    for (let x = offset; x < this.viewW + spacing; x += spacing) {
      const sway = Math.sin(this.time * 2.1 + x * 0.01) * 3;
      ctx.fillStyle = '#EE5270';
      ctx.beginPath();
      ctx.ellipse(x + sway, 22, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5B82E';
      ctx.fillRect(x + sway - 5, 9, 10, 4);
      ctx.fillRect(x + sway - 4, 33, 8, 3);
    }
    ctx.restore();
  }
}
