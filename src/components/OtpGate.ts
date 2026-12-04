import { signOutUser } from '../services/cloudSync';
import {
  isOtpConfigured,
  markOtpVerified,
  otpErrorVi,
  sendOtpCode,
  verifyOtpCode,
} from '../services/otp';
import { escapeHtml } from '../utils/html';

/**
 * Màn hình NHẬP MÃ 6 SỐ xác minh email (OTP qua Worker — xem
 * src/services/otp.ts và otp-worker/). Hiện ngay sau khi đăng ký email
 * thành công, và từ mục "Xác minh email bằng mã" trong Hồ sơ khi tài
 * khoản chưa có cờ xác minh.
 *
 * - Mở lên là tự gửi mã (nếu Worker đã cấu hình) + nút Gửi lại có đếm
 *   ngược 60 giây.
 * - Nhập đúng mã → ghi cờ otpVerifications/{uid} → đóng màn hình.
 * - Worker CHƯA cấu hình: hiện rõ "Hệ thống mã xác nhận đang được bật"
 *   và chừa nút rơi về cách xác nhận bằng link (dự phòng) — không im lặng.
 * - Đóng giữa chừng không sao: tài khoản đã tạo, vào Hồ sơ làm nốt sau.
 * - Nút QUAY LẠI theo ngữ cảnh (xem OtpGateContext): mở ngay sau
 *   ĐĂNG KÝ mà quay lại = đăng xuất tài khoản vừa tạo (thường là do
 *   gõ sai email — mã đã bay tới địa chỉ sai) rồi caller mở lại form
 *   đăng ký; mở từ Hồ sơ = chỉ đóng màn hình, TUYỆT ĐỐI không đăng xuất.
 * - Riêng ngữ cảnh HỒ SƠ còn có LỐI THOÁT SAI EMAIL (khi caller
 *   truyền onWrongEmail): tài khoản có sẵn nhưng mang email sai từ
 *   lúc đăng ký → link riêng có xác nhận tại chỗ, bấm Đồng ý mới
 *   đăng xuất + mở form đăng ký (xem runOtpWrongEmail).
 */

/** Ngữ cảnh mở màn hình mã — quyết định hành vi nút quay lại. */
export type OtpGateContext = 'register' | 'profile';

export interface OtpGateOptions {
  email: string;
  /**
   * Ngữ cảnh mở màn hình: 'register' = mở ngay sau khi đăng ký
   * (quay lại sẽ ĐĂNG XUẤT tài khoản vừa tạo + mở lại form đăng ký);
   * 'profile' (mặc định) = mở từ Hồ sơ cho tài khoản có sẵn
   * (quay lại chỉ đóng màn hình, không đăng xuất).
   */
  context?: OtpGateContext;
  /** Gọi sau khi bấm quay lại và màn hình mã đã đóng (vd mở lại form đăng ký). */
  onBack?: () => void;
  /**
   * Lối thoát SAI EMAIL cho ngữ cảnh 'profile': người dùng đăng ký
   * bằng email sai (gõ thừa/thiếu chữ) nên tài khoản hiện tại mang
   * email không nhận được mã — nút Quay lại thường chỉ đóng màn
   * hình, không sửa được gì. Khi caller truyền callback này, màn
   * hình mã hiện thêm link "Nhập sai email khi đăng ký? Đăng xuất &
   * đăng ký lại" (có xác nhận tại chỗ): đăng xuất tài khoản sai →
   * đóng màn hình → callback mở form đăng ký. Không truyền thì
   * không hiện link.
   */
  onWrongEmail?: () => void;
  /** Gọi khi đã xác minh + ghi cờ xong. */
  onVerified?: () => void;
  /** Gọi khi người dùng chọn cách dự phòng: xác nhận bằng link trong thư. */
  onFallbackLink?: () => void;
  /** Gọi khi đóng màn hình mà chưa xác minh. */
  onClose?: () => void;
}

/** Chữ trên nút quay lại theo ngữ cảnh. */
export function otpBackLabel(context: OtpGateContext | undefined): string {
  return context === 'register' ? '← Nhập sai email? Quay lại sửa' : '← Quay lại';
}

/** Chữ của link lối thoát sai email (ngữ cảnh profile). */
export const OTP_WRONG_EMAIL_LABEL = 'Nhập sai email khi đăng ký? Đăng xuất & đăng ký lại';

/**
 * Link lối thoát sai email chỉ hiện ở ngữ cảnh HỒ SƠ (không phải
 * 'register' — ở đó nút Quay lại đã làm đúng việc này) và chỉ khi
 * caller có truyền đường mở lại form đăng ký.
 */
