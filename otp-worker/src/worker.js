// ============================================================================
// Yubao OTP Worker — gửi + kiểm MÃ XÁC NHẬN 6 SỐ qua email cho đăng ký.
//
// Vì sao có Worker này: Firebase Auth chỉ gửi LINK xác nhận, không gửi
// mã số. Hệ thống mã chạy SONG SONG ở tầng app:
//   app → POST /send-code  {email}        → Worker sinh mã, gửi thư (Resend)
//   app → POST /verify-code {email, code} → Worker kiểm mã, trả token đã ký
//   app ghi cờ "đã xác minh bằng mã" vào Firestore của chính user đó.
//
// Bảo mật:
// - KHÔNG lưu mã thô — chỉ lưu HMAC-SHA256(HMAC_SECRET, email + ':' + code).
// - Mã sống 10 phút, dùng 1 lần, sai quá 5 lần tự huỷ.
// - Chống spam: mỗi email 1 mã / 60 giây, tối đa 5 mã / ngày; mỗi IP bị
//   giới hạn số yêu cầu theo giờ. Riêng nút "Gửi lại mã": tối đa 3 lần
//   gửi lại trong cửa sổ 30 phút kể từ mã đầu — hết lượt thì khoá gửi
//   tới khi cửa sổ qua (lỗi resend-limit kèm retryAfterSeconds).
// - Token sau khi đúng mã: payload {email, exp} ký HMAC, hạn 15 phút.
// - CORS: chỉ origin trong ALLOWED_ORIGINS (mặc định https://yubao.online).
//
// Secrets (đặt bằng `wrangler secret put`, TUYỆT ĐỐI không ghi vào repo):
// - RESEND_API_KEY  — key của Resend để gửi thư.
// - HMAC_SECRET     — chuỗi ngẫu nhiên dài để băm mã + ký token.
// - TURNSTILE_SECRET_KEY — secret key của Turnstile widget (endpoint
//   POST /verify-turnstile kiểm token chống bot cho form đăng ký).
// Bindings / vars: OTP_KV (KV namespace), MAIL_FROM, ALLOWED_ORIGINS.
// Xem README.md trong thư mục này để triển khai từng bước.
// ============================================================================

export const CODE_TTL_SECONDS = 600; // mã sống 10 phút
export const RESEND_COOLDOWN_SECONDS = 60; // 1 mã / 60 giây / email
export const MAX_CODES_PER_DAY = 5; // tối đa 5 mã / ngày / email
export const MAX_ATTEMPTS = 5; // sai 5 lần huỷ mã
export const MAX_SENDS_PER_IP_HOUR = 30; // giới hạn thô theo IP
export const MAX_RESENDS = 3; // tối đa 3 lần GỬI LẠI trong 1 cửa sổ
export const RESEND_WINDOW_SECONDS = 1800; // cửa sổ gửi lại: 30 phút từ mã đầu
export const TOKEN_TTL_SECONDS = 900; // token xác nhận sống 15 phút
export const MAX_JSON_BODY_BYTES = 32_768; // chặn payload quá lớn gây cạn bộ nhớ
export const MAX_ORDERS_PER_USER_HOUR = 10; // chống spam tạo đơn đốt quota KV/PayOS
export const MAX_GIFT_ATTEMPTS_PER_USER_HOUR = 15; // chống dò brute-force mã quà tặng theo uid
export const MAX_GIFT_ATTEMPTS_PER_IP_HOUR = 30; // chống dò brute-force mã quà tặng theo IP
export const MAX_SHOP_PURCHASES_PER_USER_HOUR = 60; // chống spam ghi KV trên /shop/validate-purchase

// Khóa tuần tự theo key trong phạm vi 1 isolate Worker để chặn race-condition / double-spend
// khi nhiều request đồng thời đánh vào cùng 1 ví/đơn hàng trên cùng PoP.
// (Lưu ý: để nguyên tử tuyệt đối đa-PoP khi scale lớn, nên nâng cấp sổ cái KV sang Durable Objects / D1.)
const inFlightLocks = new Map();
async function withKeyLock(key, fn) {
  const prev = inFlightLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const tail = prev.then(() => current);
  inFlightLocks.set(key, tail);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (inFlightLocks.get(key) === tail) {
      inFlightLocks.delete(key);
    }
  }
}

function utcYmdh(nowMs) {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`;
}

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const DEFAULT_ALLOWED_ORIGINS = ['https://yubao.online'];
const DEFAULT_MAIL_FROM = 'Yubao <no-reply@yubao.online>';
const DEFAULT_FIREBASE_PROJECT_ID = 'baobao-b23ad';
const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks = null; // { keys: JWK[], expiresAtMs: number, fetchedAtMs: number }

// ---------- Tiện ích thuần (có test) ----------

export function normalizeEmail(raw) {
  return String(raw ?? '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 3 &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

/** Sinh mã 6 số bằng crypto, loại bỏ thiên lệch modulo bằng rejection sampling. */
export function generateCode() {
  const LIMIT = 4_294_000_000; // bội lớn nhất của 1_000_000 nhỏ hơn 2^32
  const buf = new Uint32Array(1);
  let v;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= LIMIT);
  return String(v % 1_000_000).padStart(6, '0');
}

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export async function hmacHex(secret, message) {
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return toHex(sig);
}

/** Hash lưu xuống KV cho một mã — keyed hash, không có secret thì không dò ngược được. */
export function hashCode(secret, email, code) {
  return hmacHex(secret, `code:${email}:${code}`);
}

/** So sánh hằng-thời-gian cho 2 chuỗi hex cùng độ dài. */
export function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** So sánh secret độ dài bất kỳ bằng SHA-256 cố định 32 byte để không lộ độ dài qua timing. */
async function timingSafeEqualSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return timingSafeEqual(toHex(da), toHex(db));
}

function b64urlEncode(str) {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Token xác nhận ngắn hạn sau khi nhập đúng mã: "<payloadB64url>.<sigHex>". */
export async function signVerifyToken(secret, email, nowMs) {
  const payload = b64urlEncode(
    JSON.stringify({ email, exp: Math.floor(nowMs / 1000) + TOKEN_TTL_SECONDS }),
  );
  const sigHex = await hmacHex(secret, `token:${payload}`);
  return `${payload}.${sigHex}`;
}

// ---------- KV keys ----------

const emailKeyPart = (email) => encodeURIComponent(email);
const codeKey = (email) => `code:${emailKeyPart(email)}`;
const cooldownKey = (email) => `cd:${emailKeyPart(email)}`;
const resendKey = (email) => `rsnd:${emailKeyPart(email)}`;
const dayKey = (email, nowMs) => {
  const d = new Date(nowMs);
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `day:${emailKeyPart(email)}:${ymd}`;
};
const ipKey = (ip, nowMs) => {
  const d = new Date(nowMs);
  const ymdh = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}`;
  return `ip:${ip}:${ymdh}`;
};

// ---------- HTTP helpers ----------

function allowedOrigins(env) {
  const raw = (env && env.ALLOWED_ORIGINS) || '';
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (!allowedOrigins(env).includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(request, env, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Cache-Control': 'no-store',
      ...corsHeaders(request, env),
    },
  });
}

