# Progress Log — Tính Năng Câu Cá Hán Tự (Yubao World 2D)

## Session 2026-12-03 — Khảo Sát & Lập Kế Hoạch (Phase 1)
- **Thời gian:** 2026-12-03 20:06 (+07:00)
- **Hoàn thành:**
  - Đọc trọn vẹn `SPEC-CAU-CA-YUBAO.md` (bản sửa 2 ngày 03/12/2026) và các skill bắt buộc (`planning-with-files`, `writing-plans`, `quy-chuan-asset-2d-yubao`, `verification-before-completion`).
  - Khảo sát toàn bộ phần liên quan: `otp-worker/src/worker.js` + `worker.test.mjs`, `src/services/shopCatalog.ts`, `shopPrices.test.ts`, `billingApi.ts`, `db.ts`, `srsEngine.ts`, `achievements.ts`, `achievements.test.ts`, `audioPlayer.ts`, `src/world2d/worldMaps.ts`, `types.ts`, `WorldScreen.ts`, `qa/*.spec.ts`.
  - Ghi nhận phát hiện vào `findings.md` và lập kế hoạch 6 đợt tại `docs/superpowers/plans/2026-12-03-cau-ca-han-tu-yubao.md`.
  - Cập nhật `task_plan.md` theo đúng định dạng `planning-with-files`.
- **Trạng thái:** Đã chốt & triển khai Đợt 1, Đợt 2 và Cổng Mẫu Đợt 3!

## Đợt 1, 2 & Cổng Mẫu Đợt 3 — 2026-12-03 20:27–20:50 (+07:00)
- **Đợt 1 (complete):**
  - Tách ví server `jadePaid` / `jadeLocked` (tương thích ngược `jadeCoins` / `freeJadeCoins`), quy tắc `isLockedJadeAllowed` & `paid-jade-required` trong `otp-worker/src/worker.js`, `db.ts`, `billingApi.ts`, `shopApi.ts`, `srsEngine.ts`.
  - Nâng toàn bộ giá Xu mục 7 (`scaleShopXuPrice`) đồng bộ `shopCatalog.ts`, `worker.js`, `world2d/types.ts`; giữ nguyên 100% giá Ngọc.
  - Đổi tên hiển thị `"Xu Tre"` → `"Xu"`, `"Ngọc Tre"` → `"Ngọc"` trên 35 file (giữ nguyên mọi key dữ liệu) + hiển thị 3 số dư (`Xu | 💎 Ngọc nạp | 🔒 💎 Ngọc Khóa`) trên HUD World.
- **Đợt 2 (complete):**
  - Tạo `src/world2d/fishingCatalog.ts` + `fishingCatalog.test.ts` (81 loài cá, 8 cần, 8 dây, 3 mồi, 3 túi câu, công thức giằng cá/hao bền/sửa cần).
  - Thêm 6 endpoint `/fishing/*` (`state`, `cast`, `resolve`, `sell`, `buy-gear`, `repair-rod`) vào `otp-worker/src/worker.js` + test toàn diện cổng 200 / trần 3 / trần 100 / 鲲 3 con / chống bán trùng `catchToken` trong `worker.test.mjs`.
  - Tạo `src/services/fishingApi.ts` (fail-closed ở chế độ Khách/Offline).
- **Đợt 3 (chờ duyệt mẫu mỹ thuật):**
  - Tạo `src/world2d/fishingArt.ts` (mẫu 3 cá `鲤鱼` / `黄金锦鲤` / `鲲`, mẫu Tiệm Cá `渔具鱼市` ngày/đêm, mẫu Cần Tre & Cần Vân Rồng xếp chồng khớp tay nhân vật Chibi Z=13).
  - Gắn Tiệm Cá Hồ Tây vào `street_lakeside` (`worldMaps.ts`, `worldArt.ts`, `WorldScreen.ts`).
  - Chụp ảnh thật tại `http://127.0.0.1:5174/#/` (0 lỗi console, 0 lỗi mạng); chỉnh giãn chữ khung 1 trên Bảng Mẫu.
  - Lưu ý QA: `npm.cmd run qa` build exit 0 nhưng máy thiếu binary Playwright `chromium_headless_shell-1255`.

