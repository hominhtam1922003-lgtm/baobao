export const MASTER_BAO_GLB_PATH = 'models/bao-master.glb';

const probeCache = new Map<string, Promise<boolean>>();

export function resolveBaoGlbUrl(pathOrUrl: string): string {
  return /^https?:\/\//i.test(pathOrUrl)
    ? pathOrUrl
    : `${import.meta.env.BASE_URL}${pathOrUrl.replace(/^\/+/, '')}`;
}

/**
 * Kiểm tra nhẹ xem file `.glb` đã tồn tại chưa (không import Three.js để giữ bundle chính nhẹ).
 * Chặn luôn trường hợp server SPA trả về `200 text/html`.
 */
export async function probeGlbAsset(pathOrUrl = MASTER_BAO_GLB_PATH): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  const url = resolveBaoGlbUrl(pathOrUrl);
  let pending = probeCache.get(url);
  if (!pending) {
    pending = fetch(url, { method: 'HEAD' })
      .then((res) => {
        if (!res.ok) return false;
        const ct = (res.headers.get('content-type') ?? '').toLowerCase();
        if (ct.includes('text/html')) return false;
        return true;
      })
      .catch(() => false);
    probeCache.set(url, pending);
  }
  return pending;
}

export function clearProbeGlbCache(): void {
  probeCache.clear();
}
