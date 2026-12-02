import * as THREE from 'three';
import type { BaoMood } from '../../components/BaoMascot';
import type { BaoInteractivePose, BaoPosePreset } from './types';
import { findBoneByCandidates } from './glbRig';

export const BAO_POSE_PRESETS: BaoPosePreset[] = [
  {
    id: 'idle',
    label: 'Tự do',
    emoji: '🐼',
    zh: '我在这里陪你学中文！',
    py: 'Wǒ zài zhè lǐ péi nǐ xué Zhōng wén!',
    vi: 'Bao ở đây đồng hành học tiếng Trung cùng bạn!',
  },
  {
    id: 'wave',
    label: 'Chào hỏi',
    emoji: '👋',
    zh: '你好呀！今天学点什么？',
    py: 'Nǐ hǎo ya! Jīn tiān xué diǎn shén me?',
    vi: 'Xin chào! Hôm nay mình học bài nào đây?',
  },
  {
    id: 'cheer',
    label: 'Ăn mừng',
    emoji: '🎉',
    zh: '太棒了！加油加油！',
    py: 'Tài bàng le! Jiā yóu jiā yóu!',
    vi: 'Quá đỉnh luôn! Cố lên cố lên!',
  },
  {
    id: 'walk',
    label: 'Đi dạo',
    emoji: '🐾',
    zh: '一起去散步逛古城吧！',
    py: 'Yì qǐ qù sàn bù guàng gǔ chéng ba!',
    vi: 'Cùng Bao đi dạo phố cổ thư giãn nào!',
  },
  {
    id: 'sit',
    label: 'Ngồi nghỉ',
    emoji: '🪑',
    zh: '坐下来休息一会儿吧！',
    py: 'Zuò xià lái xiū xi yí huìr ba!',
    vi: 'Ngồi xuống nghỉ một chút lấy sức nha!',
  },
  {
    id: 'use_prop',
    label: 'Chơi đồ',
    emoji: '🎁',
    zh: '看我的宝贝好玩吗？',
    py: 'Kàn wǒ de bǎo bèi hǎo wán ma?',
    vi: 'Xem món đồ cưng của Bao có xịn không nè!',
  },
  {
    id: 'kungfu',
    label: 'Kung Fu',
    emoji: '🥋',
    zh: '嘿哈！功夫熊猫来啦！',
    py: 'Hēi hā! Gōng fu xióng māo lái la!',
    vi: 'Hây ha! Cao thủ gấu trúc Kung Fu xuất chiêu!',
  },
  {
    id: 'dance',
    label: 'Nhảy múa',
    emoji: '💃',
    zh: '跟着节奏一起跳吧！',
    py: 'Gēn zhe jié zòu yì qǐ tiào ba!',
    vi: 'Lắc lư nhảy múa theo điệu nhạc cùng Bao nào!',
  },
  {
    id: 'sleep',
    label: 'Ngủ gật',
    emoji: '😴',
    zh: '呼呼…学累了打个盹儿…',
    py: 'Hū hū… xué lèi le dǎ ge dǔnr…',
    vi: 'Khò khò… học chăm quá Bao chợp mắt chút xíu…',
  },
  {
    id: 'photo',
    label: 'Chụp ảnh',
    emoji: '✌️',
    zh: '茄子！拍张好看的照片吧！',
    py: 'Qié zi! Pāi zhāng hǎo kàn de zhào piàn ba!',
    vi: 'Cười lên nào! Tạo dáng chụp ảnh Photo Booth thôi!',
  },
];

export type BaoReactionKind =
  | 'none'
  | 'pet_head'
  | 'pet_rub'
  | 'tickle'
  | 'sip'
  | 'wave_prop'
  | 'celebrate'
  | 'equip_pop'
  | 'spin_jump'
  | 'knock_house';

export type BaoPropAnimStyle = 'sip' | 'fan' | 'wave' | 'flute' | 'brush' | 'umbrella' | 'default';

export function classifyPropAnimStyle(propId: string | undefined): BaoPropAnimStyle {
  if (!propId || propId === 'none') return 'default';
  if (propId === 'boba-tea' || propId === 'tanghulu' || propId === 'bamboo-shoot') return 'sip';
  if (propId === 'paper-fan') return 'fan';
  if (propId === 'jade-flute') return 'flute';
  if (propId === 'calligraphy-brush') return 'brush';
  if (propId === 'oil-paper-umbrella') return 'umbrella';
  if (
    propId === 'lantern-pin' ||
    propId === 'moon-staff' ||
    propId === 'rattle-drum' ||
    propId === 'paper-kite'
  ) {
    return 'wave';
  }
  return 'default';
}