export function otpWrongEmailVisible(
  context: OtpGateContext | undefined,
  onWrongEmail: unknown
): boolean {
  return context !== 'register' && typeof onWrongEmail === 'function';
}

export interface OtpBackDeps {
  signOut: () => Promise<void>;
  close: () => void;
  onBack?: () => void;
}

/**
 * Điều phối nút quay lại — tách hàm + tiêm phụ thuộc để test được:
 * - 'register': ĐĂNG XUẤT tài khoản vừa tạo trước (lỗi đăng xuất
 *   cũng không chặn đường quay lại), rồi đóng màn hình mã, rồi mới
 *   gọi onBack (caller mở lại form đăng ký trong trạng thái đã
 *   đăng xuất — hệ ngăn dữ liệu tự lật về khách).
 * - 'profile' / không rõ: chỉ đóng + onBack, KHÔNG đăng xuất.
 */
export async function runOtpBack(
  context: OtpGateContext | undefined,
  deps: OtpBackDeps,
): Promise<void> {
  if (context === 'register') {
    try {
      await deps.signOut();
    } catch {
      // Đăng xuất lỗi (mất mạng…) thì vẫn cho quay lại sửa email —
      // không để người dùng kẹt ở màn hình mã vì một lỗi phụ.
    }
  }
  deps.close();
  deps.onBack?.();
}

export interface OtpWrongEmailDeps {
  signOut: () => Promise<void>;
  close: () => void;
  onWrongEmail?: () => void;
}

/**
 * Điều phối lối thoát SAI EMAIL (ngữ cảnh profile) — tách hàm +
 * tiêm phụ thuộc để test: ĐĂNG XUẤT tài khoản mang email sai trước
 * (lỗi đăng xuất cũng không chặn — không để người dùng kẹt), rồi
 * đóng màn hình mã, rồi caller mở form đăng ký trong trạng thái đã
 * đăng xuất. Khác hẳn nút Quay lại thường ở profile: nút đó TUYỆT
 * ĐỐI không đăng xuất; chỉ lối thoát có xác nhận này mới đăng xuất.
 */
export async function runOtpWrongEmail(deps: OtpWrongEmailDeps): Promise<void> {
  try {
    await deps.signOut();
  } catch {
    // Đăng xuất lỗi (mất mạng…) vẫn đóng màn hình + mở form đăng ký.
  }
  deps.close();
  deps.onWrongEmail?.();
}

let otpEl: HTMLElement | null = null;
let countdownTimer: ReturnType<typeof setInterval> | null = null;

function closeOtpGate(): void {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
  otpEl?.remove();
  otpEl = null;
}

