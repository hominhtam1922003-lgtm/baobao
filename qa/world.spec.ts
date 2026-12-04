/**
 * QA World 2D — F1 (Gói Fix Tổng Hợp 04/12/2026)
 *
 * Chụp & kiểm chứng tự động cho toàn bộ mảng Yubao World 2D:
 * - Các phố chính + toàn bộ nội thất cơ sở chức năng & công trình nổi bật + 3 khu câu cá
 * - 3 khung hình bắt buộc: 360×800 · 390×844 · 1280×800 (desktop rộng kiểm A5)
 * - Quét tiếp cận axe-core (serious/critical) trên phố, nội thất và khu câu cá
 * - Kiểm chứng 0 console error, 0 uncaught pageerror
 *
 * Ảnh & báo cáo ra: $QA_OUT_DIR/run-<ts>-world/
 */
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT_ROOT =
  process.env.QA_OUT_DIR ??
  path.join(process.env.HOME ?? process.env.USERPROFILE ?? os.homedir(), 'workspace', 'your_files', 'yubao-qa');

const RUN_DIR = path.join(
  OUT_ROOT,
  `run-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-world`,
);

const VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
] as const;

const WORLD_SCENES_TO_CAPTURE = [
  // Các tuyến phố chính
  'street_plaza',
  'street_shopping',
  'street_garage',
  'street_lakeside',
  'street_chinatown',
  'street_school',
  'street_nightmarket',
  'street_culture',
  'street_station',
  // Các nội thất cơ sở chức năng + landmark
  'int_shop_realestate',
  'int_shop_pet',
  'int_shop_furniture',
  'int_shop_fashion',
  'int_shop_hair',
  'int_boba',
  'int_garage',
  'int_police',
  'int_library',
  'int_hospital',
  'int_bank',
  'int_cathedral',
  'int_temple',
] as const;

const FISHING_ZONES = ['west_lake', 'river', 'sea'] as const;

const AXE_REPORT_LEVELS = new Set(['serious', 'critical']);

interface WorldQaBridge {
  goScene: (sceneId: string, spawnX?: number) => void;
  openFishing: (zone: 'west_lake' | 'river' | 'sea') => void;
  closeFishing: () => void;
  openGarage: () => void;
  openInventory: () => void;
  closeModal: () => void;
  getState: () => {
    sceneId: string;
    sceneKind: string;
    sceneWidth: number;
    viewW: number;
    viewH: number;
    camX: number;
    playerX: number;
    playerLane: number;
    mounted: boolean;
    vehicleId: string;
    fishingOpen: boolean;
  };
}

async function openWorldPage(
  browser: BrowserContext['browser'],
  viewport: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page; errors: string[] }> {
  if (!browser) throw new Error('browser chưa khởi tạo');
  const context = await browser.newContext({ viewport });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('baobao-visit-mode', 'guest');
      localStorage.setItem('yubao-world-visit-mode', 'guest');
      localStorage.setItem(
        'yubao-world-terms-accepted-v1.1:guest',
        JSON.stringify({ acceptedAt: Date.now(), version: '1.1' }),
      );
      localStorage.setItem('yubao-world2d-char-created-v1', '1');
    } catch {
      // ignore storage restrictions
    }
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  await page.goto('#/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => Boolean((window as unknown as { __yubaoWorldQa?: WorldQaBridge }).__yubaoWorldQa),
    { timeout: 25_000 },
  );
  await page.waitForTimeout(600);
  return { context, page, errors };
}

test.beforeAll(() => {
  fs.mkdirSync(RUN_DIR, { recursive: true });
});

