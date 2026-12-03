# Yubao World 2D — Kế Hoạch Nâng Cấp Toàn Diện Thành Phố Ngọc Bảo

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` (hoặc subagent từng task theo lựa chọn của người dùng) để triển khai lần lượt từng task sau khi người dùng duyệt kế hoạch. Đánh dấu `- [x]` khi hoàn thành từng bước.

**Goal:** Sửa triệt để chất lượng mỹ thuật, tiếng Trung/Pinyin, hệ thống tòa nhà chức năng và đời sống đường phố của **Thành Phố Ngọc Bảo** (gác lại lộ trình Multi-City / Thành Phố 2) theo thứ tự ưu tiên **A → B → C**.

**Architecture:** Giữ nguyên nền tảng Canvas 2D 60 FPS + HTML modals của `src/world2d/` và `src/screens/WorldScreen.ts`, nhưng tách gọn các module mới theo trách nhiệm để tránh phình to `worldArt.ts` (hiện 4.031 dòng) và `WorldScreen.ts` (hiện 3.344 dòng): tạo `pinyinEngine.ts`, `districtBackdrops.ts`, `streetProps.ts`, `npcQuests.ts`, `policeReportModal.ts`, `hospitalModal.ts`, `nightMarketModal.ts`. Mọi hạng mục thiết kế mới tuân thủ quy trình **trình mẫu 1 cái trước → người dùng duyệt → sản xuất hàng loạt**, và kết thúc bằng **Verification Before Completion** (ảnh chụp thật trong game + `npm.cmd test` + `npm.cmd run build`).

**Tech Stack:** TypeScript 5.8, Vite 6, HTML5 Canvas 2D, Vitest 3, Playwright, Firebase/Firestore (tùy chọn cho report), `pinyin-pro` (hoặc từ điển Pinyin offline nội bộ không phụ thuộc mạng).

**Spec:** Phản hồi trực tiếp của người dùng trong phiên 2026-12-03 + `TRANG-THAI-PHO-2D.md` (chỉ lấy phần hiện trạng kỹ thuật; ghi đè Mục 5) + `.agent/skills/quy-chuan-asset-2d-yubao/SKILL.md`.

---

## Global Constraints
- **Gác lại Multi-City / Thành Phố 2:** Không động vào Thượng Hải / Trường An / Thành Đô trong phiên này.
- **Chuẩn asset 2D (`quy-chuan-asset-2d-yubao`):** Viền nâu đậm `#3B2A2E`, cel-shading 2 tông sắc nét, neo chân đế đồng nhất giữa `down`/`up`/`side` và giữa Nam/Nữ, kiểm fit bằng cách xếp chồng thật tất cả lớp (tóc + mặt + mắt + kính + mũ + áo + quần + phụ kiện + xe).
- **Quy tắc 180° & Salon:** Giữ nguyên đảo chiều 180° cho tay trái/tay phải/Pet khi quay `up`; đổi giới tính CHỈ thực hiện tại Salon với phí **99 Ngọc Tre**.
- **Bảo vệ test bảo mật (`rename-guard.test.ts`):** Tuyệt đối không ghi `saveSettings({ learnerName: ... })` ngoài `srsEngine.ts` và `OnboardingGate.ts`.
- **Xáo trộn đáp án:** Mọi minigame/hội thoại trắc nghiệm tiếng Trung bắt buộc xáo trộn vị trí đáp án.
- **Môi trường Windows / PowerShell 5.1:** Mọi lệnh kiểm chứng chạy với `$env:Path = "C:\Program Files\nodejs;" + $env:Path`, dùng `npm.cmd`, không dùng `&&`.
- **Luật mẫu thử & Nghiệm thu:** Thiết kế mới trình mẫu 1 cái trước; mỗi task xong chỉ báo hoàn thành khi có bằng chứng tươi (ảnh chụp thật trong game + output `npm.cmd test` & `npm.cmd run build`).