interface BoneRestState {
  bone: THREE.Bone;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  restScale: THREE.Vector3;
  curRot: THREE.Vector3;
  curPosOff: THREE.Vector3;
  curScale: THREE.Vector3;
}

export interface PoseUpdateInput {
  dt: number;
  elapsed: number;
  motionScale: number;
  pose: BaoInteractivePose;
  mood: BaoMood;
  propId?: string;
  ridingVehicle: boolean;
  vehicleKind?: 'bike' | 'car' | 'boat' | 'balloon';
  isWalkingToTarget: boolean;
  lookYaw: number;
  lookPitch: number;
  reactKind: BaoReactionKind;
  reactProgress: number; // 0..1 when active, -1 when inactive
  petRubIntensity: number; // 0..1 continuous head-rub
}

export interface PoseBodyOutput {
  offsetY: number;
  spinY: number;
  squashX: number;
  squashY: number;
}

type BoneSlotKey =
  | 'hips'
  | 'spine'
  | 'head'
  | 'armL'
  | 'handL'
  | 'armR'
  | 'handR'
  | 'legL'
  | 'footL'
  | 'legR'
  | 'footR';

const BONE_SLOTS: Record<BoneSlotKey, string[]> = {
  hips: ['Hips', 'Pelvis', 'Root'],
  spine: ['Spine2', 'Spine1', 'Spine', 'Chest'],
  head: ['Head'],
  armL: ['LeftArm', 'UpperArm_L', 'Arm_L', 'Shoulder_L'],
  handL: ['LeftHand', 'Hand_L', 'Wrist_L'],
  armR: ['RightArm', 'UpperArm_R', 'Arm_R', 'Shoulder_R'],
  handR: ['RightHand', 'Hand_R', 'Wrist_R'],
  legL: ['LeftUpLeg', 'Thigh_L', 'Leg_L'],
  footL: ['LeftFoot', 'Foot_L'],
  legR: ['RightUpLeg', 'Thigh_R', 'Leg_R'],
  footR: ['RightFoot', 'Foot_R'],
};

/**
 * Bộ điều khiển 10 tư thế (Pose), cử chỉ phản ứng (Reaction), nhìn theo chuột (Look-At)
 * và hành vi tự nhiên (Autonomous Idle) dùng chung cho cả GPU Auto-Rig lẫn Mixamo Rig thật.
 */
export class BaoPoseController {
  private slots = new Map<BoneSlotKey, BoneRestState>();
  private curHipsOffset = new THREE.Vector3();
  private curSpinY = 0;

  // Chuỗi tiểu cử chỉ tự động khi người chơi không thao tác 5-8 giây
  private idleCooldown = 4.5;
  private microIdle: 'none' | 'tilt_curious' | 'mini_wave' | 'look_around' | 'happy_hop' = 'none';
  private microIdleTime = 0;
  private microIdleDuration = 1.6;
  private microIdleCounter = 0;

  constructor(bones: Map<string, THREE.Bone>) {
    (Object.keys(BONE_SLOTS) as BoneSlotKey[]).forEach((key) => {
      const bone = findBoneByCandidates(bones, BONE_SLOTS[key]);
      if (bone) {
        this.slots.set(key, {
          bone,
          restPos: bone.position.clone(),
          restRot: bone.rotation.clone(),
          restScale: bone.scale.clone(),
          curRot: new THREE.Vector3(0, 0, 0),
          curPosOff: new THREE.Vector3(0, 0, 0),
          curScale: new THREE.Vector3(1, 1, 1),
        });
      }
    });
  }

  get hasRiggedBones(): boolean {
    return this.slots.size >= 4;
  }

  resetToRest(): void {
    for (const s of this.slots.values()) {
      s.curRot.set(0, 0, 0);
      s.curPosOff.set(0, 0, 0);
      s.curScale.set(1, 1, 1);
      s.bone.rotation.copy(s.restRot);
      s.bone.position.copy(s.restPos);
      s.bone.scale.copy(s.restScale);
    }
    this.curHipsOffset.set(0, 0, 0);
    this.curSpinY = 0;
  }

