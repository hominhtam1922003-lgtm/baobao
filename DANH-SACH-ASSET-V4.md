# DANH SÁCH TOÀN BỘ ASSET ĐỒ HỌA V4 — YUBAO WORLD 2D

> **Quy chuẩn mỹ thuật V4 đã khóa:**
> - **Ảnh mẫu chuẩn:** `public/world/buildings/city_quan_tra_sua.webp`, `public/vehicles/xe_xe-may.webp`, `public/pets/pet_panda.png`, `public/world/backdrops/bg_street_plaza.jpg`
> - **Phong cách:** Anime Chibi / Ghibli cel-shading 2 tông màu ấm, nét mực nâu sẫm `#3B2A2E` sạch mượt.
> - **Nền ảnh:**
>   - **Nhà / Sạp / Xe / Pet / Nhân vật & Đồ:** Nền trắng tinh `#FFFFFF` để tách nền trong suốt bằng `node tools/process-v4-sprite.mjs <in.png> <out.png> --threshold=238 --pad=4`.
>   - **Nền Quận (`backdrops/`) & Nội thất (`interiors/`):** Tranh ngang 16:9 (`.jpg` / `.webp`), không cần tách nền.
> - **Góc nhìn:**
>   - **Nhà / Sạp:** Chính diện phẳng 100% (`flat front orthographic elevation`), chân đế đá ngang phẳng, **bảng hiệu để trống không viết chữ** (game tự ghép bảng tên tiếng Việt).
>   - **Phương tiện:** Ngang 90° quay mặt sang **PHẢI** (`side profile facing right`).
>   - **Pet:** Toàn thân dễ thương hướng chéo nhẹ trước-phải, chân chạm đáy.
>   - **Nhân vật & Lớp trang phục:** Theo rig Chibi 128×128 (neo chính giữa 2 bàn chân `pivotX = 0.5, pivotY = 1.0`, hỗ trợ 3 góc Trước / Ngang / Sau).
> - **Luật chữ:** Tuyệt đối **KHÔNG** vẽ chữ Hán, chữ cái, logo hay watermark trong ảnh sprite.

---

## TỔNG QUAN TIẾN ĐỘ HIỆN TẠI

| Hạng mục | Thư mục lưu | Đã có chuẩn V4 | Còn thiếu | Tổng |
|---|---|---:|---:|---:|
| 1. Nền Panorama 10 Quận | `public/world/backdrops/` | 10 | 0 | 10 |
| 2. Phương tiện (14 xe) | `public/vehicles/` | 10 | 4 | 14 |
| 3. Nhà chức năng có cửa | `public/world/buildings/` | 3 | 16 | 19 |
| 4. Trạm chức năng & Sạp phố | `public/world/buildings/` | 0 | 18 | 18 |
| 5. Nhà phố trang trí | `public/world/buildings/` | 0 | 12 | 12 |
| 6. Nhà riêng (Quận 8) | `public/world/buildings/` | 1 | 9 | 10 |
| 7. Không gian Nội thất 2.5D | `public/world/interiors/` | 1 | 17 | 18 |
| 8. Thú cưng (10 loài) + 6 Đồ Pet | `public/pets/` | 1 | 15 | 16 |
| 9. Nhân vật, Trang phục & Phụ kiện (sprite) | `public/characters/` · `public/layers/` | 0* | 114 | 114 |
| **TỔNG CỘNG CẦN VẼ** | | **26** | **205** | **231** |

*\*Ghi chú: 51 file cũ trong `public/layers/` là lớp đồ cho linh vật Gấu Bao cũ, chưa dùng cho nhân vật người Chibi 2D mới.*

---

## 1. NỀN PANORAMA 10 QUẬN (`public/world/backdrops/`) — 10/10 HOÀN THÀNH

