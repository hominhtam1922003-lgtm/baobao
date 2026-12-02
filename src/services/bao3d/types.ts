import type * as THREE from 'three';
import type { BaoMood } from '../../components/BaoMascot';
import type { BaoWardrobe, WardrobeSlot } from '../db';
import type { ItemRarity } from '../shopCatalog';

/** 8 điểm neo chuẩn khớp 100% với file khuôn Blender Bao_Master.blend. */
export type BaoSocketName =
  | 'socket_hat'
  | 'socket_glasses'
  | 'socket_hand_R'
  | 'socket_hand_L'
  | 'socket_back'
  | 'socket_foot_L'
  | 'socket_foot_R'
  | 'socket_seat';

export type BaoPoseOverride = 'stand' | 'sit_bike' | 'sit_car';

export type BaoTapZone = 'head' | 'belly' | 'prop' | 'feet' | 'body' | 'vehicle' | 'house' | 'ground';

export type BaoInteractivePose =
  | 'idle'
  | 'wave'
  | 'cheer'
  | 'walk'
  | 'sit'
  | 'use_prop'
  | 'kungfu'
  | 'dance'
  | 'sleep'
  | 'photo';

export interface BaoPosePreset {
  id: BaoInteractivePose;
  label: string;
  emoji: string;
  zh: string;
  py: string;
  vi: string;
}

export interface BaoChromaOption {
  id: string;
  label: string;
  hex: string;
  accentHex?: string;
}

export interface BaoItemInteraction {
  zh: string;
  py: string;
  vi: string;
  anim: 'sip' | 'wave_prop' | 'bounce' | 'sparkle';
}

export type BaoRarityFxKind = 'none' | 'sakura' | 'gold' | 'stars' | 'lantern';

export interface Bao3DItemSpec {
  id: string;
  slot: WardrobeSlot;
  /** Đường dẫn file .glb tương đối từ BASE_URL (nếu đã xuất từ Blender/TRELLIS/CC0). */
  glbPath?: string;
  /** Căn chuẩn kích thước & vị trí tự động khi nạp file .glb từ bên ngoài (Kenney CC0, TRELLIS, Blender). */
  glbFit?: {
    /** Kích thước mục tiêu (mét) theo trục fitAxis. Bỏ trống hoặc 0 khi preservePivot=true để giữ nguyên tỷ lệ 1:1 mét từ Blender. */
    targetSize?: number;
    /** Giữ nguyên điểm gốc (0,0,0) đã đặt chuẩn theo đặc tả socket trong Blender thay vì tự căn tâm bounding-box. */
    preservePivot?: boolean;
    /** Trục tham chiếu để quy đổi targetSize ('max' mặc định; 'x' cho kính/áo; 'y' cho nhà; 'z' cho giày). */
    fitAxis?: 'max' | 'x' | 'y' | 'z';
    position?: [number, number, number];
    rotationY?: number;
    groundY?: boolean;
    /** Tự lật gương trục X khi nhân bản giày GLB 1 chiếc sang chân phải (mặc định true). */
    mirrorRight?: boolean;
  };
  /** Đường dẫn tượng Bao Full Skin .glb (mặc nguyên bộ Hán phục / Múa rồng / Pass Mùa, thay toàn thân không lẹm tay áo). */
  skinGlbPath?: string;
  /** Socket gắn vào khi là phụ kiện cứng; 'outfit' dùng khớp thân; 'xe'/'nha'/'bg' là sân khấu. */
  socket?: BaoSocketName;
  /** Ẩn/cụp tai gấu để tránh xuyên lưới khi đội mũ trùm. */
  hideEars?: boolean;
  /** Ẩn chỏm tóc đỉnh đầu để không đâm xuyên qua mũ. */
  hideHairTuft?: boolean;
  /** Co/ẩn thân trần bên dưới khi mặc áo kín. */
  hideTorso?: boolean;
  /** Ẩn các sub-mesh cụ thể trên bao-master.glb (khớp theo tên không phân biệt hoa thường). */
  hideBodyMeshes?: string[];
  /** Khi trang bị xe cộ, Bao tự chuyển tư thế ngồi lên ghế xe. */
  poseOverride?: BaoPoseOverride;
  /** Giữ ánh kim (vương miện, rồng vàng...) thay vì chuẩn hóa đất nặn lì. */
  metallic?: boolean;
  /** Các bảng màu Chroma đổi tức thì với 0đ vẽ thêm. */
  chromas?: BaoChromaOption[];
  /** Hiệu ứng hạt 3D theo độ hiếm. */
  rarityFx?: BaoRarityFxKind;
  /** Phản ứng riêng khi chạm vào Bao lúc đang mang món này. */
  interaction?: BaoItemInteraction;
}

export interface BaoTapEvent {
  zone: BaoTapZone;
  itemId?: string;
  quote: { zh: string; py: string; vi: string };
}

export interface Bao3DStateSnapshot {
  wardrobe: BaoWardrobe;
  mood: BaoMood;
  chromas: Record<string, string>;
  focusRarity?: ItemRarity;
}

export type BaoStageSourceMode = 'glb' | 'procedural';

export type BaoAnimKind = 'idle' | 'wave' | 'celebrate' | 'sit' | 'react';

export interface Bao3DReadyInfo {
  source: BaoStageSourceMode;
  animations: string[];
  hasSkeleton: boolean;
  autoRigged?: boolean;
}

export interface Bao3DStageOptions {
  height?: number;
  wardrobe: BaoWardrobe;
  mood?: BaoMood;
  chromas?: Record<string, string>;
  reducedMotion?: boolean;
  interactive?: boolean;
  initialPose?: BaoInteractivePose;
  onTap?: (ev: BaoTapEvent) => void;
  onReady?: (info: Bao3DReadyInfo) => void;
  onStateChange?: (state: { pose: BaoInteractivePose; ridingVehicle: boolean; hasVehicle: boolean }) => void;
}

export interface Bao3DRigHandles {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  bellyPatch: THREE.Mesh;
  headGroup: THREE.Group;
  hairTuft: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  armL: THREE.Group;
  armR: THREE.Group;
  sleeveMountL: THREE.Group;
  sleeveMountR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  tail: THREE.Mesh;
  eyeL: THREE.Group;
  eyeR: THREE.Group;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  blushL: THREE.Mesh;
  blushR: THREE.Mesh;
  mouthHappy: THREE.Group;
  mouthOpen: THREE.Group;
  mouthO: THREE.Mesh;
  sockets: Record<BaoSocketName, THREE.Group>;
  outfitMount: THREE.Group;
  vehicleMount: THREE.Group;
  roomMount: THREE.Group;
}
