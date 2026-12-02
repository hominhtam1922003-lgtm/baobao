import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SHOP_CATALOG } from '../shopCatalog';
import { CATALOG_3D } from './catalog3d';
import { buildGlbBaoRig } from './glbRig';
import { buildProceduralItem } from './proceduralItems';

/**
 * Tạo proxy box đúng kích thước tổng thể đo được của `public/models/bao-master.glb`
 * sau khi chuẩn hóa về chiều cao 1.04m: rộng sải tay 0.84m, cao 1.04m, dày đầu 0.56m.
 */
function createBaoMasterDimensionProxy(): THREE.Group {
  const scene = new THREE.Group();
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.04, 0.56),
    new THREE.MeshBasicMaterial()
  );
  proxy.position.set(0, 0.52, 0);
  scene.add(proxy);
  return scene;
}

describe('Bao 3D spatial fit across all 70 shop items', () => {
  it('mounts every wearable, vehicle, and house cleanly around bao-master.glb bounds', () => {
    const anomalies: string[] = [];

    for (const item of SHOP_CATALOG) {
      if (item.slot === 'bg' || item.slot === 'pose') continue;
      const rig = buildGlbBaoRig(createBaoMasterDimensionProxy(), []);
      const spec = CATALOG_3D[item.id];
      const obj = buildProceduralItem(item.id);
      expect(obj, `Missing 3D builder for ${item.id}`).not.toBeNull();
      if (!obj) continue;

      if (item.slot === 'shoes') {
        const right = obj.clone(true);
        rig.sockets.socket_foot_L.add(obj);
        rig.sockets.socket_foot_R.add(right);
        rig.root.updateMatrixWorld(true);
        const boxL = new THREE.Box3().setFromObject(obj);
        const boxR = new THREE.Box3().setFromObject(right);
        if (boxL.min.y < -0.05 || boxL.min.y > 0.08 || boxL.max.y > 0.25) {
          anomalies.push(`shoes/${item.id} Y=[${boxL.min.y.toFixed(2)}, ${boxL.max.y.toFixed(2)}]`);
        }
        if (boxL.max.x >= boxR.min.x) {
          anomalies.push(`shoes/${item.id} overlap X Lmax=${boxL.max.x.toFixed(2)} Rmin=${boxR.min.x.toFixed(2)}`);
        }
        continue;
      }

      if (item.slot === 'hat' || item.slot === 'glasses' || item.slot === 'prop') {
        const socketName =
          spec?.socket ??
          (item.slot === 'hat' ? 'socket_hat' : item.slot === 'glasses' ? 'socket_glasses' : 'socket_hand_R');
        rig.sockets[socketName].add(obj);
      } else if (item.slot === 'outfit') {
        if (spec?.socket === 'socket_back') {
          rig.sockets.socket_back.add(obj);
        } else {
          rig.outfitMount.add(obj);
        }
      } else if (item.slot === 'xe') {
        rig.vehicleMount.add(obj);
      } else if (item.slot === 'nha') {
        rig.roomMount.add(obj);
      }

      rig.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());

      if (item.slot === 'hat') {
        // Đầu Bao: tâm giữa 2 tai y = 0.915m, rộng đầu ~0.58m; chụp tai & mũ lông có vành ôm má xuống ~0.60m
        const earWrapHat = item.id === 'panda-earmuffs' || item.id === 'winter-fur-hat';
        const minAllowedY = earWrapHat ? 0.58 : 0.72;
        if (box.min.y < minAllowedY || box.min.y > 0.96 || box.max.y > 1.75 || size.x < 0.14) {
          anomalies.push(
            `hat/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
          );
        }
      } else if (item.slot === 'glasses') {
        // Mặt trước mắt/mũi Bao: y = 0.725m, z = +0.272m; decal má (heart-blush, plum-sticker) áp sát mặt má z ≈ 0.219m
        const isCheekDecal = item.id === 'heart-blush' || item.id === 'plum-sticker';
        const minAllowedZ = isCheekDecal ? 0.2 : 0.27;
        if (box.max.z < minAllowedZ || box.min.y < 0.56 || box.max.y > 0.90 || size.x < 0.22) {
          anomalies.push(
            `glasses/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
          );
        }
      } else if (item.slot === 'outfit') {
        // Thân bầu Bao: y = 0.16..0.52m, bán kính ~0.23m (z mặt trước bụng ~ +0.215m)
        if (spec?.socket !== 'socket_back') {
          if (box.max.z < 0.21 || size.x < 0.44 || box.min.y < 0.04 || box.max.y > 0.72) {
            anomalies.push(
              `outfit/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
            );
          }
        }
      } else if (item.slot === 'prop') {
        if (spec?.socket === 'socket_back') {
          // Phụ kiện đeo lưng (ba lô) hoặc hào quang nốt nhạc phải nằm phía sau lưng/vai Bao
          if (box.max.z > -0.08 || box.min.y < 0.10 || box.max.y > 1.20) {
            anomalies.push(
              `prop-back/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
            );
          }
        } else {
          // Tay phải dáng chữ A tại x = +0.395, y = 0.295, z = +0.055
          if (box.max.x < 0.35 || box.min.y < -0.02 || box.max.y > 1.25) {
            anomalies.push(
              `prop/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
            );
          }
        }
      } else if (item.slot === 'xe') {
        if (box.min.y < -0.08 || box.min.y > 0.25) {
          anomalies.push(
            `xe/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
          );
        }
      } else if (item.slot === 'nha') {
        // Nhà nền kiểu diorama có đế sân tròn dưới chân Bao và kiến trúc đứng phía sau (min.z <= -0.85)
        if (box.min.z > -0.85 || box.min.y < -0.30 || box.max.y < 0.70) {
          anomalies.push(
            `nha/${item.id} X=[${box.min.x.toFixed(2)},${box.max.x.toFixed(2)}] Y=[${box.min.y.toFixed(2)},${box.max.y.toFixed(2)}] Z=[${box.min.z.toFixed(2)},${box.max.z.toFixed(2)}]`
          );
        }
      }
    }

    expect(anomalies, `Spatial fit anomalies:\n${anomalies.join('\n')}`).toEqual([]);
  });
});