- [x] `bg_street_plaza.jpg` — Quận 1 · Quảng Trường Ngọc Bảo
- [x] `bg_street_school.jpg` — Quận 2 · Khu Học Viện Tiếng Trung
- [x] `bg_street_chinatown.jpg` — Quận 3 · Khu Phố Người Hoa
- [x] `bg_street_garage.jpg` — Quận 4 · Khu Gara & Trường Đua
- [x] `bg_street_nightmarket.jpg` — Quận 5 · Phố Ẩm Thực & Chợ Đêm
- [x] `bg_street_culture.jpg` — Quận 6 · Phố Cổ & Bảo Tàng
- [x] `bg_street_station.jpg` — Quận 7 · Nhà Ga Cao Tốc Liên Thành
- [x] `bg_street_lakeside.jpg` — Quận 8 · Khu Nhà Riêng & Hồ Tây
- [x] `bg_street_shopping.jpg` — Quận 9 · Phố Mua Sắm & Nội Thất
- [x] `bg_street_entertainment.jpg` — Quận 10 · Khu Phố Giải Trí

---

## 2. PHƯƠNG TIỆN (`public/vehicles/`) — 10/14 ĐÃ CÓ, CÒN THIẾU 4

- [x] `xe_xe-dap.webp` — Xe Đạp
- [x] `xe_xe-dap-dien.webp` — Xe Đạp Điện
- [x] `xe_xe-may.webp` — Xe Máy
- [x] `xe_xe-hoi-nho.webp` — Xe Hơi Nhỏ
- [x] `xe_xe-hoi.webp` — Ô Tô Con
- [x] `xe_o-to-mui-tran.webp` — Ô Tô Mui Trần
- [x] `xe_xe-ban-tai.webp` — Xe Bán Tải
- [x] `xe_xe-co-vintage.webp` — Xe Cổ Vintage
- [x] `xe_xe-the-thao.webp` — Xe Thể Thao
- [x] `xe_sieu-xe.webp` — Siêu Xe Huyền Thoại
- [ ] `xe_suv-gia-dinh.webp` (hoặc `.png`) — **SUV Gia Đình** *(góc ngang 90° quay phải, + lớp `-mask` / `-details` / `-front` nếu sơn Chroma)*
- [ ] `xe_limousine.webp` (hoặc `.png`) — **Xe Limousine Dài** *(góc ngang 90° quay phải)*
- [ ] `xe_ngu-kiem.webp` (hoặc `.png`) — **Phi Kiếm Ngự Không** *(Huyền Thoại, màu cố định, ngang 90° quay phải)*
- [ ] `xe_truc-thang.webp` (hoặc `.png`) — **Trực Thăng Ngọc Bảo** *(Huyền Thoại, màu cố định, ngang 90° quay phải)*

---

## 3. 19 TÒA NHÀ CHỨC NĂNG CÓ CỬA VÀO (`public/world/buildings/`) — 3/19 ĐÃ CÓ, CÒN THIẾU 16

- [x] `city_quan_tra_sua.webp` — Quán Trà Sữa Ngọc Bảo (Quận 1)
- [ ] `city_don_canh_sat.png` — Đồn Cảnh Sát Ngọc Bảo (Quận 1)
- [ ] `city_hoc_vien.png` — Học Viện Tiếng Trung (Quận 2)
- [ ] `city_thu_vien.png` — Thư Viện Ngọc Bảo (Quận 2)
- [ ] `city_loi_dai.png` — Lôi Đài Hán Tự (Quận 2)
- [ ] `city_nha_hang_lau.png` — Nhà Hàng Lẩu Tứ Xuyên (Quận 3 & 5)
- [ ] `city_nha_hat_co_phong.png` — Rạp Hát Cổ Nhạc (Quận 3)
- [ ] `city_showroom_gara.png` — Showroom Gara Xe (Quận 4)
- [x] `city_nha_tho_lon.png` — Thánh Đường Ngọc Bảo (Quận 6)
- [x] `city_chua_dai_bao.png` — Chùa Đại Bảo Tự (Quận 6)
- [ ] `city_nha_ga_cao_toc.png` — Sảnh Ga Cao Tốc Liên Thành (Quận 7)
- [ ] `city_ngan_hang.png` — Ngân Hàng Ngọc Bảo (Quận 7)
- [ ] `city_benh_vien.png` — Bệnh Viện Ngọc Bảo (Quận 8)
- [ ] `city_salon_toc.png` — Salon Tóc & Mặt (Quận 9)
- [ ] `city_shop_thoi_trang.png` — Tiệm Thời Trang (Quận 9)
- [ ] `city_tiem_phu_kien.png` — Tiệm Phụ Kiện Lưng (Quận 9)
- [ ] `city_tiem_thu_cung.png` — Tiệm Thú Cưng (Quận 9)
- [ ] `city_tiem_dia_oc.png` — Tiệm Địa Ốc (Quận 9)
- [ ] `city_tiem_noi_that.png` — Tiệm Nội Thất (Quận 9)

