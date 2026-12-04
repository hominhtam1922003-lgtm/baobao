const CACHE_NAME = 'yubao-world-cache-v100';
const STAGE_FALLBACK_CACHE = 'baobao-stage-cache-v2';

// Cache riêng cho audio nghe thụ động (ngoài CACHE_STAGE): trần 400 mục,
// tỉa kiểu LRU đơn giản theo thứ tự keys() để audio không dồn vô hạn.
const AUDIO_CACHE_NAME = 'baobao-audio-cache-v1';
const AUDIO_CACHE_LIMIT = 400;
const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.ogg', '.wav', '.opus'];

function isAudioPath(pathname) {
  const lower = pathname.toLowerCase();
  return AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

async function putAudioWithTrim(req, res) {
  const cache = await caches.open(AUDIO_CACHE_NAME);
  const keys = await cache.keys();
  let excess = keys.length - (AUDIO_CACHE_LIMIT - 1);
  for (let i = 0; excess > 0 && i < keys.length; i += 1, excess -= 1) {
    await cache.delete(keys[i]);
  }
  await cache.put(req, res);
}

async function audioFirst(req) {
  const audioCache = await caches.open(AUDIO_CACHE_NAME);
  const hit = await audioCache.match(req);
  if (hit) return hit;
  // Audio đã được CACHE_STAGE chủ động tải theo chặng nằm ở CACHE_NAME hoặc STAGE_FALLBACK_CACHE:
  // dùng luôn bản đó (không sao sang cache audio, không bị tỉa trần).
  const mainCache = await caches.open(CACHE_NAME);
  const staged = await mainCache.match(req);
  if (staged) return staged;
  const fallbackCache = await caches.open(STAGE_FALLBACK_CACHE);
  const fallbackStaged = await fallbackCache.match(req);
  if (fallbackStaged) return fallbackStaged;
  const res = await fetch(req);
  if (res && res.status === 200) {
    await putAudioWithTrim(req, res.clone());
  }
  return res;
}

const APP_SHELL_FILES = [
  '',
  'index.html',
  'manifest.webmanifest',
  'icons/bao-icon.svg',
  'content/curriculum.json',
  'content/radicals.json',
];

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const res = await fetch(req);
    if (res && res.status === 200) {
      await cache.put(req, res.clone());
    }
    return res;
  } catch (err) {
    const cached =
      (await cache.match(req)) ||
      (await caches.open(STAGE_FALLBACK_CACHE).then((c) => c.match(req))) ||
      (fallbackUrl ? await cache.match(fallbackUrl) : undefined);
    if (cached) return cached;
    throw err;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const base = self.registration.scope;
      const baseUrls = APP_SHELL_FILES.map((rel) => new URL(rel, base).toString());
      await cache.addAll(baseUrls);
      try {
        const htmlRes = await cache.match(new URL('index.html', base).toString());
        if (htmlRes) {
          const html = await htmlRes.text();
          const assetMatches = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg|webmanifest))"/g)];
          const assetUrls = assetMatches.map((m) => new URL(m[1], self.location.origin).toString());
          if (assetUrls.length > 0) {
            await cache.addAll(assetUrls);
          }
        }
      } catch {
        // ignore parse fallback
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== STAGE_FALLBACK_CACHE && key !== AUDIO_CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Không chặn/cache dev server cục bộ (localhost) để code và file .glb mới luôn hiện ngay
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return;

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, new URL('index.html', self.registration.scope).toString()));
    return;
  }

  if (
    (url.pathname.endsWith('.json') && url.pathname.includes('/content/')) ||
    url.pathname.endsWith('.glb')
  ) {
    event.respondWith(networkFirst(req));
    return;
  }

  if (isAudioPath(url.pathname)) {
    event.respondWith(audioFirst(req));
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type !== 'CACHE_STAGE' || !Array.isArray(data.urls)) return;

  // Chỉ chấp nhận URL cùng origin và giới hạn số lượng tối đa để chống lạm dụng cache/SSRF qua postMessage.
  const MAX_CACHE_STAGE_URLS = 500;
  const urls = [];
  for (let i = 0; i < data.urls.length && urls.length < MAX_CACHE_STAGE_URLS; i++) {
    const raw = data.urls[i];
    if (typeof raw !== 'string' || !raw) continue;
    try {
      const parsed = new URL(raw, self.location.origin);
      if (parsed.origin === self.location.origin && (parsed.protocol === 'https:' || parsed.protocol === 'http:')) {
        urls.push(parsed.toString());
      }
    } catch {
      // bỏ qua URL không hợp lệ
    }
  }
  const source = event.source;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      let ok = 0;
      for (let i = 0; i < urls.length; i++) {
        const targetUrl = urls[i];
        try {
          const existing = await cache.match(targetUrl);
          if (existing) {
            ok += 1;
          } else {
            const res = await fetch(targetUrl);
            if (res.ok) {
              await cache.put(targetUrl, res.clone());
              ok += 1;
            }
          }
        } catch {
          // ignore individual failure
        }
        if (source) {
          source.postMessage({ type: 'CACHE_STAGE_PROGRESS', done: i + 1, total: urls.length });
        }
      }
      if (source) {
        source.postMessage({ type: 'CACHE_STAGE_DONE', ok, total: urls.length });
      }
    })()
  );
});
