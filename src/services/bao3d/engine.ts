import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BaoMood } from '../../components/BaoMascot';
import type { BaoWardrobe, WardrobeSlot } from '../db';
import { getShopItem } from '../shopCatalog';
import { loadCharacterGlb, loadModularGlb } from './assetLoader';
import { MASTER_BAO_GLB_PATH } from './probeGlb';
import { buildProceduralClayBao } from './baoRig';
import { getBao3DSpec } from './catalog3d';
import { applyChromaToObject, disposeObject3D } from './clayMaterial';
import { Bao3DEffects } from './effects';
import { bindSkinnedOutfitToMaster, buildGlbBaoRig, type BaoGlbRigHandle } from './glbRig';
import { buildProceduralItem, buildProceduralOutfitSleeves } from './proceduralItems';
import type {
  Bao3DReadyInfo,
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
    css: 'linear-gradient(160deg,#D8F3DC 0%,#B7E4C7 55%,#FFF8E7 100%)',
    keyColor: 0xf4ffe8,
    fillColor: 0xb7e4c7,
    hemiSky: 0xe8fff0,
    hemiGround: 0x95d5b2,
  },
  'boba-cafe': {
    css: 'linear-gradient(160deg,#FFE5EC 0%,#FFF1D6 100%)',
    keyColor: 0xfff0df,
    fillColor: 0xffd6e0,
    hemiSky: 0xfff5f0,
    hemiGround: 0xf7d6bf,
  },
  'lantern-street': {
    css: 'linear-gradient(160deg,#3C1B33 0%,#7F2942 52%,#F4A261 100%)',
    keyColor: 0xffcb8c,
    fillColor: 0xff8fab,
    hemiSky: 0xffb5a7,
    hemiGround: 0x4a2038,
  },
  'starry-night': {
    css: 'linear-gradient(160deg,#162040 0%,#2B3A67 55%,#4C5F9E 100%)',
    keyColor: 0xe0f2ff,
    fillColor: 0x93c5fd,
    hemiSky: 0x9ec5fe,
    hemiGround: 0x1e294d,
  },
  'west-lake-bg': {
    css: 'linear-gradient(160deg,#D8F3F5 0%,#FFE8EE 60%,#FFF5DB 100%)',
    keyColor: 0xfff3eb,
    fillColor: 0xc8f0f4,
    hemiSky: 0xfff6f9,
    hemiGround: 0xcdeae5,
  },
  'great-wall-bg': {
    css: 'linear-gradient(160deg,#CDEAC0 0%,#A8DADC 52%,#FFF3D6 100%)',
    keyColor: 0xfff6e5,
    fillColor: 0xbfe6e8,
    hemiSky: 0xf4fff8,
    hemiGround: 0x9bc5a2,
  },
  'forbidden-city-bg': {
    css: 'linear-gradient(160deg,#7F1D1D 0%,#C1121F 50%,#FFC531 100%)',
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
    { zh: '准备去旅行啦！', py: 'Zhǔn bèi qù lǚ xíng la!', vi: 'Sẵn sàng vi vu 36 thành phố nào!' },
  ],
  body: [
    { zh: '一起学中文吧！', py: 'Yì qǐ xué Zhōng wén ba!', vi: 'Cùng học tiếng Trung nhé!' },
  ],
};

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
  private sourceMode: BaoStageSourceMode = 'procedural';
  private fx: Bao3DEffects;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private shadowDisc: THREE.Mesh;

  private wardrobe: BaoWardrobe;
  private chromas: Record<string, string>;
  private mood: BaoMood;
  private reducedMotion: boolean;
  private interactive: boolean;
  private onTap?: (ev: BaoTapEvent) => void;
  private onReady?: (info: Bao3DReadyInfo) => void;

  private mountedSlots = new Map<WardrobeSlot, { id: string; objects: THREE.Object3D[]; isStandee?: boolean }>();
  private activeSkinPath = MASTER_BAO_GLB_PATH;
  private currentPose: BaoPoseOverride = 'stand';
  private syncToken = 0;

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
  private pointerNdc = new THREE.Vector2(0, 0);
  private dragging = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerPos = { x: 0, y: 0 };
  private dragDistance = 0;
  private raycaster = new THREE.Raycaster();

  // Reaction & blink timers
  private blinkTimer = 2.4;
  private blinkProgress = 0;
  private reactTime = 0;
  private reactKind: 'none' | 'pet_head' | 'tickle' | 'sip' | 'wave_prop' | 'celebrate' | 'equip_pop' = 'none';
  private quoteCounter = 0;

  // Bound event listeners
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onPointerLeaveBound: () => void;
  private onVisibilityBound: () => void;

  constructor(container: HTMLElement, opts: Bao3DStageOptions) {
    this.container = container;
    this.wardrobe = { ...opts.wardrobe };
    this.chromas = { ...(opts.chromas ?? {}) };
    this.mood = opts.mood ?? 'happy';
    this.reducedMotion = !!opts.reducedMotion;
    this.interactive = opts.interactive !== false;
    this.onTap = opts.onTap;
    this.onReady = opts.onReady;

    const width = Math.max(container.clientWidth || 300, 160);
    const height = Math.max(opts.height ?? container.clientHeight ?? 260, 180);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    this.camera.position.set(0, 0.72, 2.55);
    this.camera.lookAt(0, 0.52, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    // Hộp đèn studio PMREM giúp chất liệu nhựa mịn Pop Mart lên ánh mềm đẹp như ảnh studio
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.55;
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

    this.fx = new Bao3DEffects();
    this.scene.add(this.fx.group);

    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerUpBound = (e) => this.handlePointerUp(e);
    this.onPointerLeaveBound = () => {
      this.pointerNdc.set(0, 0);
      this.dragging = false;
      this.renderer.domElement.style.cursor = this.interactive ? 'grab' : 'default';
    };
    this.onVisibilityBound = () => this.updateLoopState();

    if (this.interactive) {
      canvas.addEventListener('pointerdown', this.onPointerDownBound);
      window.addEventListener('pointermove', this.onPointerMoveBound);
      window.addEventListener('pointerup', this.onPointerUpBound);
      canvas.addEventListener('pointerleave', this.onPointerLeaveBound);
    }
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
      this.glbRig = buildGlbBaoRig(loaded.scene, loaded.animations);
      this.sourceMode = 'glb';
      this.scene.add(this.glbRig.root);
      await this.syncWardrobe(this.wardrobe, this.chromas, false);
      this.setMood(this.mood, false);
      this.onReady?.({
        source: 'glb',
        animations: this.glbRig.clipNames,
        hasSkeleton: !!this.glbRig.skeleton,
      });
    } else {
      this.rig = buildProceduralClayBao();
      this.sourceMode = 'procedural';
      this.scene.add(this.rig.root);
      await this.syncWardrobe(this.wardrobe, this.chromas, false);
      this.setMood(this.mood, false);
      this.onReady?.({
        source: 'procedural',
        animations: [],
        hasSkeleton: false,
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

  /** Cập nhật tủ đồ + bảng màu Chroma tại chỗ không cần tạo lại WebGL. */
  async syncWardrobe(
    nextWardrobe: BaoWardrobe,
    nextChromas?: Record<string, string>,
    triggerPop = true,
  ): Promise<void> {
    if (this.disposed) return;
    const token = ++this.syncToken;
    this.wardrobe = { ...nextWardrobe };
    if (nextChromas) {
      this.chromas = { ...nextChromas };
    }

    if (!this.activeRoot) {
      this.applyBgTheme(this.wardrobe.bg || 'default');
      return;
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
          this.scene.remove(this.glbRig.root);
          disposeObject3D(this.glbRig.root);
          this.glbRig = buildGlbBaoRig(nextSkin.scene, nextSkin.animations);
          this.activeSkinPath = desiredSkin;
          this.scene.add(this.glbRig.root);
        }
      }
    }

    const slots: WardrobeSlot[] = ['hat', 'glasses', 'outfit', 'prop', 'shoes', 'xe', 'nha', 'bg'];
    let changedAny = false;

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
          isStandee: inst.isStandee || inst.isShowcaseGlb,
        });
        this.applyChromaForSlot(slot, targetId);
        changedAny = true;
      }
    }

    this.applyCompatibilityRules();
    this.refreshRarityFx();

    if (changedAny && triggerPop) {
      this.triggerReaction('equip_pop');
      this.fx.spawnTapBurst(new THREE.Vector3(0, 0.58, 0.15));
    }
  }

  /**
   * Chuẩn hóa mọi file `.glb` phụ kiện/xe/nhà (Kenney CC0, TRELLIS, Blender) về đúng tỷ lệ so với
   * Bao cao 1.04m, đặt đáy chạm đất y = 0 và tránh hoàn toàn cắt xuyên thân Bao.
   */
  private normalizeMountedGlb(
    obj: THREE.Group,
    slot: WardrobeSlot,
    spec?: ReturnType<typeof getBao3DSpec>,
  ): THREE.Group {
    const wrapper = new THREE.Group();
    wrapper.name = `GlbItem_${spec?.id ?? slot}`;
    wrapper.add(obj);
    obj.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const fit = spec?.glbFit;
    const defaultSize =
      slot === 'nha' ? 1.55 : slot === 'xe' ? 0.96 : slot === 'prop' ? 0.28 : slot === 'hat' ? 0.42 : 0.35;
    const targetSize = fit?.targetSize ?? defaultSize;
    const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
    const refDim = slot === 'nha' ? Math.max(size.y, maxDim * 0.65) : maxDim;
    const scale = targetSize / refDim;

    obj.scale.multiplyScalar(scale);
    obj.updateMatrixWorld(true);

    const normBox = new THREE.Box3().setFromObject(obj);
    const normCenter = new THREE.Vector3();
    const normSize = new THREE.Vector3();
    normBox.getCenter(normCenter);
    normBox.getSize(normSize);

    const groundY = fit?.groundY ?? (slot === 'nha' || slot === 'xe');
    obj.position.x -= normCenter.x;
    obj.position.z -= normCenter.z;
    if (groundY) {
      obj.position.y -= normBox.min.y;
    } else {
      obj.position.y -= normCenter.y;
    }

    if (fit?.rotationY !== undefined) {
      wrapper.rotation.y = fit.rotationY;
    } else if (slot === 'xe') {
      wrapper.rotation.y = 0.52;
    }

    if (slot === 'nha') {
      // Sân 3D mở rộng: đẩy mặt tiền nhà lùi sau z = -1.08 để sân trước rộng rãi cho Bao, xe và cảnh nền
      const frontClearZ = -1.08 - normSize.z * 0.5;
      wrapper.position.set(0, 0, frontClearZ);
    } else if (slot === 'xe') {
      // Đặt xe/thuyền rộng thoáng ở sân trước bên trái, tách hẳn khỏi tay Bao và mặt tiền nhà
      const leftClearX = -Math.max(1.02, 0.54 + normSize.x * 0.5);
      wrapper.position.set(leftClearX, 0, 0.28);
    } else if (fit?.position) {
      wrapper.position.set(fit.position[0], fit.position[1], fit.position[2]);
    }

    return wrapper;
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

    const loadGlbOnly = async (): Promise<THREE.Group | null> => {
      if (!glbPath) return null;
      const glb = await loadModularGlb(glbPath, { metallic });
      if (!glb) return null;
      return this.normalizeMountedGlb(glb, slot, spec);
    };

    const loadOne = async (): Promise<{ obj: THREE.Group | null; fromGlb: boolean }> => {
      const glb = await loadGlbOnly();
      if (glb) return { obj: glb, fromGlb: true };
      return { obj: buildProceduralItem(itemId), fromGlb: false };
    };

    if (slot === 'shoes') {
      const loaded = await loadOne();
      if (!loaded.obj) return { objects: [] };
      const left = loaded.obj;
      const right = left.clone(true);
      right.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.material = Array.isArray(c.material) ? c.material.map((m) => m.clone()) : c.material.clone();
        }
      });
      sockets.socket_foot_L.add(left);
      sockets.socket_foot_R.add(right);
      return { objects: [left, right] };
    }

    const loaded = await loadOne();
    if (!loaded.obj) return { objects: [] };
    const obj = loaded.obj;

    const mounted: THREE.Object3D[] = [obj];

    if (slot === 'hat' || slot === 'glasses' || slot === 'prop') {
      const socketName =
        spec?.socket ?? (slot === 'hat' ? 'socket_hat' : slot === 'glasses' ? 'socket_glasses' : 'socket_hand_R');
      obj.traverse((c) => {
        c.userData.tapZone = slot === 'prop' ? 'prop' : 'head';
      });
      sockets[socketName].add(obj);
    } else if (slot === 'outfit') {
      if (spec?.socket === 'socket_back') {
        sockets.socket_back.add(obj);
      } else if (this.glbRig && bindSkinnedOutfitToMaster(obj, this.glbRig)) {
        // Quần áo SkinnedMesh đồng bộ trực tiếp với bộ xương Mixamo của bao-master.glb
        this.glbRig.characterPivot.add(obj);
      } else if (this.activeOutfitMount) {
        this.activeOutfitMount.add(obj);
        if (!glbPath && this.rig) {
          const sleeves = buildProceduralOutfitSleeves(itemId);
          if (sleeves) {
            this.rig.sleeveMountL.add(sleeves.left);
            this.rig.sleeveMountR.add(sleeves.right);
            mounted.push(sleeves.left, sleeves.right);
          }
        }
      }
    } else if (slot === 'xe' && this.activeVehicleMount) {
      this.activeVehicleMount.add(obj);
    } else if (slot === 'nha' && this.activeRoomMount) {
      this.activeRoomMount.add(obj);
    }

    return { objects: mounted, isShowcaseGlb: loaded.fromGlb };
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
    const xeSpec = getBao3DSpec(this.wardrobe.xe);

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
    const nextPose: BaoPoseOverride =
      mountedXe && !mountedXe.isStandee ? (xeSpec?.poseOverride ?? 'stand') : 'stand';
    const poseChanged = nextPose !== this.currentPose;
    this.currentPose = nextPose;

    if (this.glbRig?.mixer && poseChanged) {
      if (this.currentPose !== 'stand') {
        this.glbRig.playAction('sit', { loop: true });
      } else {
        this.glbRig.playAction('idle', { loop: true });
      }
    }

    const hasSideShowcase = !!mountedXe || !!mountedOutfit?.isStandee;
    const hasRoom = !!this.mountedSlots.get('nha');
    const hasScenery = !!this.mountedSlots.get('bg');

    const targetZ =
      hasRoom && hasSideShowcase
        ? 4.65
        : hasRoom
          ? 4.05
          : hasSideShowcase
            ? 3.55
            : hasScenery
              ? 3.05
              : 2.65;
    const targetY =
      hasRoom && hasSideShowcase
        ? 1.16
        : hasRoom
          ? 1.04
          : hasSideShowcase
            ? 0.90
            : hasScenery
              ? 0.80
              : 0.72;
    this.camera.position.set(hasSideShowcase ? -0.16 : 0, targetY, targetZ);
    this.camera.lookAt(hasSideShowcase ? -0.16 : 0, hasRoom ? 0.54 : 0.50, hasRoom ? -0.22 : 0);
    this.shadowDisc.visible = !hasRoom;
  }

  private applyBgTheme(bgId: string): void {
    const theme = BG_THEMES[bgId] ?? BG_THEMES.default;
    this.container.style.background = theme.css;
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

  resetView(): void {
    this.targetYaw = 0;
    this.targetPitch = 0.04;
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

  private triggerReaction(kind: Bao3DController['reactKind']): void {
    this.reactKind = kind;
    this.reactTime = 1.05;

    if (this.glbRig?.mixer) {
      if (kind === 'celebrate') {
        this.glbRig.playAction('celebrate', { loop: false });
      } else if (kind === 'wave_prop') {
        this.glbRig.playAction('wave', { loop: false });
      } else if (kind === 'pet_head' || kind === 'tickle' || kind === 'sip') {
        this.glbRig.playAction('react', { loop: false });
      }
    }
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
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerPos.x;
    const dy = e.clientY - this.lastPointerPos.y;
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    this.dragDistance += Math.hypot(dx, dy);

    this.targetYaw += dx * 0.011;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.004, -0.22, 0.36);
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

    let zone: BaoTapZone = 'head';
    let hitPoint = new THREE.Vector3(0, 0.65, 0.15);
    if (hits.length > 0) {
      const hit = hits[0];
      hitPoint = hit.point.clone();
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (cur.userData.tapZone) {
          zone = cur.userData.tapZone as BaoTapZone;
          break;
        }
        cur = cur.parent;
      }
    }

    const checkOrder: WardrobeSlot[] =
      zone === 'prop'
        ? ['prop', 'xe', 'hat', 'outfit', 'nha']
        : ['prop', 'xe', 'hat', 'outfit', 'glasses', 'nha'];

    let activeSpecId: string | undefined;
    let customQuote: { zh: string; py: string; vi: string } | undefined;

    for (const slot of checkOrder) {
      const id = this.wardrobe[slot];
      const spec = getBao3DSpec(id);
      if (spec?.interaction && (zone === 'prop' || this.quoteCounter % 2 === 0)) {
        activeSpecId = spec.id;
        customQuote = { zh: spec.interaction.zh, py: spec.interaction.py, vi: spec.interaction.vi };
        if (spec.interaction.anim === 'sip') this.triggerReaction('sip');
        else if (spec.interaction.anim === 'wave_prop') this.triggerReaction('wave_prop');
        else if (spec.interaction.anim === 'sparkle') this.triggerReaction('celebrate');
        else this.triggerReaction('pet_head');
        break;
      }
    }

    if (!customQuote) {
      const pool = ZONE_QUOTES[zone] ?? ZONE_QUOTES.body;
      customQuote = pool[this.quoteCounter % pool.length];
      if (zone === 'belly') this.triggerReaction('tickle');
      else if (zone === 'feet') this.triggerReaction('celebrate');
      else this.triggerReaction('pet_head');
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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private updateLoopState(): void {
    const shouldRun = !this.disposed && !document.hidden && this.visibleInViewport;
    if (shouldRun && this.rafId === null) {
      this.clock.getDelta();
      const tick = () => {
        if (this.disposed) return;
        this.rafId = window.requestAnimationFrame(tick);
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

    if (this.glbRig) {
      this.stepGlbRig(dt, motionScale);
    } else if (this.rig) {
      this.stepProceduralRig(dt, motionScale);
    }

    this.fx.update(dt * motionScale, this.elapsed);
    this.renderer.render(this.scene, this.camera);
  }

  private stepGlbRig(dt: number, motionScale: number): void {
    const g = this.glbRig;
    if (!g) return;

    g.root.rotation.y = this.currentYaw;
    g.root.rotation.x = this.currentPitch;

    if (g.mixer) {
      g.mixer.update(dt * motionScale);
    }

    const sitY = this.currentPose === 'sit_bike' ? 0.25 : this.currentPose === 'sit_car' ? 0.22 : 0;
    const sitZ = this.currentPose === 'sit_bike' ? -0.08 : this.currentPose === 'sit_car' ? -0.04 : 0;
    const breath = g.mixer ? 0 : Math.sin(this.elapsed * 2.3) * 0.01;
    const breathScaleY = g.mixer ? 1 : 1 + Math.sin(this.elapsed * 2.3) * 0.015;

    let jumpY = 0;
    let squashX = 1;
    let squashY = breathScaleY;

    if (this.reactTime > 0) {
      this.reactTime = Math.max(0, this.reactTime - dt);
      const p = 1 - this.reactTime / 1.05;
      const env = Math.sin(p * Math.PI);

      if (this.reactKind === 'pet_head') {
        squashY *= 1 - env * 0.06;
        squashX = 1 + env * 0.05;
      } else if (this.reactKind === 'tickle') {
        jumpY = Math.abs(Math.sin(p * Math.PI * 2)) * 0.045;
      } else if (this.reactKind === 'celebrate' && !g.actions.celebrate) {
        jumpY = Math.sin(p * Math.PI) * 0.14;
      } else if (this.reactKind === 'equip_pop') {
        const spring = Math.sin(p * Math.PI * 2) * (1 - p) * 0.11;
        squashY *= 1 + spring;
        squashX = 1 - spring * 0.5;
      }
    } else {
      this.reactKind = 'none';
    }

    if (this.currentPose !== 'stand') {
      g.vehicleMount.traverse((o) => {
        if (o.userData.spinWheel) {
          o.rotation.x += dt * 2.2 * motionScale;
        }
      });
    }

    g.bodyPivot.position.set(0, sitY + breath + jumpY, sitZ);
    g.bodyPivot.scale.set(squashX, squashY, squashX);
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
    document.removeEventListener('visibilitychange', this.onVisibilityBound);

    this.fx.dispose();
    if (this.glbRig) {
      this.glbRig.mixer?.stopAllAction();
      disposeObject3D(this.glbRig.root);
      this.glbRig = null;
    }
    if (this.rig) {
      disposeObject3D(this.rig.root);
      this.rig = null;
    }
    disposeObject3D(this.shadowDisc);
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    canvas.remove();
  }
}