async function readJson(request) {
  try {
    const contentLen = Number(request.headers.get('Content-Length') || 0);
    if (Number.isFinite(contentLen) && contentLen > MAX_JSON_BODY_BYTES) {
      return null;
    }
    const text = await request.text();
    if (!text || text.length > MAX_JSON_BODY_BYTES) return null;
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

// ---------- Gửi thư qua Resend ----------

export function buildMail(email, code, from) {
  const subject = `Mã xác nhận Yubao của bạn: ${code}`;
  const text = [
    'Chào bạn,',
    '',
    `Mã xác nhận đăng ký Yubao của bạn là: ${code}`,
    '',
    'Mã có hiệu lực 10 phút. Nhập mã này vào trang đăng ký để kích hoạt tài khoản.',
    'Nếu bạn không đăng ký Yubao, cứ bỏ qua thư này.',
    '',
    '— Đội Yubao (yubao.online)',
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#FFFBF3;font-family:Arial,sans-serif;color:#333;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #f0e2d0;">
    <div style="text-align:center;margin-bottom:12px;"><img src="https://yubao.online/bao/bao-chao.webp" alt="Yubao" width="96" style="width:96px;height:auto;display:inline-block;"></div>
    <div style="font-size:20px;font-weight:800;margin-bottom:8px;">Chào bạn! 🐼</div>
    <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">Mã xác nhận đăng ký <strong>Yubao</strong> của bạn là:</p>
    <div style="font-size:40px;font-weight:800;letter-spacing:6px;white-space:nowrap;text-align:center;background:#FFF3E2;border-radius:12px;padding:18px 8px;color:#E8590C;">${code}</div>
    <p style="font-size:14px;line-height:1.6;margin:16px 0 0;">Mã có hiệu lực <strong>10 phút</strong>. Nhập mã này vào trang đăng ký để kích hoạt tài khoản.</p>
    <p style="font-size:13px;color:#888;line-height:1.6;margin:12px 0 0;">Nếu bạn không đăng ký Yubao, cứ bỏ qua thư này.</p>
  </div>
</body></html>`;
  return { from, to: [email], subject, text, html };
}

async function sendMailViaResend(env, email, code, fetchImpl) {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildMail(email, code, env.MAIL_FROM || DEFAULT_MAIL_FROM)),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`resend/${res.status}:${detail.slice(0, 200)}`);
  }
  return res.json().catch(() => ({}));
}

// ---------- Handlers (export để test) ----------

export async function handleSendCode(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!isValidEmail(email)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-email' });
  }
  if (!env.OTP_KV || !env.RESEND_API_KEY || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const kv = env.OTP_KV;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

  return withKeyLock(`otp:${email}`, async () => {
    // Giới hạn theo IP (chống quét hàng loạt).
    const iKey = ipKey(ip, nowMs);
    const ipCount = Number((await kv.get(iKey)) || 0);
    if (ipCount >= MAX_SENDS_PER_IP_HOUR) {
      return jsonResponse(request, env, 429, { ok: false, error: 'ip-rate-limit' });
    }

    // Giới hạn GỬI LẠI: trong cửa sổ 30 phút từ mã đầu, chỉ thêm 3 lần
    // gửi lại. Hết lượt → khoá tới khi cửa sổ qua. Bản ghi sống độc lập
    // với mã (mã hết hạn không xoá bộ đếm); nhập đúng mã thì xoá bộ đếm.
    let resendRec = null;
    const rsndRaw = await kv.get(resendKey(email));
    if (rsndRaw) {
      try {
        resendRec = JSON.parse(rsndRaw);
      } catch {
        resendRec = null;
      }
    }
    if (resendRec && nowMs - Number(resendRec.firstAt) >= RESEND_WINDOW_SECONDS * 1000) {
      resendRec = null; // cửa sổ đã qua — tính như phiên gửi mới
    }
    if (resendRec && Number(resendRec.count) >= MAX_RESENDS) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((Number(resendRec.firstAt) + RESEND_WINDOW_SECONDS * 1000 - nowMs) / 1000),
      );
      return jsonResponse(request, env, 429, {
        ok: false,
        error: 'resend-limit',
        retryAfter: retryAfterSeconds,
        retryAfterSeconds,
      });
    }

    // Cooldown 60 giây / email.
    const cdRaw = await kv.get(cooldownKey(email));
    if (cdRaw) {
      const elapsed = Math.floor((nowMs - Number(cdRaw)) / 1000);
      const retryAfter = Math.max(1, RESEND_COOLDOWN_SECONDS - elapsed);
      if (elapsed < RESEND_COOLDOWN_SECONDS) {
        return jsonResponse(request, env, 429, {
          ok: false,
          error: 'cooldown',
          retryAfter,
          retryAfterSeconds: retryAfter,
        });
      }
    }

    // Tối đa 5 mã / ngày / email.
    const dKey = dayKey(email, nowMs);
    const dayCount = Number((await kv.get(dKey)) || 0);
    if (dayCount >= MAX_CODES_PER_DAY) {
      return jsonResponse(request, env, 429, { ok: false, error: 'daily-limit' });
    }

    const code = generateCode();
    const record = {
      h: await hashCode(env.HMAC_SECRET, email, code),
      exp: nowMs + CODE_TTL_SECONDS * 1000,
      att: 0,
    };
    await kv.put(codeKey(email), JSON.stringify(record), { expirationTtl: CODE_TTL_SECONDS });
    try {
      await sendMailViaResend(env, email, code, fetchImpl);
    } catch (e) {
      // Gửi thư hỏng thì huỷ mã vừa lưu — người dùng gửi lại sẽ có mã mới sạch.
      await kv.delete(codeKey(email));
      return jsonResponse(request, env, 502, { ok: false, error: 'mail-send-failed' });
    }
    await kv.put(cooldownKey(email), String(nowMs), { expirationTtl: RESEND_COOLDOWN_SECONDS });
    await kv.put(dKey, String(dayCount + 1), { expirationTtl: 90_000 });
    await kv.put(iKey, String(ipCount + 1), { expirationTtl: 3_700 });
    // Cập nhật bộ đếm gửi lại: phiên mới → count 0; gửi lại → count + 1.
    const newResendRec = resendRec
      ? { count: Number(resendRec.count) + 1, firstAt: Number(resendRec.firstAt), lastAt: nowMs }
      : { count: 0, firstAt: nowMs, lastAt: nowMs };
    await kv.put(resendKey(email), JSON.stringify(newResendRec), {
      expirationTtl: RESEND_WINDOW_SECONDS,
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      ttlSeconds: CODE_TTL_SECONDS,
      resendsLeft: MAX_RESENDS - newResendRec.count,
    });
  });
}

export async function handleVerifyCode(request, env, nowMs = Date.now()) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  const code = String(body?.code ?? '').trim();
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-input' });
  }
  if (!env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const kv = env.OTP_KV;
  return withKeyLock(`otp:${email}`, async () => {
    const raw = await kv.get(codeKey(email));
    if (!raw) {
      return jsonResponse(request, env, 400, { ok: false, error: 'code-expired' });
    }
    let record;
    try {
      record = JSON.parse(raw);
    } catch {
      await kv.delete(codeKey(email));
      return jsonResponse(request, env, 400, { ok: false, error: 'code-expired' });
    }
    if (nowMs > record.exp) {
      await kv.delete(codeKey(email));
      return jsonResponse(request, env, 400, { ok: false, error: 'code-expired' });
    }
    const candidate = await hashCode(env.HMAC_SECRET, email, code);
    if (!timingSafeEqual(candidate, record.h)) {
      const att = (record.att || 0) + 1;
      if (att >= MAX_ATTEMPTS) {
        await kv.delete(codeKey(email));
        return jsonResponse(request, env, 400, { ok: false, error: 'too-many-attempts' });
      }
      const remainTtl = Math.max(60, Math.ceil((record.exp - nowMs) / 1000));
      await kv.put(codeKey(email), JSON.stringify({ ...record, att }), { expirationTtl: remainTtl });
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'wrong-code',
        attemptsLeft: MAX_ATTEMPTS - att,
      });
    }
    // Đúng mã: huỷ ngay (dùng 1 lần), xoá bộ đếm gửi lại, rồi cấp token.
    await kv.delete(codeKey(email));
    await kv.delete(resendKey(email));
    const token = await signVerifyToken(env.HMAC_SECRET, email, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      token,
      expiresInSeconds: TOKEN_TTL_SECONDS,
    });
  });
}

// ---------- Cloudflare Turnstile (chống bot cho form đăng ký) ----------

// App nhúng widget Turnstile → người dùng thao tác xong widget cho 1 token →
// app gửi token sang đây TRƯỚC khi tạo tài khoản. Worker gọi siteverify
// bằng TURNSTILE_SECRET_KEY (secret, chỉ nằm ở Worker) rồi trả ok hay không.
// Token Turnstile dùng 1 lần và hết hạn sau ~5 phút — kiểm ở phía Cloudflare.
export const TURNSTILE_SITEVERIFY_URL =
  'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function handleVerifyTurnstile(request, env, fetchImpl = fetch) {
  const body = await readJson(request);
  const token = String(body?.token ?? '').trim();
  if (!token) {
    return jsonResponse(request, env, 400, { ok: false, error: 'missing-token' });
  }
  if (!env.TURNSTILE_SECRET_KEY) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const form = new URLSearchParams();
  form.set('secret', env.TURNSTILE_SECRET_KEY);
  form.set('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  let result;
  try {
    const res = await fetchImpl(TURNSTILE_SITEVERIFY_URL, { method: 'POST', body: form });
    result = await res.json();
  } catch {
    return jsonResponse(request, env, 502, { ok: false, error: 'siteverify-failed' });
  }
  if (result && result.success === true) {
    return jsonResponse(request, env, 200, { ok: true });
  }
  return jsonResponse(request, env, 200, {
    ok: false,
    error: 'turnstile-rejected',
    errorCodes: (result && result['error-codes']) || [],
  });
}

// ---------- Shop API (Giai đoạn 4 — chống gian lận Xu / Giftcode phía Server) ----------

/**
 * Bảng giá gốc phía server đồng bộ 100% đủ 70/70 món với `src/services/shopCatalog.ts`
 * (không bao giờ tin giá client gửi lên).
 * currency: 'xu' (Xu học miễn phí) hoặc 'ngoc' (Ngọc / Study Pass).
 */
/**
 * Hệ số nâng giá Xu mục 7 (SPEC-CAU-CA-YUBAO.md):
 * <200 → ×5 · 200–1.000 → ×4 · 1.001–5.000 → ×3 · >5.000 → ×2,5 (làm tròn lên).
 * Riêng 2 ví dụ in đậm trong spec: xe-dap 1.500 → 6.000 · nha-tre 2.500 → 10.000.
 */
export function scaleShopXuPrice(oldPrice, itemId) {
  if (!Number.isFinite(oldPrice) || oldPrice <= 0) return 0;
  if (itemId === 'xe-dap') return 6000;
  if (itemId === 'nha-tre') return 10000;
  if (oldPrice < 200) return Math.ceil(oldPrice * 5);
  if (oldPrice <= 1000) return Math.ceil(oldPrice * 4);
  if (oldPrice <= 5000) return Math.ceil(oldPrice * 3);
  return Math.ceil(oldPrice * 2.5);
}

const RAW_SHOP_ITEM_CATALOG = {
  'bamboo-hat': { price: 50, currency: 'xu' },
  'sakura-bow': { price: 100, currency: 'xu' },
  'tea-beret': { price: 220, currency: 'xu' },
  'bunny-ears': { price: 280, currency: 'xu' },
  'chef-hat': { price: 340, currency: 'xu' },
  'explorer-cap': { price: 450, currency: 'xu' },
  'grad-cap': { price: 550, currency: 'xu' },
  'crown': { price: 3000, currency: 'xu', jadePrice: 60 },
  'red-scarf': { price: 90, currency: 'xu' },
  'peach-hoodie': { price: 260, currency: 'xu' },
  'mint-sweater': { price: 320, currency: 'xu' },
  'school-uniform': { price: 450, currency: 'xu' },
  'tang-suit': { price: 750, currency: 'xu' },
  'panda-hoodie': { price: 390, currency: 'xu' },
  'raincoat': { price: 460, currency: 'xu' },
  'red-tang-top': { price: 340, currency: 'xu' },
  'bamboo-cape': { price: 1900, currency: 'xu' },
  'heart-blush': { price: 110, currency: 'xu' },
  'round-scholar': { price: 240, currency: 'xu' },
  'star-glasses': { price: 350, currency: 'xu' },
  'cool-shades': { price: 1500, currency: 'xu' },
  'bamboo-shoot': { price: 45, currency: 'xu' },
  'boba-tea': { price: 160, currency: 'xu' },
  'lantern-pin': { price: 300, currency: 'xu' },
  'orange-backpack': { price: 400, currency: 'xu' },
  'paper-fan': { price: 560, currency: 'xu' },
  'music-notes': { price: 1700, currency: 'xu' },
  'bamboo-grove': { price: 190, currency: 'xu' },
  'boba-cafe': { price: 320, currency: 'xu' },
  'lantern-street': { price: 550, currency: 'xu' },
  'starry-night': { price: 2200, currency: 'xu' },
  'xe-dap': { price: 1500, currency: 'xu' },
  'xe-may': { price: 120, currency: 'jade' },
  'xe-hoi': { price: 260, currency: 'jade' },
  'xe-lua': { price: 380, currency: 'jade' },
  'nha-tre': { price: 2500, currency: 'xu' },
  'nha-co': { price: 180, currency: 'jade' },
  'biet-thu': { price: 450, currency: 'jade' },
  'lau-dai': { price: 900, currency: 'jade' },
  'thuyen-rong': { price: 220, currency: 'jade' },
  'khinh-khi-cau': { price: 320, currency: 'jade' },
  'tu-hop-vien': { price: 650, currency: 'jade' },
  'leu-mong-co': { price: 150, currency: 'jade' },
  'panda-earmuffs': { price: 180, currency: 'xu' },
  'tiger-hat': { price: 240, currency: 'xu' },
  'jade-hairpin': { price: 300, currency: 'xu' },
  'winter-fur-hat': { price: 320, currency: 'xu' },
  'dragon-headband': { price: 380, currency: 'xu' },
  'zhuangyuan-hat': { price: 650, currency: 'xu' },
  'plum-sticker': { price: 60, currency: 'xu' },
  'sleep-mask': { price: 130, currency: 'xu' },
  'opera-mask': { price: 620, currency: 'xu' },
  'pyjama-set': { price: 300, currency: 'xu' },
  'sport-set': { price: 360, currency: 'xu' },
  'kungfu-set': { price: 480, currency: 'xu' },
  'qipao-set': { price: 700, currency: 'xu' },
  'hanfu-set': { price: 850, currency: 'xu', jadePrice: 55 },
  'dragon-dance-set': { price: 2600, currency: 'xu', jadePrice: 70 },
  'tanghulu': { price: 100, currency: 'xu' },
  'rattle-drum': { price: 140, currency: 'xu' },
  'calligraphy-brush': { price: 220, currency: 'xu' },
  'paper-kite': { price: 340, currency: 'xu' },
  'oil-paper-umbrella': { price: 480, currency: 'xu' },
  'jade-flute': { price: 650, currency: 'xu' },
  'rattan-slippers': { price: 50, currency: 'xu' },
  'rain-boots': { price: 170, currency: 'xu' },
  'tiger-shoes': { price: 210, currency: 'xu' },
  'red-sneakers': { price: 230, currency: 'xu' },
  'kungfu-cloth-shoes': { price: 250, currency: 'xu' },
  'embroidered-shoes': { price: 290, currency: 'xu' },
  'west-lake-bg': { price: 480, currency: 'xu' },
  'great-wall-bg': { price: 750, currency: 'xu', jadePrice: 50 },
  'forbidden-city-bg': { price: 900, currency: 'xu', jadePrice: 60 },
  // Set Nguyệt Thần — 5 món 3D độc quyền Sổ Mùa / Pass Tháng (không bán lẻ bằng Xu)
  'moon-boots': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-glasses': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-staff': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-robe': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  'moon-crown': { price: 0, currency: 'pass', exclusive: 'monthly-pass' },
  // 7 tư thế tương tác 3D bán bằng Xu
  'pose-walk': { price: 120, currency: 'xu' },
  'pose-sit': { price: 160, currency: 'xu' },
  'pose-use-prop': { price: 190, currency: 'xu' },
  'pose-sleep': { price: 220, currency: 'xu' },
  'pose-photo': { price: 260, currency: 'xu' },
  'pose-dance': { price: 320, currency: 'xu' },
  'pose-kungfu': { price: 380, currency: 'xu' },
  'nha-cay': { price: 620, currency: 'jade' },
  'nha-may': { price: 780, currency: 'jade' },
  'nha-bang': { price: 240, currency: 'jade' },
  'xe-buyt': { price: 340, currency: 'jade' },
  // Đợt Tết 02/12 — 8 món mới
  'lion-dance-hat': { price: 560, currency: 'xu' },
  'tangerine-hat': { price: 260, currency: 'xu' },
  'peach-blossom-crown': { price: 420, currency: 'xu' },
  'couplet-headband': { price: 160, currency: 'xu' },
  'red-envelope': { price: 120, currency: 'xu' },
  'peach-branch': { price: 340, currency: 'xu' },
  'mini-lantern': { price: 280, currency: 'xu' },
  'red-embroidered-shoes': { price: 270, currency: 'xu' },
};

export const SHOP_ITEM_CATALOG = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW_SHOP_ITEM_CATALOG).map(([id, item]) => [
      id,
      item.currency === 'xu' && item.price > 0
        ? Object.freeze({ ...item, price: scaleShopXuPrice(item.price, id) })
        : Object.freeze({ ...item }),
    ]),
  ),
);

/** Gói nạp Ngọc & Sổ Mùa (Pass Tháng) — bảng giá gốc phía server cho PayOS/VietQR. */
export const BILLING_PRODUCTS = Object.freeze({
  'pass-monthly': {
    id: 'pass-monthly',
    kind: 'pass',
    name: 'So Mua Yubao 30 ngay',
    labelVi: 'Sổ Mùa / Pass Tháng (30 ngày)',
    amountVnd: 59000,
    bonusJade: 60,
    bonusLevels: 0,
    durationDays: 30,
  },
  'pass-vvip': {
    id: 'pass-vvip',
    kind: 'pass',
    name: 'So VVIP Yubao (+20 cap)',
    labelVi: 'Sổ VVIP Siêu Tốc (+20 Cấp Sổ Mùa)',
    amountVnd: 149000,
    bonusJade: 150,
    bonusLevels: 20,
    durationDays: 30,
  },
  'jade-60': {
    id: 'jade-60',
    kind: 'jade',
    name: 'Yubao 60 Ngoc',
    labelVi: 'Túi 60 Ngọc',
    amountVnd: 29000,
    jadeAmount: 60,
  },
  'jade-150': {
    id: 'jade-150',
    kind: 'jade',
    name: 'Yubao 150 Ngoc',
    labelVi: 'Rương 150 Ngọc',
    amountVnd: 59000,
    jadeAmount: 150,
  },
  'jade-360': {
    id: 'jade-360',
    kind: 'jade',
    name: 'Yubao 360 Ngoc',
    labelVi: 'Kho Báu 360 Ngọc',
    amountVnd: 129000,
    jadeAmount: 360,
  },
  'jade-800': {
    id: 'jade-800',
    kind: 'jade',
    name: 'Yubao 800 Ngoc',
    labelVi: 'Đại Tiệc 800 Ngọc',
    amountVnd: 249000,
    jadeAmount: 800,
  },
});

export const PASS_XP_PER_LEVEL = 80;

/** 40 mốc Sổ Mùa (Hàng trên: Miễn phí | Hàng dưới: Pass Tháng / Sổ VVIP — 5 món 3D Set Nguyệt Thần + 4 món đồ 3D thường). */
export const SEASON_PASS_TIERS = Object.freeze([
  { level: 1, free: { xu: 30 }, paid: { xu: 60, jade: 10 } },
  { level: 2, free: { xu: 30 }, paid: { xu: 65, jade: 10 } },
  { level: 3, free: { xu: 35 }, paid: { xu: 70, jade: 15 } },
  { level: 4, free: { xu: 35 }, paid: { xu: 75, jade: 15 } },
  { level: 5, free: { jade: 10 }, paid: { jade: 20, itemId: 'moon-boots' } },
  { level: 6, free: { xu: 40 }, paid: { xu: 80, jade: 15 } },
  { level: 7, free: { xu: 40 }, paid: { xu: 85, jade: 15 } },
  { level: 8, free: { freezes: 1 }, paid: { xu: 90, freezes: 1 } },
  { level: 9, free: { xu: 45 }, paid: { xu: 95, jade: 15 } },
  { level: 10, free: { jade: 10 }, paid: { xu: 80, itemId: 'boba-tea' } },
  { level: 11, free: { xu: 45 }, paid: { xu: 100, jade: 15 } },
  { level: 12, free: { xu: 50 }, paid: { xu: 100, jade: 20 } },
  { level: 13, free: { xu: 50 }, paid: { xu: 110, jade: 15 } },
  { level: 14, free: { xu: 55 }, paid: { xu: 110, freezes: 1 } },
  { level: 15, free: { jade: 10 }, paid: { jade: 25, itemId: 'moon-glasses' } },
  { level: 16, free: { xu: 55 }, paid: { xu: 120, jade: 15 } },
  { level: 17, free: { xu: 60 }, paid: { xu: 120, jade: 20 } },
  { level: 18, free: { xu: 60 }, paid: { xu: 130, jade: 15 } },
  { level: 19, free: { xu: 65 }, paid: { xu: 130, jade: 20 } },
  { level: 20, free: { jade: 10 }, paid: { xu: 100, itemId: 'red-sneakers' } },
  { level: 21, free: { xu: 65 }, paid: { xu: 140, jade: 20 } },
  { level: 22, free: { freezes: 1 }, paid: { xu: 140, freezes: 1 } },
  { level: 23, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 24, free: { xu: 70 }, paid: { xu: 150, jade: 20 } },
  { level: 25, free: { jade: 15 }, paid: { jade: 25, itemId: 'moon-staff' } },
  { level: 26, free: { xu: 75 }, paid: { xu: 160, jade: 20 } },
  { level: 27, free: { xu: 75 }, paid: { xu: 160, jade: 25 } },
  { level: 28, free: { xu: 80 }, paid: { xu: 170, jade: 20 } },
  { level: 29, free: { xu: 80 }, paid: { xu: 170, freezes: 1 } },
  { level: 30, free: { jade: 15 }, paid: { xu: 120, itemId: 'bamboo-hat' } },
  { level: 31, free: { xu: 85 }, paid: { xu: 180, jade: 25 } },
  { level: 32, free: { xu: 85 }, paid: { xu: 180, jade: 25 } },
  { level: 33, free: { xu: 90 }, paid: { xu: 190, jade: 25 } },
  { level: 34, free: { freezes: 1 }, paid: { xu: 190, freezes: 1 } },
  { level: 35, free: { jade: 15 }, paid: { jade: 30, itemId: 'moon-robe' } },
  { level: 36, free: { xu: 95 }, paid: { xu: 200, jade: 25 } },
  { level: 37, free: { xu: 95 }, paid: { xu: 210, jade: 25 } },
  { level: 38, free: { xu: 100 }, paid: { xu: 150, itemId: 'xe-may' } },
  { level: 39, free: { xu: 110 }, paid: { xu: 240, jade: 30 } },
  { level: 40, free: { xu: 150, jade: 20 }, paid: { xu: 300, jade: 40, itemId: 'moon-crown' } },
]);

/** 15 mốc VIP (tích từ nạp tiền 1.000đ = 1 EXP VIP — áp dụng cho cả mua Ngọc, Pass Tháng & Sổ VVIP — hoặc đủ số Ngọc tương ứng). */
export const VIP_TIERS = Object.freeze([
  { level: 1, minExp: 29, xuBonusPct: 5, reward: { xu: 120, jade: 10, freezes: 0 } },
  { level: 2, minExp: 59, xuBonusPct: 10, reward: { xu: 200, jade: 20, freezes: 1 } },
  { level: 3, minExp: 150, xuBonusPct: 15, reward: { xu: 300, jade: 35, freezes: 1 } },
  { level: 4, minExp: 300, xuBonusPct: 20, reward: { xu: 450, jade: 55, freezes: 2 } },
  { level: 5, minExp: 500, xuBonusPct: 25, reward: { xu: 650, jade: 80, freezes: 2 } },
  { level: 6, minExp: 800, xuBonusPct: 30, reward: { xu: 900, jade: 110, freezes: 3 } },
  { level: 7, minExp: 1200, xuBonusPct: 35, reward: { xu: 1200, jade: 150, freezes: 3 } },
  { level: 8, minExp: 1800, xuBonusPct: 40, reward: { xu: 1500, jade: 200, freezes: 4 } },
  { level: 9, minExp: 2500, xuBonusPct: 45, reward: { xu: 1900, jade: 260, freezes: 4 } },
  { level: 10, minExp: 3500, xuBonusPct: 50, reward: { xu: 2400, jade: 330, freezes: 5 } },
  { level: 11, minExp: 5000, xuBonusPct: 55, reward: { xu: 3000, jade: 420, freezes: 5 } },
  { level: 12, minExp: 7000, xuBonusPct: 60, reward: { xu: 3800, jade: 520, freezes: 6 } },
  { level: 13, minExp: 10000, xuBonusPct: 65, reward: { xu: 4800, jade: 650, freezes: 7 } },
  { level: 14, minExp: 15000, xuBonusPct: 72, reward: { xu: 6000, jade: 850, freezes: 8 } },
  { level: 15, minExp: 22000, xuBonusPct: 80, reward: { xu: 8000, jade: 1200, freezes: 10 } },
]);

export function computeEffectiveVipExp(wallet) {
  if (!wallet || typeof wallet !== 'object') return 0;
  const storedExp = Math.max(0, Math.floor(Number(wallet.vipExp) || 0));
  const hasSplit = wallet.jadePaid !== undefined || wallet.jadeLocked !== undefined;
  const vipEligibleJade = hasSplit
    ? Math.max(0, Math.floor(Number(wallet.jadePaid) || 0))
    : Math.max(
        0,
        Math.floor(Number(wallet.jadeCoins) || 0) - Math.floor(Number(wallet.freeJadeCoins) || 0),
      );
  const paidOrdersExp = Array.isArray(wallet.orders)
    ? wallet.orders.reduce((sum, o) => {
        if (o && o.status === 'paid') {
          return sum + Math.max(0, Math.floor(Number(o.amountVnd || 0) / 1000));
        }
        return sum;
      }, 0)
    : 0;
  return Math.max(storedExp, paidOrdersExp, vipEligibleJade);
}

export function computeVipLevelFromExp(effectiveExp) {
  const exp = Math.max(0, Math.floor(Number(effectiveExp) || 0));
  let level = 0;
  for (const tier of VIP_TIERS) {
    if (exp >= tier.minExp) level = tier.level;
  }
  return level;
}

/**
 * Bảng giá Ngọc (trừ trực tiếp từ sổ cái KV trên server).
 * 14 món xe/nhà: giá Ngọc CHÍNH THỨC theo bảng giá 02/12/2026 (khớp 19/19 mục với shopCatalog.ts).
 * 5 món Xu cuối bảng: giá MỞ NHANH bằng Ngọc (mục 3 của bảng giá).
 * Phải khớp 100% với catalog phía app — lệch một số là mua lỗi.
 */
export const JADE_SHOP_PRICES = Object.freeze({
  'xe-may': 120,
  'leu-mong-co': 150,
  'nha-co': 180,
  'thuyen-rong': 220,
  'nha-bang': 240,
  'xe-hoi': 260,
  'khinh-khi-cau': 320,
  'xe-buyt': 340,
  'xe-lua': 380,
  'biet-thu': 450,
  'nha-cay': 620,
  'tu-hop-vien': 650,
  'nha-may': 780,
  'lau-dai': 900,
  'crown': 60,
  'hanfu-set': 55,
  'dragon-dance-set': 70,
  'great-wall-bg': 50,
  'forbidden-city-bg': 60,
});

/**
 * Món LIMITED — chỉ mở bán theo sự kiện. Cờ mở bán do Worker giữ trong
 * biến LIMITED_OPEN_JSON (vd {"lau-dai":true}); mặc định ĐÓNG hết,
 * cấu hình lỗi cũng đóng (fail-closed). Đồ đã sở hữu không bị ảnh hưởng.
 */
export const LIMITED_ITEMS = Object.freeze([
  'lau-dai',
  'thuyen-rong',
  'xe-lua',
  'dragon-dance-set',
  'starry-night',
  'forbidden-city-bg',
]);

export function limitedOpenMap(env) {
  const open = {};
  for (const id of LIMITED_ITEMS) open[id] = false;
  if (env && env.LIMITED_OPEN_JSON) {
    try {
      const parsed = JSON.parse(env.LIMITED_OPEN_JSON);
      if (parsed && typeof parsed === 'object') {
        for (const id of LIMITED_ITEMS) {
          if (parsed[id] === true) open[id] = true;
        }
      }
    } catch {
      // cấu hình lỗi → giữ đóng hết
    }
  }
  return open;
}

export function isLimitedClosed(env, itemId) {
  if (!LIMITED_ITEMS.includes(itemId)) return false;
  return limitedOpenMap(env)[itemId] !== true;
}

/**
 * Quy tắc Ngọc Khóa OK (SPEC-CAU-CA-YUBAO.md mục 7):
 * - Được dùng Ngọc Khóa: vật phẩm tiêu hao câu cá (Mồi Vàng), Cần Titan (45 Ngọc),
 *   sửa cần Ngọc (40% giá), và các món Ngọc KHÔNG LIMITED có giá ≤ 150 Ngọc.
 * - KHÔNG được dùng Ngọc Khóa: món LIMITED, món Ngọc > 150, Cần Vân Rồng (120),
 *   Cần Kỳ Lân (300), xe/nhà Ngọc cao cấp > 150.
 */
export function isLockedJadeAllowed(itemId) {
  if (itemId === 'fishing-bait-gold' || itemId === 'fishing-rod-6') return true;
  if (itemId === 'fishing-rod-7' || itemId === 'fishing-rod-8') return false;
  if (typeof itemId === 'string' && itemId.startsWith('fishing-repair-')) return true;
  if (LIMITED_ITEMS.includes(itemId)) return false;
  const cost = hasOwn(JADE_SHOP_PRICES, itemId) ? JADE_SHOP_PRICES[itemId] : undefined;
  return typeof cost === 'number' && cost > 0 && cost <= 150;
}

const DEFAULT_GIFT_CODES = Object.freeze({
  LEARNFOREVER: { rewardXu: 1000, rewardItems: [] },
  DAYBYDAY: { rewardXu: 500, rewardItems: [] },
  YUBAO2026: { rewardXu: 120, rewardItems: [] },
  NIHAOBAO: { rewardXu: 80, rewardItems: ['boba-tea'] },
});

function loadGiftCodes(env) {
  if (env && env.SHOP_GIFT_CODES_JSON) {
    try {
      const parsed = JSON.parse(env.SHOP_GIFT_CODES_JSON);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // fallback về bảng mặc định nếu JSON cấu hình lỗi
    }
  }
  return DEFAULT_GIFT_CODES;
}

export async function signShopReceipt(secret, payloadObj) {
  const payload = b64urlEncode(JSON.stringify(payloadObj));
  const sigHex = await hmacHex(secret, `shop:${payload}`);
  return `${payload}.${sigHex}`;
}

export async function verifyShopReceipt(secret, receipt) {
  if (typeof receipt !== 'string' || !receipt.includes('.')) return null;
  const [payload, sigHex] = receipt.split('.');
  if (!payload || !sigHex) return null;
  const expected = await hmacHex(secret, `shop:${payload}`);
  if (!timingSafeEqual(sigHex, expected)) return null;
  try {
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function b64urlToBytes(segment) {
  const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (norm.length % 4)) % 4;
  const bin = atob(norm + '='.repeat(pad));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlToJson(segment) {
  try {
    const text = new TextDecoder().decode(b64urlToBytes(segment));
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function resetFirebaseJwksCacheForTests() {
  cachedJwks = null;
}

async function fetchFirebaseJwks(nowMs, fetchImpl, forceRefresh = false) {
  if (!forceRefresh && cachedJwks && nowMs < cachedJwks.expiresAtMs) {
    return cachedJwks.keys;
  }
  const res = await fetchImpl(FIREBASE_JWKS_URL);
  if (!res || !res.ok) return null;
  const data = await res.json();
  if (!data || !Array.isArray(data.keys)) return null;
  const cc = typeof res.headers?.get === 'function' ? res.headers.get('Cache-Control') || '' : '';
  const m = /max-age=(\d+)/i.exec(cc);
  const maxAgeSec = m ? Math.max(60, Math.min(86400, Number(m[1]))) : 3600;
  cachedJwks = { keys: data.keys, fetchedAtMs: nowMs, expiresAtMs: nowMs + maxAgeSec * 1000 };
  return data.keys;
}

/**
 * Xác thực Firebase ID Token (RS256) bằng public JWK của Google qua Web Crypto.
 * Trả `{ uid, email }` nếu chữ ký, `aud`, `iss`, `exp`, `iat`, `sub` đều hợp lệ; ngược lại trả `null`.
 */
export async function verifyFirebaseIdToken(
  token,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const header = b64urlToJson(headerB64);
  const payload = b64urlToJson(payloadB64);
  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;

  const projectId = String((env && env.FIREBASE_PROJECT_ID) || DEFAULT_FIREBASE_PROJECT_ID).trim();
  const nowSec = Math.floor(nowMs / 1000);
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) return null;

  let keys = await fetchFirebaseJwks(nowMs, fetchImpl, false);
  let jwk = keys ? keys.find((k) => k && k.kid === header.kid) : null;
  if (!jwk && (!cachedJwks || nowMs - cachedJwks.fetchedAtMs >= 60_000)) {
    keys = await fetchFirebaseJwks(nowMs, fetchImpl, true);
    jwk = keys ? keys.find((k) => k && k.kid === header.kid) : null;
  }
  if (!jwk) return null;

  try {
    const pubKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = b64urlToBytes(sigB64);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pubKey, sigBytes, signingInput);
    if (!valid) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
    };
  } catch {
    return null;
  }
}

async function authenticateShopCaller(request, env, nowMs, fetchImpl) {
  const authHeader = request.headers.get('Authorization') || '';
  const m = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!m) return null;
  const idToken = m[1].trim();
  const verified = await verifyFirebaseIdToken(idToken, env, nowMs, fetchImpl);
  if (!verified) return null;
  return { ...verified, idToken };
}

async function appendShopReceiptKv(kv, uid, entry) {
  const key = `shop:receipts:${uid}`;
  let list = [];
  try {
    const raw = await kv.get(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    }
  } catch {
    list = [];
  }
  list.push(entry);
  if (list.length > 100) list = list.slice(-100);
  await kv.put(key, JSON.stringify(list));
}

/**
 * Xác thực giao dịch mua vật phẩm bằng Xu:
 * - Bắt buộc Firebase ID Token (RS256) qua `Authorization: Bearer <token>`; uid lấy từ `payload.sub`.
 * - Chặn giả danh uid, đối chiếu đủ 70/70 giá gốc, khóa chống mua lặp và lưu biên lai HMAC trong `OTP_KV`.
 * - Lưu ý kiến trúc: Xu học miễn phí vẫn tính offline-first tại trình duyệt; với tiền nạp thật
 *   (Ngọc / Study Pass) về sau, số dư sẽ chỉ cộng từ webhook thanh toán trên server chứ không nhận từ client.
 */
export async function handleShopValidatePurchase(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.HMAC_SECRET || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const uid = caller.uid;
  const body = await readJson(request);
  const itemId = String(body?.itemId ?? '').trim();

  const spec = hasOwn(SHOP_ITEM_CATALOG, itemId) ? SHOP_ITEM_CATALOG[itemId] : null;
  if (!spec) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-item' });
  }
  if (spec.currency !== 'xu') {
    return jsonResponse(request, env, 400, { ok: false, error: 'not-xu-purchasable', currency: spec.currency });
  }
  if (isLimitedClosed(env, itemId)) {
    return jsonResponse(request, env, 403, { ok: false, error: 'limited-closed', itemId });
  }

  const lockKey = `shop:own:${uid}:${itemId}`;
  return withKeyLock(`wallet:${uid}`, async () => {
    const ymdh = utcYmdh(nowMs);
    const rateKey = `shop:buyrate:${uid}:${ymdh}`;
    const buyCount = Number((await env.OTP_KV.get(rateKey)) || 0);
    if (buyCount >= MAX_SHOP_PURCHASES_PER_USER_HOUR) {
      return jsonResponse(request, env, 429, { ok: false, error: 'purchase-rate-limit' });
    }
    if (await env.OTP_KV.get(lockKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-owned' });
    }

    // Làn 1.3 (N-003): Sổ cái Xu phía server — TUYỆT ĐỐI không tin `body.balance` từ client khai.
    const wallet = await loadBillingWallet(env.OTP_KV, uid, nowMs);
    if (wallet.xuCoins < spec.price) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'insufficient-funds',
        required: spec.price,
        balance: wallet.xuCoins,
        currency: spec.currency,
      });
    }

    wallet.xuCoins -= spec.price;
    const nextBalance = wallet.xuCoins;
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'purchase',
      uid,
      itemId,
      cost: spec.price,
      currency: spec.currency,
      nextBalance,
      iat: issuedAt,
    });

    await saveBillingWallet(env.OTP_KV, uid, wallet, nowMs);
    await env.OTP_KV.put(lockKey, JSON.stringify({ itemId, cost: spec.price, iat: issuedAt, receipt }));
    await env.OTP_KV.put(rateKey, String(buyCount + 1), { expirationTtl: 3700 });
    await appendShopReceiptKv(env.OTP_KV, uid, {
      kind: 'purchase',
      itemId,
      cost: spec.price,
      currency: spec.currency,
      iat: issuedAt,
      receipt,
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      itemId,
      cost: spec.price,
      currency: spec.currency,
      nextBalance,
      wallet,
      receipt,
    });
  });
}

/**
 * Đổi mã quà tặng chính chủ: bắt buộc Firebase ID Token (RS256), giới hạn tốc độ chống dò mã,
 * khóa chống nhập trùng theo uid thật trên `OTP_KV`, cộng Ngọc thật vào ví KV (nếu có)
 * và lưu biên lai HMAC trực tiếp trong `OTP_KV`.
 */
export async function handleShopRedeemGift(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.HMAC_SECRET || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const uid = caller.uid;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const ymdh = utcYmdh(nowMs);
  const uidRateKey = `shop:giftrate:u:${uid}:${ymdh}`;
  const ipRateKey = `shop:giftrate:ip:${ip}:${ymdh}`;
  const [uidAttempts, ipAttempts] = await Promise.all([
    env.OTP_KV.get(uidRateKey),
    env.OTP_KV.get(ipRateKey),
  ]);
  const uidCount = Number(uidAttempts || 0);
  const ipCount = Number(ipAttempts || 0);
  if (uidCount >= MAX_GIFT_ATTEMPTS_PER_USER_HOUR || ipCount >= MAX_GIFT_ATTEMPTS_PER_IP_HOUR) {
    return jsonResponse(request, env, 429, { ok: false, error: 'gift-rate-limit' });
  }

  const body = await readJson(request);
  const code = String(body?.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

  if (!code || code.length < 3 || code.length > 32) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-code' });
  }

  // Ghi nhận lượt thử TRƯỚC khi kiểm tra mã để chặn dò brute-force mã bí mật.
  await Promise.all([
    env.OTP_KV.put(uidRateKey, String(uidCount + 1), { expirationTtl: 3700 }),
    env.OTP_KV.put(ipRateKey, String(ipCount + 1), { expirationTtl: 3700 }),
  ]);

  const catalog = loadGiftCodes(env);
  const gift = hasOwn(catalog, code) ? catalog[code] : null;
  if (!gift) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-code' });
  }

  const redeemKey = `w2:shop:gift:${uid}:${code}`;
  const lockScope = gift.once === true ? `gift-once:${code}` : `wallet:${uid}`;

  return withKeyLock(lockScope, async () => {
    if (await env.OTP_KV.get(redeemKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-redeemed' });
    }

    // Mã dùng-một-lần-toàn-cục (gift.once): claim key riêng trên KV trước khi
    // phát biên lai — tài khoản đầu tiên đổi thành công là khoá mã vĩnh viễn.
    let onceKey = null;
    if (gift.once === true) {
      onceKey = `shop:gift-once:${code}`;
      if (await env.OTP_KV.get(onceKey)) {
        return jsonResponse(request, env, 409, { ok: false, error: 'already-redeemed' });
      }
    }

    const rewardXu = Math.max(0, Math.floor(Number(gift.rewardXu || 0)));
    const rewardJade = Math.max(0, Math.floor(Number(gift.rewardJade || 0)));
    const rewardItems = Array.isArray(gift.rewardItems) ? gift.rewardItems : [];
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'gift',
      uid,
      code,
      rewardXu,
      rewardJade,
      rewardItems,
      iat: issuedAt,
    });

    if (onceKey) {
      await env.OTP_KV.put(onceKey, JSON.stringify({ code, uid, iat: issuedAt }));
    }

    await env.OTP_KV.put(redeemKey, JSON.stringify({ code, rewardXu, rewardJade, iat: issuedAt, receipt }));

    // Nếu mã có Ngọc -> cộng thẳng vào phần Ngọc Khóa (`jadeLocked`) trên ví KV
    // để không tự kích hoạt leo VIP không nạp tiền.
    let wallet = undefined;
    if (rewardJade > 0) {
      const creditWallet = async () => {
        const w = await loadBillingWallet(env.OTP_KV, uid, nowMs);
        w.jadeLocked += rewardJade;
        w.jadeCoins = w.jadePaid + w.jadeLocked;
        w.freeJadeCoins = w.jadeLocked;
        return saveBillingWallet(env.OTP_KV, uid, w, nowMs);
      };
      wallet = lockScope === `wallet:${uid}` ? await creditWallet() : await withKeyLock(`wallet:${uid}`, creditWallet);
    }

    // Ghi nhận sở hữu phía server cho các món đồ tặng kèm để tránh mua trùng sau này.
    for (const itemId of rewardItems) {
      if (typeof itemId === 'string' && hasOwn(SHOP_ITEM_CATALOG, itemId)) {
        const ownKey = `shop:own:${uid}:${itemId}`;
        if (!(await env.OTP_KV.get(ownKey))) {
          await env.OTP_KV.put(ownKey, JSON.stringify({ itemId, source: 'gift', code, iat: issuedAt, receipt }));
        }
      }
    }

    await appendShopReceiptKv(env.OTP_KV, uid, {
      kind: 'gift',
      code,
      rewardXu,
      rewardJade,
      rewardItems,
      iat: issuedAt,
      receipt,
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      code,
      rewardXu,
      rewardJade,
      rewardItems,
      ...(wallet ? { wallet } : {}),
      receipt,
    });
  });
}

/** Đọc lại danh sách biên lai đã ký HMAC của chính người gọi từ `OTP_KV`. */
export async function handleShopGetReceipts(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  let receipts = [];
  try {
    const raw = await env.OTP_KV.get(`shop:receipts:${caller.uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) receipts = parsed;
    }
  } catch {
    receipts = [];
  }
  return jsonResponse(request, env, 200, {
    ok: true,
    uid: caller.uid,
    receipts,
  });
}

// ---------- Billing, Ngọc, Sổ Mùa (Pass Tháng) & PayOS/VietQR ----------

const VN_OFFSET_MS = 7 * 3600 * 1000;

export function getSeasonIdVn(nowMs = Date.now()) {
  const d = new Date(nowMs + VN_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getYmdVn(nowMs = Date.now()) {
  const d = new Date(nowMs + VN_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultWallet(nowMs = Date.now()) {
  return {
    xuCoins: 0,
    jadePaid: 0,
    jadeLocked: 0,
    jadeCoins: 0,
    freeJadeCoins: 0,
    vipExp: 0,
    claimedVipLevels: [],
    studyPassUntil: null,
    passSeasons: {},
    claimedFree: {},
    claimedPaid: {},
    checkinDates: [],
    passBonusXp: {},
    passEarnedXp: {},
    passDailyXp: {},
    orders: [],
    updatedAt: Math.floor(nowMs / 1000),
  };
}

function normalizeWalletJadeFields(parsed) {
  const hasSplit = parsed.jadePaid !== undefined || parsed.jadeLocked !== undefined;
  let jadePaid = 0;
  let jadeLocked = 0;
  if (hasSplit) {
    jadePaid = Math.max(0, Math.floor(Number(parsed.jadePaid) || 0));
    jadeLocked = Math.max(0, Math.floor(Number(parsed.jadeLocked) || 0));
  } else {
    const legacyTotal = Math.max(0, Math.floor(Number(parsed.jadeCoins) || 0));
    const legacyFree = Math.min(legacyTotal, Math.max(0, Math.floor(Number(parsed.freeJadeCoins) || 0)));
    jadeLocked = legacyFree;
    jadePaid = Math.max(0, legacyTotal - legacyFree);
  }
  return {
    jadePaid,
    jadeLocked,
    jadeCoins: jadePaid + jadeLocked,
    freeJadeCoins: jadeLocked,
  };
}

async function loadBillingWallet(kv, uid, nowMs = Date.now()) {
  try {
    const raw = await kv.get(`w2:billing:wallet:${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const jadeFields = normalizeWalletJadeFields(parsed);
        return {
          ...defaultWallet(nowMs),
          ...parsed,
          ...jadeFields,
          xuCoins: Math.max(0, Math.floor(Number(parsed.xuCoins) || 0)),
          vipExp: Math.max(0, Math.floor(Number(parsed.vipExp) || 0)),
          claimedVipLevels: Array.isArray(parsed.claimedVipLevels)
            ? parsed.claimedVipLevels.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1)
            : [],
          passSeasons: parsed.passSeasons && typeof parsed.passSeasons === 'object' ? parsed.passSeasons : {},
          claimedFree: parsed.claimedFree && typeof parsed.claimedFree === 'object' ? parsed.claimedFree : {},
          claimedPaid: parsed.claimedPaid && typeof parsed.claimedPaid === 'object' ? parsed.claimedPaid : {},
          checkinDates: Array.isArray(parsed.checkinDates) ? parsed.checkinDates : [],
          passBonusXp: parsed.passBonusXp && typeof parsed.passBonusXp === 'object' ? parsed.passBonusXp : {},
          passEarnedXp: parsed.passEarnedXp && typeof parsed.passEarnedXp === 'object' ? parsed.passEarnedXp : {},
          passDailyXp: parsed.passDailyXp && typeof parsed.passDailyXp === 'object' ? parsed.passDailyXp : {},
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        };
      }
    }
  } catch {
    // ignore corrupt wallet json
  }
  return defaultWallet(nowMs);
}

async function saveBillingWallet(kv, uid, wallet, nowMs = Date.now()) {
  const allOrders = Array.isArray(wallet.orders) ? wallet.orders : [];
  // Ưu tiên giữ lịch sử đơn đã thanh toán (tối đa 25 đơn), phần còn lại là đơn chờ gần nhất (tổng <= 30)
  // để spam tạo đơn chờ không bao giờ đẩy mất biên lai đã nạp tiền thật.
  const paidOrders = allOrders.filter((o) => o && o.status === 'paid').slice(-25);
  const otherOrders = allOrders.filter((o) => o && o.status !== 'paid').slice(-(30 - paidOrders.length));
  const keptOrders = [...paidOrders, ...otherOrders].sort(
    (a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0),
  );
  const jadeFields = normalizeWalletJadeFields(wallet);
  const next = {
    ...wallet,
    ...jadeFields,
    xuCoins: Math.max(0, Math.floor(Number(wallet.xuCoins) || 0)),
    vipExp: Math.max(0, Math.floor(Number(wallet.vipExp) || 0)),
    claimedVipLevels: Array.from(new Set((wallet.claimedVipLevels || []).map((n) => Number(n))))
      .filter((n) => Number.isInteger(n) && n >= 1)
      .sort((a, b) => a - b),
    checkinDates: (wallet.checkinDates || []).slice(-60),
    orders: keptOrders,
    updatedAt: Math.floor(nowMs / 1000),
  };
  await kv.put(`w2:billing:wallet:${uid}`, JSON.stringify(next));
  return next;
}

function isPassActiveForSeason(wallet, seasonId, nowMs) {
  if (wallet.passSeasons && wallet.passSeasons[seasonId]) return true;
  if (wallet.studyPassUntil) {
    const exp = Date.parse(wallet.studyPassUntil);
    if (Number.isFinite(exp) && exp > nowMs) return true;
  }
  return false;
}

function normalizePayOsValue(val) {
  if (val === null || val === undefined || val === 'null' || val === 'undefined') return '';
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === 'object') {
    const sorted = {};
    for (const k of Object.keys(val).sort()) sorted[k] = val[k];
    return JSON.stringify(sorted);
  }
  return String(val);
}

/** Ký dữ liệu theo chuẩn PayOS v2 (sắp xếp key tăng dần, ghép `k=v&...`, HMAC-SHA256 hex). */
export async function signPayOsData(checksumKey, dataObj) {
  const keys = Object.keys(dataObj || {}).sort();
  const canonical = keys.map((k) => `${k}=${normalizePayOsValue(dataObj[k])}`).join('&');
  return hmacHex(checksumKey, canonical);
}

export async function verifyPayOsWebhookSignature(checksumKey, payload) {
  if (!checksumKey || !payload || typeof payload !== 'object') return false;
  const sig = String(payload.signature ?? '').trim().toLowerCase();
  if (!sig || !payload.data || typeof payload.data !== 'object') return false;
  const expected = await signPayOsData(checksumKey, payload.data);
  return timingSafeEqual(sig, expected);
}

const DEFAULT_BANK_RECEIVER = Object.freeze({
  bin: '970422',
  bankName: 'MB Bank',
  accountNumber: '0866688454',
  accountName: 'HO MINH TAM',
});

function getBankReceiver(env) {
  return {
    bin: String(env?.BANK_BIN || DEFAULT_BANK_RECEIVER.bin).trim(),
    bankName: String(env?.BANK_NAME || DEFAULT_BANK_RECEIVER.bankName).trim(),
    accountNumber: String(env?.BANK_ACCOUNT_NO || DEFAULT_BANK_RECEIVER.accountNumber).trim(),
    accountName: String(env?.BANK_ACCOUNT_NAME || DEFAULT_BANK_RECEIVER.accountName).trim(),
  };
}

function generateOrderCode(nowMs) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const rand = (buf[0] % 900) + 100;
  // PayOS orderCode là số nguyên dương <= 9007199254740991
  return Math.floor(nowMs / 1000) * 1000 + rand;
}

/** Sinh mã nội dung chuyển khoản duy nhất (vd: YUBAO847291) an toàn với mọi ngân hàng & app MoMo quét VietQR. */
export function generateTransferCode() {
  return `YUBAO${generateCode()}`;
}

/** Tách mã giao dịch YUBAOxxxxxx từ nội dung chuyển khoản trả về bởi webhook chính thức. */
export function extractTransferCode(rawText) {
  if (typeof rawText !== 'string' || !rawText) return null;
  const m = /\bYUBAO[\s_-]*(\d{6})\b/i.exec(rawText);
  return m ? `YUBAO${m[1]}` : null;
}

function extractAuthTokenFromHeaders(request, headerNames) {
  for (const name of headerNames) {
    const raw = request.headers.get(name);
    if (!raw) continue;
    const trimmed = raw.trim();
    const m = /^(?:Bearer|Apikey|ApiKey|Token)\s+(.+)$/i.exec(trimmed);
    return (m ? m[1] : trimmed).trim();
  }
  return '';
}

/**
 * Chốt đơn thanh toán hợp lệ trên sổ cái `OTP_KV` (dùng chung cho PayOS, SePay & Admin confirm).
 * Đảm bảo khóa chống cộng trùng (`billing:paid:<orderCode>`), cộng Ngọc / bật Sổ Mùa và ký biên lai HMAC.
 */
async function fulfillBillingOrder({
  env,
  order,
  paidAmount,
  provider,
  externalRef = null,
  nowMs = Date.now(),
  allowCancelled = false,
}) {
  const orderCode = String(order.orderCode);
  return withKeyLock(`order:${orderCode}`, () =>
    withKeyLock(`wallet:${order.uid}`, async () => {
      const paidLockKey = `billing:paid:${orderCode}`;
      if (await env.OTP_KV.get(paidLockKey)) {
        return { status: 200, body: { ok: true, duplicate: true, orderCode: Number(orderCode) } };
      }
      if (order.status === 'cancelled' && !allowCancelled) {
        // Lưu vết kiểm toán khi tiền thật đã vào tài khoản nhưng khách lỡ bấm huỷ đơn trước đó
        // để admin tra cứu và chốt lại thủ công qua /billing/admin/confirm-order.
        await env.OTP_KV.put(
          `billing:orphan:${orderCode}`,
          JSON.stringify({
            orderCode: Number(orderCode),
            transferCode: order.transferCode || null,
            uid: order.uid,
            productId: order.productId,
            paidAmount,
            provider,
            externalRef,
            receivedAt: Math.floor(nowMs / 1000),
          }),
          { expirationTtl: 86400 * 90 },
        );
        return {
          status: 200,
          body: {
            ok: true,
            ignored: true,
            reason: 'order-cancelled',
            loggedOrphan: true,
            orderCode: Number(orderCode),
          },
        };
      }

      const product = hasOwn(BILLING_PRODUCTS, order.productId) ? BILLING_PRODUCTS[order.productId] : null;
      if (!product) {
        return { status: 400, body: { ok: false, error: 'unknown-product' } };
      }
      if (paidAmount < product.amountVnd) {
        return {
          status: 400,
          body: { ok: false, error: 'amount-mismatch', required: product.amountVnd, received: paidAmount },
        };
      }

      const wallet = await loadBillingWallet(env.OTP_KV, order.uid, nowMs);
      const issuedAt = Math.floor(nowMs / 1000);
      let jadeAdded = 0;
      let passLevelsAdded = 0;
      const vipExpAdded = Math.max(1, Math.floor(paidAmount / 1000));

      if (product.kind === 'jade') {
        jadeAdded = product.jadeAmount;
        wallet.jadePaid += jadeAdded;
        wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      } else if (product.kind === 'pass') {
        jadeAdded = product.bonusJade || 0;
        wallet.jadePaid += jadeAdded;
        wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
        const baseExp = wallet.studyPassUntil ? Math.max(nowMs, Date.parse(wallet.studyPassUntil) || nowMs) : nowMs;
        wallet.studyPassUntil = new Date(baseExp + product.durationDays * 86400 * 1000).toISOString();
        const targetSeason = order.seasonId || getSeasonIdVn(nowMs);
        wallet.passSeasons[targetSeason] = true;
        passLevelsAdded = Math.max(0, Math.floor(Number(product.bonusLevels) || 0));
        if (passLevelsAdded > 0) {
          wallet.passBonusXp[targetSeason] =
            Number(wallet.passBonusXp[targetSeason] || 0) + passLevelsAdded * PASS_XP_PER_LEVEL;
        }
      }
      wallet.vipExp = Math.max(0, Math.floor(Number(wallet.vipExp) || 0)) + vipExpAdded;

      const receipt = await signShopReceipt(env.HMAC_SECRET, {
        kind: 'billing',
        uid: order.uid,
        orderCode: Number(orderCode),
        transferCode: order.transferCode || null,
        productId: product.id,
        amountVnd: paidAmount,
        jadeAdded,
        passLevelsAdded,
        vipExpAdded,
        provider,
        externalRef,
        iat: issuedAt,
      });

      order.status = 'paid';
      order.paidAt = issuedAt;
      order.provider = provider;
      order.externalRef = externalRef;
      order.receipt = receipt;
      await env.OTP_KV.put(
        paidLockKey,
        JSON.stringify({ orderCode, transferCode: order.transferCode || null, uid: order.uid, provider, iat: issuedAt, receipt }),
      );
      await env.OTP_KV.put(`billing:order:${orderCode}`, JSON.stringify(order));

      const idx = wallet.orders.findIndex((o) => String(o.orderCode) === orderCode);
      if (idx >= 0) {
        wallet.orders[idx] = { ...wallet.orders[idx], status: 'paid', paidAt: issuedAt, provider, receipt };
      } else {
        wallet.orders.push({
          orderCode: Number(orderCode),
          transferCode: order.transferCode || undefined,
          productId: product.id,
          labelVi: product.labelVi,
          amountVnd: paidAmount,
          status: 'paid',
          provider,
          createdAt: order.createdAt,
          paidAt: issuedAt,
          receipt,
        });
      }
      await saveBillingWallet(env.OTP_KV, order.uid, wallet, nowMs);
      await appendShopReceiptKv(env.OTP_KV, order.uid, {
        kind: 'billing',
        orderCode: Number(orderCode),
        transferCode: order.transferCode || null,
        productId: product.id,
        amountVnd: paidAmount,
        jadeAdded,
        provider,
        iat: issuedAt,
        receipt,
      });

      return {
        status: 200,
        body: {
          ok: true,
          orderCode: Number(orderCode),
          transferCode: order.transferCode || null,
          provider,
          jadeAdded,
          passLevelsAdded,
          vipExpAdded,
          vipExp: computeEffectiveVipExp(wallet),
          vipLevel: computeVipLevelFromExp(computeEffectiveVipExp(wallet)),
          receipt,
        },
      };
    }),
  );
}

/** Trả sổ cái Ngọc, trạng thái Pass Tháng, cấp VIP và lịch sử đơn hàng chính chủ từ KV. */
export async function handleBillingGetWallet(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const seasonId = getSeasonIdVn(nowMs);
  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  const effectiveVipExp = computeEffectiveVipExp(wallet);
  wallet.vipExp = Math.max(wallet.vipExp, effectiveVipExp);
  const payosEnabled = Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY);
  const sepayEnabled = Boolean(env.SEPAY_API_KEY);
  const activeGateway = payosEnabled ? 'payos' : sepayEnabled ? 'sepay' : null;
  return jsonResponse(request, env, 200, {
    ok: true,
    uid: caller.uid,
    seasonId,
    todayVn: getYmdVn(nowMs),
    payosEnabled,
    sepayEnabled,
    activeGateway,
    passActive: isPassActiveForSeason(wallet, seasonId, nowMs),
    vipExp: effectiveVipExp,
    vipLevel: computeVipLevelFromExp(effectiveVipExp),
    wallet,
  });
}

/**
 * Tạo đơn hàng VietQR chính thức cho MB Bank (qua PayOS hoặc SePay) kèm ID giao dịch duy nhất (`YUBAOxxxxxx`).
 * Chặn tạo đơn (503) nếu Worker chưa cấu hình nguồn đối soát chính thức (PayOS hoặc SePay)
 * để tránh người dùng chuyển khoản khi hệ thống chưa bật webhook tự động.
 */
export async function handleBillingCreateOrder(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const productId = String(body?.productId ?? '').trim();
  const product = hasOwn(BILLING_PRODUCTS, productId) ? BILLING_PRODUCTS[productId] : null;
  if (!product) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-product' });
  }

  // Chống spam tạo đơn làm cạn quota KV (1.000 ghi/ngày ở Free Tier) hoặc xả PayOS API.
  const dNow = new Date(nowMs);
  const ymdh = `${dNow.getUTCFullYear()}${String(dNow.getUTCMonth() + 1).padStart(2, '0')}${String(dNow.getUTCDate()).padStart(2, '0')}${String(dNow.getUTCHours()).padStart(2, '0')}`;
  const ordRateKey = `billing:ordrate:${caller.uid}:${ymdh}`;
  const ordCountHour = Number((await env.OTP_KV.get(ordRateKey)) || 0);
  if (ordCountHour >= MAX_ORDERS_PER_USER_HOUR) {
    return jsonResponse(request, env, 429, { ok: false, error: 'order-rate-limit' });
  }

  const payosEnabled = Boolean(env.PAYOS_CLIENT_ID && env.PAYOS_API_KEY && env.PAYOS_CHECKSUM_KEY);
  const sepayEnabled = Boolean(env.SEPAY_API_KEY);
  if (!payosEnabled && !sepayEnabled) {
    return jsonResponse(request, env, 503, {
      ok: false,
      error: 'payment-gateway-not-configured',
      product: { id: product.id, labelVi: product.labelVi, amountVnd: product.amountVnd },
    });
  }

  // Kiểm tra chống trùng orderCode & transferCode để 2 đơn tạo cùng lúc không bao giờ ghi đè nhau.
  let orderCode = 0;
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateOrderCode(nowMs);
    if (!(await env.OTP_KV.get(`billing:order:${candidate}`))) {
      orderCode = candidate;
      break;
    }
  }
  if (!orderCode) {
    return jsonResponse(request, env, 503, { ok: false, error: 'order-code-collision' });
  }

  let transferCode = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateTransferCode();
    if (!(await env.OTP_KV.get(`billing:code:${candidate}`))) {
      transferCode = candidate;
      break;
    }
  }
  if (!transferCode) {
    return jsonResponse(request, env, 503, { ok: false, error: 'transfer-code-collision' });
  }
  const seasonId = getSeasonIdVn(nowMs);
  const createdAt = Math.floor(nowMs / 1000);
  const expiresAt = createdAt + 15 * 60;
  const bank = getBankReceiver(env);

  let gateway = 'sepay';
  let qrCode = '';
  let checkoutUrl = '';
  let accountNumber = bank.accountNumber;
  let accountName = bank.accountName;
  let bin = bank.bin;
  const description = transferCode;

  if (payosEnabled) {
    const reqOrigin = request.headers.get('Origin') || '';
    const allowed = allowedOrigins(env);
    const origin = allowed.includes(reqOrigin) ? reqOrigin : (allowed[0] || 'https://yubao.online');
    const returnUrl = `${origin}/#/pass?paid=${orderCode}`;
    const cancelUrl = `${origin}/#/pass?cancel=${orderCode}`;

    const signature = await signPayOsData(env.PAYOS_CHECKSUM_KEY, {
      amount: product.amountVnd,
      cancelUrl,
      description,
      orderCode,
      returnUrl,
    });

    const payosPayload = {
      orderCode,
      amount: product.amountVnd,
      description,
      items: [{ name: product.name, quantity: 1, price: product.amountVnd }],
      returnUrl,
      cancelUrl,
      expiredAt: expiresAt,
      signature,
    };

    let payosRes;
    try {
      const res = await fetchImpl('https://api-merchant.payos.vn/v2/payment-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': env.PAYOS_CLIENT_ID,
          'x-api-key': env.PAYOS_API_KEY,
        },
        body: JSON.stringify(payosPayload),
      });
      payosRes = await res.json();
    } catch {
      return jsonResponse(request, env, 502, { ok: false, error: 'payos-unreachable' });
    }

    if (!payosRes || payosRes.code !== '00' || !payosRes.data) {
      return jsonResponse(request, env, 502, {
        ok: false,
        error: 'payos-rejected',
        detail: payosRes?.desc || 'unknown',
      });
    }

    gateway = 'payos';
    qrCode = payosRes.data.qrCode || '';
    checkoutUrl = payosRes.data.checkoutUrl || '';
    accountNumber = payosRes.data.accountNumber || bank.accountNumber;
    accountName = payosRes.data.accountName || bank.accountName;
    bin = payosRes.data.bin || bank.bin;
  }

  const orderRecord = {
    orderCode,
    transferCode,
    uid: caller.uid,
    productId: product.id,
    labelVi: product.labelVi,
    amountVnd: product.amountVnd,
    seasonId,
    gateway,
    status: 'pending',
    createdAt,
    expiresAt,
    paidAt: null,
  };
  await env.OTP_KV.put(`billing:order:${orderCode}`, JSON.stringify(orderRecord), {
    expirationTtl: 86400 * 7,
  });
  await env.OTP_KV.put(`billing:code:${transferCode}`, String(orderCode), {
    expirationTtl: 86400 * 7,
  });
  await env.OTP_KV.put(ordRateKey, String(ordCountHour + 1), {
    expirationTtl: 3700,
  });

  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  wallet.orders.push({
    orderCode,
    transferCode,
    productId: product.id,
    labelVi: product.labelVi,
    amountVnd: product.amountVnd,
    status: 'pending',
    createdAt,
    expiresAt,
  });
  await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);

  return jsonResponse(request, env, 200, {
    ok: true,
    gateway,
    orderCode,
    transferCode,
    amountVnd: product.amountVnd,
    description,
    expiresAt,
    qrCode,
    checkoutUrl,
    bankName: bank.bankName,
    accountNumber,
    accountName,
    bin,
  });
}

/** Kiểm tra trạng thái thanh toán của đơn hàng (chính chủ) để modal QR tự cập nhật sau khi chuyển khoản. */
export async function handleBillingOrderStatus(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const url = new URL(request.url);
  const orderCode = String(url.searchParams.get('orderCode') ?? '').trim();
  if (!orderCode || !/^\d+$/.test(orderCode)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-order-code' });
  }
  const raw = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!raw) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const order = safeJsonParse(raw);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  if (order.uid !== caller.uid) {
    return jsonResponse(request, env, 403, { ok: false, error: 'forbidden' });
  }
  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  return jsonResponse(request, env, 200, {
    ok: true,
    orderCode: Number(orderCode),
    transferCode: order.transferCode || null,
    status: order.status,
    productId: order.productId,
    paidAt: order.paidAt,
    provider: order.provider || null,
    wallet,
  });
}

/**
 * Huỷ đơn chờ thanh toán (chính chủ): gỡ đơn khỏi lịch sử trong ví và đánh dấu
 * bản ghi đơn là 'cancelled' để webhook về trễ bị bỏ qua êm (order-cancelled).
 * Bản ghi đơn đã tự hết hạn KV vẫn dọn được mục tương ứng trong ví.
 */
export async function handleBillingCancelOrder(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const orderCode = String(body?.orderCode ?? '').trim();
  if (!orderCode || !/^\d+$/.test(orderCode)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-order-code' });
  }
  const raw = await env.OTP_KV.get(`billing:order:${orderCode}`);
  let recordExpired = false;
  if (!raw) {
    recordExpired = true;
  } else {
    const order = safeJsonParse(raw);
    if (!order) {
      recordExpired = true;
    } else {
      if (order.uid !== caller.uid) {
        return jsonResponse(request, env, 403, { ok: false, error: 'forbidden' });
      }
      if (order.status === 'paid') {
        return jsonResponse(request, env, 409, { ok: false, error: 'order-already-paid' });
      }
      if (order.status !== 'cancelled') {
        order.status = 'cancelled';
        order.cancelledAt = Math.floor(nowMs / 1000);
        await env.OTP_KV.put(`billing:order:${orderCode}`, JSON.stringify(order), {
          expirationTtl: 86400 * 7,
        });
      }
    }
  }
  const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
  const before = wallet.orders.length;
  wallet.orders = wallet.orders.filter((o) => String(o.orderCode) !== orderCode);
  if (wallet.orders.length !== before) {
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
  }
  return jsonResponse(request, env, 200, {
    ok: true,
    orderCode: Number(orderCode),
    status: 'cancelled',
    recordExpired,
    wallet,
  });
}

/**
 * Webhook chính thức từ PayOS: kiểm tra chữ ký HMAC-SHA256, chống xử lý trùng (`billing:paid:<orderCode>`),
 * cộng Ngọc hoặc kích hoạt Sổ Mùa 30 ngày trực tiếp vào sổ cái KV.
 */
export async function handlePayOsWebhook(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV || !env.PAYOS_CHECKSUM_KEY || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const payload = await readJson(request);
  const validSig = await verifyPayOsWebhookSignature(env.PAYOS_CHECKSUM_KEY, payload);
  if (!validSig) {
    return jsonResponse(request, env, 401, { ok: false, error: 'invalid-signature' });
  }

  const data = payload.data || {};
  const orderCode = String(data.orderCode ?? '').trim();
  const paidAmount = Number(data.amount ?? 0);
  // Chỉ tin `data.code` nằm BÊN TRONG payload.data đã ký HMAC (không tin top-level payload.code chưa ký).
  const signedCode = String(data.code ?? '').trim();

  if (payload.success === false || signedCode !== '00' || !orderCode) {
    return jsonResponse(request, env, 200, { ok: true, ignored: true });
  }

  const rawOrder = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!rawOrder) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const order = safeJsonParse(rawOrder);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const result = await fulfillBillingOrder({
    env,
    order,
    paidAmount,
    provider: 'payos',
    externalRef: String(data.reference || data.paymentLinkId || orderCode),
    nowMs,
  });
  return jsonResponse(request, env, result.status, result.body);
}

/**
 * Webhook chính thức từ SePay.vn (đối tác kết nối API biến động số dư chính thức với MB Bank):
 * - Xác thực `Authorization: Apikey <SEPAY_API_KEY>`.
 * - Chỉ xử lý giao dịch tiền vào (`transferType === 'in'`) vào đúng số tài khoản MB Bank đã cấu hình.
 * - Tự quét mã `YUBAOxxxxxx` trong `code` / `content` / `description`, đối chiếu số tiền và chốt đơn.
 */
export async function handleSePayWebhook(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV || !env.SEPAY_API_KEY || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const token = extractAuthTokenFromHeaders(request, ['Authorization', 'X-Api-Key']);
  if (!token || !(await timingSafeEqualSecret(token, String(env.SEPAY_API_KEY).trim()))) {
    return jsonResponse(request, env, 401, { ok: false, error: 'invalid-api-key' });
  }

  const payload = await readJson(request);
  if (!payload || typeof payload !== 'object') {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-payload' });
  }
  // Fail-closed: bắt buộc giao dịch tiền vào ('in') và khớp đúng STK MB Bank đã cấu hình.
  const transferType = String(payload.transferType ?? '').trim().toLowerCase();
  if (transferType !== 'in') {
    return jsonResponse(request, env, 200, { ok: true, ignored: true, reason: 'not-incoming' });
  }

  const bank = getBankReceiver(env);
  const incomingAcc = String(payload.accountNumber ?? '').replace(/\s+/g, '');
  if (!incomingAcc || incomingAcc !== bank.accountNumber) {
    return jsonResponse(request, env, 200, { ok: true, ignored: true, reason: 'account-mismatch' });
  }

  const rawText = [payload.code, payload.content, payload.description].filter(Boolean).join(' ');
  const transferCode = extractTransferCode(rawText);
  if (!transferCode) {
    return jsonResponse(request, env, 200, { ok: true, ignored: true, reason: 'no-transfer-code' });
  }

  const orderCode = await env.OTP_KV.get(`billing:code:${transferCode}`);
  if (!orderCode) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found', transferCode });
  }
  const rawOrder = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!rawOrder) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found', transferCode });
  }
  const order = safeJsonParse(rawOrder);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const paidAmount = Math.floor(Number(payload.transferAmount ?? payload.amount ?? 0));
  const result = await fulfillBillingOrder({
    env,
    order,
    paidAmount,
    provider: 'sepay',
    externalRef: String(payload.referenceCode || payload.id || transferCode),
    nowMs,
  });
  return jsonResponse(request, env, result.status, result.body);
}

