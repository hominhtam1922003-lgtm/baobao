# Câu Cá Hán Tự (Yubao World 2D) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thi công hoàn chỉnh hệ thống **Câu Cá Hán Tự** (81 loài cá sông/biển/Thần Thoại, 8 cần, 8 cấp dây, 3 loại mồi, 3 khu câu + Tiệm Cá tại chỗ, Sổ Cá + 2 huy hiệu thành tựu, âm thanh WebAudio tổng hợp, ví tách `jadePaid` / `jadeLocked`, trần/cổng phía Cloudflare Worker + KV, đổi nhãn tiền tệ toàn app `Xu` / `Ngọc`, và bảng hệ số nâng giá Xu trong Shop) đúng 100% con số của đặc tả `SPEC-CAU-CA-YUBAO.md`.

**Architecture:** Tách rạch ròi 3 tầng: (1) **Server Authority** trên `otp-worker/src/worker.js` + `OTP_KV` quản lý ví tách 2 trường `jadePaid`/`jadeLocked`, bộ đếm lượt thả cần, cổng 200 lượt, trần siêu hiếm 3/tuần/tài khoản + 100/tuần/server, trữ lượng cá Thần Thoại 鲲 3/tuần/server, biên lai HMAC `catchToken` và thông báo toàn server; (2) **Pure Game Data & Rules** trong `src/world2d/fishingCatalog.ts` + `src/services/fishingApi.ts` + `src/world2d/fishingAudio.ts` dùng chung cho UI và unit test; (3) **2D World Visuals & Modals** trong `src/world2d/fishingArt.ts`, `fishingModal.ts`, `fishShopModal.ts`, `fishDexModal.ts`, `worldMaps.ts`, `districtBackdrops.ts`, `worldArt.ts`, `WorldScreen.ts` theo đúng chuẩn `quy-chuan-asset-2d-yubao` (cổng duyệt 1 hình mẫu trước khi sản xuất hàng loạt).

**Tech Stack:** TypeScript, Vite, Canvas 2D (`#3B2A2E` cel-shading), WebAudio API (0 file audio ngoài), Cloudflare Worker + KV (`otp-worker`), `pinyin-pro` (`pinyinEngine.ts`), Vitest, Playwright + `@axe-core/playwright` (`npm run qa`).

**Spec:** `SPEC-CAU-CA-YUBAO.md` (bản sửa 2 ngày 03/12/2026 đính kèm yêu cầu người dùng).

## Global Constraints

