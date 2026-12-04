/**
 * QA giao diện Yubao — chụp ảnh + axe-core.
 *
 * Chạy: `npm run qa` (build trước, mở bản preview/dist rồi chụp).
 * - 12 màn × 3 khung hình (360 / 390 / desktop 1280), trạng thái khách.
 * - Cổng đăng nhập chụp riêng ở trạng thái chưa chọn (không preset visit-mode).
 * - axe-core chạy 1 lần/màn ở khung 390px; chỉ báo lỗi mức serious/critical
 *   trong báo cáo tóm tắt (toàn bộ vi phạm vẫn lưu trong axe-report.json).
 * - CHỈ KIỂM — không sửa UI trong bước này; lỗi tìm được liệt kê để sửa đợt sau.
 *
 * Kết quả ra: $QA_OUT_DIR/<run>/  (mặc định ~/workspace/your_files/yubao-qa/<run>/)
 *   - <man>-<khung>.png, axe-report.json, axe-report.md
 */
import { test, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT_ROOT =
  process.env.QA_OUT_DIR ??
  path.join(process.env.HOME ?? process.env.USERPROFILE ?? os.homedir(), 'workspace', 'your_files', 'yubao-qa');
const RUN_DIR = path.join(
  OUT_ROOT,
  `run-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`,
);

const VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
] as const;

type Screen = { name: string; hash: string; guest: boolean; gate?: boolean };

const SCREENS: Screen[] = [
  { name: 'home', hash: '#/', guest: true },
  { name: 'day', hash: '#/day/1', guest: true },
  { name: 'lesson', hash: '#/lesson/t1-giao-tiep', guest: true },
  { name: 'dialogue', hash: '#/dialogue/t0-nen-tang', guest: true },
  { name: 'listening', hash: '#/listening/t1-nghe', guest: true },
  { name: 'writing', hash: '#/writing/t1-viet', guest: true },
  { name: 'review', hash: '#/review', guest: true },
  { name: 'stage-test', hash: '#/stage-test/stage-1-test', guest: true },
  { name: 'speaking', hash: '#/speaking', guest: true },
  { name: 'profile', hash: '#/profile', guest: true },
  { name: 'shop', hash: '#/shop', guest: true },
  { name: 'gate', hash: '#/', guest: false, gate: true },
];

const AXE_REPORT_LEVELS = new Set(['serious', 'critical']);

async function openScreen(
  browser: BrowserContext['browser'],
  screen: Screen,
  viewport: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  if (!browser) throw new Error('browser chưa khởi tạo');
  const context = await browser.newContext({ viewport });
  if (screen.guest) {
    // Vào thẳng app với tư cách khách — không hiện cổng chào / điều khoản.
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
        /* trình duyệt chặn localStorage thì thôi */
      }
    });
  }
  const page = await context.newPage();
  await page.goto(screen.hash, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app > *', { timeout: 20_000 });
  if (screen.gate) {
    await page.waitForSelector('[data-gate-google]', { timeout: 20_000 });
  }
  // Chờ ảnh/font/lớp Bao ổn định rồi mới chụp.
  await page.waitForTimeout(1500);
  return { context, page };
}

test.beforeAll(() => {
  fs.mkdirSync(RUN_DIR, { recursive: true });
});

test('chụp đủ màn × khung hình', async ({ browser }) => {
  // 12 màn × 3 khung hình, mỗi màn chờ tải + ổn định ~5–8s → cần hơn 90s mặc định.
  test.setTimeout(10 * 60_000);
  for (const screen of SCREENS) {
    for (const vp of VIEWPORTS) {
      const { context, page } = await openScreen(browser, screen, vp);
      try {
        await page.screenshot({
          path: path.join(RUN_DIR, `${screen.name}-${vp.name}.png`),
          animations: 'disabled',
        });
      } finally {
        await context.close();
      }
    }
  }
});

test('axe-core: lỗi serious/critical theo màn (khung 390px)', async ({ browser }) => {
  test.setTimeout(10 * 60_000);
  const vp = VIEWPORTS[1]; // 390px — khung mobile chính của người học
  const report: Record<string, unknown> = {
    run: path.basename(RUN_DIR),
    viewport: `${vp.width}x${vp.height}`,
    generatedAt: new Date().toISOString(),
    screens: {} as Record<string, unknown>,
  };
  const summaryLines: string[] = [
    '# Báo cáo axe-core — Yubao',
    '',
    `Run: ${path.basename(RUN_DIR)} · khung ${vp.width}x${vp.height} · ${new Date().toISOString()}`,
    '',
  ];

  for (const screen of SCREENS) {
    const { context, page } = await openScreen(browser, screen, vp);
    try {
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact && AXE_REPORT_LEVELS.has(v.impact));
      (report.screens as Record<string, unknown>)[screen.name] = {
        hash: screen.hash,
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
        summaryLines.push(`- **${screen.name}**: sạch (0 lỗi serious/critical; ${results.violations.length} vi phạm nhẹ hơn)`);
      } else {
        summaryLines.push(`- **${screen.name}**: ${bad.length} lỗi serious/critical`);
        for (const v of bad) {
          summaryLines.push(
            `  - [${v.impact}] ${v.id} — ${v.description} (${v.nodes.length} node)`,
          );
        }
      }
    } finally {
      await context.close();
    }
  }

  fs.writeFileSync(path.join(RUN_DIR, 'axe-report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(RUN_DIR, 'axe-report.md'), summaryLines.join('\n') + '\n');
});
