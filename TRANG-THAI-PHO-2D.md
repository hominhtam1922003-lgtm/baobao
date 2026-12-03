# TRẠNG THÁI DỰ ÁN — YUBAO WORLD 2D (THÀNH PHỐ HỌC TIẾNG TRUNG 2D)

- **Thư mục gốc project:** `C:\Users\Administrator\Documents\GitHub\baobao`
- **Cập nhật lần cuối:** `2026-12-03 18:27 (+07:00)`
- **Mục tiêu tổng thể:** Thay thế hoàn toàn giao diện web 3D + sidebar cũ bằng thế giới mở màn hình ngang **2.5D Anime-Chibi (`Yubao World 2D`)**; trang chủ `#/` vào thẳng thành phố full-screen, các màn hình học (`#/day/:n`, `#/review`, `#/speaking`, `#/listening/...`, `#/writing/...`, `#/pass`) quay lại `#/` mượt mà không còn sidebar hay Bao 3D cũ.

---

## 1. TRẠNG THÁI KIỂM CHỨNG HIỆN TẠI (ĐÃ PASS TOÀN BỘ)

- **Unit tests (`npm.cmd test` / Vitest):** **32/32 file pass — 260/260 test pass**.
- **TypeScript + Production Build (`npm.cmd run build` = `tsc --noEmit && vite build`):** **Exit code 0** (không lỗi TS/build).
- **Kiểm thử trình duyệt (`http://127.0.0.1:5173/#/`):** **0 lỗi console, 0 request lỗi**.
- **Môi trường Windows / PowerShell 5.1 (BẮT BUỘC LƯU Ý CHO PHIÊN MỚI):**
  - Luôn thêm Node vào PATH và dùng `npm.cmd` (PowerShell chặn `npm.ps1`):
    ```powershell
    $env:Path = "C:\Program Files\nodejs;" + $env:Path
    Set-Location "C:\Users\Administrator\Documents\GitHub\baobao"
    npm.cmd test
    if ($LASTEXITCODE -eq 0) { npm.cmd run build }
    ```
  - PowerShell 5.1 **không hỗ trợ `&&`**, luôn dùng `; if ($LASTEXITCODE -eq 0) { ... }`.
  - Chạy dev server: `npm.cmd run dev -- --port 5173 --host 127.0.0.1`.

---

## 2. NHỮNG GÌ ĐÃ LÀM XONG (KÈM DANH SÁCH FILE)

### A. Đã xóa bỏ hoàn toàn giao diện 3D & Web cũ
- Đã gỡ toàn bộ `three`, `bao3d`, `public/models`, `public/draco`, các màn cũ (`MapScreen`, `ShopScreen`, `ProfileScreen`, `Demo3DScreen`, sidebar cũ của `AppShell`).
- Đã bỏ hoàn toàn ảnh nền cũ (`public/scenes/*.webp`) khỏi nền đường phố 2D; toàn bộ thành phố vẽ thuần Canvas 2D đồng bộ phong cách Anime-Chibi.
- Tài khoản đăng ký mới (`src/components/OnboardingGate.ts`) đã bỏ ảnh đất sét cũ `bao/bao-clay.webp`, thay bằng xem trước **Nhân vật Chibi 2D sống động** cho chọn **Nam / Nữ** ngay khi tạo tài khoản.

### B. Hệ thống lõi Yubao World 2D (`src/world2d/` & `src/screens/WorldScreen.ts`)