- **Không tự chế số:** Mọi tỉ lệ (64% / 25% / 8% / 2,7% / 0,05% / roll riêng 0,002%), giá cá (81 loài), giá & độ bền cần (8 cần), giá & độ bền dây (8 cấp), giá & hiệu ứng mồi (3 loại), sức chứa & giá Túi Câu (20 / 40 @ 5.000 Xu / 80 @ 25.000 Xu), phí sửa cần (40%), bán phế liệu (10%), thông số thanh lực (ô xanh 30/24/18/12/7/4%, ±3%/Power, min 3%, số nấc 1..6, +1 nếu Khủng, trượt 3 lần tuột), thưởng Sổ Cá (+20 Xu) đều bám nguyên văn `SPEC-CAU-CA-YUBAO.md`.
- **Gác hẳn Multi-City / Thành Phố 2:** Toàn bộ 3 khu câu (Sông · Hồ Tây · Biển) đều thuộc Thành Phố Ngọc Bảo.
- **Server-authoritative anti-cheat:** Ví tách `jadePaid` / `jadeLocked`, bộ đếm lần thả cần, cổng 200 lần thả, trần siêu hiếm 3/tuần/tài khoản + 100/tuần/server, trữ lượng Thần Thoại 鲲 3/tuần/server, và cộng `jadeLocked` khi bán cá siêu hiếm/Thần Thoại đều chạy trên `otp-worker/src/worker.js` + `OTP_KV`. Client không được tự quyết các số này.
- **Tên tiền tệ hiển thị:** Toàn app đổi `"Xu Tre"` → `"Xu"`, `"Ngọc Tre"` → `"Ngọc"`. Chỉ đổi văn bản hiển thị, tuyệt đối không đổi key dữ liệu (`coins`, `jadeCoins`, `freeJadeCoins`, `xuEarnedTotal`, `rewardXu`, `rewardJade`...).
- **Nâng giá Xu theo mục 7, giữ nguyên giá Ngọc:** `< 200 → ×5`, `200–1.000 → ×4`, `1.000–5.000 → ×3` (cần người dùng xác nhận ngoại lệ ví dụ `xe-dap 1.500 → 6.000`, `nha-tre 2.500 → 10.000`), `> 5.000 → ×2,5`. Đồng bộ 100% giữa `shopCatalog.ts`, `otp-worker/src/worker.js` và `world2d/types.ts`.
- **Âm thanh 100% WebAudio:** Không tải file `.mp3`/`.wav`/`.ogg` ngoài; tổng hợp đầy đủ 8 profile cần câu + 5 tiếng nền chung trong `src/world2d/fishingAudio.ts`.
- **Mỹ thuật 2D chuẩn `quy-chuan-asset-2d-yubao` & Cổng duyệt mẫu:** Viền `#3B2A2E`, tô phẳng cel-shading 2 tông. Trình mẫu 1 hình (cá + Tiệm Cá + cần câu cầm tay) để người dùng duyệt **TRƯỚC** khi sản xuất hàng loạt.
- **Chữ Hán + Pinyin chuẩn tuyệt đối:** Toàn bộ 81 loài cá + câu thoại NPC mới kiểm chứng qua `pinyinEngine.ts` + `pinyinAudit.test.ts`.
- **Nghiệm thu mỗi đợt:** Chạy `npm.cmd test`, `npm.cmd run qa` (`npm run build && npx playwright test`), kèm ảnh chụp trong game + số test thật (`verification-before-completion`).
- **Bảo toàn ràng buộc sẵn có:** Không vi phạm `rename-guard.test.ts` (chỉ `OnboardingGate.ts` và `srsEngine.ts` ghi `learnerName`).

## Review Focus

1. **Chênh lệch nhỏ ở bảng mục 7 (`×3` vs ví dụ `xe-dap 6.000` / `nha-tre 10.000`):** Cột hệ số ghi `1.000–5.000 → ×3`, nhưng ví dụ ghi `xe đạp 1.500 → 6.000 · nhà tre 2.500 → 10.000` (tương ứng `×4`). Cần xác nhận trước khi chốt bảng giá và test hợp đồng `shopPrices.test.ts`.
2. **Migration ví cũ trên KV (`jadeCoins` + `freeJadeCoins` → `jadePaid` + `jadeLocked`):** Tài khoản đã có `jadeCoins = 100, freeJadeCoins = 30` trước bản cập nhật phải tự chuyển sang `jadePaid = 70, jadeLocked = 30`, không làm mất Ngọc và không làm tụt `vipExp`.
3. **Race-condition trần siêu hiếm toàn server (100/tuần) & Thần Thoại (3/tuần):** Hai người câu trúng đồng thời cùng giây phải được tuần tự hóa bằng `withKeyLock('fishing:global:<week>')`; nếu người thứ 2 kéo lên sau khi đã hết trữ lượng tuần, xử lý hạ cấp sạch (không vượt trần 100 hoặc 3).
4. **Cá tuột / đứt dây / giật trễ ở Siêu hiếm & Thần Thoại:** Mất 1 mồi + hao bền cần/dây theo mục 3, nhưng TUYỆT ĐỐI không tăng bộ đếm trần tuần và không reset `castsSinceLastSuperRare`.
5. **Chế độ Khách (chưa đăng nhập Firebase) & Offline:** Khi chạy `npm run qa` hoặc chơi kiểu Khách không có `idToken`, tính năng câu cá vẫn chơi được ở bể Thường–Cực hiếm cục bộ bằng Xu, nhưng fail-closed hoàn toàn với cá Siêu hiếm / Thần Thoại và chi tiêu/cộng Ngọc (không cho client tự chế Ngọc Khóa).

---

## Phân Đợt Triển Khai

