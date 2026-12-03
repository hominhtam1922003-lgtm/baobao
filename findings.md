# Findings — Rà Soát Kiến Trúc (Phần E), Tuân Thủ NĐ 147/2024 (Phần A.12) & Việc Làm Ngay

*Cập nhật: 03/12/2026 — đối chiếu trực tiếp mã nguồn thật, không suy đoán.*

---

## 1. Báo Cáo Rà Soát Kiến Trúc Đồng Bộ Người Chơi (Phần E) — CHỈ BÁO CÁO, CHƯA SỬA

### 1.1. Hiện trạng mã nguồn
- **Kênh sync vị trí người chơi realtime:** **CHƯA CÓ.**
  - `src/world2d/worldEngine.ts` và `src/world2d/fishingZoneView.ts` hiện vận hành 100% cục bộ trên trình duyệt (1 người chơi thật + 5–12 NPC mô phỏng tại chỗ). Chưa có kết nối WebSocket hay broadcast tọa độ `(x, y, dir, vehicle, emote)` giữa nhiều client.
  - `src/services/cloudSync.ts` chỉ đồng bộ **dữ liệu lưu trữ chậm** (tiến độ học, tủ đồ, thẻ ôn SRS, cài đặt) dạng JSON backup chia chunk ~700KB vào Firestore `users/{uid}/chunks` khi đăng nhập / định kỳ lưu bài.
  - `src/services/friends.ts` chỉ đọc/ghi hồ sơ bạn bè tĩnh trên Firestore (chưa có trường thành phố/Quận/khu vực online realtime, chưa có `onSnapshot` theo dõi vị trí).
  - `otp-worker/src/worker.js` + `otp-worker/wrangler.toml` hiện chỉ cấu hình **Cloudflare Worker stateless + 1 namespace `OTP_KV`** (phục vụ HTTP REST: OTP email, Turnstile, Shop, Billing/SePay/PayOS, và 6 route Câu Cá `/fishing/*`). **Chưa khai báo Durable Objects (`[[durable_objects.bindings]]`), chưa có WebSocket upgrade, chưa có khái niệm 10 Quận/thành phố hay AOI.**
- **Tần suất sync vị trí hiện tại:** `0 Hz` (không gửi/nhận tọa độ người chơi khác).
- **Số người chơi thật mỗi client nhận:** `0 người` (chỉ hiển thị NPC cục bộ).

### 1.2. Phân tích điểm nghẽn theo quy mô online (so với chuẩn Phần E)
| Mốc online đồng thời | Điểm nghẽn nếu giữ hạ tầng hiện tại (Worker stateless + KV + Firestore) | Yêu cầu kiến trúc cần nâng ở giai đoạn mở Multiplayer |
|---|---|---|
| **200 online** | • **KV không dùng được cho vị trí realtime:** KV eventual consistency (~60s) và giới hạn ~1 write/giây/key → không thể đồng bộ di chuyển 5–10Hz.<br>• **Firestore vỡ chi phí nếu ép dùng làm kênh vị trí:** 200 người × 200 người nghe × 5Hz = **200.000 reads/giây** (~720 triệu reads/giờ) → lag + cháy ngân sách.<br>• **KV Free Tier (1.000 writes/ngày):** chỉ riêng 200 người câu cá + điểm danh + nhiệm vụ cũng cạn quota ghi KV trong vài phút. | • Nâng Cloudflare Workers Paid + bật **Durable Objects (DO) + WebSocket** (1–2 Quận DO tải mượt 150–200 người).<br>• Chuyển bộ đếm nóng (câu cá, điểm danh, nhiệm vụ, thời gian chơi) sang DO storage hoặc Cloudflare D1 thay vì đốt quota KV. |
| **1.000 online** | • 1 DO đơn lẻ gánh 1.000 kết nối sẽ nghẽn CPU & băng thông fan-out (O(N²) nếu broadcast toàn phòng: 1.000 × 1.000 × 8Hz = 8 triệu msg/giây!).<br>• Mọi hoạt động nhỏ (Đua xe 6 người, Rạp Phim xem chung, Nhà Riêng) nếu nhồi chung vào DO thành phố sẽ làm giật khung hình phố chính. | • Bắt buộc **chia 10 Quận / thành phố** (mỗi Quận = 1 Durable Object ≤ 150 người → 1 thành phố gánh 1.500 người).<br>• Bật **AOI (Area of Interest):** mỗi client chỉ nhận tối đa **~30 người chơi quanh tầm nhìn** (cùng phố/khu + gần tọa độ), gửi 5–10Hz + nội suy chuyển động phía client.<br>• Tách **DO phòng riêng** cho Đua xe (6 người), Rạp Phim, Quán Café, Nhà Riêng. |
| **2.000 online** | • 1 thành phố (10 Quận × 150 = 1.500) đã chạm trần thiết kế → người vào sau bị nghẽn hoặc vỡ trần 150 người/Quận.<br>• Kênh Chat Tổng / thông báo toàn server (cá Siêu hiếm / Thần Thoại `鲲`) nếu fan-out trực tiếp từ từng Quận không có bộ điều phối sẽ trễ hoặc bỏ sót Quận khác. | • Bắt buộc mở **≥ 2 thành phố song song** (mỗi thành phố 10 Quận riêng → 3.000+ chỗ).<br>• Tách **1 Hub/Coordinator tần suất thấp** (hoặc Queue/PubSub) chỉ cho Chat Tổng (1 tin/10s), thông báo cá hiếm, và danh sách sĩ số 10 Quận + trạng thái online bạn bè xuyên Quận (cho nút "Theo dõi"). |

