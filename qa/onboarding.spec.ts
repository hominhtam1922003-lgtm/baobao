/**
 * QA riêng cho đợt POPUP GIỚI THIỆU SAU ĐĂNG NHẬP + ĐỔI TÊN 99 XU:
 * - Popup onboarding: môi trường kiểm không có tài khoản Firebase
 *   thật nên ép mở bằng cờ localStorage 'baobao-force-onboarding'
 *   (cờ QA trong OnboardingGate, tự xoá khi popup mở). Vì cổng chào
 *   (z-80) phủ trên popup (z-70) khi chưa chọn cách vào, test phải
 *   bấm "Dùng kiểu khách" đóng cổng chào TRƯỚC, rồi mới đặt cờ +
 *   tải lại để popup mở trên cùng. Chụp 390px, quét axe trên chính
 *   popup, bấm chọn trình độ/mục tiêu để kiểm dòng gợi ý tầng giáo
 *   trình, rồi bấm "Bắt đầu học" và kiểm popup đóng.
 * - Đổi tên: mở Hồ sơ (khách) → Cài đặt → chụp mục đổi tên; nạp ví
 *   500 Xu thẳng vào IndexedDB, tải lại, gõ tên mới → chụp trạng
 *   thái XÁC NHẬN tại chỗ → Đồng ý → kiểm tên + số dư đã cập nhật.
 *
 * Mọi thao tác đều có timeout cứng + log từng bước: một bước treo
 * phải lộ nguyên hình ngay, không nuốt trọn 5 phút của test.
 *
 * Ảnh ra: $QA_OUT_DIR/run-<ts>-onboarding/
 */
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT_ROOT =
  process.env.QA_OUT_DIR ??
  path.join(process.env.HOME ?? '', 'workspace', 'your_files', 'yubao-qa');
const RUN_DIR = path.join(
  OUT_ROOT,
  `run-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-onboarding`,
);

const VP390 = { width: 390, height: 844 };
const ACT = { timeout: 15_000 };

test.beforeAll(() => {
  fs.mkdirSync(RUN_DIR, { recursive: true });
});

function step(msg: string): void {
  console.log(`[onboarding-spec] ${msg}`);
}

