# Yubao OTP Worker — mã xác nhận 6 số qua email

Firebase Auth chỉ gửi **link** xác nhận, không gửi mã số. Worker này là dịch
vụ gửi/kiểm **mã 6 số** chạy song song ở tầng app:

```
App ──POST /send-code──▶ Worker ──▶ Resend ──▶ hộp thư người học
App ──POST /verify-code─▶ Worker ──▶ trả token đã ký (HMAC, hạn 15 phút)
App ghi cờ "đã xác minh bằng mã" vào Firestore otpVerifications/{uid}
```

## API

### `POST /send-code` — `{ "email": "a@b.co" }`
- Sinh mã 6 số, lưu **HMAC-SHA256 của mã** (không lưu mã thô) vào KV, hạn 10 phút.
- Chống spam: 1 mã/60 giây/email · tối đa 5 mã/ngày/email · giới hạn theo IP.
- Gửi thư qua Resend từ `MAIL_FROM` (@yubao.online), nội dung tiếng Việt.
- Lỗi: `400 invalid-email` · `429 cooldown {retryAfter}` · `429 daily-limit` ·
  `429 ip-rate-limit` · `502 mail-send-failed`.

### `POST /verify-code` — `{ "email": "a@b.co", "code": "123456" }`
- Đúng mã → `{ ok: true, token, expiresInSeconds }`, mã bị huỷ ngay (dùng 1 lần).
- Sai mã → `400 wrong-code {attemptsLeft}`; sai lần 5 → `too-many-attempts` + huỷ mã.
- Hết hạn/chưa gửi → `400 code-expired`. Sai định dạng → `400 invalid-input`.

### `POST /verify-turnstile` — `{ "token": "<token từ widget>" }`
Chống bot cho form đăng ký: app nhúng widget Cloudflare Turnstile, lấy token
rồi gửi sang đây **trước khi tạo tài khoản**. Worker gọi siteverify của
Cloudflare bằng `TURNSTILE_SECRET_KEY` (chỉ nằm ở Worker) và trả:
- Token thật → `{ ok: true }`
- Token giả/hết hạn/dùng lại → `{ ok: false, error: "turnstile-rejected", errorCodes: [...] }` (HTTP 200)
- Thiếu token → `400 missing-token` · chưa đặt secret → `500 server-not-configured`

### `GET /health` → `{ ok: true }`

CORS: chỉ origin trong `ALLOWED_ORIGINS` (mặc định `https://yubao.online`).

## Triển khai từng bước

### 1. Đăng ký Resend + xác thực tên miền gửi thư (bắt buộc để gửi từ @yubao.online)
1. Vào https://resend.com → đăng ký tài khoản (miễn phí: 3.000 thư/tháng, 100 thư/ngày).
2. Resend → **Domains** → **Add Domain** → nhập `yubao.online`.
3. Resend hiện 3–4 bản ghi DNS cần thêm (DKIM `TXT`, SPF `TXT`/`MX` cho
   subdomain `send.yubao.online`). Vào trang quản lý DNS của iNET (nơi mua
   tên miền) → thêm đúng các bản ghi đó → quay lại Resend bấm **Verify**
   (thường mất vài phút tới vài giờ để DNS lan truyền).
4. Resend → **API Keys** → **Create API Key** (quyền *Sending access*) → chép
   key (`re_...`) để dùng ở bước 3. **Không** dán key vào chat/repo.

### 2. Tạo KV + deploy Worker (máy nào có Node là được)
```bash
cd otp-worker
npx wrangler login                 # đăng nhập Cloudflare (tài khoản miễn phí đủ dùng)
npx wrangler kv namespace create OTP_KV
# → chép "id" trả về vào wrangler.toml (thay <KV_NAMESPACE_ID_CUA_BAN>)
npx wrangler deploy
# → Worker có địa chỉ dạng https://yubao-otp.<tai-khoan>.workers.dev
```

