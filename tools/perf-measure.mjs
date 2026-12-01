/**
 * Đo hiệu năng Yubao trên bản build local (dist/) — cùng phương pháp với
 * báo cáo kiểm toán 01/12: Chromium headless + CDP, 390x844, DSF 2.75,
 * throttle CPU 4x, preset khách (baobao-visit-mode=guest).
 * Đo: DCL mở app · FPS + long task khi cuộn trang chủ · CLS + FPS màn Ngày
 * · mở Tiệm · chunk Firebase có bị nạp trong cửa sổ khởi động không.
 * Dùng: node tools/perf-measure.mjs [label]
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 4319;
const BASE = `http://127.0.0.1:${PORT}`;
const label = process.argv[2] ?? 'run';

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], {
  cwd: new URL('../dist', import.meta.url).pathname,
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 1200));

async function newGuestPage(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2.75,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('baobao-visit-mode', 'guest');
    } catch {}
    // Thu thập long task + layout shift ngay từ đầu phiên
    window.__lt = [];
    window.__cls = 0;
    window.__shifts = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__lt.push(e.duration);
      }).observe({ type: 'longtask', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) {
            window.__cls += e.value;
            if (e.value > 0.01) {
              window.__shifts.push({
                v: +e.value.toFixed(3),
                src: (e.sources ?? []).map((s) => {
                  const n = s.node;
                  if (!n) return '?';
                  const el = n.nodeType === 3 ? n.parentElement : n;
                  return el ? el.tagName + '.' + (el.className?.toString().slice(0, 60) ?? '') : '?';
                }),
              });
            }
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return { context, page };
}

async function scrollMeasure(page, seconds = 5) {
  await page.evaluate(() => {
    window.__lt = [];
    window.__frames = 0;
    window.__scrollStop = false;
    const loop = () => {
      window.__frames++;
      if (!window.__scrollStop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    window.__scrollTimer = setInterval(() => {
      window.scrollBy(0, 420);
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 40) {
        window.scrollTo(0, 0);
      }
    }, 90);
  });
  await page.waitForTimeout(seconds * 1000);
  return page.evaluate(() => {
    window.__scrollStop = true;
    clearInterval(window.__scrollTimer);
    const lt = window.__lt ?? [];
    return {
      fps: +(window.__frames / 5).toFixed(1),
      longTasks: lt.length,
      longTaskTotalMs: Math.round(lt.reduce((a, b) => a + b, 0)),
      longTaskMaxMs: lt.length ? Math.round(Math.max(...lt)) : 0,
    };
  });
}

const out = { label };
const browser = await chromium.launch();
try {
  // --- Trang chủ: DCL + cuộn ---
  {
    const { context, page } = await newGuestPage(browser);
    const fbRequests = [];
    page.on('request', (r) => {
      if (/index\.esm-.*\.js/.test(r.url())) fbRequests.push(r.url().split('/').pop());
    });
    const t0 = Date.now();
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    const dcl = Date.now() - t0;
    await page.waitForSelector('.journey-pin', { timeout: 20000 });
    const fbAtStart = [...fbRequests];
    await page.waitForTimeout(2500); // chờ ảnh về gần đủ như kịch bản báo cáo
    const scroll = await scrollMeasure(page, 5);
    const dom = await page.evaluate(() => ({
      nodes: document.querySelectorAll('*').length,
      imgs: document.querySelectorAll('img').length,
      cls: +window.__cls.toFixed(3),
    }));
    out.home = { dclMs: dcl, firebaseChunksDuringBoot: fbAtStart, ...scroll, ...dom };
    await context.close();
  }
  // --- Màn Ngày: CLS + cuộn ---
  {
    const { context, page } = await newGuestPage(browser);
    await page.goto(`${BASE}/#/day/1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.day-hero-media', { timeout: 20000 });
    await page.waitForTimeout(2500);
    const scroll = await scrollMeasure(page, 4);
    const day = await page.evaluate(() => ({
      cls: +window.__cls.toFixed(3),
      shifts: window.__shifts.slice(0, 8),
    }));
    out.day = { ...scroll, ...day };
    await context.close();
  }
  // --- Tiệm (khách): mở + long task ---
  {
    const { context, page } = await newGuestPage(browser);
    await page.goto(`${BASE}/#/shop`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app > *', { timeout: 20000 });
    await page.waitForTimeout(2000);
    const shop = await page.evaluate(() => ({
      nodes: document.querySelectorAll('*').length,
      ltCount: (window.__lt ?? []).length,
      ltTotalMs: Math.round((window.__lt ?? []).reduce((a, b) => a + b, 0)),
    }));
    out.shopGuest = shop;
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(JSON.stringify(out, null, 2));
