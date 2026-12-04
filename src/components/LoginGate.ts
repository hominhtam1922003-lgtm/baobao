/**
 * CỔNG ĐĂNG NHẬP & ĐĂNG KÝ DÀNH RIÊNG CHO YUBAO WORLD 2D
 * - Thiết kế hoàn toàn mới cho game 2D (nhân vật Chibi 2D sống động, bỏ ảnh Bao 3D & văn bản app học cũ).
 * - Giữ nguyên 100% hạ tầng lõi: Firebase Auth, Đăng nhập Google, Đăng ký Email + Turnstile + OTP 6 số (Worker yubao-otp).
 * - BẮT BUỘC nối thẳng sang cổng Điều khoản & Quy định bản 1.1 (11 mục nguyên văn Phần G) sau khi đăng nhập/xác minh xong:
 *   phải đọc & bấm "Chấp nhận & Vào Yubao World" mới được bước vào game!
 */

import {
  getFirebaseIdToken,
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
import { getOtpVerifiedFlag } from '../services/otp';
import { mountTurnstile, verifyTurnstileToken, type TurnstileHandle } from '../services/turnstile';
import { escapeHtml } from '../utils/html';
import { drawChibiCharacter, drawPetBao } from '../world2d/characterRenderer';
import { DEFAULT_FEMALE_AVATAR, DEFAULT_MALE_AVATAR } from '../world2d/types';
import {
  checkTermsStatusOnServer,
  hasAcceptedTerms,
  markTermsAccepted,
  openLegalModal,
  openMandatoryTermsGate,
  recordTermsAcceptanceOnServer,
} from './LegalModal';
import {
  classifyAgeTier,
  saveComplianceProfileToServer,
  saveLocalComplianceProfile,
  validateComplianceRegistration,
  type ComplianceProfileRecord,
} from '../services/complianceApi';
import { openOtpGate } from './OtpGate';

export const VISIT_MODE_KEY = 'yubao-world-visit-mode';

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
    // Bỏ qua nếu storage bị hạn chế
  }
}

export function shouldShowLoginGate(state: SyncState, mode: VisitMode | null): boolean {
  return state.kind === 'signed-out' && mode === null;
}

/** Kiểm tra người dùng đã qua đủ Cổng Đăng nhập + Cổng Điều khoản v1.1 hay chưa. */
export function isWorldEntryGateActive(): boolean {
  return Boolean(
    document.querySelector('.yw-auth-gate-backdrop') ||
      document.querySelector('.terms-mandatory-backdrop') ||
      document.querySelector('[data-otp-gate]'),
  );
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
  if (msg.includes('auth/unauthorized-domain')) return 'Tên miền này chưa được bật đăng nhập — vui lòng thử lại sau.';
  if (msg.includes('auth/network-request-failed')) return 'Mất mạng — kiểm tra kết nối rồi thử lại.';
  if (msg.includes('auth/timeout')) return 'Quá thời gian chờ — kiểm tra mạng rồi thử lại, hoặc vào chơi thử trước.';
  if (msg.includes('unconfigured')) return 'Dịch vụ đăng nhập chưa sẵn sàng trên bản này — bạn có thể vào chơi thử trước.';
  return msg;
}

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
let bannerRaf: number | null = null;
let pendingOtpEmail: string | null = null;
let gateStartView: 'main' | 'register' = 'main';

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
  if (bannerRaf !== null) {
    cancelAnimationFrame(bannerRaf);
    bannerRaf = null;
  }
  gateEl?.remove();
  gateEl = null;
  unlockPageScroll();
}

function notifyEntryReady(): void {
  try {
    window.dispatchEvent(new Event('yubao-entry-gate-passed'));
  } catch {
    // Bỏ qua trong môi trường test
  }
}

