/**
 * Hệ thống Bản Đồ Trực Quan 10 Quận + Minimap GPS 2D + Dẫn Đường Thông Minh (BFS) + Tự Động Đi Tới (Auto-Walk)
 * - 10 Quận = 10 khu vực địa lý nối liền thành vòng đại lộ Thành Phố Ngọc Bảo (KHÔNG teleport bay vèo vèo!).
 * - Chỉ có 2 chế độ di chuyển:
 *   1. Dẫn đường (Tự đi theo vạch chỉ dẫn GPS sáng trên mặt đường + Minimap + thanh chỉ hướng).
 *   2. Tự động đi tới (Auto-Walk / Auto-Drive: nhân vật đi bộ hoặc chạy xe thật xuyên từng cổng Quận tới tận nơi).
 * - Kênh 1..10 = 10 máy chủ con chia tải (tối đa 150 người/kênh để luôn mượt 60 FPS).
 */
import { scopedWorldKey } from '../services/accountSlots';
import { escapeHtml } from '../utils/html';
import { OUTDOOR_DISTRICTS, WORLD_SCENES, type SceneId, type ScenePortal, type WorldSceneDef } from './worldMaps';

export interface WorldDistrictChannel {
  id: number; // 1..10
  code: string; // 'K1'..'K10'
  nameVi: string;
  capacity: number; // 150 người/Kênh
  themeVi: string;
}

/** 10 Kênh máy chủ con chia tải (mỗi kênh tối đa 150 người, thuần chia tải server). */
export const WORLD_DISTRICT_CHANNELS: readonly WorldDistrictChannel[] = Array.from({ length: 10 }, (_, i) => {
  const id = i + 1;
  return {
    id,
    code: `K${id}`,
    nameVi: `Kênh ${id}`,
    capacity: 150,
    themeVi: 'Máy chủ con chia tải · tối đa 150 người/kênh để luôn mượt 60 FPS',
  };
});

const ACTIVE_DISTRICT_KEY = 'yubao-world2d-active-district-v1';

export function loadActiveDistrictId(accountId?: string | null): number {
  try {
    const raw = localStorage.getItem(scopedWorldKey(ACTIVE_DISTRICT_KEY, accountId));
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 1 && n <= 10) return n;
  } catch {
    // ignore
  }
  return 1;
}

export function saveActiveDistrictId(districtId: number, accountId?: string | null): number {
  const safe = Math.max(1, Math.min(10, Math.round(districtId || 1)));
  try {
    localStorage.setItem(scopedWorldKey(ACTIVE_DISTRICT_KEY, accountId), String(safe));
  } catch {
    // ignore
  }
  return safe;
}

export function getDistrictChannel(districtId: number): WorldDistrictChannel {
  return WORLD_DISTRICT_CHANNELS.find((d) => d.id === districtId) ?? WORLD_DISTRICT_CHANNELS[0];
}

/** Ước lượng sĩ số ổn định theo khung 5 phút cho từng Kênh chia tải (1..150). */
export function estimateDistrictOccupancy(districtId: number, nowMs = Date.now()): {
  online: number;
  capacity: number;
  statusVi: 'Mát' | 'Vừa' | 'Đông';
  badgeColor: string;
} {
  const bucket = Math.floor(nowMs / 300_000);
  const baseWeight = districtId === 1 ? 82 : districtId <= 3 ? 58 : districtId <= 6 ? 41 : 22;
  const wave = ((bucket * 17 + districtId * 31) % 35) - 12;
  const online = Math.max(6, Math.min(144, baseWeight + wave));
  const statusVi: 'Mát' | 'Vừa' | 'Đông' = online >= 105 ? 'Đông' : online >= 55 ? 'Vừa' : 'Mát';
  const badgeColor = statusVi === 'Đông' ? '#D97706' : statusVi === 'Vừa' ? '#0D9488' : '#16A34A';
  return { online, capacity: 150, statusVi, badgeColor };
}

export interface NavWaypoint {
  sceneId: SceneId;
  x: number;
  labelVi: string;
  /** true = Tự động đi tới (Auto-Walk / Auto-Drive xuyên Quận); false/undefined = Tự đi theo chỉ dẫn GPS */
  autoWalk?: boolean;
}

export interface ScenePathResult {
  firstPortal: ScenePortal;
  scenePath: SceneId[];
  hops: number;
}

export interface NavigationGuideResult {
  sameScene: boolean;
  dx: number;
  distanceM: number;
  direction: 'left' | 'right' | 'arrived';
  hintVi: string;
  /** X của cổng tiếp theo cần đi qua nếu đích nằm ở Quận/phòng khác */
  nextPortalX?: number;
  /** Cổng tiếp theo đầy đủ (để Auto-Walk tự mở cửa / băng qua cổng nối Quận) */
  nextPortal?: ScenePortal;
  /** Chuỗi scene trên đường đi ngắn nhất từ vị trí hiện tại tới đích */
  routePath?: SceneId[];
  hops?: number;
}

/** Tìm đường đi ngắn nhất (BFS) gồm toàn bộ chuỗi scene và cổng đầu tiên từ `fromId` sang `toId`. */
export function findShortestScenePath(fromId: SceneId, toId: SceneId): ScenePathResult | null {
  if (fromId === toId) return null;
  const visited = new Set<SceneId>([fromId]);
  const queue: { id: SceneId; firstPortal: ScenePortal | null; path: SceneId[] }[] = [
    { id: fromId, firstPortal: null, path: [fromId] },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const scene = WORLD_SCENES[cur.id];
    if (!scene) continue;
    for (const p of scene.portals) {
      const nxt = p.targetScene as SceneId;
      if (visited.has(nxt)) continue;
      const first = cur.firstPortal ?? p;
      const nextPath = [...cur.path, nxt];
      if (nxt === toId) {
        return { firstPortal: first, scenePath: nextPath, hops: nextPath.length - 1 };
      }
      visited.add(nxt);
      queue.push({ id: nxt, firstPortal: first, path: nextPath });
    }
  }
  return null;
}

