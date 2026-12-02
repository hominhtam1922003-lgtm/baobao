import * as THREE from 'three';
import type { BaoRarityFxKind } from './types';

interface ParticleState {
  points: THREE.Points;
  velocities: Float32Array;
  kind: BaoRarityFxKind;
}

interface BurstHeart {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface GroundRipple {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

/**
 * Quản lý hiệu ứng 3D siêu nhẹ (1 draw call cho hạt độ hiếm + bung tim khi vuốt Bao + vòng chạm mặt sân).
 */
export class Bao3DEffects {
  readonly group = new THREE.Group();
  private ambient: ParticleState | null = null;
  private auraRing: THREE.Mesh | null = null;
  private bursts: BurstHeart[] = [];
  private ripples: GroundRipple[] = [];
  private burstGeo: THREE.SphereGeometry;
  private rippleGeo: THREE.RingGeometry;

  constructor() {
    this.group.name = 'bao_fx_group';
    this.burstGeo = new THREE.SphereGeometry(0.036, 10, 10);
    this.rippleGeo = new THREE.RingGeometry(0.06, 0.1, 24);
  }

  setRarityFx(kind: BaoRarityFxKind): void {
    if (this.ambient?.kind === kind) return;
    this.clearAmbient();
    if (kind === 'none') return;

    const count = kind === 'gold' ? 38 : 28;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const radius = 0.55 + Math.random() * 0.55;
      const y = 0.1 + Math.random() * 1.15;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      velocities[i * 3] = (Math.random() - 0.5) * 0.12;
      velocities[i * 3 + 1] = kind === 'sakura' ? -(0.14 + Math.random() * 0.14) : 0.12 + Math.random() * 0.18;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

    const colorMap: Record<Exclude<BaoRarityFxKind, 'none'>, number> = {
      sakura: 0xff8fab,
      gold: 0xffd147,
      stars: 0x7bdff2,
      lantern: 0xff6b5b,
    };

    const mat = new THREE.PointsMaterial({
      color: colorMap[kind],
      size: kind === 'gold' ? 0.065 : 0.055,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geo, mat);
    this.group.add(points);
    this.ambient = { points, velocities, kind };

    if (kind === 'gold') {
      const ringGeo = new THREE.RingGeometry(0.54, 0.60, 40);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffcf40,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.006;
      this.group.add(ring);
      this.auraRing = ring;
    }
  }

  /** Bung hạt màu khi người dùng chạm vuốt ve hoặc mua/mặc đồ mới. */
  spawnTapBurst(origin: THREE.Vector3, palette: number[] = [0xff6b81, 0xffc531, 0x1fc8a9], count = 9): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.position.copy(origin);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 0.45 + Math.random() * 0.45;
      this.group.add(mesh);
      this.bursts.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 0.7 + Math.random() * 0.55,
        vz: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.25,
        gravity: 1.8,
      });
    }
  }

  /** Hạt bay nhẹ lên trên (khói xe vui vẻ, tim vuốt đầu, bọt ngủ Zzz). */
  spawnFloatPuff(origin: THREE.Vector3, color = 0xff8fab, count = 3): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.scale.setScalar(0.65 + Math.random() * 0.35);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.14,
        origin.y + (Math.random() - 0.5) * 0.08,
        origin.z + (Math.random() - 0.5) * 0.14,
      );
      this.group.add(mesh);
      this.bursts.push({
        mesh,
        vx: (Math.random() - 0.5) * 0.22,
        vy: 0.35 + Math.random() * 0.28,
        vz: (Math.random() - 0.5) * 0.22,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.3,
        gravity: -0.15,
      });
    }
  }

  /** Vòng sóng sáng trên mặt sân khi chạm để dẫn Bao đi dạo. */
  spawnGroundRipple(pos: THREE.Vector3, color = 0x1fc8a9): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.018, pos.z);
    mesh.scale.setScalar(0.5);
    this.group.add(mesh);
    this.ripples.push({ mesh, life: 0, maxLife: 0.55 });
  }

  update(dt: number, elapsed: number): void {
    if (this.ambient) {
      const { points, velocities, kind } = this.ambient;
      const pos = points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + velocities[i * 3] * dt;
        let y = pos.getY(i) + velocities[i * 3 + 1] * dt;
        let z = pos.getZ(i) + velocities[i * 3 + 2] * dt;

        if (kind === 'sakura') {
          x += Math.sin(elapsed * 2 + i) * 0.004;
          if (y < 0.05) y = 1.3;
        } else {
          if (y > 1.35) y = 0.08;
        }

        const r = Math.hypot(x, z);
        if (r > 1.25 || r < 0.35) {
          const a = Math.atan2(z, x) + 0.03;
          const clamped = THREE.MathUtils.clamp(r, 0.45, 1.1);
          x = Math.cos(a) * clamped;
          z = Math.sin(a) * clamped;
        }

        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      points.rotation.y = elapsed * 0.22;
    }

    if (this.auraRing) {
      const pulse = 1 + Math.sin(elapsed * 3) * 0.05;
      this.auraRing.scale.set(pulse, pulse, 1);
      (this.auraRing.material as THREE.MeshBasicMaterial).opacity = 0.32 + Math.sin(elapsed * 3) * 0.14;
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.group.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const t = b.life / b.maxLife;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.vy -= b.gravity * dt;
      const scale = Math.max(0.01, 1 - t * 0.85);
      b.mesh.scale.setScalar(scale);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const sc = 0.5 + t * 2.1;
      r.mesh.scale.setScalar(sc);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }
  }

  private clearAmbient(): void {
    if (this.ambient) {
      this.group.remove(this.ambient.points);
      this.ambient.points.geometry.dispose();
      (this.ambient.points.material as THREE.Material).dispose();
      this.ambient = null;
    }
    if (this.auraRing) {
      this.group.remove(this.auraRing);
      this.auraRing.geometry.dispose();
      (this.auraRing.material as THREE.Material).dispose();
      this.auraRing = null;
    }
  }

  dispose(): void {
    this.clearAmbient();
    for (const b of this.bursts) {
      this.group.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.bursts = [];
    for (const r of this.ripples) {
      this.group.remove(r.mesh);
      (r.mesh.material as THREE.Material).dispose();
    }
    this.ripples = [];
    this.burstGeo.dispose();
    this.rippleGeo.dispose();
  }
}