## Đợt 4, 5 & 6 (Hoàn tất 6/6) — 2026-12-03 20:52–21:11 (+07:00)
- **Đợt 4 (complete):**
  - Nâng cấp `src/world2d/fishingArt.ts` lên đủ 21 hình thái sinh học cho 81 loài cá + 8 ngoại hình cần câu.
  - Xây `src/world2d/fishingAudio.ts` (WebAudio 0 file ngoài: 8 tiếng kéo dây theo cấp cần + 5 tiếng nền chung) + `fishingAudio.test.ts` (2/2 pass).
  - Xây không gian câu cá Top-Down 2D rộng lớn `src/world2d/fishingZoneView.ts` (1760×1040) cho 3 khu (**Ao Sen Hồ Tây · Bến Sông Ngọc Bảo · Vịnh Biển Bắc Minh**) theo đúng ảnh mẫu: ao/sông/biển rộng, 3 cầu gỗ, 12 bạn câu NPC đứng quanh 4 phía & trên cầu, hoa đăng trôi, đèn đường, ghế đá, hải đăng, Mini-map góc phải trên, Tiệm Cá ngay bờ phải.
- **Đợt 5 (complete):**
  - Xây `src/world2d/fishingState.ts` (+ `fishingState.test.ts` 5/5 pass), `src/world2d/fishShopModal.ts` (4 tab Bán cá · Mua cần/dây/mồi/túi · Sửa cần 40% · Phế liệu 10%), `src/world2d/fishDexModal.ts` (Sổ Cá 81 loài +20 Xu lần đầu + nút nghe phát âm).
  - Gắn 2 huy hiệu sưu tầm `fish-river-30` (30 Cá Sông) & `fish-sea-51` (51 Cá Biển) vào `src/services/achievements.ts` (+ `achievements.test.ts` 13/13 pass).
  - Nối hoàn chỉnh vào `WorldScreen.ts` (bến câu/Tiệm Cá Hồ Tây + nút vào thẳng 3 khu câu trong Bản đồ).
- **Đợt 6 (complete — Nghiệm thu cuối):**
  - `pinyinAudit.test.ts`: 7/7 pass (100% câu thoại NPC 3 khu câu & toàn thành phố chuẩn Pinyin).
  - Kiểm thử trực tiếp tại `http://127.0.0.1:5174/#/`: 0 lỗi console, 0 lỗi mạng; chạy trọn vòng lặp thả cần → đứt dây cấp 1 → mua dây mới ở Tiệm Cá → câu trúng `草鱼 (cǎoyú)` Cỡ Khủng (×2,5 = 28 Xu + 20 Xu Sổ Cá) → bán/xem Sổ Cá; sửa nốt 3 tiểu tiết glyph Windows (`HUD_SVG.coin`), vị trí NPC `Gia Bảo` & toast.
  - Lượt chạy tươi cuối: `npm.cmd test` **38/38 file, 288/288 test pass**; `npm.cmd run build` **exit 0** (8.31s).

## 3 Việc Làm Ngay theo `YUBAO-WORLD-TONG-HOP.md` — 2026-12-03 21:24–21:40 (+07:00)
- **Việc #1 (Chat thuần Việt + 4 kênh + lọc cứng PII/gạ gẫm):**
  - Cập nhật `chatModeration.ts` & `chatModeration.test.ts` (8/8 pass): lọc cứng theo mẫu câu + từ khóa xin thông tin cá nhân & gạ gẫm hứa tặng Xu/Ngọc, giới hạn kênh Tổng 1 tin/10s, vi phạm lần 1–2 cảnh báo, lần 3 khóa chat 24h + tự tạo `AutoModerationReport`.
  - Cập nhật `WorldScreen.ts` & `worldEngine.ts`: bỏ hẳn tiếng Trung + Pinyin khỏi chat & 12 câu mẫu, dựng 5 tab `Gần · Khu · Bạn · Tổng · Riêng 1–1`, kênh Gần hiện bong bóng thuần tiếng Việt trên đầu nhân vật.