/** Endpoint chủ shop duyệt đơn thủ công (khi khách chuyển khoản quên ghi mã ID giao dịch). */
export async function handleAdminConfirmOrder(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV || !env.ADMIN_SECRET || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const providedSecret = extractAuthTokenFromHeaders(request, ['X-Admin-Secret', 'Authorization']);
  if (!providedSecret || !(await timingSafeEqualSecret(providedSecret, String(env.ADMIN_SECRET).trim()))) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  let orderCode = String(body?.orderCode ?? '').trim();
  const transferCode = extractTransferCode(String(body?.transferCode ?? ''));
  if (!orderCode && transferCode) {
    orderCode = String((await env.OTP_KV.get(`billing:code:${transferCode}`)) || '');
  }
  if (!orderCode) {
    return jsonResponse(request, env, 400, { ok: false, error: 'missing-order-identifier' });
  }
  const rawOrder = await env.OTP_KV.get(`billing:order:${orderCode}`);
  if (!rawOrder) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const order = safeJsonParse(rawOrder);
  if (!order) {
    return jsonResponse(request, env, 404, { ok: false, error: 'order-not-found' });
  }
  const paidAmount = Math.floor(Number(body?.amountVnd || order.amountVnd));
  const result = await fulfillBillingOrder({
    env,
    order,
    paidAmount,
    provider: 'admin-confirm',
    externalRef: String(body?.note || `admin:${orderCode}`),
    nowMs,
    allowCancelled: true,
  });
  return jsonResponse(request, env, result.status, result.body);
}

