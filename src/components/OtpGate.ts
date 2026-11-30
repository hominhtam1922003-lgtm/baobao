import {
  isOtpConfigured,
  markOtpVerified,
  otpErrorVi,
  sendOtpCode,
  verifyOtpCode,
} from '../services/otp';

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
 */

export interface OtpGateOptions {
  email: string;
  /** Gọi khi đã xác minh + ghi cờ xong. */
  onVerified?: () => void;
  /** Gọi khi người dùng chọn cách dự phòng: xác nhận bằng link trong thư. */
  onFallbackLink?: () => void;
  /** Gọi khi đóng màn hình mà chưa xác minh. */
  onClose?: () => void;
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
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Nhập mã xác nhận" style="max-width:420px;text-align:center;">
      <img src="bao/bao-clay.webp" alt="Bao" style="width:96px;height:96px;object-fit:contain;display:block;margin:0 auto 8px;" />
      <h2 style="margin:0 0 6px;">Nhập mã xác nhận 📧</h2>
      ${
        configured
          ? `<p style="margin:0 0 14px;font-size:14px;color:var(--ink-muted);">Mã 6 số đang được gửi tới <strong>${opts.email}</strong>. Mở hộp thư, lấy mã rồi nhập vào đây — mã có hiệu lực 10 phút (nhớ kiểm tra cả mục Spam/Thư rác).</p>
             <input type="text" data-otp-code inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" aria-label="Mã xác nhận 6 số" style="width:220px;font-size:30px;font-weight:800;letter-spacing:10px;text-align:center;border:2px solid var(--border);border-radius:14px;padding:10px 8px;background:var(--bg);" />
             <button type="button" class="btn btn-review" data-otp-verify style="width:100%;margin-top:14px;">Xác nhận mã</button>
             <div data-otp-resend-note style="font-size:13px;color:var(--ink-muted);margin-top:12px;">Không nhận được mã? <span data-otp-resends-left></span></div>
             <button type="button" class="btn btn-soft" data-otp-resend style="width:100%;margin-top:6px;" disabled>Gửi lại mã</button>`
          : `<p style="margin:0 0 14px;font-size:14px;color:var(--ink-muted);">Hệ thống mã xác nhận đang được bật — tạm thời chưa gửi mã số được. Bạn vẫn xác nhận được bằng <strong>link trong thư</strong> như trước nhé.</p>`
      }
      <div data-otp-msg style="font-size:13px;font-weight:700;margin-top:10px;min-height:18px;color:var(--comm-ink);"></div>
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
