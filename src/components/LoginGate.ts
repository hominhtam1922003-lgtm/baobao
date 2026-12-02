import {
  getSyncState,
  onSyncState,
  refreshEmailVerified,
  registerWithEmail,
  resendVerificationEmail,
  resetPasswordWithEmail,
  signInWithEmail,
  signInWithGoogle,
  type SyncState,
} from '../services/cloudSync';
import { isTurnstileConfigured } from '../services/firebaseConfig';
import { mountTurnstile, verifyTurnstileToken, type TurnstileHandle } from '../services/turnstile';
import { getOtpVerifiedFlag } from '../services/otp';
import { escapeHtml } from '../utils/html';
import { openOtpGate } from './OtpGate';

/**
 * Cổng chào khi mở web — CỔNG CỨNG (user chốt lại 22:46
 * 30/11/2026): vào trang chủ là hiện popup bắt chọn 1 trong 3:
 * Đăng nhập Google / Đăng nhập-Đăng ký email / Dùng kiểu khách.
 * Không có nút đóng, không bấm ra ngoài để tắt, không Esc —
 * không chọn thì không vào app. Đã có lựa chọn đã lưu
 * (localStorage 'baobao-visit-mode') hoặc đang đăng nhập thì vào
 * thẳng không hỏi lại.
 * - Popup hiện NGAY khi mở app nếu chưa từng chọn — không chờ
 *   Firebase phân giải xong. (Bản cũ chỉ hiện khi state chạm đúng
 *   'signed-out': Firebase nạp kẹt là popup không bao giờ hiện.)
 *   Các nút đăng nhập bên trong tự báo lỗi rõ nếu Firebase chết.
 * - Đăng nhập thành công -> popup tự đóng, nhớ lựa chọn 'account'.
 */

export const VISIT_MODE_KEY = 'baobao-visit-mode';

export type VisitMode = 'guest' | 'account';

export function getVisitMode(): VisitMode | null {
  try {
    const v = localStorage.getItem(VISIT_MODE_KEY);
    return v === 'guest' || v === 'account' ? v : null;
  } catch {
    return null;
  }
}

export function setVisitMode(mode: VisitMode): void {
  try {
    localStorage.setItem(VISIT_MODE_KEY, mode);
  } catch {
    // Trình duyệt chặn localStorage thì bỏ qua — lần sau hỏi lại.
  }
}

export function shouldShowLoginGate(state: SyncState, mode: VisitMode | null): boolean {
  return state.kind === 'signed-out' && mode === null;
}

function gateErrVi(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found'))
    return 'Email hoặc mật khẩu chưa đúng.';
  if (msg.includes('auth/email-already-in-use')) return 'Email này đã có tài khoản — hãy bấm Đăng nhập.';
  if (msg.includes('auth/weak-password')) return 'Mật khẩu cần ít nhất 6 ký tự.';
  if (msg.includes('auth/invalid-email')) return 'Email chưa đúng định dạng.';
  if (msg.includes('auth/too-many-requests')) return 'Bạn thao tác hơi nhanh — chờ vài phút rồi thử lại nhé.';
  if (msg.includes('auth/popup-closed-by-user')) return 'Cửa sổ đăng nhập Google đã đóng trước khi xong.';
  if (msg.includes('auth/unauthorized-domain')) return 'Tên miền này chưa được bật đăng nhập — báo lại cho đội phát triển nhé.';
  if (msg.includes('auth/network-request-failed')) return 'Mất mạng — kiểm tra kết nối rồi thử lại.';
  if (msg.includes('auth/timeout'))
    return 'Quá thời gian chờ — kiểm tra mạng rồi thử lại, hoặc vào trước bằng chế độ khách.';
  if (msg.includes('unconfigured'))
    return 'Dịch vụ đăng nhập chưa sẵn sàng trên bản này — cứ vào trước bằng chế độ khách nhé.';
  return msg;
}