/**
 * Bước bắt buộc ngay sau khi đăng nhập / đăng ký xác minh OTP (hoặc chọn chơi thử):
 * Nếu tài khoản chưa bấm Đồng ý Điều khoản & Quy định bản 1.1 → mở ngay bảng Điều khoản bắt buộc!
 */
let pendingComplianceRecord: ComplianceProfileRecord | null = null;

async function ensureTermsAcceptedThenEnter(uid?: string | null): Promise<void> {
  const idToken = uid ? await getFirebaseIdToken().catch(() => null) : null;
  if (uid && pendingComplianceRecord) {
    saveLocalComplianceProfile(pendingComplianceRecord, uid);
    if (idToken) {
      await saveComplianceProfileToServer(idToken, pendingComplianceRecord).catch(() => {});
      await recordTermsAcceptanceOnServer(idToken).catch(() => {});
    }
    markTermsAccepted(uid);
    pendingComplianceRecord = null;
  }
  if (uid && idToken && !hasAcceptedTerms(uid)) {
    const srv = await checkTermsStatusOnServer(idToken).catch(() => ({ ok: false, accepted: false, version: null }));
    if (srv.ok && srv.accepted) markTermsAccepted(uid);
  }
  if (hasAcceptedTerms(uid)) {
    notifyEntryReady();
    return;
  }
  openMandatoryTermsGate({
    uid,
    idToken,
    onAccepted: () => {
      notifyEntryReady();
    },
  });
}

