/**
 * Hệ thống nạp Asset `.webp` chuẩn V4 Ironclad cho Yubao World 2D (`assetLoader.ts`).
 *
 * Cấu trúc thư mục hỗ trợ (ưu tiên `.webp`, tự fallback `.png` hoặc vẽ 2D khi file chưa có):
 * - `icons/`
 * - `characters/` (nhân vật neo chính giữa 2 bàn chân, `pivotX = 0.5, pivotY = 1.0`)
 * - `vehicles/` (16 xe ngang 90°, hỗ trợ Sơn Chroma 2 lớp `*-mask.webp` + `*-details.webp` & `hue-rotate`)
 * - `world/tiles/`
 * - `world/buildings/` (10 nhà ở `nha_*.webp` + 5 công trình thành phố `city_*.webp`, đáy ngang phẳng)
 * - `world/props/`
 * - `fishing/gear/` & `fishing/fish-atlas.webp`
 *
 * Không phát request 404 gây nhiễu console: chỉ nạp các file thực sự tồn tại trong `WORLD2D_PUBLIC_ASSETS`.
 */

import { WORLD2D_PUBLIC_ASSETS } from './assetManifest';
import {
  getCharSpriteStripSpec,
  type CharSpriteAction,
  type CharSpriteDir,
  type CharSpriteGender,
} from './characterSpriteManifest';

export type VehicleChromaMode = '2layer' | 'hue' | 'fixed';

const AVAILABLE_ASSETS = new Set<string>(WORLD2D_PUBLIC_ASSETS);
const imageCache = new Map<string, HTMLImageElement | null>();
const tintedCanvasCache = new Map<string, HTMLCanvasElement>();