---

## 4. 18 CÔNG TRÌNH TRẠM CHỨC NĂNG & SẠP PHỐ (`public/world/buildings/`) — 0/18

### 10 Công trình lớn (`city_*`)
- [ ] `city_rap_chieu_phim.png` — Rạp Chiếu Phim YouTube (Quận 10)
- [ ] `city_cafe_nhac_3_tang.png` — Quán Café Nhạc 3 Tầng (Quận 10)
- [ ] `city_truong_dua.png` — Cổng Trường Đua 16.000m (Quận 4)
- [ ] `city_buu_dien.png` — Bưu Điện Giao Hàng (Quận 1 & 4)
- [ ] `city_tra_quan_thanh_ngu.png` — Trà Quán Thành Ngữ (Quận 2)
- [ ] `city_quan_banh_bao.png` — Quán Bánh Bao & Mì Kéo (Quận 3)
- [ ] `city_phong_tranh_thu_phap.png` — Phòng Tranh & Thư Pháp (Quận 3 & 6)
- [ ] `city_bao_tang.png` — Bảo Tàng Ngọc Bảo (Quận 6)
- [ ] `city_quay_ve_tau.png` — Quầy Vé Tàu Liên Thành (Quận 7)
- [ ] `city_tiem_ca_ho_tay.png` — Tiệm Cá Hồ Tây (Quận 8)

### 8 Trạm · Sạp · Xe đẩy (`stall_*`)
- [ ] `stall_tram_xe_buyt.png` — Trạm Xe Buýt Du Lịch (Quận 1)
- [ ] `stall_vong_quay.png` — Vòng Quay May Mắn (Quận 9 & 10)
- [ ] `stall_den_long_do_chu.png` — Quầy Đèn Lồng Đố Chữ (Quận 3 & 5)
- [ ] `stall_xe_keo_ho_lo.png` — Xe Kẹo Hồ Lô (Quận 3)
- [ ] `stall_xe_tra_chanh.png` — Xe Trà Chanh (Hàng rong)
- [ ] `stall_sap_quan_ao_dem.png` — Sạp Quần Áo Chợ Đêm (Quận 5)
- [ ] `stall_sap_xien_nuong.png` — Sạp Xiên Nướng Đêm (Quận 5)
- [ ] `stall_xe_banh_kep.png` — Xe Bánh Kếp Trứng (Quận 5)

---

## 5. 12 MẪU NHÀ PHỐ TRANG TRÍ DỌC 10 QUẬN (`public/world/buildings/`) — 0/12

- [ ] `pho_nha_sach.png` — Nhà Sách
- [ ] `pho_tiem_hoa.png` — Tiệm Hoa
- [ ] `pho_cafe_meo.png` — Cà Phê Mèo
- [ ] `pho_tiem_banh.png` — Tiệm Bánh
- [ ] `pho_tiem_tra.png` — Tiệm Trà
- [ ] `pho_tiem_thuoc.png` — Tiệm Thuốc
- [ ] `pho_tiem_gom.png` — Tiệm Gốm
- [ ] `pho_tiem_den.png` — Tiệm Đèn
- [ ] `pho_banh_ngot.png` — Bánh Ngọt
- [ ] `pho_tap_hoa.png` — Tạp Hóa
- [ ] `pho_tiem_may.png` — Tiệm May
- [ ] `pho_nha_pho.png` — Nhà Phố 3 Tầng

---

## 6. 10 MẪU NHÀ RIÊNG CỦA NGƯỜI CHƠI — QUẬN 8 (`public/world/buildings/`) — 1/10 ĐÃ CÓ