### Đợt 1: Tiền tệ (`Xu` / `Ngọc`), Ví 2 Loại Ngọc (`jadePaid` / `jadeLocked`) & Bảng Giá Shop Mới

**Files:**
- Modify: `otp-worker/src/worker.js` (wallet schema `jadePaid`/`jadeLocked`, `isLockedJadeAllowed`, `handleBillingSpendJade`, `SHOP_ITEM_CATALOG` giá Xu mới, `JADE_SHOP_PRICES` bổ sung đồ câu Ngọc, đổi nhãn `"Xu Tre"`/`"Ngọc Tre"` → `"Xu"`/`"Ngọc"`)
- Modify: `otp-worker/test/worker.test.mjs` (test tách ví, trừ Ngọc Khóa trước, cấm Ngọc Khóa mua LIMITED / >150 / Cần Vân Rồng / Cần Kỳ Lân, VIP EXP không tính Ngọc Khóa)
- Modify: `src/services/db.ts` (thêm optional `jadePaid?: number`, `jadeLocked?: number` vào `ProgressRecord`, giữ nguyên `jadeCoins`)
- Modify: `src/services/billingApi.ts` (bổ sung `jadePaid`, `jadeLocked` trong `ServerBillingWallet` & `SpendJadeResult`)
- Modify: `src/services/shopCatalog.ts` (áp bảng hệ số mục 7 cho toàn bộ món `currency === 'xu'`, thêm `lockedJadeAllowed` helper, giữ nguyên giá Ngọc)
- Modify: `src/services/shopPrices.test.ts` (cập nhật hợp đồng giá Xu mới & kiểm tra `lockedJadeAllowed`)
- Modify: `src/services/srsEngine.ts` (cập nhật `applyServerWallet`, `getJadePaid`, `getJadeLocked`, `spendWorldJade` ưu tiên Ngọc Khóa khi được phép)
- Modify: `src/world2d/types.ts` (áp bảng hệ số mục 7 cho `WORLD_COSMETICS`, `WORLD_OUTFIT_SETS`, `WORLD_HOUSES` bán bằng Xu)
- Modify: toàn bộ UI hiển thị `"Xu Tre"` → `"Xu"` và `"Ngọc Tre"` → `"Ngọc"` (`WorldScreen.ts`, `AppShell.ts`, `CurrencyIcons.ts`, `PassScreen.ts`, `achievements.ts`, `AchievementToasts.ts`, `LegalModal.ts`, v.v.) + hiển thị 2 số dư riêng `💎` và `🔒💎` trên HUD World & Shop.

**Interfaces:**
- Produces (Worker):
  - `wallet` object luôn chứa `{ jadePaid, jadeLocked, jadeCoins: jadePaid + jadeLocked, freeJadeCoins: jadeLocked }`
  - `isLockedJadeAllowed(itemId: string): boolean`
- Produces (Client):
  - `getJadeBreakdown(progress: ProgressRecord): { paid: number; locked: number; total: number }`
  - `scaleShopXuPrice(oldPrice: number, itemId?: string): number`

- [ ] **Step 1: Viết test thất bại trước cho ví 2 loại Ngọc & bảng giá Shop mục 7**
  - Trong `otp-worker/test/worker.test.mjs`: thêm suite `ví tách jadePaid / jadeLocked` (test migration từ ví cũ, test trừ `jadeLocked` trước cho `xe-may` 120 và `fishing-rod-6` 45, test từ chối `jadeLocked` cho `xe-hoi` 260, `lau-dai` LIMITED, `dragon-dance-set` LIMITED, `fishing-rod-7` 120, `fishing-rod-8` 300, test `computeEffectiveVipExp` chỉ tính `jadePaid`).
  - Trong `src/services/shopPrices.test.ts`: cập nhật `XU_EXPECTED` theo bảng hệ số đã chốt, giữ nguyên `JADE_CONTRACT`.
- [ ] **Step 2: Chạy test xác nhận FAIL trước khi sửa**
  - Run: `npx.cmd vitest run otp-worker/test/worker.test.mjs src/services/shopPrices.test.ts`
