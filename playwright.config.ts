import { defineConfig } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Kiểm QA giao diện Yubao — chụp ảnh + axe-core.
 * Lệnh chuẩn: `npm run qa` (build trước rồi mới chạy test trên bản preview/dist).
 * Ảnh + báo cáo axe ra ngoài repo: ~/workspace/your_files/yubao-qa/
 * (ghi đè bằng biến môi trường QA_OUT_DIR).
 */
function resolveBrowserChannel(): 'chrome' | 'msedge' | undefined {
  const envChannel = process.env.PLAYWRIGHT_CHANNEL;
  if (envChannel === 'chrome' || envChannel === 'msedge') return envChannel;
  if (process.platform === 'win32') {
    const pwCache = path.join(process.env.LOCALAPPDATA ?? os.homedir(), 'ms-playwright');
    if (!fs.existsSync(pwCache)) {
      if (fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')) return 'chrome';
      if (fs.existsSync('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe')) return 'msedge';
    }
  }
  return undefined;
}

const resolvedChannel = resolveBrowserChannel();

export default defineConfig({
  testDir: './qa',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.QA_BASE_URL ?? 'http://127.0.0.1:4173',
    ...(resolvedChannel ? { channel: resolvedChannel } : {}),
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort --host 127.0.0.1',
    // --host 127.0.0.1 là bắt buộc: mặc định vite preview bind 'localhost'
    // (có thể chỉ là ::1 trên VM này) khiến 127.0.0.1 không tới được.
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