/**
 * Chi tiêu Ngọc trực tiếp trên sổ cái server (chống gian lận 100% — KHÔNG nhận số dư từ client).
 */
export async function handleBillingSpendJade(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const itemId = String(body?.itemId ?? '').trim();
  const jadeCost = hasOwn(JADE_SHOP_PRICES, itemId) ? JADE_SHOP_PRICES[itemId] : undefined;
  if (typeof jadeCost !== 'number') {
    return jsonResponse(request, env, 404, { ok: false, error: 'item-not-jade-purchasable' });
  }

  if (isLimitedClosed(env, itemId)) {
    return jsonResponse(request, env, 403, { ok: false, error: 'limited-closed', itemId });
  }

  const lockKey = `shop:own:${caller.uid}:${itemId}`;
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    if (await env.OTP_KV.get(lockKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-owned' });
    }

    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const allowLocked = isLockedJadeAllowed(itemId);
    const totalAvailable = wallet.jadePaid + wallet.jadeLocked;
    if (totalAvailable < jadeCost) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'insufficient-jade',
        required: jadeCost,
        jadeCoins: totalAvailable,
        jadePaid: wallet.jadePaid,
        jadeLocked: wallet.jadeLocked,
      });
    }
    if (!allowLocked && wallet.jadePaid < jadeCost) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'paid-jade-required',
        required: jadeCost,
        jadeCoins: totalAvailable,
        jadePaid: wallet.jadePaid,
        jadeLocked: wallet.jadeLocked,
      });
    }

    // Món Ngọc Khóa OK: trừ Ngọc Khóa (jadeLocked) trước, thiếu mới trừ Ngọc nạp (jadePaid).
    // Món chỉ Ngọc nạp: chỉ trừ jadePaid.
    const lockedUsed = allowLocked ? Math.min(wallet.jadeLocked, jadeCost) : 0;
    const paidUsed = jadeCost - lockedUsed;
    wallet.jadeLocked -= lockedUsed;
    wallet.jadePaid -= paidUsed;
    wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
    wallet.freeJadeCoins = wallet.jadeLocked;
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'jade-purchase',
      uid: caller.uid,
      itemId,
      costJade: jadeCost,
      lockedUsed,
      paidUsed,
      remainingJade: wallet.jadeCoins,
      remainingJadePaid: wallet.jadePaid,
      remainingJadeLocked: wallet.jadeLocked,
      iat: issuedAt,
    });

    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await env.OTP_KV.put(lockKey, JSON.stringify({ itemId, costJade: jadeCost, lockedUsed, paidUsed, iat: issuedAt, receipt }));
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'jade-purchase',
      itemId,
      costJade: jadeCost,
      lockedUsed,
      paidUsed,
      iat: issuedAt,
      receipt,
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      itemId,
      costJade: jadeCost,
      lockedUsed,
      paidUsed,
      jadeCoins: wallet.jadeCoins,
      jadePaid: wallet.jadePaid,
      jadeLocked: wallet.jadeLocked,
      receipt,
    });
  });
}

export const SALON_GENDER_CHANGE_JADE_COST = 99;

/**
 * Làn 1.1 (N-001 / F-01): Đổi giới tính tại Salon — trừ 99 Ngọc NẠP trực tiếp trên sổ cái server KV.
 * - KHÔNG cho phép trừ Ngọc Khóa (không nằm trong danh mục được dùng Ngọc Khóa).
 * - Ghi thẳng xuống `w2:billing:wallet:{uid}` nên mở Sổ Mùa đồng bộ lại KHÔNG BAO GIỜ hoàn Ngọc!
 */
export async function handleSalonGenderChange(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const targetGender = body?.targetGender === 'male' ? 'male' : body?.targetGender === 'female' ? 'female' : '';
  if (!targetGender) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-gender' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    if (wallet.jadePaid < SALON_GENDER_CHANGE_JADE_COST) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'paid-jade-required',
        required: SALON_GENDER_CHANGE_JADE_COST,
        jadeCoins: wallet.jadeCoins,
        jadePaid: wallet.jadePaid,
        jadeLocked: wallet.jadeLocked,
        wallet,
      });
    }

    wallet.jadePaid -= SALON_GENDER_CHANGE_JADE_COST;
    wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
    wallet.freeJadeCoins = wallet.jadeLocked;
    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'salon-gender-change',
      uid: caller.uid,
      targetGender,
      costJade: SALON_GENDER_CHANGE_JADE_COST,
      paidUsed: SALON_GENDER_CHANGE_JADE_COST,
      lockedUsed: 0,
      remainingJadePaid: wallet.jadePaid,
      iat: issuedAt,
    });

    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'salon-gender-change',
      targetGender,
      costJade: SALON_GENDER_CHANGE_JADE_COST,
      paidUsed: SALON_GENDER_CHANGE_JADE_COST,
      lockedUsed: 0,
      iat: issuedAt,
      receipt,
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      targetGender,
      costJade: SALON_GENDER_CHANGE_JADE_COST,
      paidUsed: SALON_GENDER_CHANGE_JADE_COST,
      lockedUsed: 0,
      jadeCoins: wallet.jadeCoins,
      jadePaid: wallet.jadePaid,
      jadeLocked: wallet.jadeLocked,
      wallet,
      receipt,
    });
  });
}

export const MAX_SERVER_PASS_XP_PER_DAY = 240;

/**
 * Làn 1.2 (N-002): Ghi nhận XP Sổ Mùa & Xu thưởng hoạt động trực tiếp trên sổ KV phía server.
 * - Khử trùng theo `activityId` và khóa trần tối đa 240 XP/ngày theo giờ VN để không thể tự ghi 3.200 XP.
 */
export async function handlePassRecordActivity(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const activityId = String(body?.activityId ?? '').trim().slice(0, 80);
  const kind = ['lesson', 'review', 'fishing', 'quest'].includes(body?.kind) ? body.kind : 'lesson';
  const reqXp = Math.max(0, Math.min(60, Math.floor(Number(body?.xp ?? 0))));
  const reqXu = Math.max(0, Math.min(120, Math.floor(Number(body?.xu ?? 0))));
  if (!activityId || (reqXp <= 0 && reqXu <= 0)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-activity' });
  }

  const seasonId = getSeasonIdVn(nowMs);
  const ymd = getYmdVn(nowMs);
  const dedupKey = `billing:act:${caller.uid}:${activityId}`;

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    if (await env.OTP_KV.get(dedupKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'activity-already-recorded' });
    }
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const usedToday = Math.max(0, Math.floor(Number(wallet.passDailyXp[ymd]) || 0));
    const grantXp = Math.max(0, Math.min(reqXp, MAX_SERVER_PASS_XP_PER_DAY - usedToday));
    const maxSeasonXp = SEASON_PASS_TIERS.length * PASS_XP_PER_LEVEL;

    if (grantXp > 0) {
      wallet.passDailyXp[ymd] = usedToday + grantXp;
      wallet.passEarnedXp[seasonId] = Math.min(
        maxSeasonXp,
        Math.max(0, Math.floor(Number(wallet.passEarnedXp[seasonId]) || 0)) + grantXp,
      );
    }
    if (reqXu > 0) {
      wallet.xuCoins += reqXu;
    }

    await env.OTP_KV.put(dedupKey, JSON.stringify({ kind, grantXp, reqXu, ymd }), {
      expirationTtl: 86400 * 45,
    });
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      seasonId,
      ymd,
      grantXp,
      grantXu: reqXu,
      serverPassXp:
        Math.max(0, Math.floor(Number(wallet.passBonusXp[seasonId]) || 0)) +
        Math.max(0, Math.floor(Number(wallet.passEarnedXp[seasonId]) || 0)),
      wallet,
    });
  });
}

function readFirestoreNumericField(field) {
  if (!field || typeof field !== 'object') return NaN;
  if (field.integerValue !== undefined) return Number(field.integerValue);
  if (field.doubleValue !== undefined) return Number(field.doubleValue);
  return NaN;
}

/**
 * Đọc XP Sổ Mùa phía server trực tiếp từ hồ sơ Firestore `users/{uid}` của chính tài khoản đã xác thực
 * (dùng Firebase ID Token đã kiểm chữ ký RS256). Fail-closed: nếu không đọc được nguồn server thì trả lỗi
 * để từ chối claim — TUYỆT ĐỐI không tin `body.passXp` từ client.
 */
export async function fetchServerPassXpFromFirestore(
  uid,
  idToken,
  seasonId,
  env,
  fetchImpl = fetch,
) {
  if (!uid || !idToken || typeof fetchImpl !== 'function') {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  const projectId = String((env && env.FIREBASE_PROJECT_ID) || DEFAULT_FIREBASE_PROJECT_ID).trim();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  if (!res) {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  if (res.status === 404) {
    return { ok: true, found: false, passXp: 0 };
  }
  if (!res.ok) {
    return { ok: false, error: 'server-xp-unavailable', status: res.status };
  }
  let doc;
  try {
    doc = await res.json();
  } catch {
    return { ok: false, error: 'server-xp-unavailable' };
  }
  const fields =
    doc && typeof doc === 'object' && doc.fields && typeof doc.fields === 'object'
      ? doc.fields
      : null;
  if (!fields) {
    return { ok: false, error: 'server-xp-missing' };
  }

  const maxSeasonXp = SEASON_PASS_TIERS.length * PASS_XP_PER_LEVEL;
  const docSeasonId =
    typeof fields.passSeasonId?.stringValue === 'string'
      ? fields.passSeasonId.stringValue.trim()
      : '';
  if (docSeasonId) {
    if (docSeasonId !== seasonId) {
      return { ok: true, found: true, passXp: 0 };
    }
    const rawPassXp = readFirestoreNumericField(fields.passXp);
    if (!Number.isFinite(rawPassXp) || rawPassXp < 0) {
      return { ok: false, error: 'server-xp-missing' };
    }
    // Nếu có trường tổng `xp`, passXp trong 1 mùa không bao giờ được vượt tổng XP tích lũy.
    const rawTotalXp = readFirestoreNumericField(fields.xp);
    const boundedPassXp =
      Number.isFinite(rawTotalXp) && rawTotalXp >= 0 ? Math.min(rawPassXp, rawTotalXp) : rawPassXp;
    return { ok: true, found: true, passXp: Math.min(maxSeasonXp, Math.floor(boundedPassXp)) };
  }

  // Tài khoản đã đồng bộ trên bản cũ chưa có field passSeasonId/passXp: dùng `xp` thật từ hồ sơ Firestore.
  const rawXp = readFirestoreNumericField(fields.xp);
  if (!Number.isFinite(rawXp) || rawXp < 0) {
    return { ok: false, error: 'server-xp-missing' };
  }
  return { ok: true, found: true, passXp: Math.min(maxSeasonXp, Math.floor(rawXp)) };
}

/**
 * Nhận quà 1 mốc trong Sổ Mùa (hàng Free hoặc hàng Pass Tháng).
 * - Hàng Pass Tháng kiểm tra quyền sở hữu trực tiếp từ sổ cái `OTP_KV`.
 * - XP Sổ Mùa CHỈ lấy từ nguồn server (`wallet.passBonusXp[seasonId]` trong KV + hồ sơ Firestore `users/{uid}`),
 *   bỏ hoàn toàn việc tin `body.passXp` từ client; không đọc được nguồn server thì từ chối claim.
 */
export async function handlePassClaim(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const currentSeasonId = getSeasonIdVn(nowMs);
  const seasonId = String(body?.seasonId ?? currentSeasonId).trim();
  const level = Number(body?.level);
  const track = body?.track === 'paid' ? 'paid' : 'free';
  const maxSeasonXp = SEASON_PASS_TIERS.length * PASS_XP_PER_LEVEL;

  if (!/^\d{4}-\d{2}$/.test(seasonId)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-season' });
  }
  if (seasonId !== currentSeasonId) {
    return jsonResponse(request, env, 400, {
      ok: false,
      error: 'season-mismatch',
      currentSeasonId,
    });
  }
  const tier = Number.isInteger(level) ? SEASON_PASS_TIERS.find((t) => t.level === level) : null;
  if (!tier) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-tier' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    if (track === 'paid' && !isPassActiveForSeason(wallet, seasonId, nowMs)) {
      return jsonResponse(request, env, 403, { ok: false, error: 'pass-required' });
    }

    // Làn 1.2 (N-002): Neo tin cậy XP Sổ Mùa 100% nằm trên sổ KV phía server (`passBonusXp + passEarnedXp`).
    // TUYỆT ĐỐI KHÔNG đọc trường `passXp`/`xp` trong Firestore `users/{uid}` mà client có thể tự ghi tới 3.200!
    const bonusXp = Math.max(0, Math.floor(Number(wallet.passBonusXp[seasonId]) || 0));
    const earnedXp = Math.max(0, Math.floor(Number(wallet.passEarnedXp[seasonId]) || 0));
    const requiredXp = level * PASS_XP_PER_LEVEL;
    const effectiveXp = Math.min(maxSeasonXp, bonusXp + earnedXp);

    if (effectiveXp < requiredXp) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'level-not-reached',
        requiredXp,
        effectiveXp,
      });
    }

    const claimKey = `billing:pass:${caller.uid}:${seasonId}:${track}:${level}`;
    if (await env.OTP_KV.get(claimKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-claimed' });
    }

    const reward = track === 'paid' ? tier.paid : tier.free;
    const rewardXu = Number(reward.xu || 0);
    const rewardJade = Number(reward.jade || 0);
    const rewardFreezes = Number(reward.freezes || 0);
    const rewardItemId = reward.itemId || null;

    if (rewardXu > 0) {
      wallet.xuCoins += rewardXu;
    }
    if (rewardJade > 0) {
      // Hàng Free Sổ Mùa cộng Ngọc Khóa (không tính VIP); hàng Pass Tháng cộng Ngọc nạp.
      if (track === 'free') {
        wallet.jadeLocked += rewardJade;
      } else {
        wallet.jadePaid += rewardJade;
      }
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
    }
    const bucket = track === 'paid' ? wallet.claimedPaid : wallet.claimedFree;
    const list = Array.isArray(bucket[seasonId]) ? bucket[seasonId].slice() : [];
    if (!list.includes(level)) list.push(level);
    bucket[seasonId] = list.sort((a, b) => a - b);

    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'pass-claim',
      uid: caller.uid,
      seasonId,
      track,
      level,
      rewardXu,
      rewardJade,
      rewardItemId,
      iat: issuedAt,
    });

    await env.OTP_KV.put(claimKey, JSON.stringify({ level, track, iat: issuedAt, receipt }));
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'pass-claim',
      seasonId,
      track,
      level,
      rewardXu,
      rewardJade,
      rewardItemId,
      iat: issuedAt,
      receipt,
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      seasonId,
      track,
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      rewardItemId,
      wallet,
      receipt,
    });
  });
}