## Review Focus
1. **Lệch phụ kiện khi xoay hướng `side`:** Mũ, kính, tóc mái, tóc sau, đồ cầm tay và tư thế ngồi/đạp xe phải khớp khít khung đầu/thân `side` mới (không bị trôi kính ra ngoài mũi hay tóc che kín mắt).
2. **Đa âm tự & biến điệu Pinyin (`一`, `不`, `行`, `重`, `长`, `乐`, `地`, `得`):** Bộ sinh Pinyin phải đọc đúng ngữ cảnh (VD: `一` đọc `yì`/`yí`, `长安` đọc `Cháng ān` chứ không phải `Zhǎng ān`, `音乐` đọc `yīn yuè` chứ không phải `yīn lè`) và bong bóng dài không bị tràn màn hình hoặc nén bẹp chữ.
3. **Tách quyền sở hữu Kho Đồ vs SHOP (B1):** Người chơi thử combo nhiều món trong SHOP rồi đóng modal không được làm ghi đè/mất đồ đang mặc thật; chỉ lưu trang bị thật khi món đó đã sở hữu hoặc vừa mua thành công bằng Xu Tre.
4. **Hiệu năng 60 FPS khi tăng mật độ phố (A4–A6):** Culling theo `camX` và `viewW` cho toàn bộ nhà trang trí, cây chi tiết, sạp chợ đêm, NPC hàng rong để khung hình không bị tụt FPS trên màn hình 1280×720 và mobile.
5. **An toàn trẻ em & dữ liệu Report (B2):** Form báo cáo người chơi & báo cáo lỗi phải lọc/escape HTML chống XSS, không làm lộ thông tin cá nhân nhạy cảm và hoạt động tốt kể cả khi người chơi đang ở chế độ khách/offline.

---

## Kiến Trúc File Dự Kiến

| File | Hành động | Trách nhiệm chính |
|---|---|---|
| `src/world2d/characterRenderer.ts` | Modify | Dựng lại hoàn toàn hướng `side` (đầu 3/4-profile, tai, mắt, miệng, tóc, thân, tay, kính, mũ) theo `quy-chuan-asset-2d-yubao` |
| `src/world2d/pinyinEngine.ts` | Create | Cơ chế sinh Pinyin chuẩn có xử lý đa âm tự/biến điệu + hàm kiểm tra khớp âm tiết `validateZhPinyin` |
| `src/world2d/pinyinAudit.test.ts` | Create | Bộ test tự động quét 100% thoại NPC/player/xe/shop đảm bảo không sai hoặc thiếu Pinyin |
| `src/world2d/worldEngine.ts` | Modify | Nâng cấp `drawSpeechBubble` (font chuẩn dấu thanh, tự xuống dòng, không nén ngang); hiển thị dấu nhiệm vụ `!`/`?` trên NPC; hỗ trợ NPC hàng rong |
| `src/world2d/districtBackdrops.ts` | Create | 8 bộ background/skyline/trung cảnh có bản sắc riêng biệt cho đủ 8 khu phố |
| `src/world2d/streetProps.ts` | Create | Bộ cổng Paifang theo chủ đề (A3), cây nhiều chi tiết đa loài (A4), 12+ mẫu nhà phố trang trí (A6), xe hàng rong & sạp chợ đêm (C2–C4) |
| `src/world2d/worldArt.ts` | Modify | Tích hợp `districtBackdrops.ts` & `streetProps.ts`; tăng mật độ phố; bổ sung ngoại thất & nội thất Đồn Cảnh Sát (`int_police`), Bệnh Viện (`int_hospital`), SHOP Thời Trang nâng cấp, tòa nhà B4 |
| `src/world2d/worldMaps.ts` | Modify | Cập nhật portal/station/NPC cho Đồn Cảnh Sát, Bệnh Viện, tòa nhà B4, NPC hàng rong, sạp Chợ Đêm; đồng bộ toàn bộ thoại qua cơ chế Pinyin chuẩn |
| `src/world2d/npcQuests.ts` | Create | Dữ liệu & state machine nhiệm vụ NPC + hội thoại tương tác nhiều lượt + phần thưởng Xu/EXP |
| `src/world2d/policeReportModal.ts` | Create | UI & logic Đồn Cảnh Sát: Report người chơi + Gửi email báo cáo lỗi |
| `src/world2d/hospitalModal.ts` | Create | UI & logic Bệnh Viện theo phương án người dùng duyệt ở B3 |
| `src/world2d/streetFoodData.ts` | Create | Danh mục món hot lề đường + đồ giá rẻ Chợ Đêm + minigame mặc cả tiếng Trung |
| `src/screens/WorldScreen.ts` | Modify | Tách Kho Đồ (đã sở hữu) vs SHOP (thử phối + mua tại chỗ); nối Đồn Cảnh Sát, Bệnh Viện, B4, NPC Quests, Hàng rong & Chợ Đêm |

---

## Chi Tiết Các Task (Thứ tự A → B → C)

### NHÓM A — SỬA CHẤT LƯỢNG CÁI ĐÃ CÓ

#### Task A1: Sửa toàn diện hướng mặt ngang (`side`) của nhân vật — CỔNG CHẤT LƯỢNG SỐ 1
**Files:**
- Modify: `src/world2d/characterRenderer.ts`
- Test: `src/world2d/characterRenderer.test.ts` (tạo mới test không crash trên mọi tổ hợp `dir × gender × hairStyle × eyeStyle × faceStyle × hat × glasses × outfit × pose`)

