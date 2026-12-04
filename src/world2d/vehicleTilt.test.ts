import { describe, expect, it } from 'vitest';
import { computeVehicleLocalTilt } from './worldEngine';

describe('A3: Đối xứng góc nghiêng xe khi chạy trái vs chạy phải', () => {
  it('chạy xe máy tốc độ tối đa sang phải hay sang trái đều ngẩng đầu giống hệt nhau trong khung cục bộ', () => {
    const rightTilt = computeVehicleLocalTilt(390, 390, 1, 0.1, false, true);
    const leftTilt = computeVehicleLocalTilt(-390, 390, -1, 0.1, false, true);
    expect(rightTilt).toBeCloseTo(-0.1, 6);
    expect(leftTilt).toBeCloseTo(-0.1, 6);
    expect(leftTilt).toBe(rightTilt);
  });

  it('bốc ga (boost) trên xe máy ở cả 2 chiều đều ngẩng đầu mạnh thêm đúng -0.14 rad', () => {
    const rightBoost = computeVehicleLocalTilt(390, 390, 1, 0.1, true, true);
    const leftBoost = computeVehicleLocalTilt(-390, 390, -1, 0.1, true, true);
    expect(rightBoost).toBeCloseTo(-0.24, 6);
    expect(leftBoost).toBeCloseTo(-0.24, 6);
  });

  it('đứng yên không bị nghiêng ở cả 2 hướng mặt', () => {
    expect(computeVehicleLocalTilt(0, 390, 1, 0.1, false, true)).toBeCloseTo(0, 6);
    expect(computeVehicleLocalTilt(0, 390, -1, 0.1, false, true)).toBeCloseTo(0, 6);
  });
});
