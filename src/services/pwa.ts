const base = import.meta.env.BASE_URL;

function showUpdateBanner(waiting: ServiceWorker): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('yubao-sw-update-banner')) return;
  const bar = document.createElement('div');
  bar.id = 'yubao-sw-update-banner';
  bar.setAttribute('role', 'status');
  bar.style.cssText =
    'position:fixed;top:calc(env(safe-area-inset-top, 0px) + 10px);left:50%;transform:translateX(-50%);z-index:95;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;background:var(--surface,#fff);border:2px solid var(--comm,#FF6B81);box-shadow:0 8px 24px rgba(0,0,0,.14);font-size:13px;font-weight:700;color:var(--ink,#2d2a32);max-width:calc(100vw - 24px);white-space:nowrap;';
  bar.innerHTML = `
    <span>✨ Có bản Yubao mới</span>
    <button type="button" data-sw-apply class="btn btn-sm btn-comm" style="padding:6px 12px;min-height:36px;font-size:12.5px;">Cập nhật</button>
    <button type="button" data-sw-dismiss aria-label="Đóng" style="background:none;border:none;cursor:pointer;font-size:18px;line-height:1;min-width:36px;min-height:36px;display:inline-flex;align-items:center;justify-content:center;color:var(--ink-muted,#666);">×</button>
  `;
  bar.querySelector('[data-sw-apply]')?.addEventListener('click', () => {
    bar.remove();
    waiting.postMessage({ type: 'SKIP_WAITING' });
  });
  bar.querySelector('[data-sw-dismiss]')?.addEventListener('click', () => bar.remove());
  document.body.appendChild(bar);
}

export async function registerPwa(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Không reload ở lần cài đặt đầu tiên (tránh tải lại trang 2 lần).
      if (!hadController || reloaded) return;
      reloaded = true;
      window.location.reload();
    });
    const reg = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
    if (reg.waiting && hadController) {
      showUpdateBanner(reg.waiting);
    }
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdateBanner(installing);
        }
      });
    });
    reg.update().catch(() => {});
  } catch {
    // SW registration may fail on unsupported contexts; app still works online.
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    const persisted = await navigator.storage.persisted();
    if (persisted) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function precacheStageAssets(
  urls: string[],
  onProgress?: (done: number, total: number) => void
): Promise<{ ok: number; total: number }> {
  const total = urls.length;
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    const ctrl = navigator.serviceWorker.controller;
    return new Promise((resolve) => {
      const handler = (ev: MessageEvent) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'CACHE_STAGE_PROGRESS') {
          onProgress?.(msg.done, msg.total);
        } else if (msg.type === 'CACHE_STAGE_DONE') {
          navigator.serviceWorker.removeEventListener('message', handler);
          resolve({ ok: msg.ok, total: msg.total });
        }
      };
      navigator.serviceWorker.addEventListener('message', handler);
      ctrl.postMessage({ type: 'CACHE_STAGE', urls });
    });
  }

  // Fallback directly via Cache API if SW hasn't claimed yet
  if (typeof caches !== 'undefined') {
    const cache = await caches.open('baobao-stage-cache-v2');
    let ok = 0;
    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await fetch(urls[i]);
        if (res.ok) {
          await cache.put(urls[i], res.clone());
          ok += 1;
        }
      } catch {
        // skip unreachable
      }
      onProgress?.(i + 1, total);
    }
    return { ok, total };
  }
  return { ok: 0, total };
}