- [ ] `nha_leu_tranh_nho.png` — Lều Tranh Nhỏ
- [ ] `nha_nha_go_ven_ho.png` — Nhà Gỗ Ven Hồ
- [ ] `nha_nha_pho_2_tang.png` — Nhà Phố 2 Tầng
- [ ] `nha_biet_thu_vuon.png` — Biệt Thự Vườn
- [ ] `nha_can_ho_cao_cap.png` — Căn Hộ Cao Cấp
- [ ] `nha_penthouse_ho_tay.png` — Penthouse Hồ Tây
- [ ] `nha_biet_thu_bien.png` — Biệt Thự Biển
- [ ] `nha_lau_dai_ngoc.png` — Lâu Đài Ngọc
- [ ] `nha_nha_banh_gung.png` — Nhà Bánh Gừng Giáng Sinh
- [x] `nha_lau_den_long.png` — Lầu Đèn Lồng Tết

---

## 7. 18 KHÔNG GIAN NỘI THẤT 2.5D (`public/world/interiors/`) — 1/18 ĐÃ CÓ

- [ ] `int_boba.jpg` — Nội thất Quán Trà Sữa Ngọc Bảo
- [ ] `int_police.jpg` — Nội thất Đồn Cảnh Sát Ngọc Bảo
- [ ] `int_school.jpg` — Nội thất Học Viện Tiếng Trung
- [ ] `int_library.jpg` — Nội thất Thư Viện Ngọc Bảo
- [ ] `int_arena.jpg` — Nội thất Lôi Đài Hán Tự
- [ ] `int_hotpot.jpg` — Nội thất Nhà Hàng Lẩu Tứ Xuyên
- [ ] `int_theater.jpg` — Nội thất Rạp Hát Cổ Nhạc
- [ ] `int_garage.jpg` — Nội thất Showroom Gara Xe
- [ ] `int_cathedral.jpg` — Nội thất Thánh Đường Ngọc Bảo
- [ ] `int_temple.jpg` — Nội thất Chính Điện Đại Bảo Tự
- [ ] `int_station.jpg` — Nội thất Sảnh Ga Cao Tốc Liên Thành
- [ ] `int_bank.jpg` — Nội thất Ngân Hàng Ngọc Bảo
- [ ] `int_hospital.jpg` — Nội thất Bệnh Viện Ngọc Bảo
- [ ] `int_shop_hair.jpg` — Nội thất Salon Tóc & Mặt
- [ ] `int_shop_fashion.jpg` — Nội thất Tiệm Thời Trang
- [ ] `int_shop_wings.jpg` — Nội thất Tiệm Phụ Kiện Lưng
- [ ] `int_shop_pet.jpg` — Nội thất Tiệm Thú Cưng
- [x] `int_real_estate.jpg` — Nội thất Tiệm Địa Ốc
- [ ] `int_furniture.jpg` — Nội thất Tiệm Nội Thất

---

## 8. THÚ CƯNG (10 LOÀI) & ĐỒ PET (6 MẪU) (`public/pets/`) — 1/16 ĐÃ CÓ

### 10 Loài Pet (`pet_<id>.png`)
- [x] `pet_panda.png` — Gấu Trúc Bao
- [ ] `pet_cat.png` — Mèo Tam Thể May Mắn
- [ ] `pet_corgi.png` — Cún Corgi Bông
- [ ] `pet_rabbit.png` — Thỏ Tuyết Tai Dài
- [ ] `pet_duck.png` — Vịt Vàng Mũm Mĩm
- [ ] `pet_parrot.png` — Vẹt Cầu Vồng Biết Nói
- [ ] `pet_turtle.png` — Rùa Ngọc Bích Điềm Tĩnh
- [ ] `pet_hamster.png` — Hamster Bơ Mật Má Phính
- [ ] `pet_fox.png` — Cáo Đỏ Tiểu Ly
- [ ] `pet_dragon.png` — Tiểu Long Ngọc Bích

