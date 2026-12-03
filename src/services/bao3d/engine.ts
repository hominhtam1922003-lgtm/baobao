import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BaoMood } from '../../components/BaoMascot';
import type { BaoWardrobe, WardrobeSlot } from '../db';
import { getShopItem, POSE_ITEM_TO_POSE } from '../shopCatalog';
import { loadCharacterGlb, loadModularGlb } from './assetLoader';
import { MASTER_BAO_GLB_PATH } from './probeGlb';
import { buildProceduralClayBao } from './baoRig';
import { getBao3DSpec } from './catalog3d';
import { applyChromaToObject, disposeObject3D, setLoadedTextureAnisotropy } from './clayMaterial';
import { Bao3DEffects } from './effects';
import {
  bindSkinnedOutfitToMaster,
  buildGlbBaoRig,
  extractNamedChildPair,
  hasSkinnedMeshInTree,
  normalizeMountedGlbItem,
  type BaoGlbRigHandle,
} from './glbRig';
import {
  BAO_POSE_PRESETS,
  BaoPoseController,
  classifyPropAnimStyle,
  type BaoReactionKind,
} from './poseController';
import { buildProceduralItem, buildProceduralOutfitSleeves } from './proceduralItems';
import type {
  Bao3DReadyInfo,
  BaoInteractivePose,
  BaoPoseOverride,
  BaoRarityFxKind,
  Bao3DRigHandles,
  Bao3DStageOptions,
  BaoSocketName,
  BaoStageSourceMode,
  BaoTapEvent,
  BaoTapZone,
} from './types';

interface BgTheme {
  css: string;
  imagePath?: string;
  overlayCss?: string;
  keyColor: number;
  fillColor: number;
  hemiSky: number;
  hemiGround: number;
}

const BG_THEMES: Record<string, BgTheme> = {
  default: {
    css: 'linear-gradient(160deg,#FFF3D6 0%,#D9F6EF 100%)',
    keyColor: 0xfff8ec,
    fillColor: 0xe6f7ff,
    hemiSky: 0xfffbf2,
    hemiGround: 0xdff2ea,
  },
  'bamboo-grove': {
    css: 'linear-gradient(160deg,#C8EFC8 0%,#95D5B2 52%,#FFF6DB 100%)',
    keyColor: 0xf4ffe8,
    fillColor: 0xb7e4c7,
    hemiSky: 0xe8fff0,
    hemiGround: 0x95d5b2,
  },
  'boba-cafe': {
    css: 'linear-gradient(160deg,#FFDCE6 0%,#FFE8D6 55%,#FFF4DE 100%)',
    keyColor: 0xfff0df,
    fillColor: 0xffd6e0,
    hemiSky: 0xfff5f0,
    hemiGround: 0xf7d6bf,
  },
  'lantern-street': {
    css: 'linear-gradient(160deg,#3C1B33 0%,#8A2945 50%,#F4A261 100%)',
    keyColor: 0xffcb8c,
    fillColor: 0xff8fab,
    hemiSky: 0xffb5a7,
    hemiGround: 0x4a2038,
  },
  'starry-night': {
    css: 'linear-gradient(160deg,#162040 0%,#2B3A67 55%,#4C5F9E 100%)',
    imagePath: 'items/art-starry-night.webp',
    overlayCss: 'linear-gradient(180deg, rgba(22,32,64,0.22) 0%, rgba(43,58,103,0.16) 100%)',
    keyColor: 0xe0f2ff,
    fillColor: 0x93c5fd,
    hemiSky: 0x9ec5fe,
    hemiGround: 0x1e294d,
  },
  'west-lake-bg': {
    css: 'linear-gradient(160deg,#D8F3F5 0%,#FFE8EE 60%,#FFF5DB 100%)',
    imagePath: 'items/art-west-lake-bg.webp',
    overlayCss: 'linear-gradient(180deg, rgba(216,243,245,0.14) 0%, rgba(255,245,219,0.2) 100%)',
    keyColor: 0xfff3eb,
    fillColor: 0xc8f0f4,
    hemiSky: 0xfff6f9,
    hemiGround: 0xcdeae5,
  },
  'great-wall-bg': {
    css: 'linear-gradient(160deg,#CDEAC0 0%,#A8DADC 52%,#FFF3D6 100%)',
    imagePath: 'items/art-great-wall-bg.webp',
    overlayCss: 'linear-gradient(180deg, rgba(205,234,192,0.14) 0%, rgba(255,243,214,0.2) 100%)',
    keyColor: 0xfff6e5,
    fillColor: 0xbfe6e8,
    hemiSky: 0xf4fff8,
    hemiGround: 0x9bc5a2,
  },
  'forbidden-city-bg': {
    css: 'linear-gradient(160deg,#7F1D1D 0%,#C1121F 50%,#FFC531 100%)',
    imagePath: 'items/art-forbidden-city-bg.webp',
    overlayCss: 'linear-gradient(180deg, rgba(127,29,29,0.18) 0%, rgba(255,197,49,0.14) 100%)',
    keyColor: 0xffdf99,
    fillColor: 0xffb3a7,
    hemiSky: 0xffe4b5,
    hemiGround: 0x6b1d24,
  },
};

const ZONE_QUOTES: Record<BaoTapZone, { zh: string; py: string; vi: string }[]> = {
  head: [
    { zh: '摸摸头好舒服呀！', py: 'Mō mo tóu hǎo shū fu ya!', vi: 'Xoa đầu Bao thích quá đi!' },
    { zh: '再夸夸我吧！', py: 'Zài kuā kua wǒ ba!', vi: 'Khen Bao thêm nữa đi nè!' },
  ],
  belly: [
    { zh: '哈哈，好痒啊！', py: 'Hā hā, hǎo yǎng a!', vi: 'Haha, nhột bụng quá bạn ơi!' },
    { zh: '我想吃小笼包！', py: 'Wǒ xiǎng chī xiǎo lóng bāo!', vi: 'Bao thèm ăn tiểu long bao rồi!' },
  ],
  prop: [
    { zh: '这是我的宝贝！', py: 'Zhè shì wǒ de bǎo bèi!', vi: 'Đây là món đồ yêu thích của Bao!' },
  ],
  feet: [
    { zh: '准备去旅行啦！', py: 'Zhǔn bèi qù lǚ xíng la!', vi: 'Sẵn sàng vi vu 34 thành phố nào!' },
  ],
  body: [
    { zh: '一起学中文吧！', py: 'Yì qǐ xué Zhōng wén ba!', vi: 'Cùng học tiếng Trung nhé!' },
  ],
  vehicle: [
    { zh: '出发兜风咯！', py: 'Chū fā dōu fēng lo!', vi: 'Lên xe dạo một vòng thôi nào!' },
    { zh: '系好安全带，坐稳啦！', py: 'Jì hǎo ān quán dài, zuò wěn la!', vi: 'Thắt dây an toàn, bám chắc nha!' },
  ],
  house: [
    { zh: '欢迎来我家做客！', py: 'Huān yíng lái wǒ jiā zuò kè!', vi: 'Chào mừng bạn ghé thăm nhà của Bao!' },
    { zh: '进来喝杯热茶吧！', py: 'Jìn lái hē bēi rè chá ba!', vi: 'Vào nhà uống tách trà nóng với Bao nhé!' },
  ],
  ground: [
    { zh: '哒哒哒，我来啦！', py: 'Dā dā dā, wǒ lái la!', vi: 'Lạch bạch, Bao chạy tới ngay đây!' },
  ],
};

const HOUSE_QUOTES: Record<string, { zh: string; py: string; vi: string }> = {
  'nha-tre': { zh: '欢迎来我的竹屋喝茶！', py: 'Huān yíng lái wǒ de zhú wū hē chá!', vi: 'Mời bạn vào nhà tre thưởng trà nhé!' },
  'nha-co': { zh: '老房子挂灯笼真温馨！', py: 'Lǎo fáng zi guà dēng long zhēn wēn xīn!', vi: 'Nhà cổ treo đèn lồng ấm cúng quá!' },
  'biet-thu': { zh: '桃花别墅欢迎你做客！', py: 'Táo huā bié shù huān yíng nǐ zuò kè!', vi: 'Chào mừng tới Biệt thự vườn đào!' },
  'lau-dai': { zh: '欢迎光临云端城堡！', py: 'Huān yíng guāng lín yún duān chéng bǎo!', vi: 'Chào mừng tới Lâu đài mây hồng!' },
  'tu-hop-vien': { zh: '北京四合院请进请进！', py: 'Běi jīng sì hé yuàn qǐng jìn qǐng jìn!', vi: 'Mời vào thăm Tứ Hợp Viện Bắc Kinh!' },
  'leu-mong-co': { zh: '来蒙古包看大草原吧！', py: 'Lái méng gǔ bāo kàn dà cǎo yuán ba!', vi: 'Ghé Lều Mông Cổ ngắm thảo nguyên nào!' },
};

const HOUSE_BURST_COLORS: Record<string, number[]> = {
  'biet-thu': [0xff8fab, 0xffccd5, 0xfff0f3],
  'lau-dai': [0xffd147, 0xff8fab, 0x7bdff2],
  'nha-co': [0xff595e, 0xffc531, 0xff9f1c],
  'tu-hop-vien': [0xe63946, 0xffd166, 0xff8fab],
  'nha-tre': [0x52b788, 0xb7e4c7, 0xffd166],
  'leu-mong-co': [0x7bdff2, 0xb7e4c7, 0xfff3b0],
};

interface MountedVehicleRuntime {
  id: string;
  wrapper: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRotY: number;
  seatPos: THREE.Vector3;
  kind: 'bike' | 'car' | 'boat' | 'balloon';
  wheels: THREE.Object3D[];
  sails: { obj: THREE.Object3D; baseRotY: number }[];
  dummyDrivers: THREE.Object3D[];
}

interface MountedHouseRuntime {
  id: string;
  wrapper: THREE.Object3D;
  basePos: THREE.Vector3;
  baseScale: THREE.Vector3;
  porchPos: THREE.Vector3;
}

export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && canvas.getContext('webgl2')) || !!canvas.getContext('webgl');
  } catch {
    return false;
  }
}

/**
 * Controller sân khấu 3D cho linh vật Bao:
 * - Ưu tiên nạp model thật `public/models/bao-master.glb` (chất liệu Pop Mart mịn lì + xương Mixamo + AnimationMixer)
 * - Hỗ trợ mặc trang phục `.glb` dạng `SkinnedMesh` chạy đồng bộ theo xương & 8 ổ cắm phụ kiện chuẩn
 * - Ánh sáng hộp đèn studio (RoomEnvironment IBL + 3-point softbox)
 * - Xoay 360° mượt bằng chuột/cảm ứng (không chặn cuộn dọc trang mobile) + Photo Booth PNG.
 */
