import {
  TURNSTILE_SITE_KEY,
  TURNSTILE_VERIFY_ENDPOINT,
  isTurnstileConfigured,
} from './firebaseConfig';

/**
 * Nhúng Cloudflare Turnstile vào form đăng ký (nạp động script của
 * Cloudflare, render tường minh vào một ô chứa). Token do widget
 * cấp là bằng chứng phía client; muốn chặt thật thì gửi token sang
 * Worker (TURNSTILE_VERIFY_ENDPOINT) xác minh bằng secret key
 * trước khi tạo tài khoản — xem verifyTurnstileToken().
 */

interface TurnstileApi {
  render: (
    container: HTMLElement,
    opts: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error('turnstile/load-failed'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export interface TurnstileHandle {
  getToken: () => string;
  reset: () => void;
}

/**
 * Gắn widget Turnstile vào container. Trả về null nếu chưa cấu
 * hình site key (nơi gọi tự hiện dòng thông báo "đang được bật").
 * Ném lỗi nếu script Cloudflare không tải được.
 */
export async function mountTurnstile(
  container: HTMLElement,
): Promise<TurnstileHandle | null> {
  if (!isTurnstileConfigured()) return null;
  await loadTurnstileScript();
  if (!window.turnstile) throw new Error('turnstile/load-failed');
  let token = '';
  const widgetId = window.turnstile.render(container, {
    sitekey: TURNSTILE_SITE_KEY,
    callback: (t) => {
      token = t;
    },
    'expired-callback': () => {
      token = '';
    },
    'error-callback': () => {
      token = '';
    },
  });
  return {
    getToken: () => token,
    reset: () => {
      token = '';
      try {
        window.turnstile?.reset(widgetId);
      } catch {
        // widget đã bị gỡ thì thôi
      }
    },
  };
}

/**
 * Xác minh token phía máy chủ qua Worker. Chưa có endpoint thì
 * chỉ kiểm token có tồn tại (widget đã qua) — lớp xác minh máy
 * chủ sẽ chặt thêm khi Worker sẵn sàng.
 */
export async function verifyTurnstileToken(token: string): Promise<boolean> {
  if (!token) return false;
  if (!TURNSTILE_VERIFY_ENDPOINT) return true;
  try {
    const res = await fetch(TURNSTILE_VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; success?: boolean };
    return data.ok === true || data.success === true;
  } catch {
    return false;
  }
}