**Interfaces:**
- Giữ nguyên chữ ký `drawChibiCharacter(ctx, cfg, x, y, opts)` và `CharacterRenderOpts` để không phá vỡ `WorldEngine`, `WorldScreen`, `characterCreatorModal`, `OnboardingGate`.

**Các bước triển khai:**
- [ ] **Step 1:** Đồng bộ màu viền chuẩn `#3B2A2E` theo `quy-chuan-asset-2d-yubao` và rà soát hệ neo đầu/vai/eo/chân giữa `down`/`up`/`side`.
- [ ] **Step 2:** Vẽ lại khung đầu hướng `side` theo dáng chibi 3/4-ngang mượt (đường trán hơi vồng, gờ mũi nhỏ đáng yêu hướng về mặt trước, má bầu mềm, cằm gọn, gáy tròn đầy) + vẽ tai đúng tọa độ nổi phía trên nền da (không còn bị chìm ở `x = -7`), có nét vành tai trong và phối lớp với tóc mai.
- [ ] **Step 3:** Vẽ lại mắt & biểu cảm hướng `side` (`drawFace`): thu hẹp tỷ lệ `rx` theo phối cảnh nghiêng, chuyển tròng mắt & highlight lệch nhẹ về phía hướng nhìn, lông mi vút tự nhiên, má hồng đặt gọn dưới gò má, hỗ trợ đầy đủ 7 kiểu mặt (`smile`, `cat_mouth`, `smirk`, `surprised`, `blush_freckles`, `cherry_lips`, `bandage_cheek`) và 8 kiểu mắt.
- [ ] **Step 4:** Nâng cấp tóc sau & tóc mái hướng `side` (`drawHairBack`, `drawHairFront`) cho đủ 14 kiểu tóc (tạo khối gáy tròn mềm, lọn tóc mai ôm tai, mái rủ đúng đường trán), căn lại kính (`drawGlasses`) và mũ (`drawHat`) khớp khít khung đầu mới.
- [ ] **Step 5:** Thu gọn thân áo/váy hướng `side` (~72% bề rộng chính diện, tách rõ đường ngực/lưng, cánh tay xa ở sau thân và cánh tay gần ở trước thân), kiểm tra cả pose `walk`, `ride_bike`, `sit_car`, `float`.
- [ ] **Step 6 (Cổng mẫu thử bắt buộc):** Viết test `characterRenderer.test.ts`, chạy `npm.cmd test` + `npm.cmd run build`, chụp ảnh thật trong game (cả Nam và Nữ xoay 3 góc + đi ngang + cưỡi xe) trình người dùng duyệt TRƯỚC KHI qua Task A2.

---

#### Task A2: Sửa cơ chế sinh Pinyin & rà soát 100% thoại NPC / bong bóng thoại
**Files:**
- Create: `src/world2d/pinyinEngine.ts`
- Create: `src/world2d/pinyinAudit.test.ts`
- Modify: `src/world2d/worldEngine.ts:1424-1462` (`drawSpeechBubble`)
- Modify: `src/world2d/worldMaps.ts`, `src/world2d/vehicles2d.ts`, `src/screens/WorldScreen.ts`

**Interfaces:**
- Produces in `src/world2d/pinyinEngine.ts`:
  - `generatePinyin(zh: string): string` — sinh Pinyin chuẩn dấu thanh từ chuỗi Hán tự (tự động giữ nguyên dấu câu/số, xử lý đúng đa âm tự phổ biến & biến điệu `一/不`, viết hoa đầu câu & danh từ riêng).
  - `countHanziSyllables(zh: string): number` & `validateZhPinyin(zh: string, py: string): { ok: boolean; reason?: string; expected?: string }`.
  - `makeZhPhrase(zh: string, vi: string): { zh: string; py: string; vi: string }` — nguồn chuẩn duy nhất để tạo thoại, không còn viết tay Pinyin dễ sót/sai.

**Các bước triển khai:**
- [ ] **Step 1:** Viết test failing `src/world2d/pinyinAudit.test.ts` kiểm tra:
  - Các câu thực tế trong game (bao gồm `西边的购物街有新汉服哦！` → `Xī biān de gòu wù jiē yǒu xīn Hàn fú o!` và toàn bộ 10+ câu đang thiếu vế).
  - Quét toàn bộ `WORLD_SCENES[*].npcs[*].phrases`, `WORLD_VEHICLES[*].actionBubble`, `SAFE_CHAT_GROUPS`, `DELIVERY_ORDERS`, `ARENA_PAIRS` đảm bảo 100% khớp số âm tiết và đúng dấu thanh.