- **Việc #2 (Sửa lỗi chân đạp xe động cơ + Mẫu duyệt Xe Máy mới):**
  - Thêm `RiderPose = 'ride_moto'` trong `types.ts` & `characterRenderer.ts` (`drawMotoLeg` cố định chân trên gác chân, không quay theo `pedalAngle`); chuyển `xe-may`, `vespa-kem`, `sieu-moto-cyber`, `bach-ma-co-phong` sang `ride_moto` (duy nhất `xe-dap` giữ `ride_bike`).
  - Thiết kế lại toàn bộ `xe-may` trong `vehicles2d.ts` (bóng gầm, ống xả chrome + khói động, vành hợp kim 6 nan + đĩa phanh + kẹp đỏ, phuộc lò xo, lốc máy, thân yếm 3 tông + tem đua, yên da 2 tầng, gác chân khớp giày, gương, kính chắn gió, đèn pha LED chiếu xa ban đêm).
  - Bổ sung test chứng minh `ride_moto` không phụ thuộc `pedalAngle` trong `characterRenderer.test.ts` (3/3 pass).
- **Việc #3 (Rà soát kiến trúc Phần E & NĐ 147/2024):**
  - Ghi báo cáo trung thực, chi tiết vào `findings.md` (chưa sửa kiến trúc).
- **Nghiệm thu tươi:** `npm.cmd test` **38/38 file, 290/290 test pass** · `npm.cmd run build` **exit 0** · trình duyệt `http://127.0.0.1:5174/#/` **0 lỗi console, 0 lỗi mạng**, chụp đủ 4 ảnh thật.

## Giai đoạn 2 — Nhà Riêng & Nội Thất (Phần C · Hoàn tất) — 2026-12-03 21:44–22:15 (+07:00)
- **Catalog & Luật hạ tầng (`housingCatalog.ts`, `housingState.ts`, `housingCatalog.test.ts` 5/5 pass, `types.ts`):**
  - Bỏ 8 mẫu nhà cũ, chốt 10 loại nhà mới (4 Xu: Lều Tranh Nhỏ 6.000 · Nhà Gỗ Ven Hồ 18.000 · Nhà Phố 2 Tầng 45.000 · Biệt Thự Vườn 90.000; 4 Ngọc: Căn Hộ Cao Cấp 240 · Penthouse Hồ Tây 450 · Biệt Thự Biển 650 · Lâu Đài Ngọc 900 [3 tầng · 7 phòng]; 2 LIMITED 380 Ngọc: Nhà Bánh Gừng Giáng Sinh · Lầu Đèn Lồng Tết).
  - 7 bộ bề mặt 3 lớp (Giấy dán tường · Gạch sàn · Trần + đèn trần, 500–8.000 Xu/bộ cho 1 phòng), 37 món nội thất theo phòng/điện máy/chủ đề có Hán tự + Pinyin chuẩn hóa 100% bằng `pinyinEngine` (`pinyinAudit.test.ts` 8/8 pass) + nút phát âm `🔊`.
  - Luật kiểm tra hạ tầng (`checkFurnitureEligibility`): máy giặt (điểm nước), máy lạnh (trần 0–4), bồn tắm (phòng tắm riêng), bếp từ/hút mùi (bếp riêng), TV 65" (nhà ≥2 phòng), đàn Piano (Biệt Thự Biển+), bể cá 2m (Biệt Thự Vườn+).
  - Luật bán lại 50% Xu cho đồ mua thêm; chặn bán đồ mặc định & đồ Ngọc; tính Điểm Nhà + Huy hiệu Bộ sưu tập (+150đ/phòng đủ bộ chủ đề).