async function seedIdbCoins(page: Page, coins: number): Promise<void> {
  await page.evaluate(async (amount) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('baobao-db');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('progress', 'readwrite');
      const store = tx.objectStore('progress');
      const getReq = store.get('main');
      getReq.onsuccess = () => {
        const rec = getReq.result as { coins?: number } | undefined;
        if (rec) {
          rec.coins = amount;
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, coins);
}

test('popup onboarding: chụp 390 + axe + chọn tầng + bắt đầu học', async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const context: BrowserContext = await browser.newContext({ viewport: VP390 });
  // KHÔNG preseed visit-mode: khách lần đầu vào web là cổng chào tự
  // mở theo thiết kế (preseed 'account' khiến app chờ phiên Firebase
  // khôi phục, cổng không mở trong môi trường kiểm).
  const page = await context.newPage();
  try {
    step('goto trang chủ — cổng chào hiện');
    await page.goto('#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-gate-guest]', { timeout: 60_000 });
    step('bấm Dùng kiểu khách để đóng cổng chào (z-80)');
    await page.click('[data-gate-guest]', ACT);
    await page.waitForSelector('[data-gate-guest]', {
      state: 'detached',
      timeout: 15_000,
    });
    step('đặt cờ ép mở popup + tải lại');
    await page.evaluate(() => {
      try {
        localStorage.setItem('baobao-force-onboarding', '1');
      } catch {
        /* bỏ qua */
      }
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-ob-start]', { timeout: 30_000 });
    await page.waitForTimeout(800);
    step('popup đã mở trên cùng — chụp + axe');
    await page.screenshot({
      path: path.join(RUN_DIR, 'onboarding-390.png'),
      animations: 'disabled',
    });

    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    fs.writeFileSync(
      path.join(RUN_DIR, 'axe-onboarding.json'),
      JSON.stringify({ seriousOrCritical: bad }, null, 2),
    );
    expect(bad, 'popup onboarding có lỗi axe serious/critical').toEqual([]);

    step('chọn trình độ Khá/giỏi + mục tiêu Thương mại → gợi ý BCT');
    await page.click('[data-ob-level="gioi"]', ACT);
    await page.click('[data-ob-goal="thuong-mai"]', ACT);
    await expect(page.locator('[data-ob-track-hint]')).toContainText('BCT', {
      timeout: 10_000,
    });
    await page.screenshot({
      path: path.join(RUN_DIR, 'onboarding-selected-390.png'),
      animations: 'disabled',
    });

    step('đặt tên + Bắt đầu học → popup đóng');
    await page.fill('[data-ob-name]', 'Kiểm Tra', ACT);
    await page.click('[data-ob-start]', ACT);
    await page.waitForSelector('[data-ob-start]', {
      state: 'detached',
      timeout: 15_000,
    });
    step('xong test popup');
  } finally {
    await context.close();
  }
});

test('đổi tên 99 Xu trong Cài đặt: chụp mục tên + xác nhận + trừ tiền', async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  const context: BrowserContext = await browser.newContext({ viewport: VP390 });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('baobao-visit-mode', 'guest');
    } catch {
      /* bỏ qua */
    }
  });
  const page = await context.newPage();
  try {
    step('goto hồ sơ');
    await page.goto('#/profile', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app > *', { timeout: 30_000 });
    await page.waitForTimeout(1200);

    step('mở Cài đặt — chụp mục đổi tên');
    await page.click('[data-open-settings]', ACT);
    await page.waitForSelector('[data-rename-btn]', { timeout: 20_000 });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(RUN_DIR, 'rename-settings-390.png'),
      animations: 'disabled',
    });

    step('nạp ví 500 Xu vào IndexedDB + tải lại');
    await seedIdbCoins(page, 500);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app > *', { timeout: 30_000 });
    await page.waitForTimeout(1200);

    step('mở lại Cài đặt — kiểm số dư 500');
    // Sau reload, app tự khôi phục modal Cài đặt đang mở (đã đo thật:
    // bấm mở lại sẽ bị chính modal chặn) — chỉ bấm mở khi chưa thấy.
    if ((await page.locator('[data-rename-btn]').count()) === 0) {
      await page.click('[data-open-settings]', ACT);
    }
    await page.waitForSelector('[data-rename-btn]', { timeout: 20_000 });
    await expect(page.locator('[data-rename-balance]')).toHaveText('500', {
      timeout: 10_000,
    });

    step('gõ tên mới → bấm Đổi tên → hộp xác nhận hiện');
    await page.fill('[data-rename-input]', 'Bao Kiểm Tra', ACT);
    await page.click('[data-rename-btn]', ACT);
    await page.waitForSelector('[data-rename-confirm]:not([hidden])', {
      timeout: 15_000,
    });
    await expect(page.locator('[data-rename-confirm-text]')).toContainText(
      '99 Xu Tre',
      { timeout: 10_000 },
    );
    await page.screenshot({
      path: path.join(RUN_DIR, 'rename-confirm-390.png'),
      animations: 'disabled',
    });

    step('Đồng ý → tên đổi, ví còn 401');
    await page.click('[data-rename-yes]', ACT);
    await expect(page.locator('[data-rename-current]')).toHaveText(
      'Bao Kiểm Tra',
      { timeout: 10_000 },
    );
    await expect(page.locator('[data-rename-balance]')).toHaveText('401', {
      timeout: 10_000,
    });
    await page.screenshot({
      path: path.join(RUN_DIR, 'rename-done-390.png'),
      animations: 'disabled',
    });
    step('xong test đổi tên');
  } finally {
    await context.close();
  }
});