/** Điểm danh Sổ Mùa hàng ngày (1 lần/ngày theo giờ VN): tặng Xu + 30 XP Mùa (+ bonus Ngọc cho chủ Pass). */
export async function handlePassCheckin(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const ymd = getYmdVn(nowMs);
  const seasonId = getSeasonIdVn(nowMs);
  const lockKey = `billing:checkin:${caller.uid}:${ymd}`;
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    if (await env.OTP_KV.get(lockKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-checked-in', ymd });
    }

    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const passActive = isPassActiveForSeason(wallet, seasonId, nowMs);
    const rewardXu = passActive ? 25 : 15;
    const rewardJade = passActive ? 5 : 0;
    const rewardPassXp = 30;

    if (rewardXu > 0) {
      wallet.xuCoins += rewardXu;
    }
    if (rewardJade > 0) {
      wallet.jadeLocked += rewardJade;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
    }
    if (!wallet.checkinDates.includes(ymd)) wallet.checkinDates.push(ymd);
    wallet.passBonusXp[seasonId] = Number(wallet.passBonusXp[seasonId] || 0) + rewardPassXp;

    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'pass-checkin',
      uid: caller.uid,
      ymd,
      rewardXu,
      rewardJade,
      rewardPassXp,
      iat: issuedAt,
    });

    await env.OTP_KV.put(lockKey, JSON.stringify({ ymd, rewardXu, rewardJade, iat: issuedAt }), {
      expirationTtl: 86400 * 45,
    });
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);

    return jsonResponse(request, env, 200, {
      ok: true,
      ymd,
      seasonId,
      passActive,
      rewardXu,
      rewardJade,
      rewardPassXp,
      wallet,
      receipt,
    });
  });
}

/**
 * Nhận quà lên mốc VIP (1 lần duy nhất cho mỗi cấp VIP 1..15).
 * Xác thực điểm VIP trực tiếp từ sổ cái server (chỉ tính tiền nạp & Ngọc nạp thật, không tính Ngọc thưởng miễn phí).
 */
export async function handleVipClaim(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const level = Number(body?.level);
  const tier = Number.isInteger(level) ? VIP_TIERS.find((t) => t.level === level) : null;
  if (!tier) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-vip-tier' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const effectiveExp = computeEffectiveVipExp(wallet);
    if (effectiveExp < tier.minExp) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'vip-level-not-reached',
        requiredExp: tier.minExp,
        currentExp: effectiveExp,
      });
    }

    const claimKey = `billing:vip:${caller.uid}:${level}`;
    if (await env.OTP_KV.get(claimKey)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-claimed' });
    }

    const rewardXu = Number(tier.reward.xu || 0);
    const rewardJade = Number(tier.reward.jade || 0);
    const rewardFreezes = Number(tier.reward.freezes || 0);

    wallet.vipExp = Math.max(wallet.vipExp, effectiveExp);
    if (rewardJade > 0) {
      // Ngọc thưởng lên cấp VIP cộng Ngọc Khóa (không tự cộng dồn vào EXP VIP).
      wallet.jadeLocked += rewardJade;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
    }
    const claimed = Array.isArray(wallet.claimedVipLevels) ? wallet.claimedVipLevels.slice() : [];
    if (!claimed.includes(level)) claimed.push(level);
    wallet.claimedVipLevels = claimed.sort((a, b) => a - b);

    const issuedAt = Math.floor(nowMs / 1000);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'vip-claim',
      uid: caller.uid,
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      iat: issuedAt,
    });

    await env.OTP_KV.put(claimKey, JSON.stringify({ level, iat: issuedAt, receipt }));
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    await appendShopReceiptKv(env.OTP_KV, caller.uid, {
      kind: 'vip-claim',
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      iat: issuedAt,
      receipt,
    });

    const nextExp = computeEffectiveVipExp(wallet);
    return jsonResponse(request, env, 200, {
      ok: true,
      level,
      rewardXu,
      rewardJade,
      rewardFreezes,
      vipExp: nextExp,
      vipLevel: computeVipLevelFromExp(nextExp),
      wallet,
      receipt,
    });
  });
}

// ---------- Câu Cá Hán Tự — Server Authority (SPEC-CAU-CA-YUBAO.md mục 1–7) ----------

const FISHING_MIN_CASTS_SUPER_RARE = 200;
const FISHING_ACCOUNT_SUPER_RARE_CAP = 3;
const FISHING_SERVER_SUPER_RARE_CAP = 100;
const FISHING_SERVER_MYTHIC_CAP = 3;
const FISHING_MYTHIC_ROLL_PROB = 0.00002; // 0,002%

const FISHING_RARITY_TABLE = Object.freeze({
  common: { tier: 1, rate: 64, power: 1, greenPct: 30, steps: 1 },
  uncommon: { tier: 2, rate: 25, power: 2, greenPct: 24, steps: 2 },
  rare: { tier: 3, rate: 8, power: 3, greenPct: 18, steps: 3 },
  epic: { tier: 4, rate: 2.7, power: 4, greenPct: 12, steps: 4 },
  super_rare: { tier: 5, rate: 0.05, power: 5, greenPct: 7, steps: 5 },
  mythic: { tier: 6, rate: 0.002, power: 6, greenPct: 4, steps: 6 },
});

const FISHING_SIZES = Object.freeze([
  { id: 'small', priceMult: 0.7, powerBonus: 0, weight: 26 },
  { id: 'medium', priceMult: 1.0, powerBonus: 0, weight: 48 },
  { id: 'large', priceMult: 1.6, powerBonus: 1, weight: 20 },
  { id: 'giant', priceMult: 2.5, powerBonus: 2, weight: 6 },
]);

const FISHING_BAIT_SPEC = Object.freeze({
  bait_common: { waitMult: 1.0, rareMult: 1.0, epicMult: 1.0, superRareMult: 1.0 },
  bait_aroma: { waitMult: 0.8, rareMult: 1.5, epicMult: 1.0, superRareMult: 1.0 },
  bait_gold: { waitMult: 0.65, rareMult: 2.0, epicMult: 2.0, superRareMult: 1.5 },
});

export const FISHING_JADE_GEAR = Object.freeze({
  rod_6: { id: 'rod_6', kind: 'rod', price: 45, repairLockedJade: 18, lockedJadeAllowed: true },
  rod_7: { id: 'rod_7', kind: 'rod', price: 120, repairLockedJade: 48, lockedJadeAllowed: false },
  rod_8: { id: 'rod_8', kind: 'rod', price: 300, repairLockedJade: 120, lockedJadeAllowed: false },
  bait_gold: { id: 'bait_gold', kind: 'consumable', price: 1, repairLockedJade: 0, lockedJadeAllowed: true },
});

// Bể 81 loài cá phía server (khớp 100% fishingCatalog.ts & SPEC mục 4–5): [id, baseXu, lockedJade, hanzi, nameVi, fixedPrice?]
const SERVER_FISH_POOLS = Object.freeze({
  river: Object.freeze({
    common: [
      ['rv_01', 4, 0, '麦穗鱼', 'Cá mại'],
      ['rv_02', 5, 0, '白条鱼', 'Cá mồi trắng'],
      ['rv_03', 6, 0, '泥鳅', 'Cá chạch bùn'],
      ['rv_04', 7, 0, '鲫鱼', 'Cá diếc'],
      ['rv_05', 7, 0, '银鱼', 'Cá ngân'],
      ['rv_06', 8, 0, '鲮鱼', 'Cá linh'],
      ['rv_07', 8, 0, '鲢鱼', 'Cá mè trắng'],
      ['rv_08', 9, 0, '罗非鱼', 'Cá rô phi'],
      ['rv_09', 9, 0, '鲤鱼', 'Cá chép'],
      ['rv_10', 10, 0, '鳊鱼', 'Cá biền'],
      ['rv_11', 11, 0, '草鱼', 'Cá trắm cỏ'],
      ['rv_12', 12, 0, '黄鳝', 'Lươn đồng'],
    ],
    uncommon: [
      ['rv_13', 18, 0, '黄颡鱼', 'Cá ngạnh vàng'],
      ['rv_14', 20, 0, '鳙鱼', 'Cá mè hoa'],
      ['rv_15', 22, 0, '团头鲂', 'Cá vũ xương'],
      ['rv_16', 24, 0, '鲶鱼', 'Cá trê'],
      ['rv_17', 26, 0, '翘嘴鲌', 'Cá mương'],
      ['rv_18', 28, 0, '乌鳢', 'Cá lóc'],
      ['rv_19', 30, 0, '青鱼', 'Cá trắm đen'],
      ['rv_20', 38, 0, '鲈鱼', 'Cá vược'],
      ['rv_21', 45, 0, '鳡鱼', 'Cá măng sông'],
    ],
    rare: [
      ['rv_22', 90, 0, '鳜鱼', 'Cá quế'],
      ['rv_23', 110, 0, '胭脂鱼', 'Cá hỏa quân'],
      ['rv_24', 130, 0, '哲罗鲑', 'Cá hồi taimen'],
      ['rv_25', 145, 0, '达氏鲟', 'Cá tầm Kaluga'],
      ['rv_26', 160, 0, '刀鱼', 'Cá đao Trường Giang'],
    ],
    epic: [
      ['rv_27', 280, 0, '大鲵', 'Kỳ giông khổng lồ'],
      ['rv_28', 400, 0, '中华鲟', 'Cá tầm Trung Hoa'],
      ['rv_29', 550, 0, '长江白鲟', 'Cá kiếm trắng Dương Tử'],
    ],
    super_rare: [
      ['rv_30', 1500, 3, '黄金锦鲤', 'Cá koi vàng hoàng kim'],
    ],
    mythic: [],
  }),
  sea: Object.freeze({
    common: [
      ['se_01', 5, 0, '鳀鱼', 'Cá cơm'],
      ['se_02', 5, 0, '玉筋鱼', 'Cá sụn cát'],
      ['se_03', 6, 0, '沙丁鱼', 'Cá mòi'],
      ['se_04', 7, 0, '竹荚鱼', 'Cá nục'],
      ['se_05', 7, 0, '龙头鱼', 'Cá khoai'],
      ['se_06', 8, 0, '鲐鱼', 'Cá thu Nhật'],
      ['se_07', 8, 0, '狗母鱼', 'Cá mối'],
      ['se_08', 9, 0, '红娘鱼', 'Cá chào mào biển'],
      ['se_09', 9, 0, '黄鲫', 'Cá đù râu'],
      ['se_10', 9, 0, '针鱼', 'Cá lìm kìm'],
      ['se_11', 10, 0, '剥皮鱼', 'Cá bò da'],
      ['se_12', 10, 0, '小黄鱼', 'Cá đù vàng nhỏ'],
      ['se_13', 10, 0, '鲻鱼', 'Cá đối'],
      ['se_14', 11, 0, '梭鱼', 'Cá nhọn'],
      ['se_15', 11, 0, '秋刀鱼', 'Cá thu đao'],
      ['se_16', 12, 0, '飞鱼', 'Cá chuồn'],
      ['se_17', 13, 0, '带鱼', 'Cá hố'],
      ['se_18', 14, 0, '海鳗', 'Cá lịch biển'],
      ['se_19', 15, 0, '鲅鱼', 'Cá thu ngàng'],
      ['se_20', 16, 0, '银鲳', 'Cá chim trắng'],
    ],
    uncommon: [
      ['se_21', 24, 0, '鲳鱼', 'Cá chim'],
      ['se_22', 26, 0, '鱿鱼', 'Mực ống'],
      ['se_23', 28, 0, '马头鱼', 'Cá đầu ngựa'],
      ['se_24', 30, 0, '比目鱼', 'Cá bơn'],
      ['se_25', 32, 0, '章鱼', 'Bạch tuộc'],
      ['se_26', 34, 0, '金鲳鱼', 'Cá chim vàng'],
      ['se_27', 36, 0, '刺鲀', 'Cá nóc nhím'],
      ['se_28', 38, 0, '黑鲷', 'Cá tráp đen'],
      ['se_29', 40, 0, '海鲈鱼', 'Cá vược biển'],
      ['se_30', 44, 0, '真鲷', 'Cá tráp đỏ'],
      ['se_31', 48, 0, '多宝鱼', 'Cá bơn vây ngọc'],
      ['se_32', 52, 0, '河豚', 'Cá nóc'],
      ['se_33', 58, 0, '石斑鱼', 'Cá mú'],
      ['se_34', 60, 0, '大黄鱼', 'Cá đù vàng lớn'],
      ['se_35', 60, 0, '海马', 'Cá ngựa'],
    ],
    rare: [
      ['se_36', 80, 0, '蝴蝶鱼', 'Cá bướm'],
      ['se_37', 90, 0, '小丑鱼', 'Cá hề'],
      ['se_38', 110, 0, '鹦鹉鱼', 'Cá vẹt'],
      ['se_39', 120, 0, '鳕鱼', 'Cá tuyết'],
      ['se_40', 140, 0, '狮子鱼', 'Cá sư tử'],
      ['se_41', 160, 0, '三文鱼', 'Cá hồi'],
      ['se_42', 180, 0, '电鳐', 'Cá đuối điện'],
      ['se_43', 210, 0, '金枪鱼', 'Cá ngừ'],
      ['se_44', 240, 0, '苏眉鱼', 'Cá mó đầu gù'],
    ],
    epic: [
      ['se_45', 380, 0, '翻车鱼', 'Cá mặt trăng'],
      ['se_46', 550, 0, '鲨鱼', 'Cá mập'],
      ['se_47', 650, 0, '剑鱼', 'Cá kiếm'],
      ['se_48', 750, 0, '旗鱼', 'Cá cờ'],
    ],
    super_rare: [
      ['se_49', 1800, 4, '皇带鱼', 'Cá đai vua'],
      ['se_50', 2200, 5, '蓝鳍金枪鱼', 'Cá ngừ vây xanh'],
    ],
    mythic: [
      ['se_51', 3456, 50, '鲲', 'Cá Côn (thần thoại Bắc Minh)', true],
    ],
  }),
});

export function getIsoWeekVn(nowMs = Date.now()) {
  const d = new Date(nowMs + VN_OFFSET_MS);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function defaultFishingUserState(nowMs = Date.now()) {
  return {
    castsSinceLastSuperRare: 0,
    totalCasts: 0,
    weeklySuperRare: {},
    updatedAt: Math.floor(nowMs / 1000),
  };
}

async function loadFishingUserState(kv, uid, nowMs = Date.now()) {
  const parsed = safeJsonParse(await kv.get(`fishing:user:${uid}`));
  if (parsed && typeof parsed === 'object') {
    return {
      castsSinceLastSuperRare: Math.max(0, Math.floor(Number(parsed.castsSinceLastSuperRare) || 0)),
      totalCasts: Math.max(0, Math.floor(Number(parsed.totalCasts) || 0)),
      weeklySuperRare:
        parsed.weeklySuperRare && typeof parsed.weeklySuperRare === 'object' ? parsed.weeklySuperRare : {},
      updatedAt: Math.floor(Number(parsed.updatedAt) || Math.floor(nowMs / 1000)),
    };
  }
  return defaultFishingUserState(nowMs);
}

async function saveFishingUserState(kv, uid, state, nowMs = Date.now()) {
  // Chỉ giữ 8 tuần gần nhất trong weeklySuperRare để KV luôn gọn
  const weeks = Object.keys(state.weeklySuperRare || {}).sort().slice(-8);
  const trimmedWeekly = {};
  for (const w of weeks) trimmedWeekly[w] = Math.max(0, Math.floor(Number(state.weeklySuperRare[w]) || 0));
  const next = {
    castsSinceLastSuperRare: Math.max(0, Math.floor(Number(state.castsSinceLastSuperRare) || 0)),
    totalCasts: Math.max(0, Math.floor(Number(state.totalCasts) || 0)),
    weeklySuperRare: trimmedWeekly,
    updatedAt: Math.floor(nowMs / 1000),
  };
  await kv.put(`fishing:user:${uid}`, JSON.stringify(next));
  return next;
}

async function loadFishingWeekState(kv, weekKey, nowMs = Date.now()) {
  const parsed = safeJsonParse(await kv.get(`fishing:week:${weekKey}`));
  if (parsed && typeof parsed === 'object') {
    return {
      superRareCount: Math.max(0, Math.floor(Number(parsed.superRareCount) || 0)),
      mythicCount: Math.max(0, Math.floor(Number(parsed.mythicCount) || 0)),
      updatedAt: Math.floor(Number(parsed.updatedAt) || Math.floor(nowMs / 1000)),
    };
  }
  return { superRareCount: 0, mythicCount: 0, updatedAt: Math.floor(nowMs / 1000) };
}

async function saveFishingWeekState(kv, weekKey, state, nowMs = Date.now()) {
  const next = {
    superRareCount: Math.max(0, Math.floor(Number(state.superRareCount) || 0)),
    mythicCount: Math.max(0, Math.floor(Number(state.mythicCount) || 0)),
    updatedAt: Math.floor(nowMs / 1000),
  };
  await kv.put(`fishing:week:${weekKey}`, JSON.stringify(next), { expirationTtl: 86400 * 30 });
  return next;
}

async function appendFishingAnnouncement(kv, entry) {
  const cur = safeJsonParse(await kv.get('fishing:announcements'));
  const list = Array.isArray(cur) ? cur.slice(-19) : [];
  list.push(entry);
  await kv.put('fishing:announcements', JSON.stringify(list), { expirationTtl: 86400 * 14 });
  return list;
}

function cryptoUnitRandom() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 4294967296;
}

