import '@fontsource/baloo-2/vietnamese-500.css';
import '@fontsource/baloo-2/vietnamese-700.css';
import '@fontsource/baloo-2/vietnamese-800.css';
import '@fontsource/baloo-2/latin-500.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/noto-sans-sc/chinese-simplified-400.css';
import '@fontsource/noto-sans-sc/chinese-simplified-700.css';

import './styles/tokens.css';
import './styles/base.css';
import { registerPwa } from './services/pwa';
import { purgeLegacyYubaoLocalData } from './services/db';
import { startRouter } from './router';
import { initCloud } from './services/cloudSync';
import { initLoginGate } from './components/LoginGate';
import { initOnboardingGate } from './components/OnboardingGate';
import { initAchievementToasts } from './components/AchievementToasts';

purgeLegacyYubaoLocalData();
registerPwa();
initAchievementToasts();

// Firebase (~949 KB JS) NẠP TRỄ: trước đây initCloud() chạy ngay lúc
// khởi động nên mọi lần mở app — kể cả khách không đăng nhập — đều
// phải tải + parse cả khối Firebase trước khi tương tác mượt. Nay chỉ
// bắt đầu nạp ở lần cần đầu tiên:
//   - tương tác đầu tiên của người dùng (chạm/gõ phím — bắt ở phase
//     capture nên đi trước mọi nút đăng nhập), hoặc
//   - điều hướng tới Hồ sơ / Tiệm (nơi cần trạng thái tài khoản), hoặc
//   - lúc trình duyệt rảnh sau khi trang đã tải xong (để khôi phục
//     phiên đăng nhập đã lưu — cổng chào và đồng bộ vẫn tự chạy,
//     chỉ chậm hơn nhịp khởi động một chút).
// Logic auth/OTP/đồng bộ/kết bạn KHÔNG đổi — chỉ đổi thời điểm nạp.
let cloudStarted = false;
function startCloud(): void {
  if (cloudStarted) return;
  cloudStarted = true;
  void initCloud();
}
window.addEventListener('pointerdown', startCloud, { capture: true });
window.addEventListener('keydown', startCloud, { capture: true });
window.addEventListener('hashchange', () => {
  const h = window.location.hash;
  if (h.startsWith('#/profile') || h.startsWith('#/shop') || h.startsWith('#/pass')) startCloud();
});
if (
  window.location.hash.startsWith('#/profile') ||
  window.location.hash.startsWith('#/shop') ||
  window.location.hash.startsWith('#/pass')
) {
  startCloud();
}
window.addEventListener('load', () => {
  const ric = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void })
    .requestIdleCallback;
  if (typeof ric === 'function') ric(startCloud, { timeout: 2000 });
  else window.setTimeout(startCloud, 1200);
});

const app = document.getElementById('app');
if (app) {
  startRouter(app);
}
initLoginGate();
initOnboardingGate();