---

## 2. Báo Cáo Mức Tuân Thủ Nghị Định 147/2024/NĐ-CP (Phần A mục 12) — CHỈ BÁO CÁO

| Yêu cầu theo NĐ 147/2024 & Phần A.12 | Hiện trạng trong mã nguồn | Kết luận |
|---|---|---|
| **1. Quản lý thời gian chơi ≤ 60 phút/ngày cho người dưới 18 tuổi trong World** (phần học không giới hạn) | Chưa có trường ngày sinh/nhóm tuổi trong `db.ts`, `OnboardingGate.ts`, `LoginGate.ts` hay Worker KV; chưa có đồng hồ đếm thời gian chơi World phía server và chưa có khóa World sau 60 phút. | **CHƯA CÓ** — cần làm ở Giai đoạn 3 (Pháp lý) |
| **2. Khuyến cáo sức khỏe** *"Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe"* hiện liên tục chữ nhỏ góc trên + nhắc sau 3 giờ và mỗi 1 giờ | Chưa có dòng khuyến cáo trên HUD `WorldScreen.ts` / `fishingZoneView.ts`; chưa có bộ đếm phiên nhắc sau 180 phút và lặp mỗi 60 phút. | **CHƯA CÓ** — cần làm ở Giai đoạn 3 (Pháp lý) |
| **3. Xác thực tài khoản bằng số điện thoại di động Việt Nam** trước khi vào World | `LoginGate.ts` & `OtpGate.ts` hiện chỉ xác thực bằng **Email OTP 6 số** (qua Resend) + Cloudflare Turnstile + đăng nhập Google. Chưa có luồng xác thực SMS/SĐT Việt Nam. | **CHƯA CÓ** — cần tích hợp nhà cung cấp SMS OTP VN (hoặc Firebase Phone Auth) ở Giai đoạn 3 |
| **4. Người dưới 16 tuổi: tài khoản do cha mẹ/người giám hộ đăng ký + lưu họ tên · ngày sinh · SĐT** | Chưa thu thập họ tên thật, ngày sinh, SĐT và chưa có bước xác nhận cha mẹ/người giám hộ khi người dùng khai dưới 16 tuổi. | **CHƯA CÓ** — cần bổ sung vào luồng đăng ký & lưu server ở Giai đoạn 3 |
| **5. Cấm mua bán vật phẩm ảo / đơn vị ảo giữa người chơi** (khoản 5 Điều 57) | Không tồn tại chợ người chơi, không có API chuyển Xu/Ngọc/đồ giữa 2 tài khoản; mọi giao dịch chỉ giữa người chơi ↔ hệ thống. | **ĐÃ ĐẠT** |
| **6. Điều khoản & Quy định bản 1.1 nguyên văn (Phần G) — bấm Chấp nhận mới tạo được tài khoản, lưu bằng chứng server (`uid`, `version`, `timestamp`) + xem lại trong Cài đặt** | `src/components/LegalModal.ts` hiện có 3 tab rút gọn cũ (`privacy` / `terms` / `refund`), chưa chứa nguyên văn bản 1.1 (11 mục), chưa khóa bước đăng ký nếu chưa bấm Chấp nhận, chưa ghi bằng chứng chấp nhận lên Worker/KV. | **CHƯA ĐẦY ĐỦ** — cần thay nguyên văn Phần G & gắn cổng đăng ký ở Giai đoạn 3 |
| **7. An toàn cộng đồng (lọc chat xin thông tin cá nhân / gạ gẫm, chặn & báo cáo)** | Đã có `chatModeration.ts` & `policeReportModal.ts`, nhưng chưa có lọc mẫu câu gạ gẫm hứa tặng Xu/Ngọc, chưa khóa chat 24h ở lần vi phạm thứ 3 và chưa có 4 kênh chat Gần/Khu/Bạn/Tổng thuần tiếng Việt. | **ĐANG THI CÔNG NGAY (Việc Làm Ngay #1)** |

---

## 3. Rà Soát Mã Nguồn Cho Việc Làm Ngay #1 & #2
- **Lỗi chân đạp trên xe có động cơ (`vehicles2d.ts` + `characterRenderer.ts`):**
  - `RiderPose` hiện chỉ có 4 giá trị `'walk' | 'sit_car' | 'ride_bike' | 'float'`.
  - Có **5/16 xe** đang gán `riderPose: 'ride_bike'`: `xe-dap` (đúng là xe đạp), còn 4 xe **`xe-may`**, **`vespa-kem`**, **`sieu-moto-cyber`**, **`bach-ma-co-phong`** đều bị chạy `drawPedalLeg(pedalPhase)` khiến nhân vật đạp chân vòng tròn trên xe máy / mô tô / ngựa!
  - **Cách sửa:** thêm `ride_moto` vào `RiderPose`, chỉ giữ `ride_bike` cho `xe-dap`; chuyển `xe-may`, `vespa-kem`, `sieu-moto-cyber`, `bach-ma-co-phong` sang `ride_moto` (tay giữ ghi-đông/dây cương, thân hơi nghiêng thể thao, **2 chân gập gọn đặt yên cố định lên gác chân**, không quay theo `pedalAngle`!).
  - **Thiết kế lại `xe-may` (mẫu duyệt đầu tiên Phần D1):** bỏ khối vẽ cũ đơn điệu; dựng lại Xe Máy thể thao-cổ điển chi tiết nhiều lớp (bóng gầm, gắp sau + phuộc nhún lò xo, ống xả chrome + khói ống xả hoạt cảnh khi chạy, vành hợp kim 6 nan + đĩa phanh, lốc máy, thân yếm nhiều mảng tô bóng 2–3 tông sắc nét chuẩn `#3B2A2E`, yên da 2 tầng có chỉ khâu, bảng đồng hồ + tay lái + gương chiếu hậu + kính chắn gió, đèn pha LED có chóa + luồng sáng mạnh ban đêm, đèn hậu & xi-nhan sau, gác chân đặt đúng vị trí giày nhân vật!).
- **Chat thuần tiếng Việt & 4 kênh (Phần A mục 1, 4, 10):**
  - `WorldScreen.ts` hiện có `SAFE_CHAT_GROUPS` chứa câu tiếng Trung + Pinyin và không có tab 4 kênh Gần/Khu/Bạn/Tổng.
  - Cần bỏ hoàn toàn chữ Hán + pinyin khỏi chat & câu chat mẫu (100% tiếng Việt), dựng panel 4 tab kênh (**Gần** hiện bong bóng trên đầu · **Khu** mặc định hiện trong panel · **Bạn** nhóm bạn bè · **Tổng** giới hạn **1 tin / 10 giây**) + tab/nút **Chat riêng 1–1** từ danh sách bạn bè.
  - Nâng cấp `chatModeration.ts`: chặn mẫu câu + từ khóa **xin thông tin cá nhân** (SĐT, địa chỉ, trường học, lớp/tuổi/nơi ở, Zalo/FB/IG/TikTok/Discord, rủ chuyển app, rủ gặp ngoài đời) và **gạ gẫm/dụ dỗ** (hứa tặng Xu/Ngọc/đồ để dụ nhắn riêng/ra ngoài game). Vi phạm lần 1–2 cảnh báo rõ; lần 3 **khóa chat 24 giờ (`86_400_000 ms`)** + tự tạo bản ghi báo cáo gửi quản trị (`autoReports`).
- **Ghi chú QA môi trường:** `npm.cmd run qa` build exit 0, Playwright thiếu binary `chromium_headless_shell-1255` trên máy hiện tại.