| File | Vai trò & Tính năng đã hoàn thành |
|---|---|
| `src/world2d/types.ts` | Kiến trúc dữ liệu nhân vật Chibi đa lớp (`ChibiAvatarConfig`) + danh mục **126+ món thời trang/phụ kiện**, **8 Set Đồ Nguyên Bộ** (`WORLD_OUTFIT_SETS`), **8 Kiến Trúc Nhà Riêng 2D** (`WORLD_HOUSES`), Học vị (`computeScholarRank`), lưu bền vững `localStorage` (`loadSavedChibiAvatar`, `saveChibiAvatar`). |
| `src/world2d/characterRenderer.ts` | Bộ vẽ **Nhân vật Chibi 2D Nam & Nữ** nét mảnh mượt (`#45303C`, `1.48–1.55px`), 3 hướng (`down`, `up`, `side`), **đảo chiều chuẩn 180° khi xoay Sau** (tay trái đảo sang trái màn hình, tay phải đảo sang phải màn hình, vẽ phía sau thân/phụ kiện lưng). Đã vẽ đủ: **14 kiểu tóc** (liền khối tỉa tầng lớp, không còn khối hộp vuông hay đường cắt ngang), **11 màu tóc**, **5 tông da**, **8 kiểu mắt**, **7 kiểu mặt**, **14 áo/váy**, **8 quần/váy rời**, **8 giày/chân**, **12 mũ/đầu**, **8 kính/mặt**, **9 phụ kiện tay trái (`prop`)**, **8 phụ kiện tay phải (`rightProp`)**, **6 phụ kiện cầm 2 tay (`twoHandProp`)**, **11 phụ kiện lưng (`wing`)**, **9 hào quang (`aura`)**, chân đạp xe khớp vòng tròn thật (`pedalAngle`), **5 loài Pet đồng hành** (`panda`, `fox`, `corgi`, `cat`, `dragon`) & **5 loài NPC linh vật** (`principal`, `driver`, `postman`, `fisher`, `master`). |
| `src/world2d/vehicles2d.ts` | **12 Phương tiện 2D** tách lớp Sandwich (`back` → người lái + bạn/Pet → `front`) + đổi màu sơn Chroma: `xe-dap`, `xe-may`, `xe-hoi`, `thuyen-rong`, `khinh-khi-cau`, `ngu-kiem`, `van-truot`, `vespa-kem`, `sieu-xe` (540 tốc độ + Nitro), `xe-keo-co-phong`, `may-can-dau`, `phi-thuyen-tre` (UFO). Tỷ lệ xe & người đồng bộ 1:1 (`scale 1.14×`). |
| `src/world2d/worldMaps.ts` | Bản đồ **Thành Phố Ngọc Bảo** gồm **8 Khu Phố ngoài trời** nối vòng liên hoàn (dài `3200–3800px`) và **12 Không gian Nội thất** đi lại được bên trong tòa nhà. |
| `src/world2d/worldArt.ts` | Mỹ thuật 2D toàn thành phố: 3 lớp Skyline parallax + Tàu điện trên cao `Yubao Metro` + 4 buổi theo giờ thực (`dawn/day/sunset/night`) + 5 thời tiết (`petals/rain/snow/lanterns/clear`), vỉa hè rộng 28%, Đài phun nước Hoa Sen 2 tầng (tại `x=2020`), bỏ hoàn toàn dây đèn lồng lơ lửng trên trời, bảng hiệu tự đo chữ (`drawAutoPlaque` không tràn chữ), **8 kiến trúc Nhà Riêng 2D** (`drawCustomHouseFacade` áp dụng thật ra phố Hồ Tây Hồ & đổi tông nội thất `int_home`), và **toàn bộ 12 nội thất nhà chức năng** dựng lại dày đặc đồ nội thất 2D thật (không còn hộp trắng chứa emoji hay tường/sàn trống trơn). |
| `src/world2d/worldEngine.ts` | Game loop 60 FPS, Y-sorting, chuyển cảnh fade, đi bộ + lái 12 xe + chở NPC, Pet bám theo đảo hướng chuẩn 180°. **Logic cửa/trạm chuẩn xác:** cửa `door`/`exit` bắt buộc đứng sát thảm cửa (`Math.abs(playerX - p.x) < 58 && playerLane < 0.24`), bấm cửa/trạm từ xa sẽ tự chạy lại sát cửa/trạm mới kích hoạt. **Đã vá dứt điểm lỗi tự đi sang trái:** dùng `e.code` thay vì `e.key` (chống kẹt Unikey/Telex), mở rộng dead-zone HUD quanh cần gạt & nút phải, tự xóa input khi blur/đổi tab/mở modal. |
| `src/world2d/characterCreatorModal.ts` | Màn Tạo Nhân Vật lần đầu phong phú: chọn Giới tính Nam/Nữ miễn phí lần đầu (ghi rõ đổi sau tại Salon tốn 99 Ngọc), 6 tóc Nam / 8 tóc Nữ, 9 màu tóc, 5 tông da, 6 kiểu mắt, 5 kiểu mặt, 5 trang phục, 4 quần/váy, xem trước 3 góc có đảo vị trí Pet chuẩn 180°. |
| `src/world2d/hudIcons.ts` | Bộ icon vector SVG inline cho HUD (không dùng system emoji trên thanh HUD chính). |
| `src/world2d/chatModeration.ts` & `chatModeration.test.ts` | Bộ kiểm duyệt chat & đặt tên 4 lớp (Việt · Trung · Anh, chặn link lạ, SĐT, từ cấm, rate-limit) — an toàn cho trẻ em. |
| `src/world2d/worldSocialModals.ts` | Modal Tài khoản Cloud, Bạn bè (Friend ID), Cài đặt tích hợp trong game. |
| `src/screens/WorldScreen.ts` | Màn hình chính 2D full-screen: HUD phong cách game 2D + **Cần gạt tròn cảm ứng 360°** (PC & Mobile) + nút tròn `Nhảy`/`Lên xe` + mini avatar + toàn bộ các modal tương tác: Bản đồ **8 Khu Phố**, Phòng Thay Đồ **120+ món + 8 Set đồ** (xem trước 3 góc, đảo Pet chuẩn), **Đổi giới tính tại Salon tốn 99 Ngọc Tre**, Showroom **12 Xe 2D** có canvas xem trước đổi màu trực tiếp, Cửa hàng **8 Nhà Riêng 2D** có canvas xem trước trực tiếp, Kho đồ 5 ngăn, Học Viện 34 ngày, Tour 34 thành phố, Bưu Điện Shipper, Câu Cá Tây Hồ, Huấn Luyện Pet, Quán Trà Sữa, Quán Bánh Bao, Vòng Quay, Trà Quán Thành Ngữ, Lôi Đài Hán Tự, **Nhà Hàng Lẩu Tứ Xuyên**, **Đèn Lồng Đố Chữ**, **Rạp Hát Cổ Nhạc**, **Thư Pháp Đường**, **Bảo Tàng Văn Hóa**, **Nhà Ga Cao Tốc Liên Thành**. |
| `src/services/srsEngine.ts` | Đã bổ sung `earnWorldCoins`, `spendWorldCoins` (Xu Tre thật) và `spendWorldJade` (Ngọc Tre thật cho phí **99 Ngọc** đổi giới tính tại Salon). |
| `src/screens/VocabLessonScreen.ts` | Đã sửa triệt để lỗi "auto A là đúng" bằng `shuffledOrder(...)` cho bước **Mẫu câu khung (`pattern`)** và **Sắp xếp thẻ từ (`sentence-tiles`)**. |