### 6 Đồ Pet (`petSkin`)
- [ ] `pet_skin_classic.png` — Trang phục Cổ điển
- [ ] `pet_skin_bow_pastel.png` — Nơ Cổ Pastel Ngọt Ngào
- [ ] `pet_skin_explorer_pack.png` — Ba-lô Thám Hiểm Nhí
- [ ] `pet_skin_tet_red.png` — Đường Trang Tết Đỏ
- [ ] `pet_skin_kungfu.png` — Đai Võ Sư Kung Fu
- [ ] `pet_skin_moon_god.png` — Vầng Trăng Nguyệt Thần

---

## 9. NHÂN VẬT, DIỆN MẠO, TRANG PHỤC & PHỤ KIỆN (`src/world2d/types.ts`) — 114 MÓN SPRITE + 36 MÀU/HIỆU ỨNG

### 9.1. Khung Nhân Vật Chuẩn (2)
- [ ] `gender:male` — Khung thân Nhân vật Nam (Trước / Ngang / Sau)
- [ ] `gender:female` — Khung thân Nhân vật Nữ (Trước / Ngang / Sau)

### 9.2. Kiểu Tóc (14)
- [ ] `hair_boy_short` — Nam 7/3 Lãng Tử
- [ ] `hair_spiky` — Nam Cá Tính
- [ ] `hair_side_part` — Nam Rẽ Ngôi Hàn
- [ ] `hair_wolf_cut` — Tóc Wolf Cut Ngầu
- [ ] `hair_samurai_bun` — Búi Kiếm Khách
- [ ] `hair_prince_flow` — Công Tử Cổ Trang
- [ ] `hair_twin_bun` — Búi Na Tra
- [ ] `hair_bob` — Tóc Bob Ngắn
- [ ] `hair_ponytail` — Đuôi Ngựa Cao
- [ ] `hair_twin_tails` — Hai Bím Đuôi Dài
- [ ] `hair_hime_cut` — Tóc Hime Tiểu Thư
- [ ] `hair_braid_crown` — Tết Vương Miện
- [ ] `hair_wavy_princess` — Xoăn Công Chúa
- [ ] `hair_long_hanfu` — Tóc Dài Cổ Trang

### 9.3. Kiểu Mắt (8)
- [ ] `eye_bright` — Mắt to long lanh
- [ ] `eye_gentle` — Mắt cười dịu dàng
- [ ] `eye_star` — Mắt lấp lánh sao
- [ ] `eye_cool` — Mắt lạnh lùng
- [ ] `eye_cat_eye` — Mắt mèo sắc sảo
- [ ] `eye_wink` — Nháy mắt tinh nghịch
- [ ] `eye_sleepy` — Mắt lơ mơ dễ thương
- [ ] `eye_ruby_sparkle` — Mắt Hồng Ngọc VIP

### 9.4. Kiểu Mặt / Miệng (7)
- [ ] `face_smile` — Cười tươi tự nhiên
- [ ] `face_cat_mouth` — Miệng mèo :3
- [ ] `face_smirk` — Cười nhếch mép ngầu
- [ ] `face_surprised` — Miệng tròn đáng yêu
- [ ] `face_blush_freckles` — Tàn nhang nắng mai
- [ ] `face_cherry_lips` — Môi anh đào + Nốt ruồi
- [ ] `face_bandage_cheek` — Băng cá nhân má