/** Rút gọn mã chặng hiển thị ngắn gọn trên thanh GPS (VD: `Q1 → Q2 → Q3`). */
export function formatRouteBreadcrumbs(scenePath: SceneId[]): string {
  const tokens: string[] = [];
  for (const sid of scenePath) {
    const d = OUTDOOR_DISTRICTS.find((x) => x.id === sid);
    if (d) {
      tokens.push(`Q${d.districtNum}`);
    } else {
      const sc = WORLD_SCENES[sid];
      if (sc) tokens.push(sc.nameVi.split('·')[0].trim().slice(0, 12));
    }
  }
  return tokens.join(' → ');
}

export function computeNavigationGuide(
  currentSceneId: SceneId,
  playerX: number,
  waypoint: NavWaypoint | null,
): NavigationGuideResult | null {
  if (!waypoint) return null;
  if (waypoint.sceneId !== currentSceneId) {
    const route = findShortestScenePath(currentSceneId, waypoint.sceneId);
    const targetScene = WORLD_SCENES[waypoint.sceneId];
    if (route) {
      const dx = route.firstPortal.x - playerX;
      const distanceM = Math.max(1, Math.round(Math.abs(dx) / 12));
      const direction: 'left' | 'right' = dx >= 0 ? 'right' : 'left';
      const dirWord = direction === 'right' ? 'Sang phải' : 'Sang trái';
      const crumb = formatRouteBreadcrumbs(route.scenePath);
      return {
        sameScene: false,
        dx,
        distanceM,
        direction,
        nextPortalX: route.firstPortal.x,
        nextPortal: route.firstPortal,
        routePath: route.scenePath,
        hops: route.hops,
        hintVi: `${dirWord} ~${distanceM}m → ${route.firstPortal.labelVi} (${crumb})`,
      };
    }
    return {
      sameScene: false,
      dx: 0,
      distanceM: 0,
      direction: 'right',
      hintVi: `Đích ở ${targetScene?.nameVi ?? waypoint.sceneId}`,
    };
  }
  const dx = waypoint.x - playerX;
  const absDx = Math.abs(dx);
  const distanceM = Math.max(0, Math.round(absDx / 12));
  if (absDx <= 72) {
    return {
      sameScene: true,
      dx: 0,
      distanceM: 0,
      direction: 'arrived',
      routePath: [currentSceneId],
      hops: 0,
      hintVi: `Đã tới ${waypoint.labelVi}!`,
    };
  }
  const direction = dx > 0 ? 'right' : 'left';
  return {
    sameScene: true,
    dx,
    distanceM,
    direction,
    routePath: [currentSceneId],
    hops: 0,
    hintVi: `${waypoint.labelVi} · ${direction === 'right' ? 'Sang phải' : 'Sang trái'} ~${distanceM}m`,
  };
}

/** Xác định Quận cha nếu người chơi đang đứng trong một phòng nội thất. */
export function resolveParentDistrictId(sceneId: SceneId): SceneId {
  if (OUTDOOR_DISTRICTS.some((d) => d.id === sceneId)) return sceneId;
  const sc = WORLD_SCENES[sceneId];
  const exitP = sc?.portals.find((p) => p.style === 'exit');
  if (exitP && OUTDOOR_DISTRICTS.some((d) => d.id === exitP.targetScene)) {
    return exitP.targetScene;
  }
  return 'street_plaza';
}

export interface MinimapSnapshot {
  scene: WorldSceneDef;
  playerX: number;
  playerDir: 'left' | 'right' | 'down' | 'up';
  npcs: { x: number; name: string }[];
  waypoint: NavWaypoint | null;
  districtId: number; // Kênh server 1..10
  night: boolean;
  /** Đang bật chế độ Tự động đi tới (Auto-Walk) */
  autoWalking?: boolean;
  /** Tọa độ camera hiện tại để vẽ khung tầm nhìn nhỏ trên minimap */
  camX?: number;
  viewW?: number;
}

function formatCompactSceneTitle(scene: WorldSceneDef): string {
  const d = OUTDOOR_DISTRICTS.find((x) => x.id === scene.id);
  if (d) {
    const shortMap: Record<SceneId, string> = {
      street_plaza: 'Q1 · Quảng Trường',
      street_school: 'Q2 · Học Viện',
      street_chinatown: 'Q3 · Phố Người Hoa',
      street_garage: 'Q4 · Gara & Đua Xe',
      street_nightmarket: 'Q5 · Chợ Đêm',
      street_culture: 'Q6 · Phố Cổ',
      street_station: 'Q7 · Nhà Ga',
      street_lakeside: 'Q8 · Hồ Tây & Nhà',
      street_shopping: 'Q9 · Mua Sắm',
      street_entertainment: 'Q10 · Giải Trí',
    } as Record<SceneId, string>;
    return shortMap[scene.id] ?? `Q${d.districtNum}`;
  }
  return scene.nameVi.length > 21 ? `${scene.nameVi.slice(0, 20)}…` : scene.nameVi;
}

