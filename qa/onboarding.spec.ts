/**
 * QA Làn 0 — Luồng Cổng Đăng nhập 2D + Cổng Điều khoản v1.1 bắt buộc (thay 2 test onboarding cũ đã xóa).
 *
 * Kiểm chứng:
 * 1. Mở `#/` trạng thái mới tinh → Cổng Đăng nhập 2D hiện (`[data-gate-google]`, `[data-gate-guest]`), chụp 390px + quét axe-core.
 * 2. Bấm vào kiểu khách (`[data-gate-guest]`) → Cổng Điều khoản v1.1 bắt buộc hiện (`.terms-mandatory-backdrop`), nút `[data-terms-accept]` bị khóa khi chưa tick.
 * 3. Tick `[data-terms-check]` → nút mở khóa → bấm `[data-terms-accept]` → vào thẳng Yubao World 2D (có canvas `[data-yw-canvas]` và dòng khuyến cáo 180 phút `[data-yw-health-notice]`).
 *
 * Ảnh & báo cáo ra: $QA_OUT_DIR/run-<ts>-entry-gate/
 */
import { test, expect, type BrowserContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT_ROOT =
  process.env.QA_OUT_DIR ??
  path.join(process.env.HOME ?? process.env.USERPROFILE ?? os.homedir(), 'workspace', 'your_files', 'yubao-qa');

const RUN_DIR = path.join(
  OUT_ROOT,
  `run-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-entry-gate`,
);

const VP390 = { width: 390, height: 844 };
const ACT = { timeout: 15_000 };

test.beforeAll(() => {
  fs.mkdirSync(RUN_DIR, { recursive: true });
});

test('Cổng Đăng nhập 2D + Điều khoản v1.1 bắt buộc: chụp 390px + axe + vào World sạch', async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const context: BrowserContext = await browser.newContext({ viewport: VP390 });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  try {
    await page.goto('#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-gate-google]', { timeout: 30_000 });
    await page.waitForSelector('[data-gate-guest]', { timeout: 15_000 });
    await page.waitForTimeout(500);

    await page.screenshot({
      path: path.join(RUN_DIR, 'login-gate-390.png'),
      animations: 'disabled',
    });

    const loginAxe = await new AxeBuilder({ page }).analyze();
    const loginBad = loginAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');

    // Bấm vào chế độ khách → phải qua Cổng Điều khoản v1.1 bắt buộc
    await page.click('[data-gate-guest]', ACT);
    await page.waitForSelector('.terms-mandatory-backdrop', { timeout: 15_000 });
    await expect(page.locator('[data-terms-accept]')).toBeDisabled();
    await page.waitForTimeout(300);

    await page.screenshot({
      path: path.join(RUN_DIR, 'terms-gate-390.png'),
      animations: 'disabled',
    });

    const termsAxe = await new AxeBuilder({ page }).analyze();
    const termsBad = termsAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');

    fs.writeFileSync(
      path.join(RUN_DIR, 'axe-entry-gates.json'),
      JSON.stringify({ loginSeriousOrCritical: loginBad, termsSeriousOrCritical: termsBad }, null, 2),
    );

    // Tick đồng ý → nút chấp nhận mở → vào Yubao World 2D
    await page.check('[data-terms-check]', ACT);
    await expect(page.locator('[data-terms-accept]')).toBeEnabled();
    await page.click('[data-terms-accept]', ACT);
    await page.waitForSelector('.terms-mandatory-backdrop', { state: 'detached', timeout: 15_000 });

    await page.waitForSelector('[data-yw-canvas]', { timeout: 20_000 });
    await expect(page.locator('[data-yw-health-notice]')).toContainText('180 phút');
    await page.screenshot({
      path: path.join(RUN_DIR, 'world-after-gate-390.png'),
      animations: 'disabled',
    });

    expect(errors, 'Phát hiện lỗi console/runtime ở luồng Cổng Đăng nhập + Điều khoản').toEqual([]);
  } finally {
    await context.close();
  }
});