function pickWeightedIndex(weights, unitRand) {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  if (total <= 0) return 0;
  let r = Math.min(0.999999999, Math.max(0, unitRand)) * total;
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

function generateFishingCastId() {
  const buf = new Uint8Array(12);
  crypto.getRandomValues(buf);
  return `fc_${toHex(buf)}`;
}

export async function handleFishingState(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const weekKey = getIsoWeekVn(nowMs);
  const [userState, weekState, rawAnn, wallet] = await Promise.all([
    loadFishingUserState(env.OTP_KV, caller.uid, nowMs),
    loadFishingWeekState(env.OTP_KV, weekKey, nowMs),
    env.OTP_KV.get('fishing:announcements'),
    loadBillingWallet(env.OTP_KV, caller.uid, nowMs),
  ]);
  const announcements = Array.isArray(safeJsonParse(rawAnn)) ? safeJsonParse(rawAnn) : [];
  return jsonResponse(request, env, 200, {
    ok: true,
    weekKey,
    castsSinceLastSuperRare: userState.castsSinceLastSuperRare,
    totalCasts: userState.totalCasts,
    minCastsForSuperRare: FISHING_MIN_CASTS_SUPER_RARE,
    accountSuperRareWeekCount: Math.max(0, Number(userState.weeklySuperRare?.[weekKey]) || 0),
    accountSuperRareCap: FISHING_ACCOUNT_SUPER_RARE_CAP,
    serverSuperRareWeekCount: weekState.superRareCount,
    serverSuperRareCap: FISHING_SERVER_SUPER_RARE_CAP,
    serverMythicWeekCount: weekState.mythicCount,
    serverMythicCap: FISHING_SERVER_MYTHIC_CAP,
    announcements,
    wallet,
  });
}

export async function handleFishingCast(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
  rngFn = cryptoUnitRandom,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const zone = String(body?.zone ?? '').trim();
  if (!['river', 'west_lake', 'sea'].includes(zone)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-zone' });
  }
  const rodTier = Math.max(1, Math.min(8, Math.floor(Number(body?.rodTier) || 1)));
  const lineTier = Math.max(1, Math.min(8, Math.floor(Number(body?.lineTier) || 1)));
  const baitId = hasOwn(FISHING_BAIT_SPEC, String(body?.baitId ?? ''))
    ? String(body.baitId)
    : 'bait_common';

  if (zone === 'sea' && rodTier < 4) {
    return jsonResponse(request, env, 400, { ok: false, error: 'sea-rod-required' });
  }

  const weekKey = getIsoWeekVn(nowMs);
  const poolKey = zone === 'sea' ? 'sea' : 'river';
  const bait = FISHING_BAIT_SPEC[baitId];

  return withKeyLock(`fishing:user:${caller.uid}`, async () => {
    const [userState, weekState] = await Promise.all([
      loadFishingUserState(env.OTP_KV, caller.uid, nowMs),
      loadFishingWeekState(env.OTP_KV, weekKey, nowMs),
    ]);

    userState.castsSinceLastSuperRare += 1;
    userState.totalCasts += 1;
    await saveFishingUserState(env.OTP_KV, caller.uid, userState, nowMs);

    const accountWeekSuperRare = Math.max(0, Number(userState.weeklySuperRare?.[weekKey]) || 0);
    const superRareEligible =
      userState.castsSinceLastSuperRare >= FISHING_MIN_CASTS_SUPER_RARE &&
      accountWeekSuperRare < FISHING_ACCOUNT_SUPER_RARE_CAP &&
      weekState.superRareCount < FISHING_SERVER_SUPER_RARE_CAP;

    // 1. Roll riêng Thần Thoại 鲲 0,002% ở khu Biển khi còn trữ lượng tuần (< 3 con/tuần toàn server)
    let rarity = 'common';
    if (zone === 'sea' && weekState.mythicCount < FISHING_SERVER_MYTHIC_CAP) {
      if (rngFn() < FISHING_MYTHIC_ROLL_PROB) {
        rarity = 'mythic';
      }
    }

    // 2. Nếu không trúng Thần Thoại → roll bảng 5 cấp theo SPEC mục 1, 3, 6
    if (rarity !== 'mythic') {
      const rarities = ['common', 'uncommon', 'rare', 'epic', 'super_rare'];
      const epicBase = superRareEligible ? 2.7 : 2.7 + 0.05; // dồn 0,05% sang Cực hiếm khi bị khóa cổng/trần
      const superRareBase = superRareEligible ? 0.05 : 0;
      const weights = [
        64,
        25,
        8 * bait.rareMult,
        epicBase * bait.epicMult,
        superRareBase * bait.superRareMult,
      ];
      rarity = rarities[pickWeightedIndex(weights, rngFn())];
    }

    const poolList = SERVER_FISH_POOLS[poolKey][rarity];
    const picked = poolList[Math.min(poolList.length - 1, Math.floor(rngFn() * poolList.length))];
    const sizeObj = FISHING_SIZES[pickWeightedIndex(FISHING_SIZES.map((s) => s.weight), rngFn())];

    const rarityMeta = FISHING_RARITY_TABLE[rarity];
    const fishPower = Math.min(7, rarityMeta.power + sizeObj.powerBonus);
    const greenZonePct = Math.max(3, Math.min(60, rarityMeta.greenPct + (rodTier - fishPower) * 3));
    const stepsRequired = rarityMeta.steps + (sizeObj.id === 'giant' ? 1 : 0);
    const canBreakLine = lineTier < fishPower - 1;
    const minWait = Math.round(3000 * bait.waitMult);
    const maxWait = Math.round(12000 * bait.waitMult);
    const waitMs = Math.round(minWait + rngFn() * (maxWait - minWait));

    const castId = generateFishingCastId();
    const session = {
      castId,
      uid: caller.uid,
      weekKey,
      zone,
      poolKey,
      rodTier,
      lineTier,
      baitId,
      fishId: picked[0],
      baseXu: picked[1],
      lockedJade: picked[2],
      hanzi: picked[3],
      nameVi: picked[4],
      fixedPrice: Boolean(picked[5]),
      rarity,
      size: sizeObj.id,
      priceMult: sizeObj.priceMult,
      fishPower,
      greenZonePct,
      stepsRequired,
      canBreakLine,
      createdAt: Math.floor(nowMs / 1000),
    };
    await env.OTP_KV.put(`fishing:cast:${caller.uid}:${castId}`, JSON.stringify(session), {
      expirationTtl: 300,
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      castId,
      waitMs,
      shadowTier: rarityMeta.tier,
      isGiant: sizeObj.id === 'giant',
      fishPower,
      greenZonePct,
      stepsRequired,
      canBreakLine,
      castsSinceLastSuperRare: userState.castsSinceLastSuperRare,
    });
  });
}

export async function handleFishingResolve(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const castId = String(body?.castId ?? '').trim();
  const outcome = String(body?.outcome ?? '').trim();
  const playerName = String(body?.playerName ?? 'Ngư dân Yubao').trim().slice(0, 32) || 'Ngư dân Yubao';
  if (!castId || !['caught', 'escaped', 'line_broke', 'late_hook'].includes(outcome)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-input' });
  }

  const castKey = `fishing:cast:${caller.uid}:${castId}`;
  return withKeyLock(`fishing:cast:${castId}`, async () => {
    const session = safeJsonParse(await env.OTP_KV.get(castKey));
    if (!session || session.uid !== caller.uid) {
      return jsonResponse(request, env, 404, { ok: false, error: 'cast-not-found' });
    }
    // Xóa ngay session sau khi đối soát (dùng 1 lần — chống replay)
    await env.OTP_KV.delete(castKey);

    if (outcome !== 'caught') {
      // Cá tuột / đứt dây / giật trễ: KHÔNG tính trần tuần, KHÔNG reset bộ đếm 200 lần thả!
      return jsonResponse(request, env, 200, {
        ok: true,
        outcome,
        escaped: true,
      });
    }

    const weekKey = session.weekKey || getIsoWeekVn(nowMs);
    let finalFishId = session.fishId;
    let finalBaseXu = session.baseXu;
    let finalLockedJade = session.lockedJade;
    let finalHanzi = session.hanzi;
    let finalNameVi = session.nameVi;
    let finalFixed = session.fixedPrice;
    let finalRarity = session.rarity;
    let announcement = null;
    let specialEffect = null;

    if (finalRarity === 'super_rare' || finalRarity === 'mythic') {
      await withKeyLock(`fishing:week:${weekKey}`, async () => {
        const [userState, weekState] = await Promise.all([
          loadFishingUserState(env.OTP_KV, caller.uid, nowMs),
          loadFishingWeekState(env.OTP_KV, weekKey, nowMs),
        ]);
        const accWeek = Math.max(0, Number(userState.weeklySuperRare?.[weekKey]) || 0);

        if (finalRarity === 'super_rare') {
          if (accWeek < FISHING_ACCOUNT_SUPER_RARE_CAP && weekState.superRareCount < FISHING_SERVER_SUPER_RARE_CAP) {
            userState.weeklySuperRare[weekKey] = accWeek + 1;
            userState.castsSinceLastSuperRare = 0;
            weekState.superRareCount += 1;
            await Promise.all([
              saveFishingUserState(env.OTP_KV, caller.uid, userState, nowMs),
              saveFishingWeekState(env.OTP_KV, weekKey, weekState, nowMs),
            ]);
            announcement = {
              id: castId,
              playerName,
              fishId: finalFishId,
              hanzi: finalHanzi,
              nameVi: finalNameVi,
              rarity: 'super_rare',
              size: session.size,
              iat: Math.floor(nowMs / 1000),
            };
            await appendFishingAnnouncement(env.OTP_KV, announcement);
          } else {
            // Chạm trần đúng lúc đồng thời → hạ cấp sang loài Cực hiếm của khu để không vượt trần cứng
            const fallbackList = SERVER_FISH_POOLS[session.poolKey].epic;
            const fb = fallbackList[fallbackList.length - 1];
            finalFishId = fb[0];
            finalBaseXu = fb[1];
            finalLockedJade = 0;
            finalHanzi = fb[3];
            finalNameVi = fb[4];
            finalFixed = false;
            finalRarity = 'epic';
          }
        } else if (finalRarity === 'mythic') {
          if (weekState.mythicCount < FISHING_SERVER_MYTHIC_CAP) {
            // Cá Thần Thoại 鲲: trừ trữ lượng 3/tuần toàn server, KHÔNG ăn vào trần siêu hiếm tài khoản
            weekState.mythicCount += 1;
            await saveFishingWeekState(env.OTP_KV, weekKey, weekState, nowMs);
            specialEffect = 'mythic_kun';
            announcement = {
              id: castId,
              playerName,
              fishId: finalFishId,
              hanzi: finalHanzi,
              nameVi: finalNameVi,
              rarity: 'mythic',
              size: session.size,
              iat: Math.floor(nowMs / 1000),
            };
            await appendFishingAnnouncement(env.OTP_KV, announcement);
          } else {
            const fallbackList = SERVER_FISH_POOLS.sea.epic;
            const fb = fallbackList[fallbackList.length - 1];
            finalFishId = fb[0];
            finalBaseXu = fb[1];
            finalLockedJade = 0;
            finalHanzi = fb[3];
            finalNameVi = fb[4];
            finalFixed = false;
            finalRarity = 'epic';
          }
        }
      });
    }

    const xuPrice = finalFixed ? finalBaseXu : Math.round(finalBaseXu * session.priceMult);
    let catchToken = null;
    if (finalLockedJade > 0) {
      catchToken = await signShopReceipt(env.HMAC_SECRET, {
        kind: 'fish-catch',
        uid: caller.uid,
        castId,
        fishId: finalFishId,
        rarity: finalRarity,
        size: session.size,
        lockedJade: finalLockedJade,
        iat: Math.floor(nowMs / 1000),
      });
    }

    return jsonResponse(request, env, 200, {
      ok: true,
      outcome: 'caught',
      fishId: finalFishId,
      rarity: finalRarity,
      size: session.size,
      xuPrice,
      lockedJade: finalLockedJade,
      catchToken,
      announcement,
      specialEffect,
    });
  });
}

/** Bán cá siêu hiếm / Thần Thoại đã có biên lai `catchToken` để server cộng `jadeLocked` an toàn, chống bán trùng. */
export async function handleFishingSell(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const catches = Array.isArray(body?.catches) ? body.catches.slice(0, 80) : [];

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    let addedLockedJade = 0;
    const settledCastIds = [];

    for (const entry of catches) {
      const token = String(entry?.catchToken ?? '').trim();
      if (!token) continue;
      const verified = await verifyShopReceipt(env.HMAC_SECRET, token);
      if (!verified || verified.kind !== 'fish-catch' || verified.uid !== caller.uid || !verified.castId) {
        continue;
      }
      const soldKey = `fishing:sold:${verified.castId}`;
      if (await env.OTP_KV.get(soldKey)) {
        continue; // đã bán trước đó → bỏ qua chống cộng trùng
      }
      const add = Math.max(0, Math.floor(Number(verified.lockedJade) || 0));
      if (add <= 0) continue;
      await env.OTP_KV.put(
        soldKey,
        JSON.stringify({ uid: caller.uid, fishId: verified.fishId, lockedJade: add, iat: Math.floor(nowMs / 1000) }),
        { expirationTtl: 86400 * 90 },
      );
      addedLockedJade += add;
      settledCastIds.push(verified.castId);
    }

    if (addedLockedJade > 0) {
      wallet.jadeLocked += addedLockedJade;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
      await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    }

    return jsonResponse(request, env, 200, {
      ok: true,
      addedLockedJade,
      settledCastIds,
      wallet,
    });
  });
}

/** Mua đồ câu bằng Ngọc trên sổ cái server (Cần Titan 45 Ngọc Khóa OK · Vân Rồng 120 / Kỳ Lân 300 chỉ Ngọc nạp · Mồi Vàng 1 Ngọc Khóa). */
export async function handleFishingBuyGear(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const gearId = String(body?.gearId ?? '').trim();
  const gear = hasOwn(FISHING_JADE_GEAR, gearId) ? FISHING_JADE_GEAR[gearId] : null;
  if (!gear) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-gear' });
  }
  const qty = gear.kind === 'consumable' ? Math.max(1, Math.min(100, Math.floor(Number(body?.quantity) || 1))) : 1;
  const totalCost = gear.price * qty;

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    const totalAvail = wallet.jadePaid + wallet.jadeLocked;
    if (totalAvail < totalCost) {
      return jsonResponse(request, env, 400, { ok: false, error: 'insufficient-jade', required: totalCost, wallet });
    }
    if (!gear.lockedJadeAllowed && wallet.jadePaid < totalCost) {
      return jsonResponse(request, env, 400, { ok: false, error: 'paid-jade-required', required: totalCost, wallet });
    }
    const lockedUsed = gear.lockedJadeAllowed ? Math.min(wallet.jadeLocked, totalCost) : 0;
    const paidUsed = totalCost - lockedUsed;
    wallet.jadeLocked -= lockedUsed;
    wallet.jadePaid -= paidUsed;
    wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
    wallet.freeJadeCoins = wallet.jadeLocked;

    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'fishing-gear',
      uid: caller.uid,
      gearId,
      qty,
      costJade: totalCost,
      lockedUsed,
      paidUsed,
      iat: Math.floor(nowMs / 1000),
    });
    const saved = await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      gearId,
      quantity: qty,
      costJade: totalCost,
      lockedUsed,
      paidUsed,
      wallet: saved,
      receipt,
    });
  });
}

/** Sửa cần Ngọc (phí = 40% giá mua, trả bằng Ngọc Khóa — SPEC mục 3: Titan 18 · Vân Rồng 48 · Kỳ Lân 120). */
export async function handleFishingRepairRod(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch,
) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const rodId = String(body?.rodId ?? '').trim();
  const gear = hasOwn(FISHING_JADE_GEAR, rodId) && FISHING_JADE_GEAR[rodId].kind === 'rod'
    ? FISHING_JADE_GEAR[rodId]
    : null;
  if (!gear) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-rod' });
  }
  const cost = gear.repairLockedJade;

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    if (wallet.jadeLocked < cost) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'insufficient-locked-jade',
        required: cost,
        jadeLocked: wallet.jadeLocked,
        wallet,
      });
    }
    wallet.jadeLocked -= cost;
    wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
    wallet.freeJadeCoins = wallet.jadeLocked;
    const saved = await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      rodId,
      costLockedJade: cost,
      wallet: saved,
    });
  });
}

// ---------- Housing & Furniture (Phần C — 10 Nhà Mới & Nội Thất theo Hạ Tầng) ----------

export const HOUSING_HOUSES = Object.freeze({
  leu_tranh_nho: Object.freeze({
    id: 'leu_tranh_nho', currency: 'xu', price: 6000, limited: false,
    infra: { maxAc: 0, hasWaterHookup: false, hasBathroom: false, hasSeparateKitchen: false, hasLargeLiving: false, hasPianoSpace: false, hasAquariumSpace: false },
  }),
  nha_go_ven_ho: Object.freeze({
    id: 'nha_go_ven_ho', currency: 'xu', price: 18000, limited: false,
    infra: { maxAc: 1, hasWaterHookup: false, hasBathroom: false, hasSeparateKitchen: false, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: false },
  }),
  nha_pho_2_tang: Object.freeze({
    id: 'nha_pho_2_tang', currency: 'xu', price: 45000, limited: false,
    infra: { maxAc: 2, hasWaterHookup: true, hasBathroom: true, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: false },
  }),
  biet_thu_vuon: Object.freeze({
    id: 'biet_thu_vuon', currency: 'xu', price: 90000, limited: false,
    infra: { maxAc: 3, hasWaterHookup: true, hasBathroom: true, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: true },
  }),
  can_ho_cao_cap: Object.freeze({
    id: 'can_ho_cao_cap', currency: 'jade', price: 240, limited: false,
    infra: { maxAc: 2, hasWaterHookup: true, hasBathroom: false, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: false },
  }),
  penthouse_ho_tay: Object.freeze({
    id: 'penthouse_ho_tay', currency: 'jade', price: 450, limited: false,
    infra: { maxAc: 3, hasWaterHookup: true, hasBathroom: true, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: false },
  }),
  biet_thu_bien: Object.freeze({
    id: 'biet_thu_bien', currency: 'jade', price: 650, limited: false,
    infra: { maxAc: 4, hasWaterHookup: true, hasBathroom: true, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: true, hasAquariumSpace: true },
  }),
  lau_dai_ngoc: Object.freeze({
    id: 'lau_dai_ngoc', currency: 'jade', price: 900, limited: false,
    infra: { maxAc: 4, hasWaterHookup: true, hasBathroom: true, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: true, hasAquariumSpace: true },
  }),
  nha_banh_gung: Object.freeze({
    id: 'nha_banh_gung', currency: 'jade', price: 380, limited: true,
    infra: { maxAc: 1, hasWaterHookup: false, hasBathroom: false, hasSeparateKitchen: false, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: false },
  }),
  lau_den_long: Object.freeze({
    id: 'lau_den_long', currency: 'jade', price: 380, limited: true,
    infra: { maxAc: 2, hasWaterHookup: true, hasBathroom: false, hasSeparateKitchen: true, hasLargeLiving: true, hasPianoSpace: false, hasAquariumSpace: false },
  }),
});

export const HOUSING_LIMITED_IDS = Object.freeze(['nha_banh_gung', 'lau_den_long']);

export const HOUSING_SURFACES = Object.freeze({
  surf_go_am: Object.freeze({ priceXu: 500, limited: false }),
  surf_hoc_duong: Object.freeze({ priceXu: 1200, limited: false }),
  surf_hien_dai_trang: Object.freeze({ priceXu: 2000, limited: false }),
  surf_keo_ngot: Object.freeze({ priceXu: 2800, limited: false }),
  surf_bien_xanh: Object.freeze({ priceXu: 4200, limited: false }),
  surf_co_dien_trung_hoa: Object.freeze({ priceXu: 6000, limited: false }),
  surf_tet_do_vang: Object.freeze({ priceXu: 8000, limited: true }),
});

export const HOUSING_FURNITURE = Object.freeze({
  bed_single_wood: Object.freeze({ currency: 'xu', price: 800 }),
  bed_double_cozy: Object.freeze({ currency: 'xu', price: 2200 }),
  bed_princess_cloud: Object.freeze({ currency: 'xu', price: 4200 }),
  bed_bunk_kids: Object.freeze({ currency: 'xu', price: 2600 }),
  wardrobe_small_wood: Object.freeze({ currency: 'xu', price: 1200 }),
  wardrobe_classic: Object.freeze({ currency: 'xu', price: 3200 }),
  mirror_vanity: Object.freeze({ currency: 'xu', price: 1500 }),
  desk_study_oak: Object.freeze({ currency: 'xu', price: 1600 }),
  lamp_night_moon: Object.freeze({ currency: 'xu', price: 750 }),
  lamp_oil_warm: Object.freeze({ currency: 'xu', price: 450 }),
  table_wood_basic: Object.freeze({ currency: 'xu', price: 700 }),
  sofa_warm_fabric: Object.freeze({ currency: 'xu', price: 2400 }),
  sofa_modern_white: Object.freeze({ currency: 'xu', price: 3800 }),
  sofa_royal_jade: Object.freeze({ currency: 'xu', price: 5500 }),
  coffee_table_glass: Object.freeze({ currency: 'xu', price: 1400 }),
  tv_small_desk: Object.freeze({ currency: 'xu', price: 1800 }),
  tv_wall_65: Object.freeze({ currency: 'xu', price: 6800, requirement: 'large_living' }),
  bookshelf_scholar: Object.freeze({ currency: 'xu', price: 2100 }),
  ac_bedroom_mint: Object.freeze({ currency: 'xu', price: 3600, requirement: 'ac_slot' }),
  ac_living_pro: Object.freeze({ currency: 'xu', price: 5200, requirement: 'ac_slot' }),
  washer_front_load: Object.freeze({ currency: 'xu', price: 4800, requirement: 'water_hookup' }),
  dryer_smart: Object.freeze({ currency: 'xu', price: 4500, requirement: 'water_hookup' }),
  bathtub_ceramic: Object.freeze({ currency: 'xu', price: 5400, requirement: 'bathroom' }),
  bathtub_wood_spa: Object.freeze({ currency: 'xu', price: 7200, requirement: 'bathroom' }),
  stove_wood_cozy: Object.freeze({ currency: 'xu', price: 1100 }),
  stove_double_induct: Object.freeze({ currency: 'xu', price: 4600, requirement: 'separate_kitchen' }),
  range_hood_pro: Object.freeze({ currency: 'xu', price: 3900, requirement: 'separate_kitchen' }),
  fridge_silver: Object.freeze({ currency: 'xu', price: 3400 }),
  dining_set_wood: Object.freeze({ currency: 'xu', price: 2900 }),
  piano_grand_concert: Object.freeze({ currency: 'jade', price: 85, requirement: 'piano_space' }),
  piano_electric_sea: Object.freeze({ currency: 'xu', price: 12000, requirement: 'piano_space' }),
  aquarium_large_2m: Object.freeze({ currency: 'xu', price: 15000, requirement: 'aquarium_space' }),
  rug_cloud_pastel: Object.freeze({ currency: 'xu', price: 1100 }),
  plant_jade_pot: Object.freeze({ currency: 'xu', price: 650 }),
  pet_bed_bao: Object.freeze({ currency: 'xu', price: 950 }),
  lantern_stand_tet: Object.freeze({ currency: 'xu', price: 2500, limited: true }),
  xmas_tree_glow: Object.freeze({ currency: 'xu', price: 3000, limited: true }),
});

function housingLimitedOpenMap(env) {
  const open = {};
  for (const id of HOUSING_LIMITED_IDS) open[id] = false;
  if (env && env.LIMITED_OPEN_JSON) {
    try {
      const parsed = JSON.parse(env.LIMITED_OPEN_JSON);
      if (parsed && typeof parsed === 'object') {
        for (const id of HOUSING_LIMITED_IDS) {
          if (parsed[id] === true) open[id] = true;
        }
      }
    } catch {
      // fail-closed
    }
  }
  return open;
}

function isHousingLimitedClosed(env, id) {
  if (!HOUSING_LIMITED_IDS.includes(id)) return false;
  return housingLimitedOpenMap(env)[id] !== true;
}

function defaultServerHousingState() {
  return {
    activeHouseId: 'leu_tranh_nho',
    ownedHouses: ['leu_tranh_nho'],
    inventory: [],
    ownedSurfacePacks: { surf_go_am: 1 },
    layouts: {},
    heartsReceived: 0,
    updatedAt: null,
  };
}

async function loadHousingRecord(kv, uid) {
  const raw = await kv.get(`housing:user:${uid}`);
  if (!raw) return defaultServerHousingState();
  try {
    const parsed = JSON.parse(raw);
    const owned = Array.isArray(parsed.ownedHouses)
      ? parsed.ownedHouses.filter((h) => hasOwn(HOUSING_HOUSES, h))
      : ['leu_tranh_nho'];
    if (!owned.includes('leu_tranh_nho')) owned.unshift('leu_tranh_nho');
    const active = hasOwn(HOUSING_HOUSES, parsed.activeHouseId) && owned.includes(parsed.activeHouseId)
      ? parsed.activeHouseId
      : owned[0];
    return {
      activeHouseId: active,
      ownedHouses: owned,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      ownedSurfacePacks:
        parsed.ownedSurfacePacks && typeof parsed.ownedSurfacePacks === 'object'
          ? { surf_go_am: 1, ...parsed.ownedSurfacePacks }
          : { surf_go_am: 1 },
      layouts: parsed.layouts && typeof parsed.layouts === 'object' ? parsed.layouts : {},
      heartsReceived: Math.max(0, Math.floor(Number(parsed.heartsReceived) || 0)),
      updatedAt: parsed.updatedAt ?? null,
    };
  } catch {
    return defaultServerHousingState();
  }
}

async function saveHousingRecord(kv, uid, rec, nowMs) {
  const next = { ...rec, updatedAt: new Date(nowMs).toISOString() };
  await kv.put(`housing:user:${uid}`, JSON.stringify(next));
  return next;
}