// Mốc chờ cho thao tác đăng nhập ở cổng: Firebase/chunk nạp kẹt
// thì nút bấm phải kết luận bằng thông báo lỗi, không treo im lặng.
const GATE_AUTH_TIMEOUT_MS = 20_000;

function withGateTimeout<T>(p: Promise<T>): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('auth/timeout')), GATE_AUTH_TIMEOUT_MS);
    }),
  ]);
}

let gateEl: HTMLElement | null = null;

// Email vừa ĐĂNG KÝ xong ngay tại cổng (chưa xác minh): khi trạng
// thái chuyển sang 'ready', cổng sẽ mở màn hình NHẬP MÃ 6 SỐ thay
// vì hộp thoại link như luồng đăng nhập thường.
let pendingOtpEmail: string | null = null;

// Khung hiển thị khi cổng mở lần tới: 'register' khi người dùng
// QUAY LẠI từ màn hình nhập mã sau đăng ký (gõ sai email — OtpGate
// đã đăng xuất tài khoản sai) → mở thẳng form đăng ký để sửa email.
let gateStartView: 'main' | 'register' = 'main';

// Khoá cuộn trang nền khi cổng đang mở: vuốt trên cổng không kéo
// được trang phía sau, lớp phủ đứng yên phủ kín viewport. Phải
// khoá CẢ html lẫn body — chỉ khoá body thì Chrome vẫn cho cuộn
// trang qua phần tử html (đã đo thực tế bằng render kiểm).
let prevBodyOverflow: string | null = null;
let prevHtmlOverflow: string | null = null;

function lockPageScroll(): void {
  if (prevBodyOverflow === null) {
    prevBodyOverflow = document.body.style.overflow;
    prevHtmlOverflow = document.documentElement.style.overflow;
  }
  document.body.style.overflow = 'hidden';
  document.documentElement.style.overflow = 'hidden';
}

function unlockPageScroll(): void {
  if (prevBodyOverflow !== null) {
    document.body.style.overflow = prevBodyOverflow;
    prevBodyOverflow = null;
  }
  if (prevHtmlOverflow !== null) {
    document.documentElement.style.overflow = prevHtmlOverflow;
    prevHtmlOverflow = null;
  }
}

function closeGate(): void {
  gateEl?.remove();
  gateEl = null;
  unlockPageScroll();
}