- **Server Worker/KV (`otp-worker/src/worker.js`, `worker.test.mjs` 38/38 pass, `housingApi.ts`, `db.ts`):**
  - Thêm 6 endpoint `/housing/state`, `/buy-house`, `/buy-furniture`, `/buy-surface`, `/sell-furniture`, `/save-layout`: xác thực LIMITED fail-closed (`LIMITED_OPEN_JSON`), ép `jadePaid` cho 6 nhà Ngọc/LIMITED, kiểm tra hạ tầng nội thất phía server, chặn bán đồ mặc định/Ngọc, ký biên lai HMAC.
- **Đồ họa & Không gian 2D (`housingArt.ts`, `houseInteriorView.ts`, `housingModals.ts`, `worldArt.ts`, `worldMaps.ts`, `WorldScreen.ts`):**
  - Vẽ mặt tiền 2D riêng cho cả 10 nhà mới, sơ đồ mặt bằng 1–3 tầng, sprite nội thất 2.5D xoay 4 hướng.
  - Mở rộng Phố Mua Sắm (`4400px`) thêm 2 tòa nhà chức năng tách riêng cạnh nhau: **Tiệm Địa Ốc** (Chủ Chú Hùng + NV Minh Thư) & **Tiệm Nội Thất** (Chủ Cô Mai + NV Tuấn Kiệt).
  - Đổi Tủ Kiến Trúc cũ thành **Nhà Của Tôi** (CHỈ quản lý: chọn nhà đang ở · vào nhà · xem phiếu hạ tầng · Điểm Nhà · BXH & thăm nhà bạn bè thả tim ❤️ — không bán nhà).
  - Xây `HouseInteriorView`: chuyển tầng 1–3, chuyển phòng, 3 lớp bề mặt, chế độ `Trang trí lưới` đặt/xoay 4 hướng (phím `R`), Kho Nội Thất, tương tác Phòng ngủ (Tủ quần áo mở thẳng Tủ Đồ · Gương soi · Giường ngủ nghỉ `Zzz` · Bàn học), Bể cá 2m thả cá sống từ Sổ Cá, Piano WebAudio.
  - Sửa dứt điểm 3 lỗi trực quan bắt được khi soi ảnh chụp: hạ `z-index: 48` của `HouseInteriorView` để modal nổi trên cùng, rút gọn + `clip()` nhãn phòng mặt bằng 3 tầng, thay glyph `🛖` sang `🏠`.
- **Nghiệm thu tươi:** `npm.cmd test` **39/39 tệp, 297/297 test pass** · `npm.cmd run build` **exit 0 (8.78s)** · trình duyệt `http://127.0.0.1:5174/#/` **0 lỗi console, 0 lỗi trang, 0 lỗi mạng**, chụp đủ 6 ảnh thật. (Playwright `npm run qa` vẫn thiếu binary `chromium_headless_shell-1255` trên máy như đã ghi ở `findings.md`.)

