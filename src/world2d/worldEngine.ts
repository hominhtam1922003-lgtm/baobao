/**
 * Engine 2.5D Màn Hình Ngang Đa Scene cho Yubao World 2D (60 FPS, Full-Screen).
 * Tích hợp:
 * - 5 Khu Phố ngoài trời + 9 Không gian Nội thất đi lại được (chuyển cảnh fade mượt).
 * - Hệ thống Giờ Giấc Thật (Bình minh · Ban ngày · Hoàng hôn · Ban đêm theo đồng hồ thật).
 * - Hệ thống Thời Tiết Động 5 trạng thái (Quang đãng · Hoa đào bay · Mưa phùn · Tuyết rơi · Đèn trời).
 * - 5 NPC Gấu Trúc Bao biểu tượng (Hiệu Trưởng, Bác Tài, Bưu Tá, Lão Ngư, Sư Phụ) + Nhân vật Chibi 14 lớp + Pet Bao.
 */

import { drawChibiCharacter, drawPetBao, drawSpecialPandaNpc } from './characterRenderer';
import { getNpcQuestStatus } from './npcQuests';
import { resolveDisplayPinyin } from './pinyinEngine';
import {
  DEFAULT_CHIBI_AVATAR,
  type ChibiAvatarConfig,
  type FacingDir,
  type WorldEmote,
} from './types';
import {
  drawVehicleContactShadows,
  drawWorldVehicleBack,
  drawWorldVehicleFront,
  drawWorldVehicleWheels,
  hasSeparateVehicleWheels,
  WORLD_VEHICLE_BY_ID,
  WORLD_VEHICLES,
  type WorldVehicleSpec,
} from './vehicles2d';
import {
  buildSceneColliders,
  getSceneWalkableBounds,
  resolveMovementWithCollision,
  type WalkableBounds,
  type WorldCollider,
} from './worldCollision';
import {
  computeNavigationGuide,
  type MinimapSnapshot,
  type NavigationGuideResult,
  type NavWaypoint,
} from './worldNavigation';
import {
  ART_INK,
  drawRichInteriorRoom,
  drawRichStreetBackdrop,
  drawRichStreetFloor,
  drawRichStreetLandmarks,
  drawRichStreetPortals,
  type DayPeriod,
  type WeatherKind,
} from './worldArt';
import {
  isChineseEnvScene,
  WORLD_SCENES,
  type InteriorStation,
  type SceneId,
  type SceneNpcDef,
  type ScenePortal,
  type StationActionId,
  type WorldSceneDef,
} from './worldMaps';

export interface WorldSpeechBubble {
  zh: string;
  py: string;
  vi: string;
  until: number;
}

export interface LiveNpc {
  def: SceneNpcDef;
  avatar: ChibiAvatarConfig;
  x: number;
  lane: number;
  homeX: number;
  vx: number;
  dir: FacingDir;
  emote: WorldEmote;
  emoteUntil: number;
  phraseIdx: number;
  lastPhraseIdx: number;
  bubble: WorldSpeechBubble | null;
  nextTalkAt: number;
  ridingPlayer: boolean;
  /** Góc bánh xe & bàn đạp tích phân theo vận tốc thật (đứng yên = 0, cấm đạp xe tại chỗ!) */
  wheelAngle: number;
  pedalAngle: number;
  /** AI tự do đa hoạt động (dạo phố, ghé xem tiệm, băng cổng sang Quận khác, nghỉ chân) */
  aiState: 'idle' | 'move';
  aiActivity: 'stroll' | 'window_shop' | 'commute_gate' | 'rest';
  aiGatePortal?: ScenePortal | null;
  aiTargetX: number;
  aiTargetLane: number;
  aiSpeed: number;
  aiNextDecisionAt: number;
  isCityRoamer?: boolean;
}

interface CityRoamerRecord {
  def: SceneNpcDef;
  sceneId: SceneId;
  x: number;
  lane: number;
  dir: FacingDir;
}

const CITY_ROAMER_SEEDS: { sceneId: SceneId; def: SceneNpcDef }[] = [
  {
    sceneId: 'street_plaza',
    def: {
      id: 'roam-police-moto',
      name: 'Cảnh Sát Tuần Tra Quốc Bảo',
      roleVi: 'Cảnh Sát Cơ Động Tuần Tra 10 Quận',
      streak: 210,
      x: 2850,
      lane: 0.66,
      walkSpeed: 0,
      walkRange: 0,
      vehicleId: 'xe-may',
      avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#1E293B', outfit: 'school_navy', hat: 'cap_street', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Tổ tuần tra đang đi kiểm tra an ninh dọc 10 Quận Thành Phố Ngọc Bảo!' },
        { zh: '', py: '', vi: 'Các bạn lái xe đúng làn, nhường đường cho người đi bộ trên vỉa hè nhé!' },
        { zh: '', py: '', vi: 'Cần hỗ trợ hoặc báo lỗi cứ ghé Đồn Cảnh Sát ở Quận 1 nha!' },
      ],
      actionOnTalk: 'open_police_report',
    },
  },
  {
    sceneId: 'street_shopping',
    def: {
      id: 'roam-police-foot',
      name: 'Cảnh Sát Thanh Tâm',
      roleVi: 'Cảnh Sát Tuần Tra Khu Phố',
      streak: 168,
      x: 1960,
      lane: 0.22,
      walkSpeed: 44,
      walkRange: 0,
      avatar: { gender: 'female', hairStyle: 'ponytail', hairColor: '#241B2F', outfit: 'school_navy', hat: 'cap_street', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Phố xá hôm nay yên bình và đông vui quá, chúc bạn dạo phố thật vui!' },
        { zh: '', py: '', vi: 'Mình đang đi tuần bộ từ Phố Mua Sắm sang Quảng Trường kiểm tra trật tự.' },
        { zh: '', py: '', vi: 'Gặp người nhắn tin xấu hay gian lận thì báo Cảnh Sát xử lý ngay nhé!' },
      ],
      actionOnTalk: 'open_police_report',
    },
  },
  {
    sceneId: 'street_school',
    def: {
      id: 'roam-havy',
      name: 'Hà Vy',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 48,
      x: 1680,
      lane: 0.24,
      walkSpeed: 38,
      walkRange: 0,
      avatar: { gender: 'female', hairStyle: 'wavy_princess', hairColor: '#5B3A29', outfit: 'hanfu_sakura', hat: 'sakura_bow', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Vừa tan lớp ở Học Viện, mình đi bộ sang Quảng Trường mua ly trà sữa đây!' },
        { zh: '', py: '', vi: 'Hôm nay trời đẹp quá, đi dạo dọc các Quận ngắm phố thích thật!' },
        { zh: '', py: '', vi: 'Nghe nói Phố Mua Sắm Quận 9 mới về nhiều mẫu váy xinh lắm!' },
      ],
    },
  },
  {
    sceneId: 'street_chinatown',
    def: {
      id: 'roam-tuankiet',
      name: 'Tuấn Kiệt',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 65,
      x: 2140,
      lane: 0.68,
      walkSpeed: 0,
      walkRange: 0,
      vehicleId: 'xe-dap-dien',
      avatar: { gender: 'male', hairStyle: 'spiky', hairColor: '#2B2330', outfit: 'street_cyber', hat: 'none', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Đang chạy xe điện lượn từ Phố Người Hoa qua Gara xem siêu xe mới!' },
        { zh: '', py: '', vi: 'Chạy xe qua cổng nối các Quận mượt cực kỳ luôn đó!' },
        { zh: '', py: '', vi: 'Tối nay mình sẽ ghé Chợ Đêm Quận 5 làm vài xiên nướng!' },
      ],
    },
  },
  {
    sceneId: 'street_garage',
    def: {
      id: 'roam-baongoc',
      name: 'Bảo Ngọc',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 34,
      x: 1850,
      lane: 0.26,
      walkSpeed: 40,
      walkRange: 0,
      avatar: { gender: 'female', hairStyle: 'twin_bun', hairColor: '#3B2A2E', outfit: 'street_pink', hat: 'beret_cream', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Mình đang tiết kiệm Xu để sắm chiếc xe tay ga dạo khắp 10 Quận!' },
        { zh: '', py: '', vi: 'Trường Đua 16.000m ở Quận 4 chạy cực đã luôn, bạn thử chưa?' },
        { zh: '', py: '', vi: 'Lát nữa mình ghé Chợ Đêm Quận 5 dạo chơi một vòng.' },
      ],
    },
  },
  {
    sceneId: 'street_nightmarket',
    def: {
      id: 'roam-giahuy',
      name: 'Gia Huy',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 52,
      x: 2420,
      lane: 0.64,
      walkSpeed: 0,
      walkRange: 0,
      vehicleId: 'xe-dap',
      avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#3F2D28', outfit: 'sporty_panda', hat: 'none', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Đạp xe dạo từ Chợ Đêm sang Phố Cổ tập thể dục mỗi chiều thích lắm!' },
        { zh: '', py: '', vi: 'Đồ ăn vặt ở Quận 5 thơm nức cả con phố luôn!' },
        { zh: '', py: '', vi: 'Bạn mở bản đồ bấm Tự đi là nhân vật tự đạp xe xuyên Quận tới nơi đó!' },
      ],
    },
  },
  {
    sceneId: 'street_culture',
    def: {
      id: 'roam-thanhtruc',
      name: 'Thanh Trúc',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 88,
      x: 2620,
      lane: 0.22,
      walkSpeed: 36,
      walkRange: 0,
      avatar: { gender: 'female', hairStyle: 'long_hanfu', hairColor: '#1F1B2E', outfit: 'cheongsam_jade', hat: 'none', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Phố Cổ Quận 6 yên tĩnh quá, lát mình đi bộ sang Nhà Ga Quận 7.' },
        { zh: '', py: '', vi: 'Mỗi Quận ở Thành Phố Ngọc Bảo đều có kiến trúc và bầu trời riêng đẹp ghê!' },
        { zh: '', py: '', vi: 'Hôm nay mình vừa đi lễ ở Chùa Đại Bảo Tự xong, thấy lòng nhẹ hẳn.' },
      ],
    },
  },
  {
    sceneId: 'street_station',
    def: {
      id: 'roam-minhduc',
      name: 'Minh Đức',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 41,
      x: 1920,
      lane: 0.24,
      walkSpeed: 42,
      walkRange: 0,
      avatar: { gender: 'male', hairStyle: 'boy_short', hairColor: '#2E2333', outfit: 'blazer_cream', hat: 'none', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Vừa rút ít Xu ở Ngân Hàng xong, giờ mình đi bộ ra Hồ Tây câu cá!' },
        { zh: '', py: '', vi: 'Đứng ở Nhà Ga nhìn tàu chạy rồi dạo sang Quận 8 gần lắm.' },
        { zh: '', py: '', vi: 'Hôm nay bạn đã điểm danh nhận thưởng ngày chưa?' },
      ],
    },
  },
  {
    sceneId: 'street_lakeside',
    def: {
      id: 'roam-thaonhi',
      name: 'Thảo Nhi',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 73,
      x: 2350,
      lane: 0.25,
      walkSpeed: 38,
      walkRange: 0,
      avatar: { gender: 'female', hairStyle: 'bob', hairColor: '#6D3B47', outfit: 'sweater_bear', hat: 'cat_ears_bell', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Mới câu được mấy con cá hiếm ở Hồ Tây, giờ qua Phố Mua Sắm sắm nội thất!' },
        { zh: '', py: '', vi: 'Gió bên bờ Hồ Tây mát rượi luôn, dắt linh thú ra đây dạo hết ý!' },
        { zh: '', py: '', vi: 'Lát nữa mình ghé Khu Giải Trí Quận 10 nghe nhạc café nhé!' },
      ],
    },
  },
  {
    sceneId: 'street_entertainment',
    def: {
      id: 'roam-khanhlinh',
      name: 'Khánh Linh',
      roleVi: 'Cư dân Thành Phố Ngọc Bảo',
      streak: 59,
      x: 2480,
      lane: 0.65,
      walkSpeed: 0,
      walkRange: 0,
      vehicleId: 'xe-dap',
      avatar: { gender: 'female', hairStyle: 'ponytail', hairColor: '#4A2C40', outfit: 'hoodie_panda', hat: 'none', prop: 'none' },
      phrases: [
        { zh: '', py: '', vi: 'Nghe nhạc ở Quán Café 3 Tầng xong mình đạp xe về Quảng Trường Quận 1 đây!' },
        { zh: '', py: '', vi: 'Rạp chiếu phim ở Quận 10 có cả màn hình YouTube xem chung vui lắm!' },
        { zh: '', py: '', vi: 'Vòng Quay May Mắn hôm nay có nhiều quà xịn lắm đó!' },
      ],
    },
  },
];

export interface NearbyInteractable {
  kind: 'portal' | 'station';
  id: string;
  label: string;
  emoji: string;
  accent: string;
  portal?: ScenePortal;
  station?: InteriorStation;
}

export interface WorldEngineCallbacks {
  onSceneChange?: (scene: WorldSceneDef) => void;
  onNearbyChange?: (near: NearbyInteractable | null) => void;
  onStationTrigger?: (action: StationActionId, station?: InteriorStation) => void;
  onNpcClick?: (npc: LiveNpc, screenX: number, screenY: number) => void;
  onNeedVehicle?: () => void;
  onHudUpdate?: (st: {
    mounted: boolean;
    allowVehicles: boolean;
    hasOwnedVehicle: boolean;
    vehicleId: string;
    speedKmh: number;
    altitudeM: number;
    passengerName: string | null;
    night: boolean;
    dayPeriod: DayPeriod;
    clockLabel: string;
    autoClock: boolean;
    weather: WeatherKind;
  }) => void;
}

/**
 * A3: Tính góc nghiêng thân xe trong hệ tọa độ CỤC BỘ (đã lật hướng trước, xoay sau).
 * Khi chạy tiến sang phải hay sang trái đều cho cùng một góc âm (ngẩng đầu xe khi tăng tốc / bốc ga).
 */
export function computeVehicleLocalTilt(
  playerVx: number,
  maxSpeed: number,
  faceSign: 1 | -1,
  tiltAmount: number,
  boostActive: boolean,
  isMotorbike: boolean,
): number {
  const forwardSpeedRatio = (playerVx * faceSign) / Math.max(1, maxSpeed);
  return -forwardSpeedRatio * tiltAmount - (boostActive && isMotorbike ? 0.14 : 0);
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
  kind: 'dot' | 'heart' | 'star' | 'leaf' | 'exhaust';
  alpha?: number;
  growRate?: number;
}

interface WeatherDrop {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

function realClockDayPeriod(now: Date): DayPeriod {
  const h = now.getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 19) return 'sunset';
  return 'night';
}

export type WorldQualityTier = 'high' | 'medium' | 'low';
const WORLD_QUALITY_KEY = 'yubao-world2d-quality-v1';

