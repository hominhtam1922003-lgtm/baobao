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
  };
  return sMap[action] ?? null;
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
