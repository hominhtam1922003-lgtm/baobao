import { getCloudFirestore, getCurrentCloudUser } from './cloudSync';

/**
 * Xác minh email bằng MÃ 6 SỐ (OTP) — chạy SONG SONG với link xác nhận
 * của Firebase (Firebase chỉ gửi link, không gửi mã).
 *
 * Luồng: app gọi Cloudflare Worker (mã nguồn ở otp-worker/ trong repo):
 *   POST {OTP_WORKER_URL}/send-code   {email}       → Worker gửi thư chứa mã
 *   POST {OTP_WORKER_URL}/verify-code {email, code} → {ok, token} khi đúng mã
 * Đúng mã → app ghi cờ vào Firestore `otpVerifications/{uid}` (rules: chỉ
 * chủ tài khoản ghi cho chính mình, email phải khớp tài khoản) và coi như
 * tài khoản đã kích hoạt trong app.
 *
 * ⚠️ TRIỂN KHAI: sau khi deploy Worker (xem otp-worker/README.md), điền
 * địa chỉ Worker vào OTP_WORKER_URL bên dưới — đó là hằng số cấu hình
 * DUY NHẤT cần thay. Để trống = hệ thống mã chưa bật: giao diện hiện rõ
 * "Hệ thống mã xác nhận đang được bật" và chừa đường link làm dự phòng.
 */
export const OTP_WORKER_URL = 'https://yubao-otp.yubao-app.workers.dev';

export function isOtpConfigured(): boolean {
  return OTP_WORKER_URL.trim().length > 0;
}

/** Lỗi OTP có mã định danh để giao diện dịch sang tiếng Việt. */
export class OtpError extends Error {
  code: string;
  retryAfter?: number;
  retryAfterSeconds?: number;
  attemptsLeft?: number;
  constructor(
    code: string,
    extra?: { retryAfter?: number; retryAfterSeconds?: number; attemptsLeft?: number },
  ) {
    super(`otp/${code}`);
    this.code = code;
    this.retryAfter = extra?.retryAfter;
    this.retryAfterSeconds = extra?.retryAfterSeconds ?? extra?.retryAfter;
    this.attemptsLeft = extra?.attemptsLeft;
  }
}

export function otpErrorVi(e: unknown): string {
  if (e instanceof OtpError) {
    switch (e.code) {
      case 'not-configured':
        return 'Hệ thống mã xác nhận đang được bật — tạm thời hãy xác nhận bằng link trong thư, hoặc thử lại sau nhé.';
      case 'invalid-email':
        return 'Email chưa đúng định dạng.';
      case 'cooldown':
        return `Vừa gửi mã rồi — đợi ${e.retryAfter ?? 60} giây rồi hãy gửi lại nhé.`;
      case 'resend-limit': {
        const mins = Math.max(1, Math.ceil((e.retryAfterSeconds ?? 1800) / 60));
        return `Bạn đã gửi lại mã nhiều lần — đợi khoảng ${mins} phút rồi thử lại nhé.`;
      }
      case 'daily-limit':
        return 'Hôm nay đã gửi mã quá số lần cho phép cho email này — thử lại vào ngày mai nhé.';
      case 'ip-rate-limit':
        return 'Mạng này đang gửi mã quá nhiều — đợi một lát rồi thử lại nhé.';
      case 'mail-send-failed':
        return 'Gửi thư chưa thành công — kiểm tra lại email rồi thử gửi lại nhé.';
      case 'wrong-code':
        return `Mã chưa đúng${typeof e.attemptsLeft === 'number' ? ` — còn ${e.attemptsLeft} lần thử` : ''}.`;
      case 'too-many-attempts':
        return 'Nhập sai quá 5 lần nên mã đã bị huỷ — hãy gửi mã mới nhé.';
      case 'code-expired':
        return 'Mã đã hết hạn hoặc chưa được gửi — hãy gửi mã mới nhé.';
      case 'invalid-input':
        return 'Hãy nhập đủ 6 chữ số của mã.';
      case 'network':
        return 'Mất mạng — kiểm tra kết nối rồi thử lại.';
      default:
        return 'Có lỗi khi xử lý mã xác nhận — thử lại sau nhé.';
    }
  }
  return e instanceof Error ? e.message : String(e);
}

type FetchImpl = typeof fetch;

interface WorkerErrorBody {
  ok?: boolean;
  error?: string;
  retryAfter?: number;
  retryAfterSeconds?: number;
  attemptsLeft?: number;
  token?: string;
  expiresInSeconds?: number;
  resendsLeft?: number;
}