- [ ] **Step 2:** Chạy `npm.cmd test -- src/world2d/pinyinAudit.test.ts` để xác nhận test bắt đúng lỗi hiện tại (RED).
- [ ] **Step 3:** Cài đặt `src/world2d/pinyinEngine.ts` (sử dụng thư viện chuẩn `pinyin-pro` hoặc bảng ánh xạ từ/chữ offline chuẩn xác không gọi mạng, ưu tiên `pinyin-pro` nếu người dùng đồng ý thêm 1 dependency chuẩn xác cho mọi câu tiếng Trung mở rộng về sau).
- [ ] **Step 4:** Nâng cấp `drawSpeechBubble` trong `src/world2d/worldEngine.ts`:
  - Đổi font dòng Pinyin sang stack hỗ trợ hoàn hảo toàn bộ dấu thanh Latin mở rộng (`600 11.5px "Noto Sans", "Segoe UI", "Helvetica Neue", Arial, sans-serif`).
  - Bỏ nén ngang (`maxWidth` gây bẹp chữ); thay bằng thuật toán tự động ngắt dòng sạch (`wrapText`) với `maxBoxW = 320px` và chiều cao hộp tự co giãn theo số dòng (Hán tự + Pinyin rõ ràng, dễ đọc).
- [ ] **Step 5:** Chuyển toàn bộ thoại NPC/player/xe/shop sang dùng `makeZhPhrase(...)` hoặc sửa sạch 100% sai lệch theo `pinyinAudit.test.ts`.
- [ ] **Step 6:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh bong bóng thoại NPC trong game (đặc biệt câu `西边的购物街有新汉服哦！` và các NPC chợ đêm/ga tàu) để nghiệm thu.

---

#### Task A3: Thiết kế lại các cổng chuyển khu (Paifang & Cổng Chủ Đề)
**Files:**
- Create: `src/world2d/streetProps.ts` (bắt đầu với `drawThemedDistrictGate`)
- Modify: `src/world2d/worldArt.ts:1656-1686`

**Interfaces:**
- `drawThemedDistrictGate(ctx, portal, state: { night: boolean; time: number; isNear: boolean })`

**Các bước triển khai:**
- [ ] **Step 1 (Mẫu thử 1 cổng):** Thiết kế mẫu cổng Tam Quan / Paifang chuẩn Anime-Chibi cho cổng Quảng Trường ↔ Phố Mua Sắm (4 trụ chính-phụ, chân đá chạm bảo cổ thạch, đấu củng, 2 tầng mái cong ngói lưu ly, đèn lồng đỏ đung đưa + ánh sáng ấm ban đêm, biển hoành phi rõ nét, cổng dẫn đường phát sáng dưới đất). Chụp ảnh trong game trình người dùng duyệt trước.
- [ ] **Step 2:** Sau khi duyệt mẫu, mở rộng thành 6 biến thể cổng mang bản sắc khu đích: Paifang Cổ Phong (Quảng Trường/Văn Hóa), Cổng Học Viện Ngọc Bích (Trường Học), Cổng Thời Trang Pastel & Hoa (Mua Sắm), Cổng Trường Đua Cờ Caro (Gara), Cổng Đèn Lồng Chợ Đêm (Chợ Đêm), Cổng Vòm Thép Hiện Đại (Nhà Ga) & Cổng Trăng Gỗ Tre (Hồ Tây Hồ).
- [ ] **Step 3:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh kiểm chứng các cổng trong game.

---

#### Task A4: Nâng chi tiết cây cối & tiểu cảnh thực vật
**Files:**
- Modify: `src/world2d/streetProps.ts` (export `drawDetailedTree`, `drawFlowerPlanter`, `drawStreetShrub`)
- Modify: `src/world2d/worldArt.ts:112-265`

**Interfaces:**
- `export type TreeSpecies = 'banyan_green' | 'sakura_bloom' | 'bamboo_grove' | 'ginkgo_gold' | 'willow_lake' | 'osmanthus_autumn';`
- `drawDetailedTree(ctx, x, groundY, species, night, time, scale)`

**Các bước triển khai:**
- [ ] **Step 1 (Mẫu thử 1 cụm cây):** Dựng lại renderer cây nhiều chi tiết: gốc rễ loe bám bồn đá/đất cỏ, thân gỗ có sớ vỏ & chạc cành chữ Y lộ ra giữa tán, tán lá dựng từ nhiều khóm lá uốn lượn 3 tầng sáng-trung-tối (KHÔNG còn 6 hình tròn đơn giản), điểm hoa/chồi sáng và bóng đổ mềm. Trình ảnh chụp 1 cụm cây (`banyan_green` + `sakura_bloom`) cho người dùng duyệt trước.
- [ ] **Step 2:** Hoàn thiện đủ 6 loài cây phù hợp từng phố (Hoa đào ở Mua Sắm/Học Viện, Bạch quả lá vàng ở Văn Hóa, Liễu rủ & Rừng tre ở Tây Hồ, Cây đa xanh mát ở Quảng Trường/Nhà Ga, Mộc tê ở Chợ Đêm) + chậu hoa, bụi cỏ chân tường.
- [ ] **Step 3:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh kiểm chứng.