function checkServerHouseInfra(house, requirement, currentAcCount = 0) {
  if (!requirement) return { ok: true };
  const inf = house.infra;
  if (requirement === 'water_hookup' && !inf.hasWaterHookup) {
    return { ok: false, error: 'house-missing-water-hookup' };
  }
  if (requirement === 'ac_slot') {
    if (inf.maxAc <= 0) return { ok: false, error: 'house-no-ac-support' };
    if (currentAcCount >= inf.maxAc) return { ok: false, error: 'house-ac-limit-reached' };
  }
  if (requirement === 'bathroom' && !inf.hasBathroom) {
    return { ok: false, error: 'house-missing-bathroom' };
  }
  if (requirement === 'separate_kitchen' && !inf.hasSeparateKitchen) {
    return { ok: false, error: 'house-missing-kitchen' };
  }
  if (requirement === 'large_living' && !inf.hasLargeLiving) {
    return { ok: false, error: 'house-missing-large-living' };
  }
  if (requirement === 'piano_space' && !inf.hasPianoSpace) {
    return { ok: false, error: 'house-missing-piano-space' };
  }
  if (requirement === 'aquarium_space' && !inf.hasAquariumSpace) {
    return { ok: false, error: 'house-missing-aquarium-space' };
  }
  return { ok: true };
}

export async function handleHousingState(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const [housing, wallet] = await Promise.all([
    loadHousingRecord(env.OTP_KV, caller.uid),
    loadBillingWallet(env.OTP_KV, caller.uid, nowMs),
  ]);
  return jsonResponse(request, env, 200, {
    ok: true,
    housing,
    limitedOpen: housingLimitedOpenMap(env),
    wallet,
  });
}

export async function handleHousingBuyHouse(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const houseId = String(body?.houseId ?? '').trim();
  const house = hasOwn(HOUSING_HOUSES, houseId) ? HOUSING_HOUSES[houseId] : null;
  if (!house) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-house' });
  }
  if (house.limited && isHousingLimitedClosed(env, houseId)) {
    return jsonResponse(request, env, 403, { ok: false, error: 'limited-closed' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const housing = await loadHousingRecord(env.OTP_KV, caller.uid);
    if (housing.ownedHouses.includes(houseId)) {
      return jsonResponse(request, env, 400, { ok: false, error: 'already-owned', housing });
    }
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    let paidUsed = 0;
    let nextXuBalance;

    if (house.currency === 'jade') {
      // Mọi nhà Ngọc/LIMITED đều ≥ 240 Ngọc hoặc LIMITED → CHỈ dùng Ngọc nạp (jadePaid)
      if (wallet.jadePaid < house.price) {
        return jsonResponse(request, env, 400, {
          ok: false,
          error: 'paid-jade-required',
          required: house.price,
          jadePaid: wallet.jadePaid,
          wallet,
        });
      }
      paidUsed = house.price;
      wallet.jadePaid -= paidUsed;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    } else {
      // Làn 1.3 (N-003): Trừ Xu trực tiếp từ sổ cái KV phía server, KHÔNG tin `body.xuBalance` từ client!
      if (wallet.xuCoins < house.price) {
        return jsonResponse(request, env, 400, {
          ok: false,
          error: 'insufficient-xu',
          required: house.price,
          xuCoins: wallet.xuCoins,
          wallet,
        });
      }
      wallet.xuCoins -= house.price;
      nextXuBalance = wallet.xuCoins;
      await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    }

    housing.ownedHouses.push(houseId);
    housing.activeHouseId = houseId;
    const savedHousing = await saveHousingRecord(env.OTP_KV, caller.uid, housing, nowMs);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'housing-house',
      uid: caller.uid,
      houseId,
      currency: house.currency,
      price: house.price,
      paidUsed,
      iat: Math.floor(nowMs / 1000),
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      houseId,
      currency: house.currency,
      price: house.price,
      paidUsed,
      nextXuBalance,
      housing: savedHousing,
      wallet,
      receipt,
    });
  });
}

