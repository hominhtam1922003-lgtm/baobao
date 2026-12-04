# Checklist Triển khai Production & Mobile App (Chi phí 0đ)

Tài liệu tóm tắt các lệnh triển khai cuối cùng khi bạn sẵn sàng đẩy Yubao (kèm Bao 3D Pop Mart + Shop bảo mật) lên bản chính thức và đóng gói App Android/iOS.

## 1. Cập nhật Firestore Security Rules (1 phút)
1. Mở [Firebase Console](https://console.firebase.google.com/) -> dự án `baobao-b23ad` -> **Firestore Database > Rules**.
2. Dán toàn bộ nội dung file `firestore.rules` (bổ sung kiểm tra chỉ số `xp >= 0`, `streak >= 0`, `level >= 1` hợp lệ trên `publicProfiles`) -> bấm **Publish**.

## 2. Triển khai Cloudflare Worker Shop API (2 phút, 0đ - 100.000 req/ngày)
Cách nhanh nhất: mở Cloudflare Dashboard -> **Workers & Pages** -> **`yubao-otp`** -> **Edit code** -> dán toàn bộ `otp-worker/src/worker.js` -> **Deploy** (hoặc dùng `npx wrangler deploy` trong `otp-worker/` sau khi điền đúng `OTP_KV` id vào `wrangler.toml`).

Các endpoint sẵn sàng:
- `GET /health`
- `POST /send-code` & `POST /verify-code`
- `POST /verify-turnstile`
- `POST /shop/validate-purchase` (xác thực Firebase ID Token RS256 qua `Authorization: Bearer`, đối chiếu đủ 70/70 giá gốc, khóa mua trùng và lưu biên lai HMAC-SHA256 vào `OTP_KV`)
- `POST /shop/redeem-gift` (xác thực Firebase ID Token RS256, khóa chống nhập trùng theo `uid` thật và lưu biên lai vào `OTP_KV`)
- `GET /shop/receipts` (trả lại danh sách biên lai HMAC đã lưu trên `OTP_KV` cho đúng tài khoản đang gọi)

*(Lưu ý kiến trúc: Xu Tre học miễn phí là tiền luyện tập offline-first trên IndexedDB. Với tiền nạp thật — `Ngọc Tre` / `Pass Tháng` — hệ thống chỉ cộng số dư trực tiếp từ webhook chính thức của **SePay** hoặc **PayOS** trên sổ cái `OTP_KV` của Worker, tuyệt đối không nhận số dư từ client.)*

## 2B. Bật đối soát VietQR MB Bank tự động (Chọn 1 trong 2 nguồn chính thức)

Tài khoản MB Bank mặc định trong Worker là `0866688454` (`HO MINH TAM`, BIN `970422`). Khách mở **app Ngân hàng VN** hay **ví MoMo / ZaloPay** đều quét trực tiếp mã VietQR này để chuyển khoản 0đ; mỗi đơn tự sinh mã giao dịch riêng dạng `YUBAOxxxxxx`.

### Cách 1 (Nhanh nhất, có gói Miễn phí 0đ cho MB Bank cá nhân): **SePay.vn**
1. Đăng ký tài khoản tại [sepay.vn](https://sepay.vn) -> mục **Ngân hàng** -> liên kết trực tiếp tài khoản **MB Bank `0866688454`** theo hướng dẫn chính thức trên SePay.
2. Vào **Tích hợp Webhooks** -> **Thêm Webhook**:
   - **URL Webhook**: `https://<worker-cua-ban>/billing/webhook/sepay`
   - **Sự kiện**: Chỉ khi có tiền vào (`In`)
   - **Kiểu chứng thực**: `API Key` -> nhập 1 chuỗi bí mật dài bất kỳ (ví dụ tự tạo 32 ký tự).
3. Vào Cloudflare Dashboard -> Worker `yubao-otp` -> **Settings > Variables and Secrets** -> thêm Secret:
   - `SEPAY_API_KEY` = đúng chuỗi API Key bạn vừa đặt trên SePay.
4. *(Tùy chọn)* Thêm Secret `ADMIN_SECRET` nếu muốn có endpoint `POST /billing/admin/confirm-order` để tự duyệt tay khi khách quên ghi mã `YUBAOxxxxxx`.

### Cách 2 (Chính thức của Casso): **PayOS**
1. Đăng ký tại [my.payos.vn](https://my.payos.vn) -> liên kết trực tiếp tài khoản **MB Bank** -> tạo Kênh thanh toán để lấy 3 khóa `Client ID`, `API Key`, `Checksum Key`.
2. Trỏ Webhook URL trên PayOS về: `https://<worker-cua-ban>/billing/webhook/payos`.
3. Thêm 3 Secret trên Cloudflare Worker `yubao-otp`: `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`.

## 3. Lưu trữ file `.glb` mở rộng trên Cloudflare R2 (khi > 10 MB, 0đ băng thông)
1. Tạo bucket `yubao-models` trên Cloudflare R2 (Free Tier: 10 GB lưu trữ, 0đ băng thông tải ra) và bật Public URL (ví dụ `https://cdn.yubao.online/models/`).
2. Nén mọi file `.glb` mới bằng Draco khóa UV 16-bit trước khi tải lên:
   ```powershell
   npx @gltf-transform/cli draco input.glb public/models/<id>.glb --method edgebreaker --quantize-position 14 --quantize-normal 10 --quantize-texcoord 16
   ```
3. Điền URL hoặc đường dẫn vào `glbPath` trong `src/services/bao3d/catalog3d.ts`.

## 4. Gắn xương & hoạt ảnh Mixamo cho `bao-master-raw.glb` (tùy chọn, 0đ)
Xem chi tiết tại `tools/blender/README.md`:
1. Đưa `tools/blender/bao-master-raw.glb` qua Blender -> xuất FBX -> tải lên Adobe Mixamo lấy `Idle`, `Waving`, `Victory`, `Sitting`.
2. Chạy `blender --background --python tools/blender/setup_bao_from_glb.py -- tools/blender/bao-mixamo.fbx`.
3. Engine `src/services/bao3d/glbRig.ts` sẽ tự phát hiện xương + `AnimationMixer` và bật chế độ `✨ 3D Master` ngay lập tức.

## 5. Đóng gói App Android / iOS từ chính web hiện tại bằng Capacitor (0đ công cụ)
File cấu hình `capacitor.config.json` đã tạo sẵn (`appId: online.yubao.app`, `webDir: dist`). Khi sẵn sàng build app:
```powershell
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
*(Chú ý: trên Android/iOS chỉ cần thêm plugin Google Play Billing / Apple IAP và gọi về Worker xác thực hóa đơn để cấp Ngọc Tre / Study Pass.)*


---

## Hồ sơ hạ tầng triển khai (Ghi nhận Làn 0 — 04/12/2026)

- **Web tĩnh (GitHub Pages):** Tự động qua `.github/workflows/deploy-pages.yml` — chạy `npm test` → `npm run build` → Playwright QA (`qa/world.spec.ts` + `qa/onboarding.spec.ts`) → Deploy Pages → Hậu kiểm live xác nhận `sw.js` chứa đúng `CACHE_NAME` của bản vừa phát hành.
- **Cloudflare Worker (`otp-worker/`):** Hiện đang deploy **thủ công ngoài CI** (`otp-worker/wrangler.toml` trong repo là file mẫu placeholder không chứa KV namespace ID / secrets thật). Mọi thay đổi ở `otp-worker/src/worker.js` cần deploy thủ công bằng Wrangler có cấu hình KV/secret thật.
- **Firestore Security Rules (`firestore.rules`):** Hiện cũng deploy **thủ công qua Firebase Console / CLI ngoài CI**. Mỗi khi sửa `firestore.rules` (đặc biệt Làn 1.2 khóa `passXp`), phải đối chiếu xác nhận bản rules live khớp với commit trong repo trước khi mở nạp thật.