## Thay thế hoàn toàn Yubao cũ, Cổng Đăng nhập 2D + Điều khoản v1.1 + Khu Người Hoa & Phố Thuần Việt — 2026-12-03 22:17–23:12 (+07:00)
- **Dữ liệu sạch & giữ core hạ tầng:** đổi IndexedDB sang `yubao-world-v2`, tự dọn dữ liệu app cũ 1 lần (`purgeLegacyYubaoLocalData`), gắn cờ kỷ nguyên `gameEpoch: 'yubao-world-2d-v1'` trên `cloudSync.ts` để bỏ qua bản sao lưu Firestore app cũ, tách namespace KV `w2:` cho ví/quà trên Worker, nâng `sw.js` lên `yubao-world-cache-v85`; giữ nguyên `CNAME` (`yubao.online`), GitHub Pages workflow, Firebase Auth + Google + Email/OTP (`yubao-otp` Worker), bảo mật Worker (khóa race, rate limit) và SePay.
- **Đăng nhập 2D + Điều khoản v1.1 bắt buộc + Tạo Nhân Vật gộp:** thiết kế mới `LoginGate.ts` (banner Chibi 2D động, bỏ Bao 3D cũ), gắn nguyên văn 11 mục **Điều khoản & Quy định v1.1** (`LegalModal.ts` + Worker `/legal/accept` & `/legal/status`) bắt buộc tích & bấm Đồng ý trước khi vào game, gỡ `OnboardingGate` app học cũ, gộp đặt tên nhân vật vào `characterCreatorModal.ts`.
- **Luật ngôn ngữ theo khu:** thêm **Khu Người Hoa (`street_chinatown · 唐人街`)** chứa Bánh Bao Mì Kéo, Kẹo Hồ Lô, Lẩu Tứ Xuyên, Rạp Hát Cổ Nhạc; toàn bộ phố thường, nhà trang trí, cổng khu, biển hiệu và bong bóng/khung thoại NPC bên ngoài Khu Người Hoa & Khu Học Viện chuyển 100% thuần tiếng Việt (`isChineseEnvScene`).
- **Nghiệm thu tươi:** `npm.cmd test` **39/39 tệp, 298/298 test pass** · `npm.cmd run build` **exit 0 (9.54s)** · trình duyệt trực tiếp **0 lỗi console, 0 lỗi trang, 0 lỗi mạng** (đủ 5 ảnh thật).

## Đợt 1 — PHẦN 8 (Đường Ray Code — V4 Ironclad Visual Engine, Asset Loader & UI Polish) — 2026-12-04
- **Quy hoạch Repo & Asset Loader `.webp` (`assetLoader.ts`, `assetManifest.ts`, `assetLoader.test.ts` 5/5 pass, `vite.config.ts`):** xóa 2 thư mục lỗi `.gitkeep/.gitkeep` trong `public/layers/thumbs/` và `public/scenes/thumbs/`; tạo đủ khung thư mục V4 (`characters/`, `vehicles/`, `world/tiles/`, `world/buildings/`, `world/props/`, `fishing/gear/`); gỡ nhánh 3D đất sét `bao-clay.webp` ở `BaoMascot.ts` & `OtpGate.ts`; chép 3 ảnh neo RGBA (`nhan-vat_hanfu_blue.png`, `nhan-vat_nam-modern.png`, `nha_lau_den_long.png`); thêm plugin Vite tự quét manifest chống 404 + hỗ trợ Sơn Chroma 2 lớp (`*-mask`/`*-details`) & `hue-rotate` cho 16 xe.
- **Engine Môi Trường, Nước 2.5D & Ngày/Đêm (`fishingZoneView.ts`, `fishingArt.ts`, `worldArt.ts`, `worldEngine.ts`):** xóa sạch nền cỏ caro tối & nước phẳng 1 màu; cỏ xanh cốm `#62B26B–#82CF76`; mặt nước gradient 3 tầng `#45A9C4 -> #2A85A5 -> #1E6A8A` + sóng lăn tăn + vòng sóng lan tỏa + hạt nước bắn + 4 cỡ bóng cá bơi uốn lượn; cầu gỗ 3 tầng (ván `#C48752` có vân/đinh · thành đứng `#8A5830` · cọc có bọt sóng trắng); bóng đổ tiếp đất `rgba(20, 15, 30, 0.28)` dưới chân Nhân vật/NPC/Pet/16 Xe; dây câu Bézier `quadraticCurveTo` chùng/căng động; Ambient chuồn chuồn ban ngày & đom đóm + lớp đêm `rgba(28, 38, 69, 0.45)` + nguồn sáng `#FFB84D` phản chiếu xuống nước ban đêm.
- **Đại tu UI/UX & Xóa 100% Emoji (`WorldScreen.ts`, `hudIcons.ts`, `fishingZoneView.ts`, `fishShopModal.ts`, `fishDexModal.ts`):** chữ trắng `#FFFFFF` có `text-shadow` trên nút màu đậm; Showroom Gara cập nhật thành **16 Phương Tiện 2D** kèm thumbnail sprite thật (0 Emoji); Kho Đồ 14 lớp & 3 nút Mồi thay 100% sang Icon Vector/WebP; thu gọn dòng Khách thành badge `Khách` có tooltip; bong bóng thoại Hán tự + Pinyin nền `#FFFDF7` viền `#5C4033` có đuôi nhọn & nút loa nghe TTS; giảm mờ nền popup (`blur(5px)` + `rgba(15, 23, 42, 0.48)`).
- **Nghiệm thu tươi:** `npm.cmd run build` **exit 0 (6.06s)** · `npm.cmd test` **40/40 tệp, 303/303 test pass** · trình duyệt trực tiếp tại `http://127.0.0.1:5174/#/` **0 lỗi console, 0 lỗi mạng (0/50 request)**.