- [ ] **Step 3: Thi công Worker (`jadePaid`/`jadeLocked`, giá Xu mới, nhãn `Xu`/`Ngọc`) & Client (`db.ts`, `billingApi.ts`, `shopCatalog.ts`, `srsEngine.ts`, `world2d/types.ts`, đổi chữ toàn app + HUD 2 loại Ngọc)**
- [ ] **Step 4: Chạy nghiệm thu Đợt 1**
  - Run: `npm.cmd test` + `npm.cmd run qa`
  - Chụp ảnh HUD hiển thị `Xu` + `💎 Ngọc` + `🔒 Ngọc Khóa` và Shop giá Xu mới.

---

### Đợt 2: Dữ Liệu 81 Loài Cá, Đồ Câu & Máy Chủ Câu Cá (Worker/KV)

**Files:**
- Create: `src/world2d/fishingCatalog.ts` (toàn bộ hằng số & dữ liệu từ `SPEC-CAU-CA-YUBAO.md`: 30 Cá Sông + 51 Cá Biển = 81 loài, 8 cần câu, 8 cấp dây, 3 mồi, 3 cấp túi câu, 4 kích cỡ cá, hàm tính sức cá, tính giá bán, tính ô xanh % & số nấc, tính hao bền & xác suất đứt dây)
- Create: `src/world2d/fishingCatalog.test.ts` (kiểm 100% số liệu 81 loài, tổng 30+51, Pinyin chuẩn qua `pinyinEngine.ts`, giá/độ bền 8 cần, 8 dây, 3 mồi, 3 túi, công thức ô xanh min 3%, giá `鲲` cố định `3456 Xu + 50 Ngọc Khóa`)
- Modify: `otp-worker/src/worker.js` (thêm bảng cá/cần/dây/mồi server-side + 6 endpoint: `GET /fishing/state`, `POST /fishing/cast`, `POST /fishing/resolve`, `POST /fishing/sell`, `POST /fishing/buy-gear`, `POST /fishing/repair-rod`, lưu KV `fishing:user:<uid>`, `fishing:week:<isoWeekVn>`, `fishing:cast:<uid>:<castId>`, `fishing:sold:<castId>`, `fishing:announcements`)
- Create: `src/services/fishingApi.ts` (client giao tiếp Worker + adapter lưu Túi Câu/Sổ Cá/trang bị vào IndexedDB/localStorage đồng bộ theo account slot + fail-closed khi Khách/Offline)
- Modify: `otp-worker/test/worker.test.mjs` (test toàn bộ quy tắc server: cổng 200 lượt thả, trần 3/tuần/tài khoản gộp sông+biển, trần 100/tuần/server, cá tuột không tốn trần & không reset bộ đếm, Thần Thoại 鲲 roll riêng 0,002% ở biển và trần 3/tuần/server không ăn vào trần siêu hiếm, bán cá siêu hiếm/Thần Thoại cộng `jadeLocked` có chống bán trùng `catchToken`, sửa cần Ngọc trừ `jadeLocked` đúng 40% giá)

**Interfaces:**
- Produces (`src/world2d/fishingCatalog.ts`):
  - `FishZone = 'river' | 'west_lake' | 'sea'`
  - `FishRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'super_rare' | 'mythic'`
  - `FishSize = 'small' | 'medium' | 'large' | 'giant'`
  - `FISH_SPECIES: readonly FishSpeciesDef[]` (81 loài), `FISH_BY_ID: Map<string, FishSpeciesDef>`
  - `FISHING_RODS: readonly FishingRodDef[]` (8 cần), `FISHING_LINES: readonly FishingLineDef[]` (8 dây), `FISHING_BAITS: readonly FishingBaitDef[]` (3 mồi), `FISHING_BAGS: readonly FishingBagDef[]` (3 túi)
  - `computeReelParams(fishPower: number, rodPower: number, rarity: FishRarity, size: FishSize): { greenZonePct: number; stepsRequired: number; canBreakLine: boolean; holdHintPct: number }`
  - `computeFishSellPrice(species: FishSpeciesDef, size: FishSize): { xu: number; lockedJade: number }`
  - `computeRodRepairCost(rod: FishingRodDef): { currency: 'xu' | 'locked_jade'; amount: number }`
  - `computeRodScrapValue(rod: FishingRodDef): { currency: 'xu' | 'locked_jade'; amount: number }`