test('World 2D: chụp phố, nội thất & 3 khu câu trên 3 khung 360/390/1280', async ({ browser }) => {
  test.setTimeout(10 * 60_000);

  for (const vp of VIEWPORTS) {
    const { context, page, errors } = await openWorldPage(browser, vp);
    try {
      for (const sceneId of WORLD_SCENES_TO_CAPTURE) {
        await page.evaluate((id) => {
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.goScene(id);
        }, sceneId);
        await page.waitForTimeout(260);
        const st = await page.evaluate(() =>
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.getState(),
        );
        expect(st.sceneId, `Không chuyển được sang cảnh ${sceneId}`).toBe(sceneId);
        await page.screenshot({
          path: path.join(RUN_DIR, `${sceneId}-${vp.name}.png`),
          animations: 'disabled',
        });
      }

      // Chụp 3 khu câu cá
      for (const zone of FISHING_ZONES) {
        await page.evaluate((z) => {
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.openFishing(z);
        }, zone);
        await page.waitForTimeout(380);
        await page.screenshot({
          path: path.join(RUN_DIR, `fishing_${zone}-${vp.name}.png`),
          animations: 'disabled',
        });
        await page.evaluate(() => {
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.closeFishing();
        });
      }

      expect(errors, `Phát hiện lỗi console/runtime ở khung ${vp.name}`).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('World 2D: quét axe-core serious/critical trên phố, nội thất và khu câu (390px)', async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  const vp = VIEWPORTS[1];
  const { context, page, errors } = await openWorldPage(browser, vp);

  const report: Record<string, unknown> = {
    run: path.basename(RUN_DIR),
    viewport: `${vp.width}x${vp.height}`,
    generatedAt: new Date().toISOString(),
    screens: {} as Record<string, unknown>,
  };
  const summaryLines: string[] = [
    '# Báo cáo axe-core — Yubao World 2D',
    '',
    `Run: ${path.basename(RUN_DIR)} · khung ${vp.width}x${vp.height} · ${new Date().toISOString()}`,
    '',
  ];

  const axeTargets: Array<{ label: string; run: () => Promise<void> }> = [
    {
      label: 'world_street_plaza',
      run: async () => {
        await page.evaluate(() =>
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.goScene('street_plaza'),
        );
      },
    },
    {
      label: 'world_int_shop_realestate',
      run: async () => {
        await page.evaluate(() =>
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.goScene('int_shop_realestate'),
        );
      },
    },
    {
      label: 'world_int_shop_pet',
      run: async () => {
        await page.evaluate(() =>
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.goScene('int_shop_pet'),
        );
      },
    },
    {
      label: 'world_fishing_west_lake',
      run: async () => {
        await page.evaluate(() =>
          (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.openFishing('west_lake'),
        );
      },
    },
  ];

  try {
    for (const target of axeTargets) {
      await target.run();
      await page.waitForTimeout(350);
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact && AXE_REPORT_LEVELS.has(v.impact));
      (report.screens as Record<string, unknown>)[target.label] = {
        violations: results.violations,
        seriousOrCritical: bad.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.length,
          targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
        })),
      };
      if (bad.length === 0) {
        summaryLines.push(`- **${target.label}**: sạch (0 lỗi serious/critical; ${results.violations.length} vi phạm nhẹ hơn)`);
      } else {
        summaryLines.push(`- **${target.label}**: ${bad.length} lỗi serious/critical`);
        for (const v of bad) {
          summaryLines.push(`  - [${v.impact}] ${v.id} — ${v.description} (${v.nodes.length} node)`);
        }
      }
    }

    fs.writeFileSync(path.join(RUN_DIR, 'world-axe-report.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(RUN_DIR, 'world-axe-report.md'), summaryLines.join('\n') + '\n');
    expect(errors, 'Phát hiện lỗi console/runtime khi quét axe-core World').toEqual([]);
  } finally {
    await context.close();
  }
});

test('Đợt 1 (A1 + A2 + A5): kiểm chứng sở hữu xe, chat mọi kênh/chặn gạ gẫm và phủ kín nội thất 1280px', async ({ browser }) => {
  test.setTimeout(2 * 60_000);
  const { context, page, errors } = await openWorldPage(browser, { width: 1280, height: 800 });
  try {
    // A1: Tài khoản mới mở Kho đồ -> tab Xe phải hiện 0/14 xe đã sở hữu (không cho lái miễn phí)
    await page.evaluate(() => {
      (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.openInventory();
    });
    await page.click('[data-itab="vehicles"]');
    await page.waitForTimeout(200);
    await expect(page.locator('.yw-modal-card')).toContainText('0/14 xe đã sở hữu');
    await expect(page.locator('[data-inv-veh-owned="1"]')).toHaveCount(0);
    await page.screenshot({ path: path.join(RUN_DIR, 'verify-a1-garage-locked-1280.png'), animations: 'disabled' });
    await page.evaluate(() => {
      (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.closeModal();
    });

    // A2: Gửi tin ở kênh Khu hiện bong bóng ngay + gửi câu gạ gẫm/xin SĐT bị chặn & cảnh báo 1/3
    await page.click('[data-yw-chat-toggle]');
    await page.click('[data-chat-channel="zone"]');
    await page.fill('[data-yw-chat-input]', 'Chào mọi người ở Quảng Trường nhé');
    await page.click('[data-yw-chat-form] button[type="submit"]');
    await page.waitForTimeout(150);
    const afterZone = await page.evaluate(() =>
      (window as unknown as { __yubaoWorldQa: WorldQaBridge & { getState: () => { hasBubble: boolean; bubbleText: string } } }).__yubaoWorldQa.getState(),
    );
    expect(afterZone.hasBubble, 'Gửi tin ở kênh Khu phải hiện bong bóng trên đầu ngay').toBe(true);
    expect(afterZone.bubbleText).toContain('Chào mọi người');

    // Chờ qua ngưỡng chống spam 1,8 giây để kiểm chứng đúng bậc cảnh báo gạ gẫm/xin SĐT 1/3
    await page.waitForTimeout(2000);
    await page.fill('[data-yw-chat-input]', 'cho anh xin số điện thoại zalo nha em');
    await page.click('[data-yw-chat-form] button[type="submit"]');
    await page.waitForTimeout(150);
    await expect(page.locator('[data-yw-chat-warn]')).toBeVisible();
    await expect(page.locator('[data-yw-chat-warn]')).toContainText('1/3');
    await page.screenshot({ path: path.join(RUN_DIR, 'verify-a2-chat-safety-1280.png'), animations: 'disabled' });

    // A5: Vào Tiệm Pet (1260px) ở khung 1280x800 — kiểm tra pixel 2 mép tường trái/phải không còn dải xanh mint trống
    await page.evaluate(() => {
      (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.goScene('int_shop_pet');
    });
    await page.waitForTimeout(300);
    const edgeColors = await page.evaluate(() => {
      const cv = document.querySelector('[data-yw-canvas]') as HTMLCanvasElement | null;
      if (!cv) return null;
      const ctx = cv.getContext('2d');
      if (!ctx) return null;
      const sample = (xRatio: number, yRatio: number) => {
        const px = ctx.getImageData(Math.floor(cv.width * xRatio), Math.floor(cv.height * yRatio), 1, 1).data;
        return [px[0], px[1], px[2]];
      };
      return {
        leftWall: sample(0.004, 0.25),
        midWall: sample(0.25, 0.25),
        rightWall: sample(0.996, 0.25),
      };
    });
    expect(edgeColors).not.toBeNull();
    // Màu nền tường phòng ở mép ngoài (x=0.4% và 99.6%) phải khớp dải màu tường phòng bên trong (không lệch mạnh sang mint #E4FAF2)
    const dist = (a: number[], b: number[]) =>
      Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    expect(dist(edgeColors!.leftWall, edgeColors!.midWall)).toBeLessThan(45);
    expect(dist(edgeColors!.rightWall, edgeColors!.midWall)).toBeLessThan(45);
    await page.screenshot({ path: path.join(RUN_DIR, 'verify-a5-petshop-1280.png'), animations: 'disabled' });

    // Làn 6 (N-035): Đo số lệnh vẽ & gradient tạo mới/frame đứng yên ở Quảng Trường sau offscreen cache
    await page.evaluate(() => {
      (window as unknown as { __yubaoWorldQa: WorldQaBridge }).__yubaoWorldQa.goScene('street_plaza');
    });
    await page.waitForTimeout(350);
    const perfMetrics = await page.evaluate(async () => {
      const proto = CanvasRenderingContext2D.prototype;
      const drawMethods = ['fillRect', 'strokeRect', 'fill', 'stroke', 'fillText', 'strokeText', 'drawImage'] as const;
      const gradMethods = ['createLinearGradient', 'createRadialGradient'] as const;
      let drawCalls = 0;
      let gradCalls = 0;
      let frames = 0;
      const origs: Record<string, Function> = {};
      for (const m of drawMethods) {
        origs[m] = proto[m] as unknown as Function;
        (proto as unknown as Record<string, Function>)[m] = function (...args: unknown[]) {
          drawCalls++;
          return origs[m].apply(this, args);
        };
      }
      for (const m of gradMethods) {
        origs[m] = proto[m] as unknown as Function;
        (proto as unknown as Record<string, Function>)[m] = function (...args: unknown[]) {
          gradCalls++;
          return origs[m].apply(this, args);
        };
      }
      await new Promise<void>((resolve) => {
        const tick = () => {
          frames++;
          if (frames >= 25) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      for (const [m, fn] of Object.entries(origs)) {
        (proto as unknown as Record<string, Function>)[m] = fn;
      }
      return {
        frames,
        drawCallsPerFrame: Math.round(drawCalls / Math.max(1, frames)),
        gradCallsPerFrame: Number((gradCalls / Math.max(1, frames)).toFixed(2)),
      };
    });
    console.log('[Lane 6 Perf Benchmark]', JSON.stringify(perfMetrics));
    // Mốc trước tối ưu: ~1.554 lệnh vẽ/frame, ~17 gradient/frame → yêu cầu giảm >= 50% (< 770) và gradient ~0 (<= 2)
    expect(perfMetrics.drawCallsPerFrame).toBeLessThan(770);
    expect(perfMetrics.gradCallsPerFrame).toBeLessThanOrEqual(2);

    expect(errors, 'Phát hiện lỗi console/runtime ở bài kiểm Đợt 1').toEqual([]);
  } finally {
    await context.close();
  }
});