export function getWorldQualityTier(): WorldQualityTier {
  try {
    const raw = localStorage.getItem(WORLD_QUALITY_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  } catch {
    // ignore
  }
  return 'high';
}

export function setWorldQualityTier(tier: WorldQualityTier): void {
  try {
    localStorage.setItem(WORLD_QUALITY_KEY, tier);
  } catch {
    // ignore
  }
}

const DAY_CYCLE: ('auto' | DayPeriod)[] = ['auto', 'dawn', 'day', 'sunset', 'night'];
const WEATHER_CYCLE: WeatherKind[] = ['petals', 'rain', 'snow', 'lanterns', 'clear'];

/** Chiều cao ảo khóa cứng (Bottom-Anchored, Fixed Virtual Height) cho hệ Camera Responsive đa thiết bị */
export const VIRTUAL_HEIGHT = 720;

/** Phân tầng dọc chuẩn trên khung ảo 720px (Bottom-Anchored): Bầu trời ~22% · Nhà ~33% · Vỉa hè ~20% · Lòng đường ~25% */
export const STREET_Y_BANDS = {
  skyStart: 0,
  skyEnd: 160,
  buildingEnd: 400,
  sidewalkEnd: 545,
  roadEnd: 720,
} as const;

export interface ResponsiveCameraMetrics {
  zoom: number;
  worldViewW: number;
  worldViewH: number;
  deviceKind: 'pc' | 'tablet' | 'mobile_landscape';
}

/**
 * Tính hệ số Zoom & khung tọa độ thế giới theo thiết bị (PC/Laptop, iPad/Tablet, Mobile Landscape):
 * - `baseScale = viewportH / 720`
 * - PC / Laptop (16:9, 16:10): `zoom = baseScale * 1.0`
 * - iPad / Tablet (`aspect < 1.5`): `zoom = baseScale * 0.9`
 * - Mobile Landscape (`viewportH < 500` hoặc cảm ứng nhỏ): `zoom = baseScale * 1.05`
 */
export function computeResponsiveCamera(
  viewportW: number,
  viewportH: number,
  isCoarsePointer = false,
): ResponsiveCameraMetrics {
  const safeW = Math.max(320, viewportW);
  const safeH = Math.max(240, viewportH);
  const baseScale = safeH / VIRTUAL_HEIGHT;
  const aspect = safeW / safeH;

  let deviceKind: ResponsiveCameraMetrics['deviceKind'] = 'pc';
  let mult = 1.0;
  if (safeH < 500 || (isCoarsePointer && Math.min(safeW, safeH) < 520 && aspect >= 1.2)) {
    deviceKind = 'mobile_landscape';
    mult = 1.05;
  } else if (aspect < 1.5) {
    deviceKind = 'tablet';
    mult = 0.9;
  }

  const zoom = Math.max(0.35, baseScale * mult);
  return {
    zoom,
    worldViewW: Math.round(safeW / zoom),
    worldViewH: Math.round(safeH / zoom),
    deviceKind,
  };
}

export function clampCameraX(rawCamX: number, sceneWidth: number, worldViewW: number): number {
  if (sceneWidth <= worldViewW) {
    return -(worldViewW - sceneWidth) / 2;
  }
  return Math.max(0, Math.min(sceneWidth - worldViewW, rawCamX));
}

export class WorldEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private disposed = false;

  private cssW = 1280;
  private cssH = 720;
  private camZoom = 1;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private camX = 0;

  // Làn 6 (N-035): Offscreen cache lớp nền tĩnh (cắt >60% lệnh vẽ/frame & ~100% gradient tạo mới mỗi frame)
  private staticLayerCanvas: HTMLCanvasElement | null = null;
  private staticLayerKey = '';
  private resizeObserver: ResizeObserver | null = null;

  // Scene, real-time clock & weather
  private scene: WorldSceneDef = WORLD_SCENES.street_plaza;
  private fadeAlpha = 0;
  private pendingTransition: { target: SceneId; x: number; keepMount: boolean } | null = null;
  private onTransitionComplete: (() => void) | null = null;
  private dayModeIdx = 0; // 0 = auto theo giờ thật trên máy
  private weatherIdx = 0; // mặc định hoa đào bay nhẹ nhàng

  // Player
  private playerName = 'Bạn';
  private playerRankTitle = '🌱 Học Sinh Mới';
  private avatar: ChibiAvatarConfig = { ...DEFAULT_CHIBI_AVATAR };
  private playerX = 640;
  private playerLane = 0.3;
  private playerVx = 0;
  private playerVy = 0;
  private playerDir: FacingDir = 'right';
  private playerAlt = 0;
  private playerAltVel = 0;
  private wheelAngle = 0;
  private exhaustTimer = 0.2;
  private exhaustBurstCooldown = 0;
  private wasVehicleMoving = false;
  private boostTimer = 0;
  private boostCooldownUntil = 0; // N-019: cooldown 2,5 giây chống spam Space boost vĩnh viễn
  private npcLastGreetedAt = new Map<string, number>(); // B2: trigger tự chào khi tới gần
  private playerEmote: WorldEmote = 'none';
  private playerEmoteUntil = 0;
  private playerBubble: WorldSpeechBubble | null = null;

  // Pet Bao follower — AI sinh động tự dạo chơi, ngồi nghỉ, mừng vui thay vì nhảy cứng tại chỗ
  private petX = 590;
  private petLane = 0.3;
  private petDir: FacingDir = 'right';
  private petMood: 'idle' | 'follow' | 'wander' | 'sit' | 'happy' = 'idle';
  private petWanderTargetX = 590;
  private petWanderTargetLane = 0.3;
  private petNextDecisionAt = 2.5;
  private petMoving = false;
  private petBubble: { text: string; until: number } | null = null;
  private navWaypoint: NavWaypoint | null = null;
  private autoWalkActive = false;

  // Vehicle (A1: chỉ lái được xe đã sở hữu)
  private mounted = false;
  private activeVehicleId = 'xe-dap';
  private ownedVehicleIds = new Set<string>();
  private vehicleColors: Record<string, string> = {};
  private passengerNpc: LiveNpc | null = null;

  // Walkable bounds & solid furniture/cart colliders (A4)
  private sceneBounds: WalkableBounds = getSceneWalkableBounds(WORLD_SCENES.street_plaza);
  private sceneColliders: WorldCollider[] = buildSceneColliders(WORLD_SCENES.street_plaza);

  // World entities & weather particles
  private npcs: LiveNpc[] = [];
  private cityRoamers: CityRoamerRecord[] = CITY_ROAMER_SEEDS.map((s) => ({
    def: s.def,
    sceneId: s.sceneId,
    x: s.def.x,
    lane: s.def.lane,
    dir: Math.random() < 0.5 ? 'right' : 'left',
  }));
  private nextCityRoamTick = 4.5;
  private nextGlobalNpcChatterAt = 5.5;
  private particles: Particle[] = [];
  private clickRipples: { x: number; y: number; life: number; maxLife: number; color: string }[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private bubbleSpeakerHitboxes: { x: number; y: number; r: number; zh: string }[] = [];
  private nearby: NearbyInteractable | null = null;
  private lastHudPush = 0;

  // Input
  private keys = new Set<string>();
  private joyVec = { x: 0, y: 0 };
  private moveTarget: { x: number; lane: number; alt?: number; onArrive?: () => void } | null = null;

  private cb: WorldEngineCallbacks;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundBlur: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    opts: {
      playerName: string;
      rankTitle: string;
      avatar: ChibiAvatarConfig;
      initialScene?: SceneId;
      initialVehicleId?: string | null;
      ownedVehicleIds?: string[];
      initialVehicleColors?: Record<string, string>;
      callbacks?: WorldEngineCallbacks;
    },
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không khởi tạo được Canvas 2D');
    this.ctx = ctx;
    this.playerName = opts.playerName;
    this.playerRankTitle = opts.rankTitle;
    this.avatar = { ...opts.avatar };
    if (Array.isArray(opts.ownedVehicleIds)) {
      for (const id of opts.ownedVehicleIds) {
        if (WORLD_VEHICLE_BY_ID.has(id)) this.ownedVehicleIds.add(id);
      }
    }
    if (opts.initialVehicleColors) {
      this.vehicleColors = { ...opts.initialVehicleColors };
    }
    if (opts.initialVehicleId && WORLD_VEHICLE_BY_ID.has(opts.initialVehicleId) && this.ownedVehicleIds.has(opts.initialVehicleId)) {
      this.activeVehicleId = opts.initialVehicleId;
    } else {
      const firstOwned = Array.from(this.ownedVehicleIds)[0];
      if (firstOwned) this.activeVehicleId = firstOwned;
    }
    this.cb = opts.callbacks ?? {};

    for (let i = 0; i < 42; i++) {
      this.weatherDrops.push({
        x: Math.random() * 1600,
        y: Math.random() * 800,
        r: 2.5 + Math.random() * 3.5,
        speed: 24 + Math.random() * 34,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.boundKeyDown = this.onKeyDown.bind(this);
    this.boundKeyUp = this.onKeyUp.bind(this);
    this.boundResize = this.resize.bind(this);
    this.boundPointerDown = this.onPointerDown.bind(this);
    this.boundBlur = () => this.clearInputs();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundBlur);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);

    this.resize();
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    this.loadSceneImmediate(opts.initialScene ?? 'street_plaza', 640, false);

    queueMicrotask(() => {
      if (this.disposed) return;
      this.cb.onSceneChange?.(this.scene);
      this.pushHud(true);
    });

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || window.innerWidth));
    const cssH = Math.max(240, Math.round(rect.height || window.innerHeight));
    const q = getWorldQualityTier();
    const maxDpr = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const isCoarse =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const cam = computeResponsiveCamera(cssW, cssH, isCoarse);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (
      this.cssW === cssW &&
      this.cssH === cssH &&
      this.camZoom === cam.zoom &&
      this.viewW === cam.worldViewW &&
      this.viewH === cam.worldViewH &&
      this.dpr === dpr &&
      this.canvas.width === targetW &&
      this.canvas.height === targetH
    ) {
      return;
    }
    this.cssW = cssW;
    this.cssH = cssH;
    this.camZoom = cam.zoom;
    this.viewW = cam.worldViewW;
    this.viewH = cam.worldViewH;
    this.dpr = dpr;
    this.canvas.width = targetW;
    this.canvas.height = targetH;
    this.staticLayerKey = '';
    if (this.scene) {
      this.camX = clampCameraX(this.camX, this.scene.width, this.viewW);
    }
  }

  public getDayPeriod(): DayPeriod {
    const mode = DAY_CYCLE[this.dayModeIdx];
    return mode === 'auto' ? realClockDayPeriod(new Date()) : mode;
  }

  public isNightLike(): boolean {
    const p = this.getDayPeriod();
    return p === 'night';
  }

  public getWeather(): WeatherKind {
    return WEATHER_CYCLE[this.weatherIdx];
  }

  public cycleDayPeriod(): DayPeriod {
    this.dayModeIdx = (this.dayModeIdx + 1) % DAY_CYCLE.length;
    this.pushHud(true);
    return this.getDayPeriod();
  }

  public cycleWeather(): WeatherKind {
    this.weatherIdx = (this.weatherIdx + 1) % WEATHER_CYCLE.length;
    this.pushHud(true);
    return this.getWeather();
  }

  public getScene(): WorldSceneDef {
    return this.scene;
  }

  public jumpToSceneImmediate(sceneId: SceneId, spawnX?: number) {
    const def = WORLD_SCENES[sceneId];
    if (!def) return;
    this.pendingTransition = null;
    this.fadeAlpha = 0;
    this.loadSceneImmediate(sceneId, spawnX ?? Math.round(def.width * 0.45), false);
    this.cb.onSceneChange?.(this.scene);
    this.pushHud(true);
  }

  public getQaSnapshot() {
    return {
      sceneId: this.scene.id,
      sceneKind: this.scene.kind,
      sceneWidth: this.scene.width,
      viewW: this.viewW,
      viewH: this.viewH,
      camX: this.camX,
      playerX: this.playerX,
      playerLane: this.playerLane,
      playerDir: this.playerDir,
      mounted: this.mounted,
      hasOwnedVehicle: this.hasOwnedVehicle(),
      vehicleId: this.activeVehicleId,
      hasBubble: Boolean(this.playerBubble),
      bubbleText: this.playerBubble?.vi ?? '',
    };
  }

  public getAvatar(): ChibiAvatarConfig {
    return { ...this.avatar };
  }

  public setAvatar(cfg: ChibiAvatarConfig) {
    this.avatar = { ...cfg };
    this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - this.playerAlt - 36, '#FFD046', 'star', 10);
  }

  public setPlayerName(name: string) {
    const clean = name.trim();
    if (clean) this.playerName = clean;
  }

  public getActiveVehicle(): WorldVehicleSpec {
    return WORLD_VEHICLE_BY_ID.get(this.activeVehicleId) ?? WORLD_VEHICLES[0];
  }

  public hasOwnedVehicle(vehicleId?: string): boolean {
    if (vehicleId) return this.ownedVehicleIds.has(vehicleId);
    return this.ownedVehicleIds.size > 0 && this.ownedVehicleIds.has(this.activeVehicleId);
  }

  public getOwnedVehicleIds(): string[] {
    return Array.from(this.ownedVehicleIds);
  }

  public setOwnedVehicles(ids: string[], activeId?: string | null) {
    this.ownedVehicleIds = new Set(ids.filter((id) => WORLD_VEHICLE_BY_ID.has(id)));
    if (activeId && this.ownedVehicleIds.has(activeId)) {
      this.activeVehicleId = activeId;
    } else if (!this.ownedVehicleIds.has(this.activeVehicleId)) {
      const first = Array.from(this.ownedVehicleIds)[0];
      if (first) {
        this.activeVehicleId = first;
      } else if (this.mounted) {
        this.mounted = false;
        this.dropPassenger();
      }
    }
    this.pushHud(true);
  }

  public getVehicleColor(vehicleId: string): string {
    return this.vehicleColors[vehicleId] ?? WORLD_VEHICLE_BY_ID.get(vehicleId)?.defaultColor ?? '#FFD046';
  }

  public setVehicleColor(vehicleId: string, hex: string) {
    this.vehicleColors[vehicleId] = hex;
  }

  public getPlayerX(): number {
    return this.playerX;
  }

  public setNavWaypoint(wp: NavWaypoint | null) {
    this.navWaypoint = wp;
    this.autoWalkActive = Boolean(wp?.autoWalk);
    if (!wp) {
      this.moveTarget = null;
      return;
    }
    this.moveTarget = null;
    this.spawnBurst(
      this.playerX,
      this.laneToY(this.playerLane) - 48,
      this.autoWalkActive ? '#10B981' : '#F59E0B',
      'star',
      8,
    );
  }

  public setAutoWalk(active: boolean) {
    if (!this.navWaypoint) {
      this.autoWalkActive = false;
      return;
    }
    this.autoWalkActive = active;
    this.navWaypoint = { ...this.navWaypoint, autoWalk: active };
    if (!active) {
      this.moveTarget = null;
    }
  }

  public isAutoWalking(): boolean {
    return this.autoWalkActive && Boolean(this.navWaypoint);
  }

  public getNavigationStatus(): {
    waypoint: NavWaypoint | null;
    guide: NavigationGuideResult | null;
    autoWalking: boolean;
  } {
    const guide = computeNavigationGuide(this.scene.id, this.playerX, this.navWaypoint);
    return {
      waypoint: this.navWaypoint,
      guide,
      autoWalking: this.autoWalkActive && Boolean(this.navWaypoint),
    };
  }

  public getNavWaypoint(): NavWaypoint | null {
    return this.navWaypoint;
  }

  public showPetSpeech(textVi: string, durationSec = 4.2) {
    const clean = textVi.trim();
    if (!clean) return;
    this.petBubble = { text: clean, until: this.time + durationSec };
  }

  public getMinimapSnapshot(districtId: number): MinimapSnapshot {
    return {
      scene: this.scene,
      playerX: this.playerX,
      playerDir: this.playerDir,
      npcs: this.npcs.filter((n) => !n.ridingPlayer).map((n) => ({ x: n.x, name: n.def.name })),
      waypoint: this.navWaypoint,
      districtId,
      night: this.isNightLike(),
      autoWalking: this.autoWalkActive && Boolean(this.navWaypoint),
      camX: this.camX,
      viewW: this.viewW,
    };
  }

  public selectVehicle(vehicleId: string, autoMount = false): boolean {
    if (!WORLD_VEHICLE_BY_ID.has(vehicleId) || !this.ownedVehicleIds.has(vehicleId)) {
      this.sayPlayer({
        zh: '',
        py: '',
        vi: 'Bạn chưa sở hữu mẫu xe này! Hãy ghé Showroom Gara để mua xe nhé!',
      });
      this.cb.onNeedVehicle?.();
      return false;
    }
    this.activeVehicleId = vehicleId;
    const veh = this.getActiveVehicle();
    if (veh.seats < 2 && this.passengerNpc) this.dropPassenger();
    if (autoMount && this.scene.allowVehicles) {
      this.mounted = true;
      this.playerEmote = 'none';
      this.playerAlt = veh.baseHoverY;
      this.playerAltVel = 0;
      if (this.scene.kind === 'street' && veh.controller !== 'fly' && this.playerLane < 0.5) {
        this.playerLane = 0.68;
      }
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - this.playerAlt - 24, '#15B89A', 'star', 12);
    }
    this.pushHud(true);
    return true;
  }

  public toggleMount(): boolean {
    if (!this.scene.allowVehicles) {
      this.sayPlayer({
        zh: '室内不能开车哦！出去街上开吧！',
        py: 'Shì nèi bù néng kāi chē o! Chū qù jiē shàng kāi ba!',
        vi: 'Trong tòa nhà không chạy xe được, ra ngoài phố lái nhé!',
      });
      return false;
    }
    if (!this.mounted && !this.hasOwnedVehicle(this.activeVehicleId)) {
      const firstOwned = Array.from(this.ownedVehicleIds)[0];
      if (firstOwned) {
        this.activeVehicleId = firstOwned;
      } else {
        this.sayPlayer({
          zh: '',
          py: '',
          vi: 'Bạn chưa sở hữu xe nào! Ghé Showroom Gara để mua chiếc xe đầu tiên nhé!',
        });
        this.cb.onNeedVehicle?.();
        return false;
      }
    }
    const veh = this.getActiveVehicle();
    this.mounted = !this.mounted;
    if (this.mounted) {
      this.playerEmote = 'none';
      if (veh.controller === 'fly') {
        this.playerAlt = Math.max(this.playerAlt, veh.baseHoverY);
        this.playerAltVel = 0;
      } else if (this.scene.kind === 'street' && this.playerLane < 0.5) {
        this.playerLane = 0.68;
      }
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - this.playerAlt - 24, '#15B89A', 'star', 12);
    } else {
      this.dropPassenger();
      this.playerAltVel = -40;
      if (this.scene.kind === 'street' && this.playerLane > 0.43) {
        this.playerLane = 0.34;
      }
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 12, '#FFFFFF', 'dot', 8);
    }
    this.pushHud(true);
    return this.mounted;
  }

  public launchGarageTestDrive(vehicleId: string) {
    if (!this.ownedVehicleIds.has(vehicleId)) {
      this.sayPlayer({
        zh: '',
        py: '',
        vi: 'Hãy mua xe tại Showroom trước khi mang ra Đường Đua nhé!',
      });
      this.cb.onNeedVehicle?.();
      return;
    }
    this.activeVehicleId = vehicleId;
    this.transitionTo('street_garage', 1150, false, () => {
      this.mounted = true;
      const veh = this.getActiveVehicle();
      this.playerAlt = veh.controller === 'fly' ? veh.baseHoverY : 0;
      this.playerDir = 'right';
      this.boostTimer = 0.8;
      this.sayPlayer({
        zh: '试驾出发！冲鸭！',
        py: 'Shì jià chū fā! Chōng ya!',
        vi: `Đang lái ${veh.nameVi} trên Đường Đua Gara!`,
      });
      this.pushHud(true);
    });
  }

  public travelToScene(target: SceneId, targetX?: number) {
    const dest = WORLD_SCENES[target];
    if (!dest) return;
    const spawnX = targetX ?? (dest.kind === 'interior' ? 240 : Math.min(640, dest.width * 0.3));
    this.transitionTo(target, spawnX, dest.allowVehicles && this.mounted);
  }

  public setJoystick(dx: number, dy: number) {
    this.joyVec.x = Math.max(-1, Math.min(1, dx));
    this.joyVec.y = Math.max(-1, Math.min(1, dy));
    if (Math.abs(dx) > 0.04 || Math.abs(dy) > 0.04) this.moveTarget = null;
  }

  public clearInputs() {
    this.keys.clear();
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.moveTarget = null;
  }

  public triggerPrimaryAction() {
    if (this.mounted) {
      // N-019: Cooldown 2,5 giây cho boost (không spam Space tăng tốc vĩnh viễn)
      if (this.time < this.boostCooldownUntil) return;
      const veh = this.getActiveVehicle();
      this.boostTimer = 1.4;
      this.boostCooldownUntil = this.time + 2.5;
      const sign = this.playerDir === 'left' ? -1 : 1;
      const boostPeak = veh.maxSpeed * 1.48;
      // Tăng tốc thật sự rõ rệt cho MỌI loại xe (xe đạp, xe máy, ô tô, thuyền, lẫn phương tiện bay!)
      if (veh.controller === 'fly') {
        this.playerAlt = Math.min(this.maxFlyAltitude(), this.playerAlt + 18);
      }
      this.playerVx = sign * Math.max(Math.abs(this.playerVx) + 145, boostPeak * 0.88);
      this.spawnBurst(
        this.playerX - sign * 34,
        this.laneToY(this.playerLane) - this.playerAlt - 22,
        this.getVehicleColor(veh.id),
        'star',
        10,
      );
    } else if (this.playerAlt <= 1) {
      this.playerAltVel = 360;
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 4, '#FFFFFF', 'dot', 6);
    }
  }

  public triggerNearbyInteract() {
    if (!this.nearby) return;
    if (this.nearby.kind === 'portal' && this.nearby.portal) {
      const p = this.nearby.portal;
      const keepMount = p.style === 'gate' && this.mounted;
      this.transitionTo(p.targetScene, p.targetX, keepMount);
    } else if (this.nearby.kind === 'station' && this.nearby.station) {
      this.cb.onStationTrigger?.(this.nearby.station.action, this.nearby.station);
    }
  }

  public triggerEmote(emote: WorldEmote) {
    this.playerEmote = emote;
    this.playerEmoteUntil = this.time + 3.0;
    const py = this.laneToY(this.playerLane) - this.playerAlt - 56;
    if (emote === 'heart') {
      this.spawnBurst(this.playerX, py, '#EE5270', 'heart', 9);
      this.sayPlayer({ zh: '太喜欢大家了！', py: 'Tài xǐ huan dà jiā le!', vi: 'Thích mọi người quá đi!' });
    } else if (emote === 'wave') {
      this.sayPlayer({ zh: '你好呀！很高兴认识你！', py: 'Nǐ hǎo ya! Hěn gāo xìng rèn shi nǐ!', vi: 'Chào bạn! Rất vui được làm quen!' });
    } else if (emote === 'dance') {
      this.spawnBurst(this.playerX, py, '#7E6FD1', 'star', 8);
      this.sayPlayer({ zh: '一起跳舞吧！', py: 'Yì qǐ tiào wǔ ba!', vi: 'Cùng nhảy múa nào!' });
    } else if (emote === 'cheer') {
      this.spawnBurst(this.playerX, py, '#FFD046', 'star', 10);
      this.sayPlayer({ zh: '加油！天天向上！', py: 'Jiā yóu! Tiān tiān xiàng shàng!', vi: 'Cố lên! Ngày càng tiến bộ!' });
    }
  }

  public sayPlayer(phrase: { zh: string; py: string; vi: string }) {
    this.playerBubble = { ...phrase, until: this.time + 4.8 };
  }

  /**
   * A2.2: NPC đứng gần nhất trong tầm nghe (≤260px) quay mặt và đáp lời theo ngữ cảnh kênh Gần.
   */
  public replyNearbyNpc(playerText: string): { npcName: string; replyVi: string } | null {
    let closest: LiveNpc | null = null;
    let bestDist = 260;
    for (const npc of this.npcs) {
      if (npc.ridingPlayer) continue;
      const d = Math.abs(npc.x - this.playerX);
      if (d <= bestDist) {
        bestDist = d;
        closest = npc;
      }
    }
    if (!closest) return null;

    const lower = playerText.toLowerCase();
    let replyVi: string;
    if (/(chào|hello|hi|xin chào|bạn ơi|alo)/.test(lower)) {
      replyVi = `Chào bạn! Mình là ${closest.def.name} (${closest.def.roleVi}), chúc bạn một ngày thật vui ở ${this.scene.nameVi}!`;
    } else if (/(ở đâu|đường|đi đâu|chỉ đường|câu cá|hồ|gara|xe|nhà)/.test(lower)) {
      if (/(câu cá|cá|hồ)/.test(lower)) {
        replyVi = 'Muốn câu cá bạn đi qua Khu Nhà & Hồ Tây hoặc bấm Bản đồ chọn Câu Cá Hồ Tây nhé!';
      } else if (/(xe|gara|đua)/.test(lower)) {
        replyVi = 'Showroom 14 mẫu xe và Trường Đua nằm ở Khu Gara, bạn bấm Bản đồ tới thẳng được đó!';
      } else if (/(nhà|địa ốc|nội thất)/.test(lower)) {
        replyVi = 'Tiệm Địa Ốc và Tiệm Nội Thất ở ngay Phố Mua Sắm, còn nhà riêng nằm bên Khu Nhà & Hồ Tây nhé!';
      } else {
        replyVi = `Bạn có thể bấm nút Bản đồ ở góc trên để di chuyển nhanh giữa các khu phố quanh ${this.scene.nameVi} nha!`;
      }
    } else if (/(nhiệm vụ|việc|xu|kiếm tiền|giúp)/.test(lower)) {
      replyVi = 'Bạn hãy bấm vào mình hoặc các cư dân quanh phố để xem nhiệm vụ và nhận thưởng Xu nhé!';
    } else if (/(cảm ơn|thanks|thank)/.test(lower)) {
      replyVi = 'Không có gì đâu! Cần gì cứ gọi mình trên kênh Gần nhé!';
    } else {
      const sample = closest.def.phrases[closest.phraseIdx % Math.max(1, closest.def.phrases.length)];
      closest.phraseIdx++;
      replyVi = sample?.vi || `Mình nghe rồi nè! Rất vui được trò chuyện cùng bạn ở ${this.scene.nameVi}!`;
    }

    closest.dir = this.playerX >= closest.x ? 'right' : 'left';
    closest.emote = 'wave';
    closest.emoteUntil = this.time + 2.6;
    closest.bubble = { zh: '', py: '', vi: replyVi, until: this.time + 5.2 };
    return { npcName: closest.def.name, replyVi };
  }

  public inviteNpcToCar(npcId: string) {
    const npc = this.npcs.find((n) => n.def.id === npcId);
    if (!npc || !this.scene.allowVehicles) return;
    const ownedMultiSeat = Array.from(this.ownedVehicleIds).find((id) => (WORLD_VEHICLE_BY_ID.get(id)?.seats ?? 0) >= 2);
    if (!ownedMultiSeat) {
      this.sayPlayer({
        zh: '',
        py: '',
        vi: 'Hãy mua ít nhất 1 xe ở Showroom Gara trước khi mời bạn lên xe nhé!',
      });
      this.cb.onNeedVehicle?.();
      return;
    }
    const curVeh = this.getActiveVehicle();
    if (!this.mounted || !this.ownedVehicleIds.has(curVeh.id) || curVeh.seats < 2) {
      this.selectVehicle(ownedMultiSeat, true);
    }
    if (this.passengerNpc && this.passengerNpc.def.id !== npc.def.id) {
      this.dropPassenger();
    }
    npc.ridingPlayer = true;
    this.passengerNpc = npc;
    npc.bubble = {
      zh: '太好了！一起兜风吧！',
      py: 'Tài hǎo le! Yì qǐ dōu fēng ba!',
      vi: 'Tuyệt quá! Cùng đi hóng gió thôi!',
      until: this.time + 4.2,
    };
    this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 42, '#EE5270', 'heart', 10);
    this.pushHud(true);
  }

  public dropPassenger() {
    if (!this.passengerNpc) return;
    this.passengerNpc.ridingPlayer = false;
    this.passengerNpc.x = Math.max(120, Math.min(this.scene.width - 120, this.playerX - 54));
    this.passengerNpc.lane = Math.min(0.36, Math.max(0.14, this.playerLane));
    this.passengerNpc = null;
    this.pushHud(true);
  }

  public reactNpc(npcId: string, emote: 'wave' | 'dance') {
    const npc = this.npcs.find((n) => n.def.id === npcId);
    if (!npc) return;
    npc.emote = emote;
    npc.emoteUntil = this.time + 3.2;
    npc.dir = this.playerX >= npc.x ? 'right' : 'left';
    const ph = npc.def.phrases[npc.phraseIdx % npc.def.phrases.length];
    npc.phraseIdx++;
    npc.bubble = { ...ph, until: this.time + 4.8 };
    this.triggerEmote(emote);
    this.spawnBurst(npc.x, this.laneToY(npc.lane) - 52, '#EE5270', 'heart', 8);
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.staticLayerCanvas = null;
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundBlur);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
  }

  // ==================== SCENE TRANSITIONS ====================

  private transitionTo(target: SceneId, x: number, keepMount: boolean, after?: () => void) {
    if (this.pendingTransition) return;
    this.pendingTransition = { target, x, keepMount };
    this.onTransitionComplete = after ?? null;
    this.moveTarget = null;
  }

  private loadSceneImmediate(sceneId: SceneId, spawnX: number, keepMount: boolean) {
    // Lưu lại vị trí mới nhất của các cư dân xuyên Quận trước khi chuyển cảnh
    for (const live of this.npcs) {
      if (!live.isCityRoamer) continue;
      const rec = this.cityRoamers.find((r) => r.def.id === live.def.id);
      if (rec && rec.sceneId === this.scene.id) {
        rec.x = live.x;
        rec.lane = live.lane;
        rec.dir = live.dir;
      }
    }

    const def = WORLD_SCENES[sceneId];
    this.scene = def;
    this.sceneBounds = getSceneWalkableBounds(def);
    this.sceneColliders = buildSceneColliders(def);
    this.playerX = Math.max(this.sceneBounds.minX + 20, Math.min(this.sceneBounds.maxX - 20, spawnX));
    if (!def.allowVehicles || !keepMount || !this.hasOwnedVehicle(this.activeVehicleId)) {
      this.mounted = false;
    }
    this.playerLane =
      def.kind === 'interior'
        ? Math.max(this.sceneBounds.minLane + 0.28, 0.56)
        : this.mounted
          ? 0.68
          : 0.30;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerAlt = this.mounted ? this.getActiveVehicle().baseHoverY : 0;
    this.playerAltVel = 0;
    this.petX = Math.max(this.sceneBounds.minX, this.playerX - 46);
    this.petLane = this.playerLane;
    this.petMood = 'idle';
    this.petMoving = false;
    this.petWanderTargetX = this.petX;
    this.petWanderTargetLane = this.petLane;
    this.petNextDecisionAt = this.time + 2.5 + Math.random() * 2.5;
    this.passengerNpc = null;

    // A5 & Responsive Camera: Căn giữa phòng nhỏ hoặc clamp chặt trong [0, mapWidth - viewportWorldWidth]
    this.camX = clampCameraX(this.playerX - this.viewW * 0.45, def.width, this.viewW);
    this.particles = [];
    this.clickRipples = [];
    this.nearby = null;
    this.nextGlobalNpcChatterAt = this.time + 5.5 + Math.random() * 4;

    const createLiveNpc = (
      n: SceneNpcDef,
      i: number,
      opts?: { isCityRoamer?: boolean; exactX?: number; exactLane?: number; exactDir?: FacingDir },
    ): LiveNpc => {
      const isRider = Boolean(n.vehicleId);
      const isFreeRoamer = def.kind === 'street' && (n.walkSpeed > 0 || isRider || Boolean(opts?.isCityRoamer));
      const spawnXPos =
        typeof opts?.exactX === 'number'
          ? Math.max(120, Math.min(def.width - 120, opts.exactX))
          : isFreeRoamer
            ? Math.round(180 + Math.random() * Math.max(200, def.width - 360))
            : n.x;
      const spawnLane =
        typeof opts?.exactLane === 'number'
          ? opts.exactLane
          : isFreeRoamer
            ? isRider
              ? 0.56 + Math.random() * 0.28
              : 0.14 + Math.random() * 0.24
            : n.lane;
      const startMoving = isFreeRoamer && Math.random() < 0.72;
      const initTargetX = Math.round(160 + Math.random() * Math.max(200, def.width - 320));
      const initSpeed = isRider ? 95 + Math.random() * 75 : 28 + Math.random() * 34;
      const initDir: FacingDir =
        opts?.exactDir ?? (startMoving ? (initTargetX >= spawnXPos ? 'right' : 'left') : Math.random() < 0.5 ? 'right' : 'left');
      return {
        def: n,
        avatar: { ...DEFAULT_CHIBI_AVATAR, ...n.avatar },
        x: spawnXPos,
        lane: spawnLane,
        homeX: n.x,
        vx: startMoving ? (initDir === 'right' ? initSpeed : -initSpeed) : 0,
        dir: initDir,
        emote: 'none',
        emoteUntil: 0,
        phraseIdx: 0,
        lastPhraseIdx: -1,
        bubble: null,
        nextTalkAt: this.time + 5 + i * 3 + Math.random() * 5,
        ridingPlayer: false,
        wheelAngle: 0,
        pedalAngle: 0,
        aiState: startMoving ? 'move' : 'idle',
        aiActivity: startMoving ? 'stroll' : 'rest',
        aiGatePortal: null,
        aiTargetX: initTargetX,
        aiTargetLane: spawnLane,
        aiSpeed: initSpeed,
        aiNextDecisionAt: this.time + 2.2 + Math.random() * 4.5,
        isCityRoamer: Boolean(opts?.isCityRoamer),
      };
    };

    const sceneNpcs = def.npcs.map((n, i) => createLiveNpc(n, i));
    const roamingHere =
      def.kind === 'street'
        ? this.cityRoamers
            .filter((r) => r.sceneId === def.id)
            .map((r, idx) =>
              createLiveNpc(r.def, sceneNpcs.length + idx, {
                isCityRoamer: true,
                exactX: r.x,
                exactLane: r.lane,
                exactDir: r.dir,
              }),
            )
        : [];
    this.npcs = [...sceneNpcs, ...roamingHere];

    this.cb.onSceneChange?.(def);
    this.cb.onNearbyChange?.(null);
    this.pushHud(true);
  }

  // ==================== GEOMETRY (BOTTOM-ANCHORED · VIRTUAL_HEIGHT = 720) ====================

  private floorTopY(): number {
    if (this.scene.kind === 'interior') {
      return Math.round(this.viewH * 0.52);
    }
    // Khóa neo đáy theo VIRTUAL_HEIGHT = 720 (STREET_Y_BANDS):
    // Bầu trời ~22% (Y: 0→160) · Dãy nhà ~33% (Y: 160→400) · Vỉa hè ~20% (Y: 400→545) · Lòng đường ~25% (Y: 545→720)
    const groundSpan = STREET_Y_BANDS.roadEnd - STREET_Y_BANDS.buildingEnd; // 320px
    return Math.max(220, this.viewH - groundSpan);
  }

  private floorBotY(): number {
    if (this.scene.kind === 'interior') {
      return Math.round(this.viewH * 0.96);
    }
    return this.viewH;
  }

  private entityScale(): number {
    return this.scene.kind === 'street' ? 1.24 : 1.14;
  }

  private laneToY(lane: number): number {
    const top = this.floorTopY();
    const bot = this.floorBotY();
    return top + Math.max(0, Math.min(1, lane)) * (bot - top);
  }

  private maxFlyAltitude(): number {
    const topSpace = this.floorTopY() - 210;
    return Math.max(58, Math.min(145, topSpace));
  }

  // ==================== INPUT ====================

  private onKeyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    const k = e.key.toLowerCase();
    const moveCodes = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code) || k === ' ') {
      e.preventDefault();
    }
    if (moveCodes.includes(code)) {
      this.keys.add(code);
      this.moveTarget = null;
    }
    if ((code === 'Space' || k === ' ') && !e.repeat) {
      this.triggerPrimaryAction();
    } else if ((code === 'KeyF' || k === 'f') && !e.repeat) {
      this.toggleMount();
    } else if ((code === 'KeyE' || k === 'e') && !e.repeat) {
      this.triggerNearbyInteract();
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private onPointerDown(e: PointerEvent) {
    if (this.pendingTransition || e.button !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    const sx = rawX / this.camZoom;
    const sy = rawY / this.camZoom;

    // 0. Click trúng nút icon loa trên bong bóng thoại Hán tự -> đọc phát âm tiếng Trung (TTS)
    for (const hit of this.bubbleSpeakerHitboxes) {
      if (Math.hypot(sx - hit.x, sy - hit.y) <= hit.r + 6) {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(hit.zh);
            u.lang = 'zh-CN';
            u.rate = 0.92;
            window.speechSynthesis.speak(u);
          } catch {
            // Bỏ qua nếu thiết bị không hỗ trợ TTS
          }
        }
        this.spawnBurst(hit.x + this.camX, hit.y, '#10B981', 'dot', 6);
        return;
      }
    }

    // Bỏ qua các cú bấm trong vùng HUD trên/dưới (tính theo pixel CSS độc lập với canvas zoom!)
    if (rawY < 64 || rawY > this.cssH - 72) return;
    if (rawX < 350 && rawY < 108) return; // Cụm nút dưới avatar (Kênh · Điểm danh · Nhiệm vụ · Hướng dẫn)
    if (rawX > this.cssW - 310 && rawY < 104) return; // Minimap GPS sống & Học Viện góc trên phải
    if (rawX < 180 && rawY > this.cssH - 185) return;
    if (rawX > this.cssW - 200 && rawY > this.cssH - 185) return;
    // Khi người chơi chủ động bấm trên phố → tạm dừng Auto-Walk (giữ nguyên đường dẫn GPS nếu đang bật!)
    if (this.autoWalkActive) {
      this.autoWalkActive = false;
      if (this.navWaypoint) this.navWaypoint = { ...this.navWaypoint, autoWalk: false };
    }
    const wx = sx + this.camX;
    const topY = this.floorTopY();
    const botY = this.floorBotY();

    // 1. Click trúng NPC (truyền tọa độ CSS `rawX, rawY` để popup luôn khớp đúng vị trí khi zoom!)
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const npc = this.npcs[i];
      if (npc.ridingPlayer) continue;
      const ny = this.laneToY(npc.lane);
      if (Math.abs(wx - npc.x) < 40 && sy >= ny - 95 && sy <= ny + 14) {
        this.cb.onNpcClick?.(npc, rawX, rawY);
        return;
      }
    }

    // 2. Click trúng Trạm tương tác (nếu đang lái xe mặt đất → lái tới ngang trạm rồi tự xuống xe bước vào, không bao giờ kẹt mép đường!)
    for (const st of this.scene.stations) {
      const syPos = this.laneToY(st.yLane);
      if (Math.abs(wx - st.x) < 76 && sy >= syPos - 135 && sy <= syPos + 34) {
        const trigger = () => this.cb.onStationTrigger?.(st.action, st);
        const walkLane = Math.max(0.12, Math.min(0.41, st.yLane + 0.08));
        const closeEnough =
          !this.mounted &&
          Math.abs(this.playerX - st.x) < 76 &&
          Math.abs(this.playerLane - st.yLane) < 0.22 &&
          this.playerAlt < 55;
        if (closeEnough) {
          trigger();
        } else if (this.mounted) {
          const dismountAndWalk = () => {
            if (this.mounted) this.toggleMount();
            this.moveTarget = { x: st.x, lane: walkLane, onArrive: trigger };
          };
          if (Math.abs(this.playerX - st.x) <= 96) {
            dismountAndWalk();
          } else {
            this.moveTarget = { x: st.x, lane: 0.54, onArrive: dismountAndWalk };
          }
        } else {
          this.moveTarget = {
            x: st.x,
            lane: this.scene.kind === 'interior' ? Math.max(0.24, Math.min(0.86, st.yLane + 0.08)) : walkLane,
            onArrive: trigger,
          };
        }
        return;
      }
    }

    // 3. Click trúng Cổng chuyển khu hoặc Cửa "Vào" / "Ra phố" (tự xuống xe nếu đang lái xe bấm vào cửa tòa nhà!)
    for (const p of this.scene.portals) {
      if (Math.abs(wx - p.x) < Math.max(66, p.width * 0.48) && sy >= topY - 185 && sy <= topY + 42) {
        const trigger = () => this.transitionTo(p.targetScene, p.targetX, p.style === 'gate' && this.mounted);
        if (p.style === 'gate') {
          if (Math.abs(this.playerX - p.x) < 62) {
            trigger();
          } else {
            this.moveTarget = {
              x: p.x,
              lane: this.mounted ? Math.max(0.52, Math.min(0.88, this.playerLane)) : Math.max(0.16, Math.min(0.38, this.playerLane)),
              onArrive: trigger,
            };
          }
        } else {
          const atDoorMat =
            !this.mounted &&
            Math.abs(this.playerX - p.x) < 58 &&
            this.playerLane <= this.sceneBounds.minLane + 0.08 &&
            this.playerAlt < 50;
          if (atDoorMat) {
            trigger();
          } else if (this.mounted) {
            const dismountAndEnter = () => {
              if (this.mounted) this.toggleMount();
              this.moveTarget = { x: p.x, lane: Math.max(this.sceneBounds.minLane, 0.12), onArrive: trigger };
            };
            if (Math.abs(this.playerX - p.x) <= 96) {
              dismountAndEnter();
            } else {
              this.moveTarget = { x: p.x, lane: 0.54, onArrive: dismountAndEnter };
            }
          } else {
            this.moveTarget = { x: p.x, lane: Math.max(this.sceneBounds.minLane, 0.12), onArrive: trigger };
          }
        }
        return;
      }
    }

    // 4. Click mặt đường / bầu trời để đi tới
    const veh = this.getActiveVehicle();
    if (this.mounted && veh.controller === 'fly' && sy < topY) {
      const desiredAlt = Math.max(36, Math.min(this.maxFlyAltitude(), topY - sy + 24));
      this.moveTarget = {
        x: Math.max(60, Math.min(this.scene.width - 60, wx)),
        lane: this.playerLane,
        alt: desiredAlt,
      };
    } else {
      const lane = Math.max(0.08, Math.min(0.94, (sy - topY) / Math.max(1, botY - topY)));
      this.moveTarget = {
        x: Math.max(60, Math.min(this.scene.width - 60, wx)),
        lane,
      };
    }
    // Hiệu ứng vòng gợn sóng định vị tinh tế ngay trên mặt đường (thay các chấm tròn xanh thô cũ)
    const groundRippleY = Math.max(topY + 6, Math.min(botY - 6, sy));
    this.clickRipples.push({
      x: Math.max(60, Math.min(this.scene.width - 60, wx)),
      y: groundRippleY,
      life: 0,
      maxLife: 0.46,
      color: '#14B8A6',
    });
  }

  private spawnBurst(x: number, y: number, color: string, kind: Particle['kind'], count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 80;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.4,
        size: 3.5 + Math.random() * 4,
        color,
        kind,
      });
    }
  }

  // ==================== UPDATE & RENDER LOOP ====================

  private loop = (ts: number) => {
    if (this.disposed) return;
    // Làn 6 (N-035): Đã bỏ `this.resize()` + `getBoundingClientRect()` khỏi vòng lặp 60fps — chỉ chạy khi resize thật!
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;

    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.pendingTransition) {
      this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 5.2);
      if (this.fadeAlpha >= 1) {
        const next = this.pendingTransition;
        this.pendingTransition = null;
        this.loadSceneImmediate(next.target, next.x, next.keepMount);
        this.onTransitionComplete?.();
        this.onTransitionComplete = null;
      }
      return;
    } else if (this.fadeAlpha > 0) {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 4.5);
    }

    let ix = this.joyVec.x;
    let iy = this.joyVec.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;

    const veh = this.getActiveVehicle();
    const isFly = this.mounted && veh.controller === 'fly';

    // Khi người chơi chủ động bấm phím/joystick → hủy ngay moveTarget & Auto-Walk để trả toàn quyền điều khiển!
    if (Math.abs(ix) >= 0.05 || Math.abs(iy) >= 0.05) {
      this.moveTarget = null;
      if (this.autoWalkActive) {
        this.autoWalkActive = false;
        if (this.navWaypoint) this.navWaypoint = { ...this.navWaypoint, autoWalk: false };
      }
    }

    // Tự động đi tới (Auto-Walk / Auto-Drive xuyên từng cổng Quận — TUYỆT ĐỐI KHÔNG TELEPORT!)
    if (this.autoWalkActive && this.navWaypoint && Math.abs(ix) < 0.05 && Math.abs(iy) < 0.05) {
      const guide = computeNavigationGuide(this.scene.id, this.playerX, this.navWaypoint);
      if (!guide) {
        this.autoWalkActive = false;
      } else if (guide.sameScene) {
        if (guide.direction === 'arrived') {
          const targetName = this.navWaypoint.labelVi;
          this.autoWalkActive = false;
          this.navWaypoint = null;
          this.moveTarget = null;
          this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 52, '#10B981', 'star', 18);
          this.sayPlayer({ zh: '', py: '', vi: `Đã tới ${targetName}!` });
        } else if (!this.moveTarget) {
          const safeX = Math.max(60, Math.min(this.scene.width - 60, this.navWaypoint.x));
          const targetLane = this.mounted
            ? Math.max(0.54, Math.min(0.84, this.playerLane))
            : this.scene.kind === 'interior'
              ? 0.45
              : Math.max(this.sceneBounds.minLane + 0.05, 0.24);
          this.moveTarget = { x: safeX, lane: targetLane };
        }
      } else if (guide.nextPortal) {
        const p = guide.nextPortal;
        if (p.style === 'gate') {
          if (Math.abs(this.playerX - p.x) <= 62) {
            this.moveTarget = null;
            this.transitionTo(p.targetScene, p.targetX, this.mounted);
            return;
          } else if (!this.moveTarget) {
            const gateLane = this.mounted
              ? Math.max(0.54, Math.min(0.84, this.playerLane))
              : Math.max(this.sceneBounds.minLane + 0.05, 0.24);
            this.moveTarget = { x: p.x, lane: gateLane };
          }
        } else {
          // Cửa tòa nhà hoặc cửa ra phố: tự xuống xe trước rồi bước vào/ra cửa thật
          if (this.mounted) {
            if (Math.abs(this.playerX - p.x) <= 96) {
              this.moveTarget = null;
              this.toggleMount();
            } else if (!this.moveTarget) {
              this.moveTarget = { x: p.x, lane: 0.56 };
            }
          } else {
            const atDoor =
              Math.abs(this.playerX - p.x) <= 58 &&
              this.playerLane <= this.sceneBounds.minLane + 0.14;
            if (atDoor) {
              this.moveTarget = null;
              this.transitionTo(p.targetScene, p.targetX, false);
              return;
            } else if (!this.moveTarget) {
              this.moveTarget = { x: p.x, lane: Math.max(this.sceneBounds.minLane, 0.12) };
            }
          }
        }
      }
    }

    if (Math.abs(ix) < 0.05 && Math.abs(iy) < 0.05 && this.moveTarget) {
      const dx = this.moveTarget.x - this.playerX;
      const dl = this.moveTarget.lane - this.playerLane;
      const arriveTol = this.mounted ? 34 : 18;
      if (Math.abs(dx) > arriveTol) {
        ix = Math.sign(dx) * Math.min(1, Math.abs(dx) / (this.mounted ? 90 : 32));
      }
      if (isFly && this.moveTarget.alt !== undefined) {
        const da = this.moveTarget.alt - this.playerAlt;
        if (Math.abs(da) > 12) iy = -Math.sign(da);
      } else if (Math.abs(dl) > 0.03) {
        iy = Math.sign(dl) * Math.min(1, Math.abs(dl) / 0.12);
      }
      const reachedX = Math.abs(dx) <= arriveTol;
      const reachedY =
        isFly && this.moveTarget.alt !== undefined
          ? Math.abs(this.moveTarget.alt - this.playerAlt) <= 14
          : Math.abs(dl) <= 0.045;
      if (reachedX && reachedY) {
        const cb = this.moveTarget.onArrive;
        this.moveTarget = null;
        if (this.mounted) this.playerVx *= 0.25;
        cb?.();
      }
    }

    if (this.mounted && this.scene.allowVehicles) {
      const boosting = this.boostTimer > 0;
      const maxSpd = veh.maxSpeed * (boosting ? 1.48 : 1);
      const effAccel = veh.accel * (boosting ? 2.2 : 1);
      if (Math.abs(ix) > 0.05) {
        this.playerVx += ix * effAccel * dt;
        this.playerDir = ix > 0 ? 'right' : 'left';
      } else if (boosting) {
        // Khi đang kích hoạt Tăng Tốc (Space): duy trì lực đẩy mượt theo hướng đang chạy suốt thời gian boost!
        const boostSign = this.playerDir === 'left' ? -1 : 1;
        this.playerVx += boostSign * effAccel * 0.65 * dt;
      } else {
        this.playerVx -= this.playerVx * Math.min(1, veh.friction * dt);
        if (Math.abs(this.playerVx) < 4) this.playerVx = 0;
      }
      this.playerVx = Math.max(-maxSpd, Math.min(maxSpd, this.playerVx));
      const nextX = this.playerX + this.playerVx * dt;
      const nextLane =
        veh.controller === 'fly'
          ? this.playerLane
          : this.playerLane + iy * 0.72 * dt;
      const ignoreObs = veh.controller === 'fly' && this.playerAlt > 28;
      // A4: Xe cộ di chuyển trên vùng mặt đường nhựa 2 làn (`getSceneWalkableBounds(scene, true)`)
      const roadBounds = getSceneWalkableBounds(this.scene, true);
      const colRes = resolveMovementWithCollision(
        this.playerX,
        this.playerLane,
        nextX,
        nextLane,
        roadBounds,
        this.sceneColliders,
        ignoreObs,
      );
      if (colRes.blockedX) this.playerVx = 0;
      const prevPlayerX = this.playerX;
      this.playerX = colRes.x;
      // Xoay bánh xe đồng bộ chính xác theo vận tốc thực (deltaX / radius), tự đảo chiều khi đổi hướng trái/phải
      const deltaX = this.playerX - prevPlayerX;
      const eScale = this.entityScale();
      const wheelRadiusPx = (veh.wheelSpec?.front.r ?? 15) * eScale;
      this.wheelAngle += deltaX / Math.max(8, wheelRadiusPx);

      if (veh.controller === 'fly') {
        if (Math.abs(iy) > 0.05) {
          this.playerAlt = Math.max(32, Math.min(this.maxFlyAltitude(), this.playerAlt - iy * 130 * dt));
        }
      } else {
        this.playerLane = colRes.lane;
        const targetAlt = veh.controller === 'boat' ? veh.baseHoverY : 0;
        this.playerAlt += (targetAlt - this.playerAlt) * Math.min(1, 8 * dt);
      }

      // Hệ hạt khói ống xả kiểu chibi (sát miệng pô, tự lật vị trí theo flipX, đứng yên thưa · đề-pa burst · chạy tăng tần suất)
      if (veh.exhaustTip) {
        const sign = this.playerDir === 'left' ? -1 : 1;
        const speed = Math.abs(this.playerVx);
        const isMovingNow = speed > 14;
        const groundY = this.laneToY(this.playerLane);
        const tipX = this.playerX + sign * veh.exhaustTip.x * eScale;
        const tipY = groundY - this.playerAlt + veh.exhaustTip.y * eScale;

        if (this.exhaustBurstCooldown > 0) this.exhaustBurstCooldown = Math.max(0, this.exhaustBurstCooldown - dt);

        const spawnExhaustPuff = (speedKick: number, size: number, alpha: number, maxLife: number, growRate: number) => {
          this.particles.push({
            x: tipX + (Math.random() - 0.5) * 3,
            y: tipY + (Math.random() - 0.5) * 3,
            vx: -sign * (speedKick + Math.random() * 18),
            vy: -13 - Math.random() * 14,
            life: 0,
            maxLife,
            size,
            color: '#F4F7FC',
            kind: 'exhaust',
            alpha,
            growRate,
          });
        };

        // 1) Nhịp burst khói nhẹ ngay khi bắt đầu vặn ga chạy
        if (!this.wasVehicleMoving && speed > 18 && this.exhaustBurstCooldown <= 0) {
          for (let b = 0; b < 4; b++) {
            spawnExhaustPuff(48 + b * 14, 3.2 + Math.random() * 1.6, 0.72, 0.56 + Math.random() * 0.2, 10.5);
          }
          this.exhaustBurstCooldown = 0.75;
          this.exhaustTimer = 0.14;
        } else {
          this.exhaustTimer -= dt;
          if (this.exhaustTimer <= 0) {
            if (isMovingNow) {
              // 2) Đang chạy: tăng tần suất theo tốc độ và đẩy khói ngược chiều di chuyển
              const ratio = Math.min(1, speed / Math.max(1, veh.maxSpeed));
              this.exhaustTimer = Math.max(0.085, 0.17 - ratio * 0.08) + Math.random() * 0.025;
              spawnExhaustPuff(36 + speed * 0.2, 3.1 + Math.random() * 1.3, 0.62, 0.6 + Math.random() * 0.18, 9.2);
            } else {
              // 3) Đứng yên nổ máy: nhả khói nhẹ và thưa
              this.exhaustTimer = 0.58 + Math.random() * 0.24;
              spawnExhaustPuff(11, 2.5 + Math.random() * 0.7, 0.44, 0.72 + Math.random() * 0.16, 6.2);
            }
          }
        }
        this.wasVehicleMoving = isMovingNow;
      } else {
        this.wasVehicleMoving = false;
      }

      const trail = this.avatar.vehicleTrail ?? 'none';
      if (Math.abs(this.playerVx) > 25 && trail !== 'none' && Math.random() < 0.72) {
        const sign = this.playerDir === 'left' ? -1 : 1;
        const baseX = this.playerX - sign * 42;
        const baseY = this.laneToY(this.playerLane) - this.playerAlt - 12 + (Math.random() - 0.5) * 14;
        const rainbow = ['#FF5978', '#FFB703', '#3DF2D0', '#3AB4F2', '#A678F2'];
        const cfgMap: Record<string, { color: string; kind: Particle['kind']; size: number }> = {
          rainbow_neon: { color: rainbow[Math.floor(this.time * 12) % rainbow.length], kind: 'dot', size: 6.5 },
          sakura_drift: { color: '#FF9EBB', kind: 'leaf', size: 5.8 },
          cyber_lightning: { color: '#3DF2D0', kind: 'star', size: 5.8 },
          dragon_flame: { color: Math.random() < 0.5 ? '#FF5E36' : '#FFD046', kind: 'dot', size: 7.0 },
          galaxy_stars: { color: Math.random() < 0.5 ? '#9EE7FF' : '#FFE082', kind: 'star', size: 5.5 },
          bamboo_breeze: { color: '#2AC99C', kind: 'leaf', size: 5.5 },
          heart_ribbon: { color: '#FF6B93', kind: 'heart', size: 5.2 },
          firework_sparks: { color: rainbow[Math.floor(Math.random() * rainbow.length)], kind: 'star', size: 6.0 },
          jade_lotus: { color: Math.random() < 0.5 ? '#6BF0C8' : '#FFB3D1', kind: 'leaf', size: 5.8 },
        };
        const tSpec = cfgMap[trail] ?? cfgMap.rainbow_neon;
        this.particles.push({
          x: baseX,
          y: baseY,
          vx: -sign * (32 + Math.random() * 48),
          vy: -12 + (Math.random() - 0.5) * 28,
          life: 0,
          maxLife: 0.52,
          size: tSpec.size,
          color: tSpec.color,
          kind: tSpec.kind,
        });
      } else if (!veh.exhaustTip && veh.id !== 'xe-dap' && veh.id !== 'xe-dap-dien' && Math.abs(this.playerVx) > 130 && Math.random() < 0.35) {
        const sign = this.playerDir === 'left' ? -1 : 1;
        this.particles.push({
          x: this.playerX - sign * 38,
          y: this.laneToY(this.playerLane) - this.playerAlt - 12,
          vx: -sign * (28 + Math.random() * 35),
          vy: -10 - Math.random() * 14,
          life: 0,
          maxLife: 0.42,
          size: veh.id === 'ngu-kiem' ? 5 : 5.5,
          color: veh.id === 'ngu-kiem' ? this.getVehicleColor('ngu-kiem') : 'rgba(255,255,255,0.85)',
          kind: veh.id === 'ngu-kiem' ? 'leaf' : 'dot',
        });
      }
    } else {
      const walkSpeed = 205;
      this.playerVx = ix * walkSpeed;
      this.playerVy = iy * 0.85;
      if (Math.abs(ix) > Math.abs(iy) && Math.abs(ix) > 0.08) {
        this.playerDir = ix > 0 ? 'right' : 'left';
      } else if (Math.abs(iy) > 0.08) {
        this.playerDir = iy > 0 ? 'down' : 'up';
      }
      const desiredX = this.playerX + this.playerVx * dt;
      const desiredLane = this.playerLane + this.playerVy * dt;
      // A4: Người đi bộ đi trên vỉa hè (`getSceneWalkableBounds(scene, false)`)
      const walkBounds = getSceneWalkableBounds(this.scene, false);
      const walkRes = resolveMovementWithCollision(
        this.playerX,
        this.playerLane,
        desiredX,
        desiredLane,
        walkBounds,
        this.sceneColliders,
        false,
      );
      this.playerX = walkRes.x;
      this.playerLane = walkRes.lane;
      // Nếu đang chạm-để-đi mà đụng hẳn góc vật cản theo cả 2 trục → hủy mục tiêu để không chạy tại chỗ
      if (this.moveTarget && walkRes.blockedX && walkRes.blockedLane) {
        this.moveTarget = null;
      }

      if (this.playerAlt > 0 || this.playerAltVel !== 0) {
        this.playerAlt += this.playerAltVel * dt;
        this.playerAltVel -= 1020 * dt;
        if (this.playerAlt <= 0) {
          this.playerAlt = 0;
          this.playerAltVel = 0;
        }
      }
    }

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.playerEmote !== 'none' && this.time > this.playerEmoteUntil) this.playerEmote = 'none';
    if (this.playerBubble && this.time > this.playerBubble.until) this.playerBubble = null;

    // Pet Bao follower (đảo đối xứng chuẩn logic khi quay trước / sau / trái / phải)
    // Pet AI sinh động: chạy theo khi chủ đi xa; khi chủ đứng yên thì tự do hít thở, đi thám hiểm quanh chủ, ngồi nghỉ hoặc vui mừng (KHÔNG nhảy tưng tưng tại chỗ!)
    const playerMoving = Math.abs(this.playerVx) > 8 || Boolean(this.moveTarget);
    const petSideOffset = this.playerDir === 'left' || this.playerDir === 'down' ? 48 : -48;
    const anchorPetX = Math.max(this.sceneBounds.minX, Math.min(this.sceneBounds.maxX, this.playerX + petSideOffset));
    const anchorPetLane = Math.min(0.94, Math.max(this.sceneBounds.minLane, this.playerLane + 0.03));
    const distFromPlayer = Math.hypot(this.playerX - this.petX, (this.playerLane - this.petLane) * 260);

    if (playerMoving || distFromPlayer > 135) {
      this.petMood = 'follow';
      this.petWanderTargetX = anchorPetX;
      this.petWanderTargetLane = anchorPetLane;
      this.petNextDecisionAt = this.time + 1.8 + Math.random() * 2.5;
    } else if (this.time >= this.petNextDecisionAt) {
      const r = Math.random();
      if (r < 0.36) {
        this.petMood = 'wander';
        const offX = (Math.random() < 0.5 ? -1 : 1) * (36 + Math.random() * 72);
        this.petWanderTargetX = Math.max(this.sceneBounds.minX, Math.min(this.sceneBounds.maxX, this.playerX + offX));
        this.petWanderTargetLane = Math.max(
          this.sceneBounds.minLane,
          Math.min(0.92, this.playerLane + (Math.random() - 0.5) * 0.14),
        );
        this.petNextDecisionAt = this.time + 3.2 + Math.random() * 3.5;
      } else if (r < 0.68) {
        this.petMood = 'sit';
        this.petWanderTargetX = this.petX;
        this.petWanderTargetLane = this.petLane;
        this.petNextDecisionAt = this.time + 4.0 + Math.random() * 4.5;
      } else if (r < 0.84) {
        this.petMood = 'idle';
        this.petWanderTargetX = this.petX;
        this.petWanderTargetLane = this.petLane;
        this.petDir = Math.random() < 0.5 ? 'left' : 'right';
        this.petNextDecisionAt = this.time + 2.5 + Math.random() * 3.0;
      } else {
        this.petMood = 'happy';
        this.petWanderTargetX = this.petX;
        this.petWanderTargetLane = this.petLane;
        this.petNextDecisionAt = this.time + 1.8 + Math.random() * 1.4;
      }
    }

    const pdx = this.petWanderTargetX - this.petX;
    const pdl = this.petWanderTargetLane - this.petLane;
    const followSpeed = this.petMood === 'follow' ? 5.6 : 2.3;
    if (Math.abs(pdx) > 4 || Math.abs(pdl) > 0.015) {
      this.petX += pdx * Math.min(1, followSpeed * dt);
      this.petLane += pdl * Math.min(1, followSpeed * dt);
      if (Math.abs(pdx) > 2) this.petDir = pdx > 0 ? 'right' : 'left';
      this.petMoving = true;
    } else {
      this.petMoving = false;
      if (this.petMood === 'follow' || this.petMood === 'wander') {
        this.petMood = 'idle';
      }
    }

    // Camera (luôn clamp chặt trong [0, mapWidth - viewportWorldWidth] chống hở viền trên 20:9 / 21:9)
    const targetCam = clampCameraX(this.playerX - this.viewW * 0.48, this.scene.width, this.viewW);
    if (this.scene.width <= this.viewW) {
      this.camX = targetCam;
    } else {
      this.camX += (targetCam - this.camX) * Math.min(1, 8 * dt);
      this.camX = clampCameraX(this.camX, this.scene.width, this.viewW);
    }

    // Nearby portal / station (kiểm tra CẢ X lẫn Y — phải đứng sát thảm cửa / sát trạm!)
    let nextNear: NearbyInteractable | null = null;
    for (const st of this.scene.stations) {
      if (
        Math.abs(this.playerX - st.x) < 78 &&
        Math.abs(this.playerLane - st.yLane) < 0.22 &&
        this.playerAlt < 55
      ) {
        nextNear = {
          kind: 'station',
          id: st.id,
          label: `${st.emoji} ${st.labelVi}`,
          emoji: st.emoji,
          accent: st.accent,
          station: st,
        };
        break;
      }
    }
    if (!nextNear) {
      for (const p of this.scene.portals) {
        if (p.style === 'gate') {
          if (Math.abs(this.playerX - p.x) < 76 && this.playerAlt < 70) {
            if (Math.abs(this.playerX - p.x) < 38) {
              this.transitionTo(p.targetScene, p.targetX, this.mounted);
              return;
            }
            nextNear = {
              kind: 'portal',
              id: p.id,
              label: `${p.emoji} ${p.labelVi}`,
              emoji: p.emoji,
              accent: p.accent,
              portal: p,
            };
            break;
          }
        } else {
          // Cửa 'door' và 'exit': BẮT BUỘC đứng sát thảm cửa (X < 58px VÀ sát mép trên sàn đi được)!
          if (
            Math.abs(this.playerX - p.x) < 58 &&
            this.playerLane <= this.sceneBounds.minLane + 0.08 &&
            this.playerAlt < 50
          ) {
            nextNear = {
              kind: 'portal',
              id: p.id,
              label: `${p.emoji} ${p.style === 'door' ? 'Vào ' : ''}${p.labelVi}`,
              emoji: p.emoji,
              accent: p.accent,
              portal: p,
            };
            break;
          }
        }
      }
    }
    if (nextNear?.id !== this.nearby?.id) {
      this.nearby = nextNear;
      this.cb.onNearbyChange?.(nextNear);
    }

    // NPCs — AI cư dân & cảnh sát tuần tra sống động: đa hành động, băng cổng sang Quận khác thật, KHÔNG đạp xe tại chỗ, KHÔNG spam thoại!
    const pickNonRepeatingPhraseIdx = (npc: LiveNpc): number => {
      const len = npc.def.phrases.length;
      if (len <= 1) return 0;
      let idx = Math.floor(Math.random() * len);
      if (idx === npc.lastPhraseIdx) idx = (idx + 1) % len;
      npc.lastPhraseIdx = idx;
      return idx;
    };

    const gates = this.scene.portals.filter((p) => p.style === 'gate');
    const shops = this.scene.portals.filter((p) => p.style === 'door');
    const migratedRoamerIds = new Set<string>();
    const hasActiveVisibleNpcBubble = () =>
      this.npcs.some(
        (other) =>
          Boolean(other.bubble) &&
          other.x >= this.camX - 80 &&
          other.x <= this.camX + this.viewW + 80,
      );

    for (const npc of this.npcs) {
      if (npc.ridingPlayer) {
        npc.x = this.playerX;
        npc.lane = this.playerLane;
        npc.dir = this.playerDir;
        npc.vx = 0;
        if (npc.bubble && this.time > npc.bubble.until) npc.bubble = null;
        continue;
      }

      const isRider = Boolean(npc.def.vehicleId);
      const canRoam =
        this.scene.kind === 'street' &&
        !npc.def.isPandaNpc &&
        (!npc.def.actionOnTalk || npc.def.walkSpeed > 0 || isRider || Boolean(npc.isCityRoamer));

      if (canRoam) {
        if (npc.aiState === 'move') {
          const dx = npc.aiTargetX - npc.x;
          const dl = npc.aiTargetLane - npc.lane;
          const arriveDist = npc.aiActivity === 'commute_gate' ? 54 : 18;
          if (Math.abs(dx) <= arriveDist) {
            // Nếu cư dân xuyên Quận vừa đi tới cổng nối Quận -> BƯỚC SANG QUẬN KẾ TIẾP THẬT SỰ!
            if (npc.isCityRoamer && npc.aiActivity === 'commute_gate' && npc.aiGatePortal) {
              const rec = this.cityRoamers.find((r) => r.def.id === npc.def.id);
              if (rec) {
                rec.sceneId = npc.aiGatePortal.targetScene;
                rec.x = npc.aiGatePortal.targetX;
                rec.dir = npc.aiGatePortal.targetX < 1000 ? 'right' : 'left';
                migratedRoamerIds.add(npc.def.id);
                continue;
              }
            }
            // Đã tới điểm đích -> dừng hẳn (vx = 0 để bánh xe & bàn đạp đứng yên 100%!)
            npc.vx = 0;
            npc.aiState = 'idle';
            npc.aiGatePortal = null;
            npc.aiNextDecisionAt = this.time + 2.6 + Math.random() * 5.8;
            if (npc.aiActivity === 'window_shop' && !isRider) {
              npc.dir = 'up';
            } else if (!isRider && npc.def.actionOnTalk !== 'open_street_vendor' && Math.random() < 0.35) {
              const emotes: WorldEmote[] = ['wave', 'dance', 'heart', 'cheer'];
              npc.emote = emotes[Math.floor(Math.random() * emotes.length)];
              npc.emoteUntil = this.time + 2.4;
            }
          } else {
            const desiredVx = Math.sign(dx) * npc.aiSpeed;
            npc.vx += (desiredVx - npc.vx) * Math.min(1, 5.5 * dt);
            const prevX = npc.x;
            const minNpcX = npc.aiActivity === 'commute_gate' ? 60 : 110;
            const maxNpcX = npc.aiActivity === 'commute_gate' ? this.scene.width - 60 : this.scene.width - 110;
            npc.x = Math.max(minNpcX, Math.min(maxNpcX, npc.x + npc.vx * dt));
            npc.lane += dl * Math.min(1, 1.5 * dt);
            const realDx = npc.x - prevX;
            if (Math.abs(realDx) < 0.05 && Math.abs(npc.vx) > 2) {
              // Chặn cứng tình huống kẹt mép đường vẫn đạp xe tại chỗ!
              npc.vx = 0;
              npc.aiState = 'idle';
              npc.aiNextDecisionAt = this.time + 1.5;
            } else if (Math.abs(npc.vx) > 2) {
              npc.dir = npc.vx > 0 ? 'right' : 'left';
              npc.wheelAngle += realDx / 22;
              npc.pedalAngle += Math.abs(realDx) / 18;
            }
          }
        } else {
          // Đang dừng nghỉ / xem cửa tiệm: phanh về 0 thật nhanh, bánh & bàn đạp đứng yên tuyệt đối
          npc.vx *= Math.max(0, 1 - 10 * dt);
          if (Math.abs(npc.vx) < 2) npc.vx = 0;
          if (this.time >= npc.aiNextDecisionAt) {
            const roll = Math.random();
            if (npc.isCityRoamer && gates.length > 0 && roll < 0.28) {
              const gate = gates[Math.floor(Math.random() * gates.length)];
              npc.aiActivity = 'commute_gate';
              npc.aiGatePortal = gate;
              npc.aiTargetX = gate.x;
              npc.aiTargetLane = isRider ? 0.56 + Math.random() * 0.26 : 0.16 + Math.random() * 0.18;
              npc.aiSpeed = isRider ? 105 + Math.random() * 75 : 34 + Math.random() * 34;
              npc.aiState = 'move';
            } else if (!isRider && npc.def.actionOnTalk !== 'open_street_vendor' && shops.length > 0 && roll < 0.56) {
              const shop = shops[Math.floor(Math.random() * shops.length)];
              npc.aiActivity = 'window_shop';
              npc.aiGatePortal = null;
              npc.aiTargetX = Math.max(140, Math.min(this.scene.width - 140, shop.x + (Math.random() - 0.5) * 90));
              npc.aiTargetLane = 0.13 + Math.random() * 0.08;
              npc.aiSpeed = 28 + Math.random() * 32;
              npc.aiState = 'move';
            } else if (roll < 0.84) {
              npc.aiActivity = 'stroll';
              npc.aiGatePortal = null;
              npc.aiTargetX = 160 + Math.random() * Math.max(240, this.scene.width - 320);
              npc.aiTargetLane = isRider ? 0.54 + Math.random() * 0.30 : 0.14 + Math.random() * 0.24;
              npc.aiSpeed = isRider ? 96 + Math.random() * 82 : 28 + Math.random() * 40;
              npc.aiState = 'move';
            } else {
              npc.aiActivity = 'rest';
              npc.aiGatePortal = null;
              npc.aiNextDecisionAt = this.time + 2.2 + Math.random() * 4.2;
              if (!isRider) {
                const dirs: FacingDir[] = ['left', 'right', 'down'];
                npc.dir = dirs[Math.floor(Math.random() * dirs.length)];
              }
            }
          }
        }
      } else {
        npc.vx = 0;
        if (this.time >= npc.aiNextDecisionAt) {
          npc.aiNextDecisionAt = this.time + 4 + Math.random() * 6;
          if (!npc.def.isPandaNpc) {
            const dirs: FacingDir[] = ['down', 'left', 'right'];
            npc.dir = dirs[Math.floor(Math.random() * dirs.length)];
          }
        }
      }

      // Chống spam thoại: TỐI ĐA 1 NPC thoại trên màn hình cùng lúc, chỉ hiện gọn 2.6 giây, giãn nhịp 9–17 giây!
      if (npc.bubble && this.time > npc.bubble.until) {
        npc.bubble = null;
        npc.nextTalkAt = this.time + 14 + Math.random() * 12;
      } else if (!npc.bubble && npc.def.phrases.length > 0 && !hasActiveVisibleNpcBubble()) {
        const inView = npc.x >= this.camX + 40 && npc.x <= this.camX + this.viewW - 40;
        const distToPlayer = Math.abs(npc.x - this.playerX);
        const lastGreet = this.npcLastGreetedAt.get(npc.def.id) ?? -99;
        if (inView && distToPlayer < 105 && this.time - lastGreet > 28 && this.time >= this.nextGlobalNpcChatterAt - 4) {
          this.npcLastGreetedAt.set(npc.def.id, this.time);
          this.nextGlobalNpcChatterAt = this.time + 9 + Math.random() * 7;
          if (Math.abs(npc.vx) < 2) {
            npc.dir = this.playerX >= npc.x ? 'right' : 'left';
          }
          const pickIdx = pickNonRepeatingPhraseIdx(npc);
          npc.bubble = { ...npc.def.phrases[pickIdx], until: this.time + 2.6 };
        } else if (inView && this.time >= this.nextGlobalNpcChatterAt && this.time > npc.nextTalkAt) {
          this.nextGlobalNpcChatterAt = this.time + 10 + Math.random() * 8;
          const pickIdx = pickNonRepeatingPhraseIdx(npc);
          npc.phraseIdx = pickIdx + 1;
          npc.bubble = { ...npc.def.phrases[pickIdx], until: this.time + 2.6 };
        }
      }
      if (npc.emote !== 'none' && this.time > npc.emoteUntil) npc.emote = 'none';
    }

    if (migratedRoamerIds.size > 0) {
      this.npcs = this.npcs.filter((n) => !migratedRoamerIds.has(n.def.id));
    }

    // Mô phỏng ngầm các cư dân ở 9 Quận còn lại: khi có người đi qua cổng vào Quận bạn đang đứng, họ xuất hiện thật từ cổng trái/phải!
    if (this.scene.kind === 'street' && this.time >= this.nextCityRoamTick) {
      this.nextCityRoamTick = this.time + 4.5 + Math.random() * 3.5;
      const offSceneRoamers = this.cityRoamers.filter((r) => r.sceneId !== this.scene.id);
      if (offSceneRoamers.length > 0) {
        const mover = offSceneRoamers[Math.floor(Math.random() * offSceneRoamers.length)];
        const fromSc = WORLD_SCENES[mover.sceneId];
        const outGates = fromSc?.portals.filter((p) => p.style === 'gate') ?? [];
        if (outGates.length > 0) {
          const chosenGate = outGates[Math.floor(Math.random() * outGates.length)];
          mover.sceneId = chosenGate.targetScene;
          mover.x = chosenGate.targetX;
          mover.dir = chosenGate.targetX < 1000 ? 'right' : 'left';
          if (mover.sceneId === this.scene.id && !this.npcs.some((n) => n.def.id === mover.def.id)) {
            const isRider = Boolean(mover.def.vehicleId);
            const enterDir: FacingDir = mover.x < this.scene.width / 2 ? 'right' : 'left';
            const enterTargetX =
              enterDir === 'right'
                ? Math.min(this.scene.width - 260, mover.x + 650 + Math.random() * 1400)
                : Math.max(260, mover.x - 650 - Math.random() * 1400);
            const spd = isRider ? 108 + Math.random() * 68 : 34 + Math.random() * 30;
            this.npcs.push({
              def: mover.def,
              avatar: { ...DEFAULT_CHIBI_AVATAR, ...mover.def.avatar },
              x: Math.max(96, Math.min(this.scene.width - 96, mover.x)),
              lane: isRider ? 0.62 : 0.22,
              homeX: mover.x,
              vx: enterDir === 'right' ? spd : -spd,
              dir: enterDir,
              emote: 'none',
              emoteUntil: 0,
              phraseIdx: 0,
              lastPhraseIdx: -1,
              bubble: null,
              nextTalkAt: this.time + 8 + Math.random() * 6,
              ridingPlayer: false,
              wheelAngle: 0,
              pedalAngle: 0,
              aiState: 'move',
              aiActivity: 'stroll',
              aiGatePortal: null,
              aiTargetX: enterTargetX,
              aiTargetLane: isRider ? 0.58 + Math.random() * 0.22 : 0.16 + Math.random() * 0.2,
              aiSpeed: spd,
              aiNextDecisionAt: this.time + 4,
              isCityRoamer: true,
            });
          }
        }
      }
    }

    // Cập nhật vòng gợn sóng click-to-move
    for (let i = this.clickRipples.length - 1; i >= 0; i--) {
      this.clickRipples[i].life += dt;
      if (this.clickRipples[i].life >= this.clickRipples[i].maxLife) {
        this.clickRipples.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'exhaust') {
        // Khói ống xả chibi: giảm tốc ngang mượt, bay nhẹ lên trên và phồng to dần trước khi mờ hẳn
        pt.vx *= Math.pow(0.2, dt);
        pt.vy -= 8 * dt;
        pt.size += (pt.growRate ?? 8) * dt;
      } else {
        pt.vy += 55 * dt;
      }
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
    }

    // Thời tiết động ngoài trời
    if (this.scene.kind === 'street') {
      const w = this.getWeather();
      for (const d of this.weatherDrops) {
        if (w === 'rain') {
          d.y += d.speed * 11 * dt;
          d.x -= d.speed * 2.2 * dt;
          if (d.y > this.viewH) {
            d.y = -18;
            d.x = Math.random() * (this.viewW + 180);
          }
        } else if (w === 'lanterns') {
          // Đèn trời Khổng Minh bay chậm từ dưới lên trời!
          d.y -= d.speed * 0.65 * dt;
          d.x += Math.sin(this.time * 1.1 + d.phase) * 10 * dt;
          if (d.y < -30) {
            d.y = this.floorTopY() + 30 + Math.random() * 60;
            d.x = Math.random() * this.viewW;
          }
        } else if (w === 'snow' || w === 'petals') {
          d.y += d.speed * (w === 'snow' ? 0.9 : 0.72) * dt;
          d.x += Math.sin(this.time * 1.5 + d.phase) * 16 * dt;
          if (d.y > this.viewH) {
            d.y = -12;
            d.x = Math.random() * (this.viewW + 80);
          }
        }
      }
    }

    if (this.time - this.lastHudPush > 0.14) {
      this.pushHud(false);
    }
  }

  private pushHud(force: boolean) {
    if (!force && this.time - this.lastHudPush < 0.12) return;
    this.lastHudPush = this.time;
    const now = new Date();
    const mode = DAY_CYCLE[this.dayModeIdx];
    const period = this.getDayPeriod();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const periodNames: Record<DayPeriod, string> = {
      dawn: 'Bình minh',
      day: 'Ban ngày',
      sunset: 'Hoàng hôn',
      night: 'Ban đêm',
    };
    const clockLabel = mode === 'auto' ? `${hh}:${mm}` : periodNames[period];

    this.cb.onHudUpdate?.({
      mounted: this.mounted,
      allowVehicles: this.scene.allowVehicles,
      hasOwnedVehicle: this.hasOwnedVehicle(),
      vehicleId: this.activeVehicleId,
      speedKmh: Math.round(Math.abs(this.playerVx) * 0.14),
      altitudeM: Math.round(this.playerAlt * 0.25),
      passengerName: this.passengerNpc?.def.name ?? null,
      night: this.isNightLike(),
      dayPeriod: period,
      clockLabel,
      autoClock: mode === 'auto',
      weather: this.getWeather(),
    });
  }

  // ==================== RENDER ====================

  private render() {
    const ctx = this.ctx;
    const renderScale = this.dpr * this.camZoom;
    ctx.save();
    ctx.scale(renderScale, renderScale);

    const period = this.getDayPeriod();
    const weather = this.getWeather();
    const night = period === 'night';

    const artCtx = {
      ctx,
      scene: this.scene,
      viewW: this.viewW,
      viewH: this.viewH,
      camX: this.camX,
      floorTop: this.floorTopY(),
      floorBot: this.floorBotY(),
      time: this.time,
      dayPeriod: period,
      weather,
      night,
      nearId: this.nearby?.id ?? null,
      getVehicleColor: (id: string) => this.getVehicleColor(id),
      houseStyle: this.avatar.houseStyle,
    };

    // Làn 6 (N-035): Cache lớp nền tĩnh (bầu trời, kiến trúc phố / nội thất) ra offscreen canvas
    // chỉ vẽ lại khi đổi cảnh, buổi, khung hình, camZoom, camX hoặc vật thể tương tác gần.
    const camSnap = Math.round(this.camX);
    const cacheKey = `${this.scene.id}|${period}|${this.cssW}x${this.cssH}@${renderScale.toFixed(3)}|${camSnap}|${this.nearby?.id ?? ''}|${this.avatar.houseStyle}|${this.scene.id === 'int_garage' ? JSON.stringify(this.vehicleColors) : ''}`;
    if (typeof document !== 'undefined') {
      if (!this.staticLayerCanvas) {
        this.staticLayerCanvas = document.createElement('canvas');
      }
      const needW = Math.round(this.cssW * this.dpr);
      const needH = Math.round(this.cssH * this.dpr);
      if (this.staticLayerCanvas.width !== needW || this.staticLayerCanvas.height !== needH) {
        this.staticLayerCanvas.width = needW;
        this.staticLayerCanvas.height = needH;
        this.staticLayerKey = '';
      }
      if (this.staticLayerKey !== cacheKey) {
        const sctx = this.staticLayerCanvas.getContext('2d');
        if (sctx) {
          sctx.save();
          sctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
          sctx.clearRect(0, 0, this.viewW, this.viewH);
          const staticArtCtx = { ...artCtx, ctx: sctx, camX: camSnap };
          if (this.scene.kind === 'street') {
            drawRichStreetBackdrop(staticArtCtx);
            drawRichStreetFloor(staticArtCtx);
            drawRichStreetLandmarks(staticArtCtx);
            drawRichStreetPortals(staticArtCtx);
          } else {
            drawRichInteriorRoom(staticArtCtx);
          }
          sctx.restore();
          this.staticLayerKey = cacheKey;
        }
      }
      ctx.drawImage(this.staticLayerCanvas, 0, 0, this.viewW, this.viewH);
    } else {
      if (this.scene.kind === 'street') {
        drawRichStreetBackdrop(artCtx);
        drawRichStreetFloor(artCtx);
        drawRichStreetLandmarks(artCtx);
        drawRichStreetPortals(artCtx);
      } else {
        drawRichInteriorRoom(artCtx);
      }
    }

    // Vẽ vòng gợn sóng click-to-move mượt mà trên mặt đường (dưới chân nhân vật)
    if (this.clickRipples.length > 0) {
      ctx.save();
      for (const rp of this.clickRipples) {
        const sx = rp.x - this.camX;
        if (sx < -40 || sx > this.viewW + 40) continue;
        const p = Math.min(1, rp.life / rp.maxLife);
        const alpha = (1 - p) * (1 - p);
        const outerR = 7 + p * 26;
        const innerR = 3 + p * 14;
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.2 * (1 - p * 0.45);
        ctx.beginPath();
        ctx.ellipse(sx, rp.y, outerR, outerR * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.65;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sx, rp.y, innerR, innerR * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (p < 0.55) {
          const g = 1 - p / 0.55;
          ctx.globalAlpha = g * 0.85;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(sx, rp.y - 4 * g);
          ctx.lineTo(sx + 4 * g, rp.y);
          ctx.lineTo(sx, rp.y + 4 * g);
          ctx.lineTo(sx - 4 * g, rp.y);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Y-Sorting chuẩn cho nhân vật, Pet Bao & NPC
    type YItem = { y: number; draw: () => void };
    const yList: YItem[] = [];

    for (const npc of this.npcs) {
      if (npc.ridingPlayer) continue;
      yList.push({
        y: this.laneToY(npc.lane),
        draw: () => this.drawNpcEntity(ctx, npc, night),
      });
    }

    if (!this.mounted) {
      yList.push({
        y: this.laneToY(this.petLane) - 1,
        draw: () => {
          const psx = this.petX - this.camX;
          const psy = this.laneToY(this.petLane);
          // Bóng đổ tiếp đất elip mờ chuẩn Art Bible (`rgba(20, 15, 30, 0.28)`) dưới chân Pet
          ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
          ctx.beginPath();
          ctx.ellipse(psx, psy + 1.5, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          drawPetBao(ctx, psx, psy, {
            dir: this.petDir,
            species: this.avatar.petSpecies,
            skin: this.avatar.petSkin,
            walking: this.petMoving,
            mood: this.petMoving ? (this.petMood === 'wander' ? 'wander' : 'follow') : this.petMood,
            time: this.time,
            scale: 1.04,
            hideShadow: true,
          });
        },
      });
    }

    yList.push({
      y: this.laneToY(this.playerLane) + 1,
      draw: () => this.drawPlayerEntity(ctx, night),
    });

    yList.sort((a, b) => a.y - b.y);
    for (const it of yList) it.draw();

    this.drawParticles(ctx);

    if (this.scene.kind === 'street') {
      this.drawWeatherLayer(ctx, weather, period);
    }

    // Bóng thoại luôn trên cùng để rõ nét nhất
    this.drawAllSpeechBubbles(ctx);
    this.drawPetSpeechBubble(ctx);
    this.drawNavigationGuideOverlay(ctx);

    if (this.fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(24, 18, 38, ${this.fadeAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    ctx.restore();
  }

  private drawPlayerEntity(ctx: CanvasRenderingContext2D, night: boolean) {
    const sx = this.playerX - this.camX;
    const groundY = this.laneToY(this.playerLane);

    if (this.mounted && this.scene.allowVehicles) {
      const veh = this.getActiveVehicle();
      const faceSign = this.playerDir === 'left' ? -1 : 1;
      const eScale = this.entityScale();
      const separateWheels = hasSeparateVehicleWheels(veh.id);
      const bob =
        veh.controller === 'fly' || veh.controller === 'boat'
          ? Math.sin(this.time * 3.4) * veh.bobAmp
          : Math.abs(this.playerVx) > 14
            ? Math.sin(this.time * 16) * (separateWheels ? 1.45 : veh.bobAmp)
            : Math.sin(this.time * 3.2) * (separateWheels ? 0.65 : 0.8);
      // Khi tách riêng 2 bánh: bánh xe luôn bám cố định mặt đất (groundY - playerAlt), chỉ thân xe + người lái + gấu trúc nhún theo trục Y!
      const rootY = separateWheels ? groundY - this.playerAlt : groundY - this.playerAlt + bob;
      const chassisBobY = separateWheels ? bob : 0;

      const shScale = Math.max(0.35, 1 - this.playerAlt / 260);
      // Lớp 1: Bóng đổ tiếp đất elip mờ dưới gầm toàn bộ phương tiện (`rgba(20, 15, 30, 0.28)`)
      ctx.fillStyle = `rgba(20, 15, 30, ${(0.28 * shScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(sx, groundY + 2, (veh.seats >= 2 ? 54 : 42) * shScale, 9.0 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const speedRatio = this.playerVx / Math.max(1, veh.maxSpeed);
      const vst = {
        time: this.time,
        wheelAngle: this.wheelAngle * faceSign,
        speedRatio,
        boostTimer: this.boostTimer,
        paintColor: this.getVehicleColor(veh.id),
        night,
      };

      ctx.save();
      ctx.translate(sx, rootY);
      // Khóa góc xe tay ga về 0° khi chạy thường để cả 2 bánh bám phẳng mặt đường, không bị bốc đầu hổng bánh trước
      const localTilt =
        veh.tiltAmount === 0
          ? 0
          : computeVehicleLocalTilt(
              this.playerVx,
              veh.maxSpeed,
              faceSign,
              veh.tiltAmount,
              this.boostTimer > 0,
              veh.id === 'xe-may',
            );
      ctx.scale(faceSign * eScale, eScale);
      if (localTilt !== 0) ctx.rotate(localTilt);

      const useRiderSandwich =
        ((veh.id === 'xe-may' || veh.id === 'xe-dap-dien') && veh.riderPose === 'ride_moto') ||
        (veh.id === 'xe-dap' && veh.riderPose === 'ride_bike');

      // Lớp 2 (bám cứng mặt đất — KHÔNG nhún): 2 bánh xe vector chuẩn hình học xoay quanh tâm theo deltaX / radius
      if (separateWheels) {
        drawWorldVehicleWheels(ctx, veh.id, vst);
      }

      // Lớp 3→6 (nhún đồng bộ trục Y): Tay/Chân xa -> Thân xe -> 3 Contact Shadows -> Gấu trúc -> Thân + Đầu + Tay/Chân gần
      ctx.save();
      if (chassisBobY !== 0) ctx.translate(0, chassisBobY);

      if (useRiderSandwich) {
        // Lớp 2b: Tay bên xa (farArm) & Chân bên xa (farLeg) khuất phía sau thân xe
        drawChibiCharacter(ctx, this.avatar, veh.driverSeat.x, veh.driverSeat.y, {
          dir: 'right',
          pose: veh.riderPose,
          walking: veh.riderPose === 'ride_bike' && Math.abs(this.playerVx) > 8,
          pedalAngle: this.wheelAngle * faceSign * 1.15,
          time: this.time,
          emote: this.playerEmote,
          scale: veh.driverSeat.scale,
          hideShadow: true,
          hideShoes: veh.hideShoes,
          hideProp: true,
          renderLayer: 'farLimbs',
        });
      }

      // Lớp 3: Thân xe
      drawWorldVehicleBack(ctx, veh.id, vst);

      // Lớp 4: Contact Shadow (bóng tiếp xúc dưới mông trên yên, dưới giày/bàn đạp, dưới gấu trúc)
      if (useRiderSandwich) {
        drawVehicleContactShadows(ctx, veh.id);
      }

      // Lớp 5: Gấu trúc / Khách ngồi yên sau hoặc giỏ mây trước
      if (this.passengerNpc && veh.passengerSeat) {
        drawChibiCharacter(ctx, this.passengerNpc.avatar, veh.passengerSeat.x, veh.passengerSeat.y, {
          dir: 'right',
          pose: veh.riderPose,
          walking: false,
          time: this.time,
          emote: 'wave',
          scale: veh.passengerSeat.scale,
          hideShadow: true,
          hideShoes: veh.hideShoes,
          hideProp: true,
        });
      } else {
        drawPetBao(ctx, veh.petSeat.x, veh.petSeat.y, {
          dir: 'right',
          species: this.avatar.petSpecies,
          skin: this.avatar.petSkin,
          walking: false,
          time: this.time,
          onCloud: veh.petSeat.onCloud,
          scale: veh.petSeat.scale,
          hideShadow: true,
          syncToVehicle: true,
          tiltRad: veh.id === 'xe-may' ? 0.11 : 0,
        });
      }

      // Lớp 6: Nhân vật chính (Thân nghiêng tự nhiên + Đầu + Chân bên gần + Tay bên gần gập khuỷu bám tay lái)
      drawChibiCharacter(ctx, this.avatar, veh.driverSeat.x, veh.driverSeat.y, {
        dir: 'right',
        pose: veh.riderPose,
        // N-116: Chỉ đạp chân khi đi Xe Đạp (`ride_bike`), KHÔNG bước đi trên không khi cưỡi/bay!
        walking: veh.riderPose === 'ride_bike' && Math.abs(this.playerVx) > 8,
        pedalAngle: this.wheelAngle * faceSign * 1.15,
        time: this.time,
        emote: this.playerEmote,
        scale: veh.driverSeat.scale,
        hideShadow: true,
        hideShoes: veh.hideShoes,
        hideProp: true,
        renderLayer: useRiderSandwich ? 'main' : 'all',
      });

      drawWorldVehicleFront(ctx, veh.id, vst);
      ctx.restore();
      ctx.restore();

      this.drawNameTag(ctx, sx, groundY + 19, `${this.playerRankTitle} · ${this.playerName}`, true);
    } else {
      const walking = Math.abs(this.playerVx) > 8 || Math.abs(this.playerVy) > 0.05;
      const shScale = Math.max(0.45, 1 - this.playerAlt / 220);
      const eScale = this.entityScale();
      ctx.fillStyle = `rgba(20, 15, 30, ${(0.28 * shScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(sx, groundY + 1.5, 20 * shScale, 7 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      drawChibiCharacter(ctx, this.avatar, sx, groundY - this.playerAlt, {
        dir: this.playerDir,
        pose: 'walk',
        walking,
        time: this.time,
        emote: this.playerEmote,
        scale: eScale,
        hideShadow: true,
      });
      this.drawNameTag(ctx, sx, groundY + 20, `${this.playerRankTitle} · ${this.playerName}`, true);
    }
  }

  private drawNpcEntity(ctx: CanvasRenderingContext2D, npc: LiveNpc, night: boolean) {
    const sx = npc.x - this.camX;
    if (sx < -120 || sx > this.viewW + 120) return;
    const gy = this.laneToY(npc.lane);

    if (npc.def.isPandaNpc) {
      const role = npc.def.pandaRole ?? 'classic';
      ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, gy + 1.5, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSpecialPandaNpc(ctx, sx, gy, role, this.time, 1.46);
      this.drawNameTag(ctx, sx, gy + 19, npc.def.name, false);
      return;
    }

    if (npc.def.vehicleId && WORLD_VEHICLE_BY_ID.has(npc.def.vehicleId)) {
      const veh = WORLD_VEHICLE_BY_ID.get(npc.def.vehicleId)!;
      const sign = npc.dir === 'left' ? -1 : 1;
      const isVehicleMoving = Math.abs(npc.vx) > 4;
      const bob = isVehicleMoving ? Math.sin(this.time * 5.2 + npc.homeX) * veh.bobAmp : 0;
      // Bóng đổ tiếp đất dưới gầm xe NPC (`rgba(20, 15, 30, 0.28)`)
      ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, gy + 2, veh.seats >= 2 ? 54 : 38, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const vst = {
        time: this.time,
        wheelAngle: npc.wheelAngle,
        speedRatio: isVehicleMoving ? npc.vx / veh.maxSpeed : 0,
        boostTimer: 0,
        paintColor: veh.defaultColor,
        night,
      };
      ctx.save();
      const eScale = this.entityScale();
      const npcSepWheels = hasSeparateVehicleWheels(veh.id);
      const npcRiderSandwich =
        ((veh.id === 'xe-may' || veh.id === 'xe-dap-dien') && veh.riderPose === 'ride_moto') ||
        (veh.id === 'xe-dap' && veh.riderPose === 'ride_bike');
      ctx.translate(sx, npcSepWheels ? gy - veh.baseHoverY : gy - veh.baseHoverY + bob);
      ctx.scale(sign * eScale, eScale);
      if (npcSepWheels) drawWorldVehicleWheels(ctx, veh.id, vst);
      ctx.save();
      if (npcSepWheels) ctx.translate(0, bob);
      if (npcRiderSandwich) {
        drawChibiCharacter(ctx, npc.avatar, veh.driverSeat.x, veh.driverSeat.y, {
          dir: 'right',
          pose: veh.riderPose,
          walking: veh.riderPose === 'ride_bike' && isVehicleMoving,
          pedalAngle: npc.pedalAngle,
          time: this.time,
          emote: npc.emote,
          scale: veh.driverSeat.scale,
          hideShadow: true,
          hideShoes: veh.hideShoes,
          hideProp: true,
          renderLayer: 'farLimbs',
        });
      }
      drawWorldVehicleBack(ctx, veh.id, vst);
      if (npcRiderSandwich) drawVehicleContactShadows(ctx, veh.id);
      drawChibiCharacter(ctx, npc.avatar, veh.driverSeat.x, veh.driverSeat.y, {
        dir: 'right',
        pose: veh.riderPose,
        walking: veh.riderPose === 'ride_bike' && isVehicleMoving,
        pedalAngle: npc.pedalAngle,
        time: this.time,
        emote: npc.emote,
        scale: veh.driverSeat.scale,
        hideShadow: true,
        hideShoes: veh.hideShoes,
        hideProp: true,
        renderLayer: npcRiderSandwich ? 'main' : 'all',
      });
      drawWorldVehicleFront(ctx, veh.id, vst);
      ctx.restore();
      ctx.restore();
    } else {
      const eScale = this.entityScale();
      ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, gy + 1.5, 19, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();
      drawChibiCharacter(ctx, npc.avatar, sx, gy, {
        dir: npc.dir,
        pose: 'walk',
        walking: Math.abs(npc.vx) > 4,
        time: this.time,
        phase: npc.homeX * 0.01,
        emote: npc.emote,
        scale: eScale,
        hideShadow: true,
      });

      // Vẽ Xe Đẩy Hàng Rong 2D cho Chú Năm Hàng Rong (có mái sọc đỏ-kem, xửng bánh bao bốc khói, đèn lồng & bánh xe quay theo vận tốc!)
      if (npc.def.actionOnTalk === 'open_street_vendor') {
        const cSign = npc.dir === 'left' ? -1 : 1;
        const cartX = sx + cSign * 42 * eScale;
        ctx.save();
        ctx.translate(cartX, gy);
        ctx.scale(cSign * eScale, eScale);
        // Bóng xe hàng rong
        ctx.fillStyle = 'rgba(20, 15, 30, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 30, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tay đẩy nối về phía chú bán hàng
        ctx.strokeStyle = '#4A3228';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, -26);
        ctx.lineTo(-34, -30);
        ctx.stroke();
        // Thân xe gỗ ấm
        ctx.fillStyle = '#B86E3B';
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-24, -34, 48, 24, 5);
        ctx.fill();
        ctx.stroke();
        // Biển nhỏ "HÀNG RONG" phía trước xe
        ctx.fillStyle = '#FFF5DF';
        ctx.fillRect(-18, -29, 36, 13);
        ctx.strokeRect(-18, -29, 36, 13);
        ctx.fillStyle = '#C5314E';
        ctx.font = '900 7.5px "Baloo 2", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ĂN VẶT', 0, -20);
        // Xửng tre bánh bao + hũ kẹo hồ lô trên mặt xe
        ctx.fillStyle = '#E6B87A';
        ctx.fillRect(-16, -44, 18, 10);
        ctx.strokeRect(-16, -44, 18, 10);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(10, -40, 3.2, 0, Math.PI * 2);
        ctx.arc(15, -42, 3.2, 0, Math.PI * 2);
        ctx.fill();
        // Khói nhẹ từ xửng bánh bao
        const steamOff = (this.time * 16) % 10;
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-9, -46 - steamOff * 0.4);
        ctx.quadraticCurveTo(-5, -52 - steamOff * 0.4, -10, -56 - steamOff * 0.4);
        ctx.stroke();
        // 2 cột chống & mái che sọc đỏ-kem
        ctx.strokeStyle = '#5C3A28';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-21, -34);
        ctx.lineTo(-21, -64);
        ctx.moveTo(21, -34);
        ctx.lineTo(21, -64);
        ctx.stroke();
        for (let s = 0; s < 5; s++) {
          ctx.fillStyle = s % 2 === 0 ? '#E63946' : '#FFFDF5';
          ctx.fillRect(-27 + s * 10.8, -72, 10.8, 11);
        }
        ctx.strokeStyle = ART_INK;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-27, -72, 54, 11);
        // Đèn lồng nhỏ treo góc mái
        ctx.fillStyle = '#FF6B4A';
        ctx.beginPath();
        ctx.ellipse(24, -55, 4.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 2 bánh xe gỗ quay theo npc.wheelAngle (đứng yên = đứng im!)
        for (const wx of [-14, 14]) {
          ctx.save();
          ctx.translate(wx, -7);
          ctx.rotate(npc.wheelAngle * cSign);
          ctx.fillStyle = '#4A3528';
          ctx.strokeStyle = ART_INK;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#E5C392';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(6, 0);
          ctx.moveTo(0, -6);
          ctx.lineTo(0, 6);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    this.drawNameTag(ctx, sx, gy + 20, `${npc.def.name} · ${npc.def.streak}d`, false);

    // Huy hiệu Nhiệm vụ `!` (chưa nhận) / `?` (sẵn sàng trả thưởng) — nâng cao hẳn trên đỉnh đầu, KHÔNG BAO GIỜ đè mặt (kể cả khi ngồi xe!)
    const qInfo = getNpcQuestStatus(npc.def.id);
    if (qInfo && (qInfo.status === 'available' || qInfo.status === 'ready')) {
      const bobQ = Math.sin(this.time * 5.2) * 3.5;
      const badgeLift = npc.def.vehicleId ? 152 : 118;
      const qy = gy - badgeLift + bobQ;
      ctx.save();
      ctx.fillStyle = qInfo.status === 'ready' ? '#15B89A' : '#FFD046';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, qy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = qInfo.status === 'ready' ? '#FFFFFF' : '#3B2A2E';
      ctx.font = '900 14px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(qInfo.status === 'ready' ? '?' : '!', sx, qy + 5);
      ctx.restore();
    }
  }

  private drawWeatherLayer(ctx: CanvasRenderingContext2D, weather: WeatherKind, period: DayPeriod) {
    if (weather === 'clear') return;
    ctx.save();

    if (weather === 'rain') {
      // Màn phủ mát nhẹ + hạt mưa rơi xiên + vòng nước bắn lăn tăn trên mặt đường!
      ctx.fillStyle = period === 'night' ? 'rgba(20, 35, 65, 0.14)' : 'rgba(130, 165, 200, 0.10)';
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.strokeStyle = period === 'night' ? 'rgba(180, 225, 255, 0.45)' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.6;
      const roadTop = this.floorTopY() + 24;
      for (const d of this.weatherDrops) {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 4, d.y + 15);
        ctx.stroke();
        if (d.y > roadTop && d.y < this.floorBotY() && Math.sin(this.time * 12 + d.phase) > 0.75) {
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, 6, 2, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      for (const d of this.weatherDrops) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === 'lanterns') {
      // Đèn trời Khổng Minh phát sáng bay lên bầu trời cực lung linh (không tạo radialGradient mỗi frame!)
      for (let i = 0; i < 14; i++) {
        const d = this.weatherDrops[i];
        ctx.fillStyle = 'rgba(255, 190, 90, 0.16)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 220, 125, 0.34)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FF9F43';
        ctx.strokeStyle = '#B84A24';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(d.x - 6, d.y - 9, 12, 15, [6, 6, 3, 3]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF5B8';
        ctx.beginPath();
        ctx.arc(d.x, d.y + 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === 'petals') {
      if (period === 'night') {
        // Đom đóm đêm lung linh phát sáng mềm gần hàng cây & vỉa hè (KHÔNG còn vẽ mảnh bầu dục vàng xỉn!)
        for (let i = 0; i < 16; i++) {
          const d = this.weatherDrops[i];
          const fx = (d.x + Math.sin(this.time * 0.9 + d.phase) * 28 + this.viewW) % this.viewW;
          const fy = this.floorTopY() - 120 + ((d.y * 0.45 + Math.cos(this.time * 1.2 + d.phase) * 18) % 210);
          const pulse = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 2.6 + d.phase));
          ctx.fillStyle = `rgba(195, 255, 140, ${(0.22 * pulse).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 245, 165, ${(0.52 * pulse).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 255, 224, ${(0.95 * pulse).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = this.scene.id === 'street_lakeside' ? '#8CE8BC' : '#FF9EBB';
        ctx.globalAlpha = 0.68;
        for (let i = 0; i < 18; i++) {
          const d = this.weatherDrops[i];
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r * 0.95, d.r * 0.48, this.time + d.phase, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  private drawAllSpeechBubbles(ctx: CanvasRenderingContext2D) {
    this.bubbleSpeakerHitboxes = [];
    for (const npc of this.npcs) {
      if (!npc.bubble) continue;
      const sx = (npc.ridingPlayer ? this.playerX - 38 : npc.x) - this.camX;
      if (sx < -60 || sx > this.viewW + 60) continue;
      const bubbleLift = npc.ridingPlayer ? this.playerAlt + 152 : npc.def.vehicleId ? 156 : 122;
      const sy = this.laneToY(npc.ridingPlayer ? this.playerLane : npc.lane) - bubbleLift;
      this.drawSpeechBubble(ctx, sx, sy, npc.bubble);
    }

    if (this.playerBubble) {
      const sx = this.playerX - this.camX;
      const extraTop = this.mounted
        ? this.activeVehicleId === 'khinh-khi-cau'
          ? 204
          : 158
        : 126;
      const sy = this.laneToY(this.playerLane) - this.playerAlt - extraTop;
      this.drawSpeechBubble(ctx, sx, sy, this.playerBubble);
    }
  }

  private drawNameTag(ctx: CanvasRenderingContext2D, sx: number, sy: number, text: string, isSelf: boolean) {
    ctx.save();
    ctx.font = '800 11.5px "Baloo 2", sans-serif';
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = isSelf ? 'rgba(238, 82, 112, 0.94)' : 'rgba(255, 251, 243, 0.94)';
    ctx.beginPath();
    ctx.roundRect(sx - w / 2, sy - 11, w, 19, 999);
    ctx.fill();
    ctx.fillStyle = isSelf ? '#FFFFFF' : ART_INK;
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, sy + 2);
    ctx.restore();
  }

  private wrapBubbleText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxW: number,
    splitByWord: boolean,
  ): string[] {
    if (!text) return [];
    if (ctx.measureText(text).width <= maxW) return [text];

    const tokens = splitByWord ? text.split(/\s+/) : Array.from(text);
    const lines: string[] = [];
    let current = '';

    for (const tok of tokens) {
      const next = current ? (splitByWord ? `${current} ${tok}` : `${current}${tok}`) : tok;
      if (ctx.measureText(next).width <= maxW || !current) {
        current = next;
      } else {
        lines.push(current);
        current = tok;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  private drawSpeechBubble(ctx: CanvasRenderingContext2D, sx: number, sy: number, b: WorldSpeechBubble) {
    ctx.save();
    // LUẬT NGÔN NGỮ THEO KHU (Phần A mục 1): ngoài Khu Người Hoa & Trường Học Tiếng Trung → 100% bong bóng THUẦN TIẾNG VIỆT!
    const zoneAllowsZh = isChineseEnvScene(this.scene.id);
    const primaryText = zoneAllowsZh && b.zh.trim() ? b.zh : b.vi.trim() || b.zh.trim();
    if (!primaryText) {
      ctx.restore();
      return;
    }
    const hasHanzi = zoneAllowsZh && /[\u4e00-\u9fff]/.test(primaryText);
    const displayPy = !hasHanzi ? '' : resolveDisplayPinyin(primaryText, b.py);
    const maxContentW = Math.min(296, Math.max(200, this.viewW - 56));
    const zhFont = hasHanzi
      ? '700 13.5px "Noto Sans SC", "Microsoft YaHei", sans-serif'
      : '700 13px "Segoe UI", "Noto Sans", Arial, sans-serif';
    // BẮT BUỘC dùng hệ font Latin chuẩn đầy đủ dấu thanh Pinyin (ā ē ī ō ū ǎ ě ǐ ǒ ǔ) — TUYỆT ĐỐI KHÔNG dùng "Baloo 2"!
    const pyFont = '600 11.5px "Segoe UI", "Noto Sans", "Helvetica Neue", Arial, sans-serif';

    ctx.font = zhFont;
    const zhLines = this.wrapBubbleText(ctx, primaryText, maxContentW, !hasHanzi);
    const zhMaxW = Math.max(0, ...zhLines.map((ln) => ctx.measureText(ln).width));

    ctx.font = pyFont;
    const pyLines = displayPy ? this.wrapBubbleText(ctx, displayPy, maxContentW, true) : [];
    const pyMaxW = Math.max(0, ...pyLines.map((ln) => ctx.measureText(ln).width));

    const padX = 14;
    const padY = 9;
    const zhLineH = 18;
    const pyLineH = 15;
    const speakerPad = hasHanzi ? 28 : 0;
    const boxW = Math.min(maxContentW + padX * 2 + speakerPad, Math.max(102, Math.max(zhMaxW, pyMaxW) + padX * 2 + speakerPad));
    const boxH = padY * 2 + zhLines.length * zhLineH + (pyLines.length > 0 ? 3 + pyLines.length * pyLineH : 0);
    // BẮT BUỘC gắn ô thoại theo tọa độ nhân vật `sx` (KHÔNG kẹp vào mép màn hình để tránh ô thoại trượt bỏ rơi NPC!)
    if (sx + boxW / 2 < -8 || sx - boxW / 2 > this.viewW + 8) {
      ctx.restore();
      return;
    }
    const cx = sx;
    const topY = Math.max(60, sy - boxH);

    // Bong bóng thoại chuẩn Art Bible V4: nền kem `#FFFDF7`, viền gỗ `#5C4033`, đuôi nhọn chỉ đúng nhân vật
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = '#5C4033';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(20, 15, 30, 0.18)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, topY, boxW, boxH, 13);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();

    // Đuôi nhọn đồng màu + viền `#5C4033`
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.moveTo(cx - 6, topY + boxH - 1);
    ctx.lineTo(cx + 6, topY + boxH - 1);
    ctx.lineTo(cx, topY + boxH + 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5C4033';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 6, topY + boxH);
    ctx.lineTo(cx, topY + boxH + 7);
    ctx.lineTo(cx + 6, topY + boxH);
    ctx.stroke();

    const textCx = cx - speakerPad * 0.45;
    ctx.textAlign = 'center';
    let curY = topY + padY + 13;
    ctx.fillStyle = '#352832';
    ctx.font = zhFont;
    for (const ln of zhLines) {
      ctx.fillText(ln, textCx, curY);
      curY += zhLineH;
    }

    if (pyLines.length > 0) {
      curY += 1;
      ctx.fillStyle = '#0D826C';
      ctx.font = pyFont;
      for (const ln of pyLines) {
        ctx.fillText(ln, textCx, curY);
        curY += pyLineH;
      }
    }

    // Thêm nút icon loa nhỏ bấm nghe phát âm tiếng Trung (TTS) khi bóng thoại chứa Hán tự
    if (hasHanzi) {
      const spX = cx + boxW / 2 - 16;
      const spY = topY + boxH / 2;
      ctx.fillStyle = '#10B981';
      ctx.strokeStyle = '#352832';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(spX, spY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Biểu tượng loa vector trắng
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(spX - 4.5, spY - 2.2);
      ctx.lineTo(spX - 1.8, spY - 2.2);
      ctx.lineTo(spX + 1.4, spY - 4.8);
      ctx.lineTo(spX + 1.4, spY + 4.8);
      ctx.lineTo(spX - 1.8, spY + 2.2);
      ctx.lineTo(spX - 4.5, spY + 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(spX + 1.8, spY, 3.2, -0.7, 0.7);
      ctx.stroke();
      this.bubbleSpeakerHitboxes.push({ x: spX, y: spY, r: 12, zh: primaryText });
    }
    ctx.restore();
  }

  private drawPetSpeechBubble(ctx: CanvasRenderingContext2D) {
    if (!this.petBubble || this.time > this.petBubble.until) {
      this.petBubble = null;
      return;
    }
    const sx = (this.mounted ? this.playerX : this.petX) - this.camX;
    const sy = this.laneToY(this.mounted ? this.playerLane : this.petLane) - (this.mounted ? 118 : 66);
    if (sx < -80 || sx > this.viewW + 80) return;
    const text = this.petBubble.text;
    ctx.save();
    ctx.font = '700 11.5px "Baloo 2", "Segoe UI", sans-serif';
    const tw = Math.min(220, ctx.measureText(text).width);
    const boxW = Math.max(76, tw + 20);
    const boxH = 26;
    const topY = Math.max(54, sy - boxH);
    ctx.fillStyle = '#FFF9EB';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(sx - boxW / 2, topY, boxW, boxH, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5C4033';
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, topY + 16.5, boxW - 14);
    ctx.restore();
  }

  private drawNavigationGuideOverlay(ctx: CanvasRenderingContext2D) {
    if (!this.navWaypoint) return;
    const guide = computeNavigationGuide(this.scene.id, this.playerX, this.navWaypoint);
    if (!guide) return;

    if (guide.sameScene && guide.direction === 'arrived') {
      const targetName = this.navWaypoint.labelVi;
      this.autoWalkActive = false;
      this.navWaypoint = null;
      this.moveTarget = null;
      this.spawnBurst(this.playerX, this.laneToY(this.playerLane) - 52, '#10B981', 'star', 18);
      this.sayPlayer({ zh: '', py: '', vi: `Đã tới ${targetName}!` });
      return;
    }

    const isAuto = this.autoWalkActive;
    const accentMain = isAuto ? '#10B981' : '#F59E0B';
    const accentSoft = isAuto ? 'rgba(16, 185, 129, 0.28)' : 'rgba(245, 158, 11, 0.28)';
    const accentGlow = isAuto ? 'rgba(16, 185, 129, 0.72)' : 'rgba(245, 158, 11, 0.78)';
    const bob = Math.sin(this.time * 5.5) * 4.5;
    const targetWorldX = guide.sameScene ? this.navWaypoint.x : guide.nextPortalX;

    ctx.save();

    // 1. Vạch mũi tên GPS phát sáng chạy lướt trên mặt đất từ chân nhân vật về phía đích / cổng tiếp theo
    if (typeof targetWorldX === 'number') {
      const dirSign = targetWorldX >= this.playerX ? 1 : -1;
      const distPx = Math.abs(targetWorldX - this.playerX);
      const trailY = this.laneToY(this.playerLane) + 2;
      const startOff = 42;
      const maxSpan = Math.min(distPx - 28, 320);
      const step = 38;
      const phase = (this.time * 105) % step;

      if (maxSpan > 26) {
        // Dải ánh sáng nền mảnh trên mặt đường
        const p1 = this.playerX - this.camX + dirSign * startOff;
        const p2 = this.playerX - this.camX + dirSign * (startOff + maxSpan);
        const lineGrad = ctx.createLinearGradient(p1, trailY, p2, trailY);
        lineGrad.addColorStop(0, accentSoft);
        lineGrad.addColorStop(0.65, accentGlow);
        lineGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1, trailY);
        ctx.lineTo(p2, trailY);
        ctx.stroke();

        // Các đầu mũi tên chevron (» » ») trượt dọc đường hướng về đích
        for (let d = startOff + phase; d < startOff + maxSpan; d += step) {
          const cx = this.playerX - this.camX + dirSign * d;
          if (cx < -30 || cx > this.viewW + 30) continue;
          const fade = Math.max(0.18, 1 - (d - startOff) / (maxSpan + 24));
          ctx.globalAlpha = fade;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 4.4;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - dirSign * 7, trailY - 6.5);
          ctx.lineTo(cx + dirSign * 4, trailY);
          ctx.lineTo(cx - dirSign * 7, trailY + 6.5);
          ctx.stroke();

          ctx.strokeStyle = accentMain;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(cx - dirSign * 7, trailY - 6.5);
          ctx.lineTo(cx + dirSign * 4, trailY);
          ctx.lineTo(cx - dirSign * 7, trailY + 6.5);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 2. Cột sáng & ghim chỉ mục tiêu tại đúng cửa/cổng/đích đến khi lọt vào khung camera
      const wx = targetWorldX - this.camX;
      if (wx >= -48 && wx <= this.viewW + 48) {
        const groundY = this.floorTopY() + 24;
        const beamGrad = ctx.createLinearGradient(wx, groundY - 138, wx, groundY);
        beamGrad.addColorStop(0, 'rgba(255,255,255,0)');
        beamGrad.addColorStop(1, accentSoft);
        ctx.fillStyle = beamGrad;
        ctx.fillRect(wx - 20, groundY - 138, 40, 138);

        // Vòng tròn sáng dưới đất
        const ringR = 16 + Math.sin(this.time * 6) * 4;
        ctx.strokeStyle = accentMain;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(wx, groundY, ringR, ringR * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Ghim hình thoi/mũi tên lơ lửng chỉ xuống mục tiêu
        ctx.fillStyle = accentMain;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(wx, groundY - 22 + bob);
        ctx.lineTo(wx - 12, groundY - 40 + bob);
        ctx.lineTo(wx, groundY - 50 + bob);
        ctx.lineTo(wx + 12, groundY - 40 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x - this.camX, p.y);
      ctx.fillStyle = p.color;
      if (p.kind === 'exhaust') {
        const progress = Math.min(1, p.life / Math.max(0.05, p.maxLife));
        const fade = Math.pow(Math.max(0, 1 - progress), 1.35) * (p.alpha ?? 0.6);
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fade * 0.55;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-p.size * 0.2, -p.size * 0.2, p.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'heart') {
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
}