## Hoàn tất Giai đoạn 3, 4 & 5 (Phase 4–6) — 2026-12-05
- **Giai đoạn 3 — Phố ≥ 3.600px, Điều hướng 3 Cấp, Cụm nút dưới Avatar & Xã hội (`worldMaps.ts`, `worldNavigation.ts`, `worldNavigation.test.ts`, `questsAndCheckinApi.ts`, `socialHubModals.ts`, `otp-worker/src/worker.js`, `worker.test.mjs`, `WorldScreen.ts`):**
  - Kéo dài 5 phố còn ngắn (`street_plaza` 3.800px, `street_school`/`street_lakeside`/`street_nightmarket`/`street_station` 3.600px) → đủ 10/10 khu phố ≥ 3.600px, bỏ chữ Hán thừa ngoài Khu Người Hoa & Học Viện, sửa tên `Hồ Tây`.
  - Xây **Minimap sống** góc trên phải (`drawLiveMinimap`) thay nút Bản đồ tròn + **Bản đồ 3 cấp** (`Thành phố` / `Khu hiện tại & Dẫn đường` / `10 Quận` ≤150 người/Quận) + **Mũi tên dẫn đường** trực tiếp trên canvas `worldEngine.ts`.
  - Thêm cụm nút dưới avatar: `Quận 1..10`, `Điểm danh` (30 ngày + mốc thưởng Ngày 7/14/21/30 đồng bộ KV `/social/checkin-*`), `Nhiệm vụ` (Hằng ngày & Hằng tuần hợp nhất phía server `/social/quests-*`), `Hướng dẫn` (Sổ Hướng Dẫn Người Mới 5 chương).
  - Khôi phục & hoàn thiện thanh xã hội Hồ sơ người chơi trong `openNpcMenu`: **Theo dõi · Kết bạn · Chat riêng 1–1 · Chặn · Báo cáo**.
- **Giai đoạn 4 — Pet 10 loài & Trường Đua 16.000m (`types.ts`, `characterRenderer.ts`, `petSystem.ts`, `petSystem.test.ts`, `houseInteriorView.ts`, `racetrackView.ts`, `racetrackView.test.ts`, `dailyRewardQuota.ts`):**
  - Mở rộng đủ **10 loài Pet** (bổ sung **Thỏ, Vịt, Vẹt, Rùa, Hamster** cùng Gấu Trúc, Mèo, Corgi, Cáo, Tiểu Long) + 6 phụ kiện riêng (thêm Nơ Cổ Pastel, Ba-lô Thám Hiểm) có sprite 2D riêng.
  - Xây `petSystem.ts` quản lý độ no, 5 bậc điểm thân thiết, thoại tiếng Việt tự động theo loài và tương tác **Ổ Pet trong Nhà Riêng**.
  - Xây **Trường Đua 16.000m/vòng** (`racetrackView.ts`) với 3 chế độ (**Đua NPC · Đua Bạn Bè 6 người · Time Trial**), cơ chế **Drift tích Turbo Boost**, **Núp gió Slipstream (+18%)**, chặn xe bay vào đường đua nhựa và cân bằng trần kinh tế Xu (`racetrack_finish`: 2 lần/ngày · tối đa 30 Xu/lần).