/** Vẽ Minimap 2D Anime-Chibi GPS sắc nét ở góc trên phải (logic 216x74, backing HiDPI 2x). */
export function drawLiveMinimap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: MinimapSnapshot,
  nowSec = Date.now() / 1000,
): void {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. Nền thẻ bo tròn kiểu anime kem ấm (ngày) / kính đêm xanh sâu (đêm)
  const bgTop = snap.night ? '#16203A' : '#FFFDF7';
  const bgBot = snap.night ? '#223154' : '#F6ECDC';
  const cardGrad = ctx.createLinearGradient(0, 0, 0, h);
  cardGrad.addColorStop(0, bgTop);
  cardGrad.addColorStop(1, bgBot);
  ctx.fillStyle = cardGrad;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, w - 1, h - 1, 14);
  ctx.fill();

  // Clip toàn bộ nội dung vào khung bo tròn
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(1, 1, w - 2, h - 2, 13);
  ctx.clip();

  // 2. Dải tiêu đề phía trên
  const headH = 20;
  ctx.fillStyle = snap.night ? 'rgba(13, 20, 40, 0.72)' : 'rgba(255, 245, 228, 0.92)';
  ctx.fillRect(0, 0, w, headH);
  ctx.fillStyle = snap.night ? 'rgba(255,255,255,0.10)' : 'rgba(92,64,51,0.12)';
  ctx.fillRect(0, headH - 1, w, 1);

  // Chấm xanh lá / vàng auto-walk bên trái tiêu đề
  const isAuto = Boolean(snap.autoWalking && snap.waypoint);
  ctx.fillStyle = isAuto ? '#10B981' : '#EE5270';
  ctx.beginPath();
  ctx.arc(10, 10, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = snap.night ? '#F8FAFC' : '#352832';
  ctx.font = '800 10.5px "Baloo 2", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(formatCompactSceneTitle(snap.scene), 17, 13.5, w - 58);

  // Huy hiệu Kênh server (K1..K10)
  const kText = `K${snap.districtId}`;
  const badgeW = 26;
  ctx.fillStyle = '#0D9488';
  ctx.beginPath();
  ctx.roundRect(w - badgeW - 6, 3.5, badgeW, 13, 6.5);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 9px "Baloo 2", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(kText, w - badgeW / 2 - 6, 12.8);

  // 3. Khung bản đồ mini đường phố thu nhỏ
  const mapTop = headH + 2;
  const mapBot = h - 4;
  const mapH = mapBot - mapTop;
  const padX = 11;
  const usableW = Math.max(20, w - padX * 2);
  const sceneW = Math.max(400, snap.scene.width);
  const mapX = (wx: number) => padX + Math.max(0, Math.min(1, wx / sceneW)) * usableW;

  // Bầu trời nhỏ + dải cỏ xanh
  const skyGrad = ctx.createLinearGradient(0, mapTop, 0, mapTop + mapH * 0.45);
  if (snap.night) {
    skyGrad.addColorStop(0, '#1D2B4F');
    skyGrad.addColorStop(1, '#2D3F6D');
  } else {
    skyGrad.addColorStop(0, '#D7F0FF');
    skyGrad.addColorStop(1, '#F5F9EC');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(4, mapTop, w - 8, mapH * 0.48);

  const grassY = mapTop + mapH * 0.42;
  const sidewalkY = mapTop + mapH * 0.48;
  const sidewalkH = mapH * 0.2;
  const roadY = sidewalkY + sidewalkH;
  const roadH = Math.max(12, mapBot - roadY);

  // Dải cây xanh ven phố
  ctx.fillStyle = snap.night ? '#1E4A45' : '#8AD19A';
  ctx.fillRect(4, grassY, w - 8, sidewalkY - grassY + 1);

  // Vỉa hè kem sáng
  ctx.fillStyle = snap.night ? '#3B486B' : '#EFE3CD';
  ctx.fillRect(4, sidewalkY, w - 8, sidewalkH);
  ctx.fillStyle = snap.night ? 'rgba(255,255,255,0.14)' : 'rgba(92,64,51,0.18)';
  ctx.fillRect(4, roadY - 1, w - 8, 1);

  // Lòng đường nhựa sạch sẽ + vạch kẻ tim đường
  ctx.fillStyle = snap.night ? '#202B46' : '#65748C';
  ctx.fillRect(4, roadY, w - 8, roadH);
  ctx.strokeStyle = snap.night ? 'rgba(255, 224, 102, 0.45)' : 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(padX - 3, roadY + roadH * 0.52);
  ctx.lineTo(w - padX + 3, roadY + roadH * 0.52);
  ctx.stroke();
  ctx.setLineDash([]);

  // Khung vùng camera đang nhìn thấy (viewport bracket)
  if (typeof snap.camX === 'number' && typeof snap.viewW === 'number' && snap.viewW > 0) {
    const cLeft = mapX(snap.camX);
    const cRight = mapX(snap.camX + snap.viewW);
    ctx.fillStyle = snap.night ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(cLeft, mapTop + 1, Math.max(10, cRight - cLeft), mapH - 2);
  }

  // 4. Vẽ các tòa nhà thu nhỏ có mái nhà rõ nét & cổng nối 2 đầu Quận
  for (const p of snap.scene.portals) {
    const px = mapX(p.x);
    if (p.style === 'gate' || p.style === 'exit') {
      // Cổng vòm đầu/cuối phố
      ctx.fillStyle = p.accent || '#0D9488';
      ctx.beginPath();
      ctx.roundRect(px - 3, sidewalkY - 11, 6, 12, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // Nhà chức năng thu nhỏ: thân nhà kem + mái nhà màu đặc trưng + cửa nhỏ
      const bw = 11;
      const bh = 9;
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(px - bw / 2, sidewalkY - bh, bw, bh);
      ctx.strokeStyle = '#4A3539';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(px - bw / 2, sidewalkY - bh, bw, bh);
      // Mái ngói nghiêng
      ctx.fillStyle = p.roofColor || p.accent || '#EE5270';
      ctx.beginPath();
      ctx.moveTo(px - bw / 2 - 1.5, sidewalkY - bh + 0.5);
      ctx.lineTo(px, sidewalkY - bh - 5);
      ctx.lineTo(px + bw / 2 + 1.5, sidewalkY - bh + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cửa nhỏ
      ctx.fillStyle = '#8C5B3F';
      ctx.fillRect(px - 1.5, sidewalkY - 3.5, 3, 3.5);
    }
  }

  // Trạm tương tác (chấm vàng kim có viền nâu)
  for (const st of snap.scene.stations) {
    const sx = mapX(st.x);
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#5C4033';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(sx, sidewalkY + sidewalkH * 0.45, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // NPC trên phố (chấm xanh mint nhỏ)
  ctx.fillStyle = '#34D399';
  for (const n of snap.npcs) {
    const nx = mapX(n.x);
    ctx.beginPath();
    ctx.arc(nx, sidewalkY + sidewalkH * 0.72, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Vạch tuyến đường GPS phát sáng + ghim đích đến trên Minimap
  const nav = computeNavigationGuide(snap.scene.id, snap.playerX, snap.waypoint);
  const plX = mapX(snap.playerX);
  const plY = roadY + roadH * 0.52;
  const markerWorldX =
    snap.waypoint && snap.waypoint.sceneId === snap.scene.id
      ? snap.waypoint.x
      : nav?.nextPortalX;

  if (typeof markerWorldX === 'number') {
    const tx = mapX(markerWorldX);
    // Vạch tuyến GPS sáng nối từ người chơi tới đích/cổng
    ctx.strokeStyle = isAuto ? '#10B981' : '#F59E0B';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(plX, plY);
    ctx.lineTo(tx, plY);
    ctx.stroke();

    // Vòng sóng radar tại đích
    const pulse = 4.5 + Math.sin(nowSec * 6.5) * 1.8;
    ctx.strokeStyle = isAuto ? 'rgba(16,185,129,0.85)' : 'rgba(239,68,68,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tx, plY, pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isAuto ? '#10B981' : '#EF4444';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(tx, plY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 6. Vị trí người chơi (hào quang radar + mũi tên hồng viền trắng sắc nét)
  const dirSign = snap.playerDir === 'left' ? -1 : 1;
  const haloR = 6.5 + Math.sin(nowSec * 4.5) * 1.5;
  ctx.fillStyle = 'rgba(255, 59, 107, 0.24)';
  ctx.beginPath();
  ctx.arc(plX, plY, haloR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FF3B6B';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(plX + dirSign * 6.8, plY);
  ctx.lineTo(plX - dirSign * 4.4, plY - 4.4);
  ctx.lineTo(plX - dirSign * 2.2, plY);
  ctx.lineTo(plX - dirSign * 4.4, plY + 4.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Viền ngoài anime đậm nét
  ctx.strokeStyle = snap.night ? 'rgba(148,163,184,0.42)' : '#5C4033';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1, 1, w - 2, h - 2, 13);
  ctx.stroke();

  ctx.restore();
}

/** Tọa độ trực quan 10 Quận trên bản đồ vòng tròn Thành Phố Ngọc Bảo (SVG 680x300). */
const CITY_MAP_NODES: Record<
  SceneId,
  { cx: number; cy: number; num: number; shortVi: string; color: string; icon: string }
> = {
  street_plaza: { cx: 340, cy: 50, num: 1, shortVi: 'Quảng Trường', color: '#EE5270', icon: '⛲' },
  street_school: { cx: 486, cy: 62, num: 2, shortVi: 'Học Viện', color: '#0D9488', icon: '🏫' },
  street_chinatown: { cx: 602, cy: 122, num: 3, shortVi: 'Người Hoa', color: '#DC2626', icon: '🏮' },
  street_garage: { cx: 596, cy: 204, num: 4, shortVi: 'Gara & Đua', color: '#0284C7', icon: '🏎️' },
  street_nightmarket: { cx: 486, cy: 254, num: 5, shortVi: 'Chợ Đêm', color: '#EA580C', icon: '🍢' },
  street_culture: { cx: 340, cy: 262, num: 6, shortVi: 'Phố Cổ', color: '#7C3AED', icon: '🏛️' },
  street_station: { cx: 194, cy: 254, num: 7, shortVi: 'Nhà Ga', color: '#2563EB', icon: '🚄' },
  street_lakeside: { cx: 84, cy: 204, num: 8, shortVi: 'Hồ Tây & Nhà', color: '#059669', icon: '🏠' },
  street_shopping: { cx: 78, cy: 122, num: 9, shortVi: 'Mua Sắm', color: '#DB2777', icon: '🛍️' },
  street_entertainment: { cx: 194, cy: 62, num: 10, shortVi: 'Giải Trí', color: '#E11D48', icon: '🎬' },
} as Record<SceneId, { cx: number; cy: number; num: number; shortVi: string; color: string; icon: string }>;

const CITY_RING_ORDER: SceneId[] = [
  'street_plaza',
  'street_school',
  'street_chinatown',
  'street_garage',
  'street_nightmarket',
  'street_culture',
  'street_station',
  'street_lakeside',
  'street_shopping',
  'street_entertainment',
];

export interface ThreeLevelMapCallbacks {
  currentScene: WorldSceneDef;
  playerX: number;
  activeDistrictId: number; // Kênh server 1..10
  currentWaypoint: NavWaypoint | null;
  autoWalking?: boolean;
  initialTab?: 'city' | 'zone' | 'district';
  /** Đặt điểm đến: autoWalk = false (tự đi theo chỉ dẫn GPS) hoặc autoWalk = true (tự động đi tới, KHÔNG teleport!). */
  onSetWaypoint: (wp: NavWaypoint | null) => void;
  onChangeDistrict: (districtId: number) => void;
}

interface CityLandmarkEntry {
  sceneId: SceneId;
  districtNum: number;
  districtShort: string;
  x: number;
  labelVi: string;
  kindVi: string;
  accent: string;
}

/** Tập hợp toàn bộ tòa nhà chức năng & trạm tương tác thực tế của cả 10 Quận (tọa độ lấy thẳng từ WORLD_SCENES). */
function collectAllCityLandmarks(): CityLandmarkEntry[] {
  const list: CityLandmarkEntry[] = [];
  for (const d of OUTDOOR_DISTRICTS) {
    const sc = WORLD_SCENES[d.id];
    if (!sc) continue;
    const shortName = CITY_MAP_NODES[d.id]?.shortVi ?? d.nameVi;
    for (const p of sc.portals) {
      if (p.style === 'gate' || p.style === 'exit') continue;
      list.push({
        sceneId: d.id,
        districtNum: d.districtNum,
        districtShort: `Q${d.districtNum} · ${shortName}`,
        x: p.x,
        labelVi: p.labelVi,
        kindVi: 'Tòa nhà',
        accent: p.roofColor || p.accent || '#15B89A',
      });
    }
    for (const s of sc.stations) {
      list.push({
        sceneId: d.id,
        districtNum: d.districtNum,
        districtShort: `Q${d.districtNum} · ${shortName}`,
        x: s.x,
        labelVi: s.labelVi,
        kindVi: 'Trạm / Khu vực',
        accent: s.accent || '#F59E0B',
      });
    }
  }
  return list;
}

/** Bản đồ Thành Phố Ngọc Bảo 3 cấp — KHÔNG TELEPORT: chỉ 2 chế độ Tự đi theo chỉ dẫn GPS hoặc Tự động đi tới! */
export function openThreeLevelMapModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  closeModal: () => void,
  cb: ThreeLevelMapCallbacks,
): void {
  let tab: 'city' | 'zone' | 'district' = cb.initialTab ?? 'city';
  let selectedChannel = cb.activeDistrictId;
  const activeDistrictSceneId = resolveParentDistrictId(cb.currentScene.id);
  let inspectedDistrictId: SceneId = activeDistrictSceneId;
  let landmarkScope: 'here' | 'all' = 'here';
  let searchQuery = '';

  const allLandmarks = collectAllCityLandmarks();

  const render = (card: HTMLElement) => {
    const curScene = cb.currentScene;
    const inspectedDistrict =
      OUTDOOR_DISTRICTS.find((d) => d.id === inspectedDistrictId) ?? OUTDOOR_DISTRICTS[0];
    const inspectedScene = WORLD_SCENES[inspectedDistrict.id];
    const inspectedPlaces = allLandmarks
      .filter((l) => l.sceneId === inspectedDistrict.id)
      .sort((a, b) => a.x - b.x);

    // Tính đường đi ngắn nhất BFS từ Quận hiện tại tới Quận đang chọn để vẽ vạch sáng trên bản đồ SVG!
    const routePreview =
      inspectedDistrict.id !== activeDistrictSceneId
        ? findShortestScenePath(activeDistrictSceneId, inspectedDistrict.id)
        : null;
    const routeSvgPts = routePreview
      ? routePreview.scenePath
          .filter((sid) => Boolean(CITY_MAP_NODES[sid]))
          .map((sid) => `${CITY_MAP_NODES[sid].cx},${CITY_MAP_NODES[sid].cy}`)
          .join(' ')
      : '';

    const ringPathPts = CITY_RING_ORDER.map((id) => {
      const n = CITY_MAP_NODES[id];
      return `${n.cx},${n.cy}`;
    }).join(' ');

    const zonePoints = (
      landmarkScope === 'here'
        ? [
            ...curScene.portals.map((p) => ({
              sceneId: curScene.id,
              districtNum: OUTDOOR_DISTRICTS.find((d) => d.id === activeDistrictSceneId)?.districtNum ?? 1,
              districtShort: formatCompactSceneTitle(curScene),
              x: p.x,
              labelVi: p.labelVi,
              kindVi: p.style === 'gate' || p.style === 'exit' ? 'Cổng nối Quận' : 'Tòa nhà',
              accent: p.roofColor || p.accent || '#15B89A',
            })),
            ...curScene.stations.map((s) => ({
              sceneId: curScene.id,
              districtNum: OUTDOOR_DISTRICTS.find((d) => d.id === activeDistrictSceneId)?.districtNum ?? 1,
              districtShort: formatCompactSceneTitle(curScene),
              x: s.x,
              labelVi: s.labelVi,
              kindVi: 'Trạm / Khu vực',
              accent: s.accent || '#F59E0B',
            })),
          ].sort((a, b) => a.x - b.x)
        : allLandmarks
    ).filter((pt) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        pt.labelVi.toLowerCase().includes(q) ||
        pt.districtShort.toLowerCase().includes(q) ||
        pt.kindVi.toLowerCase().includes(q)
      );
    });

    const bodyHtml =
      tab === 'city'
        ? `
          <div style="border-radius:18px;background:linear-gradient(155deg,#DFF5EC 0%,#FCF6E8 52%,#DFF0FF 100%);border:2px solid #5C4033;padding:8px;margin-bottom:10px;position:relative;overflow:hidden;box-shadow:inset 0 2px 10px rgba(92,64,51,0.08);">
            <svg viewBox="0 0 680 302" style="width:100%;height:auto;display:block;user-select:none;">
              <defs>
                <linearGradient id="ybMapWater" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#93C5FD"/>
                  <stop offset="100%" stop-color="#BAE6FD"/>
                </linearGradient>
                <linearGradient id="ybMapPark" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#C8F4DA"/>
                  <stop offset="100%" stop-color="#A7EBC7"/>
                </linearGradient>
              </defs>

              <!-- Vùng Hồ Tây · Sông · Vịnh Biển góc Tây Nam -->
              <ellipse cx="82" cy="232" rx="76" ry="44" fill="url(#ybMapWater)" stroke="#38BDF8" stroke-width="2" opacity="0.9"/>
              <path d="M 38 228 Q 58 220 78 228 T 118 228" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2" stroke-linecap="round"/>
              <path d="M 48 242 Q 68 235 88 242 T 124 242" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.6" stroke-linecap="round"/>
              <text x="16" y="290" font-size="10" font-weight="800" fill="#0369A1">Hồ Tây · Sông · Vịnh Biển</text>

              <!-- Công viên trung tâm xanh mát + hồ sen nhỏ -->
              <ellipse cx="340" cy="154" rx="150" ry="60" fill="url(#ybMapPark)" stroke="#34D399" stroke-width="2.2"/>
              <ellipse cx="340" cy="154" rx="134" ry="46" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.5" stroke-dasharray="5 5"/>
              <circle cx="242" cy="144" r="10" fill="#52B788" opacity="0.55"/>
              <circle cx="254" cy="154" r="8" fill="#40916C" opacity="0.45"/>
              <circle cx="436" cy="146" r="10" fill="#52B788" opacity="0.55"/>
              <circle cx="424" cy="158" r="8" fill="#40916C" opacity="0.45"/>
              <text x="340" y="146" text-anchor="middle" font-size="14" font-weight="900" fill="#065F46">THÀNH PHỐ NGỌC BẢO</text>
              <text x="340" y="164" text-anchor="middle" font-size="10.5" font-weight="700" fill="#047857">
                ${routePreview ? `Lộ trình ngắn nhất: ${escapeHtml(formatRouteBreadcrumbs(routePreview.scenePath))}` : '10 Quận nối liền · Bấm chọn Quận để dẫn đường hoặc tự đi tới'}
              </text>

              <!-- Đại lộ vòng tròn 10 Quận (vỉa hè + mặt đường + tim đường) -->
              <polygon points="${ringPathPts}" fill="none" stroke="#DFCBB0" stroke-width="18" stroke-linejoin="round"/>
              <polygon points="${ringPathPts}" fill="none" stroke="#64748B" stroke-width="12" stroke-linejoin="round"/>
              <polygon points="${ringPathPts}" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="7 6" stroke-linejoin="round"/>

              <!-- Tuyến đường ngắn nhất BFS phát sáng khi chọn Quận khác -->
              ${
                routeSvgPts
                  ? `
                    <polyline points="${routeSvgPts}" fill="none" stroke="#10B981" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>
                    <polyline points="${routeSvgPts}" fill="none" stroke="#FBBF24" stroke-width="3.5" stroke-dasharray="8 6" stroke-linecap="round" stroke-linejoin="round"/>
                  `
                  : ''
              }

              <!-- 10 nút Quận -->
              ${CITY_RING_ORDER.map((sid) => {
                const n = CITY_MAP_NODES[sid];
                const isHere = sid === activeDistrictSceneId;
                const isSelected = sid === inspectedDistrictId;
                const isWp = cb.currentWaypoint?.sceneId === sid;
                return `
                  <g data-map-inspect="${sid}" style="cursor:pointer;">
                    ${isHere ? `<circle cx="${n.cx}" cy="${n.cy}" r="23" fill="rgba(255,59,107,0.16)" stroke="#FF3B6B" stroke-width="2.5" stroke-dasharray="4 3"/>` : ''}
                    ${isWp ? `<circle cx="${n.cx}" cy="${n.cy}" r="26" fill="none" stroke="#10B981" stroke-width="2.5"/>` : ''}
                    <circle cx="${n.cx}" cy="${n.cy}" r="${isSelected ? 17 : 15}" fill="${isSelected ? n.color : '#FFFDF7'}" stroke="${isSelected ? '#352832' : n.color}" stroke-width="3"/>
                    <text x="${n.cx}" y="${n.cy + 4}" text-anchor="middle" font-size="11" font-weight="900" fill="${isSelected ? '#FFFFFF' : '#1F1B2E'}">Q${n.num}</text>
                    <rect x="${n.cx - 56}" y="${n.cy + 18}" width="112" height="18" rx="9" fill="${isSelected ? '#352832' : 'rgba(255,253,247,0.96)'}" stroke="${isSelected ? n.color : '#CBBBA4'}" stroke-width="1.4"/>
                    <text x="${n.cx}" y="${n.cy + 30.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${isSelected ? '#FFFFFF' : '#352832'}">${escapeHtml(n.shortVi)}</text>
                  </g>`;
              }).join('')}
            </svg>
          </div>

          <!-- Thẻ thông tin Quận đang chọn: CHỈ 2 NÚT (Tự đi theo chỉ dẫn / Tự động đi tới — KHÔNG TELEPORT!) -->
          <div style="padding:12px 14px;border-radius:16px;background:#FFFFFF;border:2px solid #EAE2D7;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div style="min-width:220px;flex:1;">
                <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                  <span style="font-weight:900;font-size:15.5px;color:#1F1B2E;">${escapeHtml(inspectedDistrict.nameVi)}</span>
                  ${inspectedDistrict.id === activeDistrictSceneId ? `<span style="font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:#FFE4E6;color:#BE123C;">Bạn đang ở đây</span>` : ''}
                  ${
                    routePreview
                      ? `<span style="font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:#ECFDF5;color:#047857;border:1px solid #6EE7B7;">Cách ${routePreview.hops} chặng · ${escapeHtml(formatRouteBreadcrumbs(routePreview.scenePath))}</span>`
                      : `<span style="font-size:11px;font-weight:700;color:#6A637B;">Dài ${Math.round((inspectedScene?.width ?? 5200) / 10)}m</span>`
                  }
                </div>
                <div style="font-size:12px;color:#6A637B;margin-top:3px;">${escapeHtml(inspectedDistrict.desc)}</div>
              </div>
              <div style="display:flex;gap:7px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-vocab" data-guide-district="${inspectedDistrict.id}" data-auto="0">🧭 Dẫn đường (Tự đi)</button>
                <button type="button" class="btn btn-sm btn-read" data-guide-district="${inspectedDistrict.id}" data-auto="1">🚶 Tự động đi tới</button>
              </div>
            </div>

            ${
              inspectedPlaces.length > 0
                ? `
                  <div style="margin-top:10px;padding-top:9px;border-top:1.5px dashed #EAE2D7;">
                    <div style="font-size:11.5px;font-weight:800;color:#5C4033;margin-bottom:6px;">
                      Công trình tại Quận ${inspectedDistrict.districtNum} (bấm để đặt chỉ dẫn hoặc tự đi thẳng tới cửa):
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;">
                      ${inspectedPlaces
                        .map(
                          (pl) => `
                            <div style="display:inline-flex;align-items:center;gap:4px;padding:3px 6px 3px 9px;border-radius:999px;background:#FFFBF3;border:1.5px solid #E6D8C0;font-size:11.5px;">
                              <span style="font-weight:800;color:#352832;">${escapeHtml(pl.labelVi)}</span>
                              <button type="button" class="yw-pill yw-btn" style="padding:1px 7px;font-size:10.5px;background:#FEF3C7;border-color:#F59E0B;color:#92400E;" data-place-scene="${pl.sceneId}" data-place-x="${pl.x}" data-place-label="${escapeHtml(pl.labelVi)}" data-auto="0" title="Hiện đường dẫn GPS để bạn tự đi">Chỉ đường</button>
                              <button type="button" class="yw-pill yw-btn" style="padding:1px 7px;font-size:10.5px;background:#D1FAE5;border-color:#10B981;color:#065F46;" data-place-scene="${pl.sceneId}" data-place-x="${pl.x}" data-place-label="${escapeHtml(pl.labelVi)}" data-auto="1" title="Nhân vật tự động đi bộ/lái xe tới tận cửa">Tự đi</button>
                            </div>
                          `,
                        )
                        .join('')}
                    </div>
                  </div>
                `
                : ''
            }
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;color:#6A637B;">
            <span>💡 Lái xe sẽ tự động di chuyển nhanh hơn đi bộ. Bấm phím di chuyển bất kỳ để dừng tự đi.</span>
            ${
              cb.currentWaypoint
                ? `<button type="button" class="btn btn-sm btn-soft" data-map-clear-wp>✕ Tắt dẫn đường hiện tại</button>`
                : ''
            }
          </div>
        `
        : tab === 'zone'
          ? `
            <div style="padding:10px 12px;border-radius:14px;background:#FBF7EE;border:1.5px solid #E6D8C0;margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  <button type="button" class="yw-pill yw-btn ${landmarkScope === 'here' ? 'yw-btn-primary' : ''}" data-scope="here" style="padding:4px 10px;font-size:11.5px;">Quận hiện tại</button>
                  <button type="button" class="yw-pill yw-btn ${landmarkScope === 'all' ? 'yw-btn-primary' : ''}" data-scope="all" style="padding:4px 10px;font-size:11.5px;">Toàn thành phố (10 Quận)</button>
                </div>
                <input type="text" data-map-search value="${escapeHtml(searchQuery)}" placeholder="Tìm Trường Hoa Ngữ, Gara, Hồ Tây..." style="flex:1;min-width:170px;max-width:260px;padding:5px 10px;border-radius:999px;border:1.5px solid #D6CBB8;font-size:12px;background:#FFF;" />
                ${
                  cb.currentWaypoint
                    ? `<button type="button" class="btn btn-sm btn-soft" data-map-clear-wp>✕ Tắt GPS</button>`
                    : ''
                }
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:8px;max-height:330px;overflow-y:auto;">
              ${zonePoints
                .map((pt) => {
                  const same = pt.sceneId === curScene.id;
                  const route = same ? null : findShortestScenePath(curScene.id, pt.sceneId);
                  const distM = Math.round(Math.abs(pt.x - cb.playerX) / 12);
                  const dirTxt = same
                    ? Math.abs(pt.x - cb.playerX) <= 72
                      ? 'Ngay tại đây'
                      : pt.x > cb.playerX
                        ? `Sang phải ~${distM}m`
                        : `Sang trái ~${distM}m`
                    : route
                      ? `${pt.districtShort} · ${route.hops} chặng (${formatRouteBreadcrumbs(route.scenePath)})`
                      : pt.districtShort;
                  const isWp = cb.currentWaypoint?.sceneId === pt.sceneId && cb.currentWaypoint?.x === pt.x;
                  return `
                    <div style="padding:10px 12px;border-radius:13px;background:#FFFFFF;border:1.5px solid ${isWp ? '#10B981' : '#EAE2D7'};display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <div style="min-width:0;flex:1;">
                        <div style="font-size:10px;font-weight:800;color:${pt.accent};text-transform:uppercase;">${escapeHtml(pt.kindVi)} · ${escapeHtml(pt.districtShort)}</div>
                        <div style="font-size:13px;font-weight:800;color:#1F1B2E;">${escapeHtml(pt.labelVi)}</div>
                        <div style="font-size:11px;color:#6A637B;">${escapeHtml(dirTxt)}</div>
                      </div>
                      <div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
                        <button type="button" class="btn btn-sm btn-vocab" data-place-scene="${pt.sceneId}" data-place-x="${pt.x}" data-place-label="${escapeHtml(pt.labelVi)}" data-auto="0" style="padding:3px 9px;font-size:11px;white-space:nowrap;">🧭 Chỉ đường</button>
                        <button type="button" class="btn btn-sm btn-read" data-place-scene="${pt.sceneId}" data-place-x="${pt.x}" data-place-label="${escapeHtml(pt.labelVi)}" data-auto="1" style="padding:3px 9px;font-size:11px;white-space:nowrap;">🚶 Tự đi</button>
                      </div>
                    </div>`;
                })
                .join('')}
            </div>
          `
          : `
            <div style="padding:10px 12px;border-radius:14px;background:#E3F8F3;border:1.5px solid #15B89A;margin-bottom:10px;font-size:12.5px;color:#0E7A64;">
              <strong>Hệ thống 10 Kênh chia tải Server</strong> (mỗi kênh tối đa 150 người để luôn mượt 60 FPS — đổi kênh chỉ đổi máy chủ con, vị trí Quận giữ nguyên). Bạn đang ở <strong>Kênh ${selectedChannel}</strong>.
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;max-height:330px;overflow-y:auto;">
              ${WORLD_DISTRICT_CHANNELS.map((ch) => {
                const occ = estimateDistrictOccupancy(ch.id);
                const isCur = ch.id === selectedChannel;
                return `
                  <button type="button" class="yw-item-btn ${isCur ? 'is-active' : ''}" data-pick-district="${ch.id}" style="align-items:flex-start;text-align:left;padding:11px 13px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
                      <span style="font-weight:800;font-size:14.5px;color:#1F1B2E;">${escapeHtml(ch.nameVi)}</span>
                      <span style="font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:999px;background:${occ.badgeColor};color:#FFF;">${occ.statusVi}</span>
                    </div>
                    <div style="font-size:11.5px;font-weight:800;color:#0D826C;margin-top:4px;">Sĩ số: ${occ.online}/${occ.capacity} ${isCur ? '· Đang ở đây' : ''}</div>
                  </button>`;
              }).join('')}
            </div>
          `;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
        <div>
          <h3 style="margin:0;font-size:20px;color:#352832;">Bản Đồ Thành Phố Ngọc Bảo</h3>
          <div style="font-size:12.5px;color:#6A637B;">Kênh ${selectedChannel} · ${escapeHtml(curScene.nameVi)} · Tự đi theo chỉ dẫn hoặc Tự động đi tới</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="yw-pill yw-btn ${tab === 'city' ? 'yw-btn-primary' : ''}" data-map-tab="city">Bản đồ 10 Quận</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'zone' ? 'yw-btn-primary' : ''}" data-map-tab="zone">Tìm Địa Điểm & Dẫn Đường</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'district' ? 'yw-btn-primary' : ''}" data-map-tab="district">Đổi Kênh Server (Kênh ${selectedChannel})</button>
      </div>
      ${bodyHtml}
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
    card.querySelectorAll<HTMLElement>('[data-map-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = (b.dataset.mapTab as typeof tab) ?? 'city';
        render(card);
      });
    });

    card.querySelectorAll<SVGElement>('[data-map-inspect]').forEach((node) => {
      node.addEventListener('click', () => {
        const sid = node.getAttribute('data-map-inspect') as SceneId | null;
        if (sid) {
          inspectedDistrictId = sid;
          render(card);
        }
      });
    });

    card.querySelectorAll<HTMLElement>('[data-guide-district]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.guideDistrict as SceneId;
        const autoWalk = btn.dataset.auto === '1';
        const sc = WORLD_SCENES[target];
        const centerTarget = sc ? Math.round(sc.width * 0.42) : 1200;
        cb.onSetWaypoint({
          sceneId: target,
          x: centerTarget,
          labelVi: sc?.nameVi ?? target,
          autoWalk,
        });
        closeModal();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-place-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sceneId = btn.dataset.placeScene as SceneId;
        const x = Number(btn.dataset.placeX ?? 1000);
        const labelVi = btn.dataset.placeLabel || 'Điểm đến';
        const autoWalk = btn.dataset.auto === '1';
        cb.onSetWaypoint({ sceneId, x, labelVi, autoWalk });
        closeModal();
      });
    });

    card.querySelectorAll<HTMLElement>('[data-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        landmarkScope = (btn.dataset.scope as 'here' | 'all') ?? 'here';
        render(card);
      });
    });

    const searchInput = card.querySelector<HTMLInputElement>('[data-map-search]');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        const caret = searchInput.selectionStart ?? searchQuery.length;
        render(card);
        const nextInput = card.querySelector<HTMLInputElement>('[data-map-search]');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(caret, caret);
        }
      });
    }

    card.querySelector('[data-map-clear-wp]')?.addEventListener('click', () => {
      cb.onSetWaypoint(null);
      closeModal();
    });

    card.querySelectorAll<HTMLElement>('[data-pick-district]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.pickDistrict);
        if (!Number.isInteger(id)) return;
        selectedChannel = id;
        cb.onChangeDistrict(id);
        closeModal();
      });
    });
  };

  openModal('', render);
}