  update(input: PoseUpdateInput): PoseBodyOutput {
    const {
      dt,
      elapsed,
      motionScale,
      pose,
      mood,
      propId,
      ridingVehicle,
      vehicleKind,
      isWalkingToTarget,
      lookYaw,
      lookPitch,
      reactKind,
      reactProgress,
      petRubIntensity,
    } = input;

    const t = elapsed;
    const targets: Record<BoneSlotKey, [number, number, number]> = {
      hips: [0, 0, 0],
      spine: [0, 0, 0],
      head: [0, 0, 0],
      armL: [0, 0, 0],
      handL: [0, 0, 0],
      armR: [0, 0, 0],
      handR: [0, 0, 0],
      legL: [0, 0, 0],
      footL: [0, 0, 0],
      legR: [0, 0, 0],
      footR: [0, 0, 0],
    };

    const hipsOff = new THREE.Vector3(0, 0, 0);
    const legLPosTarget = new THREE.Vector3(0, 0, 0);
    const legRPosTarget = new THREE.Vector3(0, 0, 0);
    const legScaleTarget = new THREE.Vector3(1, 1, 1);
    let bodyOffsetY = 0;
    let targetSpinY = 0;
    let squashX = 1;
    let squashY = 1;

    const effectivePose: BaoInteractivePose = isWalkingToTarget
      ? 'walk'
      : ridingVehicle
        ? 'sit'
        : pose;

    // 1. Nhịp thở cơ bản
    const breath = Math.sin(t * 2.3) * 0.008 * motionScale;
    hipsOff.y += breath;
    squashY = 1 + Math.sin(t * 2.3) * 0.014 * motionScale;

    // 2. Tư thế chính (10 pose)
    switch (effectivePose) {
      case 'idle': {
        const sway = Math.sin(t * 1.15) * 0.032 * motionScale;
        targets.spine[2] = sway;
        targets.head[2] = -sway * 0.8 + Math.sin(t * 1.55) * 0.025 * motionScale;
        targets.armL[2] = 0.06 + Math.sin(t * 2.1) * 0.04 * motionScale;
        targets.armR[2] = -0.06 - Math.sin(t * 2.1) * 0.04 * motionScale;

        // Tự chuyển tiểu cử chỉ sau vài giây để Bao luôn sinh động
        this.stepMicroIdle(dt * motionScale, reactKind !== 'none' || petRubIntensity > 0.05);
        if (this.microIdle !== 'none') {
          const mp = THREE.MathUtils.clamp(this.microIdleTime / this.microIdleDuration, 0, 1);
          const env = Math.sin(mp * Math.PI);
          if (this.microIdle === 'tilt_curious') {
            targets.head[2] += env * 0.22;
            targets.head[0] -= env * 0.06;
            targets.spine[2] += env * 0.06;
          } else if (this.microIdle === 'mini_wave') {
            targets.armR[2] += env * 0.82 + Math.sin(mp * Math.PI * 5) * 0.16 * env;
            targets.armR[0] -= env * 0.22;
            targets.head[2] -= env * 0.12;
          } else if (this.microIdle === 'look_around') {
            targets.head[1] += Math.sin(mp * Math.PI * 2) * 0.34;
            targets.spine[1] += Math.sin(mp * Math.PI * 2) * 0.1;
          } else if (this.microIdle === 'happy_hop') {
            bodyOffsetY += Math.abs(Math.sin(mp * Math.PI * 2)) * 0.065;
            targets.armL[2] -= env * 0.38;
            targets.armR[2] += env * 0.38;
          }
        }

        // Phản ánh tâm trạng (mood) nhẹ nhàng khi ở trạng thái tự do
        if (mood === 'wave') {
          targets.armR[2] = 0.82 + Math.sin(t * 5.6) * 0.22;
          targets.armR[0] = -0.22;
        } else if (mood === 'celebrate') {
          targets.armL[2] = -0.78 - Math.sin(t * 5.0) * 0.14;
          targets.armR[2] = 0.78 + Math.sin(t * 5.0) * 0.14;
          bodyOffsetY += Math.abs(Math.sin(t * 4.4)) * 0.045;
        }
        break;
      }

      case 'wave': {
        const wv = Math.sin(t * 6.5);
        targets.spine[2] = -0.06 + Math.sin(t * 2.2) * 0.025;
        targets.head[2] = -0.12 + wv * 0.035;
        targets.armR[2] = 0.68 + wv * 0.18;
        targets.armR[0] = -0.22;
        targets.handR[2] = wv * 0.18;
        targets.armL[2] = 0.08;
        bodyOffsetY += Math.abs(Math.sin(t * 3.25)) * 0.022;
        break;
      }

      case 'cheer': {
        const bounce = Math.abs(Math.sin(t * 5.6));
        bodyOffsetY += bounce * 0.095 * motionScale;
        targets.spine[0] = -0.05 + bounce * 0.04;
        targets.head[0] = -0.07;
        targets.head[2] = Math.sin(t * 5.6) * 0.09;
        targets.armL[2] = -0.68 - Math.sin(t * 8.0) * 0.14;
        targets.armR[2] = 0.68 + Math.sin(t * 8.0) * 0.14;
        targets.armL[0] = -0.16;
        targets.armR[0] = -0.16;
        targets.legL[0] = -bounce * 0.22;
        targets.legR[0] = -bounce * 0.22;
        squashY = 1 + (bounce - 0.35) * 0.075;
        squashX = 1 - (bounce - 0.35) * 0.035;
        break;
      }

      case 'walk': {
        const stride = Math.sin(t * 8.4);
        const hop = Math.abs(Math.cos(t * 8.4));
        bodyOffsetY += hop * 0.036 * motionScale;
        targets.hips[2] = stride * 0.06;
        targets.spine[1] = -stride * 0.1;
        targets.spine[0] = 0.06;
        targets.head[2] = -stride * 0.045;
        targets.legL[0] = stride * 0.44;
        targets.legR[0] = -stride * 0.44;
        targets.footL[0] = Math.max(0, -stride) * 0.18;
        targets.footR[0] = Math.max(0, stride) * 0.18;
        // Tay dáng chữ A vung ra trước/sau theo trục Y
        targets.armL[1] = -stride * 0.55;
        targets.armR[1] = -stride * 0.55;
        targets.armL[2] = 0.1;
        targets.armR[2] = -0.1;
        break;
      }

      case 'sit': {
        const cozy = Math.sin(t * 2.2);
        if (ridingVehicle) {
          if (vehicleKind === 'boat') {
            // Chèo thuyền rồng: 2 tay đưa ra trước nhịp chèo rõ ràng (trục Y + Z)
            const row = Math.sin(t * 4.6);
            hipsOff.y -= 0.025;
            targets.spine[0] = 0.1 + row * 0.1;
            targets.armL[1] = 0.72 + row * 0.35;
            targets.armR[1] = -0.72 - row * 0.35;
            targets.armL[2] = -0.22 + row * 0.16;
            targets.armR[2] = 0.22 - row * 0.16;
            targets.legL[0] = -0.65;
            targets.legR[0] = -0.65;
          } else if (vehicleKind === 'balloon') {
            // Đứng trong giỏ khinh khí cầu vẫy tay ngắm cảnh
            targets.armR[2] = 0.62 + Math.sin(t * 4.8) * 0.18;
            targets.armR[1] = -0.25;
            targets.armL[1] = 0.48;
            targets.head[1] = Math.sin(t * 1.4) * 0.24;
            targets.spine[2] = Math.sin(t * 1.8) * 0.05;
          } else {
            // Lái ô tô / xe máy / xe đạp / tàu hỏa: 2 tay vươn thẳng cầm vô-lăng phía trước
            const steer = Math.sin(t * 3.2) * 0.16;
            hipsOff.y -= 0.035;
            targets.spine[0] = 0.06;
            targets.spine[2] = steer * 0.3;
            targets.head[2] = -steer * 0.35;
            targets.legL[0] = -1.15;
            targets.legR[0] = -1.15;
            targets.legL[2] = -0.18;
            targets.legR[2] = 0.18;
            targets.armL[1] = 0.92;
            targets.armR[1] = -0.92;
            targets.armL[2] = -0.34 + steer;
            targets.armR[2] = 0.34 + steer;
          }
        } else {
          // Dáng gấu trúc ngồi bệt chuẩn ảnh mẫu:
          // - Mông tròn hạ sát xuống chiếu mây tre (y ≈ 0.02m), ngả lưng thư giãn
          // - 2 chân trượt ra trước bụng + mở chữ V hai bên để lộ rõ 2 bàn chân đen vẫy nhẹ
          // - Tay trái đặt trên đùi, tay phải cầm đồ ăn/trà sữa phía trước bụng
          bodyOffsetY -= 0.078;
          hipsOff.y -= 0.008;
          targets.hips[0] = -0.18;
          targets.spine[0] = 0.14;
          targets.spine[2] = cozy * 0.032;
          targets.head[2] = -cozy * 0.048;
          targets.head[0] = 0.06;

          legLPosTarget.set(-0.045, 0.005, 0.105);
          legRPosTarget.set(0.045, 0.005, 0.105);
          legScaleTarget.set(1.04, 1.32, 1.08);

          targets.legL[0] = -1.46;
          targets.legR[0] = -1.46;
          targets.legL[1] = 0.42;
          targets.legR[1] = -0.42;
          targets.legL[2] = -0.16;
          targets.legR[2] = 0.16;
          targets.footL[0] = Math.sin(t * 2.8) * 0.16;
          targets.footR[0] = -Math.sin(t * 2.8) * 0.16;

          // Tay trái đặt thả lỏng lên đùi, tay phải hơi nâng giữ món cầm tay
          targets.armL[1] = 0.72;
          targets.armL[2] = 0.24;
          targets.armR[1] = -0.78;
          targets.armR[2] = 0.16 + cozy * 0.08;
        }
        break;
      }

      case 'use_prop': {
        const style = classifyPropAnimStyle(propId);
        if (style === 'sip') {
          // Đưa ly trà sữa / kẹo hồ lô vòng ra phía trước miệng (xoay trục Y âm + nâng Z)
          const sipWave = 0.5 + 0.5 * Math.sin(t * 3.4);
          targets.armR[1] = -0.65 - sipWave * 0.45;
          targets.armR[2] = 0.25 + sipWave * 0.35;
          targets.handR[1] = -0.18 * sipWave;
          targets.head[0] = 0.14 * sipWave;
          targets.head[2] = 0.08 * sipWave;
          targets.spine[0] = 0.05 * sipWave;
        } else if (style === 'fan') {
          const fan = Math.sin(t * 9.5);
          targets.armR[1] = -0.78;
          targets.armR[2] = 0.42 + fan * 0.16;
          targets.handR[2] = fan * 0.38;
          targets.head[2] = -0.07 + Math.sin(t * 2.5) * 0.035;
        } else if (style === 'flute') {
          const sway = Math.sin(t * 2.8);
          targets.armR[1] = -0.92;
          targets.armR[2] = 0.48;
          targets.armL[1] = 0.85;
          targets.armL[2] = -0.38;
          targets.head[2] = 0.1 + sway * 0.08;
          targets.spine[2] = sway * 0.06;
        } else if (style === 'brush') {
          const sx = Math.sin(t * 4.2);
          const sy = Math.sin(t * 8.4);
          targets.armR[1] = -0.82 + sx * 0.26;
          targets.armR[2] = 0.45 + sy * 0.2;
          targets.handR[2] = sx * 0.22;
          targets.head[0] = 0.06;
          targets.head[1] = sx * 0.14;
        } else if (style === 'umbrella') {
          targets.armR[1] = -0.32;
          targets.armR[2] = 0.52;
          targets.handR[1] = t * 1.3;
          targets.spine[2] = Math.sin(t * 1.9) * 0.045;
          targets.head[2] = -0.08 + Math.sin(t * 1.9) * 0.035;
        } else if (style === 'wave') {
          const wv = Math.sin(t * 5.8);
          targets.armR[1] = -0.35;
          targets.armR[2] = 0.68 + wv * 0.2;
          targets.handR[2] = wv * 0.22;
          targets.spine[2] = -0.05 + wv * 0.035;
          bodyOffsetY += Math.abs(Math.sin(t * 2.9)) * 0.022;
        } else {
          const wv = Math.sin(t * 5.0);
          targets.armL[1] = 0.35;
          targets.armR[1] = -0.35;
          targets.armL[2] = -0.52 - wv * 0.16;
          targets.armR[2] = 0.52 + wv * 0.16;
          targets.head[2] = wv * 0.09;
          bodyOffsetY += Math.abs(wv) * 0.028;
        }
        break;
      }

      case 'kungfu': {
        // Chuỗi 3 chiêu võ Kung Fu rõ rệt (chu kỳ 3.6 giây):
        // 0..1.2s: Đấm thẳng tay phải + thủ tay trái
        // 1.2..2.4s: Đấm thẳng tay trái + đá chân phải cao về trước
        // 2.4..3.6s: Thế Hạc dang tay + co chân trái giữ thăng bằng
        const cycle = (t * 0.85) % 3;
        if (cycle < 1) {
          const s = Math.sin(cycle * Math.PI);
          hipsOff.y -= 0.035;
          bodyOffsetY += s * 0.03 * motionScale;
          targets.hips[1] = -0.18 * s;
          targets.spine[1] = -0.32 * s;
          targets.spine[0] = 0.1 * s;
          targets.head[1] = 0.38 * s;
          targets.head[0] = -0.05;
          // Tay phải đấm thẳng về trước (+Z) qua trục Y âm + nâng ngang vai
          targets.armR[1] = -1.25 * s - 0.2;
          targets.armR[2] = 0.58 * s + 0.15;
          // Tay trái kéo về hông thủ
          targets.armL[1] = -0.35 * s;
          targets.armL[2] = -0.38;
          targets.legL[0] = -0.28 * s;
          targets.legR[0] = 0.24 * s;
        } else if (cycle < 2) {
          const p = cycle - 1;
          const s = Math.sin(p * Math.PI);
          bodyOffsetY += s * 0.055 * motionScale;
          targets.hips[1] = 0.2 * s;
          targets.spine[1] = 0.34 * s;
          targets.spine[0] = -0.08 * s;
          targets.head[1] = -0.36 * s;
          // Tay trái đấm thẳng về trước (+Z) qua trục Y dương
          targets.armL[1] = 1.25 * s + 0.2;
          targets.armL[2] = -0.58 * s - 0.15;
          // Tay phải thu thủ trên cao
          targets.armR[1] = 0.3 * s;
          targets.armR[2] = 0.45;
          // Chân phải đá cao về phía trước!
          targets.legR[0] = -1.08 * s;
          targets.legR[2] = 0.22 * s;
          targets.legL[0] = 0.12 * s;
        } else {
          const p = cycle - 2;
          const s = Math.sin(p * Math.PI);
          bodyOffsetY += s * 0.04 * motionScale;
          targets.spine[2] = -0.1 * s;
          targets.head[2] = 0.1 * s;
          // Thế Hạc: 2 tay mở rộng cong lên kiểu võ sư + nhấc chân trái cao
          targets.armL[2] = -0.82 * s - 0.15;
          targets.armR[2] = 0.82 * s + 0.15;
          targets.armL[1] = 0.35 * s;
          targets.armR[1] = -0.35 * s;
          targets.legL[0] = -0.96 * s;
          targets.legL[2] = -0.24 * s;
        }
        break;
      }

      case 'dance': {
        // Nhảy múa nhịp nhàng vui tươi, thân lắc êm không kéo hông
        const beat = Math.sin(t * 6.0);
        const hop = Math.abs(Math.cos(t * 6.0));
        bodyOffsetY += hop * 0.058 * motionScale;
        targets.hips[2] = beat * 0.07;
        targets.hips[1] = beat * 0.1;
        targets.spine[2] = -beat * 0.09;
        targets.head[2] = beat * 0.13;
        targets.armL[2] = -0.36 - beat * 0.28;
        targets.armR[2] = 0.36 - beat * 0.28;
        targets.armL[0] = -0.18 + beat * 0.18;
        targets.armR[0] = -0.18 - beat * 0.18;
        targets.legL[0] = Math.max(0, beat) * 0.24;
        targets.legR[0] = Math.max(0, -beat) * 0.24;
        break;
      }

      case 'sleep': {
        // Ngủ gật gà: gục đầu chậm nhịp thở sâu (kết hợp nhắm mắt ︶ ︶ từ engine.ts)
        const snore = Math.sin(t * 1.45);
        hipsOff.y -= 0.02;
        targets.spine[0] = 0.1 + snore * 0.03;
        targets.spine[2] = Math.sin(t * 0.8) * 0.04;
        targets.head[0] = 0.22 + snore * 0.065;
        targets.head[2] = 0.14 + Math.sin(t * 0.8) * 0.045;
        targets.armL[2] = 0.1;
        targets.armR[2] = -0.1;
        targets.armL[0] = 0.06;
        targets.armR[0] = 0.06;
        squashY = 1 + snore * 0.025 * motionScale;
        squashX = 1 - snore * 0.014 * motionScale;
        break;
      }

      case 'photo': {
        // Tạo dáng ảnh bìa Pop Mart dễ thương: nghiêng đầu nhẹ, tay giơ vừa tầm khoe đồ cầm tay không đụng mặt
        const gentle = Math.sin(t * 2.0) * 0.02;
        targets.hips[1] = -0.09;
        targets.spine[2] = 0.05 + gentle;
        targets.head[1] = 0.09;
        targets.head[2] = -0.13 - gentle;
        targets.head[0] = -0.03;
        targets.armR[2] = 0.48 + gentle;
        targets.armR[0] = -0.18;
        targets.armL[2] = -0.22;
        targets.armL[0] = 0.08;
        targets.legR[0] = -0.12;
        targets.legR[2] = 0.07;
        break;
      }
    }

    // 3. Nhìn theo con trỏ chuột / hướng chạm (Look-At)
    if (effectivePose !== 'sleep' && !isWalkingToTarget) {
      const lookWeight = effectivePose === 'photo' ? 0.35 : 1.0;
      targets.head[1] += lookYaw * 0.42 * lookWeight;
      targets.head[0] += lookPitch * 0.26 * lookWeight;
      targets.spine[1] += lookYaw * 0.14 * lookWeight;
      targets.spine[0] += lookPitch * 0.06 * lookWeight;
    }

    // 4. Xoa đầu liên tục bằng chuột (pet_rub)
    if (petRubIntensity > 0.01) {
      const nuzzle = Math.sin(t * 11.0);
      squashY *= 1 - petRubIntensity * 0.065;
      squashX *= 1 + petRubIntensity * 0.055;
      targets.head[2] += nuzzle * 0.16 * petRubIntensity;
      targets.head[0] += 0.08 * petRubIntensity;
      targets.armL[2] -= 0.24 * petRubIntensity;
      targets.armR[2] += 0.24 * petRubIntensity;
    }

    // 5. Lớp phản ứng tức thời (Reaction overlays)
    if (reactKind !== 'none' && reactProgress >= 0 && reactProgress <= 1) {
      const p = reactProgress;
      const env = Math.sin(p * Math.PI);

      if (reactKind === 'pet_head') {
        squashY *= 1 - env * 0.075;
        squashX *= 1 + env * 0.06;
        targets.head[2] += Math.sin(p * Math.PI * 3) * 0.18;
        targets.head[0] += env * 0.08;
        targets.armL[2] -= env * 0.25;
        targets.armR[2] += env * 0.25;
      } else if (reactKind === 'tickle') {
        bodyOffsetY += Math.abs(Math.sin(p * Math.PI * 3)) * 0.055;
        targets.head[2] += Math.sin(p * Math.PI * 6) * 0.2;
        targets.spine[2] += Math.sin(p * Math.PI * 6) * 0.1;
        targets.armL[2] -= env * 0.72;
        targets.armR[2] += env * 0.72;
        targets.legL[0] -= env * 0.2;
        targets.legR[0] -= env * 0.2;
      } else if (reactKind === 'sip') {
        targets.armR[1] = THREE.MathUtils.lerp(targets.armR[1], -1.05, env);
        targets.armR[2] = THREE.MathUtils.lerp(targets.armR[2], 0.56, env);
        targets.head[0] += env * 0.16;
        targets.head[2] += env * 0.1;
      } else if (reactKind === 'wave_prop') {
        targets.armR[2] = THREE.MathUtils.lerp(
          targets.armR[2],
          0.74 + Math.sin(p * Math.PI * 5) * 0.22,
          env,
        );
        targets.armR[1] = THREE.MathUtils.lerp(targets.armR[1], -0.35, env);
        targets.head[2] -= env * 0.1;
      } else if (reactKind === 'celebrate') {
        bodyOffsetY += env * 0.14;
        targets.armL[2] = THREE.MathUtils.lerp(targets.armL[2], -0.78, env);
        targets.armR[2] = THREE.MathUtils.lerp(targets.armR[2], 0.78, env);
        targets.head[0] -= env * 0.1;
        targets.legL[0] -= env * 0.25;
        targets.legR[0] -= env * 0.25;
      } else if (reactKind === 'equip_pop') {
        const spring = Math.sin(p * Math.PI * 2) * (1 - p) * 0.11;
        squashY *= 1 + spring;
        squashX *= 1 - spring * 0.5;
        targets.armL[2] -= env * 0.35;
        targets.armR[2] += env * 0.35;
      } else if (reactKind === 'spin_jump') {
        const spinEase = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        bodyOffsetY += env * 0.22;
        targetSpinY = spinEase * Math.PI * 2;
        targets.armL[2] = -0.62 * env;
        targets.armR[2] = 0.62 * env;
        targets.armL[1] = 0;
        targets.armR[1] = 0;
        targets.legL[0] = -0.26 * env;
        targets.legR[0] = -0.26 * env;
      } else if (reactKind === 'knock_house') {
        const knock = Math.sin(p * Math.PI * 6);
        targets.armR[1] = -0.92 + knock * 0.24;
        targets.armR[2] = 0.58 + knock * 0.14;
        targets.head[2] = -0.1 + knock * 0.06;
        bodyOffsetY += Math.abs(Math.sin(p * Math.PI * 2)) * 0.03;
      }
    }

    // 6. Nội suy mượt frame-rate-independent cho tất cả 11 xương
    const alpha = 1 - Math.exp(-11.5 * Math.max(dt, 0.001));
    for (const [key, state] of this.slots.entries()) {
      const tgt = targets[key];
      state.curRot.x = THREE.MathUtils.lerp(state.curRot.x, tgt[0], alpha);
      state.curRot.y = THREE.MathUtils.lerp(state.curRot.y, tgt[1], alpha);
      state.curRot.z = THREE.MathUtils.lerp(state.curRot.z, tgt[2], alpha);

      state.bone.rotation.set(
        state.restRot.x + state.curRot.x,
        state.restRot.y + state.curRot.y,
        state.restRot.z + state.curRot.z,
      );
    }

    const hipsSlot = this.slots.get('hips');
    if (hipsSlot) {
      this.curHipsOffset.lerp(hipsOff, alpha);
      hipsSlot.bone.position.set(
        hipsSlot.restPos.x + this.curHipsOffset.x,
        hipsSlot.restPos.y + this.curHipsOffset.y,
        hipsSlot.restPos.z + this.curHipsOffset.z,
      );
    }

    const legLSlot = this.slots.get('legL');
    if (legLSlot) {
      legLSlot.curPosOff.lerp(legLPosTarget, alpha);
      legLSlot.curScale.lerp(legScaleTarget, alpha);
      legLSlot.bone.position.set(
        legLSlot.restPos.x + legLSlot.curPosOff.x,
        legLSlot.restPos.y + legLSlot.curPosOff.y,
        legLSlot.restPos.z + legLSlot.curPosOff.z,
      );
      legLSlot.bone.scale.set(
        legLSlot.restScale.x * legLSlot.curScale.x,
        legLSlot.restScale.y * legLSlot.curScale.y,
        legLSlot.restScale.z * legLSlot.curScale.z,
      );
    }

    const legRSlot = this.slots.get('legR');
    if (legRSlot) {
      legRSlot.curPosOff.lerp(legRPosTarget, alpha);
      legRSlot.curScale.lerp(legScaleTarget, alpha);
      legRSlot.bone.position.set(
        legRSlot.restPos.x + legRSlot.curPosOff.x,
        legRSlot.restPos.y + legRSlot.curPosOff.y,
        legRSlot.restPos.z + legRSlot.curPosOff.z,
      );
      legRSlot.bone.scale.set(
        legRSlot.restScale.x * legRSlot.curScale.x,
        legRSlot.restScale.y * legRSlot.curScale.y,
        legRSlot.restScale.z * legRSlot.curScale.z,
      );
    }

    // Góc xoay 360° cho spin_jump: wrap ngắn nhất về [-π, π] khi kết thúc để không quay ngược 360°
    if (reactKind === 'spin_jump' && reactProgress >= 0) {
      this.curSpinY = targetSpinY;
    } else {
      const twoPi = Math.PI * 2;
      const wrapped = (((this.curSpinY + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
      this.curSpinY = THREE.MathUtils.lerp(wrapped, 0, alpha);
      if (Math.abs(this.curSpinY) < 0.002) this.curSpinY = 0;
    }

    return {
      offsetY: bodyOffsetY,
      spinY: this.curSpinY,
      squashX,
      squashY,
    };
  }

  private stepMicroIdle(dt: number, suppressed: boolean): void {
    if (suppressed) {
      this.microIdle = 'none';
      this.idleCooldown = 4.2;
      return;
    }
    if (this.microIdle !== 'none') {
      this.microIdleTime += dt;
      if (this.microIdleTime >= this.microIdleDuration) {
        this.microIdle = 'none';
        this.microIdleTime = 0;
        this.idleCooldown = 4.8 + (this.microIdleCounter % 3) * 1.1;
      }
      return;
    }
    this.idleCooldown -= dt;
    if (this.idleCooldown <= 0) {
      const sequence: BaoPoseController['microIdle'][] = [
        'tilt_curious',
        'mini_wave',
        'look_around',
        'happy_hop',
      ];
      this.microIdle = sequence[this.microIdleCounter % sequence.length];
      this.microIdleCounter += 1;
      this.microIdleTime = 0;
      this.microIdleDuration = this.microIdle === 'look_around' ? 2.1 : 1.55;
    }
  }
}