- **Giai đoạn 5 — Hoàn thiện Khu Giải Trí (`entertainmentModals.ts`):**
  - Bổ sung **Quầy Bắp Rang & Nước Ngọt (Xu)** cho Rạp Phim YouTube (không tìm kiếm mở).
  - Bổ sung **Hồ sơ Giấy phép Nhạc** hiển thị ngay trên bảng "Đang phát" và lọc chat an toàn `moderateCommunityChat` cho Quán Café 3 tầng.
- **Nghiệm thu tươi:** Sửa dứt điểm lỗi TDZ `engine` khi khởi tạo `WorldScreen`, kiểm chứng trực tiếp trên trình duyệt tại `http://127.0.0.1:5175/#/` đạt 6/6 hạng mục (**0 lỗi console, 0 lỗi trang, 0 lỗi mạng**), chạy lại `npm.cmd test` (**53/53 tệp, 358/358 test pass**) và `npm.cmd run build` (**exit 0**).

## Session Tối 2026-12-05 — Đại Tu Lớp Học 2D + Duolingo ZH/VI + 46 Asset V4 + Chốt Rig Hướng 1 (`sw v102`)
- **Đã hoàn thành & kiểm chứng (`tsc --noEmit && vite build` EXIT 0 · `vitest run` 56/56 tệp · 367/367 test PASS · Live QA 0 lỗi console):**
  1. **Bảo mật Admin & Kết bạn 2 chiều:** Khóa cứng `adminTestKit` chỉ cho duy nhất `hominhtam19021991@gmail.com` (`adminTestKit.test.ts`); sửa lời mời kết bạn 2 chiều trên Firestore (`friends.ts`, `worldSocialModals.ts`, `firestore.rules`).
  2. **Đại tu 8 màn hình học 2D & Xóa giao diện Bao 3D cũ:** Dựng giao diện lớp học Yubao World 2D (`academy2d.css`, `Academy2dUi.ts`), bật Pinyin có màu thanh điệu mặc định + nút bật/tắt 1 chạm (`pinyinLookup.ts`), sửa ghi âm/phát lại chuẩn PCM WAV cho iPadOS/iOS (`recorder.ts`).
  3. **Hệ thống học kiểu Duolingo (`zh/vi`) tích hợp giáo trình thật 4 chặng · 28 chủ đề:**
     - `#/path` (`LearningPathScreen.ts`): Lộ trình uốn lượn + Sổ tay Unit (ngữ pháp + từ vựng bấm nghe) + Boss kiểm tra chặng.
     - `#/duo/unit/:topicId` & `#/duo/mistakes` (`DuoLessonScreen.ts`, `mistakeBank.ts`): 5 Tim, thanh tiến độ vàng khi Combo ≥ 4, 7 dạng bài trộn (nghe hiểu có thẻ TỪ MỚI, dịch Trung→Việt / Việt→Trung, ghép cặp, nhận diện thanh điệu, điền khuyết, luyện nói nhanh), ôn lại câu sai cuối bài, nạp thẻ FSRS + thưởng XP/Xu.
     - `#/pinyin-lab` (`PinyinLabScreen.ts`): Bảng 4 thanh điệu SVG + 21 thanh mẫu + 15 vận mẫu + thử thách nghe 10 câu.
     - `#/match-madness` (`MatchMadnessScreen.ts`): Ghép từ 60 giây nối tiếp 2×5 + kỷ lục cá nhân.
  4. **Thế giới 2D & Bộ Asset V4 đã lên live:**
     - Lên live **26 ngoại thất tòa nhà/nhà riêng `.webp`** tách nền trong suốt (`public/world/buildings/`) + **20 nội thất 16:9 `.webp`** (`public/world/interiors/`).
     - Gỡ bảng gỗ đè giữa mặt tiền tòa nhà (chỉ hiện gợi ý `Vào ... (E)` trên mái khi lại gần) và gỡ chữ cứng trên nội thất địa ốc (`worldArt.ts`).
     - Thêm `BACKDROP_BOTTOM_CROP` theo từng quận trong `assetLoader.ts` → xóa triệt để dải xám ngang phía sau vỉa hè vào ban đêm ở cả 10 quận.
  5. **Chốt Hướng 1 — Nâng cấp Rig Khớp Động trong Code (`characterRenderer.ts`, `characterRenderer.test.ts`):**
     - Đóng hoàn toàn tuyến ghép ảnh AI tĩnh cho frame hành động (`useV4PaperDoll = false` mặc định) sau kiểm định thực tế (ảnh tĩnh chỉ có 1 dáng đứng gây đơ + lệch viền).
     - Nâng cấp rig khớp động 60fps chuẩn [YUBAO-STYLE-BRIEF-RIG-ANTI.md]: viền nâu đậm `#352832` bo tròn (tuyệt đối không `#000000`), bỏ gradient 3D trên đầu/tóc/mắt/áo/cánh/đạo cụ → thay bằng **cel-shading 2–3 tông ấm** & bảng màu pastel ấm đồng bộ 26 tòa nhà mới.
     - Tỉ lệ chuẩn khuôn duyệt: **Nam 43.1%**, **Nữ 45.7%** (`RIG_PROPORTIONS`), pivot chân `(0.5, 1.0)`, trục cổ `headAnchor` giữ cụm đầu đồng khối khi đi/đạp xe/ngồi xe, nâng cấp tóc sau chuẩn mẫu `YUBAO-FIX-TOC-SAU-V2`, giữ nguyên 126+ món đồ.
  6. **PWA Cache:** Nâng `public/sw.js` lên `yubao-world-cache-v102`.