---

#### Task A5: Tạo background & skyline bản sắc riêng cho từng con phố (8/8 phố)
**Files:**
- Create: `src/world2d/districtBackdrops.ts`
- Modify: `src/world2d/worldArt.ts:644-1095`

**Interfaces:**
- `drawDistrictBackdrop(a: ArtDrawContext): void` — tự xử lý bầu trời tông khu phố, lớp núi/đường chân trời xa (`parallax 0.10`), lớp công trình biểu tượng (`parallax 0.18`), lớp trung cảnh đặc trưng (`parallax 0.34`) và phương tiện/hiệu ứng nền (Metro, tàu cao tốc Fuxing, thuyền xa, khinh khí cầu, đèn lồng).

**Các bước triển khai:**
- [ ] **Step 1 (Mẫu thử 2 khu phố đối lập):** Thiết kế & render trước 2 khu phố đại diện: `street_culture` (Giang Nam tường trắng mái ngói xám mã đầu tường + núi thủy mặc) và `street_nightmarket` (dãy mái cổ đèn lồng rực ấm + biển hiệu ẩm thực Hoa ngữ). Chụp ảnh trình người dùng duyệt phong cách.
- [ ] **Step 2:** Triển khai đầy đủ bản sắc riêng cho 6 khu phố còn lại (`street_plaza`, `street_school`, `street_shopping`, `street_garage`, `street_station`, `street_lakeside`) — bảo đảm đứng ở bất kỳ phố nào nhìn background đều nhận ra ngay mình đang ở đâu.
- [ ] **Step 3:** Kiểm tra đủ 4 buổi (`dawn`/`day`/`sunset`/`night`), chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh từng khu phố.

---

#### Task A6: Tăng mật độ nhà phố (nhà chức năng xen nhà trang trí dày dặn)
**Files:**
- Modify: `src/world2d/streetProps.ts` (bổ sung `drawDecorativeBuilding(ctx, x, groundY, styleId, night, time)`)
- Modify: `src/world2d/worldArt.ts:1095-1136`

**Các bước triển khai:**
- [ ] **Step 1 (Mẫu thử 1 dãy phố):** Thiết kế bộ 12 mẫu nhà trang trí 1.5–3 tầng chi tiết (Hiệu Sách Cổ, Tiệm Trà Đạo, Hiệu Thuốc Đông Y, Tiệm Bánh Trung Thu, Tiệm Gốm Sứ, Cà Phê Mèo, Tiệm Hoa Tươi, Tiệm Đèn Lồng, Tiệm Bánh Kem, Cửa Hàng Tiện Lợi 24h, Chung Cư Cư Dân có ban công cây xanh, Trạm Pit-Stop Gara) kèm chi tiết vỉa hè (xe đạp dựng cửa, bảng menu phấn, chậu cây, ghế gỗ, mái hiên vải).
- [ ] **Step 2:** Sửa thuật toán xếp lớp trên vỉa hè (`worldArt.ts`): thay bước nhảy thưa `195px` + bỏ 50% ô bằng hệ thống điền kín tự động có kiểm tra hộp va chạm thực tế (`width`) quanh cổng/tòa nhà chức năng/trạm, tạo dãy phố liền mạch nhà chức năng xen nhà trang trí có ngõ nhỏ duyên dáng (giữ không gian thoáng hợp lý ở bờ Hồ Tây Hồ & đường đua Gara).
- [ ] **Step 3:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh toàn cảnh phố Quảng Trường & Phố Mua Sắm so sánh mật độ.

---

### NHÓM B — TÒA NHÀ CHỨC NĂNG (ĐẸP & CHI TIẾT CẢ NGOÀI LẪN TRONG, VÀO ĐƯỢC BÊN TRONG)

#### Task B1: Đổi Phòng Thay Đồ thành SHOP (mua + thử tại chỗ)
**Files:**
- Modify: `src/screens/WorldScreen.ts` (`openBoutiqueModal`, `openCharacterInventoryModal`, `openHomeModal`)
- Modify: `src/world2d/worldMaps.ts` (cập nhật tên trạm `st-fashion-rack` → Quầy SHOP Thời Trang)
- Modify: `src/world2d/worldArt.ts` (nâng chi tiết ngoại thất & nội thất các tiệm SHOP: ma-nơ-canh, quầy thu ngân, gương đèn LED, kệ đồ phân tầng)
- Test: `src/world2d/shopCart.test.ts` (test tính tổng tiền combo đang thử, trừ Xu Tre, không ghi đè đồ đang mặc khi hủy thử)

