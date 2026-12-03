# Task Plan: Yubao World 2D — Theo Hồ Sơ Tổng Hợp (`YUBAO-WORLD-TONG-HOP.md`)

## Goal
Triển khai toàn bộ Yubao World 2D theo nguồn chuẩn duy nhất `YUBAO-WORLD-TONG-HOP.md` (Phần A–G): hoàn thành ngay 3 Việc Làm Ngay (Chat 4 kênh thuần tiếng Việt + lọc cứng gạ gẫm/xin PII · Sửa lỗi chân đạp xe động cơ + trình mẫu duyệt Xe Máy mới · Rà soát kiến trúc Phần E & NĐ 147/2024 vào `findings.md`), rồi đi tiếp tuần tự Giai đoạn 2 → 5 kèm Pháp lý.

## Next Step
Đã hoàn tất toàn bộ **Giai đoạn 2 — Nhà Riêng & Nội Thất (Phần C)**: 10 nhà mới (bỏ 8 mẫu cũ), Tiệm Địa Ốc & Tiệm Nội Thất tách riêng trên Phố Mua Sắm, nội thất phụ thuộc hạ tầng nhà (làm mờ + nêu rõ lý do), 3 lớp bề mặt phòng, đặt lưới 4 hướng, Phòng ngủ tương tác (Tủ Đồ · Gương · Ngủ nghỉ), Bể cá thả cá Sổ Cá, Nhà Của Tôi (chỉ quản lý), Điểm Nhà & thăm nhà bạn bè thả tim, cùng 5 endpoint Worker/KV. Chờ xác nhận của người dùng để chuyển sang **Giai đoạn 3 — Xã hội, Phố & Pháp lý (Phần A + Phần G)**.

## Current Phase
Phase 4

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
- [ ] Đổi biển hiệu phố thường sang tiếng Việt (chỉ giữ chữ Hán ở Khu người Hoa & Khu Học), kéo dài phố tối thiểu ~3.600px với mật độ nội dung mỗi ~600px
- [ ] Thiết kế lại nhà chức năng + chủ/nhân viên NPC tương tác (trình mẫu 1 quán duyệt trước)
- [ ] Minimap sống thay nút Bản đồ tròn + bản đồ 3 cấp (Thành phố / Khu / Quận) có mũi tên dẫn đường
- [ ] Cụm nút dưới avatar (Đổi Quận · Điểm danh tháng · Sổ Hướng Dẫn người mới) + Nhiệm vụ hằng ngày & tuần hợp nhất phía server + Hồ sơ người chơi (Theo dõi · Chat riêng · Chặn · Báo cáo)
- [ ] Pháp lý: gắn nguyên văn Điều khoản & Quy định bản 1.1 (Phần G) bắt buộc bấm Chấp nhận khi tạo tài khoản (lưu uid · version · thời điểm trên Worker/KV) + mục đọc lại trong Cài đặt + cơ chế tuân thủ NĐ 147/2024 (60p/ngày <18t, khuyến cáo 180p liên tục góc trên + nhắc 3h/mỗi 1h, xác thực SĐT, dưới 16t do phụ huynh đăng ký)
- **Status:** pending

### Phase 5: Giai đoạn 4 — Xe, Pet & Khu Gara / Trường Đua (Phần D)
- [ ] Sau khi duyệt mẫu Xe Máy: vẽ lại toàn bộ xe đẹp/chi tiết + chở được người chơi khác theo số ghế + phân loại tốc độ cứng (Đi bộ 5 < Chạy 9 < Xe Đạp 15 ... < Phi Kiếm 180 km/h) + xe hiếm Huyền Thoại (Siêu Xe 1.200, Trực Thăng 2.000, vẽ lại Phi Kiếm)
- [ ] Hệ thống Pet mở rộng (Mèo, Corgi, Thỏ, Vịt, Vẹt, Rùa, Hamster, Cáo) + đồ riêng cho pet + nhà pet trong Nhà Riêng + độ đói & thoại tiếng Việt + điểm thân thiết
- [ ] Thiết kế lại Gara/Showroom + Trường Đua đường dài 15.000–20.000px/vòng (3 chế độ: Đua NPC · Đua bạn bè 6 người · Time Trial, drift tích boost + núp gió)
- **Status:** pending

### Phase 6: Giai đoạn 5 — Khu Phố Giải Trí: Rạp Phim YouTube & Quán Café 3 Tầng (Phần E & F)
- [ ] Rạp Phim (YouTube IFrame Player API chính thức · phòng công cộng danh sách duyệt sẵn · phòng riêng bạn bè dán link đồng bộ chủ phòng · không tìm kiếm mở · quầy bắp rang/nước ngọt Xu)
- [ ] Quán Café 3 tầng có ghế ngồi chat thật + nhạc CC0/Pixabay kèm hồ sơ giấy phép hiển thị bảng "Đang phát" + jukebox 20 Xu/lượt (hàng chờ tối đa 5 bài)
- **Status:** pending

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