export async function handleHousingBuyFurniture(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const itemId = String(body?.itemId ?? '').trim();
  const item = hasOwn(HOUSING_FURNITURE, itemId) ? HOUSING_FURNITURE[itemId] : null;
  if (!item) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-furniture' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const housing = await loadHousingRecord(env.OTP_KV, caller.uid);
    const house = HOUSING_HOUSES[housing.activeHouseId] ?? HOUSING_HOUSES.leu_tranh_nho;
    const currentAc = Math.max(0, Math.floor(Number(body?.currentAcCount ?? 0)));
    const infraCheck = checkServerHouseInfra(house, item.requirement, currentAc);
    if (!infraCheck.ok) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: infraCheck.error,
        activeHouseId: house.id,
      });
    }

    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    let lockedUsed = 0;
    let paidUsed = 0;
    let nextXuBalance;

    if (item.currency === 'jade') {
      const allowLocked = !item.limited && item.price <= 150;
      if (allowLocked) {
        if (wallet.jadeLocked + wallet.jadePaid < item.price) {
          return jsonResponse(request, env, 400, { ok: false, error: 'insufficient-jade', required: item.price, wallet });
        }
        lockedUsed = Math.min(wallet.jadeLocked, item.price);
        paidUsed = item.price - lockedUsed;
      } else {
        if (wallet.jadePaid < item.price) {
          return jsonResponse(request, env, 400, { ok: false, error: 'paid-jade-required', required: item.price, wallet });
        }
        paidUsed = item.price;
      }
      wallet.jadeLocked -= lockedUsed;
      wallet.jadePaid -= paidUsed;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
      await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    } else {
      // Làn 1.3 (N-003): Trừ Xu trực tiếp từ sổ cái KV phía server, KHÔNG tin `body.xuBalance` từ client!
      if (wallet.xuCoins < item.price) {
        return jsonResponse(request, env, 400, {
          ok: false,
          error: 'insufficient-xu',
          required: item.price,
          xuCoins: wallet.xuCoins,
          wallet,
        });
      }
      wallet.xuCoins -= item.price;
      nextXuBalance = wallet.xuCoins;
      await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    }

    const entryUid = `srv_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    housing.inventory.push({ uid: entryUid, itemId, isDefault: false });
    const savedHousing = await saveHousingRecord(env.OTP_KV, caller.uid, housing, nowMs);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'housing-furniture',
      uid: caller.uid,
      itemId,
      entryUid,
      currency: item.currency,
      price: item.price,
      lockedUsed,
      paidUsed,
      iat: Math.floor(nowMs / 1000),
    });

    return jsonResponse(request, env, 200, {
      ok: true,
      entryUid,
      itemId,
      currency: item.currency,
      price: item.price,
      lockedUsed,
      paidUsed,
      nextXuBalance,
      housing: savedHousing,
      wallet,
      receipt,
    });
  });
}

export async function handleHousingBuySurface(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const packId = String(body?.packId ?? '').trim();
  const pack = hasOwn(HOUSING_SURFACES, packId) ? HOUSING_SURFACES[packId] : null;
  if (!pack) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-surface-pack' });
  }
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    // Làn 1.3 (N-003): Trừ Xu trực tiếp từ sổ cái KV phía server, KHÔNG tin `body.xuBalance` từ client!
    if (wallet.xuCoins < pack.priceXu) {
      return jsonResponse(request, env, 400, {
        ok: false,
        error: 'insufficient-xu',
        required: pack.priceXu,
        xuCoins: wallet.xuCoins,
        wallet,
      });
    }
    wallet.xuCoins -= pack.priceXu;
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);

    const housing = await loadHousingRecord(env.OTP_KV, caller.uid);
    housing.ownedSurfacePacks[packId] = (housing.ownedSurfacePacks[packId] || 0) + 1;
    const savedHousing = await saveHousingRecord(env.OTP_KV, caller.uid, housing, nowMs);
    const receipt = await signShopReceipt(env.HMAC_SECRET, {
      kind: 'housing-surface',
      uid: caller.uid,
      packId,
      priceXu: pack.priceXu,
      iat: Math.floor(nowMs / 1000),
    });
    return jsonResponse(request, env, 200, {
      ok: true,
      packId,
      priceXu: pack.priceXu,
      nextXuBalance: wallet.xuCoins,
      wallet,
      housing: savedHousing,
      receipt,
    });
  });
}

export async function handleHousingSellFurniture(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const entryUid = String(body?.entryUid ?? '').trim();
  if (!entryUid) {
    return jsonResponse(request, env, 400, { ok: false, error: 'missing-entry-uid' });
  }

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const housing = await loadHousingRecord(env.OTP_KV, caller.uid);
    const idx = housing.inventory.findIndex((e) => e && e.uid === entryUid);
    if (idx < 0) {
      return jsonResponse(request, env, 404, { ok: false, error: 'item-not-in-inventory' });
    }
    const entry = housing.inventory[idx];
    if (entry.isDefault) {
      return jsonResponse(request, env, 400, { ok: false, error: 'default-item-unsellable' });
    }
    const item = hasOwn(HOUSING_FURNITURE, entry.itemId) ? HOUSING_FURNITURE[entry.itemId] : null;
    if (!item) {
      return jsonResponse(request, env, 404, { ok: false, error: 'unknown-furniture' });
    }
    if (item.currency === 'jade') {
      return jsonResponse(request, env, 400, { ok: false, error: 'jade-item-unsellable' });
    }
    const refundXu = Math.floor(item.price * 0.5);
    housing.inventory.splice(idx, 1);
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    wallet.xuCoins += refundXu;
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    const savedHousing = await saveHousingRecord(env.OTP_KV, caller.uid, housing, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      entryUid,
      itemId: entry.itemId,
      refundXu,
      nextXuBalance: wallet.xuCoins,
      wallet,
      housing: savedHousing,
    });
  });
}

export async function handleHousingSaveLayout(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const housing = await loadHousingRecord(env.OTP_KV, caller.uid);
    if (typeof body?.activeHouseId === 'string') {
      if (!housing.ownedHouses.includes(body.activeHouseId)) {
        return jsonResponse(request, env, 403, { ok: false, error: 'house-not-owned' });
      }
      housing.activeHouseId = body.activeHouseId;
    }
    if (body?.layouts && typeof body.layouts === 'object') {
      housing.layouts = body.layouts;
    }
    if (Array.isArray(body?.inventory)) {
      housing.inventory = body.inventory.slice(0, 500);
    }
    const savedHousing = await saveHousingRecord(env.OTP_KV, caller.uid, housing, nowMs);
    return jsonResponse(request, env, 200, { ok: true, housing: savedHousing });
  });
}

// ---------- Legal Terms Acceptance (Điều khoản & Quy định v1.1 — lưu bằng chứng uid · version · thời điểm) ----------

export async function handleLegalAccept(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const version = String(body?.version ?? '1.1').trim().slice(0, 16) || '1.1';
  const record = {
    uid: caller.uid,
    version,
    acceptedAt: new Date(nowMs).toISOString(),
  };
  await env.OTP_KV.put(`legal:accept:${caller.uid}`, JSON.stringify(record));
  return jsonResponse(request, env, 200, { ok: true, ...record });
}

export async function handleLegalStatus(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const raw = await env.OTP_KV.get(`legal:accept:${caller.uid}`);
  if (!raw) {
    return jsonResponse(request, env, 200, { ok: true, accepted: false, version: null, acceptedAt: null });
  }
  try {
    const parsed = JSON.parse(raw);
    return jsonResponse(request, env, 200, {
      ok: true,
      accepted: true,
      uid: caller.uid,
      version: parsed.version ?? null,
      acceptedAt: parsed.acceptedAt ?? null,
    });
  } catch {
    return jsonResponse(request, env, 200, { ok: true, accepted: false, version: null, acceptedAt: null });
  }
}

// ---------- Age Compliance & Under-18 60m/day World Playtime (Làn 4 — NĐ 147/2024) ----------

const SERVER_UNDER18_LIMIT_SECONDS = 3600; // 60 phút/ngày trong World cho dưới 18 tuổi

function computeServerAgeFromDobVn(dobYmd, nowMs = Date.now()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dobYmd || '').trim());
  if (!m) return null;
  const by = Number(m[1]);
  const bm = Number(m[2]);
  const bd = Number(m[3]);
  if (bm < 1 || bm > 12 || bd < 1 || bd > 31 || by < 1900) return null;
  const vn = new Date(nowMs + 7 * 3600_000);
  const ny = vn.getUTCFullYear();
  const nm = vn.getUTCMonth() + 1;
  const nd = vn.getUTCDate();
  let age = ny - by;
  if (nm < bm || (nm === bm && nd < bd)) age -= 1;
  return age >= 0 && age <= 125 ? age : null;
}

function isValidServerVnPhone(raw) {
  const clean = String(raw || '').replace(/[\s.-]/g, '').replace(/^\+84/, '0').replace(/^84/, '0');
  return /^0(3|5|7|8|9)\d{8}$/.test(clean);
}

export async function handleComplianceSaveProfile(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 503, { ok: false, error: 'kv-unavailable' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const fullName = String(body?.fullName ?? '').trim().slice(0, 80);
  const dobYmd = String(body?.dobYmd ?? '').trim();
  const phoneVn = String(body?.phoneVn ?? '').replace(/[\s.-]/g, '').replace(/^\+84/, '0').replace(/^84/, '0');
  const ageYears = computeServerAgeFromDobVn(dobYmd, nowMs);
  if (fullName.length < 2 || ageYears === null || !isValidServerVnPhone(phoneVn)) {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-compliance-fields' });
  }
  const ageTier = ageYears < 16 ? 'under16' : ageYears < 18 ? 'age16to17' : 'adult18';
  const guardianName = String(body?.guardianName ?? '').trim().slice(0, 80);
  const guardianPhone = String(body?.guardianPhone ?? '').replace(/[\s.-]/g, '').replace(/^\+84/, '0').replace(/^84/, '0');
  const guardianConsent = Boolean(body?.guardianConsent);
  const childConsent = Boolean(body?.childConsent);

  if (ageTier === 'under16') {
    if (guardianName.length < 2 || !isValidServerVnPhone(guardianPhone) || !guardianConsent) {
      return jsonResponse(request, env, 400, { ok: false, error: 'guardian-consent-required' });
    }
    if (ageYears >= 7 && !childConsent) {
      return jsonResponse(request, env, 400, { ok: false, error: 'child-consent-required' });
    }
  }

  const profile = {
    uid: caller.uid,
    fullName,
    dobYmd,
    ageYears,
    ageTier,
    phoneVn,
    guardianName: guardianName || null,
    guardianPhone: guardianPhone || null,
    guardianConsent,
    childConsent,
    updatedAt: new Date(nowMs).toISOString(),
  };
  await env.OTP_KV.put(`compliance:profile:${caller.uid}`, JSON.stringify(profile));
  return jsonResponse(request, env, 200, { ok: true, profile });
}

export async function handleComplianceGetProfile(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 503, { ok: false, error: 'kv-unavailable' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  let profile = null;
  try {
    const raw = await env.OTP_KV.get(`compliance:profile:${caller.uid}`);
    if (raw) profile = JSON.parse(raw);
  } catch {
    profile = null;
  }
  const ymd = getYmdVn(nowMs);
  const usedSeconds = Math.max(0, Math.floor(Number((await env.OTP_KV.get(`compliance:play:${caller.uid}:${ymd}`)) || 0)));
  const isUnder18 = profile && (profile.ageTier === 'under16' || profile.ageTier === 'age16to17');
  const limitSeconds = isUnder18 ? SERVER_UNDER18_LIMIT_SECONDS : null;
  return jsonResponse(request, env, 200, {
    ok: true,
    profile,
    ymd,
    usedSeconds,
    limitSeconds,
    remainingSeconds: limitSeconds !== null ? Math.max(0, limitSeconds - usedSeconds) : null,
    blocked: limitSeconds !== null && usedSeconds >= limitSeconds,
  });
}

export async function handleComplianceHeartbeat(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 503, { ok: false, error: 'kv-unavailable' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const deltaSeconds = Math.max(1, Math.min(120, Math.floor(Number(body?.deltaSeconds ?? 60))));
  const ymd = getYmdVn(nowMs);

  return withKeyLock(`compliance:${caller.uid}`, async () => {
    let profile = null;
    try {
      const raw = await env.OTP_KV.get(`compliance:profile:${caller.uid}`);
      if (raw) profile = JSON.parse(raw);
    } catch {
      profile = null;
    }
    const ageTier = profile?.ageTier || 'adult18';
    const isUnder18 = ageTier === 'under16' || ageTier === 'age16to17';
    const playKey = `compliance:play:${caller.uid}:${ymd}`;
    const curSec = Math.max(0, Math.floor(Number((await env.OTP_KV.get(playKey)) || 0)));
    const nextSec = curSec + deltaSeconds;
    await env.OTP_KV.put(playKey, String(nextSec), { expirationTtl: 86400 * 3 });
    const limitSeconds = isUnder18 ? SERVER_UNDER18_LIMIT_SECONDS : null;
    const remainingSeconds = limitSeconds !== null ? Math.max(0, limitSeconds - nextSec) : null;
    return jsonResponse(request, env, 200, {
      ok: true,
      uid: caller.uid,
      ageTier,
      ymd,
      usedSeconds: nextSec,
      limitSeconds,
      remainingSeconds,
      blocked: limitSeconds !== null && nextSec >= limitSeconds,
    });
  });
}

// ---------- Daily World Activity Caps (Làn 2 — N-006 / F-03) ----------

const SERVER_DAILY_ACTIVITY_CAPS = Object.freeze({
  hospital_pill: { maxPerDay: 1, rewardXu: 20 },
  hospital_quiz: { maxPerDay: 2, rewardXu: 25 },
  hospital_pet: { maxPerDay: 1, rewardXu: 0 },
  station_checkin: { maxPerDay: 1, rewardXu: 20 },
  library_story: { maxPerDay: 1, rewardXu: 20 },
  bank_interest: { maxPerDay: 1, rewardXu: 50 },
  boba_roleplay: { maxPerDay: 2, rewardXu: 15 },
  arena_win: { maxPerDay: 2, rewardXu: 30 },
  bamboo_harvest: { maxPerDay: 3, rewardXu: 10 },
  food_stall_quiz: { maxPerDay: 3, rewardXu: 20 },
  lucky_wheel: { maxPerDay: 3, rewardXu: 35 },
  idiom_puzzle: { maxPerDay: 2, rewardXu: 25 },
  cultural_quiz: { maxPerDay: 2, rewardXu: 25 },
  delivery_order: { maxPerDay: 5, rewardXu: 35 },
  cathedral_bless: { maxPerDay: 1, rewardXu: 10 },
  temple_wish: { maxPerDay: 1, rewardXu: 10 },
  racetrack_finish: { maxPerDay: 2, rewardXu: 30 },
});

/**
 * Làn 2 (N-006): Đếm và khóa trần ngày phía server theo `uid` + ngày Việt Nam (UTC+7)
 * để đổi máy/đổi trình duyệt không thể farm lại các nút Bệnh viện / Ga / Thư viện / Lôi đài / Vòng quay.
 */
export async function handleClaimDailyActivity(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV || !env.HMAC_SECRET) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const activityKey = String(body?.activityKey ?? '').trim();
  const spec = hasOwn(SERVER_DAILY_ACTIVITY_CAPS, activityKey)
    ? SERVER_DAILY_ACTIVITY_CAPS[activityKey]
    : null;
  if (!spec) {
    return jsonResponse(request, env, 404, { ok: false, error: 'unknown-activity' });
  }

  const ymd = getYmdVn(nowMs);
  const kvKey = `economy:daily:${caller.uid}:${ymd}:${activityKey}`;
  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const curCount = Math.max(0, Math.floor(Number((await env.OTP_KV.get(kvKey)) || 0)));
    if (curCount >= spec.maxPerDay) {
      return jsonResponse(request, env, 409, {
        ok: false,
        error: 'daily-limit-reached',
        activityKey,
        ymd,
        count: curCount,
        maxPerDay: spec.maxPerDay,
        remaining: 0,
      });
    }
    const nextCount = curCount + 1;
    await env.OTP_KV.put(kvKey, String(nextCount), { expirationTtl: 86400 * 3 });
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    if (spec.rewardXu > 0) {
      wallet.xuCoins += spec.rewardXu;
      await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    }
    return jsonResponse(request, env, 200, {
      ok: true,
      activityKey,
      ymd,
      count: nextCount,
      maxPerDay: spec.maxPerDay,
      remaining: Math.max(0, spec.maxPerDay - nextCount),
      rewardXu: spec.rewardXu,
      xuCoins: wallet.xuCoins,
      wallet,
    });
  });
}

// ---------- Safety & Moderation Reports (F2 — Gói Fix 04/12/2026) ----------

const SAFETY_REPORTS_INDEX_KEY = 'safety:reports:index:v1';
const SAFETY_REPORTS_MAX = 200;
const SAFETY_REPORTS_TTL_SECONDS = 90 * 24 * 3600; // lưu 90 ngày
const SAFETY_RATE_LIMIT_PER_HOUR = 20;

export async function handleSafetySubmitReport(request, env, nowMs = Date.now()) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 503, { ok: false, error: 'kv-unavailable' });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, env, 400, { ok: false, error: 'invalid-json' });
  }
  const kind = ['player_report', 'auto_chat_mod', 'bug_report'].includes(body?.kind)
    ? body.kind
    : 'player_report';
  const targetOrCategory = String(body?.targetOrCategory ?? '').trim().slice(0, 100);
  const reason = String(body?.reason ?? '').trim().slice(0, 120);
  const details = String(body?.details ?? '').trim().slice(0, 800);
  if (!targetOrCategory || !reason) {
    return jsonResponse(request, env, 400, { ok: false, error: 'missing-fields' });
  }

  // Giới hạn tần suất theo IP chống spam KV
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const hourBucket = Math.floor(nowMs / 3_600_000);
  const rateKey = `safety:rate:${ip}:${hourBucket}`;
  const curCount = Number((await env.OTP_KV.get(rateKey)) || 0);
  if (curCount >= SAFETY_RATE_LIMIT_PER_HOUR) {
    return jsonResponse(request, env, 429, { ok: false, error: 'rate-limited' });
  }

  // Nếu có Firebase ID token hợp lệ thì gắn kèm uid thật (không bắt buộc để khách vẫn báo cáo được)
  let reporterUid = null;
  try {
    const auth = await authenticateShopCaller(request, env, nowMs);
    if (auth?.uid) reporterUid = auth.uid;
  } catch {
    reporterUid = null;
  }

  const chatContext = Array.isArray(body?.chatContext)
    ? body.chatContext
        .map((line) => String(line ?? '').trim().slice(0, 200))
        .filter(Boolean)
        .slice(-15)
    : [];

  const reportId =
    String(body?.ticketId ?? '')
      .trim()
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 48) || `RPT-${nowMs.toString(36).toUpperCase()}`;

  const entry = {
    id: reportId,
    kind,
    reporterUid,
    reporterName: String(body?.reporterName ?? 'Người chơi').trim().slice(0, 60),
    targetOrCategory,
    reason,
    details,
    sceneName: String(body?.sceneName ?? '').trim().slice(0, 80),
    channel: String(body?.channel ?? '').trim().slice(0, 24),
    chatContext,
    muteDurationMs: Number(body?.muteDurationMs ?? 0) || 0,
    receivedAt: new Date(nowMs).toISOString(),
    receivedAtMs: nowMs,
    status: 'open',
  };

  await env.OTP_KV.put(`safety:report:${reportId}`, JSON.stringify(entry), {
    expirationTtl: SAFETY_REPORTS_TTL_SECONDS,
  });

  let indexList = [];
  try {
    const rawIdx = await env.OTP_KV.get(SAFETY_REPORTS_INDEX_KEY);
    const parsed = rawIdx ? JSON.parse(rawIdx) : [];
    if (Array.isArray(parsed)) indexList = parsed;
  } catch {
    indexList = [];
  }
  const nextIndex = [entry, ...indexList.filter((r) => r && r.id !== reportId)].slice(0, SAFETY_REPORTS_MAX);
  await env.OTP_KV.put(SAFETY_REPORTS_INDEX_KEY, JSON.stringify(nextIndex), {
    expirationTtl: SAFETY_REPORTS_TTL_SECONDS,
  });
  await env.OTP_KV.put(rateKey, String(curCount + 1), { expirationTtl: 3700 });

  return jsonResponse(request, env, 200, {
    ok: true,
    id: reportId,
    receivedAt: entry.receivedAt,
  });
}

export async function handleSafetyAdminListReports(request, env) {
  if (!env || !env.OTP_KV || !env.ADMIN_SECRET) {
    return jsonResponse(request, env, 503, { ok: false, error: 'admin-not-configured' });
  }
  const providedSecret = extractAuthTokenFromHeaders(request, ['X-Admin-Secret', 'Authorization']);
  if (!providedSecret || !(await timingSafeEqualSecret(providedSecret, String(env.ADMIN_SECRET).trim()))) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const url = new URL(request.url);
  const kindFilter = url.searchParams.get('kind');
  const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit') || 50)));
  let reports = [];
  try {
    const rawIdx = await env.OTP_KV.get(SAFETY_REPORTS_INDEX_KEY);
    const parsed = rawIdx ? JSON.parse(rawIdx) : [];
    if (Array.isArray(parsed)) reports = parsed;
  } catch {
    reports = [];
  }
  if (kindFilter) {
    reports = reports.filter((r) => r && r.kind === kindFilter);
  }
  return jsonResponse(request, env, 200, {
    ok: true,
    count: reports.length,
    reports: reports.slice(0, limit),
  });
}

// ---------- Server-side Chat Mute & Violation Tracker (Làn 3.2 — N-010) ----------

const SERVER_CHAT_MUTE_24H_MS = 24 * 60 * 60 * 1000;

export async function handleSafetyChatStatus(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 503, { ok: false, error: 'kv-unavailable' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  let rec = { severeViolations: 0, mutedUntil: 0, blockedSamples: [] };
  try {
    const raw = await env.OTP_KV.get(`safety:chat:${caller.uid}`);
    if (raw) rec = { ...rec, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  const mutedRemainingMs = Math.max(0, Number(rec.mutedUntil || 0) - nowMs);
  return jsonResponse(request, env, 200, {
    ok: true,
    uid: caller.uid,
    severeViolations: Number(rec.severeViolations || 0),
    mutedUntil: mutedRemainingMs > 0 ? Number(rec.mutedUntil) : 0,
    mutedRemainingMs,
  });
}

export async function handleSafetyChatViolation(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 503, { ok: false, error: 'kv-unavailable' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) {
    return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });
  }
  const body = await readJson(request);
  const reason = String(body?.reason ?? 'pii_contact').trim().slice(0, 60);
  const channel = String(body?.channel ?? 'near').trim().slice(0, 24);
  const sample = String(body?.sample ?? '').trim().slice(0, 180);
  const sceneName = String(body?.sceneName ?? '').trim().slice(0, 80);
  const reporterName = String(body?.reporterName ?? caller.uid).trim().slice(0, 60);

  return withKeyLock(`safety:chat:${caller.uid}`, async () => {
    const key = `safety:chat:${caller.uid}`;
    let rec = { severeViolations: 0, mutedUntil: 0, blockedSamples: [] };
    try {
      const raw = await env.OTP_KV.get(key);
      if (raw) rec = { ...rec, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    rec.severeViolations = Math.max(0, Math.floor(Number(rec.severeViolations) || 0)) + 1;
    const samples = Array.isArray(rec.blockedSamples) ? rec.blockedSamples.slice(-4) : [];
    if (sample) samples.push(`[${channel}] ${sample}`);
    rec.blockedSamples = samples;

    let autoReportId = null;
    if (rec.severeViolations >= 3) {
      rec.mutedUntil = Math.max(Number(rec.mutedUntil || 0), nowMs + SERVER_CHAT_MUTE_24H_MS);
      autoReportId = `AUTO-SRV-${nowMs.toString(36).toUpperCase()}`;
      const entry = {
        id: autoReportId,
        kind: 'auto_chat_mod',
        reporterUid: caller.uid,
        reporterName,
        targetOrCategory: caller.uid,
        reason,
        details: 'Server tự khóa chat 24 giờ sau 3 lần vi phạm xin thông tin cá nhân / gạ gẫm.',
        sceneName,
        channel,
        chatContext: rec.blockedSamples.slice(),
        muteDurationMs: SERVER_CHAT_MUTE_24H_MS,
        receivedAt: new Date(nowMs).toISOString(),
        receivedAtMs: nowMs,
        status: 'open',
      };
      await env.OTP_KV.put(`safety:report:${autoReportId}`, JSON.stringify(entry), {
        expirationTtl: SAFETY_REPORTS_TTL_SECONDS,
      });
      let indexList = [];
      try {
        const rawIdx = await env.OTP_KV.get(SAFETY_REPORTS_INDEX_KEY);
        const parsed = rawIdx ? JSON.parse(rawIdx) : [];
        if (Array.isArray(parsed)) indexList = parsed;
      } catch {
        indexList = [];
      }
      await env.OTP_KV.put(
        SAFETY_REPORTS_INDEX_KEY,
        JSON.stringify([entry, ...indexList].slice(0, SAFETY_REPORTS_MAX)),
        { expirationTtl: SAFETY_REPORTS_TTL_SECONDS },
      );
      rec.severeViolations = 0;
      rec.blockedSamples = [];
    }

    await env.OTP_KV.put(key, JSON.stringify(rec), { expirationTtl: 86400 * 30 });
    return jsonResponse(request, env, 200, {
      ok: true,
      uid: caller.uid,
      severeViolations: rec.severeViolations,
      mutedUntil: rec.mutedUntil,
      muted: rec.mutedUntil > nowMs,
      autoReportId,
    });
  });
}

// ---------- Phase 4: Điểm danh tháng & Nhiệm vụ Hằng ngày/Tuần hợp nhất phía server ----------

export const MONTHLY_CHECKIN_REWARDS = Array.from({ length: 30 }, (_, idx) => {
  const day = idx + 1;
  if (day === 30) return { day, xu: 250, jadeLocked: 15, milestone: true, labelVi: 'Mốc 30 ngày' };
  if (day === 21) return { day, xu: 150, jadeLocked: 10, milestone: true, labelVi: 'Mốc 21 ngày' };
  if (day === 14) return { day, xu: 100, jadeLocked: 6, milestone: true, labelVi: 'Mốc 14 ngày' };
  if (day === 7) return { day, xu: 80, jadeLocked: 4, milestone: true, labelVi: 'Mốc 7 ngày' };
  return { day, xu: 20 + (day % 5) * 5, jadeLocked: 0, milestone: false, labelVi: `Ngày ${day}` };
});

export const UNIFIED_SERVER_QUESTS = [
  // Hằng ngày (reset 00:00 giờ VN)
  { id: 'dq_study', period: 'daily', titleVi: 'Học hoặc ôn tập 1 bài tiếng Trung', target: 1, rewardXu: 45, rewardJadeLocked: 0, category: 'study' },
  { id: 'dq_explore', period: 'daily', titleVi: 'Dạo chơi qua 2 khu phố khác nhau', target: 2, rewardXu: 25, rewardJadeLocked: 0, category: 'world' },
  { id: 'dq_fish', period: 'daily', titleVi: 'Câu thành công 3 con cá bất kỳ', target: 3, rewardXu: 35, rewardJadeLocked: 0, category: 'fishing' },
  { id: 'dq_pet', period: 'daily', titleVi: 'Chăm sóc hoặc cho Pet ăn 1 lần', target: 1, rewardXu: 20, rewardJadeLocked: 0, category: 'pet' },
  { id: 'dq_race', period: 'daily', titleVi: 'Hoàn thành 1 chặng Trường Đua 16.000m', target: 1, rewardXu: 40, rewardJadeLocked: 0, category: 'race' },
  // Hằng tuần (reset thứ 2 theo giờ VN)
  { id: 'wq_checkin', period: 'weekly', titleVi: 'Điểm danh tháng đủ 5 ngày trong tuần', target: 5, rewardXu: 120, rewardJadeLocked: 5, category: 'social' },
  { id: 'wq_study', period: 'weekly', titleVi: 'Hoàn thành 5 buổi học / ôn tập FSRS', target: 5, rewardXu: 180, rewardJadeLocked: 8, category: 'study' },
  { id: 'wq_fish', period: 'weekly', titleVi: 'Câu đủ 15 con cá trong 3 khu Hồ/Sông/Biển', target: 15, rewardXu: 150, rewardJadeLocked: 6, category: 'fishing' },
  { id: 'wq_race', period: 'weekly', titleVi: 'Hoàn thành 3 vòng Trường Đua 16.000m', target: 3, rewardXu: 160, rewardJadeLocked: 6, category: 'race' },
];

function getIsoWeekKeyVn(nowMs = Date.now()) {
  const vn = new Date(nowMs + 7 * 3600_000);
  const d = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export async function handleSocialCheckinState(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });

  const ymd = getYmdVn(nowMs);
  const ym = ymd.slice(0, 7);
  const key = `w2:social:checkin:${caller.uid}:${ym}`;
  let rec = { ym, checkedDates: [], totalDays: 0 };
  try {
    const raw = await env.OTP_KV.get(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.checkedDates)) {
        rec = { ym, checkedDates: parsed.checkedDates, totalDays: parsed.checkedDates.length };
      }
    }
  } catch {
    // ignore
  }
  return jsonResponse(request, env, 200, {
    ok: true,
    ym,
    ymd,
    checkedToday: rec.checkedDates.includes(ymd),
    checkedDates: rec.checkedDates,
    totalDays: rec.totalDays,
    rewards: MONTHLY_CHECKIN_REWARDS,
  });
}

export async function handleSocialCheckinClaim(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) {
    return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  }
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });

  const ymd = getYmdVn(nowMs);
  const ym = ymd.slice(0, 7);
  const key = `w2:social:checkin:${caller.uid}:${ym}`;

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    let checkedDates = [];
    try {
      const raw = await env.OTP_KV.get(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.checkedDates)) checkedDates = parsed.checkedDates.slice();
      }
    } catch {
      checkedDates = [];
    }
    if (checkedDates.includes(ymd)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-checked-in-today', ymd, totalDays: checkedDates.length });
    }
    checkedDates.push(ymd);
    const dayIdx = Math.min(30, checkedDates.length);
    const reward = MONTHLY_CHECKIN_REWARDS[dayIdx - 1] || MONTHLY_CHECKIN_REWARDS[0];
    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    wallet.xuCoins = Math.max(0, Math.floor(Number(wallet.xuCoins) || 0)) + reward.xu;
    if (reward.jadeLocked > 0) {
      wallet.jadeLocked = Math.max(0, Math.floor(Number(wallet.jadeLocked) || 0)) + reward.jadeLocked;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
    }
    await env.OTP_KV.put(key, JSON.stringify({ ym, checkedDates, updatedAt: new Date(nowMs).toISOString() }), {
      expirationTtl: 60 * 60 * 24 * 62,
    });
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);
    return jsonResponse(request, env, 200, {
      ok: true,
      ym,
      ymd,
      dayNumber: dayIdx,
      rewardXu: reward.xu,
      rewardJadeLocked: reward.jadeLocked,
      checkedToday: true,
      checkedDates,
      totalDays: checkedDates.length,
      wallet,
    });
  });
}

async function loadUnifiedQuestBuckets(kv, uid, nowMs) {
  const ymd = getYmdVn(nowMs);
  const weekKey = getIsoWeekKeyVn(nowMs);
  const dKey = `w2:social:quests:${uid}:d:${ymd}`;
  const wKey = `w2:social:quests:${uid}:w:${weekKey}`;
  const parseBucket = async (k) => {
    try {
      const raw = await kv.get(k);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          progress: p.progress && typeof p.progress === 'object' ? p.progress : {},
          claimed: Array.isArray(p.claimed) ? p.claimed : [],
        };
      }
    } catch {
      // ignore
    }
    return { progress: {}, claimed: [] };
  };
  const [daily, weekly] = await Promise.all([parseBucket(dKey), parseBucket(wKey)]);
  return { ymd, weekKey, dKey, wKey, daily, weekly };
}

function buildUnifiedQuestList(daily, weekly) {
  return UNIFIED_SERVER_QUESTS.map((q) => {
    const bucket = q.period === 'daily' ? daily : weekly;
    const progress = Math.min(q.target, Math.max(0, Math.floor(Number(bucket.progress[q.id]) || 0)));
    const claimed = bucket.claimed.includes(q.id);
    return { ...q, progress, claimed, completed: progress >= q.target };
  });
}

export async function handleSocialQuestsState(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });

  const { ymd, weekKey, daily, weekly } = await loadUnifiedQuestBuckets(env.OTP_KV, caller.uid, nowMs);
  return jsonResponse(request, env, 200, {
    ok: true,
    ymd,
    weekKey,
    quests: buildUnifiedQuestList(daily, weekly),
  });
}

export async function handleSocialQuestsProgress(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });

  const body = await readJson(request);
  const questId = String(body?.questId ?? '').trim();
  const delta = Math.max(1, Math.min(5, Math.floor(Number(body?.delta ?? 1))));
  const def = UNIFIED_SERVER_QUESTS.find((q) => q.id === questId);
  if (!def) return jsonResponse(request, env, 404, { ok: false, error: 'unknown-quest' });

  return withKeyLock(`quests:${caller.uid}`, async () => {
    const state = await loadUnifiedQuestBuckets(env.OTP_KV, caller.uid, nowMs);
    const bucket = def.period === 'daily' ? state.daily : state.weekly;
    const cur = Math.max(0, Math.floor(Number(bucket.progress[questId]) || 0));
    bucket.progress[questId] = Math.min(def.target, cur + delta);
    const saveKey = def.period === 'daily' ? state.dKey : state.wKey;
    const ttl = def.period === 'daily' ? 60 * 60 * 48 : 60 * 60 * 24 * 14;
    await env.OTP_KV.put(saveKey, JSON.stringify(bucket), { expirationTtl: ttl });
    return jsonResponse(request, env, 200, {
      ok: true,
      questId,
      progress: bucket.progress[questId],
      quests: buildUnifiedQuestList(state.daily, state.weekly),
    });
  });
}

export async function handleSocialQuestsClaim(request, env, nowMs = Date.now(), fetchImpl = fetch) {
  if (!env || !env.OTP_KV) return jsonResponse(request, env, 500, { ok: false, error: 'server-not-configured' });
  const caller = await authenticateShopCaller(request, env, nowMs, fetchImpl);
  if (!caller) return jsonResponse(request, env, 401, { ok: false, error: 'unauthorized' });

  const body = await readJson(request);
  const questId = String(body?.questId ?? '').trim();
  const def = UNIFIED_SERVER_QUESTS.find((q) => q.id === questId);
  if (!def) return jsonResponse(request, env, 404, { ok: false, error: 'unknown-quest' });

  return withKeyLock(`wallet:${caller.uid}`, async () => {
    const state = await loadUnifiedQuestBuckets(env.OTP_KV, caller.uid, nowMs);
    const bucket = def.period === 'daily' ? state.daily : state.weekly;
    if (bucket.claimed.includes(questId)) {
      return jsonResponse(request, env, 409, { ok: false, error: 'already-claimed' });
    }
    const progress = Math.max(0, Math.floor(Number(bucket.progress[questId]) || 0));
    if (progress < def.target) {
      return jsonResponse(request, env, 400, { ok: false, error: 'quest-not-completed', progress, target: def.target });
    }
    bucket.claimed.push(questId);
    const saveKey = def.period === 'daily' ? state.dKey : state.wKey;
    const ttl = def.period === 'daily' ? 60 * 60 * 48 : 60 * 60 * 24 * 14;
    await env.OTP_KV.put(saveKey, JSON.stringify(bucket), { expirationTtl: ttl });

    const wallet = await loadBillingWallet(env.OTP_KV, caller.uid, nowMs);
    wallet.xuCoins = Math.max(0, Math.floor(Number(wallet.xuCoins) || 0)) + def.rewardXu;
    if (def.rewardJadeLocked > 0) {
      wallet.jadeLocked = Math.max(0, Math.floor(Number(wallet.jadeLocked) || 0)) + def.rewardJadeLocked;
      wallet.jadeCoins = wallet.jadePaid + wallet.jadeLocked;
      wallet.freeJadeCoins = wallet.jadeLocked;
    }
    await saveBillingWallet(env.OTP_KV, caller.uid, wallet, nowMs);

    return jsonResponse(request, env, 200, {
      ok: true,
      questId,
      rewardXu: def.rewardXu,
      rewardJadeLocked: def.rewardJadeLocked,
      wallet,
      quests: buildUnifiedQuestList(state.daily, state.weekly),
    });
  });
}

// ---------- Entry ----------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse(request, env, 200, { ok: true, service: 'yubao-api' });
    }
    if (url.pathname === '/send-code' && request.method === 'POST') {
      return handleSendCode(request, env);
    }
    if (url.pathname === '/verify-code' && request.method === 'POST') {
      return handleVerifyCode(request, env);
    }
    if (url.pathname === '/verify-turnstile' && request.method === 'POST') {
      return handleVerifyTurnstile(request, env);
    }
    if (url.pathname === '/shop/validate-purchase' && request.method === 'POST') {
      return handleShopValidatePurchase(request, env);
    }
    if (url.pathname === '/shop/redeem-gift' && request.method === 'POST') {
      return handleShopRedeemGift(request, env);
    }
    if (url.pathname === '/shop/receipts' && request.method === 'GET') {
      return handleShopGetReceipts(request, env);
    }
    if (url.pathname === '/shop/limited' && request.method === 'GET') {
      return jsonResponse(request, env, 200, { ok: true, open: limitedOpenMap(env) });
    }
    if (url.pathname === '/billing/wallet' && request.method === 'GET') {
      return handleBillingGetWallet(request, env);
    }
    if (url.pathname === '/billing/create-order' && request.method === 'POST') {
      return handleBillingCreateOrder(request, env);
    }
    if (url.pathname === '/billing/order-status' && request.method === 'GET') {
      return handleBillingOrderStatus(request, env);
    }
    if (url.pathname === '/billing/cancel-order' && request.method === 'POST') {
      return handleBillingCancelOrder(request, env);
    }
    if (url.pathname === '/billing/webhook/payos' && request.method === 'POST') {
      return handlePayOsWebhook(request, env);
    }
    if (url.pathname === '/billing/webhook/sepay' && request.method === 'POST') {
      return handleSePayWebhook(request, env);
    }
    if (url.pathname === '/billing/admin/confirm-order' && request.method === 'POST') {
      return handleAdminConfirmOrder(request, env);
    }
    if (url.pathname === '/billing/spend-jade' && request.method === 'POST') {
      return handleBillingSpendJade(request, env);
    }
    if (url.pathname === '/billing/salon-gender-change' && request.method === 'POST') {
      return handleSalonGenderChange(request, env);
    }
    if (url.pathname === '/billing/pass/record-activity' && request.method === 'POST') {
      return handlePassRecordActivity(request, env);
    }
    if (url.pathname === '/billing/pass/claim' && request.method === 'POST') {
      return handlePassClaim(request, env);
    }
    if (url.pathname === '/billing/pass/checkin' && request.method === 'POST') {
      return handlePassCheckin(request, env);
    }
    if (url.pathname === '/billing/vip/claim' && request.method === 'POST') {
      return handleVipClaim(request, env);
    }
    if (url.pathname === '/fishing/state' && request.method === 'GET') {
      return handleFishingState(request, env);
    }
    if (url.pathname === '/fishing/cast' && request.method === 'POST') {
      return handleFishingCast(request, env);
    }
    if (url.pathname === '/fishing/resolve' && request.method === 'POST') {
      return handleFishingResolve(request, env);
    }
    if (url.pathname === '/fishing/sell' && request.method === 'POST') {
      return handleFishingSell(request, env);
    }
    if (url.pathname === '/fishing/buy-gear' && request.method === 'POST') {
      return handleFishingBuyGear(request, env);
    }
    if (url.pathname === '/fishing/repair-rod' && request.method === 'POST') {
      return handleFishingRepairRod(request, env);
    }
    if (url.pathname === '/housing/state' && request.method === 'GET') {
      return handleHousingState(request, env);
    }
    if (url.pathname === '/housing/buy-house' && request.method === 'POST') {
      return handleHousingBuyHouse(request, env);
    }
    if (url.pathname === '/housing/buy-furniture' && request.method === 'POST') {
      return handleHousingBuyFurniture(request, env);
    }
    if (url.pathname === '/housing/buy-surface' && request.method === 'POST') {
      return handleHousingBuySurface(request, env);
    }
    if (url.pathname === '/housing/sell-furniture' && request.method === 'POST') {
      return handleHousingSellFurniture(request, env);
    }
    if (url.pathname === '/housing/save-layout' && request.method === 'POST') {
      return handleHousingSaveLayout(request, env);
    }
    if (url.pathname === '/legal/accept' && request.method === 'POST') {
      return handleLegalAccept(request, env);
    }
    if (url.pathname === '/legal/status' && request.method === 'GET') {
      return handleLegalStatus(request, env);
    }
    if (url.pathname === '/compliance/profile' && request.method === 'POST') {
      return handleComplianceSaveProfile(request, env);
    }
    if (url.pathname === '/compliance/profile' && request.method === 'GET') {
      return handleComplianceGetProfile(request, env);
    }
    if (url.pathname === '/compliance/heartbeat' && request.method === 'POST') {
      return handleComplianceHeartbeat(request, env);
    }
    if (url.pathname === '/economy/claim-daily-activity' && request.method === 'POST') {
      return handleClaimDailyActivity(request, env);
    }
    if (url.pathname === '/safety/report' && request.method === 'POST') {
      return handleSafetySubmitReport(request, env);
    }
    if (url.pathname === '/safety/admin/reports' && request.method === 'GET') {
      return handleSafetyAdminListReports(request, env);
    }
    if (url.pathname === '/safety/chat-status' && request.method === 'GET') {
      return handleSafetyChatStatus(request, env);
    }
    if (url.pathname === '/safety/chat-violation' && request.method === 'POST') {
      return handleSafetyChatViolation(request, env);
    }
    if (url.pathname === '/social/checkin-state' && request.method === 'GET') {
      return handleSocialCheckinState(request, env);
    }
    if (url.pathname === '/social/checkin-claim' && request.method === 'POST') {
      return handleSocialCheckinClaim(request, env);
    }
    if (url.pathname === '/social/quests-state' && request.method === 'GET') {
      return handleSocialQuestsState(request, env);
    }
    if (url.pathname === '/social/quests-progress' && request.method === 'POST') {
      return handleSocialQuestsProgress(request, env);
    }
    if (url.pathname === '/social/quests-claim' && request.method === 'POST') {
      return handleSocialQuestsClaim(request, env);
    }
    return jsonResponse(request, env, 404, { ok: false, error: 'not-found' });
  },
};