---

## 3. CẤU TRÚC THÀNH PHỐ NGỌC BẢO HIỆN TẠI (8 KHU PHỐ · 12 NỘI THẤT)

Vòng kết nối 8 khu phố ngoài trời:
1. **`street_plaza` (3400px — Quảng Trường Ngọc Bảo):** Tour Buýt 34 Thành Phố, **Quán Trà Sữa Bao (`int_boba`)**, Quán Bánh Bao & Mì Kéo, Đài phun nước Hoa Sen (`x=2020`), Bưu Điện Giao Hàng.
2. **`street_school` (3200px — Khu Học Viện Tiếng Trung):** Trà Quán Thành Ngữ, **Học Viện Tiếng Trung (`int_school`)**, **Lôi Đài Hán Tự (`int_arena`)**.
3. **`street_garage` (3800px — Khu Gara & Đường Đua Test):** **Showroom Gara Xe (`int_garage`)**, đường đua 1200→3440px, Trạm Shipper.
4. **`street_nightmarket` (3400px — Phố Ẩm Thực & Chợ Đêm):** **Nhà Hàng Lẩu Tứ Xuyên (`int_hotpot`)**, Đèn Lồng Đố Chữ Nguyên Tiêu, Sạp Ẩm Thực Đêm.
5. **`street_culture` (3400px — Phố Cổ Thư Pháp & Rạp Hát):** **Rạp Hát & Cổ Nhạc Đường (`int_theater`)**, Thư Pháp Đường, Bảo Tàng Văn Hóa Ngọc Bảo.
6. **`street_station` (3200px — Nhà Ga Cao Tốc Liên Thành):** **Sảnh Ga Cao Tốc Liên Thành (`int_station`)** (bảng LED chuyến tàu đi `Thượng Hải · Trường An · Thành Đô · Bắc Kinh`), Quầy Vé Tàu Liên Thành.
7. **`street_lakeside` (3400px — Khu Nhà & Hồ Tây Hồ):** **Nhà Riêng Của Bạn (`int_home`, đổi được 8 mẫu kiến trúc)**, Vườn Tre Thu Hoạch, Câu Cá Hán Tự Tây Hồ.
8. **`street_shopping` (3600px — Phố Mua Sắm Thời Trang):** **Salon Tóc & Mặt (`int_shop_hair`)**, **Tiệm Thời Trang (`int_shop_fashion`)**, Vòng Quay Tiếng Trung, **Tiệm Phụ Kiện Lưng (`int_shop_wings`)**, **Tiệm Thú Cưng Bao (`int_shop_pet`)**.