### 3. Đặt secrets (không nằm trong repo)
```bash
npx wrangler secret put RESEND_API_KEY   # dán key Resend ở bước 1
npx wrangler secret put HMAC_SECRET      # tự nghĩ 1 chuỗi ngẫu nhiên dài ≥ 32 ký tự
npx wrangler secret put TURNSTILE_SECRET_KEY   # secret key ở bước 3b
```

### 3b. Tạo Turnstile widget (chống bot cho form đăng ký)
1. Vào Cloudflare Dashboard (cùng tài khoản đã deploy Worker) → mục
   **Turnstile** → **Add widget**.
2. Widget name: `Yubao Dang Ky` · Hostname: thêm `yubao.online` (và
   `localhost` nếu muốn thử ở máy dev) · Widget Mode: **Managed**.
3. Tạo xong Cloudflare cấp 2 key:
   - **Site Key** (công khai): đưa vào cấu hình phía app (hằng số
     `TURNSTILE_SITE_KEY` trong code app — để công khai là đúng thiết kế
     của Turnstile, không phải bí mật).
   - **Secret Key** (bí mật): đặt vào Worker bằng lệnh
     `npx wrangler secret put TURNSTILE_SECRET_KEY` ở bước 3. **Không**
     dán secret key vào app/repo/chat.
4. Kiểm tra: `curl -X POST https://<worker>/verify-turnstile -H
   'Content-Type: application/json' -d '{"token":"token-gia"}'` phải trả
   `{ ok: false, ... }` (token thật lấy từ widget trên trang đăng ký).

### 4. Kiểm tra sống
```bash
curl https://yubao-otp.<tai-khoan>.workers.dev/health
curl -X POST https://yubao-otp.<tai-khoan>.workers.dev/send-code \
  -H 'Content-Type: application/json' -d '{"email":"email-cua-ban@example.com"}'
# → kiểm tra hộp thư có mã 6 số, rồi thử /verify-code với mã đó.
```

### 5. Nối vào app
Mở `src/services/otp.ts` ở gốc repo, điền hằng số duy nhất:
```ts
export const OTP_WORKER_URL = 'https://yubao-otp.<tai-khoan>.workers.dev';
```
rồi build + push như thường lệ. Trước khi điền, app hiện rõ dòng "Hệ thống
mã xác nhận đang được bật" ở màn hình nhập mã thay vì im lặng.

### 6. Cập nhật Firestore rules
Bản `firestore.rules` ở gốc repo đã có mục `otpVerifications/{uid}` (chỉ chủ
tài khoản ghi được cờ cho chính mình, email trong cờ phải khớp email tài
khoản). Dán lại toàn bộ file lên Firebase Console → Firestore → Rules →
Publish (giống các lần trước).

## Giới hạn gói miễn phí (tính tại 30/11/2026)
- **Resend free:** 100 thư/ngày, 3.000 thư/tháng — đủ cho giai đoạn đầu; đông
  người học thì nâng gói Pro (~$20/tháng) hoặc đổi nhà gửi.
- **Cloudflare Workers free:** 100.000 request/ngày; **KV free:** 100.000
  lượt đọc/ngày, 1.000 lượt ghi/ngày — mỗi lần gửi mã tốn ~4 lượt ghi KV,
  tức ~250 lượt gửi mã/ngày ở gói free. Vượt thì nâng Workers Paid ($5/tháng).

## Ghi chú bảo mật
- Token Worker cấp chỉ chứng minh "email này vừa nhập đúng mã" tại thời
  điểm đó. App dùng nó để ghi cờ xác minh cho **chính tài khoản đang đăng
  nhập**; rules Firestore chặn ghi cờ cho tài khoản người khác (uid + email
  phải khớp chủ). Một người dùng kỹ thuật cao vẫn có thể tự ghi cờ cho
  chính tài khoản của mình mà không cần mã — chấp nhận được vì cờ chỉ ảnh
  hưởng trạng thái kích hoạt của chính họ, không mở quyền dữ liệu nào thêm.