function openGate(): void {
  if (gateEl) return;
  const insecure =
    window.location.protocol === 'http:' && window.location.hostname !== 'localhost';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.style.zIndex = '80';
  backdrop.style.height = '100dvh';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Chào mừng đến với Yubao" style="width:min(420px, calc(100vw - 32px));max-width:calc(100vw - 32px);text-align:center;">
      <img src="bao/bao-clay.webp" alt="Bao" style="width:110px;height:110px;object-fit:contain;display:block;margin:0 auto 10px;" />
      <div data-gate-main>
        <h2 style="margin:0 0 6px;">Chào bạn đến với Yubao! 🐼</h2>
        <p style="margin:0 0 16px;font-size:14px;color:var(--ink-muted);">Đăng nhập để lưu tiến độ học lên mây — đổi điện thoại cũng không mất dữ liệu. Hoặc vào học luôn với tư cách khách, không cần tài khoản.</p>
        <button type="button" class="btn btn-comm" data-gate-google style="width:100%;margin-bottom:12px;">Đăng nhập bằng Google</button>
        <div style="display:flex;flex-direction:column;gap:8px;text-align:left;">
          <input type="email" data-gate-email placeholder="Email" aria-label="Email" autocomplete="email" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <input type="password" data-gate-pass placeholder="Mật khẩu" aria-label="Mật khẩu" autocomplete="current-password" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <div style="text-align:right;margin-top:-2px;">
            <button type="button" data-gate-forgot style="background:none;border:none;padding:6px 4px;min-height:36px;font-size:13px;font-weight:700;color:var(--comm-ink);text-decoration:underline;cursor:pointer;">Quên mật khẩu?</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
          <button type="button" class="btn btn-review" data-gate-login style="width:100%;">Đăng nhập</button>
          <button type="button" class="btn btn-soft" data-gate-register style="width:100%;">Đăng ký mới</button>
        </div>
      </div>
      <div data-gate-regview hidden>
        <h2 style="margin:0 0 6px;">Đăng ký tài khoản mới ✉️</h2>
        <p style="margin:0 0 16px;font-size:14px;color:var(--ink-muted);">Tạo tài khoản để lưu tiến độ học lên mây. Đăng ký xong, hệ thống gửi <strong>mã 6 số</strong> về hộp thư — nhập mã ngay trong app là hoàn tất.</p>
        <div style="display:flex;flex-direction:column;gap:8px;text-align:left;">
          <input type="email" data-reg-email placeholder="Email" aria-label="Email" autocomplete="email" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <input type="password" data-reg-pass placeholder="Mật khẩu (ít nhất 6 ký tự)" aria-label="Mật khẩu" autocomplete="new-password" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
          <input type="password" data-reg-pass2 placeholder="Nhập lại mật khẩu" aria-label="Nhập lại mật khẩu" autocomplete="new-password" style="width:100%;font-size:15px;border:1.5px solid var(--border);border-radius:12px;padding:8px 12px;background:var(--bg);" />
        </div>
        <div data-reg-turnstile style="margin-top:12px;display:flex;justify-content:center;"></div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
          <button type="button" class="btn btn-review" data-reg-submit style="width:100%;">Tạo tài khoản</button>
          <button type="button" class="btn btn-soft" data-reg-back style="width:100%;">← Quay lại đăng nhập</button>
        </div>
      </div>
      <div data-gate-msg style="font-size:13px;font-weight:700;margin-top:10px;min-height:18px;color:var(--comm-ink);"></div>
      ${insecure ? '<p style="margin:6px 0 0;font-size:12px;color:var(--ink-muted);">⚠️ Web đang chờ cấp chứng chỉ bảo mật (HTTPS) nên đăng nhập có thể chưa chạy — cứ vào bằng chế độ khách trước, đăng nhập sau ở mục Hồ sơ nhé.</p>' : ''}
      <div style="border-top:1.5px dashed var(--border);margin-top:14px;padding-top:14px;">
        <button type="button" class="btn btn-soft" data-gate-guest style="width:100%;">👤 Dùng với tư cách khách — không cần tài khoản</button>
        <p style="margin:8px 0 0;font-size:12px;color:var(--ink-muted);">Chế độ khách: tiến độ chỉ lưu trên máy này.</p>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  gateEl = backdrop;
  lockPageScroll();

  const msg = () => backdrop.querySelector('[data-gate-msg]') as HTMLElement | null;
  const fail = (e: unknown) => {
    const m = msg();
    if (m) {
      m.style.color = 'var(--comm-ink)';
      m.textContent = gateErrVi(e);
    }
  };
  const note = (text: string) => {
    const m = msg();
    if (m) {
      m.style.color = 'var(--comm-ink)';
      m.textContent = text;
    }
  };
  const creds = () => ({
    email: (backdrop.querySelector('[data-gate-email]') as HTMLInputElement | null)?.value.trim() ?? '',
    pass: (backdrop.querySelector('[data-gate-pass]') as HTMLInputElement | null)?.value ?? '',
  });

  // Trong lúc một thao tác đăng nhập đang chạy: khoá mọi nút/ô
  // nhập (chống bấm đúp) và hiện "Đang xử lý…" — thao tác nào quá
  // mốc chờ thì kết luận bằng dòng lỗi, không treo im lặng.
  const setBusy = (on: boolean) => {
    backdrop
      .querySelectorAll('button, input')
      .forEach((el) => ((el as HTMLButtonElement).disabled = on));
    const m = msg();
    if (m && on) m.textContent = 'Đang xử lý…';
    if (m && !on && m.textContent === 'Đang xử lý…') m.textContent = '';
  };
  backdrop.querySelector('[data-gate-google]')?.addEventListener('click', async () => {
    setBusy(true);
    try {
      await withGateTimeout(signInWithGoogle());
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  });
  backdrop.querySelector('[data-gate-login]')?.addEventListener('click', async () => {
    const { email, pass } = creds();
    setBusy(true);
    try {
      await withGateTimeout(signInWithEmail(email, pass));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  });
  backdrop.querySelector('[data-gate-forgot]')?.addEventListener('click', async () => {
    const emailEl = backdrop.querySelector('[data-gate-email]') as HTMLInputElement | null;
    const email = emailEl?.value.trim() ?? '';
    if (!email || !email.includes('@')) {
      note('Nhập email của bạn vào ô phía trên rồi bấm "Quên mật khẩu?" để nhận link đặt lại nhé.');
      emailEl?.focus();
      return;
    }
    setBusy(true);
    try {
      await withGateTimeout(resetPasswordWithEmail(email));
      const m = msg();
      if (m) {
        m.style.color = 'var(--read-ink)';
        m.textContent = '✅ Đã gửi link đặt lại mật khẩu về hộp thư của bạn (kiểm tra cả mục Rác/Spam nhé!).';
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  });
  // ---- Form ĐĂNG KÝ riêng (không lẫn form đăng nhập) ----
  const mainView = backdrop.querySelector('[data-gate-main]') as HTMLElement | null;
  const regView = backdrop.querySelector('[data-gate-regview]') as HTMLElement | null;
  let regTurnstile: TurnstileHandle | null = null;
  let regTurnstileMounting = false;

  const mountRegTurnstile = async () => {
    const slot = backdrop.querySelector('[data-reg-turnstile]') as HTMLElement | null;
    if (!slot || regTurnstile || regTurnstileMounting) return;
    if (!isTurnstileConfigured()) {
      // CHƯA cấu hình Turnstile: hiện rõ trạng thái tạm, cho đăng
      // ký bình thường — không giả vờ là đã có chống bot.
      slot.innerHTML =
        '<p style="margin:0;font-size:12px;color:var(--ink-muted);">🛡️ Xác minh chống bot đang được bật — hiện bạn cứ đăng ký bình thường nhé.</p>';
      return;
    }
    regTurnstileMounting = true;
    try {
      regTurnstile = await mountTurnstile(slot);
    } catch {
      slot.innerHTML =
        '<p style="margin:0;font-size:12px;color:var(--comm-ink);">Không tải được xác minh chống bot — kiểm tra mạng rồi mở lại form đăng ký.</p>';
    } finally {
      regTurnstileMounting = false;
    }
  };

  const showRegView = () => {
    if (mainView) mainView.hidden = true;
    if (regView) regView.hidden = false;
    note('');
    void mountRegTurnstile();
  };
  backdrop.querySelector('[data-gate-register]')?.addEventListener('click', showRegView);
  backdrop.querySelector('[data-reg-back]')?.addEventListener('click', () => {
    if (regView) regView.hidden = true;
    if (mainView) mainView.hidden = false;
    note('');
  });
  backdrop.querySelector('[data-reg-submit]')?.addEventListener('click', async () => {
    const email =
      (backdrop.querySelector('[data-reg-email]') as HTMLInputElement | null)?.value.trim() ?? '';
    const pass =
      (backdrop.querySelector('[data-reg-pass]') as HTMLInputElement | null)?.value ?? '';
    const pass2 =
      (backdrop.querySelector('[data-reg-pass2]') as HTMLInputElement | null)?.value ?? '';
    // Kiểm tại chỗ trước khi gửi đi.
    if (!email || !email.includes('@')) {
      fail(new Error('auth/invalid-email'));
      return;
    }
    if (pass.length < 6) {
      fail(new Error('auth/weak-password'));
      return;
    }
    if (pass !== pass2) {
      const m = msg();
      if (m) {
        m.style.color = 'var(--comm-ink)';
        m.textContent = 'Hai ô mật khẩu chưa khớp nhau — nhập lại cho giống nhé.';
      }
      return;
    }
    setBusy(true);
    try {
      if (isTurnstileConfigured()) {
        const token = regTurnstile?.getToken() ?? '';
        if (!token) {
          note('');
          const m = msg();
          if (m) {
            m.style.color = 'var(--comm-ink)';
            m.textContent = 'Hãy hoàn thành ô xác minh chống bot (Turnstile) trước nhé.';
          }
          return;
        }
        const okServer = await verifyTurnstileToken(token);
        if (!okServer) {
          regTurnstile?.reset();
          const m = msg();
          if (m) {
            m.style.color = 'var(--comm-ink)';
            m.textContent = 'Xác minh chống bot chưa qua — làm lại ô xác minh rồi thử lại nhé.';
          }
          return;
        }
      }
      // Đánh dấu TRƯỚC khi tạo tài khoản: trạng thái 'ready' tới là
      // cổng tự chuyển sang màn hình nhập mã cho đúng email này.
      pendingOtpEmail = email;
      const sent = await withGateTimeout(registerWithEmail(email, pass));
      note(
        sent
          ? `📧 Đã tạo tài khoản! Đang mở màn hình nhập mã xác nhận…`
          : 'Đã tạo tài khoản! Đang mở màn hình nhập mã xác nhận…',
      );
    } catch (e) {
      pendingOtpEmail = null;
      fail(e);
    } finally {
      setBusy(false);
    }
  });
  backdrop.querySelector('[data-gate-guest]')?.addEventListener('click', () => {
    setVisitMode('guest');
    closeGate();
  });
  // Mở lại sau khi quay về từ màn hình nhập mã (sai email): vào
  // thẳng form đăng ký thay vì khung đăng nhập.
  if (gateStartView === 'register') {
    gateStartView = 'main';
    showRegView();
  }
}

// Sau đăng ký: mở màn hình NHẬP MÃ 6 SỐ (luồng chính). Trong màn
// hình mã có nút rơi về hộp thoại link (dự phòng) khi cần.
function openOtpAfterRegister(email: string): void {
  closeGate();
  openOtpGate({
    email,
    context: 'register',
    // Quay lại sửa email: OtpGate đã đăng xuất tài khoản sai trước
    // khi gọi onBack — mở lại cổng ngay ở form đăng ký.
    onBack: () => {
      gateStartView = 'register';
      openGate();
    },
    onFallbackLink: () => openVerifyGate(email),
  });
}

function openVerifyGate(email: string): void {
  closeGate();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.style.zIndex = '80';
  backdrop.style.height = '100dvh';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Xác nhận email" style="width:min(420px, calc(100vw - 32px));max-width:calc(100vw - 32px);text-align:center;">
      <img src="bao/bao-clay.webp" alt="Bao" style="width:110px;height:110px;object-fit:contain;display:block;margin:0 auto 10px;" />
      <h2 style="margin:0 0 6px;">Xác nhận email của bạn 📧</h2>
      <p style="margin:0 0 14px;font-size:14px;color:var(--ink-muted);">Tài khoản <strong>${escapeHtml(email)}</strong> đã đăng nhập, chỉ còn thiếu bước xác nhận email. Mở hộp thư, tìm thư của Yubao và bấm vào link xác nhận trong thư (nhớ kiểm tra cả mục Spam/Thư rác).</p>
      <button type="button" class="btn btn-review" data-verify-check style="width:100%;margin-bottom:10px;">Đã bấm link rồi — kiểm tra lại</button>
      <button type="button" class="btn btn-soft" data-verify-resend style="width:100%;margin-bottom:10px;">Gửi lại thư xác nhận</button>
      <div data-verify-msg style="font-size:13px;font-weight:700;margin-top:2px;min-height:18px;color:var(--comm-ink);"></div>
      <div style="border-top:1.5px dashed var(--border);margin-top:12px;padding-top:12px;">
        <button type="button" class="btn btn-soft" data-verify-later style="width:100%;">Vào học trước, xác nhận sau</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  gateEl = backdrop;
  lockPageScroll();
  const msg = () => backdrop.querySelector('[data-verify-msg]') as HTMLElement | null;
  backdrop.querySelector('[data-verify-check]')?.addEventListener('click', async () => {
    const m = msg();
    try {
      const ok = await refreshEmailVerified();
      if (ok) {
        closeGate();
      } else if (m) {
        m.textContent = 'Chưa thấy xác nhận — đợi thư về rồi bấm link trong thư trước nhé.';
      }
    } catch (e) {
      if (m) m.textContent = gateErrVi(e);
    }
  });
  backdrop.querySelector('[data-verify-resend]')?.addEventListener('click', async () => {
    const m = msg();
    try {
      await resendVerificationEmail();
      if (m) m.textContent = 'Đã gửi lại thư xác nhận — kiểm tra hộp thư nhé.';
    } catch (e) {
      if (m) m.textContent = gateErrVi(e);
    }
  });
  backdrop.querySelector('[data-verify-later]')?.addEventListener('click', () => closeGate());
}

export function initLoginGate(): void {
  // Cổng cứng: chưa từng chọn cách vào và chưa đăng nhập thì chặn
  // ngay từ lúc mở app — KHÔNG chờ Firebase phân giải xong (chờ
  // đúng 'signed-out' từng làm popup mất hút khi Firebase kẹt).
  const s0 = getSyncState();
  if (getVisitMode() === null && s0.kind !== 'ready' && s0.kind !== 'syncing') {
    openGate();
  }
  onSyncState((s) => {
    if (s.kind === 'syncing') {
      setVisitMode('account');
      return;
    }
    if (s.kind === 'ready') {
      setVisitMode('account');
      // Chỉ nhắc xác nhận email khi popup đang mở (đăng nhập ngay
      // tại cổng chào) — đăng nhập ở Hồ sơ thì nhắc ngay trong Hồ sơ.
      if (gateEl) {
        if (s.user.emailVerified === false) {
          // Vừa đăng ký tại cổng → luồng MÃ SỐ.
          if (pendingOtpEmail) {
            const em = pendingOtpEmail;
            pendingOtpEmail = null;
            openOtpAfterRegister(em);
          } else {
            // Đăng nhập lại: đã xác minh bằng MÃ SỐ rồi thì thôi —
            // cờ otpVerifications mới là bằng chứng, Firebase
            // emailVerified vẫn false vì người học không bấm link.
            // Chưa có cờ → mở màn hình MÃ SỐ (luồng chính, giống Hồ
            // sơ), trong đó có nút rơi về cách bấm link.
            const em = s.user.email ?? '';
            void (async () => {
              const flagged = await getOtpVerifiedFlag().catch(() => false);
              if (!gateEl) return;
              if (flagged) closeGate();
              else {
                closeGate();
                openOtpGate({
                  email: em,
                  // Lối thoát sai email: OtpGate đăng xuất tài khoản
                  // sai rồi gọi callback này — mở lại cổng ngay ở
                  // form đăng ký để đăng ký lại bằng email đúng.
                  onWrongEmail: () => {
                    gateStartView = 'register';
                    openGate();
                  },
                  onFallbackLink: () => openVerifyGate(em),
                });
              }
            })();
          }
        } else closeGate();
      }
      return;
    }
    if (shouldShowLoginGate(s, getVisitMode())) openGate();
    // 'loading' | 'error' | 'unconfigured': giữ nguyên cổng đang mở
    // — các nút bên trong tự báo lỗi khi bấm, không giấu cổng đi.
  });
}