---

## 4. CÁC QUYẾT ĐỊNH & RÀNG BUỘC ĐÃ CHỐT (KHÔNG ĐƯỢC PHÁ VỠ)

1. **Không quay lại Web cũ / 3D / Ảnh nền cũ:** Mọi cảnh đường phố & nội thất đều dùng pure 2D game art; tuyệt đối không chèn lại sidebar web cũ, Bao 3D hay ảnh `public/scenes/*.webp` làm nền đường phố.
2. **Chuẩn logic không gian 180°:**
   - Đồ cầm tay trái (`prop`) ở bên phải màn hình khi quay `Trước`, tự đảo sang **trái màn hình phía sau thân/phụ kiện lưng** khi quay `Sau`.
   - Đồ cầm tay phải (`rightProp`) ngược lại: trái màn hình khi quay `Trước`, đảo sang **phải màn hình phía sau thân/phụ kiện lưng** khi quay `Sau`.
   - Con **Pet** trong mọi canvas xem trước và ngoài thế giới tự đảo đối xứng khi nhân vật quay `Sau`.
3. **Phụ kiện lưng (`Phụ kiện lưng`):** Nhân vật khởi đầu mặc định `wing: 'none'` (không đeo sẵn cánh). Mục cánh luôn gọi là **`Phụ kiện lưng`** / **`Tiệm Phụ Kiện Lưng & Trang Sức (背饰工坊)`**.
4. **Giới tính & Phí đổi giới tính:**
   - Lúc tạo tài khoản / tạo nhân vật lần đầu được chọn miễn phí **Nam** hoặc **Nữ**.
   - Sau đó **chỉ được đổi giới tính tại Salon Tóc & Mặt (`shop_hair`)** với phí **`99 Ngọc Tre`** (`spendWorldJade(99)`). Không mở nút đổi giới tính miễn phí trong Kho đồ.
5. **Logic cửa ra vào & trạm tương tác:**
   - Phải đi sát thảm cửa (`Math.abs(playerX - p.x) < 58 && playerLane < 0.24`) mới hiện nút `(E)` và kích hoạt ra/vào.
   - Click cửa/trạm từ xa sẽ tự chạy lại sát cửa/trạm trước rồi mới mở/chuyển cảnh.
6. **Xáo trộn đáp án tiếng Trung:** Mọi câu hỏi trắc nghiệm / điền từ / sắp xếp thẻ trong cả bài học lẫn minigame thành phố **bắt buộc xáo trộn** (`shuffledOrder` hoặc `shuffleArr`), tuyệt đối không để đáp án đúng cố định ở vị trí A.
7. **Bảo vệ test bảo mật `src/services/rename-guard.test.ts`:** CHỈ `src/services/srsEngine.ts` (`renameLearner`) và `src/components/OnboardingGate.ts` được phép ghi `saveSettings({ learnerName: ... })`. Không ghi trực tiếp `learnerName` trong `WorldScreen.ts` hay các file `world2d/*`.
8. **Không phụ thuộc `image-generator`:** Tool `image-generator` trước đó gặp lỗi HTTP 503 hết tải; toàn bộ mỹ thuật hiện tại dùng Canvas 2D vector + inline SVG hoạt động ổn định 100% offline/nhanh.

---

## 5. ĐANG LÀM DỞ & VIỆC CÒN LẠI (ROADMAP TIẾP THEO)