function getBaseUrl(): string {
  try {
    return (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

/** Chuẩn hóa đường dẫn tương đối trong `public/` về dạng không có dấu `/` đầu. */
export function normalizeAssetRelPath(relPath: string): string {
  return relPath.replace(/^\/+/, '').replace(/\\/g, '/');
}

/** Kiểm tra 1 file asset có thực sự tồn tại trong manifest build/dev không (tránh 404). */
export function isAssetAvailable(relPath: string, manifest: ReadonlySet<string> = AVAILABLE_ASSETS): boolean {
  return manifest.has(normalizeAssetRelPath(relPath));
}

/**
 * Ưu tiên `.webp` trước, rồi `.png`, rồi `.jpg`.
 * Nhận `stem` không đuôi (vd `world/buildings/nha_lau_den_long` hoặc `world/interiors/int_real_estate`).
 */
export function resolvePreferredAssetPath(
  stem: string,
  manifest: ReadonlySet<string> = AVAILABLE_ASSETS,
): string | null {
  const clean = normalizeAssetRelPath(stem).replace(/\.(webp|png|jpe?g)$/i, '');
  for (const ext of ['webp', 'png', 'jpg', 'jpeg'] as const) {
    const candidate = `${clean}.${ext}`;
    if (manifest.has(candidate)) return candidate;
  }
  return null;
}

/** Trả URL đầy đủ có `BASE_URL` cho thẻ `<img>` nếu asset tồn tại, ngược lại trả `null`. */
export function getAssetPublicUrl(stem: string, manifest: ReadonlySet<string> = AVAILABLE_ASSETS): string | null {
  const rel = resolvePreferredAssetPath(stem, manifest);
  if (!rel) return null;
  const base = getBaseUrl();
  return `${base.endsWith('/') ? base : `${base}/`}${rel}`;
}

/** Nạp & cache `HTMLImageElement` theo đường dẫn ưu tiên `.webp` → `.png`. Trả `null` khi chưa sẵn sàng hoặc chưa có file. */
export function getLoadedSprite(stem: string): HTMLImageElement | null {
  const rel = resolvePreferredAssetPath(stem);
  if (!rel) return null;

  const existing = imageCache.get(rel);
  if (existing !== undefined) {
    if (existing && existing.complete && existing.naturalWidth > 0) return existing;
    return null;
  }

  if (typeof Image === 'undefined') return null;

  const img = new Image();
  img.decoding = 'async';
  imageCache.set(rel, img);
  img.onerror = () => {
    imageCache.set(rel, null);
  };
  const base = getBaseUrl();
  img.src = `${base.endsWith('/') ? base : `${base}/`}${rel}`;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Vẽ sprite có khóa điểm neo (Anchor/Pivot):
 * - Mặc định `(pivotX = 0.5, pivotY = 1.0)`: tâm ngang, đáy chạm đúng đường chân đế (`anchorY`).
 */
export function drawAnchoredSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  anchorX: number,
  anchorY: number,
  drawW: number,
  drawH: number,
  pivotX = 0.5,
  pivotY = 1.0,
): void {
  const x = anchorX - drawW * pivotX;
  const y = anchorY - drawH * pivotY;
  ctx.drawImage(img, x, y, drawW, drawH);
}

/** Ánh xạ `HouseStyleId` trong `housingCatalog.ts` sang đúng tên file V4 `world/buildings/nha_*.webp`. */
export function mapHouseIdToAssetStem(houseId: string): string {
  const map: Record<string, string> = {
    leu_tranh_nho: 'world/buildings/nha_leu_tranh_nho',
    nha_go_ven_ho: 'world/buildings/nha_nha_go_ven_ho',
    nha_pho_2_tang: 'world/buildings/nha_nha_pho_2_tang',
    biet_thu_vuon: 'world/buildings/nha_biet_thu_vuon',
    can_ho_cao_cap: 'world/buildings/nha_can_ho_cao_cap',
    penthouse_ho_tay: 'world/buildings/nha_penthouse_ho_tay',
    biet_thu_bien: 'world/buildings/nha_biet_thu_bien',
    lau_dai_ngoc: 'world/buildings/nha_lau_dai_ngoc',
    nha_banh_gung_gs: 'world/buildings/nha_nha_banh_gung',
    lau_den_long_tet: 'world/buildings/nha_lau_den_long',
  };
  return map[houseId] ?? `world/buildings/nha_${houseId}`;
}

/** Vẽ sprite nhà ở `.webp`/`.png` giữ đúng tỷ lệ & đáy ngang phẳng nếu đã có file; trả `true` nếu đã vẽ. */
export function drawHouseSpriteIfAvailable(
  ctx: CanvasRenderingContext2D,
  houseId: string,
  targetW: number,
  targetH: number,
  night: boolean,
): boolean {
  const img = getLoadedSprite(mapHouseIdToAssetStem(houseId));
  if (!img) return false;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawH = Math.max(targetH * 1.18, targetW / Math.max(0.5, aspect));
  const drawW = drawH * aspect;
  ctx.save();
  if (night) {
    ctx.filter = 'brightness(0.84) saturate(1.06)';
  }
  drawAnchoredSprite(ctx, img, 0, 2, drawW, drawH, 0.5, 1.0);
  ctx.restore();
  return true;
}

/** Ánh xạ toàn bộ 19 cửa tòa nhà chức năng `SceneId` sang đúng file mặt tiền V4 trong `public/world/buildings/`. */
export function mapPortalSceneToCityAsset(targetScene: string): string | null {
  const map: Record<string, string> = {
    int_cathedral: 'city_nha_tho_lon',
    int_temple: 'city_chua_dai_bao',
    int_boba: 'city_quan_tra_sua',
    int_police: 'city_don_canh_sat',
    int_school: 'city_hoc_vien',
    int_arena: 'city_loi_dai',
    int_library: 'city_thu_vien',
    int_shop_hair: 'city_salon_toc',
    int_shop_fashion: 'city_shop_thoi_trang',
    int_shop_wings: 'city_tiem_phu_kien',
    int_shop_pet: 'city_tiem_thu_cung',
    int_shop_realestate: 'city_tiem_dia_oc',
    int_shop_furniture: 'city_tiem_noi_that',
    int_garage: 'city_showroom_gara',
    int_hotpot: 'city_nha_hang_lau',
    int_theater: 'city_nha_hat_co_phong',
    int_station: 'city_nha_ga_cao_toc',
    int_bank: 'city_ngan_hang',
    int_hospital: 'city_benh_vien',
    street_entertainment: 'city_khu_giai_tri',
  };
  return map[targetScene] ?? null;
}

/** Ánh xạ toàn bộ 17 quán / gian hàng / sạp / xe đẩy ngoài phố sang file V4 `public/world/buildings/*.webp`. */
export function mapStationToBuildingAsset(action: string, vendorKind?: string): { name: string; targetH: number } | null {
  if (vendorKind) {
    const vMap: Record<string, string> = {
      tanghulu: 'stall_xe_keo_ho_lo',
      lemon_tea: 'stall_xe_tra_chanh',
      cheap_fashion: 'stall_sap_quan_ao_dem',
      bbq: 'stall_sap_xien_nuong',
      jianbing: 'stall_xe_banh_kep',
    };
    const name = vMap[vendorKind];
    return name ? { name, targetH: 158 } : null;
  }
  const sMap: Record<string, { name: string; targetH: number }> = {
    open_food_stall: { name: 'city_quan_banh_bao', targetH: 234 },
    open_idiom_tea: { name: 'city_tra_quan_thanh_ngu', targetH: 238 },
    open_delivery_post: { name: 'city_buu_dien', targetH: 232 },
    open_fish_shop: { name: 'city_tiem_ca_ho_tay', targetH: 224 },
    open_tour_bus: { name: 'stall_tram_xe_buyt', targetH: 186 },
    open_lucky_wheel: { name: 'stall_vong_quay', targetH: 204 },
    open_lantern_riddle: { name: 'stall_den_long_do_chu', targetH: 188 },
    open_calligraphy_quiz: { name: 'city_phong_tranh_thu_phap', targetH: 230 },
    open_museum_quiz: { name: 'city_bao_tang', targetH: 242 },
    open_intercity_hub: { name: 'city_quay_ve_tau', targetH: 224 },
    open_cinema: { name: 'city_rap_chieu_phim', targetH: 256 },
    open_music_cafe: { name: 'city_cafe_nhac_3_tang', targetH: 258 },
    open_racetrack: { name: 'city_truong_dua', targetH: 230 },
  };
  return sMap[action] ?? null;
}

const seamlessBackdropCache = new Map<string, HTMLCanvasElement>();

/**
 * Tạo dải panorama nền liền mạch siêu dài (ghép phản chiếu + hòa alpha mượt vùng biên)
 * để khi kéo camera chạy dọc toàn bộ 3.600–4.400px của Quận tuyệt đối KHÔNG bao giờ có đường cắt dọc.
 */
function getSeamlessBackdropPanorama(
  img: HTMLImageElement,
  cacheKey: string,
  bottomCropRatio = 0.91,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = seamlessBackdropCache.get(cacheKey);
  if (cached) return cached;

  const srcW = img.naturalWidth;
  const srcY = Math.round(img.naturalHeight * 0.02);
  const srcH = Math.round(img.naturalHeight * Math.max(0.55, Math.min(0.95, bottomCropRatio - 0.02)));
  if (srcW < 32 || srcH < 32) return null;

  // Ghép 2 bản (bình thường + lật ngang) với vùng chồng lấn hòa alpha 14% để triệt tiêu hoàn toàn đường nối
  const overlap = Math.max(24, Math.round(srcW * 0.14));
  const outW = srcW * 2 - overlap;
  const off = document.createElement('canvas');
  off.width = outW;
  off.height = srcH;
  const octx = off.getContext('2d');
  if (!octx) return null;

  // Bản trái (gốc)
  octx.drawImage(img, 0, srcY, srcW, srcH, 0, 0, srcW, srcH);

  // Bản phải (lật ngang) vẽ lên canvas phụ có mặt nạ mờ dần ở mép trái để hòa tan tự nhiên
  const rightTile = document.createElement('canvas');
  rightTile.width = srcW;
  rightTile.height = srcH;
  const rctx = rightTile.getContext('2d');
  if (!rctx) return null;
  rctx.save();
  rctx.translate(srcW, 0);
  rctx.scale(-1, 1);
  rctx.drawImage(img, 0, srcY, srcW, srcH, 0, 0, srcW, srcH);
  rctx.restore();

  // QUAN TRỌNG: destination-in phải vẽ ĐÚNG 1 hình chữ nhật phủ toàn bộ srcW (nếu vẽ 2 fillRect rời, lần 1 sẽ xóa sạch phần còn lại!)
  rctx.globalCompositeOperation = 'destination-in';
  const fadeStop = Math.min(0.4, overlap / Math.max(1, srcW));
  const mask = rctx.createLinearGradient(0, 0, srcW, 0);
  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(fadeStop * 0.5, 'rgba(0,0,0,0.65)');
  mask.addColorStop(fadeStop, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,1)');
  rctx.fillStyle = mask;
  rctx.fillRect(0, 0, srcW, srcH);
  rctx.globalCompositeOperation = 'source-over';

  octx.drawImage(rightTile, srcW - overlap, 0);

  if (seamlessBackdropCache.size > 16) {
    const first = seamlessBackdropCache.keys().next().value;
    if (first) seamlessBackdropCache.delete(first);
  }
  seamlessBackdropCache.set(cacheKey, off);
  return off;
}

/** Tỷ lệ cắt đáy chính xác cho từng ảnh nền Quận (cắt sạch hoàn toàn dải sương/đường xám trống ở mép dưới ảnh gốc). */
const BACKDROP_BOTTOM_CROP: Record<string, number> = {
  street_plaza: 0.765,
  street_station: 0.88,
  street_garage: 0.9,
  street_nightmarket: 0.92,
  street_entertainment: 0.935,
  street_culture: 0.935,
  street_shopping: 0.945,
  street_chinatown: 0.95,
  street_school: 0.96,
  street_lakeside: 0.96,
};

/** Vẽ nền Skyline minh họa V4 (`public/world/backdrops/bg_<sceneId>.{webp,png,jpg}`) liền mạch kéo dài suốt toàn Quận. */
export function drawDistrictBackdropSpriteIfAvailable(
  ctx: CanvasRenderingContext2D,
  sceneId: string,
  viewW: number,
  horizonY: number,
  camX: number,
  dayPeriod: 'dawn' | 'day' | 'sunset' | 'night',
  sceneWidth = 3800,
): boolean {
  const img = getLoadedSprite(`world/backdrops/bg_${sceneId}`);
  if (!img) return false;
  const cropRatio = BACKDROP_BOTTOM_CROP[sceneId] ?? 0.92;
  const pano = getSeamlessBackdropPanorama(img, `bg_${sceneId}_${cropRatio}`, cropRatio);
  const srcW = pano ? pano.width : img.naturalWidth;
  const srcH = pano ? pano.height : Math.round(img.naturalHeight * (cropRatio - 0.02));

  // Kéo nền cao thoáng & rộng phủ trọn toàn bộ chiều dài phố theo parallax nhẹ (0.16) — đáy nền ăn khít xuống sau thảm cỏ floorTop!
  const drawH = Math.max(306, horizonY + 52);
  const naturalDrawW = Math.round((drawH * srcW) / Math.max(1, srcH));
  const maxCam = Math.max(1, sceneWidth - viewW);
  const travel = Math.round(maxCam * 0.16);
  const drawW = Math.max(naturalDrawW, viewW + travel + 16);
  const camRatio = Math.max(0, Math.min(1, camX / maxCam));
  const drawX = -Math.round(camRatio * Math.max(0, drawW - viewW));

  ctx.save();
  if (dayPeriod === 'night') {
    ctx.filter = 'brightness(0.42) saturate(1.12) hue-rotate(195deg)';
  } else if (dayPeriod === 'sunset') {
    ctx.filter = 'brightness(0.88) saturate(1.22) sepia(0.24)';
  } else if (dayPeriod === 'dawn') {
    ctx.filter = 'brightness(0.95) saturate(0.96)';
  }
  ctx.drawImage(
    pano ?? img,
    0,
    0,
    srcW,
    srcH,
    drawX,
    Math.floor(horizonY - drawH + 14),
    drawW + 2,
    drawH,
  );
  ctx.restore();
  return true;
}

/** Vẽ sprite Pet V4 trong suốt (`public/pets/pet_<species>.{webp,png}`) neo đúng chân đế. */
export function drawPetSpriteIfAvailable(
  ctx: CanvasRenderingContext2D,
  species: string,
  targetH: number,
): boolean {
  const img = getLoadedSprite(`pets/pet_${species}`);
  if (!img) return false;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawW = targetH * aspect;
  drawAnchoredSprite(ctx, img, 0, 2, drawW, targetH, 0.5, 1.0);
  return true;
}

/** Danh sách 12 mẫu nhà phố trang trí V4 (`public/world/buildings/pho_*.webp`) thay thế khung Canvas cũ. */
export const TOWNHOUSE_ASSET_NAMES = [
  'pho_nha_sach',
  'pho_tiem_hoa',
  'pho_cafe_meo',
  'pho_tiem_banh',
  'pho_tiem_tra',
  'pho_tiem_thuoc',
  'pho_tiem_gom',
  'pho_tiem_den',
  'pho_banh_ngot',
  'pho_tap_hoa',
  'pho_tiem_may',
  'pho_nha_pho',
] as const;

export function drawTownhouseSpriteIfAvailable(
  ctx: CanvasRenderingContext2D,
  specIndex: number,
  targetH: number,
  night: boolean,
): boolean {
  const name = TOWNHOUSE_ASSET_NAMES[Math.abs(specIndex) % TOWNHOUSE_ASSET_NAMES.length];
  return drawCityBuildingSpriteIfAvailable(ctx, name, 0, 2, targetH, night);
}

/** Trả ảnh nền nội thất 2.5D (`public/world/interiors/<name>.{webp,png,jpg}`) cho cảnh trong nhà nếu có. */
export function getInteriorBgSprite(sceneId: string): HTMLImageElement | null {
  const alias: Record<string, string> = {
    int_shop_realestate: 'int_real_estate',
    int_shop_furniture: 'int_furniture',
  };
  const key = alias[sceneId] ?? sceneId;
  return getLoadedSprite(`world/interiors/${key}`) ?? getLoadedSprite(`world/interiors/${sceneId}`);
}

/** Vẽ công trình thành phố (`city_tiem_ca_ho_tay`, `city_nha_tho_lon`, `city_chua_dai_bao`, ...) nếu đã có file. */
export function drawCityBuildingSpriteIfAvailable(
  ctx: CanvasRenderingContext2D,
  cityAssetName: string,
  cx: number,
  groundY: number,
  targetH: number,
  night: boolean,
): boolean {
  const img = getLoadedSprite(`world/buildings/${cityAssetName}`);
  if (!img) return false;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawW = targetH * aspect;
  ctx.save();
  if (night) {
    ctx.filter = 'brightness(0.84) saturate(1.05)';
  }
  drawAnchoredSprite(ctx, img, cx, groundY, drawW, targetH, 0.5, 1.0);
  ctx.restore();
  return true;
}

/** Chiến lược sơn Chroma chuẩn V4 Phần 4 cho toàn bộ 16 phương tiện. */
export function getVehicleChromaMode(vehicleId: string): VehicleChromaMode {
  if (vehicleId === 'ngu-kiem' || vehicleId === 'truc-thang') {
    return 'fixed';
  }
  return '2layer';
}

/** Tính góc xoay sắc độ (độ) từ màu hex nguồn sang màu hex đích (dùng cho `hue-rotate` dải đèn LED neon). */
export function computeHueShiftDeg(baseHex: string, targetHex: string): number {
  const hexToHue = (hex: string): number => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return 0;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d === 0) return 0;
    let h = 0;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return Math.round(((h * 60) + 360) % 360);
  };
  return ((hexToHue(targetHex) - hexToHue(baseHex)) % 360 + 360) % 360;
}

/** Trả URL ảnh đại diện của phương tiện (ưu tiên `vehicles/xe_<id>.webp` → fallback `items/art-xe-<id>.webp`). */
export function getVehicleThumbUrl(
  vehicleId: string,
  manifest: ReadonlySet<string> = AVAILABLE_ASSETS,
): string | null {
  const direct = getAssetPublicUrl(`vehicles/xe_${vehicleId}`, manifest);
  if (direct) return direct;
  const legacy = getAssetPublicUrl(`items/art-xe-${vehicleId}`, manifest);
  if (legacy) return legacy;
  return null;
}

function getTintedMaskCanvas(maskImg: HTMLImageElement, colorHex: string, key: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = tintedCanvasCache.get(key);
  if (cached) return cached;

  const off = document.createElement('canvas');
  off.width = maskImg.naturalWidth;
  off.height = maskImg.naturalHeight;
  const octx = off.getContext('2d');
  if (!octx) return null;

  // Vẽ lớp mask gốc có sẵn 3 bậc cel-shading xám-trắng -> nhân màu (`multiply`) giữ sắc độ -> cắt lại theo alpha gốc
  octx.drawImage(maskImg, 0, 0);
  octx.globalCompositeOperation = 'multiply';
  octx.fillStyle = colorHex;
  octx.fillRect(0, 0, off.width, off.height);
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(maskImg, 0, 0);
  octx.globalCompositeOperation = 'source-over';

  if (tintedCanvasCache.size > 48) {
    const firstKey = tintedCanvasCache.keys().next().value;
    if (firstKey) tintedCanvasCache.delete(firstKey);
  }
  tintedCanvasCache.set(key, off);
  return off;
}

/** Kiểm tra nhanh phương tiện có sprite bánh xe xoay đồng tâm riêng (`vehicles/xe_<id>-wheel.webp`) không. */
export function hasVehicleWheelSpriteLoaded(vehicleId: string): boolean {
  return getLoadedSprite(`vehicles/xe_${vehicleId}-wheel`) !== null;
}

/**
 * Vẽ một bánh xe đồng tâm xoay quanh đúng trục tâm `(cx, cy)` với bán kính `radius` và góc `angle`.
 * Bánh xe luôn tách khỏi thân xe để bám sát mặt đường trong khi thân + người lái nhún nhẹ theo trục Y.
 */
export function drawVehicleRotatingWheelIfAvailable(
  ctx: CanvasRenderingContext2D,
  vehicleId: string,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
): boolean {
  const img = getLoadedSprite(`vehicles/xe_${vehicleId}-wheel`);
  if (!img) return false;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.drawImage(img, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  return true;
}

/**
 * Vẽ lớp TRƯỚC cabin của xe (`vehicles/xe_<id>-front-mask.webp` nhuộm màu Chroma + `vehicles/xe_<id>-front.webp`)
 * nằm TRÊN nhân vật & Pet đang ngồi trong khoang lái (cửa dưới, trụ kính, kính chắn gió),
 * giúp nhân vật ngồi thật TRONG cabin ô tô / mui trần / trực thăng thay vì dán đè bên ngoài.
 */
export function drawVehicleFrontOverlayIfAvailable(
  ctx: CanvasRenderingContext2D,
  vehicleId: string,
  paintColor: string,
  targetW = 132,
): boolean {
  const frontMask = getLoadedSprite(`vehicles/xe_${vehicleId}-front-mask`);
  const frontDetail = getLoadedSprite(`vehicles/xe_${vehicleId}-front`);
  if (!frontMask && !frontDetail) return false;
  const refImg = frontDetail ?? frontMask!;
  const aspect = refImg.naturalWidth / Math.max(1, refImg.naturalHeight);
  const drawH = targetW / Math.max(0.4, aspect);
  if (frontMask) {
    const tinted = getTintedMaskCanvas(frontMask, paintColor, `${vehicleId}:front:${paintColor}`);
    if (tinted) {
      ctx.drawImage(tinted, -targetW / 2, -drawH, targetW, drawH);
    } else {
      drawAnchoredSprite(ctx, frontMask, 0, 0, targetW, drawH, 0.5, 1.0);
    }
  }
  if (frontDetail) {
    drawAnchoredSprite(ctx, frontDetail, 0, 0, targetW, drawH, 0.5, 1.0);
  }
  return true;
}

/** Kiểm tra nhanh phương tiện đã có sprite `.webp`/`.png` tải xong chưa (để lớp Front không vẽ đè Canvas cũ). */
export function hasVehicleSpriteLoaded(vehicleId: string): boolean {
  const mode = getVehicleChromaMode(vehicleId);
  if (mode === '2layer') {
    if (getLoadedSprite(`vehicles/xe_${vehicleId}-mask`) && getLoadedSprite(`vehicles/xe_${vehicleId}-details`)) {
      return true;
    }
  }
  return getLoadedSprite(`vehicles/xe_${vehicleId}`) !== null;
}

/**
 * Vẽ sprite phương tiện `.webp` với khóa trục 2 bánh ngang tuyệt đối (`pivotX = 0.5, pivotY = 1.0`)
 * và hỗ trợ đầy đủ 3 chế độ Sơn Chroma V4 (`2layer` mask+details · `hue` neon · `fixed`).
 * Trả `true` nếu đã vẽ bằng sprite `.webp`, `false` để fallback cleanly.
 */
export function drawVehicleSpriteIfAvailable(
  ctx: CanvasRenderingContext2D,
  vehicleId: string,
  paintColor: string,
  defaultColor: string,
  targetW = 128,
): boolean {
  const mode = getVehicleChromaMode(vehicleId);

  // 1) Chế độ 2 lớp: `vehicles/xe_<id>-mask.webp` nhuộm màu + `vehicles/xe_<id>-details.webp`
  if (mode === '2layer') {
    const maskImg = getLoadedSprite(`vehicles/xe_${vehicleId}-mask`);
    const detailImg = getLoadedSprite(`vehicles/xe_${vehicleId}-details`);
    if (maskImg && detailImg) {
      const aspect = maskImg.naturalWidth / Math.max(1, maskImg.naturalHeight);
      const drawH = targetW / Math.max(0.4, aspect);
      const tinted = getTintedMaskCanvas(maskImg, paintColor, `${vehicleId}:${paintColor}`);
      if (tinted) {
        ctx.drawImage(tinted, -targetW / 2, -drawH, targetW, drawH);
      } else {
        drawAnchoredSprite(ctx, maskImg, 0, 0, targetW, drawH, 0.5, 1.0);
      }
      drawAnchoredSprite(ctx, detailImg, 0, 0, targetW, drawH, 0.5, 1.0);
      return true;
    }
  }

  // 2) Sprite đơn `vehicles/xe_<id>.webp` (có áp `hue-rotate` nếu mode === 'hue')
  const img = getLoadedSprite(`vehicles/xe_${vehicleId}`);
  if (!img) return false;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const drawH = targetW / Math.max(0.4, aspect);
  ctx.save();
  if (mode === 'hue' && paintColor.toLowerCase() !== defaultColor.toLowerCase()) {
    const deg = computeHueShiftDeg(defaultColor, paintColor);
    if (deg !== 0) ctx.filter = `hue-rotate(${deg}deg)`;
  }
  drawAnchoredSprite(ctx, img, 0, 0, targetW, drawH, 0.5, 1.0);
  ctx.restore();
  return true;
}

/** Trả sprite tile môi trường (`world/tiles/<name>.webp`) nếu đã có file. */
export function getTileSprite(tileName: string): HTMLImageElement | null {
  return getLoadedSprite(`world/tiles/${tileName}`);
}

/** Trả sprite cá từ Atlas 9x9 (`fishing/fish-atlas.webp`) theo chỉ số 0..80 nếu đã có file. */
export function drawFishFromAtlasIfAvailable(
  ctx: CanvasRenderingContext2D,
  fishIndex: number,
  cx: number,
  cy: number,
  drawSize: number,
): boolean {
  if (fishIndex < 0 || fishIndex >= 81) return false;
  const atlas = getLoadedSprite('fishing/fish-atlas');
  if (!atlas) return false;
  const cols = 9;
  const rows = 9;
  const cellW = atlas.naturalWidth / cols;
  const cellH = atlas.naturalHeight / rows;
  const col = fishIndex % cols;
  const row = Math.floor(fishIndex / cols);
  ctx.drawImage(
    atlas,
    col * cellW,
    row * cellH,
    cellW,
    cellH,
    cx - drawSize / 2,
    cy - drawSize / 2,
    drawSize,
    drawSize,
  );
  return true;
}

/** Trả URL icon UI từ `icons/` hoặc thumbnail từ `layers/thumbs/` nếu có file thật. */
export function getUiIconUrl(
  iconName: string,
  manifest: ReadonlySet<string> = AVAILABLE_ASSETS,
): string | null {
  return (
    getAssetPublicUrl(`icons/${iconName}`, manifest) ??
    getAssetPublicUrl(`layers/thumbs/${iconName}`, manifest)
  );
}

/**
 * Bộ phát Sprite Frame nguyên người chuẩn V4 (46 strip Nam/Nữ × 8 hành động × 3 góc, pivot 0.5, 1.0).
 * Hỗ trợ đầy đủ 3 chế độ `loop`, `loop-pingpong` và `once` từ `characterSpriteManifest.ts`.
 * Trả `true` nếu đã vẽ frame thành công, `false` nếu ảnh chưa tải xong.
 */
export function drawCharacterSpriteFrame(
  ctx: CanvasRenderingContext2D,
  opts: {
    gender: CharSpriteGender;
    action: CharSpriteAction;
    dir: CharSpriteDir;
    flipX?: boolean;
    time: number;
    targetH: number;
    freezeFrame0?: boolean;
  },
): boolean {
  const spec = getCharSpriteStripSpec(opts.gender, opts.action, opts.dir);
  if (!spec) return false;
  const img = getLoadedSprite(spec.stem);
  if (!img) return false;

  let frameIdx = 0;
  if (!opts.freezeFrame0 && spec.frames > 1) {
    const rawStep = Math.max(0, Math.floor(opts.time * spec.fps));
    if (spec.loop === 'once') {
      frameIdx = Math.min(spec.frames - 1, rawStep);
    } else if (spec.loop === 'loop-pingpong' && spec.frames > 2) {
      const cycle = (spec.frames - 1) * 2;
      const pos = rawStep % cycle;
      frameIdx = pos < spec.frames ? pos : cycle - pos;
    } else {
      frameIdx = rawStep % spec.frames;
    }
  }

  const drawH = opts.targetH;
  const drawW = (spec.cellW / Math.max(1, spec.cellH)) * drawH;
  const srcX = frameIdx * spec.cellW;

  ctx.save();
  if (opts.flipX) ctx.scale(-1, 1);
  ctx.drawImage(
    img,
    srcX,
    0,
    spec.cellW,
    spec.cellH,
    -drawW * 0.5,
    -drawH,
    drawW,
    drawH,
  );
  ctx.restore();
  return true;
}


function toKebabAssetId(id: string): string {
  return id.replace(/_/g, '-');
}

interface ProcessedHairResult {
  canvas: HTMLCanvasElement;
  scaleBoost: number;
}

const featureCanvasCache = new Map<string, HTMLCanvasElement>();
const hairCanvasCache = new Map<string, ProcessedHairResult>();

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
}

/**
 * Tách riêng chi tiết mắt hoặc miệng/má/tàn nhang từ file `mat/*.png` (chuyển vùng da màu be của mặt thành trong suốt
 * để tuyệt đối KHÔNG che mất tóc mái hay tạo viền hình chữ nhật trên khuôn mặt!).
 */
function getExtractedFeatureCanvas(
  img: HTMLImageElement,
  cacheKey: string,
  yStartFrac: number,
  yEndFrac: number,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = featureCanvasCache.get(cacheKey);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 16 || h < 16) return null;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;
  octx.drawImage(img, 0, 0);

  const imgData = octx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Lấy mẫu màu da trán giữa đầu (x = 50%, y = 14%) để tách da thành trong suốt chính xác
  const sampleIdx = (Math.round(h * 0.14) * w + Math.round(w * 0.5)) * 4;
  const skinR = d[sampleIdx + 3] > 200 ? d[sampleIdx] : 244;
  const skinG = d[sampleIdx + 3] > 200 ? d[sampleIdx + 1] : 199;
  const skinB = d[sampleIdx + 3] > 200 ? d[sampleIdx + 2] : 155;

  const y0 = Math.floor(h * yStartFrac);
  const y1 = Math.ceil(h * yEndFrac);
  const x0 = Math.floor(w * 0.12);
  const x1 = Math.ceil(w * 0.88);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (y < y0 || y > y1 || x < x0 || x > x1) {
        d[p + 3] = 0;
        continue;
      }
      if (d[p + 3] < 20) continue;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      // Khoảng cách màu so với màu da trán (chừa lại tàn nhang đậm, má hồng, viền mắt, lòng trắng mắt, môi đỏ, băng cá nhân)
      const dist = Math.abs(r - skinR) + Math.abs(g - skinG) + Math.abs(b - skinB);
      if (dist < 42) {
        d[p + 3] = 0;
      } else if (dist < 64) {
        d[p + 3] = Math.round(d[p + 3] * ((dist - 42) / 22));
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
  if (featureCanvasCache.size > 64) {
    const first = featureCanvasCache.keys().next().value;
    if (first) featureCanvasCache.delete(first);
  }
  featureCanvasCache.set(cacheKey, off);
  return off;
}

const LONG_HAIR_STYLES = new Set([
  'long_hanfu',
  'wavy_princess',
  'ponytail',
  'twin_tails',
  'hime_cut',
  'prince_flow',
]);

/** Tìm dòng pixel của CỔ (đoạn hẹp nhất theo phương ngang nằm trong vùng y = 42%..56% ảnh). */
function detectNeckRowFrac(data: Uint8ClampedArray, w: number, h: number): number {
  const yStart = Math.floor(h * 0.42);
  const yEnd = Math.ceil(h * 0.56);
  let bestY = Math.round(h * 0.47);
  let minSpan = w;
  for (let y = yStart; y <= yEnd; y++) {
    let minX = w;
    let maxX = -1;
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    const span = maxX > minX ? maxX - minX : w;
    if (span < minSpan) {
      minSpan = span;
      bestY = y;
    }
  }
  return bestY / Math.max(1, h);
}

/**
 * Tách riêng lớp tóc chuẩn từ `toc/hair-*.png`:
 * - Tự đo dòng cổ (`neckY`) để tính `scaleBoost` khớp 100% hộp sọ (không bao giờ ló đỉnh đầu trọc hay bóng đôi cằm/dây áo!).
 * - Với góc Trước/Ngang: xóa sạch thân áo trắng, da cổ/mặt & viền cằm dưới tai để chỉ còn tóc + nơ mượt mà.
 * - Với góc Sau: tự phủ kín vùng da vẽ nhầm phía sau đầu trong file `*-sau.png` thành màu tóc có độ bóng (giữ nguyên nơ & búi tóc).
 */
function getProcessedHairCanvas(
  img: HTMLImageElement,
  hairStyle: string,
  dir: CharSpriteDir,
  hairColor?: string,
): ProcessedHairResult | null {
  if (typeof document === 'undefined') return null;
  const colorKey = (hairColor ?? '').toLowerCase();
  const key = `${hairStyle}:${dir}:${colorKey}`;
  const cached = hairCanvasCache.get(key);
  if (cached) return cached;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w < 16 || h < 16) return null;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;
  octx.drawImage(img, 0, 0);

  const imgData = octx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const hairNeckFrac = detectNeckRowFrac(d, w, h);
  const baseBodyFrac = 0.542;
  const hairBodyFrac = Math.max(0.42, Math.min(0.58, 1 - hairNeckFrac));
  const scaleBoost = Math.max(1.02, Math.min(1.16, baseBodyFrac / hairBodyFrac));

  const isLong = LONG_HAIR_STYLES.has(hairStyle);
  const neckY = Math.round(h * hairNeckFrac);
  const maxHairY = isLong ? Math.round(h * (dir === 'sau' ? 0.85 : 0.66)) : Math.max(0, neckY - 3);

  const rgb = colorKey ? parseHexRgb(colorKey) : null;
  const shouldTint =
    rgb !== null &&
    colorKey !== '#3b2832' &&
    colorKey !== '#2e2532' &&
    colorKey !== '#2b1f24' &&
    colorKey !== '#1e1b24';

  const backFillBase: [number, number, number] = shouldTint && rgb ? rgb : [48, 38, 44];

  const isSkinOrWhite = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] < 16) continue;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const isWhite = r > 200 && g > 195 && b > 190 && Math.max(r, g, b) - Math.min(r, g, b) < 30;
      const isSkin = r > 155 && g > 105 && b > 70 && r > g && g > b - 6 && r - b > 26 && (r - g) < 75;
      if (isWhite || isSkin) {
        isSkinOrWhite[idx] = 1;
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const a = d[p + 3];
      if (a < 16) continue;

      if (y > maxHairY) {
        d[p + 3] = 0;
        continue;
      }
      if (y >= neckY - 3) {
        if (!isLong || isSkinOrWhite[idx]) {
          d[p + 3] = 0;
          continue;
        }
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const nearRemoved =
          (x > 2 && isSkinOrWhite[idx - 2]) ||
          (x + 2 < w && isSkinOrWhite[idx + 2]) ||
          (y > 2 && isSkinOrWhite[idx - w * 2]);
        if (nearRemoved && lum > 55) {
          d[p + 3] = 0;
          continue;
        }
      }

      if (dir === 'sau') {
        if (isSkinOrWhite[idx] && y < neckY - 2) {
          const shade = 0.9 - ((y / Math.max(1, neckY)) * 0.24);
          d[p] = Math.min(255, Math.round(backFillBase[0] * shade));
          d[p + 1] = Math.min(255, Math.round(backFillBase[1] * shade));
          d[p + 2] = Math.min(255, Math.round(backFillBase[2] * shade));
          continue;
        }
      } else {
        if (isSkinOrWhite[idx]) {
          d[p + 3] = 0;
          continue;
        }
        if (y > h * 0.34) {
          let touchesSkin = false;
          for (let dy = -2; dy <= 2 && !touchesSkin; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx;
              if (nx >= 0 && nx < w && isSkinOrWhite[ny * w + nx]) {
                touchesSkin = true;
                break;
              }
            }
          }
          const r = d[p], g = d[p + 1];
          const isRedRibbon = r > 130 && r - g > 45;
          if (touchesSkin && !isRedRibbon && y > h * 0.37) {
            d[p + 3] = 0;
            continue;
          }
        }
      }

      if (shouldTint && rgb) {
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (lum >= 26 && lum <= 112 && sat < 34) {
          const factor = 0.52 + (lum / 112) * 0.65;
          d[p] = Math.min(255, Math.round(rgb[0] * factor));
          d[p + 1] = Math.min(255, Math.round(rgb[1] * factor));
          d[p + 2] = Math.min(255, Math.round(rgb[2] * factor));
        }
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
  const res: ProcessedHairResult = { canvas: off, scaleBoost };
  if (hairCanvasCache.size > 64) {
    const first = hairCanvasCache.keys().next().value;
    if (first) hairCanvasCache.delete(first);
  }
  hairCanvasCache.set(key, res);
  return res;
}