function startBannerAnimation(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const drawFrame = (ts: number) => {
    if (!canvas.isConnected) return;
    const t = ts / 1000;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Nền bầu trời đêm lung linh của Thành Phố Ngọc Bảo 2D
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1B1A3A');
    sky.addColorStop(0.65, '#3D2B63');
    sky.addColorStop(1, '#583A73');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Trăng tròn & sao lấp lánh
    ctx.fillStyle = '#FFF3B0';
    ctx.beginPath();
    ctx.arc(w - 48, 30, 15, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 53 + 17) % (w - 20)) + 10;
      const sy = ((i * 29 + 11) % 62) + 8;
      const alpha = 0.45 + Math.sin(t * 2.5 + i) * 0.45;
      ctx.fillStyle = `rgba(255, 248, 210, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mặt phố & vạch đường
    ctx.fillStyle = '#33364D';
    ctx.fillRect(0, h - 28, w, 28);
    ctx.fillStyle = '#15B89A';
    ctx.fillRect(0, h - 32, w, 5);

    // Cặp nhân vật Chibi 2D Nam + Nữ + Pet Bao chào đón người chơi mới
    drawChibiCharacter(ctx, DEFAULT_MALE_AVATAR, w * 0.34, h - 18, {
      dir: 'down',
      pose: 'walk',
      walking: false,
      time: t,
      scale: 0.92,
    });
    drawPetBao(ctx, w * 0.5, h - 14, {
      dir: 'down',
      species: 'panda',
      skin: 'classic',
      walking: false,
      time: t,
      scale: 0.85,
    });
    drawChibiCharacter(ctx, DEFAULT_FEMALE_AVATAR, w * 0.66, h - 18, {
      dir: 'down',
      pose: 'walk',
      walking: false,
      time: t + 0.8,
      scale: 0.92,
    });

    bannerRaf = requestAnimationFrame(drawFrame);
  };
  bannerRaf = requestAnimationFrame(drawFrame);
}

function openGate(): void {
  if (gateEl) return;
  const insecure = window.location.protocol === 'http:' && window.location.hostname !== 'localhost';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop yw-auth-gate-backdrop';
  backdrop.style.zIndex = '80';
  backdrop.style.height = '100dvh';
  backdrop.style.background = 'rgba(17, 15, 32, 0.78)';
  backdrop.style.backdropFilter = 'blur(6px)';

  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Đăng nhập Yubao World 2D" style="width:min(440px, calc(100vw - 28px));max-width:calc(100vw - 28px);padding:0;overflow:hidden;border-radius:24px;border:2px solid #E5D7C3;background:#FFFDF8;text-align:center;">
      <div style="position:relative;">
        <canvas data-gate-banner width="440" height="126" style="width:100%;height:126px;display:block;"></canvas>
        <div style="position:absolute;left:14px;top:10px;padding:3px 10px;border-radius:999px;background:rgba(15,23,42,0.72);color:#FFE08A;font-size:11px;font-weight:800;border:1px solid rgba(255,224,138,0.4);">
          YUBAO WORLD 2D
        </div>
      </div>

      <div style="padding:18px 20px 20px;">
        <div data-gate-main>
          <h2 style="margin:0 0 4px;font-size:21px;color:#1F1B2E;">Chào mừng đến Thành Phố Ngọc Bảo!</h2>
          <p style="margin:0 0 10px;font-size:13px;color:#64748B;line-height:1.45;">
            Đăng nhập để lưu nhân vật, Nhà Riêng, Bộ sưu tập Cá &amp; Ví Xu/Ngọc trên đám mây.
          </p>
          <div style="margin:0 0 12px;padding:7px 10px;border-radius:10px;background:#FFF7EB;border:1px solid #F5C443;font-size:11.5px;color:#5C4033;line-height:1.45;text-align:left;">
            <strong>Phân loại độ tuổi (NĐ 147/2024):</strong> Học tiếng Trung không giới hạn · Yubao World dưới 18 tuổi tối đa <strong>60 phút/ngày</strong> · Dưới 16 tuổi cần cha mẹ/người giám hộ đăng ký.
          </div>
          <button type="button" class="btn btn-comm" data-gate-google style="width:100%;margin-bottom:10px;font-size:14.5px;">
            🔐 Đăng nhập nhanh bằng Google
          </button>
          <div style="display:flex;flex-direction:column;gap:8px;text-align:left;">
            <input type="email" data-gate-email placeholder="Địa chỉ Email" aria-label="Email" autocomplete="email" style="width:100%;font-size:14.5px;border:1.5px solid #D8CFC2;border-radius:12px;padding:9px 12px;background:#FFFFFF;" />
            <input type="password" data-gate-pass placeholder="Mật khẩu" aria-label="Mật khẩu" autocomplete="current-password" style="width:100%;font-size:14.5px;border:1.5px solid #D8CFC2;border-radius:12px;padding:9px 12px;background:#FFFFFF;" />
            <div style="text-align:right;margin-top:-2px;">
              <button type="button" data-gate-forgot style="background:none;border:none;padding:4px 2px;font-size:12.5px;font-weight:700;color:#C5314E;text-decoration:underline;cursor:pointer;">Quên mật khẩu?</button>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
            <button type="button" class="btn btn-review" data-gate-login style="width:100%;">Đăng nhập</button>
            <button type="button" class="btn btn-read" data-gate-register style="width:100%;">Đăng ký mới</button>
          </div>
        </div>

        <div data-gate-regview hidden>
          <h2 style="margin:0 0 4px;font-size:20px;color:#1F1B2E;">Tạo Tài Khoản Yubao World</h2>
          <p style="margin:0 0 10px;font-size:12.2px;color:#64748B;line-height:1.45;">
            Vui lòng khai Họ tên, Ngày sinh, SĐT di động Việt Nam và chấp nhận <strong>Điều khoản v1.1</strong> trước khi tạo tài khoản (NĐ 147/2024 &amp; NĐ 13/2023).
          </p>
          <div style="display:flex;flex-direction:column;gap:7px;text-align:left;">
            <input type="text" data-reg-fullname placeholder="Họ và tên đầy đủ" aria-label="Họ và tên" maxlength="80" style="width:100%;font-size:14px;border:1.5px solid #D8CFC2;border-radius:11px;padding:8px 11px;background:#FFFFFF;" />
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
              <input type="date" data-reg-dob aria-label="Ngày sinh" style="width:100%;font-size:13.5px;border:1.5px solid #D8CFC2;border-radius:11px;padding:8px 10px;background:#FFFFFF;" />
              <input type="tel" data-reg-phone placeholder="SĐT di động VN (09...)" aria-label="Số điện thoại Việt Nam" maxlength="15" style="width:100%;font-size:13.5px;border:1.5px solid #D8CFC2;border-radius:11px;padding:8px 10px;background:#FFFFFF;" />
            </div>
            <div data-reg-guardian-box hidden style="padding:9px 10px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F5C443;display:flex;flex-direction:column;gap:6px;">
              <div style="font-size:11.8px;font-weight:800;color:#92400E;">Người chơi dưới 16 tuổi: Cha mẹ / Người giám hộ đăng ký</div>
              <input type="text" data-reg-gname placeholder="Họ tên cha mẹ / người giám hộ" aria-label="Họ tên người giám hộ" maxlength="80" style="width:100%;font-size:13.5px;border:1.5px solid #D8CFC2;border-radius:10px;padding:7px 10px;background:#FFFFFF;" />
              <input type="tel" data-reg-gphone placeholder="SĐT di động VN của người giám hộ" aria-label="SĐT người giám hộ" maxlength="15" style="width:100%;font-size:13.5px;border:1.5px solid #D8CFC2;border-radius:10px;padding:7px 10px;background:#FFFFFF;" />
              <label style="display:flex;align-items:flex-start;gap:7px;font-size:11.8px;color:#352832;cursor:pointer;">
                <input type="checkbox" data-reg-gconsent style="margin-top:2px;" />
                <span>Tôi là cha mẹ / người giám hộ hợp pháp và đồng ý cho con em tham gia Yubao World (tối đa 60 phút/ngày).</span>
              </label>
              <label data-reg-cconsent-wrap style="display:flex;align-items:flex-start;gap:7px;font-size:11.8px;color:#352832;cursor:pointer;">
                <input type="checkbox" data-reg-cconsent style="margin-top:2px;" />
                <span>Trẻ (từ đủ 7 tuổi trở lên) cùng xác nhận đồng ý tạo tài khoản &amp; xử lý dữ liệu học tập (NĐ 13 Điều 20).</span>
              </label>
            </div>
            <input type="email" data-reg-email placeholder="Địa chỉ Email" aria-label="Email" autocomplete="email" style="width:100%;font-size:14px;border:1.5px solid #D8CFC2;border-radius:11px;padding:8px 11px;background:#FFFFFF;" />
            <input type="password" data-reg-pass placeholder="Mật khẩu (tối thiểu 6 ký tự)" aria-label="Mật khẩu" autocomplete="new-password" style="width:100%;font-size:14px;border:1.5px solid #D8CFC2;border-radius:11px;padding:8px 11px;background:#FFFFFF;" />
            <input type="password" data-reg-pass2 placeholder="Nhập lại mật khẩu" aria-label="Nhập lại mật khẩu" autocomplete="new-password" style="width:100%;font-size:14px;border:1.5px solid #D8CFC2;border-radius:11px;padding:8px 11px;background:#FFFFFF;" />
            <label style="display:flex;align-items:flex-start;gap:7px;font-size:12px;color:#352832;margin-top:2px;cursor:pointer;">
              <input type="checkbox" data-reg-terms style="margin-top:2px;" />
              <span>Tôi đã đọc và đồng ý toàn văn <button type="button" data-reg-open-terms style="background:none;border:none;padding:0;color:#0E7A64;font-weight:800;text-decoration:underline;cursor:pointer;">Điều khoản &amp; Quy định v1.1</button> trước khi tạo tài khoản.</span>
            </label>
          </div>
          <div data-reg-turnstile style="margin-top:8px;display:flex;justify-content:center;"></div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
            <button type="button" class="btn btn-review" data-reg-submit style="width:100%;">Tạo tài khoản &amp; Gửi mã OTP</button>
            <button type="button" class="btn btn-soft" data-reg-back style="width:100%;">← Quay lại đăng nhập</button>
          </div>
        </div>

        <div data-gate-msg style="font-size:12.5px;font-weight:700;margin-top:10px;min-height:18px;color:#C5314E;"></div>
        ${insecure ? '<p style="margin:6px 0 0;font-size:11.5px;color:#64748B;">Web đang chạy HTTP cục bộ — bạn có thể vào chơi thử trước nhé.</p>' : ''}

        <div style="border-top:1.5px dashed #E5D7C3;margin-top:12px;padding-top:12px;">
          <button type="button" class="btn btn-soft" data-gate-guest style="width:100%;font-size:13.5px;">
            🎮 Vào chơi thử với tư cách Khách
          </button>
          <p style="margin:6px 0 0;font-size:11.5px;color:#64748B;">Chế độ khách lưu tạm trên máy này — đăng nhập bất cứ lúc nào trong Hồ sơ.</p>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  gateEl = backdrop;
  lockPageScroll();
  startBannerAnimation(backdrop.querySelector('[data-gate-banner]') as HTMLCanvasElement | null);

  const msg = () => backdrop.querySelector('[data-gate-msg]') as HTMLElement | null;
  const fail = (e: unknown) => {
    const m = msg();
    if (m) {
      m.style.color = '#C5314E';
      m.textContent = gateErrVi(e);
    }
  };
  const note = (text: string) => {
    const m = msg();
    if (m) {
      m.style.color = '#C5314E';
      m.textContent = text;
    }
  };
  const creds = () => ({
    email: (backdrop.querySelector('[data-gate-email]') as HTMLInputElement | null)?.value.trim() ?? '',
    pass: (backdrop.querySelector('[data-gate-pass]') as HTMLInputElement | null)?.value ?? '',
  });

  const setBusy = (on: boolean) => {
    backdrop.querySelectorAll('button, input').forEach((el) => ((el as HTMLButtonElement).disabled = on));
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
        m.style.color = '#0E7A64';
        m.textContent = '✅ Đã gửi link đặt lại mật khẩu về hộp thư của bạn (kiểm tra cả mục Thư rác/Spam nhé!).';
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  });

  const mainView = backdrop.querySelector('[data-gate-main]') as HTMLElement | null;
  const regView = backdrop.querySelector('[data-gate-regview]') as HTMLElement | null;
  let regTurnstile: TurnstileHandle | null = null;
  let regTurnstileMounting = false;

  const mountRegTurnstile = async () => {
    const slot = backdrop.querySelector('[data-reg-turnstile]') as HTMLElement | null;
    if (!slot || regTurnstile || regTurnstileMounting) return;
    if (!isTurnstileConfigured()) {
      slot.innerHTML =
        '<p style="margin:0;font-size:11.5px;color:#64748B;">🛡️ Bảo vệ chống bot tự động sẵn sàng.</p>';
      return;
    }
    regTurnstileMounting = true;
    try {
      regTurnstile = await mountTurnstile(slot);
    } catch {
      slot.innerHTML =
        '<p style="margin:0;font-size:11.5px;color:#C5314E;">Không tải được xác minh chống bot — kiểm tra mạng rồi thử lại.</p>';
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

  const dobEl = backdrop.querySelector('[data-reg-dob]') as HTMLInputElement | null;
  const guardianBox = backdrop.querySelector('[data-reg-guardian-box]') as HTMLElement | null;
  const childConsentWrap = backdrop.querySelector('[data-reg-cconsent-wrap]') as HTMLElement | null;
  dobEl?.addEventListener('change', () => {
    const cls = classifyAgeTier(dobEl.value);
    const isUnder16 = cls?.ageTier === 'under16';
    if (guardianBox) guardianBox.hidden = !isUnder16;
    if (childConsentWrap) childConsentWrap.style.display = cls && cls.ageYears >= 7 && cls.ageYears < 16 ? 'flex' : 'none';
  });
  backdrop.querySelector('[data-reg-open-terms]')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    openLegalModal('terms');
  });

  backdrop.querySelector('[data-reg-submit]')?.addEventListener('click', async () => {
    const email = (backdrop.querySelector('[data-reg-email]') as HTMLInputElement | null)?.value.trim() ?? '';
    const pass = (backdrop.querySelector('[data-reg-pass]') as HTMLInputElement | null)?.value ?? '';
    const pass2 = (backdrop.querySelector('[data-reg-pass2]') as HTMLInputElement | null)?.value ?? '';
    const termsChecked = Boolean((backdrop.querySelector('[data-reg-terms]') as HTMLInputElement | null)?.checked);
    if (!termsChecked) {
      note('Bạn cần đọc và tick đồng ý Điều khoản & Quy định v1.1 trước khi tạo tài khoản.');
      return;
    }
    const compCheck = validateComplianceRegistration({
      fullName: (backdrop.querySelector('[data-reg-fullname]') as HTMLInputElement | null)?.value ?? '',
      dobYmd: dobEl?.value ?? '',
      phoneVn: (backdrop.querySelector('[data-reg-phone]') as HTMLInputElement | null)?.value ?? '',
      guardianName: (backdrop.querySelector('[data-reg-gname]') as HTMLInputElement | null)?.value ?? '',
      guardianPhone: (backdrop.querySelector('[data-reg-gphone]') as HTMLInputElement | null)?.value ?? '',
      guardianConsent: Boolean((backdrop.querySelector('[data-reg-gconsent]') as HTMLInputElement | null)?.checked),
      childConsent: Boolean((backdrop.querySelector('[data-reg-cconsent]') as HTMLInputElement | null)?.checked),
    });
    if (!compCheck.ok) {
      note(compCheck.errorVi);
      return;
    }
    if (!email || !email.includes('@')) {
      fail(new Error('auth/invalid-email'));
      return;
    }
    if (pass.length < 6) {
      fail(new Error('auth/weak-password'));
      return;
    }
    if (pass !== pass2) {
      note('Hai ô mật khẩu chưa khớp nhau — vui lòng nhập lại.');
      return;
    }
    setBusy(true);
    try {
      if (isTurnstileConfigured()) {
        const token = regTurnstile?.getToken() ?? '';
        if (!token) {
          note('Hãy hoàn thành ô xác minh chống bot (Turnstile) trước nhé.');
          return;
        }
        const okServer = await verifyTurnstileToken(token);
        if (!okServer) {
          regTurnstile?.reset();
          note('Xác minh chống bot chưa qua — vui lòng thử lại.');
          return;
        }
      }
      pendingComplianceRecord = compCheck.record;
      pendingOtpEmail = email;
      await withGateTimeout(registerWithEmail(email, pass));
      note('Đã tạo tài khoản! Đang mở màn hình nhập mã xác minh OTP…');
    } catch (e) {
      pendingComplianceRecord = null;
      pendingOtpEmail = null;
      fail(e);
    } finally {
      setBusy(false);
    }
  });

  backdrop.querySelector('[data-gate-guest]')?.addEventListener('click', () => {
    setVisitMode('guest');
    closeGate();
    void ensureTermsAcceptedThenEnter(null);
  });

  if (gateStartView === 'register') {
    gateStartView = 'main';
    showRegView();
  }
}

function openOtpAfterRegister(email: string, uid: string): void {
  closeGate();
  openOtpGate({
    email,
    context: 'register',
    onBack: () => {
      gateStartView = 'register';
      openGate();
    },
    onVerified: () => {
      void ensureTermsAcceptedThenEnter(uid);
    },
    onFallbackLink: () => openVerifyGate(email, uid),
    onClose: () => {
      void ensureTermsAcceptedThenEnter(uid);
    },
  });
}

function openVerifyGate(email: string, uid: string): void {
  closeGate();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop yw-auth-gate-backdrop';
  backdrop.style.zIndex = '80';
  backdrop.style.height = '100dvh';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Xác minh email" style="width:min(420px, calc(100vw - 32px));max-width:calc(100vw - 32px);text-align:center;background:#FFFDF8;">
      <h2 style="margin:0 0 6px;">Xác minh email của bạn 📧</h2>
      <p style="margin:0 0 14px;font-size:13.5px;color:#64748B;">Tài khoản <strong>${escapeHtml(email)}</strong> cần xác minh email. Mở hộp thư, bấm vào link xác minh (kiểm tra cả Spam) rồi bấm kiểm tra lại.</p>
      <button type="button" class="btn btn-review" data-verify-check style="width:100%;margin-bottom:10px;">Đã bấm link rồi — kiểm tra lại</button>
      <button type="button" class="btn btn-soft" data-verify-resend style="width:100%;margin-bottom:10px;">Gửi lại thư xác nhận</button>
      <div data-verify-msg style="font-size:13px;font-weight:700;margin-top:2px;min-height:18px;color:#C5314E;"></div>
      <div style="border-top:1.5px dashed #E5D7C3;margin-top:12px;padding-top:12px;">
        <button type="button" class="btn btn-soft" data-verify-later style="width:100%;">Tiếp tục sang Điều khoản &amp; Vào game</button>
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
        void ensureTermsAcceptedThenEnter(uid);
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
  backdrop.querySelector('[data-verify-later]')?.addEventListener('click', () => {
    closeGate();
    void ensureTermsAcceptedThenEnter(uid);
  });
}

export function openAuthGate(): void {
  openGate();
}

export function initLoginGate(): void {
  if (import.meta.env.DEV && typeof window !== 'undefined' && window.location.search.includes('reset-entry=1')) {
    try {
      localStorage.removeItem(VISIT_MODE_KEY);
      localStorage.removeItem('yubao-world-terms-accepted-v1.1:guest');
      localStorage.removeItem('yubao-world2d-char-created-v1');
    } catch {
      // ignore
    }
  }
  const s0 = getSyncState();
  if (getVisitMode() === null && s0.kind !== 'ready' && s0.kind !== 'syncing') {
    openGate();
  } else if (getVisitMode() === 'guest' && !hasAcceptedTerms(null)) {
    void ensureTermsAcceptedThenEnter(null);
  }

  onSyncState((s) => {
    if (s.kind === 'syncing') {
      setVisitMode('account');
      return;
    }
    if (s.kind === 'ready') {
      setVisitMode('account');
      const uid = s.user.uid;
      if (gateEl) {
        if (s.user.emailVerified === false) {
          if (pendingOtpEmail) {
            const em = pendingOtpEmail;
            pendingOtpEmail = null;
            openOtpAfterRegister(em, uid);
          } else {
            const em = s.user.email ?? '';
            void (async () => {
              const flagged = await getOtpVerifiedFlag().catch(() => false);
              if (!gateEl) return;
              if (flagged) {
                closeGate();
                void ensureTermsAcceptedThenEnter(uid);
              } else {
                closeGate();
                openOtpGate({
                  email: em,
                  onWrongEmail: () => {
                    gateStartView = 'register';
                    openGate();
                  },
                  onVerified: () => {
                    void ensureTermsAcceptedThenEnter(uid);
                  },
                  onFallbackLink: () => openVerifyGate(em, uid),
                  onClose: () => {
                    void ensureTermsAcceptedThenEnter(uid);
                  },
                });
              }
            })();
          }
        } else {
          closeGate();
          void ensureTermsAcceptedThenEnter(uid);
        }
      } else if (!hasAcceptedTerms(uid)) {
        void ensureTermsAcceptedThenEnter(uid);
      }
      return;
    }
    if (shouldShowLoginGate(s, getVisitMode())) openGate();
  });
}