### 9.5. Áo / Váy / Trang Phục Chính (20)
- [ ] `outfit_modern_mint` — Áo dạo phố Mint
- [ ] `outfit_hanfu_blue` — Hán phục Thanh Ngọc
- [ ] `outfit_hanfu_sakura` — Hán phục Hoa Đào
- [ ] `outfit_qipao_red` — Sườn xám Hoa Mai
- [ ] `outfit_tang_gold` — Đường trang Lễ Hội
- [ ] `outfit_school_navy` — Đồng phục Học Viện
- [ ] `outfit_kungfu_jade` — Võ phục Kung Fu
- [ ] `outfit_street_pink` — Hoodie Đào Streetwear
- [ ] `outfit_hoodie_panda` — Hoodie Gấu Trúc Bông
- [ ] `outfit_sweater_bear` — Áo Len Gấu Nâu Ấm
- [ ] `outfit_blazer_cream` — Áo Vest Kem Quý Tộc
- [ ] `outfit_kimono_indigo` — Áo Khoác Haori Chàm
- [ ] `outfit_street_cyber` — Áo Khoác Cyber Ngọc
- [ ] `outfit_royal_scholar` — Áo Bào Trạng Nguyên
- [ ] `outfit_dunhuang_silk` — Lụa Tiên Đôn Hoàng
- [ ] `outfit_cheongsam_jade` — Sườn Xám Ngọc Bích
- [ ] `outfit_hanfu_midnight` — Hán Phục Tinh Hà Đêm
- [ ] `outfit_detective_trench` — Áo Khoác Thám Tử Cổ Điển
- [ ] `outfit_sporty_panda` — Áo Khoác Thể Thao Ngọc Bảo
- [ ] `outfit_maid_cafe_rose` — Váy Tiệm Bánh Hoa Hồng

### 9.6. Quần & Chân Váy Rời (7)
- [ ] `bottom_jeans_blue` — Quần Jean Xanh
- [ ] `bottom_cargo_black` — Quần Túi Hộp Đen
- [ ] `bottom_shorts_khaki` — Quần Short Kaki
- [ ] `bottom_wide_slacks` — Quần Ống Rộng Lịch Lãm
- [ ] `bottom_pleated_white` — Váy Xếp Ly Trắng
- [ ] `bottom_pleated_plaid` — Váy Kẻ Caro Học Sinh
- [ ] `bottom_hanfu_skirt_jade` — Váy Xòe Hán Phục Ngọc

### 9.7. Giày & Chân (8)
- [ ] `shoes_sneakers` — Giày Thể Thao Mint
- [ ] `shoes_cloth_black` — Giày Vải Cổ Phong
- [ ] `shoes_embroidered_red` — Giày Thêu Hoa Đỏ
- [ ] `shoes_boots_yellow` — Ủng Vàng Mật Ong
- [ ] `shoes_high_boots_white` — Bốt Cao Cổ Trắng
- [ ] `shoes_roller_skates` — Giày Patin Hồng
- [ ] `shoes_cyber_kicks` — Sneaker Neon Cyber
- [ ] `shoes_cloud_sandals` — Hài Mây Tiên Cảnh

### 9.8. Mũ & Phụ Kiện Đầu (11)
- [ ] `hat_bamboo_hat` — Nón lá tre cổ phong
- [ ] `hat_sakura_bow` — Nơ Hoa Anh Đào
- [ ] `hat_cat_ears_bell` — Tai Mèo Chuông Vàng
- [ ] `hat_bunny_ears` — Tai thỏ bông
- [ ] `hat_beret_cream` — Mũ Nồi Họa Sĩ Kem
- [ ] `hat_cap_street` — Mũ Lưỡi Trai Street
- [ ] `hat_panda_hood` — Mũ Gấu Trúc Bông
- [ ] `hat_dragon_band` — Băng đô Rồng Vàng
- [ ] `hat_halo_angel` — Vòng Thánh Thiên Thần
- [ ] `hat_zhuangyuan_hat` — Mũ Trạng Nguyên
- [ ] `hat_crown` — Vương miện Hoàng kim

### 9.9. Kính & Phụ Kiện Mặt (7)
- [ ] `glasses_heart_blush` — Má hồng Trái Tim
- [ ] `glasses_round_scholar` — Kính tròn Học giả
- [ ] `glasses_cool_shades` — Kính râm siêu ngầu
- [ ] `glasses_star_glasses` — Kính Ngôi Sao
- [ ] `glasses_monocle_gold` — Kính 1 mắt Quý tộc
- [ ] `glasses_cyber_visor` — Kính Visor Cyber
- [ ] `glasses_fox_mask_side` — Mặt nạ Hồ Ly đeo lệch

