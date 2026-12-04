import { describe, expect, it } from 'vitest';
import { clampCameraX, computeResponsiveCamera, STREET_Y_BANDS, VIRTUAL_HEIGHT } from './worldEngine';
import { getSidewalkCurbY } from './worldArt';
import { WORLD_VEHICLE_BY_ID } from './vehicles2d';

describe('Camera Responsive (Bottom-Anchored VIRTUAL_HEIGHT=720) & Street Vertical Bands', () => {
  it('PC 16:9 (1920x1080) dùng zoom = baseScale * 1.0, chiều cao ảo đúng 720', () => {
    const cam = computeResponsiveCamera(1920, 1080, false);
    expect(cam.deviceKind).toBe('pc');
    expect(cam.zoom).toBeCloseTo(1080 / VIRTUAL_HEIGHT, 4);
    expect(cam.worldViewH).toBe(720);
    expect(cam.worldViewW).toBe(1280);
  });

  it('Tỉ lệ dọc 720p chia chuẩn Bầu trời (0→160) · Dãy nhà (160→400) · Vỉa hè (400→545) · Lòng đường (545→720)', () => {
    expect(STREET_Y_BANDS.skyEnd).toBe(160);
    expect(STREET_Y_BANDS.buildingEnd).toBe(400);
    expect(STREET_Y_BANDS.sidewalkEnd).toBe(545);
    expect(STREET_Y_BANDS.roadEnd).toBe(720);
    expect(getSidewalkCurbY(400, 720)).toBe(545);
  });

  it('iPad / Tablet (1024x768, aspect < 1.5) dùng zoom = baseScale * 0.9', () => {
    const cam = computeResponsiveCamera(1024, 768, true);
    expect(cam.deviceKind).toBe('tablet');
    expect(cam.zoom).toBeCloseTo((768 / VIRTUAL_HEIGHT) * 0.9, 4);
    expect(cam.worldViewH).toBe(800);
  });

  it('Mobile Landscape (844x390, height < 500) dùng zoom = baseScale * 1.05', () => {
    const cam = computeResponsiveCamera(844, 390, true);
    expect(cam.deviceKind).toBe('mobile_landscape');
    expect(cam.zoom).toBeCloseTo((390 / VIRTUAL_HEIGHT) * 1.05, 4);
  });

  it('clampCameraX khóa chặt trong [0, mapWidth - viewportWorldWidth] chống hở viền trên màn siêu rộng 21:9', () => {
    const cam21x9 = computeResponsiveCamera(2560, 1080, false);
    expect(cam21x9.worldViewW).toBe(1707);
    expect(clampCameraX(-200, 3400, cam21x9.worldViewW)).toBe(0);
    expect(clampCameraX(3200, 3400, cam21x9.worldViewW)).toBe(3400 - 1707);
  });

  it('10 mẫu xe V4 đã tích hợp có góc nghiêng mặc định 0° và bánh xoay hình học đối xứng', () => {
    for (const id of [
      'xe-dap',
      'xe-dap-dien',
      'xe-may',
      'xe-hoi-nho',
      'xe-hoi',
      'o-to-mui-tran',
      'xe-ban-tai',
      'xe-co-vintage',
      'xe-the-thao',
      'sieu-xe',
    ]) {
      const veh = WORLD_VEHICLE_BY_ID.get(id);
      expect(veh, id).toBeDefined();
      expect(veh?.tiltAmount, id).toBe(0);
      expect(veh?.wheelSpec?.rear.r, id).toBe(veh?.wheelSpec?.front.r);
    }
  });
});