- Produces (`src/services/fishingApi.ts`):
  - `fetchFishingServerState(idToken)`
  - `requestFishingCast(idToken, params)`
  - `resolveFishingCast(idToken, castId, outcome)`
  - `sellFishWithServer(idToken, entries)`
  - `buyFishingJadeGear(idToken, gearId, quantity)`
  - `repairFishingJadeRod(idToken, rodId)`

- [ ] **Step 1: Viết `src/world2d/fishingCatalog.test.ts` và thêm test suite câu cá trong `otp-worker/test/worker.test.mjs`**
- [ ] **Step 2: Chạy test xác nhận FAIL**
- [ ] **Step 3: Implement `src/world2d/fishingCatalog.ts`, các endpoint `/fishing/*` trong `otp-worker/src/worker.js`, và `src/services/fishingApi.ts`**
- [ ] **Step 4: Chạy nghiệm thu Đợt 2 (`npm.cmd test` + `npm.cmd run qa`)**

---

### Đợt 3: Cổng Duyệt Mỹ Thuật — Trình Mẫu 1 Hình (Cá · Tiệm Cá · Cần Câu)

> **DỪNG CHỜ DUYỆT:** Hết Đợt 3, chụp ảnh mẫu thực tế trong game trình người dùng duyệt trước khi bước sang Đợt 4 sản xuất hàng loạt!

**Files:**
- Create: `src/world2d/fishingArt.ts` (bản mẫu đầu tiên đúng chuẩn `quy-chuan-asset-2d-yubao`: viền `#3B2A2E`, cel-shading 2 tông phẳng, 0 gradient 3D)
  - Vẽ mẫu 1 cá tiêu biểu (`黄金锦鲤` Cá Koi Vàng Hoàng Kim + 1 cá phổ thông `鲤鱼` Cá Chép) ở kích thước thẻ & bóng cá dưới nước.
  - Vẽ mẫu 1 **Tiệm Cá** (`drawFishShopFacade`) với bảng hiệu Hán tự `渔具鱼市`, mái ngói xanh biển, chậu cá gỗ, giá treo cần câu, đèn lồng.
  - Vẽ mẫu 1 **Cần câu cầm trên tay nhân vật Chibi** (đặt ở lớp Z=13 khớp neo bàn tay trên `characterRenderer.ts`) + dây + phao nổi.
- Modify: `src/world2d/worldArt.ts` (gắn hiển thị mẫu Tiệm Cá ngay khu Hồ Tây để chụp ảnh thật trong game)

- [ ] **Step 1: Implement mẫu 1 cá + 1 Tiệm Cá + 1 cần câu cầm tay trong `src/world2d/fishingArt.ts`**
- [ ] **Step 2: Kiểm tra `npm.cmd test` + `npm.cmd run build` và chụp ảnh thực tế trên `http://127.0.0.1:5174/#/` trình người dùng duyệt**
- [ ] **Step 3: Chờ người dùng chốt duyệt mẫu (hoặc chỉnh theo góp ý) rồi mới mở Đợt 4**

---

### Đợt 4: Sản Xuất Mỹ Thuật Hàng Loạt (81 Loài Cá · 8 Cần), 3 Khu Câu (Sông · Hồ Tây · Biển) & WebAudio