**Các bước triển khai:**
- [ ] **Step 1:** Tách rõ 2 chế độ:
  - **Tủ Đồ Cá Nhân / Kho Đồ** (mở từ HUD hoặc Nhà Riêng): Chỉ hiển thị & cho mặc ngay các món **đã sở hữu** + nút "🛍️ Đi tới SHOP mua thêm" (chuyển nhanh sang Phố Mua Sắm). Không còn nút "Phòng Thay Đồ" mua tạp nham từ xa.
  - **SHOP Thời Trang** (khi vào các tiệm `int_shop_fashion`, `int_shop_hair`, `int_shop_wings`, `int_shop_pet`): Hỗ trợ **thử phối nhiều món cùng lúc** trên mẫu xoay 3 góc (ví dụ thử đồng thời Áo + Quần + Mũ + Kính + Cánh), hiển thị **Giỏ Thử Tại Chỗ** tính tổng Xu Tre các món chưa sở hữu → bấm **"Mua & Mặc Ngay"** để thanh toán 1 chạm bằng Xu Tre (hoặc mua từng món lẻ). Giữ nguyên đổi giới tính 99 Ngọc Tre tại Salon.
- [ ] **Step 2:** Viết unit test logic giỏ thử & thanh toán (`shopCart.test.ts`), chạy `npm.cmd test` + `npm.cmd run build`.
- [ ] **Step 3:** Chụp ảnh nội thất SHOP + giao diện thử phối & mua tại chỗ để nghiệm thu.

---

#### Task B2: Xây Đồn Cảnh Sát (ngoại thất + nội thất `int_police` + Report người chơi & Gửi mail báo cáo lỗi)
**Files:**
- Create: `src/world2d/policeReportModal.ts`
- Create: `src/world2d/policeReportModal.test.ts`
- Modify: `src/world2d/worldMaps.ts` (thêm cửa `door-police` trên phố + nội thất `int_police` + NPC Cảnh Sát Trưởng Bao/Corgi)
- Modify: `src/world2d/worldArt.ts` (vẽ ngoại thất Đồn Cảnh Sát 玉宝派出所 & nội thất quầy trực ban, bảng an toàn, tủ hồ sơ, ghế chờ)
- Modify: `src/screens/WorldScreen.ts` (nối `open_police_report` & `open_bug_report`, dẫn nút `🚩 Báo cáo` từ menu NPC sang Đồn Cảnh Sát)

**Interfaces:**
- `submitPlayerReport(payload: PlayerReportInput): ReportTicket` — validate, sanitize, lưu lịch sử `localStorage` (và gửi Firestore nếu có đăng nhập/cấu hình), trả mã hồ sơ `#YB-RPT-...`.
- `buildBugReportMailto(payload: BugReportInput, targetEmail: string): string` — tạo link `mailto:` chuẩn UTF-8 + bản tóm tắt có thể 1-chạm copy, kèm ngữ cảnh (scene hiện tại, trình duyệt, thời gian).

**Các bước triển khai:**
- [ ] **Step 1 (Trình mẫu ngoại thất + nội thất):** Dựng kiến trúc Đồn Cảnh Sát (ngoài: tường trắng xanh navy, khiên cảnh sát vàng, đèn hiệu xanh-đỏ, bảng tin an toàn, xe tuần tra mini; trong: quầy trực ban, bản đồ thành phố, bảng mẹo Safe-Chat, tủ hồ sơ). Chụp ảnh trình duyệt trước.
- [ ] **Step 2:** Triển khai `policeReportModal.ts` với 2 tab rõ ràng:
  1. **🚨 Báo cáo người chơi:** Tên/Friend ID, hạng mục vi phạm, nội dung chi tiết, xem lịch sử phiếu đã gửi.
  2. **🐞 Gửi Email Báo Cáo Lỗi:** Loại lỗi (Đồ họa 2D / Pinyin-Tiếng Trung / Chức năng / Âm thanh / Khác), mô tả, bước tái hiện, tự động điền thông tin kỹ thuật → nút **Mở Email Gửi Ngay** (`mailto:` tới email người dùng chỉ định) + nút **Sao chép nội dung báo cáo** + lưu phiếu cục bộ.
- [ ] **Step 3:** Viết test `policeReportModal.test.ts`, chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh nghiệm thu.

---

#### Task B3: Xây Bệnh Viện (`int_hospital`) — CHỜ NGƯỜI DÙNG CHỌN PHƯƠNG ÁN
**Files:**
- Create: `src/world2d/hospitalModal.ts`
- Modify: `src/world2d/worldMaps.ts`, `src/world2d/worldArt.ts`, `src/screens/WorldScreen.ts`