- **Đang làm tới đâu & Cần làm ngày mai (Checklist khi mở lại repo):**
  - [ ] **Deploy thủ công Firebase Rules:** Mở Firebase Console (`baobao-b23ad` → Firestore Database → Rules) dán nội dung `firestore.rules` rồi bấm **Publish** để kết bạn 2 chiều hoạt động trên `yubao.online`.
  - [ ] **Dọn gọn `public/characters/` (~18 MB):** Xác nhận với chủ dự án để xóa hoặc giữ `sheets/` (8.54 MB), `toc/` (3.10 MB), `mat/` (1.82 MB), `lop-do/` (4.44 MB) — chỉ cần giữ `khuon/` (0.06 MB) nếu không dùng Paper-Doll ảnh tĩnh để gói GitHub Pages nhẹ nhanh.
  - [ ] **Tinh chỉnh sâu Rig Hướng 1 & 126+ món đồ:**
    - Soi chi tiết cả **14 kiểu tóc góc Sau (`up`) và góc Ngang (`side`)** cho cả Nam & Nữ (bổ sung chi tiết rẽ lọn/cel-shading sâu hơn cho các kiểu còn lại ngoài `twin_bun` & `ponytail`).
    - Rà lại toàn bộ **12 mũ, 8 kính, 23 phụ kiện cầm tay** và khớp ngồi trên đủ **14 xe** (`vehicles2d.ts`: xe đạp, xe điện, xe máy, Vespa, ô tô, siêu xe, trực thăng, phi kiếm) với trục cổ `headAnchor` mới.
  - [ ] **Nâng cấp tiếp Mỹ thuật V4 theo `DANH-SACH-ASSET-V4.md`:** 9 nhà riêng còn lại, 10 loài Pet đồng bộ viền `#352832`, và đạo cụ đường phố (ghế đá, cây, đèn, xe hàng rong) cùng bảng màu cel-shading ấm.
  - [ ] **Dọn tàn dư chữ `"Bao"` trong giáo trình JSON (`content/`):** Thay các câu ví dụ còn nhắc `我是Bao。` (`r-t1`, `t1-giao-tiep`, v.v.) cho đồng bộ thương hiệu Yubao World 2D.
  - [ ] **Test thực tế trên iPad/iPhone:** Kiểm tra ghi âm WAV, bàn phím ảo và tốc độ tải trên 5 chế độ học Duolingo mới tại `https://yubao.online`.