**Files:**
- Modify: `src/world2d/fishingArt.ts` (mở rộng đầy đủ 81 loài cá theo 14 nhóm hình thái sinh học: cá chép/koi, cá thân dài/lươn/cá hố/đai vua, cá tầm/cá mập/cá kiếm/cá cờ, cá dẹt/cá bơn/cá đuối, mực/bạch tuộc, cá nóc/cá mặt trăng, cá ngựa, kỳ giông, cá san hô bướm/hề/sư tử, và Thần Thoại **鲲** kèm hào quang Bắc Minh; đủ 8 ngoại hình cần câu Tre → Kỳ Lân với hiệu ứng ánh bạc / vệt vàng vân rồng / phát sáng + hạt sáng pha lê)
- Modify: `src/world2d/worldMaps.ts` (thêm 2 khu mới nội thành Ngọc Bảo: `street_river` — Bến Sông Ngọc Bảo `玉宝江畔` và `street_sea` — Vịnh Biển Bắc Minh `北海湾`, cập nhật `OUTDOOR_DISTRICTS` + cổng nối mượt từ `street_lakeside`; đặt trạm Câu Cá + Tiệm Cá + NPC chủ Tiệm Cá ở cả 3 khu Sông / Hồ Tây / Biển)
- Modify: `src/world2d/districtBackdrops.ts` & `src/world2d/worldArt.ts` (vẽ phông nền + mặt nước đặc trưng riêng cho Sông, Hồ Tây, Biển — hải đăng, sóng biển, cầu tàu, rừng liễu bờ sông; gắn Tiệm Cá tại cả 3 khu)
- Create: `src/world2d/fishingAudio.ts` (tổng hợp WebAudio thuần 0 file ngoài: 8 tiếng kéo dây theo cấp cần Tre → Kỳ Lân + 5 tiếng nền chung `castSplash`, `bobberNibble`, `hookSnapSplash`, `lineTensionCreak`, `lineSnap` + âm thắng/Khủng/Thần Thoại)
- Create: `src/world2d/fishingAudio.test.ts` (kiểm tra đủ 8 cấp cần + 5 tiếng nền với mock `AudioContext`, không ném lỗi khi `sfxEnabled=false` hoặc thiếu `AudioContext`)
- Modify: `src/world2d/pinyinAudit.test.ts` (tự động quét thêm 100% câu thoại NPC ở Bến Sông, Vịnh Biển, Tiệm Cá và 81 loài cá)

- [ ] **Step 1: Viết `src/world2d/fishingAudio.test.ts` và mở rộng `pinyinAudit.test.ts`**
- [ ] **Step 2: Implement `fishingAudio.ts`, hoàn thiện `fishingArt.ts` (81 loài + 8 cần), thêm `street_river` & `street_sea` + Tiệm Cá vào `worldMaps.ts` / `districtBackdrops.ts` / `worldArt.ts`**
- [ ] **Step 3: Chạy nghiệm thu Đợt 4 (`npm.cmd test` + `npm.cmd run qa` + chụp ảnh thật 3 khu câu Sông / Hồ Tây / Biển & Tiệm Cá)**

---

### Đợt 5: Vòng Chơi Câu Cá (3 Bước), Túi Câu, Tiệm Cá (4 Chức Năng) & Sổ Cá + Thành Tựu

**Files:**
- Create: `src/world2d/fishingState.ts` (quản lý trạng thái Túi Câu: cần đang dùng & danh sách cần kèm bền từng cây, cuộn dây hiện tại & bền, số lượng 3 loại mồi, cấp Túi Câu 20/40/80, danh sách cá trong túi, Sổ Cá đã mở khóa 81 loài, đồng bộ vào `ProgressRecord` / `localStorage` theo account slot)
- Create: `src/world2d/fishingModal.ts` (vòng chơi câu cá 3 bước chuẩn mục 9 trên Canvas tương tác + nút chạm 1 chạm:
  - Bước 1: chọn mồi/kiểm cần/dây/túi đầy/khóa khu Biển (cần cấp 4+) → Quăng 1 chạm (trừ 1 mồi + 1 bền dây + 1 bền cần) → phao nổi 3–12s (giảm theo mồi) → bóng cá to theo độ hiếm lượn dưới mặt nước → phao chìm `"!"` + `"tõm"` → chạm giật cần (trễ thì nhả móc mất mồi).
  - Bước 2: thanh lực với kim chạy qua lại nhanh dần mỗi nấc, ô xanh ngẫu nhiên mỗi nấc theo % quy định, hiệu ứng rung/ánh sáng/vệt vàng/hạt pha lê theo cấp cần + âm thanh WebAudio tương ứng, trượt trừ thêm bền & trượt 3 lần = tuột, kiểm đứt dây khi `lineTier < fishPower - 1`.
  - Bước 3: thẻ cá lên bờ hiển thị hình vẽ loài, Hán tự + Pinyin + Nghĩa Việt, cỡ + cân nặng + giá tham khảo, cất vào Túi Câu, mở khóa Sổ Cá lần đầu +20 Xu, banner thông báo toàn server khi câu Siêu hiếm / Thần Thoại 鲲)