export function openOtpGate(opts: OtpGateOptions): void {
  closeOtpGate();
  const configured = isOtpConfigured();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.style.zIndex = '90';
  const safeEmail = escapeHtml(opts.email);
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Nhập mã xác nhận" style="max-width:420px;text-align:center;">
      <img src="characters/nhan-vat_hanfu_blue.png" alt="Yubao" style="width:96px;height:96px;object-fit:contain;object-position:bottom center;display:block;margin:0 auto 8px;" />
      <h2 style="margin:0 0 6px;">Nhập mã xác nhận 📧</h2>
      ${
        configured
          ? `<p style="margin:0 0 14px;font-size:14px;color:var(--ink-muted);">Mã 6 số đang được gửi tới <strong>${safeEmail}</strong>. Mở hộp thư, lấy mã rồi nhập vào đây — mã có hiệu lực 10 phút (nhớ kiểm tra cả mục Spam/Thư rác).</p>
             <input type="text" data-otp-code inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" aria-label="Mã xác nhận 6 số" style="width:220px;font-size:30px;font-weight:800;letter-spacing:10px;text-align:center;border:2px solid var(--border);border-radius:14px;padding:10px 8px;background:var(--bg);" />
             <button type="button" class="btn btn-review" data-otp-verify style="width:100%;margin-top:14px;">Xác nhận mã</button>
             <div data-otp-resend-note style="font-size:13px;color:var(--ink-muted);margin-top:12px;">Không nhận được mã? <span data-otp-resends-left></span></div>
             <button type="button" class="btn btn-soft" data-otp-resend style="width:100%;margin-top:6px;" disabled>Gửi lại mã</button>`
          : `<p style="margin:0 0 14px;font-size:14px;color:var(--ink-muted);">Hệ thống mã xác nhận đang được bật — tạm thời chưa gửi mã số được. Bạn vẫn xác nhận được bằng <strong>link trong thư</strong> như trước nhé.</p>`
      }
      <div data-otp-msg style="font-size:13px;font-weight:700;margin-top:10px;min-height:18px;color:var(--comm-ink);"></div>
      <button type="button" class="btn btn-soft" data-otp-back style="width:100%;margin-top:10px;">${otpBackLabel(opts.context)}</button>
      ${
        otpWrongEmailVisible(opts.context, opts.onWrongEmail)
          ? `<div data-otp-wrong style="margin-top:6px;">
               <button type="button" data-otp-wrong-link style="background:none;border:none;padding:10px 8px;min-height:44px;font-size:13px;font-weight:700;color:var(--comm-ink);text-decoration:underline;cursor:pointer;">${OTP_WRONG_EMAIL_LABEL}</button>
               <div data-otp-wrong-confirm hidden style="padding:10px 12px;border-radius:12px;background:var(--write-soft);border:1.5px solid var(--write);text-align:left;">
                 <p style="margin:0 0 8px;font-size:13px;">Bạn sẽ <strong>đăng xuất khỏi tài khoản ${safeEmail}</strong> và đăng ký lại bằng email đúng. Tiến độ gắn với tài khoản sai này sẽ không dùng nữa.</p>
                 <div style="display:flex;gap:8px;flex-wrap:wrap;">
                   <button type="button" class="btn btn-sm btn-review" data-otp-wrong-yes>Đăng xuất &amp; đăng ký lại</button>
                   <button type="button" class="btn btn-sm btn-soft" data-otp-wrong-no>Huỷ</button>
                 </div>
               </div>
             </div>`
          : ''
      }
      ${
        opts.onFallbackLink
          ? `<div style="border-top:1.5px dashed var(--border);margin-top:12px;padding-top:12px;">
               <button type="button" class="btn btn-soft" data-otp-fallback style="width:100%;">Xác nhận bằng link trong thư</button>
             </div>`
          : ''
      }
      <button type="button" class="btn btn-soft" data-otp-close style="width:100%;margin-top:10px;">Để sau — vào học trước</button>
    </div>`;
  document.body.appendChild(backdrop);
  otpEl = backdrop;

  const msg = () => backdrop.querySelector('[data-otp-msg]') as HTMLElement | null;
  const setMsg = (t: string) => {
    const m = msg();
    if (m) m.textContent = t;
  };
  const codeInput = () =>
    backdrop.querySelector('[data-otp-code]') as HTMLInputElement | null;
  const resendBtn = () =>
    backdrop.querySelector('[data-otp-resend]') as HTMLButtonElement | null;
  const verifyBtn = () =>
    backdrop.querySelector('[data-otp-verify]') as HTMLButtonElement | null;

  let verified = false;
  let savedFlag = false;
  // Số lần GỬI LẠI còn lại trong cửa sổ 30 phút — Worker là nguồn thật,
  // giá trị này chỉ để hiện lên giao diện.
  let resendsLeft = 3;
  const MAX_RESENDS_UI = 3;

  const resendsLeftEl = () =>
    backdrop.querySelector('[data-otp-resends-left]') as HTMLElement | null;
  const paintResendsLeft = () => {
    const el = resendsLeftEl();
    if (el) el.textContent = resendsLeft > 0 ? `(Còn ${resendsLeft} lần gửi lại)` : '';
  };
  paintResendsLeft();

  const fmtWait = (s: number) =>
    s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;

  const startCountdown = (seconds: number, onDone?: () => void) => {
    const btn = resendBtn();
    if (!btn) return;
    if (countdownTimer) clearInterval(countdownTimer);
    let left = seconds;
    btn.disabled = true;
    btn.textContent = `Gửi lại mã (${fmtWait(left)})`;
    countdownTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        if (countdownTimer) clearInterval(countdownTimer);
        countdownTimer = null;
        btn.disabled = false;
        btn.textContent = 'Gửi lại mã';
        onDone?.();
      } else {
        btn.textContent = `Gửi lại mã (${fmtWait(left)})`;
      }
    }, 1000);
  };

  const doSend = async (announce: boolean): Promise<boolean> => {
    try {
      const out = await sendOtpCode(opts.email);
      if (typeof out?.resendsLeft === 'number') resendsLeft = out.resendsLeft;
      else if (announce) resendsLeft = Math.max(0, resendsLeft - 1);
      paintResendsLeft();
      if (announce) setMsg(`📧 Đã gửi mã tới ${opts.email} — kiểm tra hộp thư nhé.`);
      startCountdown(60);
      return true;
    } catch (e) {
      setMsg(otpErrorVi(e));
      const err = e as { code?: string; retryAfter?: number; retryAfterSeconds?: number };
      const ra = err?.retryAfterSeconds ?? err?.retryAfter;
      if (err?.code === 'resend-limit') {
        // Hết lượt gửi lại: khoá nút tới khi cửa sổ 30 phút qua, rồi mở lại đủ lượt.
        resendsLeft = 0;
        paintResendsLeft();
        startCountdown(typeof ra === 'number' && ra > 0 ? ra : 1800, () => {
          resendsLeft = MAX_RESENDS_UI;
          paintResendsLeft();
        });
      } else if (typeof ra === 'number' && ra > 0) {
        // Worker báo cooldown kèm số giây — đồng bộ đếm ngược theo đó.
        startCountdown(ra);
      } else {
        const btn = resendBtn();
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Gửi lại mã';
        }
      }
      return false;
    }
  };

  const doVerify = async () => {
    // Đã đúng mã nhưng ghi cờ Firestore hụt lần trước → nút này thành "lưu lại".
    if (verified && !savedFlag) {
      try {
        await markOtpVerified();
        savedFlag = true;
        setMsg('✅ Đã xác nhận email — cảm ơn bạn!');
        opts.onVerified?.();
        closeOtpGate();
      } catch {
        setMsg('Đã xác nhận mã nhưng chưa lưu được trạng thái — bấm nút để thử lưu lại nhé.');
      }
      return;
    }
    const code = codeInput()?.value.trim() ?? '';
    if (!/^\d{6}$/.test(code)) {
      setMsg('Hãy nhập đủ 6 chữ số của mã nhé.');
      return;
    }
    const btn = verifyBtn();
    if (btn) btn.disabled = true;
    try {
      await verifyOtpCode(opts.email, code);
      verified = true;
      try {
        await markOtpVerified();
        savedFlag = true;
      } catch {
        setMsg('Đã xác nhận mã nhưng chưa lưu được trạng thái — bấm "Xác nhận mã" lần nữa để lưu lại nhé.');
        return;
      }
      setMsg('✅ Đã xác nhận email — cảm ơn bạn!');
      opts.onVerified?.();
      closeOtpGate();
    } catch (e) {
      setMsg(otpErrorVi(e));
    } finally {
      if (btn && otpEl) btn.disabled = false;
    }
  };

  verifyBtn()?.addEventListener('click', () => void doVerify());
  codeInput()?.addEventListener('keydown', (ev) => {
    if ((ev as KeyboardEvent).key === 'Enter') void doVerify();
  });
  codeInput()?.addEventListener('input', () => {
    const inp = codeInput();
    if (inp) inp.value = inp.value.replace(/\D/g, '').slice(0, 6);
  });
  resendBtn()?.addEventListener('click', () => void doSend(true));
  backdrop.querySelector('[data-otp-back]')?.addEventListener('click', () => {
    void runOtpBack(opts.context, {
      signOut: signOutUser,
      close: closeOtpGate,
      onBack: opts.onBack,
    });
  });
  // Lối thoát SAI EMAIL (chỉ ngữ cảnh profile + caller có truyền
  // onWrongEmail): bấm link → hiện xác nhận tại chỗ; Đồng ý mới
  // đăng xuất + đóng màn hình + mở form đăng ký.
  const wrongLink = backdrop.querySelector('[data-otp-wrong-link]') as HTMLElement | null;
  const wrongConfirm = backdrop.querySelector('[data-otp-wrong-confirm]') as HTMLElement | null;
  wrongLink?.addEventListener('click', () => {
    if (wrongConfirm) wrongConfirm.hidden = false;
    wrongLink.style.display = 'none';
  });
  backdrop.querySelector('[data-otp-wrong-no]')?.addEventListener('click', () => {
    if (wrongConfirm) wrongConfirm.hidden = true;
    if (wrongLink) wrongLink.style.display = '';
  });
  backdrop.querySelector('[data-otp-wrong-yes]')?.addEventListener('click', () => {
    void runOtpWrongEmail({
      signOut: signOutUser,
      close: closeOtpGate,
      onWrongEmail: opts.onWrongEmail,
    });
  });
  backdrop.querySelector('[data-otp-fallback]')?.addEventListener('click', () => {
    closeOtpGate();
    opts.onFallbackLink?.();
  });
  backdrop.querySelector('[data-otp-close]')?.addEventListener('click', () => {
    closeOtpGate();
    if (!verified) opts.onClose?.();
  });

  if (configured) {
    void doSend(false).then((ok) => {
      if (ok && otpEl) setMsg(`📧 Đã gửi mã tới ${opts.email} — kiểm tra hộp thư nhé.`);
    });
    setTimeout(() => codeInput()?.focus(), 50);
  }
}
