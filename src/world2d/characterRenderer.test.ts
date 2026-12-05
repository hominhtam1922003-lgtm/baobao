import { describe, expect, it, vi } from 'vitest';
import { drawChibiCharacter, RIG_INK, RIG_PROPORTIONS } from './characterRenderer';
import { WORLD_VEHICLES } from './vehicles2d';
import {
  DEFAULT_CHIBI_AVATAR,
  presetAvatarForGender,
  type EyeStyleId,
  type FaceStyleId,
  type FacingDir,
  type HairStyleId,
  type OutfitId,
  type RiderPose,
} from './types';

function makeMockCtx() {
  const calls: { strokeStyles: string[]; clipped: number; arcs: number } = {
    strokeStyles: [],
    clipped: 0,
    arcs: 0,
  };
  let strokeStyle = '';
  const grad = { addColorStop: vi.fn() };
  const ctx = {
    get strokeStyle() {
      return strokeStyle;
    },
    set strokeStyle(v: string) {
      strokeStyle = v;
      calls.strokeStyles.push(v);
    },
    fillStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    globalAlpha: 1,
    font: '',
    textAlign: 'center',
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arcTo: vi.fn(),
    arc: vi.fn(() => {
      calls.arcs++;
    }),
    ellipse: vi.fn(),
    rect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(() => {
      calls.clipped++;
    }),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe('characterRenderer — Style Brief Hướng 1 Articulated Cel-Shaded Rig', () => {
  it('dùng chuẩn viền nâu đậm #352832 (không dùng #000000), cel-shading clip không gradient 3D và tỉ lệ đầu/thân chuẩn khuôn', () => {
    expect(RIG_INK).toBe('#352832');
    expect(RIG_PROPORTIONS.male.headRatio).toBeGreaterThanOrEqual(0.42);
    expect(RIG_PROPORTIONS.male.headRatio).toBeLessThanOrEqual(0.445);
    expect(RIG_PROPORTIONS.female.headRatio).toBeGreaterThanOrEqual(0.445);
    expect(RIG_PROPORTIONS.female.headRatio).toBeLessThanOrEqual(0.47);

    const { ctx, calls } = makeMockCtx();
    drawChibiCharacter(ctx, { ...presetAvatarForGender('female'), aura: 'none' }, 64, 114, {
      dir: 'right',
      pose: 'walk',
      walking: true,
      time: 1.2,
    });
    expect(calls.strokeStyles).toContain('#352832');
    expect(calls.strokeStyles).not.toContain('#000000');
    expect(calls.clipped).toBeGreaterThanOrEqual(2);
    expect(calls.arcs).toBeGreaterThan(3);
    expect(ctx.createLinearGradient).not.toHaveBeenCalled();
    expect(ctx.createRadialGradient).not.toHaveBeenCalled();
  });

  it('vẽ mượt mọi tổ hợp hướng × giới tính × kiểu tóc × mắt × mặt × áo × tư thế không lỗi', () => {
    const dirs: FacingDir[] = ['down', 'up', 'left', 'right'];
    const hairs: HairStyleId[] = [
      'bob',
      'twin_bun',
      'ponytail',
      'boy_short',
      'long_hanfu',
      'spiky',
      'prince_flow',
      'wavy_princess',
      'side_part',
      'wolf_cut',
      'samurai_bun',
      'twin_tails',
      'hime_cut',
      'braid_crown',
    ];
    const eyes: EyeStyleId[] = ['bright', 'gentle', 'star', 'cool', 'cat_eye', 'wink', 'sleepy', 'ruby_sparkle'];
    const faces: FaceStyleId[] = [
      'smile',
      'cat_mouth',
      'smirk',
      'surprised',
      'blush_freckles',
      'cherry_lips',
      'bandage_cheek',
    ];
    const outfits: OutfitId[] = ['modern_mint', 'hanfu_blue', 'qipao_red', 'school_navy', 'street_cyber', 'hoodie_panda'];
    const poses: RiderPose[] = ['walk', 'ride_bike', 'ride_moto', 'sit_car', 'float'];

    for (const dir of dirs) {
      for (const gender of ['female', 'male'] as const) {
        const base = presetAvatarForGender(gender);
        for (const hairStyle of hairs) {
          const { ctx } = makeMockCtx();
          expect(() =>
            drawChibiCharacter(ctx, { ...base, hairStyle }, 64, 114, {
              dir,
              pose: 'walk',
              walking: true,
              time: 0.7,
            }),
          ).not.toThrow();
        }
      }
    }

    for (const eyeStyle of eyes) {
      for (const faceStyle of faces) {
        const { ctx } = makeMockCtx();
        expect(() =>
          drawChibiCharacter(
            ctx,
            { ...DEFAULT_CHIBI_AVATAR, eyeStyle, faceStyle, glasses: 'round_scholar', hat: 'cap_street' },
            64,
            114,
            { dir: 'right', pose: 'walk', walking: false, time: 0.5 },
          ),
        ).not.toThrow();
      }
    }

    for (const outfit of outfits) {
      for (const pose of poses) {
        const { ctx } = makeMockCtx();
        expect(() =>
          drawChibiCharacter(ctx, { ...DEFAULT_CHIBI_AVATAR, outfit }, 64, 114, {
            dir: 'left',
            pose,
            walking: true,
            pedalAngle: 1.1,
            time: 2.3,
          }),
        ).not.toThrow();
      }
    }
  });

  it('chỉ duy nhất xe-dap dùng ride_bike (đạp chân); xe máy & xe đạp điện dùng ride_moto chân đặt yên', () => {
    const bikePoseIds = WORLD_VEHICLES.filter((v) => v.riderPose === 'ride_bike').map((v) => v.id);
    expect(bikePoseIds).toEqual(['xe-dap']);
    for (const id of ['xe-may', 'xe-dap-dien']) {
      const v = WORLD_VEHICLES.find((x) => x.id === id);
      expect(v?.riderPose, id).toBe('ride_moto');
    }

    // Kiểm chứng vẽ ride_moto tại 2 góc pedalAngle khác nhau tạo đúng cùng tọa độ vẽ chân (chân đứng yên trên gác chân!)
    const r1 = makeMockCtx();
    const r2 = makeMockCtx();
    drawChibiCharacter(r1.ctx, DEFAULT_CHIBI_AVATAR, 64, 114, {
      dir: 'right',
      pose: 'ride_moto',
      walking: false,
      pedalAngle: 0,
      time: 1.0,
    });
    drawChibiCharacter(r2.ctx, DEFAULT_CHIBI_AVATAR, 64, 114, {
      dir: 'right',
      pose: 'ride_moto',
      walking: false,
      pedalAngle: Math.PI,
      time: 1.0,
    });
    expect((r1.ctx.lineTo as unknown as { mock: { calls: unknown[] } }).mock.calls).toEqual(
      (r2.ctx.lineTo as unknown as { mock: { calls: unknown[] } }).mock.calls,
    );

    // Đối chứng: ride_bike (xe đạp) PHẢI thay đổi tọa độ chân khi pedalAngle thay đổi!
    const b1 = makeMockCtx();
    const b2 = makeMockCtx();
    drawChibiCharacter(b1.ctx, DEFAULT_CHIBI_AVATAR, 64, 114, {
      dir: 'right',
      pose: 'ride_bike',
      walking: true,
      pedalAngle: 0,
      time: 1.0,
    });
    drawChibiCharacter(b2.ctx, DEFAULT_CHIBI_AVATAR, 64, 114, {
      dir: 'right',
      pose: 'ride_bike',
      walking: true,
      pedalAngle: Math.PI / 2,
      time: 1.0,
    });
    expect((b1.ctx.lineTo as unknown as { mock: { calls: unknown[] } }).mock.calls).not.toEqual(
      (b2.ctx.lineTo as unknown as { mock: { calls: unknown[] } }).mock.calls,
    );
  });
});