- Create: `src/world2d/fishShopModal.ts` (Tiệm Cá 4 chức năng dùng chung 3 khu: (1) Bán từng con / Bán hết túi — gọi Worker với cá siêu hiếm/Thần Thoại để cộng `jadeLocked`; (2) Mua 8 Cần · 8 Dây · 3 Mồi · 2 nâng cấp Túi Câu; (3) Sửa cần hỏng/mòn phí 40% giá mua — cần Ngọc trả bằng Ngọc Khóa; (4) Bán phế liệu cần hỏng 10% giá mua)
- Create: `src/world2d/fishDexModal.ts` (Sổ Cá 81 loài chia 2 tab Sông 30 / Biển 51, hiển thị `字 + pinyin + nghĩa Việt`, tiến độ sưu tầm, nút nghe đọc/lưu ôn tập FSRS)
- Modify: `src/services/db.ts`, `src/services/achievements.ts`, `src/services/achievements.test.ts` (gắn 2 huy hiệu sưu tầm đủ 30 Cá Sông & đủ 51 Cá Biển vào hệ Thành tựu sẵn có)
- Modify: `src/screens/WorldScreen.ts` (thay thế minigame `openFishingModal` cũ bằng hệ thống Câu Cá Hán Tự mới; nối action `open_fishing_river`, `open_fishing_lake`, `open_fishing_sea`, `open_fish_shop`, `open_fish_dex`; hiển thị banner thông báo toàn server khi có người câu Siêu hiếm / Thần Thoại)
- Create: `src/world2d/fishingState.test.ts` (test vòng đời Túi Câu: đầy 20/40/80 chặn quăng, mòn bền cần/dây về 0, sửa cần 40%, bán phế liệu 10%, mở Sổ Cá lần đầu +20 Xu không cộng trùng lần 2, điều kiện mở 2 huy hiệu 30 sông / 51 biển)

- [ ] **Step 1: Viết `src/world2d/fishingState.test.ts` và cập nhật `src/services/achievements.test.ts`**
- [ ] **Step 2: Implement `fishingState.ts`, `fishingModal.ts`, `fishShopModal.ts`, `fishDexModal.ts`, nối vào `WorldScreen.ts` và `achievements.ts`**
- [ ] **Step 3: Chạy nghiệm thu Đợt 5 (`npm.cmd test` + `npm.cmd run qa` + chụp ảnh thật vòng chơi câu cá, thanh lực, thẻ cá, Tiệm Cá 4 tab, Sổ Cá)**

---

### Đợt 6: Kiểm Thử Toàn Diện, Rà Soát Ngôn Ngữ & Nghiệm Thu Cuối

**Files:**
- Modify: `TRANG-THAI-PHO-2D.md`, `task_plan.md`, `findings.md`, `progress.md`

- [ ] **Step 1: Kiểm soát tự động 100% Hán tự + Pinyin + nhãn tiền tệ (không còn sót `"Xu Tre"` / `"Ngọc Tre"` trên UI)**
- [ ] **Step 2: Chạy đầy đủ kiểm thử tươi**
  - `npm.cmd test` (toàn bộ unit test + Worker test)
  - `npm.cmd run qa` (`tsc --noEmit && vite build && npx playwright test`)
- [ ] **Step 3: Kiểm thử trực tiếp trong trình duyệt (0 lỗi console, chụp bộ ảnh bằng chứng cuối cùng)**
- [ ] **Step 4: Cập nhật `TRANG-THAI-PHO-2D.md`, đánh dấu hoàn tất 6/6 đợt trong `task_plan.md`, kiểm tra bằng `check-complete.ps1`**