**3 phương án chức năng trình người dùng duyệt (không tự quyết):**
- **PA1 — Phòng Khám "Chữa Bệnh Từ Vựng" (FSRS Word Clinic) + Thú Y Pet:** Bác sĩ bắt mạch các từ vựng hay sai nhất từ FSRS để "kê đơn ôn cấp tốc" + quầy Thú Y khám & hồi sức cho Pet Bao.
- **PA2 — Hội Thoại Khám Bệnh Tiếng Trung (Medical Roleplay) + Quầy Thuốc Đông Y:** Minigame giao tiếp đi khám bệnh thực tế (`头痛`, `发烧`, `咳嗽`, `肚子痛`...) + bốc thuốc Đông Y học từ vựng sức khỏe.
- **PA3 — Kết Hợp Cả Hai (Đề xuất):** 3 quầy trong nội thất Bệnh Viện: (1) Phòng Khám Hội Thoại Y Tế, (2) Phòng "Bắt Mạch Từ Yếu FSRS", (3) Quầy Thú Y Chăm Sóc Pet Bao.

**Các bước triển khai (sau khi duyệt PA):**
- [ ] **Step 1:** Vẽ ngoại thất & nội thất Bệnh Viện Ngọc Bảo (`玉宝医院` — tông trắng-xanh ngọc, xe cứu thương mini, quầy lễ tân, giường bệnh, tủ thuốc Đông-Tây y, NPC Bác Sĩ), trình ảnh mẫu 1 bản trước.
- [ ] **Step 2:** Cài đặt chức năng theo phương án đã chọn + unit test + ảnh chụp nghiệm thu.

---

#### Task B4: Xây thêm tòa nhà chức năng mới — CHỜ NGƯỜI DÙNG CHỌN TỪ DANH SÁCH
**Danh sách 6 tòa nhà đề xuất (trình duyệt trước khi làm):**
1. **Thư Viện Thành Phố (`玉宝图书馆`):** Góc đọc truyện ngắn/đối thoại song ngữ Hán-Pinyin-Việt theo cấp độ, bấm từ lưu FSRS.
2. **Ngân Hàng Ngọc Bảo (`玉宝银行`):** Gửi tiết kiệm Xu Tre nhận lãi theo streak học tập, đổi thành tích lấy thưởng, xem lịch sử thu-chi.
3. **Rạp Chiếu Phim Luyện Nghe (`玉宝影院`):** Nghe hội thoại đời sống có bật/tắt phụ đề Hán-Pinyin-Việt + quiz hiểu nội dung.
4. **Đài Phát Thanh / Studio Luyện Nói (`玉宝广播站`):** Luyện đọc khẩu ngữ chấm điểm phát âm (nối `speechScore.ts`).
5. **Bưu Điện Nội Thất (`玉宝邮局`):** Nâng cấp từ trạm ngoài trời lên tòa nhà vào được, phân loại bưu kiện chữ Hán & gửi thiệp bạn bè.
6. **Võ Đường Thể Thao (`武术健身馆`):** Minigame phản xạ nhanh thanh điệu + từ vựng thể thao/cơ thể.

---

### NHÓM C — NỘI DUNG SỐNG

#### Task C1: Hệ thống thoại tương tác & Nhiệm vụ NPC
**Files:**
- Create: `src/world2d/npcQuests.ts`
- Create: `src/world2d/npcQuests.test.ts`
- Modify: `src/world2d/worldEngine.ts` (vẽ icon `!` vàng / `?` xanh trên đầu NPC có nhiệm vụ)
- Modify: `src/screens/WorldScreen.ts` (nâng cấp `openNpcMenu` thành khung hội thoại tương tác + nhận/trả nhiệm vụ + thanh theo dõi nhiệm vụ nhỏ trên HUD)

**Các bước triển khai:**
- [ ] **Step 1:** Thiết kế 10–12 nhiệm vụ đa dạng trải đều 8 khu phố (tìm mua đồ ăn lề đường giao cho NPC, hội thoại tình huống chọn đáp án tiếng Trung, chở NPC dạo phố, giúp Cảnh Sát/Bác Sĩ/Chủ tiệm) với Pinyin qua `pinyinEngine.ts` 100%.
- [ ] **Step 2:** Viết unit test `npcQuests.test.ts` kiểm tra luồng `available → active → ready_to_claim → completed`, cộng Xu Tre & reset nhiệm vụ ngày.
- [ ] **Step 3:** Vẽ chỉ báo `!`/`?` nổi bật trên đầu NPC trong `worldEngine.ts` và nâng cấp popup hội thoại tương tác nhiều lượt.
- [ ] **Step 4:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh tương tác nhận & trả nhiệm vụ NPC.

