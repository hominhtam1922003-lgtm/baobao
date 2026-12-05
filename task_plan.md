# Task Plan: Yubao World 2D — Theo Hồ Sơ Tổng Hợp (`YUBAO-WORLD-TONG-HOP.md`)

## Goal
Triển khai toàn bộ Yubao World 2D theo nguồn chuẩn duy nhất `YUBAO-WORLD-TONG-HOP.md` (Phần A–G): hoàn thành ngay 3 Việc Làm Ngay (Chat 4 kênh thuần tiếng Việt + lọc cứng gạ gẫm/xin PII · Sửa lỗi chân đạp xe động cơ + trình mẫu duyệt Xe Máy mới · Rà soát kiến trúc Phần E & NĐ 147/2024 vào `findings.md`), rồi đi tiếp tuần tự Giai đoạn 2 → 5 kèm Pháp lý.

## Next Step (Cập nhật đêm 05/12/2026 — Đọc ngay khi mở lại repo!)
### Đã xong & đã push lên `main` (`sw v102` · Build EXIT 0 · 56/56 files · 367/367 tests PASS)
- Hoàn tất trọn bộ Giai đoạn 1 → 5 (Câu cá 81 loài, Nhà Riêng 10 mẫu & nội thất đa tầng, 10 Khu Phố ≥ 3.600px, Minimap sống + Dẫn đường + Auto-Walk không teleport, 14 Xe + Trường Đua 16.000m, 10 Pet, Rạp Phim + Quán Café 3 tầng, Pháp lý v1.1 + NĐ 147/2024).
- Đại tu **8 màn hình học 2D** + xây mới **5 chế độ học chuẩn Duolingo ZH/VI** (`#/path`, `#/duo/unit/:topicId`, `#/duo/mistakes`, `#/pinyin-lab`, `#/match-madness`), Pinyin có màu thanh điệu mặc định, ghi âm PCM WAV chuẩn iPadOS/iOS.
- Lên live **26 ngoại thất tòa nhà/nhà riêng `.webp`** + **20 nội thất 16:9 `.webp`**, sửa triệt để dải xám chân backdrop ban đêm cả 10 quận (`BACKDROP_BOTTOM_CROP`), khóa `adminTestKit` chỉ cho `hominhtam19021991@gmail.com`, sửa kết bạn 2 chiều Firestore (`firestore.rules`).
- **Chốt Hướng 1 (Rig khớp động 60fps trong code)** theo `YUBAO-STYLE-BRIEF-RIG-ANTI.md`: viền nâu đậm `#352832` (không `#000000`), cel-shading 2–3 tông ấm (bỏ gradient 3D), bảng màu pastel ấm đồng bộ 26 tòa nhà mới, tỉ lệ đầu/thân **Nam 43.1% / Nữ 45.7%**, trục cổ `headAnchor`, giữ trọn 126+ món đồ.

### Việc cần làm tiếp (Ngày mai & các đợt cải thiện kế tiếp)
1. **Publish `firestore.rules` lên Firebase Console** (`baobao-b23ad` → Firestore Database → Rules) để tính năng Kết bạn 2 chiều hoạt động trên production (`yubao.online`).
2. **Dọn gọn ~18 MB ảnh nhân vật tĩnh không dùng mặc định trong `public/characters/`** (`sheets/`, `toc/`, `mat/`, `lop-do/`) nếu chốt không dùng chế độ xem trước Paper-Doll ảnh tĩnh, giữ `khuon/` (60 KB) làm mẫu tham chiếu để tăng tốc deploy GitHub Pages.
3. **Tinh chỉnh sâu Rig Hướng 1 & 126+ món đồ:**
   - Rà trực quan toàn bộ **14 kiểu tóc** (góc Trước / Ngang / Sau cho cả Nam & Nữ), bổ sung thêm đường rẽ tóc & cel-shading cho các kiểu tóc sau còn lại khớp bộ `YUBAO-FIX-TOC-SAU-V2`.
   - Rà cel-shading & vị trí cho **12 mũ, 8 kính, 23 phụ kiện cầm tay** và khớp ngồi trên đủ **14 phương tiện** (`vehicles2d.ts`) với trục cổ `headAnchor` mới.
4. **Hoàn thiện tiếp các nhóm Asset V4 còn lại** (theo `DANH-SACH-ASSET-V4.md`): 9 nhà riêng còn lại, 10 loài Pet sprite động, đạo cụ đường phố đồng bộ viền `#352832` & cel-shading ấm.
5. **Dọn tàn dư chữ `"Bao"` trong JSON giáo trình (`content/`)** (ví dụ `我是Bao。` ở `r-t1`, `t1-giao-tiep`) và kiểm thử thực tế 5 màn hình Duolingo + ghi âm WAV trên iPad/iPhone thật tại `https://yubao.online`.
6. **Hạ tầng dài hạn:** Khi lượng người chơi đồng thời tăng (200–2.000 online), triển khai WebSocket Durable Objects theo phân tích trong `findings.md`.