### 9.10. Phụ Kiện Lưng & Cánh (10)
- [ ] `wing_bamboo_backpack` — Balo Tre Đựng Sách
- [ ] `wing_panda_plush_bag` — Balo Gấu Trúc Bông
- [ ] `wing_sword_back` — Trường Kiếm Đeo Lưng
- [ ] `wing_ribbon_celestial` — Dải Lụa Tiên Phiêu Bồng
- [ ] `wing_paper_crane` — Cánh Hạc Giấy
- [ ] `wing_jade_fairy` — Cánh Tiên Ngọc Bích
- [ ] `wing_devil_violet` — Cánh Dơi Tím Huyền Bí
- [ ] `wing_angel_white` — Cánh Thiên Thần
- [ ] `wing_mech_jetpack` — Cánh Phản Lực Cyber
- [ ] `wing_phoenix_gold` — Cánh Phượng Hoàng

### 9.11. Phụ Kiện Cầm Tay Trái (8)
- [ ] `prop_boba_tea` — Ly Trà Sữa Trân Châu
- [ ] `prop_tanghulu` — Xiên Kẹo Hồ Lô
- [ ] `prop_red_lantern` — Đèn Lồng Đỏ
- [ ] `prop_paper_fan` — Quạt Xếp Thư Pháp
- [ ] `prop_jade_flute` — Sáo Trúc Ngọc Bích
- [ ] `prop_plush_panda` — Gấu Bông Mini
- [ ] `prop_magic_wand` — Gậy Phép Ánh Sao
- [ ] `prop_camera_retro` — Máy Ảnh Cổ Điển

### 9.12. Phụ Kiện Cầm Tay Phải (7)
- [ ] `rprop_coffee_cup` — Ly Cà Phê Sáng
- [ ] `rprop_scroll_calligraphy` — Cuộn Tranh Thư Pháp
- [ ] `rprop_bouquet_rose` — Bó Hoa Hồng Tươi
- [ ] `rprop_microphone_star` — Micro Ngôi Sao
- [ ] `rprop_wooden_sword` — Kiếm Gỗ Đào Cổ Phong
- [ ] `rprop_pink_umbrella` — Ô Giấy Dầu Hoa Đào
- [ ] `rprop_shield_jade` — Khiên Ngọc Bích

### 9.13. Phụ Kiện Cầm 2 Tay (5)
- [ ] `twohand_giant_plush_bao` — Ôm Gấu Bao Khổng Lồ
- [ ] `twohand_pipa_lute` — Đàn Tỳ Bà Cổ Phong
- [ ] `twohand_guzheng_mini` — Đàn Tranh Cổ Cầm
- [ ] `twohand_bamboo_staff` — Trường Côn Tre Võ Đạo
- [ ] `twohand_electric_guitar` — Guitar Điện Neon

### 9.14. Nhóm Màu & Hiệu Ứng Hạt Động (36 — dùng mã màu / particle Canvas, không cần vẽ sprite tĩnh)
- **5 Tông da:** `#FFF0E6` (Sứ trắng mịn), `#FFE8D8` (Trắng sáng), `#FFE0C8` (Hồng hào), `#F3C7A2` (Nắng ấm), `#DBA47B` (Mật ong khỏe)
- **11 Màu tóc:** `#2B2433` (Đen huyền), `#362730` (Đen nâu), `#6B3E26` (Nâu hạt dẻ), `#C49A74` (Nâu trà sữa), `#E07A9A` (Hồng anh đào), `#A63A50` (Đỏ rượu vang), `#3D7BC8` (Xanh bầu trời), `#279B82` (Xanh ngọc bích), `#8D72CC` (Tím oải hương), `#E5B24C` (Vàng mật ong), `#ECE8F5` (Bạch kim)
- **11 Hào quang (`aura`):** `bamboo_leaves`, `sakura_petals`, `music_notes`, `rainbow_hearts`, `frost_crystals`, `jade_runes`, `dragon_flames`, `golden_stars`, `phoenix_rings`, `butterfly_dream`, `galaxy_orbit`
- **9 Vệt chạy xe (`vehicleTrail`):** `rainbow_neon`, `sakura_drift`, `cyber_lightning`, `dragon_flame`, `galaxy_stars`, `bamboo_breeze`, `heart_ribbon`, `firework_sparks`, `jade_lotus`