---

#### Task C2 & C3: NPC bán hàng rong & Các món hot lề đường
**Files:**
- Create: `src/world2d/streetFoodData.ts`
- Modify: `src/world2d/streetProps.ts` (vẽ xe đẩy hàng rong 2D chi tiết: xe Kẹo Hồ Lô, xe Xiên Nướng có khói, xe Trà Chanh Giã Tay, gánh Bánh Kếp Trứng 煎饼果子, xe Kem Gấu Trúc)
- Modify: `src/world2d/worldMaps.ts`, `src/world2d/worldEngine.ts`, `src/screens/WorldScreen.ts`

**Các bước triển khai:**
- [ ] **Step 1 (Mẫu thử 1 xe hàng rong):** Vẽ xe đẩy Kẹo Hồ Lô & NPC bán hàng rong rao hàng chuẩn Pinyin trên Quảng Trường, trình ảnh chụp trước khi dựng đủ 5 loại xe/gánh hàng rong.
- [ ] **Step 2:** Tạo danh mục 8–10 món hot lề đường (Kẹo Hồ Lô `糖葫芦`, Bánh Kếp Trứng `煎饼果子`, Xiên Nướng `羊肉串`, Đậu Hũ Thối `臭豆腐`, Trà Chanh Giã Tay `手打柠檬茶`, Trà Sữa Đường Đen `黑糖珍珠奶茶`, Tiểu Long Bao `小笼包`, Kem Gấu Trúc `熊猫冰淇淋`) — mua bằng Xu Tre giá mềm (8–20 Xu), ăn/cầm tạo bong bóng tiếng Trung + hiệu ứng vui + có thể dùng làm vật phẩm hoàn thành nhiệm vụ NPC (C1) hoặc cho Pet ăn + lưu từ vào Glossary.
- [ ] **Step 3:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh nghiệm thu.

---

#### Task C4: Nâng cấp Khu Chợ Đêm (`street_nightmarket`) — đồ ăn vặt & quần áo giá rẻ
**Files:**
- Create: `src/world2d/nightMarketModal.ts`
- Modify: `src/world2d/worldMaps.ts`, `src/world2d/worldArt.ts`, `src/world2d/types.ts`, `src/screens/WorldScreen.ts`

**Các bước triển khai:**
- [ ] **Step 1:** Dựng dãy sạp Chợ Đêm chi tiết có mái bạt, dây bóng đèn vàng ấm, khói nướng, bảng giá chữ Hán cho 2 khu vực chính: **Khu Sạp Đồ Ăn Vặt Đêm** và **Sạp Quần Áo & Phụ Kiện Giá Rẻ Chợ Đêm (`夜市平价摊`)**.
- [ ] **Step 2:** Bổ sung bộ sưu tập quần áo/phụ kiện bình dân giá siêu rẻ (15–45 Xu Tre) bán riêng tại Chợ Đêm + tính năng **Mặc cả bằng tiếng Trung** (`太贵了，便宜一点吧！` / chọn đúng câu giao tiếp giảm giá 20–30%).
- [ ] **Step 3:** Chạy `npm.cmd test` + `npm.cmd run build` + chụp ảnh Khu Chợ Đêm ban đêm & luồng mặc cả mua đồ.

---

#### Task C5: Các yếu tố đường phố sống khác — CHỜ NGƯỜI DÙNG CHỌN TỪ DANH SÁCH
**Danh sách 6 yếu tố đường phố sống đề xuất:**
1. **Nghệ sĩ đường phố:** Đàn Cổ Tranh/Nhị Hồ, viết thư pháp nền đá, múa lân mini (bấm tặng Xu xem biểu diễn).
2. **Động vật đường phố tương tác:** Chim bồ câu gần đài phun nước bay lên khi chạy qua; mèo phố nằm bậc cửa cho vuốt ve & cho ăn.
3. **Đồ vật vỉa hè tương tác được:** Ghế đá công viên (ngồi nghỉ), Máy bán nước tự động (mua đồ uống học từ), Thùng phân loại rác (nhặt rác nhận Xu xanh).
4. **Sự kiện ngẫu nhiên trên phố:** Giờ vàng Chợ Đêm giảm giá, chữ Hán rơi lấp lánh trên đường nhặt ghép từ kiếm Xu.
5. **Nhịp sống theo giờ thực:** Sáng đông học sinh & xe bánh bao; tối rực đèn lồng & đông người dạo Chợ Đêm / Rạp Hát.
6. **Bảng tin cộng đồng (`公告栏`):** Câu thành ngữ mỗi ngày (`每日成语`) & tin tức thành phố.
