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
  bubble: WorldSpeechBubble | null;
  nextTalkAt: number;
  ridingPlayer: boolean;
}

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
  private playerLane = 0.56;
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

  // Pet Bao follower
  private petX = 590;
  private petLane = 0.56;
  private petDir: FacingDir = 'right';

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
  private particles: Particle[] = [];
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
      // N-019: Cooldown 2,5 giây cho boost (không còn spam Space tăng tốc vĩnh viễn)
      if (this.time < this.boostCooldownUntil) return;
      const veh = this.getActiveVehicle();
      this.boostTimer = 0.75;
      this.boostCooldownUntil = this.time + 2.5;
      if (veh.controller === 'fly') {
        this.playerAlt = Math.min(this.maxFlyAltitude(), this.playerAlt + 24);
      } else {
        const sign = this.playerDir === 'left' ? -1 : 1;
        this.playerVx += sign * 155;
      }
      this.sayPlayer(veh.actionBubble);
      this.spawnBurst(
        this.playerX - (this.playerDir === 'left' ? -30 : 30),
        this.laneToY(this.playerLane) - this.playerAlt - 22,
        this.getVehicleColor(veh.id),
        veh.id === 'xe-may' ? 'heart' : 'star',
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
    this.passengerNpc.lane = this.playerLane;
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
    const def = WORLD_SCENES[sceneId];
    this.scene = def;
    this.sceneBounds = getSceneWalkableBounds(def);
    this.sceneColliders = buildSceneColliders(def);
    this.playerX = Math.max(this.sceneBounds.minX + 20, Math.min(this.sceneBounds.maxX - 20, spawnX));
    this.playerLane =
      def.kind === 'interior'
        ? Math.max(this.sceneBounds.minLane + 0.28, 0.56)
        : keepMount && this.mounted
          ? 0.68
          : 0.30;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerAlt = 0;
    this.playerAltVel = 0;
    this.petX = Math.max(this.sceneBounds.minX, this.playerX - 46);
    this.petLane = this.playerLane;
    this.passengerNpc = null;

    if (!def.allowVehicles || !keepMount || !this.hasOwnedVehicle(this.activeVehicleId)) {
      this.mounted = false;
    } else if (this.mounted) {
      const veh = this.getActiveVehicle();
      this.playerAlt = veh.baseHoverY;
    }

    // A5 & Responsive Camera: Căn giữa phòng nhỏ hoặc clamp chặt trong [0, mapWidth - viewportWorldWidth]
    this.camX = clampCameraX(this.playerX - this.viewW * 0.45, def.width, this.viewW);
    this.particles = [];
    this.nearby = null;

    this.npcs = def.npcs.map((n, i) => ({
      def: n,
      avatar: { ...DEFAULT_CHIBI_AVATAR, ...n.avatar },
      x: n.x,
      lane: n.lane,
      homeX: n.x,
      vx: n.walkSpeed,
      dir: n.walkSpeed >= 0 ? 'right' : 'left',
      emote: 'none',
      emoteUntil: 0,
      phraseIdx: 0,
      bubble: null,
      nextTalkAt: this.time + 1.5 + i * 2.2,
      ridingPlayer: false,
    }));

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
    if (rawX < 180 && rawY > this.cssH - 185) return;
    if (rawX > this.cssW - 200 && rawY > this.cssH - 185) return;
    const wx = sx + this.camX;
    const topY = this.floorTopY();
    const botY = this.floorBotY();

    // 1. Click trúng NPC
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const npc = this.npcs[i];
      if (npc.ridingPlayer) continue;
      const ny = this.laneToY(npc.lane);
      if (Math.abs(wx - npc.x) < 40 && sy >= ny - 95 && sy <= ny + 14) {
        this.cb.onNpcClick?.(npc, sx, sy);
        return;
      }
    }

    // 2. Click trúng Trạm tương tác (bắt buộc lại sát trạm mới mở, đứng xa thì tự chạy lại gần trước!)
    for (const st of this.scene.stations) {
      const syPos = this.laneToY(st.yLane);
      if (Math.abs(wx - st.x) < 70 && sy >= syPos - 115 && sy <= syPos + 30) {
        const trigger = () => this.cb.onStationTrigger?.(st.action, st);
        const closeEnough =
          Math.abs(this.playerX - st.x) < 76 &&
          Math.abs(this.playerLane - st.yLane) < 0.22 &&
          this.playerAlt < 55;
        if (closeEnough) {
          trigger();
        } else {
          this.moveTarget = {
            x: st.x,
            lane: Math.max(0.12, Math.min(0.86, st.yLane + 0.08)),
            onArrive: trigger,
          };
        }
        return;
      }
    }

    // 3. Click trúng Cổng chuyển khu hoặc Cửa "Vào" / "Ra phố" (PHẢI đứng sát cửa; đứng xa thì chạy lại thảm cửa rồi mới ra/vào!)
    for (const p of this.scene.portals) {
      if (Math.abs(wx - p.x) < Math.max(62, p.width * 0.46) && sy >= topY - 175 && sy <= topY + 42) {
        const trigger = () => this.transitionTo(p.targetScene, p.targetX, p.style === 'gate' && this.mounted);
        if (p.style === 'gate') {
          if (Math.abs(this.playerX - p.x) < 62) {
            trigger();
          } else {
            this.moveTarget = {
              x: p.x,
              lane: Math.max(0.24, Math.min(0.76, this.playerLane)),
              onArrive: trigger,
            };
          }
        } else {
          const atDoorMat =
            Math.abs(this.playerX - p.x) < 58 &&
            this.playerLane <= this.sceneBounds.minLane + 0.08 &&
            this.playerAlt < 50;
          if (atDoorMat) {
            trigger();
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
    this.spawnBurst(wx, sy, '#1AA3E8', 'dot', 4);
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
      const maxSpd = veh.maxSpeed * (this.boostTimer > 0 ? 1.32 : 1);
      if (Math.abs(ix) > 0.05) {
        this.playerVx += ix * veh.accel * dt;
        this.playerDir = ix > 0 ? 'right' : 'left';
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
    const petSideOffset =
      this.playerDir === 'left' || this.playerDir === 'down' ? 46 : -46;
    const desiredPetX = this.playerX + petSideOffset;
    const desiredPetLane = Math.min(0.94, this.playerLane + 0.03);
    const pdx = desiredPetX - this.petX;
    const pdl = desiredPetLane - this.petLane;
    if (Math.abs(pdx) > 3) {
      this.petX += pdx * Math.min(1, 5.2 * dt);
      this.petDir = pdx > 0 ? 'right' : 'left';
    } else {
      this.petDir = this.playerDir === 'up' ? 'up' : 'down';
    }
    this.petLane += pdl * Math.min(1, 5.2 * dt);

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

    // NPCs (B2 trigger tự chào khi tới gần + B4 cư dân đi 2 trục 4 hướng)
    for (const npc of this.npcs) {
      if (npc.ridingPlayer) {
        npc.x = this.playerX;
        npc.lane = this.playerLane;
        npc.dir = this.playerDir;
        if (npc.bubble && this.time > npc.bubble.until) npc.bubble = null;
        continue;
      }
      if (npc.vx !== 0) {
        npc.x += npc.vx * dt;
        // B4: Cư dân đi tự do 2 trục (nhẹ nhàng chuyển làn trên vỉa hè & quay hướng trước/sau khi dừng ngắm)
        const targetLane = 0.18 + 0.16 * (0.5 + 0.5 * Math.sin(this.time * 0.45 + npc.homeX * 0.01));
        if (!npc.def.vehicleId && this.scene.kind === 'street') {
          npc.lane += (targetLane - npc.lane) * Math.min(1, 0.8 * dt);
        }
        if (npc.x > npc.homeX + npc.def.walkRange) {
          npc.vx = -Math.abs(npc.vx);
          npc.dir = 'left';
        } else if (npc.x < npc.homeX - npc.def.walkRange) {
          npc.vx = Math.abs(npc.vx);
          npc.dir = 'right';
        }
      }
      // B2: Trigger khoảng cách — khi người chơi bước lại gần ≤115px, NPC quay mặt & chào bằng câu ngẫu nhiên
      const distToPlayer = Math.abs(npc.x - this.playerX);
      const lastGreet = this.npcLastGreetedAt.get(npc.def.id) ?? -99;
      if (distToPlayer < 115 && this.time - lastGreet > 18 && npc.def.phrases.length > 0) {
        this.npcLastGreetedAt.set(npc.def.id, this.time);
        npc.dir = this.playerX >= npc.x ? 'right' : 'left';
        const pickIdx = Math.floor(Math.random() * npc.def.phrases.length);
        npc.bubble = { ...npc.def.phrases[pickIdx], until: this.time + 4.2 };
      } else if (npc.bubble && this.time > npc.bubble.until) {
        npc.bubble = null;
        npc.nextTalkAt = this.time + 5 + Math.random() * 5;
      } else if (!npc.bubble && this.time > npc.nextTalkAt && npc.def.phrases.length > 0) {
        // B2: Luân phiên ngẫu nhiên câu thoại thay vì chỉ lặp cứng câu 1
        const pickIdx = npc.def.phrases.length > 1
          ? Math.floor(Math.random() * npc.def.phrases.length)
          : 0;
        npc.phraseIdx = pickIdx + 1;
        npc.bubble = { ...npc.def.phrases[pickIdx], until: this.time + 4.5 };
      }
      if (npc.emote !== 'none' && this.time > npc.emoteUntil) npc.emote = 'none';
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
          const petWalking = Math.abs(this.petX - this.playerX) > 54;
          // Bóng đổ tiếp đất elip mờ chuẩn Art Bible (`rgba(20, 15, 30, 0.28)`) dưới chân Pet
          ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
          ctx.beginPath();
          ctx.ellipse(psx, psy + 1.5, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          drawPetBao(ctx, psx, psy, {
            dir: this.petDir,
            species: this.avatar.petSpecies,
            skin: this.avatar.petSkin,
            walking: petWalking,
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
      const bob = Math.sin(this.time * 3.5 + npc.homeX) * veh.bobAmp;
      // Bóng đổ tiếp đất dưới gầm xe NPC (`rgba(20, 15, 30, 0.28)`)
      ctx.fillStyle = 'rgba(20, 15, 30, 0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, gy + 2, veh.seats >= 2 ? 54 : 38, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const vst = {
        time: this.time,
        wheelAngle: this.time * 5 * sign,
        speedRatio: npc.vx / veh.maxSpeed,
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
          walking: veh.riderPose === 'ride_bike' && Math.abs(npc.vx) > 4,
          pedalAngle: this.time * 6.5,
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
        walking: veh.riderPose === 'ride_bike' && Math.abs(npc.vx) > 4,
        pedalAngle: this.time * 6.5,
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
    }

    this.drawNameTag(ctx, sx, gy + 20, `${npc.def.name} · ${npc.def.streak}d`, false);

    // Huy hiệu Nhiệm vụ `!` (chưa nhận) / `?` (sẵn sàng trả thưởng) nhấp nháy nổi bật trên đầu NPC
    const qInfo = getNpcQuestStatus(npc.def.id);
    if (qInfo && (qInfo.status === 'available' || qInfo.status === 'ready')) {
      const bobQ = Math.sin(this.time * 5.2) * 3.5;
      const qy = gy - 104 + bobQ;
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
      const sy =
        this.laneToY(npc.ridingPlayer ? this.playerLane : npc.lane) - (npc.ridingPlayer ? this.playerAlt + 128 : 96);
      this.drawSpeechBubble(ctx, sx, sy, npc.bubble);
    }

    if (this.playerBubble) {
      const sx = this.playerX - this.camX;
      const extraTop = this.mounted && this.activeVehicleId === 'khinh-khi-cau' ? 196 : 102;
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