export interface OtpClient {
  sendCode(email: string): Promise<{ resendsLeft?: number }>;
  verifyCode(
    email: string,
    code: string,
  ): Promise<{ token: string; expiresInSeconds: number }>;
}

/** Tạo client gọi Worker theo baseUrl cho trước (hàm thuần — có test). */
export function createOtpClient(baseUrl: string, fetchImpl: FetchImpl = fetch): OtpClient {
  const root = baseUrl.trim().replace(/\/$/, '');
  async function callWorker(
    path: '/send-code' | '/verify-code',
    payload: Record<string, string>,
  ): Promise<WorkerErrorBody> {
    if (!root) throw new OtpError('not-configured');
    let res: Response;
    try {
      res = await fetchImpl(`${root}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new OtpError('network');
    }
    const body = (await res.json().catch(() => ({}))) as WorkerErrorBody;
    if (!res.ok || body.ok !== true) {
      throw new OtpError(body.error ?? 'server', {
        retryAfter: body.retryAfter,
        retryAfterSeconds: body.retryAfterSeconds ?? body.retryAfter,
        attemptsLeft: body.attemptsLeft,
      });
    }
    return body;
  }
  return {
    async sendCode(email: string): Promise<{ resendsLeft?: number }> {
      const body = await callWorker('/send-code', { email: email.trim().toLowerCase() });
      return { resendsLeft: body.resendsLeft };
    },
    async verifyCode(email: string, code: string) {
      const body = await callWorker('/verify-code', {
        email: email.trim().toLowerCase(),
        code: code.trim(),
      });
      if (!body.token) throw new OtpError('server');
      return { token: body.token, expiresInSeconds: body.expiresInSeconds ?? 900 };
    },
  };
}

const defaultClient = createOtpClient(OTP_WORKER_URL);

/** Gửi mã 6 số tới email qua Worker. Ném OtpError khi thất bại.
 *  Trả về số lần GỬI LẠI còn lại trong cửa sổ 30 phút (Worker là nguồn thật). */
export async function sendOtpCode(email: string): Promise<{ resendsLeft?: number }> {
  return defaultClient.sendCode(email);
}

/** Kiểm mã người dùng nhập. Đúng → trả token xác nhận ngắn hạn của Worker. */
export async function verifyOtpCode(
  email: string,
  code: string,
): Promise<{ token: string; expiresInSeconds: number }> {
  return defaultClient.verifyCode(email, code);
}

// ---------- Cờ xác minh trên Firestore ----------

async function fs() {
  return import('firebase/firestore');
}

/**
 * Hộp cảnh báo "email chưa được xác nhận — bấm LINK trong thư" có
 * nên hiện không? Chỉ hiện khi Firebase chưa thấy xác minh link VÀ
 * tài khoản cũng chưa có cờ xác minh bằng MÃ SỐ. Đã xác minh bằng
 * mã rồi thì coi như đã xác minh — không dọa bằng đường link nữa.
 * (Cùng họ lỗi với bản vá v57 ở cổng đăng nhập: chỉ nhìn
 * emailVerified của Firebase mà quên cờ OTP.)
 */
export function shouldShowLinkVerifyWarning(
  emailVerified: boolean,
  otpVerified: boolean
): boolean {
  return !emailVerified && !otpVerified;
}

/** Tài khoản đang đăng nhập đã có cờ "xác minh bằng mã" chưa? */
export async function getOtpVerifiedFlag(): Promise<boolean> {
  const user = getCurrentCloudUser();
  if (!user) return false;
  try {
    const db = await getCloudFirestore();
    const f = await fs();
    const snap = await f.getDoc(f.doc(db, 'otpVerifications', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Ghi cờ đã xác minh bằng mã cho tài khoản đang đăng nhập.
 * Chỉ gọi sau khi verifyOtpCode thành công. Rules Firestore yêu cầu
 * email trong cờ khớp email của tài khoản (request.auth.token.email).
 */
export async function markOtpVerified(): Promise<void> {
  const user = getCurrentCloudUser();
  if (!user) throw new Error('otp/no-user');
  const db = await getCloudFirestore();
  const f = await fs();
  await f.setDoc(f.doc(db, 'otpVerifications', user.uid), {
    email: user.email ?? '',
    method: 'email-code',
    verifiedAt: new Date().toISOString(),
  });
}