export class Bao3DController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private rig: Bao3DRigHandles | null = null;
  private glbRig: BaoGlbRigHandle | null = null;
  private poseController: BaoPoseController | null = null;
  private sourceMode: BaoStageSourceMode = 'procedural';
  private fx: Bao3DEffects;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private shadowDisc: THREE.Mesh;
  private groundHitMesh: THREE.Mesh;
  private sitCushion: THREE.Group;
  private sitCushionScale = 0;

  private wardrobe: BaoWardrobe;
  private chromas: Record<string, string>;
  private mood: BaoMood;
  private reducedMotion: boolean;
  private interactive: boolean;
  private onTap?: (ev: BaoTapEvent) => void;
  private onReady?: (info: Bao3DReadyInfo) => void;
  private onStateChange?: (state: {
    pose: BaoInteractivePose;
    ridingVehicle: boolean;
    hasVehicle: boolean;
  }) => void;

  private mountedSlots = new Map<WardrobeSlot, { id: string; objects: THREE.Object3D[]; isStandee?: boolean }>();
  private activeSkinPath = MASTER_BAO_GLB_PATH;
  private currentPose: BaoPoseOverride = 'stand';
  private interactivePose: BaoInteractivePose = 'idle';
  private syncToken = 0;

  // World interaction state (di chuyển sân, lên xe, thăm nhà)
  private baoPos = new THREE.Vector3(0, 0, 0);
  private baoFacing = 0;
  private walkTarget: THREE.Vector3 | null = null;
  private walkDoneAction: (() => void) | null = null;
  private walkOrbitAngle = 0;
  private returnYardTimer = 0;

  private vehicleRuntime: MountedVehicleRuntime | null = null;
  private houseRuntime: MountedHouseRuntime | null = null;
  private ridingVehicle = false;
  private rideBlend = 0; // 0 = trên sân, 1 = đang ngồi trên xe
  private rideStartPos = new THREE.Vector3();
  private houseBounceTime = 0;
  private ambientPuffTimer = 0;

  // Animation & interaction state
  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private disposed = false;
  private visibleInViewport = true;
  private resizeObs: ResizeObserver | null = null;
  private intersectObs: IntersectionObserver | null = null;

  // Turntable orbit & pointer look
  private targetYaw = 0;
  private currentYaw = 0;
  private targetPitch = 0.04;
  private currentPitch = 0.04;
  private zoomFactor = 1;
  private targetZoom = 1;
  private baseCamPos = new THREE.Vector3(0, 0.72, 2.65);
  private baseCamLook = new THREE.Vector3(0, 0.5, 0);
  private pointerNdc = new THREE.Vector2(0, 0);
  private smoothLookYaw = 0;
  private smoothLookPitch = 0;
  private dragging = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerPos = { x: 0, y: 0 };
  private dragDistance = 0;
  private raycaster = new THREE.Raycaster();

  // Reaction, double-tap, head-rubbing & blink timers
  private blinkTimer = 2.4;
  private blinkProgress = 0;
  private reactTime = 0;
  private reactDuration = 1.05;
  private reactKind: BaoReactionKind = 'none';
  private quoteCounter = 0;
  private lastTapTimeMs = 0;
  private lastTapZone: BaoTapZone | null = null;
  private lastHoverRayMs = 0;
  private lastHoverPos = { x: 0, y: 0 };
  private petRubIntensity = 0;
  private petHeartCooldown = 0;
  private petQuoteCooldown = 0;

  // Bound event listeners
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onPointerLeaveBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onVisibilityBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private contextLost = false;

  constructor(container: HTMLElement, opts: Bao3DStageOptions) {
    this.container = container;
    this.wardrobe = { ...opts.wardrobe };
    this.chromas = { ...(opts.chromas ?? {}) };
    this.mood = opts.mood ?? 'happy';
    this.reducedMotion = !!opts.reducedMotion;
    this.interactive = opts.interactive !== false;
    this.interactivePose = opts.initialPose ?? 'idle';
    this.onTap = opts.onTap;
    this.onReady = opts.onReady;
    this.onStateChange = opts.onStateChange;

    const width = Math.max(container.clientWidth || 300, 160);
    const height = Math.max(opts.height ?? container.clientHeight ?? 260, 180);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    this.camera.position.set(0, 0.72, 2.55);
    this.camera.lookAt(0, 0.52, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    const maxDpr = width > 640 ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    setLoadedTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;

    // Hộp đèn studio PMREM giúp chất liệu nhựa mịn Pop Mart lên ánh mềm đẹp như ảnh studio
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.42;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      // Bỏ qua nếu GPU tối giản không hỗ trợ PMREM
    }

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    canvas.style.cursor = this.interactive ? 'grab' : 'default';
    canvas.setAttribute('aria-label', 'Gấu trúc Bao 3D tương tác — kéo để xoay, chạm để chơi cùng');
    this.container.appendChild(canvas);

    // Ánh sáng 3 điểm studio mềm mại
    this.hemiLight = new THREE.HemisphereLight(0xfffbf2, 0xdff2ea, 1.1);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff8ec, 1.32);
    this.keyLight.position.set(2.0, 3.4, 3.0);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xe6f7ff, 0.68);
    this.fillLight.position.set(-2.4, 1.9, 1.8);
    this.scene.add(this.fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe9d2, 0.52);
    rimLight.position.set(0, 2.1, -2.8);
    this.scene.add(rimLight);

    this.shadowDisc = this.createContactShadow();
    this.scene.add(this.shadowDisc);

    // Mặt sân vô hình để nhận raycast khi người chơi chạm mặt đất dẫn Bao đi dạo
    this.groundHitMesh = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 24),
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      }),
    );
    this.groundHitMesh.rotation.x = -Math.PI / 2;
    this.groundHitMesh.position.y = 0.002;
    this.groundHitMesh.userData.tapZone = 'ground';
    this.groundHitMesh.name = 'BaoYardGroundHit';

    this.sitCushion = this.createSitCushion();
    this.sitCushion.visible = false;

    this.fx = new Bao3DEffects();
    this.scene.add(this.fx.group);

    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onPointerLeaveBound = () => {
      this.pointerNdc.set(0, 0);
      this.petRubIntensity = 0;
      this.dragging = false;
      this.renderer.domElement.style.cursor = this.interactive ? 'grab' : 'default';
    };
    this.onWheelBound = (e: WheelEvent) => {
      const shell = this.container.closest<HTMLElement>('.bao-3d-shell');
      if (!shell || shell.dataset.bao3dExpanded !== '1') return;
      e.preventDefault();
      this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + e.deltaY * 0.0008, 0.62, 1.48);
    };
    this.onVisibilityBound = () => this.updateLoopState();
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.handleResize();
      this.updateLoopState();
    };

    if (this.interactive) {
      canvas.addEventListener('pointerdown', this.onPointerDownBound);
      window.addEventListener('pointermove', this.onPointerMoveBound);
      window.addEventListener('pointerup', this.onPointerUpBound);
      canvas.addEventListener('pointerleave', this.onPointerLeaveBound);
      canvas.addEventListener('wheel', this.onWheelBound, { passive: false });
    }
    canvas.addEventListener('webglcontextlost', this.onContextLostBound, false);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);
    document.addEventListener('visibilitychange', this.onVisibilityBound);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObs = new ResizeObserver(() => this.handleResize());
      this.resizeObs.observe(this.container);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectObs = new IntersectionObserver(
        (entries) => {
          this.visibleInViewport = entries.some((en) => en.isIntersecting);
          this.updateLoopState();
        },
        { threshold: 0.05 },
      );
      this.intersectObs.observe(this.container);
    }

    this.applyBgTheme(this.wardrobe.bg || 'default');
    void this.initCharacter();
    this.updateLoopState();
  }

  private async initCharacter(): Promise<void> {
    const loaded = await loadCharacterGlb();
    if (this.disposed) {
      if (loaded) disposeObject3D(loaded.scene);
      return;
    }

    if (loaded) {
      this.glbRig = buildGlbBaoRig(loaded.scene, loaded.animations, { autoRigStatic: true });
      this.poseController = new BaoPoseController(this.glbRig.bones);
      this.sourceMode = 'glb';
      this.glbRig.root.add(this.groundHitMesh);
      this.glbRig.root.add(this.shadowDisc);
      this.glbRig.root.add(this.sitCushion);
      this.scene.add(this.glbRig.root);
      await this.syncWardrobe(this.wardrobe, this.chromas, false);
      this.setMood(this.mood, false);
      this.onReady?.({
        source: 'glb',
        animations: this.glbRig.clipNames,
        hasSkeleton: !!this.glbRig.skeleton,
        autoRigged: this.glbRig.autoRigged,
      });
    } else {
      this.rig = buildProceduralClayBao();
      this.poseController = null;
      this.sourceMode = 'procedural';
      this.rig.root.add(this.groundHitMesh);
      this.rig.root.add(this.shadowDisc);
      this.scene.add(this.rig.root);
      await this.syncWardrobe(this.wardrobe, this.chromas, false);
      this.setMood(this.mood, false);
      this.onReady?.({
        source: 'procedural',
        animations: [],
        hasSkeleton: false,
        autoRigged: false,
      });
    }
  }

  getSourceMode(): BaoStageSourceMode {
    return this.sourceMode;
  }

  private get activeRoot(): THREE.Group | null {
    return this.glbRig ? this.glbRig.root : this.rig ? this.rig.root : null;
  }

  private get activeSockets(): Record<BaoSocketName, THREE.Group> | null {
    return this.glbRig ? this.glbRig.sockets : this.rig ? this.rig.sockets : null;
  }

  private get activeOutfitMount(): THREE.Group | null {
    return this.glbRig ? this.glbRig.outfitMount : this.rig ? this.rig.outfitMount : null;
  }

  private get activeVehicleMount(): THREE.Group | null {
    return this.glbRig ? this.glbRig.vehicleMount : this.rig ? this.rig.vehicleMount : null;
  }

  private get activeRoomMount(): THREE.Group | null {
    return this.glbRig ? this.glbRig.roomMount : this.rig ? this.rig.roomMount : null;
  }

  private createContactShadow(): THREE.Mesh {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(92, 64, 34, 0.28)');
      grad.addColorStop(0.65, 'rgba(92, 64, 34, 0.10)');
      grad.addColorStop(1, 'rgba(92, 64, 34, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.004;
    return mesh;
  }

  /** Tạo chiếu mây tre tròn phẳng mỏng để Bao ngồi bệt thư giãn tự nhiên như gấu trúc thật. */
  private createSitCushion(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'BaoSitCushion';

    const matBody = new THREE.MeshStandardMaterial({
      color: 0xe7c686,
      roughness: 0.82,
      metalness: 0.02,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xf6e3b6,
      roughness: 0.85,
      metalness: 0.02,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x52b788,
      roughness: 0.72,
      metalness: 0.02,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.018, 32), matBody);
    base.position.y = 0.009;
    base.raycast = () => {};

    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.008, 32), innerMat);
    top.position.y = 0.019;
    top.raycast = () => {};

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.011, 10, 32), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.014;
    rim.raycast = () => {};

    g.add(base, top, rim);
    return g;
  }

  /** Cập nhật tủ đồ + bảng màu Chroma tại chỗ không cần tạo lại WebGL. */
  async syncWardrobe(
    nextWardrobe: BaoWardrobe,
    nextChromas?: Record<string, string>,
    triggerPop = true,
  ): Promise<void> {
    if (this.disposed) return;
    const token = ++this.syncToken;
    const prevPoseItem = this.wardrobe.pose;
    this.wardrobe = { ...nextWardrobe };
    if (nextChromas) {
      this.chromas = { ...nextChromas };
    }

    if (!this.activeRoot) {
      this.applyBgTheme(this.wardrobe.bg || 'default');
      return;
    }

    if (nextWardrobe.pose !== prevPoseItem) {
      const mappedPose = nextWardrobe.pose ? POSE_ITEM_TO_POSE[nextWardrobe.pose] : undefined;
      if (mappedPose) {
        this.setPose(mappedPose, false);
      } else if (prevPoseItem && prevPoseItem !== 'none') {
        this.setPose('idle', false);
      }
    }

    // Hỗ trợ cơ chế Full Skin .glb (đổi nguyên tượng Bao mặc sẵn Hán phục / Múa rồng / Set Pass Tháng)
    if (this.glbRig) {
      const outfitSpec = getBao3DSpec(this.wardrobe.outfit);
      const desiredSkin = outfitSpec?.skinGlbPath || MASTER_BAO_GLB_PATH;
      if (desiredSkin !== this.activeSkinPath) {
        const nextSkin = await loadCharacterGlb(desiredSkin);
        if (this.disposed || token !== this.syncToken) {
          if (nextSkin) disposeObject3D(nextSkin.scene);
          return;
        }
        if (nextSkin) {
          for (const [, entry] of this.mountedSlots) {
            for (const obj of entry.objects) {
              obj.parent?.remove(obj);
              disposeObject3D(obj);
            }
          }
          this.mountedSlots.clear();
          this.groundHitMesh.parent?.remove(this.groundHitMesh);
          this.shadowDisc.parent?.remove(this.shadowDisc);
          this.sitCushion.parent?.remove(this.sitCushion);
          this.scene.remove(this.glbRig.root);
          disposeObject3D(this.glbRig.root);
          this.glbRig = buildGlbBaoRig(nextSkin.scene, nextSkin.animations, { autoRigStatic: true });
          this.poseController = new BaoPoseController(this.glbRig.bones);
          this.activeSkinPath = desiredSkin;
          this.glbRig.root.add(this.groundHitMesh);
          this.glbRig.root.add(this.shadowDisc);
          this.glbRig.root.add(this.sitCushion);
          this.scene.add(this.glbRig.root);
        }
      }
    }

    const slots: WardrobeSlot[] = ['hat', 'glasses', 'outfit', 'prop', 'shoes', 'xe', 'nha', 'bg'];
    let changedAny = false;
    let newlyEquippedId = '';
    let newlyEquippedSlot: WardrobeSlot | null = null;

    for (const slot of slots) {
      const targetId = this.wardrobe[slot] || 'none';
      const current = this.mountedSlots.get(slot);

      if (slot === 'bg') {
        this.applyBgTheme(targetId);
        continue;
      }

      if (current && current.id === targetId) {
        this.applyChromaForSlot(slot, targetId);
        continue;
      }

      if (current) {
        for (const obj of current.objects) {
          obj.parent?.remove(obj);
          disposeObject3D(obj);
        }
        this.mountedSlots.delete(slot);
        changedAny = true;
      }

      if (targetId === 'none') continue;

      const spec = getBao3DSpec(targetId);
      if (!spec) continue;

      // Nếu outfit đang hiển thị bằng tượng Full Skin .glb thật thì không gắn thêm mesh áo chồng lên nữa
      if (slot === 'outfit' && spec.skinGlbPath && this.activeSkinPath === spec.skinGlbPath) {
        this.mountedSlots.set(slot, { id: targetId, objects: [] });
        changedAny = true;
        continue;
      }

      const inst = await this.instantiateSlotObjects(slot, targetId, spec.glbPath, spec.metallic);
      if (this.disposed || token !== this.syncToken) {
        for (const obj of inst.objects) disposeObject3D(obj);
        return;
      }
      if (inst.objects.length > 0) {
        this.mountedSlots.set(slot, {
          id: targetId,
          objects: inst.objects,
          isStandee: !!inst.isStandee,
        });
        this.applyChromaForSlot(slot, targetId);
        changedAny = true;
        newlyEquippedId = targetId;
        newlyEquippedSlot = slot;
      }
    }

    this.applyCompatibilityRules();
    this.refreshRarityFx();

    if (changedAny && triggerPop) {
      if (newlyEquippedSlot === 'prop') {
        const style = classifyPropAnimStyle(newlyEquippedId);
        if (style === 'sip') this.triggerReaction('sip');
        else if (style === 'wave' || style === 'fan' || style === 'brush') this.triggerReaction('wave_prop');
        else this.triggerReaction('equip_pop');
      } else if (newlyEquippedId === 'kungfu-set') {
        this.triggerReaction('celebrate');
      } else {
        this.triggerReaction('equip_pop');
      }
      const burstOrigin = this.glbRig
        ? this.glbRig.bodyPivot.localToWorld(new THREE.Vector3(0, 0.58, 0.15))
        : new THREE.Vector3(0, 0.58, 0.15);
      this.fx.spawnTapBurst(burstOrigin);
    }
  }

  private async instantiateSlotObjects(
    slot: WardrobeSlot,
    itemId: string,
    glbPath?: string,
    metallic?: boolean,
  ): Promise<{ objects: THREE.Object3D[]; isStandee?: boolean; isShowcaseGlb?: boolean }> {
    const sockets = this.activeSockets;
    if (!sockets) return { objects: [] };
    const spec = getBao3DSpec(itemId);

    const loadRawGlb = async (): Promise<THREE.Group | null> => {
      if (!glbPath) return null;
      return loadModularGlb(glbPath, { metallic });
    };

    const cloneWithMaterials = (src: THREE.Object3D): THREE.Object3D => {
      const cloned = src.clone(true);
      cloned.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.material = Array.isArray(c.material) ? c.material.map((m) => m.clone()) : c.material.clone();
        }
      });
      return cloned;
    };

    // ===== 1. GIÀY DÉP (shoes) — hỗ trợ cả GLB 1 chiếc (tự lật gương), GLB cặp shoe_L/shoe_R & procedural =====
    if (slot === 'shoes') {
      const rawGlb = await loadRawGlb();
      if (rawGlb) {
        const pair = extractNamedChildPair(rawGlb, 'shoe');
        if (pair) {
          const leftNorm = normalizeMountedGlbItem(pair.left, 'shoes', spec).wrapper;
          const rightNorm = normalizeMountedGlbItem(pair.right, 'shoes', spec).wrapper;
          sockets.socket_foot_L.add(leftNorm);
          sockets.socket_foot_R.add(rightNorm);
          return { objects: [leftNorm, rightNorm], isShowcaseGlb: true };
        }
        const left = normalizeMountedGlbItem(rawGlb, 'shoes', spec).wrapper;
        const right = cloneWithMaterials(left);
        if (spec?.glbFit?.mirrorRight !== false) {
          right.scale.x *= -1;
        }
        sockets.socket_foot_L.add(left);
        sockets.socket_foot_R.add(right);
        return { objects: [left, right], isShowcaseGlb: true };
      }

      const proc = buildProceduralItem(itemId);
      if (!proc) return { objects: [] };
      const right = cloneWithMaterials(proc);
      sockets.socket_foot_L.add(proc);
      sockets.socket_foot_R.add(right);
      return { objects: [proc, right] };
    }

    // ===== 2. TRANG PHỤC (outfit) — hỗ trợ SkinnedMesh, Modular GLB (torso + sleeve_L/R), Cape & Procedural =====
    if (slot === 'outfit') {
      const rawGlb = await loadRawGlb();
      if (rawGlb) {
        if (spec?.socket === 'socket_back') {
          const wrapped = normalizeMountedGlbItem(rawGlb, 'outfit', spec).wrapper;
          sockets.socket_back.add(wrapped);
          return { objects: [wrapped], isShowcaseGlb: true };
        }
        // Ưu tiên 1: Quần áo SkinnedMesh xuất đúng hệ tọa độ 1.04m của bao-master.glb (không recenter làm lệch xương!)
        if (this.glbRig && hasSkinnedMeshInTree(rawGlb) && bindSkinnedOutfitToMaster(rawGlb, this.glbRig)) {
          this.glbRig.characterPivot.add(rawGlb);
          return { objects: [rawGlb], isShowcaseGlb: true };
        }
        // Ưu tiên 2: Quần áo rigid modular có tách sleeve_L / sleeve_R → gắn thân vào outfitMount và tay áo vào sleeveMountL/R
        const sleevePair = extractNamedChildPair(rawGlb, 'sleeve');
        const { wrapper: torsoWrap, appliedScale } = normalizeMountedGlbItem(rawGlb, 'outfit', spec);
        const mounted: THREE.Object3D[] = [torsoWrap];
        this.activeOutfitMount?.add(torsoWrap);
        if (sleevePair) {
          const slWrap = new THREE.Group();
          slWrap.name = `GlbSleeveL_${itemId}`;
          sleevePair.left.scale.multiplyScalar(appliedScale);
          slWrap.add(sleevePair.left);

          const srWrap = new THREE.Group();
          srWrap.name = `GlbSleeveR_${itemId}`;
          sleevePair.right.scale.multiplyScalar(appliedScale);
          srWrap.add(sleevePair.right);

          if (this.glbRig) {
            this.glbRig.sleeveMountL.add(slWrap);
            this.glbRig.sleeveMountR.add(srWrap);
          } else if (this.rig) {
            this.rig.sleeveMountL.add(slWrap);
            this.rig.sleeveMountR.add(srWrap);
          }
          mounted.push(slWrap, srWrap);
        }
        return { objects: mounted, isShowcaseGlb: true };
      }

      const proc = buildProceduralItem(itemId);
      if (!proc) return { objects: [] };
      const mounted: THREE.Object3D[] = [proc];
      if (spec?.socket === 'socket_back') {
        sockets.socket_back.add(proc);
      } else if (this.activeOutfitMount) {
        this.activeOutfitMount.add(proc);
        if (this.glbRig) {
          const sleeves = buildProceduralOutfitSleeves(itemId, true);
          if (sleeves) {
            this.glbRig.sleeveMountL.add(sleeves.left);
            this.glbRig.sleeveMountR.add(sleeves.right);
            mounted.push(sleeves.left, sleeves.right);
          }
        } else if (this.rig) {
          const sleeves = buildProceduralOutfitSleeves(itemId, false);
          if (sleeves) {
            this.rig.sleeveMountL.add(sleeves.left);
            this.rig.sleeveMountR.add(sleeves.right);
            mounted.push(sleeves.left, sleeves.right);
          }
        }
      }
      return { objects: mounted };
    }

    // ===== 3. KÍNH & MÁ (glasses) — hỗ trợ thêm cặp decal má cheek_L/cheek_R trong GLB =====
    if (slot === 'glasses') {
      const rawGlb = await loadRawGlb();
      if (rawGlb) {
        const cheekPair = this.glbRig ? extractNamedChildPair(rawGlb, 'cheek') : null;
        if (cheekPair && this.glbRig) {
          cheekPair.left.traverse((c) => {
            c.userData.tapZone = 'head';
          });
          cheekPair.right.traverse((c) => {
            c.userData.tapZone = 'head';
          });
          this.glbRig.cheekMountL.add(cheekPair.left);
          this.glbRig.cheekMountR.add(cheekPair.right);
          return { objects: [cheekPair.left, cheekPair.right], isShowcaseGlb: true };
        }
        const wrapped = normalizeMountedGlbItem(rawGlb, 'glasses', spec).wrapper;
        wrapped.traverse((c) => {
          c.userData.tapZone = 'head';
        });
        sockets.socket_glasses.add(wrapped);
        return { objects: [wrapped], isShowcaseGlb: true };
      }

      const proc = buildProceduralItem(itemId);
      if (!proc) return { objects: [] };
      proc.traverse((c) => {
        c.userData.tapZone = 'head';
      });
      sockets.socket_glasses.add(proc);
      return { objects: [proc] };
    }

    // ===== 4. MŨ, PHỤ KIỆN CẦM TAY/LƯNG, XE, NHÀ =====
    const rawGlb = await loadRawGlb();
    const fromGlb = !!rawGlb;
    const obj = rawGlb ? normalizeMountedGlbItem(rawGlb, slot, spec).wrapper : buildProceduralItem(itemId);
    if (!obj) return { objects: [] };

    if (slot === 'hat' || slot === 'prop') {
      const socketName = spec?.socket ?? (slot === 'hat' ? 'socket_hat' : 'socket_hand_R');
      obj.traverse((c) => {
        c.userData.tapZone = slot === 'prop' ? 'prop' : 'head';
      });
      sockets[socketName].add(obj);
    } else if (slot === 'xe' && this.activeVehicleMount) {
      if (!fromGlb) {
        if (itemId === 'khinh-khi-cau') {
          obj.position.set(-1.32, 0, -0.08);
          obj.rotation.y = 0.25;
        } else {
          obj.position.set(-1.16, 0, 0.22);
          obj.rotation.y = 0.52;
        }
      }
      obj.traverse((c) => {
        c.userData.tapZone = 'vehicle';
        c.userData.itemId = itemId;
      });
      this.activeVehicleMount.add(obj);
    } else if (slot === 'nha' && this.activeRoomMount) {
      obj.traverse((c) => {
        c.userData.tapZone = 'house';
        c.userData.itemId = itemId;
      });
      this.activeRoomMount.add(obj);
    }

    return { objects: [obj], isShowcaseGlb: fromGlb };
  }

  private applyChromaForSlot(slot: WardrobeSlot, itemId: string): void {
    const entry = this.mountedSlots.get(slot);
    const spec = getBao3DSpec(itemId);
    if (!entry || !spec?.chromas?.length) return;
    const chosenId = this.chromas[itemId];
    const chroma = spec.chromas.find((c) => c.id === chosenId) ?? spec.chromas[0];
    for (const obj of entry.objects) {
      applyChromaToObject(obj, chroma.hex, chroma.accentHex);
    }
  }

  setItemChroma(itemId: string, chromaId: string): void {
    this.chromas[itemId] = chromaId;
    const spec = getBao3DSpec(itemId);
    if (!spec) return;
    this.applyChromaForSlot(spec.slot, itemId);
    this.triggerReaction('equip_pop');
    this.fx.spawnTapBurst(new THREE.Vector3(0, 0.56, 0.16), [0xffc531, 0x1fc8a9, 0xff6b81]);
  }

  private applyCompatibilityRules(): void {
    const hatSpec = getBao3DSpec(this.wardrobe.hat);
    const outfitSpec = getBao3DSpec(this.wardrobe.outfit);

    if (this.rig) {
      const hideEars = !!hatSpec?.hideEars;
      this.rig.earL.visible = !hideEars;
      this.rig.earR.visible = !hideEars;
      this.rig.hairTuft.visible = !hatSpec?.hideHairTuft;
      this.rig.torsoMesh.visible = !outfitSpec?.hideTorso;
    } else if (this.glbRig) {
      // Hỗ trợ ẩn sub-mesh (tai/thân) khi model bao-master.glb được tách phần trong Blender
      for (const mesh of this.glbRig.bodyMeshes) {
        mesh.visible = true;
      }
      if (this.glbRig.bodyMeshes.length > 1) {
        const patterns: string[] = [...(outfitSpec?.hideBodyMeshes ?? [])];
        if (hatSpec?.hideEars) patterns.push('ear');
        if (outfitSpec?.hideTorso) patterns.push('torso', 'belly');
        if (patterns.length > 0) {
          const lowPatterns = patterns.map((p) => p.toLowerCase());
          for (const mesh of this.glbRig.bodyMeshes) {
            const mName = mesh.name.toLowerCase();
            if (lowPatterns.some((p) => mName.includes(p))) {
              mesh.visible = false;
            }
          }
        }
      }
    }

    const mountedXe = this.mountedSlots.get('xe');
    const mountedOutfit = this.mountedSlots.get('outfit');
    // Tất cả xe đều đỗ ở sân trái khi đứng (Bao nhảy lên lái khi bấm vào xe / nút Lên xe)
    const nextPose: BaoPoseOverride = 'stand';
    const poseChanged = nextPose !== this.currentPose;
    this.currentPose = nextPose;

    if (this.glbRig?.mixer && poseChanged) {
      this.glbRig.playAction('idle', { loop: true });
    }

    const hasSideShowcase = !!mountedXe || !!mountedOutfit?.isStandee;
    const hasRoom = !!this.mountedSlots.get('nha');
    const hasScenery = !!this.wardrobe.bg && this.wardrobe.bg !== 'none';

    const targetZ =
      hasRoom && hasSideShowcase
        ? 6.35
        : hasRoom
          ? 5.65
          : hasSideShowcase
            ? 4.45
            : hasScenery
              ? 2.95
              : 2.65;
    const targetY =
      hasRoom && hasSideShowcase
        ? 1.56
        : hasRoom
          ? 1.48
          : hasSideShowcase
            ? 1.06
            : hasScenery
              ? 0.78
              : 0.72;
    const lookX = hasSideShowcase ? -0.36 : 0;
    const lookY = hasRoom ? 1.06 : hasSideShowcase ? 0.58 : 0.5;
    const lookZ = hasRoom ? -0.45 : 0;
    this.baseCamPos.set(lookX, targetY, targetZ);
    this.baseCamLook.set(lookX, lookY, lookZ);
    this.applyZoomedCamera();
    this.shadowDisc.visible = !hasRoom && !this.ridingVehicle;

    this.rebuildWorldItemRuntimes();
    this.emitStateChange();
  }

  /** Quét cấu trúc xe/nhà đang gắn để tách bánh xe, cánh buồm, điểm ngồi lái & vị trí hiên nhà. */
  private rebuildWorldItemRuntimes(): void {
    const prevVehicleId = this.vehicleRuntime?.id;
    const mountedXe = this.mountedSlots.get('xe');
    if (mountedXe && mountedXe.objects[0] && this.activeVehicleMount) {
      const wrapper = mountedXe.objects[0];
      const vehicleId = mountedXe.id;
      const root = this.activeRoot;
      root?.updateMatrixWorld(true);

      // Tính bounding box trong hệ tọa độ local của activeRoot
      const rootInv = root ? root.matrixWorld.clone().invert() : new THREE.Matrix4();
      const box = new THREE.Box3();
      const tmpBox = new THREE.Box3();
      wrapper.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          if (o.geometry.boundingBox) {
            tmpBox.copy(o.geometry.boundingBox);
            tmpBox.applyMatrix4(o.matrixWorld);
            tmpBox.applyMatrix4(rootInv);
            box.union(tmpBox);
          }
        }
      });

      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      if (!box.isEmpty()) {
        box.getCenter(center);
        box.getSize(size);
      } else {
        center.copy(wrapper.position);
        size.set(0.8, 0.5, 0.8);
      }

      const wheels: THREE.Object3D[] = [];
      const sails: { obj: THREE.Object3D; baseRotY: number }[] = [];
      const dummyDrivers: THREE.Object3D[] = [];

      wrapper.traverse((o) => {
        const low = o.name.toLowerCase();
        if (o.userData.spinWheel || (o instanceof THREE.Mesh && /wheel/.test(low))) {
          wheels.push(o);
        }
        if (o instanceof THREE.Mesh && /(sail|flag)/.test(low)) {
          sails.push({ obj: o, baseRotY: o.rotation.y });
        }
        if (vehicleId === 'xe-may' && low === 'character') {
          dummyDrivers.push(o);
        }
      });

      let kind: MountedVehicleRuntime['kind'] = 'car';
      let seatY = box.isEmpty() ? 0.3 : box.min.y + size.y * 0.42;
      let seatZOffset = 0;

      if (vehicleId === 'thuyen-rong') {
        kind = 'boat';
        seatY = box.isEmpty() ? 0.34 : box.min.y + size.y * 0.28;
      } else if (vehicleId === 'khinh-khi-cau') {
        kind = 'balloon';
        seatY = 0.22;
      } else if (vehicleId === 'xe-dap') {
        kind = 'bike';
        seatY = 0.40;
        seatZOffset = -0.06;
      } else if (vehicleId === 'xe-may') {
        kind = 'bike';
        seatY = box.isEmpty() ? 0.30 : box.min.y + size.y * 0.40;
      } else if (vehicleId === 'xe-lua') {
        kind = 'car';
        seatY = box.isEmpty() ? 0.55 : box.min.y + size.y * 0.58;
      } else if (vehicleId === 'xe-hoi') {
        kind = 'car';
        seatY = box.isEmpty() ? 0.32 : box.min.y + size.y * 0.40;
      }

      const seatPos = new THREE.Vector3(center.x, seatY, center.z + seatZOffset);
      this.vehicleRuntime = {
        id: vehicleId,
        wrapper,
        basePos: wrapper.position.clone(),
        baseRotY: wrapper.rotation.y,
        seatPos,
        kind,
        wheels,
        sails,
        dummyDrivers,
      };

      if (prevVehicleId && prevVehicleId !== vehicleId) {
        this.ridingVehicle = false;
        this.rideBlend = 0;
        this.baoPos.set(0, 0, 0);
      }
      for (const d of dummyDrivers) {
        d.visible = !this.ridingVehicle;
      }
    } else {
      this.vehicleRuntime = null;
      if (this.ridingVehicle) {
        this.ridingVehicle = false;
        this.rideBlend = 0;
        this.baoPos.set(0, 0, 0);
      }
    }

    const mountedNha = this.mountedSlots.get('nha');
    if (mountedNha && mountedNha.objects[0]) {
      const wrapper = mountedNha.objects[0];
      const root = this.activeRoot;
      root?.updateMatrixWorld(true);
      const rootInv = root ? root.matrixWorld.clone().invert() : new THREE.Matrix4();
      const box = new THREE.Box3();
      const tmpBox = new THREE.Box3();
      wrapper.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          if (o.geometry.boundingBox) {
            tmpBox.copy(o.geometry.boundingBox);
            tmpBox.applyMatrix4(o.matrixWorld);
            tmpBox.applyMatrix4(rootInv);
            box.union(tmpBox);
          }
        }
      });
      const porchZ = box.isEmpty() ? -0.78 : THREE.MathUtils.clamp(box.max.z + 0.36, -0.98, -0.45);
      this.houseRuntime = {
        id: mountedNha.id,
        wrapper,
        basePos: wrapper.position.clone(),
        baseScale: wrapper.scale.clone(),
        porchPos: new THREE.Vector3(0, 0, porchZ),
      };
    } else {
      this.houseRuntime = null;
      this.houseBounceTime = 0;
    }
  }

  private emitStateChange(): void {
    this.onStateChange?.({
      pose: this.interactivePose,
      ridingVehicle: this.ridingVehicle,
      hasVehicle: !!this.vehicleRuntime,
    });
  }

  getPose(): BaoInteractivePose {
    return this.interactivePose;
  }

  hasVehicle(): boolean {
    return !!this.vehicleRuntime;
  }

  isRidingVehicle(): boolean {
    return this.ridingVehicle;
  }

  /** Chuyển đổi tư thế chủ động từ thanh chọn Pose hoặc Photo Booth. */
  setPose(pose: BaoInteractivePose, emitQuote = false): void {
    this.interactivePose = pose;
    this.walkTarget = null;
    this.walkDoneAction = null;
    this.returnYardTimer = 0;

    if (pose === 'sit' && this.vehicleRuntime && !this.ridingVehicle) {
      // Nếu đang có xe và bấm Ngồi → cho Bao lên xe luôn cho đã!
      this.setVehicleRideState(true, emitQuote);
      return;
    }

    if (pose !== 'sit' && this.ridingVehicle) {
      this.setVehicleRideState(false, false);
    }

    if (pose === 'photo' || pose === 'idle') {
      this.baoPos.set(0, 0, 0);
      this.baoFacing = 0;
    }

    if (this.glbRig?.mixer) {
      if (pose === 'wave') this.glbRig.playAction('wave', { loop: true });
      else if (pose === 'cheer' || pose === 'dance') this.glbRig.playAction('celebrate', { loop: true });
      else if (pose === 'sit') this.glbRig.playAction('sit', { loop: true });
      else this.glbRig.playAction('idle', { loop: true });
    }

    if (emitQuote) {
      const preset = BAO_POSE_PRESETS.find((p) => p.id === pose);
      if (preset) {
        const origin = this.glbRig
          ? this.glbRig.bodyPivot.localToWorld(new THREE.Vector3(0, 0.72, 0.1))
          : new THREE.Vector3(0, 0.72, 0.1);
        this.fx.spawnTapBurst(origin, [0x1fc8a9, 0xffc531, 0xff6b81], 7);
        this.onTap?.({
          zone: 'body',
          itemId: pose === 'use_prop' ? this.wardrobe.prop : undefined,
          quote: { zh: preset.zh, py: preset.py, vi: preset.vi },
        });
      }
    }
    this.emitStateChange();
  }

  /** Cho Bao nhảy lên lái xe hoặc nhảy xuống sân. */
  toggleVehicleRide(emitQuote = true): boolean {
    if (!this.vehicleRuntime) return false;
    this.setVehicleRideState(!this.ridingVehicle, emitQuote);
    return this.ridingVehicle;
  }

  private setVehicleRideState(ride: boolean, emitQuote: boolean): void {
    const v = this.vehicleRuntime;
    if (!v) return;
    this.ridingVehicle = ride;
    this.walkTarget = null;
    this.walkDoneAction = null;
    this.returnYardTimer = 0;
    this.rideStartPos.copy(this.baoPos);
    if (ride) {
      this.interactivePose = 'sit';
    } else {
      if (this.interactivePose === 'sit') {
        this.interactivePose = 'idle';
      }
      this.walkTarget = new THREE.Vector3(0, 0, 0.06);
      this.walkDoneAction = () => {
        this.baoFacing = 0;
      };
    }

    for (const d of v.dummyDrivers) {
      d.visible = !ride;
    }

    const hasRoom = !!this.mountedSlots.get('nha');
    this.shadowDisc.visible = !hasRoom && !ride;

    if (this.glbRig?.mixer) {
      this.glbRig.playAction(ride ? 'sit' : 'idle', { loop: true });
    }

    if (emitQuote) {
      const spec = getBao3DSpec(v.id);
      const quote = ride
        ? spec?.interaction
          ? { zh: spec.interaction.zh, py: spec.interaction.py, vi: spec.interaction.vi }
          : ZONE_QUOTES.vehicle[0]
        : { zh: '到达目的地啦！下来走走吧！', py: 'Dào dá mù dì dì la! Xià lái zǒu zou ba!', vi: 'Tới nơi rồi! Bao nhảy xuống sân chơi tiếp nè!' };
      const burstWorld = this.activeRoot
        ? this.activeRoot.localToWorld(v.seatPos.clone().add(new THREE.Vector3(0, 0.35, 0)))
        : new THREE.Vector3(0, 0.65, 0);
      this.fx.spawnTapBurst(burstWorld, [0xffc531, 0x1fc8a9, 0x1cb0f6], 11);
      this.onTap?.({ zone: 'vehicle', itemId: v.id, quote });
    }

    this.emitStateChange();
  }

  private applyBgTheme(bgId: string): void {
    const theme = BG_THEMES[bgId] ?? BG_THEMES.default;
    if (theme.imagePath) {
      const url = `${import.meta.env.BASE_URL}${theme.imagePath}`;
      this.container.style.backgroundImage = theme.overlayCss
        ? `${theme.overlayCss}, url("${url}")`
        : `url("${url}")`;
      this.container.style.backgroundSize = 'cover';
      this.container.style.backgroundPosition = 'center center';
      this.container.style.backgroundRepeat = 'no-repeat';
    } else {
      this.container.style.background = theme.css;
      this.container.style.backgroundSize = 'cover';
      this.container.style.backgroundPosition = 'center center';
      this.container.style.backgroundRepeat = 'no-repeat';
    }
    this.keyLight.color.setHex(theme.keyColor);
    this.fillLight.color.setHex(theme.fillColor);
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
  }

  private refreshRarityFx(): void {
    const priority: WardrobeSlot[] = ['hat', 'outfit', 'xe', 'prop', 'glasses', 'bg'];
    let chosen: BaoRarityFxKind = 'none';
    for (const slot of priority) {
      const id = this.wardrobe[slot];
      const spec = getBao3DSpec(id);
      if (spec?.rarityFx && spec.rarityFx !== 'none') {
        chosen = spec.rarityFx;
        break;
      }
      const item = id && id !== 'none' ? getShopItem(id) : undefined;
      if (item?.rarity === 'huyen-thoai') {
        chosen = 'gold';
        break;
      }
    }
    this.fx.setRarityFx(chosen);
  }

  setMood(mood: BaoMood, animate = true): void {
    this.mood = mood;
    if (animate) {
      if (mood === 'celebrate') {
        this.triggerReaction('celebrate');
        this.fx.spawnTapBurst(new THREE.Vector3(0, 0.8, 0.1));
      } else if (mood === 'love') {
        this.triggerReaction('pet_head');
      } else if (mood === 'wave') {
        this.triggerReaction('wave_prop');
      }
    }
  }

  private applyZoomedCamera(): void {
    const offset = this.baseCamPos.clone().sub(this.baseCamLook).multiplyScalar(this.zoomFactor);
    this.camera.position.copy(this.baseCamLook).add(offset);
    this.camera.lookAt(this.baseCamLook);
  }

  resetView(): void {
    this.targetYaw = 0;
    this.targetPitch = 0.04;
    this.targetZoom = 1;
    if (!this.ridingVehicle) {
      this.walkTarget = null;
      this.walkDoneAction = null;
      this.baoPos.set(0, 0, 0);
      this.baoFacing = 0;
    }
  }

  /** Chụp ảnh Photo Booth PNG có khung câu tiếng Trung + nhãn Yubao. */
  capturePhoto(caption?: { zh: string; py: string; vi: string }): string {
    this.renderer.render(this.scene, this.camera);
    const srcCanvas = this.renderer.domElement;

    const out = document.createElement('canvas');
    out.width = 720;
    out.height = 860;
    const ctx = out.getContext('2d');
    if (!ctx) return srcCanvas.toDataURL('image/png');

    const grad = ctx.createLinearGradient(0, 0, out.width, out.height);
    grad.addColorStop(0, '#FFF6DF');
    grad.addColorStop(1, '#D9F6EF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(360, 355, 275, 0, Math.PI * 2);
    ctx.fill();

    const aspect = srcCanvas.width / Math.max(srcCanvas.height, 1);
    const drawH = 620;
    const drawW = drawH * aspect;
    ctx.drawImage(srcCanvas, (out.width - drawW) / 2, 35, drawW, drawH);

    ctx.fillStyle = '#FFFBF3';
    ctx.strokeStyle = '#E8D9BF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(36, 668, 648, 152, 26);
    ctx.fill();
    ctx.stroke();

    const zh = caption?.zh ?? '加油！一起学中文吧！';
    const py = caption?.py ?? 'Jiā yóu! Yì qǐ xué Zhōng wén ba!';
    const vi = caption?.vi ?? 'Cố lên! Cùng Bao học tiếng Trung nhé!';

    ctx.textAlign = 'center';
    ctx.fillStyle = '#2B2520';
    ctx.font = '700 34px "Noto Sans SC", sans-serif';
    ctx.fillText(zh, 360, 718);

    ctx.fillStyle = '#1888A8';
    ctx.font = '700 20px "Baloo 2", sans-serif';
    ctx.fillText(py, 360, 752);

    ctx.fillStyle = '#6A5D52';
    ctx.font = '600 20px "Baloo 2", sans-serif';
    ctx.fillText(vi, 360, 786);

    ctx.fillStyle = '#E64961';
    ctx.font = '800 18px "Baloo 2", sans-serif';
    ctx.fillText('🐼 Yubao - yubao.online', 360, 845);

    return out.toDataURL('image/png');
  }

  private triggerReaction(kind: BaoReactionKind, duration = 1.05): void {
    this.reactKind = kind;
    this.reactDuration = Math.max(0.25, duration);
    this.reactTime = this.reactDuration;

    if (this.glbRig?.mixer) {
      if (kind === 'celebrate' || kind === 'spin_jump') {
        this.glbRig.playAction('celebrate', { loop: false });
      } else if (kind === 'wave_prop' || kind === 'knock_house') {
        this.glbRig.playAction('wave', { loop: false });
      } else if (kind === 'pet_head' || kind === 'tickle' || kind === 'sip') {
        this.glbRig.playAction('react', { loop: false });
      }
    }
  }

  private resolveTapHit(hit: THREE.Intersection): { zone: BaoTapZone; itemId?: string } {
    let zone: BaoTapZone = 'body';
    let itemId: string | undefined;
    let isBaoBody = false;
    let cur: THREE.Object3D | null = hit.object;

    while (cur) {
      if (!itemId && typeof cur.userData.itemId === 'string') {
        itemId = cur.userData.itemId;
      }
      if (cur.userData.isBaoBody) {
        isBaoBody = true;
      }
      if (cur.userData.tapZone) {
        zone = cur.userData.tapZone as BaoTapZone;
        break;
      }
      cur = cur.parent;
    }

    // Phân vùng đầu / bụng / chân chính xác theo tọa độ Y cục bộ trên model bao-master.glb 1 mesh
    if (isBaoBody && this.glbRig) {
      const localPt = this.glbRig.characterPivot.worldToLocal(hit.point.clone());
      if (localPt.y >= 0.54) zone = 'head';
      else if (localPt.y <= 0.19) zone = 'feet';
      else zone = 'belly';
    }

    return { zone, itemId };
  }

  private handlePointerDown(e: PointerEvent): void {
    this.dragging = true;
    this.dragDistance = 0;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    this.renderer.domElement.style.cursor = 'grabbing';
  }

  private handlePointerMove(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerNdc.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1.2, 1.2);
      this.pointerNdc.y = THREE.MathUtils.clamp(-((e.clientY - rect.top) / rect.height) * 2 + 1, -1.2, 1.2);
    }
    if (this.dragging) {
      const dx = e.clientX - this.lastPointerPos.x;
      const dy = e.clientY - this.lastPointerPos.y;
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this.dragDistance += Math.hypot(dx, dy);

      this.targetYaw += dx * 0.011;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.004, -0.22, 0.36);
      return;
    }

    // Hover cursor thông minh + vuốt xoa đầu liên tục trên desktop (throttled ~75ms, đi qua 3 hitbox nhẹ)
    if (!this.interactive || e.pointerType === 'touch') return;
    const now = performance.now();
    if (now - this.lastHoverRayMs < 75) return;
    this.lastHoverRayMs = now;

    const root = this.activeRoot;
    if (!root || rect.width <= 0 || rect.height <= 0) return;

    const hoverMove = Math.hypot(e.clientX - this.lastHoverPos.x, e.clientY - this.lastHoverPos.y);
    this.lastHoverPos = { x: e.clientX, y: e.clientY };

    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }

    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(root, true);

    if (hits.length === 0) {
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    const resolved = this.resolveTapHit(hits[0]);
    if (resolved.zone === 'ground') {
      this.renderer.domElement.style.cursor = 'grab';
    } else {
      this.renderer.domElement.style.cursor = 'pointer';
    }

    // Nếu di chuột nhẹ qua lại trên đầu Bao → kích hoạt xoa đầu nũng nịu + bung tim hồng
    if (resolved.zone === 'head' && hoverMove >= 5 && hoverMove <= 72) {
      this.petRubIntensity = Math.min(1, this.petRubIntensity + 0.34);
      if (this.petHeartCooldown <= 0) {
        this.petHeartCooldown = 0.32;
        const headWorld = this.glbRig
          ? this.glbRig.bodyPivot.localToWorld(new THREE.Vector3(0, 0.92, 0.1))
          : hits[0].point.clone();
        this.fx.spawnFloatPuff(headWorld, 0xff6b81, 2);
      }
      if (this.petRubIntensity > 0.72 && this.petQuoteCooldown <= 0) {
        this.petQuoteCooldown = 2.4;
        const q = ZONE_QUOTES.head[this.quoteCounter % ZONE_QUOTES.head.length];
        this.quoteCounter += 1;
        this.onTap?.({ zone: 'head', quote: q });
      }
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.renderer.domElement.style.cursor = this.interactive ? 'grab' : 'default';

    const totalMove = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (totalMove < 9 && this.dragDistance < 12) {
      this.handleTap(e.clientX, e.clientY);
    }
  }

  private handleTap(clientX: number, clientY: number): void {
    const root = this.activeRoot;
    if (!root) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObject(root, true);

    if (hits.length === 0) return;

    // Ưu tiên vật thể nổi (Bao, prop, xe, nhà) trước mặt sân vô hình
    const primaryHit =
      hits.find((h) => {
        const r = this.resolveTapHit(h);
        return r.zone !== 'ground';
      }) ?? hits[0];

    const { zone, itemId: hitItemId } = this.resolveTapHit(primaryHit);
    const hitPoint = primaryHit.point.clone();

    // 1. Chạm trực tiếp vào Xe → Bao nhảy lên lái / nhảy xuống sân
    if (zone === 'vehicle' && this.vehicleRuntime) {
      this.toggleVehicleRide(true);
      return;
    }

    // 2. Chạm trực tiếp vào Nhà → Bao đi về phía cửa nhà, gõ cửa mời vào & nhà nhún phát sáng
    if (zone === 'house' && this.houseRuntime) {
      const h = this.houseRuntime;
      if (this.ridingVehicle) {
        this.setVehicleRideState(false, false);
      }
      this.interactivePose = 'idle';
      this.returnYardTimer = 0;
      this.walkTarget = h.porchPos.clone();
      this.walkDoneAction = () => {
        this.baoFacing = 0;
        this.triggerReaction('knock_house', 1.25);
        this.houseBounceTime = 0.85;
        const burstColors = HOUSE_BURST_COLORS[h.id] ?? [0xffc531, 0xff8fab, 0x1fc8a9];
        const doorWorld = root.localToWorld(h.porchPos.clone().add(new THREE.Vector3(0, 0.72, -0.25)));
        this.fx.spawnTapBurst(doorWorld, burstColors, 12);
        const quote = HOUSE_QUOTES[h.id] ?? ZONE_QUOTES.house[0];
        this.onTap?.({ zone: 'house', itemId: h.id, quote });
        this.returnYardTimer = 1.65;
      };
      this.fx.spawnGroundRipple(root.localToWorld(h.porchPos.clone()), 0xffc531);
      this.emitStateChange();
      return;
    }

    // 3. Chạm vào mặt sân → Bao lạch bạch đi bộ tới vị trí vừa chạm rồi vẫy tay
    if (zone === 'ground') {
      const localGround = root.worldToLocal(hitPoint.clone());
      const clampedX = THREE.MathUtils.clamp(localGround.x, -0.82, 0.82);
      const minZ = this.houseRuntime ? Math.max(-0.62, this.houseRuntime.porchPos.z) : -0.62;
      const clampedZ = THREE.MathUtils.clamp(localGround.z, minZ, 0.65);

      // Tránh đi xuyên vào xe đang đỗ bên trái
      let safeX = clampedX;
      if (this.vehicleRuntime && safeX < -0.45 && clampedZ > -0.15 && clampedZ < 0.75) {
        safeX = -0.45;
      }

      if (this.ridingVehicle) {
        this.setVehicleRideState(false, false);
      }
      this.interactivePose = 'idle';
      this.returnYardTimer = 0;
      const dest = new THREE.Vector3(safeX, 0, clampedZ);
      this.walkTarget = dest;
      this.walkDoneAction = () => {
        this.baoFacing = 0;
        this.triggerReaction('wave_prop', 0.9);
      };
      this.fx.spawnGroundRipple(root.localToWorld(dest.clone()), 0x1fc8a9);
      this.onTap?.({ zone: 'ground', quote: ZONE_QUOTES.ground[0] });
      this.emitStateChange();
      return;
    }

    // 4. Nhấn đúp nhanh vào Bao → Bật nhảy xoay 360° ăn mừng!
    const nowMs = performance.now();
    const isBaoZone = zone === 'head' || zone === 'belly' || zone === 'feet' || zone === 'body' || zone === 'prop';
    if (isBaoZone && this.lastTapZone === zone && nowMs - this.lastTapTimeMs < 340) {
      this.lastTapTimeMs = 0;
      this.triggerReaction('spin_jump', 0.95);
      this.fx.spawnTapBurst(hitPoint, [0xff6b81, 0xffc531, 0x1fc8a9, 0x1cb0f6], 14);
      this.onTap?.({
        zone,
        itemId: hitItemId,
        quote: {
          zh: '转个圈圈太开心啦！',
          py: 'Zhuàn ge quān quan tài kāi xīn la!',
          vi: 'Xoay một vòng 360° vui quá trời luôn!',
        },
      });
      return;
    }
    this.lastTapTimeMs = nowMs;
    this.lastTapZone = zone;

    // 5. Chạm vào phụ kiện cầm tay hoặc các bộ phận trên Bao
    const checkOrder: WardrobeSlot[] =
      zone === 'prop'
        ? ['prop', 'hat', 'outfit']
        : zone === 'head'
          ? ['hat', 'glasses', 'prop']
          : ['prop', 'outfit', 'hat'];

    let activeSpecId: string | undefined = hitItemId;
    let customQuote: { zh: string; py: string; vi: string } | undefined;

    for (const slot of checkOrder) {
      const id = this.wardrobe[slot];
      const spec = getBao3DSpec(id);
      if (spec?.interaction && (zone === 'prop' || this.quoteCounter % 3 === 0)) {
        activeSpecId = spec.id;
        customQuote = { zh: spec.interaction.zh, py: spec.interaction.py, vi: spec.interaction.vi };
        if (spec.interaction.anim === 'sip') this.triggerReaction('sip', 1.15);
        else if (spec.interaction.anim === 'wave_prop') this.triggerReaction('wave_prop', 1.1);
        else if (spec.interaction.anim === 'sparkle') this.triggerReaction('celebrate', 1.1);
        else this.triggerReaction('pet_head', 1.0);
        break;
      }
    }

    if (!customQuote) {
      const pool = ZONE_QUOTES[zone] ?? ZONE_QUOTES.body;
      customQuote = pool[this.quoteCounter % pool.length];
      if (zone === 'belly') this.triggerReaction('tickle', 1.05);
      else if (zone === 'feet') this.triggerReaction('celebrate', 1.0);
      else this.triggerReaction('pet_head', 1.0);
    }

    this.quoteCounter += 1;
    this.fx.spawnTapBurst(hitPoint);
    this.onTap?.({ zone, itemId: activeSpecId, quote: customQuote });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 20 || h < 20) return;
    const maxDpr = w > 640 ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private lastFrameTs = 0;

  private updateLoopState(): void {
    const shouldRun = !this.disposed && !this.contextLost && !document.hidden && this.visibleInViewport;
    if (shouldRun && this.rafId === null) {
      this.clock.getDelta();
      this.lastFrameTs = 0;
      const tick = (now: number) => {
        if (this.disposed) return;
        this.rafId = window.requestAnimationFrame(tick);
        // Giới hạn ~36 FPS khi đứng yên (nhịp thở nhẹ) và ~60 FPS khi người dùng đang kéo xoay
        // để không bao giờ ngốn 100% GPU trên màn 120Hz/144Hz hay điện thoại.
        const minInterval = this.dragging ? 16 : 27;
        if (this.lastFrameTs && now - this.lastFrameTs < minInterval) return;
        this.lastFrameTs = now;
        this.step();
      };
      this.rafId = window.requestAnimationFrame(tick);
    } else if (!shouldRun && this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private step(): void {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const motionScale = this.reducedMotion ? 0.15 : 1;
    this.elapsed += dt * motionScale;

    this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, this.targetYaw, 0.12);
    this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, this.targetPitch, 0.12);
    if (Math.abs(this.zoomFactor - this.targetZoom) > 0.001) {
      this.zoomFactor = THREE.MathUtils.lerp(this.zoomFactor, this.targetZoom, 0.14);
      this.applyZoomedCamera();
    }

    if (this.glbRig) {
      this.stepGlbRig(dt, motionScale);
    } else if (this.rig) {
      this.stepProceduralRig(dt, motionScale);
    }

    this.fx.update(dt * motionScale, this.elapsed);
    this.renderer.render(this.scene, this.camera);
  }

  private lerpAngle(current: number, target: number, alpha: number): number {
    const diff = ((target - current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return current + diff * alpha;
  }

  private stepGlbRig(dt: number, motionScale: number): void {
    const g = this.glbRig;
    if (!g) return;

    g.root.rotation.y = this.currentYaw;
    g.root.rotation.x = this.currentPitch;

    if (g.mixer) {
      g.mixer.update(dt * motionScale);
    }

    // Giảm dần cường độ vuốt đầu & cooldown hạt tim
    this.petRubIntensity = Math.max(0, this.petRubIntensity - dt * 1.45);
    if (this.petHeartCooldown > 0) this.petHeartCooldown = Math.max(0, this.petHeartCooldown - dt);
    if (this.petQuoteCooldown > 0) this.petQuoteCooldown = Math.max(0, this.petQuoteCooldown - dt);

    // Tự động quay về sân trước sau khi đứng thăm hiên nhà xong
    if (this.returnYardTimer > 0) {
      this.returnYardTimer -= dt;
      if (this.returnYardTimer <= 0 && !this.ridingVehicle && !this.walkTarget) {
        this.walkTarget = new THREE.Vector3(0, 0, 0.04);
        this.walkDoneAction = () => {
          this.baoFacing = 0;
        };
      }
    }

    // 1. Điều hướng Bao đi dạo (Tap-to-Walk hoặc chế độ Pose 'walk')
    let isWalkingToTarget = false;
    const facingAlpha = 1 - Math.exp(-10 * dt);

    if (this.ridingVehicle && this.vehicleRuntime) {
      this.rideBlend = Math.min(1, this.rideBlend + dt * 2.6);
      const ease = 1 - Math.pow(1 - this.rideBlend, 3);
      const hopArc = Math.sin(this.rideBlend * Math.PI) * 0.28;
      this.baoPos.lerpVectors(this.rideStartPos, this.vehicleRuntime.seatPos, ease);
      this.baoPos.y = this.vehicleRuntime.seatPos.y * ease + hopArc;
      this.baoFacing = this.lerpAngle(this.baoFacing, this.vehicleRuntime.baseRotY, facingAlpha);
    } else {
      if (this.rideBlend > 0) {
        this.rideBlend = Math.max(0, this.rideBlend - dt * 3.0);
      }

      if (this.walkTarget) {
        const dx = this.walkTarget.x - this.baoPos.x;
        const dz = this.walkTarget.z - this.baoPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.03) {
          isWalkingToTarget = true;
          const speed = 0.92 * motionScale;
          const stepDist = Math.min(dist, speed * dt);
          this.baoPos.x += (dx / dist) * stepDist;
          this.baoPos.z += (dz / dist) * stepDist;
          this.baoPos.y = 0;
          const targetAngle = Math.atan2(dx, dz);
          this.baoFacing = this.lerpAngle(this.baoFacing, targetAngle, facingAlpha);
        } else {
          this.baoPos.set(this.walkTarget.x, 0, this.walkTarget.z);
          this.walkTarget = null;
          const cb = this.walkDoneAction;
          this.walkDoneAction = null;
          cb?.();
        }
      } else if (this.interactivePose === 'walk') {
        this.walkOrbitAngle += dt * 1.05 * motionScale;
        const rx = this.vehicleRuntime ? 0.34 : 0.46;
        const rz = 0.22;
        const cx = this.vehicleRuntime ? 0.2 : 0;
        const nx = cx + Math.sin(this.walkOrbitAngle) * rx;
        const nz = 0.08 + Math.sin(this.walkOrbitAngle * 2) * rz * 0.5;
        const dx = nx - this.baoPos.x;
        const dz = nz - this.baoPos.z;
        if (Math.hypot(dx, dz) > 1e-4) {
          this.baoFacing = this.lerpAngle(this.baoFacing, Math.atan2(dx, dz), facingAlpha);
        }
        this.baoPos.set(nx, 0, nz);
      } else {
        this.baoPos.y = THREE.MathUtils.lerp(this.baoPos.y, 0, facingAlpha);
        this.baoFacing = this.lerpAngle(this.baoFacing, 0, facingAlpha * 0.7);
      }
    }

    // 2. Cập nhật đồng hồ phản ứng (Reaction)
    let reactProgress = -1;
    if (this.reactTime > 0) {
      this.reactTime = Math.max(0, this.reactTime - dt);
      reactProgress = 1 - this.reactTime / Math.max(this.reactDuration, 0.01);
    } else {
      this.reactKind = 'none';
    }

    // 3. Look-at mượt theo con trỏ chuột (tự tắt lúc đang xoay bàn xoay)
    const targetLookYaw = this.dragging ? 0 : THREE.MathUtils.clamp(this.pointerNdc.x, -1, 1);
    const targetLookPitch = this.dragging ? 0 : THREE.MathUtils.clamp(-this.pointerNdc.y, -1, 1);
    const lookAlpha = 1 - Math.exp(-7.5 * dt);
    this.smoothLookYaw = THREE.MathUtils.lerp(this.smoothLookYaw, targetLookYaw, lookAlpha);
    this.smoothLookPitch = THREE.MathUtils.lerp(this.smoothLookPitch, targetLookPitch, lookAlpha);

    // 4. Tính tư thế toàn thân qua BaoPoseController (11 xương GPU Auto-Rig hoặc xương Mixamo)
    let poseOffsetY = 0;
    let spinY = 0;
    let squashX = 1;
    let squashY = 1;

    if (this.poseController?.hasRiggedBones && !g.mixer) {
      const out = this.poseController.update({
        dt,
        elapsed: this.elapsed,
        motionScale,
        pose: this.interactivePose,
        mood: this.mood,
        propId: this.wardrobe.prop,
        ridingVehicle: this.ridingVehicle,
        vehicleKind: this.vehicleRuntime?.kind,
        isWalkingToTarget,
        lookYaw: this.smoothLookYaw,
        lookPitch: this.smoothLookPitch,
        reactKind: this.reactKind,
        reactProgress,
        petRubIntensity: this.petRubIntensity,
      });
      poseOffsetY = out.offsetY;
      spinY = out.spinY;
      squashX = out.squashX;
      squashY = out.squashY;
    } else {
      const breath = g.mixer ? 0 : Math.sin(this.elapsed * 2.3) * 0.01;
      squashY = g.mixer ? 1 : 1 + Math.sin(this.elapsed * 2.3) * 0.015;
      poseOffsetY = breath;
      if (reactProgress >= 0) {
        const env = Math.sin(reactProgress * Math.PI);
        if (this.reactKind === 'pet_head') {
          squashY *= 1 - env * 0.06;
          squashX = 1 + env * 0.05;
        } else if (this.reactKind === 'tickle') {
          poseOffsetY += Math.abs(Math.sin(reactProgress * Math.PI * 2)) * 0.045;
        } else if (this.reactKind === 'celebrate' && !g.actions.celebrate) {
          poseOffsetY += env * 0.14;
        } else if (this.reactKind === 'spin_jump') {
          poseOffsetY += env * 0.18;
          spinY = reactProgress * Math.PI * 2;
        } else if (this.reactKind === 'equip_pop') {
          const spring = Math.sin(reactProgress * Math.PI * 2) * (1 - reactProgress) * 0.11;
          squashY *= 1 + spring;
          squashX = 1 - spring * 0.5;
        }
      }
    }

    // 5. Animate xe (bánh xe quay, động cơ nhún, buồm phấp phới, khinh khí cầu bay lên)
    let vehicleLiftY = 0;
    if (this.vehicleRuntime) {
      const v = this.vehicleRuntime;
      const wheelSpeed = this.ridingVehicle ? 7.6 : 0;
      if (wheelSpeed > 0) {
        for (const w of v.wheels) {
          w.rotation.x += dt * wheelSpeed * motionScale;
        }
      }

      const windAmp = this.ridingVehicle ? 0.18 : 0.065;
      const windSpeed = this.ridingVehicle ? 5.2 : 2.3;
      for (let i = 0; i < v.sails.length; i++) {
        const s = v.sails[i];
        s.obj.rotation.y = s.baseRotY + Math.sin(this.elapsed * windSpeed + i * 1.1) * windAmp * motionScale;
      }

      if (this.ridingVehicle) {
        if (v.kind === 'boat') {
          vehicleLiftY = Math.sin(this.elapsed * 2.8) * 0.03 * motionScale;
          v.wrapper.position.set(v.basePos.x, v.basePos.y + vehicleLiftY, v.basePos.z);
          v.wrapper.rotation.z = Math.sin(this.elapsed * 2.2) * 0.055 * motionScale;
          v.wrapper.rotation.x = Math.cos(this.elapsed * 2.8) * 0.03 * motionScale;
        } else if (v.kind === 'balloon') {
          vehicleLiftY = (0.24 + Math.sin(this.elapsed * 1.9) * 0.06) * this.rideBlend * motionScale;
          v.wrapper.position.set(v.basePos.x, v.basePos.y + vehicleLiftY, v.basePos.z);
          v.wrapper.rotation.z = Math.sin(this.elapsed * 1.3) * 0.035 * motionScale;
        } else {
          // Ô tô / Xe máy / Xe đạp / Tàu hỏa: nhún nhẹ nhịp động cơ
          vehicleLiftY = Math.abs(Math.sin(this.elapsed * 16.0)) * 0.01 * motionScale;
          v.wrapper.position.set(v.basePos.x, v.basePos.y + vehicleLiftY, v.basePos.z);
          v.wrapper.rotation.z = Math.sin(this.elapsed * 8.0) * 0.015 * motionScale;
        }
      } else {
        v.wrapper.position.lerp(v.basePos, facingAlpha);
        v.wrapper.rotation.z = THREE.MathUtils.lerp(v.wrapper.rotation.z, 0, facingAlpha);
        v.wrapper.rotation.x = THREE.MathUtils.lerp(v.wrapper.rotation.x, 0, facingAlpha);
      }
    }

    // 6. Animate Nhà nhún vui vẻ kiểu hoạt hình khi được ghé thăm
    if (this.houseRuntime && this.houseBounceTime > 0) {
      this.houseBounceTime = Math.max(0, this.houseBounceTime - dt);
      const p = 1 - this.houseBounceTime / 0.85;
      const bounce = Math.sin(p * Math.PI * 2.5) * (1 - p) * 0.09;
      const bs = this.houseRuntime.baseScale;
      this.houseRuntime.wrapper.scale.set(bs.x * (1 - bounce * 0.45), bs.y * (1 + bounce), bs.z * (1 - bounce * 0.45));
      if (this.houseBounceTime <= 0) {
        this.houseRuntime.wrapper.scale.copy(bs);
      }
    }

    // 7. Mí mắt 3D động (ngủ gật nhắm mắt ︶ ︶, vuốt đầu híp mắt cười ◠ ◠, tự động chớp mắt mỗi 3-4s)
    if (g.eyelids) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkProgress = 0.14;
        this.blinkTimer = 2.8 + Math.random() * 2.2;
      }
      if (this.blinkProgress > 0) {
        this.blinkProgress = Math.max(0, this.blinkProgress - dt);
      }

      if (this.interactivePose === 'sleep') {
        g.eyelids.setMode('closed');
      } else if (
        this.petRubIntensity > 0.15 ||
        this.reactKind === 'pet_head' ||
        this.reactKind === 'tickle' ||
        this.mood === 'love'
      ) {
        g.eyelids.setMode('happy');
      } else if (this.blinkProgress > 0) {
        g.eyelids.setMode('closed');
      } else {
        g.eyelids.setMode('open');
      }
    }

    // 8. Hạt ngữ cảnh nhẹ nhàng (khói xe vui vẻ / bọt ngủ Zzz / tia khí Kung Fu)
    this.ambientPuffTimer -= dt;
    if (this.ambientPuffTimer <= 0 && motionScale > 0.2) {
      if (this.ridingVehicle && this.vehicleRuntime) {
        this.ambientPuffTimer = 0.28;
        const puffLocal = this.vehicleRuntime.seatPos.clone().add(new THREE.Vector3(0, 0.05, -0.35));
        const puffWorld = g.root.localToWorld(puffLocal);
        const puffColor = this.vehicleRuntime.kind === 'boat' ? 0x7bdff2 : 0xffe599;
        this.fx.spawnFloatPuff(puffWorld, puffColor, 2);
      } else if (this.interactivePose === 'sleep') {
        this.ambientPuffTimer = 0.85;
        const zWorld = g.bodyPivot.localToWorld(new THREE.Vector3(0.14, 0.96, 0.14));
        this.fx.spawnFloatPuff(zWorld, 0x93c5fd, 1);
      } else if (this.interactivePose === 'kungfu') {
        this.ambientPuffTimer = 0.45;
        const chiWorld = g.bodyPivot.localToWorld(new THREE.Vector3(0, 0.45, 0.36));
        this.fx.spawnFloatPuff(chiWorld, 0xffd147, 2);
      }
    }

    // 9. Đệm ngồi mây tre pop-in mượt dưới mông Bao khi chọn Ngồi nghỉ trên sân
    const wantCushion = this.interactivePose === 'sit' && !this.ridingVehicle && !isWalkingToTarget;
    this.sitCushionScale = THREE.MathUtils.lerp(this.sitCushionScale, wantCushion ? 1 : 0, 1 - Math.exp(-12 * dt));
    if (this.sitCushionScale > 0.02) {
      this.sitCushion.visible = true;
      this.sitCushion.position.set(this.baoPos.x, 0, this.baoPos.z - 0.02);
      this.sitCushion.scale.setScalar(this.sitCushionScale);
    } else {
      this.sitCushion.visible = false;
    }

    const sitY = !this.ridingVehicle && this.currentPose === 'sit_bike'
      ? 0.25
      : !this.ridingVehicle && this.currentPose === 'sit_car'
        ? 0.22
        : 0;
    const sitZ = !this.ridingVehicle && this.currentPose === 'sit_bike'
      ? -0.08
      : !this.ridingVehicle && this.currentPose === 'sit_car'
        ? -0.04
        : 0;

    g.bodyPivot.position.set(
      this.baoPos.x,
      this.baoPos.y + sitY + poseOffsetY + vehicleLiftY,
      this.baoPos.z + sitZ,
    );
    g.bodyPivot.rotation.y = this.baoFacing + spinY;
    g.bodyPivot.scale.set(squashX, squashY, squashX);

    this.shadowDisc.position.set(this.baoPos.x, 0.004, this.baoPos.z);
  }

  private stepProceduralRig(dt: number, motionScale: number): void {
    const rig = this.rig;
    if (!rig) return;

    rig.root.rotation.y = this.currentYaw;
    rig.root.rotation.x = this.currentPitch;

    const sitY = this.currentPose === 'sit_bike' ? 0.27 : this.currentPose === 'sit_car' ? 0.24 : 0;
    const sitZ = this.currentPose === 'sit_bike' ? -0.1 : this.currentPose === 'sit_car' ? -0.05 : 0;
    const breath = Math.sin(this.elapsed * 2.4) * 0.012;

    let jumpY = 0;
    let squashX = 1;
    let squashY = 1;
    let armLRotZ = -0.12 + Math.sin(this.elapsed * 2.2) * 0.04;
    let armRRotZ = 0.12 - Math.sin(this.elapsed * 2.2) * 0.04;
    let armRRotX = 0;
    let headTiltZ = Math.sin(this.elapsed * 1.4) * 0.032;

    if (this.reactTime > 0) {
      this.reactTime = Math.max(0, this.reactTime - dt);
      const p = 1 - this.reactTime / 1.05;
      const env = Math.sin(p * Math.PI);

      if (this.reactKind === 'pet_head') {
        squashY = 1 - env * 0.08;
        squashX = 1 + env * 0.07;
        headTiltZ = Math.sin(p * Math.PI * 3) * 0.12;
      } else if (this.reactKind === 'tickle') {
        headTiltZ = Math.sin(p * Math.PI * 5) * 0.16;
        armLRotZ = -0.65 * env;
        armRRotZ = 0.65 * env;
        jumpY = Math.abs(Math.sin(p * Math.PI * 2)) * 0.055;
      } else if (this.reactKind === 'celebrate') {
        jumpY = Math.sin(p * Math.PI) * 0.16;
        armLRotZ = -0.95 * env;
        armRRotZ = 0.95 * env;
      } else if (this.reactKind === 'sip') {
        armRRotX = -env * 1.1;
        armRRotZ = 0.55 * env;
        headTiltZ = env * 0.1;
      } else if (this.reactKind === 'wave_prop') {
        armRRotZ = 0.72 + Math.sin(p * Math.PI * 4) * 0.32;
        armRRotX = -0.3;
      } else if (this.reactKind === 'equip_pop') {
        const spring = Math.sin(p * Math.PI * 2) * (1 - p) * 0.13;
        squashY = 1 + spring;
        squashX = 1 - spring * 0.6;
      }
    } else {
      this.reactKind = 'none';
    }

    if (this.mood === 'wave' && this.reactKind === 'none') {
      armRRotZ = 0.82 + Math.sin(this.elapsed * 5.8) * 0.28;
    } else if (this.mood === 'celebrate' && this.reactKind === 'none') {
      armLRotZ = -0.82 - Math.sin(this.elapsed * 5) * 0.16;
      armRRotZ = 0.82 + Math.sin(this.elapsed * 5) * 0.16;
      jumpY += Math.abs(Math.sin(this.elapsed * 4.5)) * 0.045;
    }

    if (this.currentPose !== 'stand') {
      rig.legL.rotation.x = -1.1;
      rig.legR.rotation.x = -1.1;
      if (this.reactKind === 'none') {
        armLRotZ = 0.18;
        armRRotZ = -0.18;
        rig.armL.rotation.x = -0.78;
        armRRotX = -0.78;
      }
      rig.vehicleMount.traverse((o) => {
        if (o.userData.spinWheel) {
          o.rotation.x += dt * 2.2 * motionScale;
        }
      });
    } else {
      rig.legL.rotation.x = 0;
      rig.legR.rotation.x = 0;
      rig.armL.rotation.x = 0;
    }

    rig.bodyPivot.position.set(0, sitY + breath + jumpY, sitZ);
    rig.bodyPivot.scale.set(squashX, squashY, squashX);

    rig.armL.rotation.z = THREE.MathUtils.lerp(rig.armL.rotation.z, armLRotZ, 0.2);
    rig.armR.rotation.z = THREE.MathUtils.lerp(rig.armR.rotation.z, armRRotZ, 0.2);
    rig.armR.rotation.x = THREE.MathUtils.lerp(rig.armR.rotation.x, armRRotX, 0.2);

    const lookYaw = this.dragging ? 0 : THREE.MathUtils.clamp(this.pointerNdc.x * 0.25, -0.3, 0.3);
    const lookPitch = this.dragging ? 0 : THREE.MathUtils.clamp(-this.pointerNdc.y * 0.14, -0.16, 0.16);
    rig.headGroup.rotation.y = THREE.MathUtils.lerp(rig.headGroup.rotation.y, lookYaw, 0.1);
    rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, lookPitch, 0.1);
    rig.headGroup.rotation.z = THREE.MathUtils.lerp(rig.headGroup.rotation.z, headTiltZ, 0.14);

    const earWiggle = Math.sin(this.elapsed * 3.0) * 0.035 + (this.reactKind === 'pet_head' ? 0.14 : 0);
    rig.earL.rotation.z = 0.22 + earWiggle;
    rig.earR.rotation.z = -0.22 - earWiggle;

    const browLift = this.mood === 'celebrate' || this.reactKind === 'celebrate' ? 0.014 : 0;
    rig.browL.position.y = THREE.MathUtils.lerp(rig.browL.position.y, 0.112 + browLift, 0.15);
    rig.browR.position.y = THREE.MathUtils.lerp(rig.browR.position.y, 0.112 + browLift, 0.15);

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress = 1;
      this.blinkTimer = 2.6 + Math.random() * 2.8;
    }
    let eyeScaleY = 1;
    if (this.blinkProgress > 0) {
      this.blinkProgress = Math.max(0, this.blinkProgress - dt * 7.5);
      eyeScaleY = 0.12 + Math.abs(this.blinkProgress - 0.5) * 1.76;
    }
    if (this.reactKind === 'pet_head' || this.mood === 'love') {
      eyeScaleY = Math.min(eyeScaleY, 0.58);
    }
    rig.eyeL.scale.y = eyeScaleY;
    rig.eyeR.scale.y = eyeScaleY;

    const isOpenMouth = this.mood === 'celebrate' || this.reactKind === 'celebrate' || this.reactKind === 'tickle';
    const isSipMouth = this.reactKind === 'sip';
    rig.mouthHappy.visible = !isOpenMouth && !isSipMouth;
    rig.mouthOpen.visible = isOpenMouth;
    rig.mouthO.visible = isSipMouth;

    const blushExtra = this.mood === 'love' || this.reactKind === 'pet_head' ? 0.35 : 0;
    (rig.blushL.material as THREE.MeshPhysicalMaterial).opacity = blushExtra;
    (rig.blushR.material as THREE.MeshPhysicalMaterial).opacity = blushExtra;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObs?.disconnect();
    this.intersectObs?.disconnect();

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    canvas.removeEventListener('pointerleave', this.onPointerLeaveBound);
    canvas.removeEventListener('wheel', this.onWheelBound);
    canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);

    this.fx.dispose();
    this.groundHitMesh.parent?.remove(this.groundHitMesh);
    this.shadowDisc.parent?.remove(this.shadowDisc);
    this.sitCushion.parent?.remove(this.sitCushion);
    if (this.glbRig) {
      this.glbRig.mixer?.stopAllAction();
      disposeObject3D(this.glbRig.root);
      this.glbRig = null;
    }
    if (this.rig) {
      disposeObject3D(this.rig.root);
      this.rig = null;
    }
    disposeObject3D(this.groundHitMesh);
    disposeObject3D(this.shadowDisc);
    disposeObject3D(this.sitCushion);
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    canvas.remove();
  }
}