/**
 * Ghép lớp Tóc (`characters/toc/hair-<style>-<dir>.png`), Mắt (`characters/mat/eye-<eye>-<gender>.png`)
 * và Miệng/Má (`characters/mat/face-<face>-<gender>.png`) lên vùng đầu của bộ sprite frame V4.
 * Hỗ trợ đủ 14 kiểu tóc × 3 góc × 9 màu tóc, 8 kiểu mắt, 7 kiểu mặt + vẽ mắt góc nghiêng `ngang`.
 */
export function drawCharacterMatTocOverlay(
  ctx: CanvasRenderingContext2D,
  opts: {
    gender: CharSpriteGender;
    dir: CharSpriteDir;
    hairStyle: string;
    hairColor?: string;
    eyeStyle: string;
    faceStyle: string;
    flipX?: boolean;
    targetH: number;
  },
): void {
  const drawH = opts.targetH;
  ctx.save();
  if (opts.flipX) ctx.scale(-1, 1);

  const hairImg = getLoadedSprite(`characters/toc/hair-${toKebabAssetId(opts.hairStyle)}-${opts.dir}`);
  if (hairImg) {
    const proc = getProcessedHairCanvas(hairImg, opts.hairStyle, opts.dir, opts.hairColor);
    const boost = proc?.scaleBoost ?? 1.04;
    const hairH = drawH * boost;
    const hairW = (hairImg.naturalWidth / Math.max(1, hairImg.naturalHeight)) * hairH;
    ctx.drawImage(proc?.canvas ?? hairImg, -hairW * 0.5, -hairH, hairW, hairH);
  }

  if (opts.dir === 'truoc') {
    const eyeImg = getLoadedSprite(`characters/mat/eye-${toKebabAssetId(opts.eyeStyle)}-${opts.gender}`);
    if (eyeImg) {
      const eyeCanvas = getExtractedFeatureCanvas(eyeImg, `eye:${opts.eyeStyle}:${opts.gender}`, 0.2, 0.37);
      const fullW = (eyeImg.naturalWidth / Math.max(1, eyeImg.naturalHeight)) * drawH;
      if (eyeCanvas) {
        ctx.drawImage(eyeCanvas, -fullW * 0.5, -drawH, fullW, drawH);
      }
    }
    const faceId = opts.faceStyle || 'smile';
    const faceImg = getLoadedSprite(`characters/mat/face-${toKebabAssetId(faceId)}-${opts.gender}`);
    if (faceImg) {
      const faceCanvas = getExtractedFeatureCanvas(faceImg, `face:${faceId}:${opts.gender}`, 0.335, 0.455);
      const fullW = (faceImg.naturalWidth / Math.max(1, faceImg.naturalHeight)) * drawH;
      if (faceCanvas) {
        ctx.drawImage(faceCanvas, -fullW * 0.5, -drawH, fullW, drawH);
      }
    }
  } else if (opts.dir === 'ngang') {
    const ex = drawH * 0.118;
    const ey = -drawH * 0.675;
    const er = drawH * 0.035;
    ctx.fillStyle = '#3B2326';
    if (opts.eyeStyle === 'sleepy' || opts.eyeStyle === 'gentle') {
      ctx.strokeStyle = '#3B2326';
      ctx.lineWidth = Math.max(1.8, drawH * 0.017);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, ey + er * 0.15, er * 1.0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, ey, er * 0.86, er * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = opts.eyeStyle === 'ruby_sparkle' ? '#E11D48' : '#7C4A32';
      ctx.beginPath();
      ctx.ellipse(ex, ey + er * 0.25, er * 0.56, er * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - er * 0.2, ey - er * 0.32, er * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(244, 114, 146, 0.32)';
    ctx.beginPath();
    ctx.ellipse(ex - er * 0.65, ey + er * 1.45, er * 0.85, er * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B2326';
    ctx.lineWidth = Math.max(1.3, drawH * 0.012);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(drawH * 0.118, -drawH * 0.602, drawH * 0.013, 0.15, Math.PI * 0.72);
    ctx.stroke();
  }

  ctx.restore();
}