- **Trạng thái công việc hiện tại:** **Thành Phố 1 (`Thành Phố Ngọc Bảo`) đã hoàn thiện xong toàn bộ các hạng mục được yêu cầu**, không có file nào bị sửa dở dang.
- **Việc tiếp theo khi mở phiên mới (theo yêu cầu người dùng: "chuẩn bị cho thành phố khác"):**
  1. **Kiến trúc Đa Thành Phố (`Multi-City System`):**
     - Tách cấu trúc `CityId` (`city_ngocbao` | `city_shanghai` | `city_changan` | `city_chengdu` | `city_beijing`) trong `worldMaps.ts` và nâng cấp `openIntercityHubModal()` trong `WorldScreen.ts` để bấm **Mua vé / Lên Tàu Cao Tốc** là chuyển thật sang các khu phố của Thành Phố mới!
  2. **Xây dựng Thành Phố 2 (ưu tiên theo chọn lựa của người dùng):**
     - **Thượng Hải Tân Thế Giới (`上海外滩`):** Bến Thượng Hải, Tháp Minh Châu Phương Đông, Phố đi bộ Nam Kinh, Cảng Du Thuyền, Trung tâm Thương mại Hiện đại + nhiệm vụ tiếng Trung chủ đề Du lịch & Mua sắm đô thị.
     - Hoặc **Cổ Đô Trường An (`大唐长安`):** Đại Đường Bất Dạ Thành, Tháp Đại Nhạn, Phố Đèn Lồng Nghìn Năm, Hán Phục Phường, Trạm Dịch Ngựa + minigame thơ Đường & cổ phong.
     - Hoặc **Thành Đô Vương Quốc Gấu Trúc (`成都熊猫谷`):** Công viên Gấu Trúc Khổng Lồ, Phố Cổ Cẩm Lý, Đại Tiệc Lẩu & Trà Quán + hệ thống nuôi/chăm Pet mở rộng.
  3. **Mở rộng nâng cao (tùy chọn):**
     - Lưu danh sách **phương tiện đã mua** bằng Xu Tre (`ownedVehicles`) nếu muốn khóa mua xe thật thay vì cho thử tự do toàn bộ 12 xe.
     - Bổ sung chế độ **Tùy biến đồ nội thất trong Nhà Riêng** (kéo/chọn kiểu sofa, giường, thảm, bàn trà riêng biệt) và **Thăm nhà bạn bè qua Friend ID**.
     - Âm thanh nhạc nền (BGM) dịu nhẹ riêng cho từng khu phố / thành phố + hiệu ứng bước chân/động cơ xe.

---

## 6. LỖI ĐÃ BIẾT / ĐIỂM CẦN LƯU Ý KHI LÀM TIẾP

- **Không còn lỗi crash hay lỗi logic nghiêm trọng** (260/260 unit test pass, 0 console errors).
- **Lưu ý nhỏ để cải tiến dần:**
  1. **Tương thích font Emoji trên Windows cũ:** Một số emoji Unicode 14+ (như `🪷`, `🪭`, `🪈`) có thể hiện thành ô vuông thiếu glyph trên Windows cũ — đã thay các icon này trong `types.ts`, phiên mới khi thêm vật phẩm nhớ ưu tiên emoji cơ bản hoặc inline SVG.
  2. **Kích thước bundle chunk (`WorldScreen.js ~304 kB`, `index.js ~304 kB`):** Vite có cảnh báo nhẹ về chunk >500 kB của thư viện ngoài (`firebase`/font). Khi thêm Thành Phố 2–4, nên tách dữ liệu map & mỹ thuật từng thành phố ra file riêng (VD: `src/world2d/cities/shanghaiMap.ts`, `shanghaiArt.ts`) và lazy-import khi lên tàu để giữ tốc độ tải nhanh.
  3. **Kiểm tra thủ công thêm trên màn hình di động dọc/ngang nhỏ (`< 700px`):** Các modal lớn (`Phòng Thay Đồ`, `Showroom 12 Xe`, `8 Mẫu Nhà`) đang tối ưu rất đẹp ở desktop/tablet ngang (`1280×720`); nếu test trên điện thoại nhỏ cần đảm bảo grid chuyển 1 cột mượt không bị tràn ngang.
  4. **Ngọc Tre để test đổi giới tính 99 Ngọc:** Tài khoản mới tạo có `0 Ngọc Tre` (theo thiết kế kinh tế gốc của app — Ngọc nhận từ sự kiện/VIP/mã quà). Khi bấm đổi giới tính ở Salon sẽ báo đúng thiếu Ngọc (`Chưa đủ Ngọc Tre! Cần 💎 99 Ngọc...`); nếu người dùng muốn thêm cách cày Ngọc miễn phí trong game (VD: thưởng Ngọc khi lên Học vị / hoàn thành mốc 34 ngày / nhiệm vụ tuần), có thể nối `earnWorldJade` ở phiên tiếp theo.