### Luật cứng bắt buộc giữ nguyên khi chỉnh sửa sau này
- `adminTestKit` chỉ mở cho `hominhtam19021991@gmail.com`.
- Cấm teleport bản đồ (chỉ `Dẫn đường` và `Tự động đi tới`).
- Thuần tiếng Việt 100% bên ngoài Khu Học Viện và Khu Người Hoa.
- Tuyến sprite-frame AI tĩnh cho nhân vật hành động **ĐÃ ĐÓNG**; chỉ nâng cấp trên rig khớp động `src/world2d/characterRenderer.ts` (viền `#352832`, cel-shading ấm, không `#000000`, không gradient 3D).

## Current Phase
Phase 7 — Post-Launch Visual Polish (Rig Hướng 1 Live · Ready for Tomorrow's Iteration)

## Phases

### Phase 1: VIỆC LÀM NGAY (Chat 4 kênh thuần Việt · Sửa chân xe & mẫu Xe Máy · Rà soát kiến trúc + NĐ 147)
- [x] Đọc toàn bộ `YUBAO-WORLD-TONG-HOP.md` (Phần A–G) và cập nhật `task_plan.md` theo thứ tự mới
- [x] Rà soát trung thực vào `findings.md` (không sửa kiến trúc): (a) đồng bộ người chơi theo Phần E & điểm nghẽn 200/1.000/2.000 online; (b) mức tuân thủ Nghị định 147/2024 theo Phần A mục 12
- [x] Chat thuần tiếng Việt (bỏ hẳn tiếng Trung + pinyin khỏi chat & câu mẫu), 4 kênh Gần/Khu/Bạn/Tổng (Tổng giới hạn 1 tin/10s) + Chat riêng 1–1, bộ lọc cứng xin PII/gạ gẫm (lần 1–2 cảnh báo, lần 3 khóa chat 24h + tự tạo báo cáo) + unit tests (`chatModeration.test.ts` 8/8 pass)
- [x] Sửa lỗi chân đạp trên mọi xe có động cơ (`ride_moto` mới — chân đặt yên trên gác chân, chỉ `xe-dap` đạp bàn đạp) + thiết kế lại **Xe Máy** đẹp/chi tiết làm mẫu duyệt đầu tiên (`characterRenderer.test.ts` 3/3 pass)
- [x] Nghiệm thu: `npm test` (38/38 file, 290/290 test pass) + `npm run build` (exit 0) + 4 ảnh chụp thật (0 lỗi console)
- **Status:** complete

### Phase 2: Giai đoạn 1 — Câu cá (Phần B · Đã hoàn tất 6/6 đợt, giữ nguyên kết quả đã kiểm chứng)
- [x] Đợt 1–6 Câu Cá Hán Tự (81 loài cá, 8 cần, 8 dây, 3 mồi, 3 Túi Câu, ví tách `jadePaid`/`jadeLocked`, 6 endpoint Worker/KV, nâng giá Shop Xu mục 7, đổi tên `Xu`/`Ngọc`, 3 khu câu Top-Down rộng lớn + 3 cầu gỗ + 12 NPC câu cá + Tiệm Cá 4 chức năng + Sổ Cá + 2 huy hiệu + WebAudio 100%)
- **Status:** complete

### Phase 3: Giai đoạn 2 — Nhà Riêng & Nội Thất (Phần C)
- [x] Bỏ 8 mẫu nhà cũ, xây 10 loại nhà mới (4 Xu: 6k/18k/45k/90k · 4 Ngọc: 240/450/650/900 · 2 LIMITED Giáng Sinh/Tết: 380) với 1–3 tầng & phiếu hạ tầng + 5 endpoint Worker/KV (`worker.test.mjs` 38/38 pass)
- [x] Tách Tiệm Địa Ốc & Tiệm Nội Thất riêng trên Phố Mua Sắm (kèm chủ & nhân viên NPC); nội thất phụ thuộc hạ tầng nhà (làm mờ + nêu rõ lý do khi thiếu hạ tầng) + chuẩn hóa 100% Hán tự/Pinyin (`pinyinAudit.test.ts` 8/8 pass)
- [x] Nội thất đa tầng theo lưới 4 hướng (`houseInteriorView.ts`): 3 lớp bề mặt phòng, Phòng ngủ tương tác (giường ngủ · tủ quần áo mở thẳng Tủ Đồ · gương soi · bàn học), Bể cá lớn gắn cá Sổ Cá, Piano WebAudio, Kho Nội Thất (bán lại 50% Xu, chặn đồ mặc định & đồ Ngọc), Nhà Của Tôi (chỉ quản lý), Điểm Nhà & thăm nhà bạn bè thả tim
- [x] Nghiệm thu tươi: `npm test` (39/39 tệp, 297/297 test pass) + `npm run build` (exit 0) + 6 ảnh chụp thật (0 lỗi console, 0 lỗi mạng)
- **Status:** complete

### Phase 4: Giai đoạn 3 — Xã hội, Phố & Pháp lý (Phần A + Phần G)
- [x] Đổi biển hiệu phố thường sang tiếng Việt (chỉ giữ chữ Hán ở Khu người Hoa & Khu Học), kéo dài toàn bộ 10 khu phố tối thiểu 3.600px với mật độ nội dung dày dặn
- [x] Thiết kế lại nhà chức năng + chủ/nhân viên NPC tương tác (Đồn Cảnh Sát, Bệnh Viện, Ngân Hàng, Thư Viện, Tiệm Địa Ốc, Tiệm Nội Thất, Rạp Phim, Quán Café...)
- [x] Minimap sống thay nút Bản đồ tròn + bản đồ 3 cấp (Thành phố / Khu hiện tại / 10 Quận) có mũi tên dẫn đường (`worldNavigation.ts`, `worldNavigation.test.ts`)
- [x] Cụm nút dưới avatar (Đổi 10 Quận · Điểm danh tháng 30 ngày · Nhiệm vụ hằng ngày & tuần hợp nhất phía server Worker/KV · Sổ Hướng Dẫn người mới) + Hồ sơ người chơi (Theo dõi · Kết bạn · Chat riêng · Chặn · Báo cáo)
- [x] Pháp lý: gắn nguyên văn Điều khoản & Quy định bản 1.1 (Phần G) bắt buộc bấm Chấp nhận khi tạo tài khoản + mục đọc lại trong Cài đặt + cơ chế tuân thủ NĐ 147/2024 (60p/ngày <18t phía server, khuyến cáo 180p liên tục góc trên + nhắc 3h/mỗi 1h, khai báo SĐT VN, dưới 16t do phụ huynh đăng ký)
- **Status:** complete

### Phase 5: Giai đoạn 4 — Xe, Pet & Khu Gara / Trường Đua (Phần D)
- [x] 14 mẫu xe 2D sở hữu bền vững (`vehicleOwnership.ts`) + chở NPC/bạn theo số ghế + phân loại tốc độ cứng + xe hiếm Huyền Thoại (Siêu Xe, Trực Thăng, Phi Kiếm)
- [x] Hệ thống Pet mở rộng đủ 10 loài (Gấu Trúc, Mèo, Corgi, Thỏ, Vịt, Vẹt, Rùa, Hamster, Cáo, Tiểu Long) + 6 phụ kiện riêng cho pet + tương tác Ổ Pet trong Nhà Riêng + độ đói, 5 bậc điểm thân thiết & thoại tiếng Việt tự động (`petSystem.ts`, `petSystem.test.ts`)
- [x] Gara/Showroom + Trường Đua đường dài 16.000px/vòng (`racetrackView.ts`, `racetrackView.test.ts`) đủ 3 chế độ (Đua NPC · Đua Bạn Bè 6 người · Time Trial), có Drift tích Turbo Boost + Núp gió Slipstream
- **Status:** complete

### Phase 6: Giai đoạn 5 — Khu Phố Giải Trí: Rạp Phim YouTube & Quán Café 3 Tầng (Phần E & F)
- [x] Rạp Phim (`entertainmentModals.ts` — YouTube IFrame Player API chính thức · phòng công cộng đồng bộ mốc lịch phát · phòng riêng bạn bè dán link/ID trực tiếp · không tìm kiếm mở · quầy bắp rang & nước ngọt mua bằng Xu)
- [x] Quán Café 3 tầng có ghế ngồi chat tiếng Việt qua bộ lọc an toàn `moderateCommunityChat` + bảng "Đang phát" kèm hồ sơ giấy phép minh bạch (ACE Original / CC0) + jukebox 20 Xu/lượt (hàng chờ tối đa 5 bài)
- **Status:** complete

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| Lấy `YUBAO-WORLD-TONG-HOP.md` làm nguồn chuẩn duy nhất thay thế mọi spec lẻ trước đó | Người dùng chốt rõ: mọi mâu thuẫn thì file tổng hợp thắng |
| Tách `ride_moto` khỏi `ride_bike` trong `RiderPose` | Chấm dứt hoàn toàn lỗi chân đạp bàn đạp trên xe máy, Vespa, Siêu Mô Tô, Bạch Mã; chỉ giữ `ride_bike` cho `xe-dap` |
| Trình mẫu 1 hình cho Xe Máy mới trước khi vẽ lại các xe khác | Tuân thủ đúng luật cứng & Phần D1 ("xe máy là MẪU DUYỆT ĐẦU TIÊN") |
| Chỉ báo cáo rà soát kiến trúc Phần E & NĐ 147/2024 vào `findings.md`, chưa sửa kiến trúc ngay | Đúng yêu cầu #3 của người dùng |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| `npm run qa` dừng ở Playwright do máy chưa tải binary `chromium_headless_shell-1255` | 1 | Báo rõ trung thực với người dùng; chạy đầy đủ Vitest + `tsc --noEmit && vite build` + kiểm chứng ảnh thật bằng trình duyệt tích hợp |
