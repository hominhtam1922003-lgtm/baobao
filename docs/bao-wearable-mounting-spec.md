# Đặc tả Chuẩn Gắn Đồ 3D cho `bao-master.glb` (Yubao Wearable Mounting Spec v1.0)

> **Tài liệu chốt chuẩn kỹ thuật cho toàn team sản xuất 35 model GLB đồ mặc** (`hat`, `glasses`, `outfit`, `prop`, `shoes`).
> Toàn bộ số liệu dưới đây được **đo trực tiếp từ 193.787 đỉnh mesh Draco** của `public/models/bao-master.glb` sau chuẩn hóa trong `src/services/bao3d/glbRig.ts` và khớp 1:1 với cơ chế gắn hiện tại trong `src/services/bao3d/engine.ts`.

---

## 1. Hệ tọa độ gốc chuẩn của `bao-master.glb`

Khi nạp `public/models/bao-master.glb`, `buildGlbBaoRig()` tự chuẩn hóa nhân vật về đúng khung sau:

| Tham số | Giá trị chốt (mét) | Ghi chú |
|---|---|---|
| Chiều cao tổng thể (`H`, tính cả đỉnh tai) | **`1.0400 m`** | Đáy bàn chân chạm phẳng `y = 0.0000`, đỉnh tai tại `y = 1.0400` |
| Chiều rộng sải tay (`W`, dáng chữ A) | **`0.8449 m`** | `x ∈ [-0.4224, +0.4224]` |
| Chiều dày trước–sau (`D`, mũi tới đuôi) | **`0.5843 m`** | `z ∈ [-0.2922, +0.2920]` |
| Hướng mặt trước | **`+Z`** | Trục `+X` là bên phải của Bao (bên trái người xem nhìn chính diện), `+Y` hướng lên trời |
| Đơn vị Blender / glTF | **`1 unit = 1 m`** | Mọi socket và ngàm gắn trong engine đều có **`scale = (1, 1, 1)`** (mét thật 1:1) |

---

## 2. Số đo giải phẫu bề mặt thật của `bao-master.glb`

### 2.1. Vùng Đầu, Vành Mũ & Tai (`y = 0.525 .. 1.040 m`)

| Vùng đo | Giá trị thật (mét) | Ý nghĩa khi dựng đồ |
|---|---|---|
| Cổ (điểm thắt nhỏ nhất) | `y = 0.525`, `rx = 0.198`, `rz = 0.198`, tâm `cz = +0.017` | Cổ áo / khăn choàng phải có lỗ cổ bán kính trong `≥ 0.205 m` |
| Ngang má rộng nhất (`y = 0.65..0.69`) | `rx = 0.2935` (rộng **`0.587 m`**), `rz = 0.2823` (dày **`0.565 m`**), `cz = +0.005` | Chu vi vòng đầu ngang mắt/má ≈ **`1.81 m`** |
| Ngang mắt (`y = 0.725`) | `rx = 0.2911`, `z ∈ [-0.280, +0.254]`, `cz = -0.013` | Thái dương ở `z = 0` rộng tới `x = ±0.292 m` |
| Đỉnh sọ trung tâm (`|x|,|z| < 0.06`) | **`y = 0.9959 m`**, tâm sọ `cz = -0.020 m` | Đỉnh mũ không được đặt thấp hơn đỉnh sọ nếu mũ hở đáy |
| Vành tiếp xúc mũ (`y = 0.915`) | `cz = -0.021`, `z ∈ [-0.205, +0.163]` (`rz = 0.184`), khoảng giữa 2 tai `rx ≈ 0.150..0.185` | Chu vi chóp mũ tại `y = 0.915` ≈ **`1.16 m`** |
| Đôi tai gấu (2 bên đỉnh đầu) | `x = ±[0.150, 0.304]`, `y = [0.860, 1.040]`, `z = [-0.185, +0.152]` | Mũ đội giữa 2 tai (vương miện, mũ bếp, trạng nguyên) giữ bán kính đáy `≤ 0.155 m`; mũ rộng vành / trùm tai thiết kế có lỗ tai hoặc vượt qua `x = ±0.31 m` |

### 2.2. Vùng Mắt, Sống Mũi & Bề Mặt Má

| Điểm đo | Tọa độ thế giới `(x, y, z)` (mét) | Chi tiết bề mặt |
|---|---|---|
| Tâm 2 mắt | `(±0.100, 0.725, +0.218)` | Khoảng cách giữa 2 tâm mắt = **`0.200 m`** |
| Sống mũi ngang mắt | `(0.000, 0.720, +0.260)` | Tròng kính cần nằm ở `z ≥ +0.270 m` để không xuyên sống mũi |
| Đỉnh mõm (nhô nhất mặt) | `(0.000, 0.660, +0.292)` | Mặt nạ che nửa dưới mặt phải chừa vòm mõm tới `z ≥ +0.298 m` |
| Thái dương (đỡ càng kính) | `(±0.292, 0.725, 0.000)` | Càng kính mở từ mép gọng (`x = ±0.175, z = +0.272`) ra thái dương (`x = ±0.298, z = +0.050`) |
| **Tâm bề mặt má (trái/phải)** | **`(±0.165, 0.650, +0.216)`** | Pháp tuyến ngoài đơn vị: **`(±0.314, +0.240, +0.918)`** (nghiêng ngang `±19.2°`, ngửa nhẹ `+14°`) |
| **Độ cong cục bộ bề mặt má** | Bán kính cong **`R ≈ 0.24 m`** | Mảnh decal má (`0.082 × 0.066 m`) bẻ cong `-((u² + v²) / (2 × 0.24))` đặt cách da `+2..3 mm` (`z = +0.219`) sẽ áp sát hoàn toàn |

<details>
<summary>Lưới tọa độ Z mặt trước khuôn mặt (mẫu chuẩn cho mặt nạ & kính)</summary>

| `y \ x` | `0.00` | `0.06` | `0.10` | `0.14` | `0.16` | `0.18` | `0.21` | `0.24` | `0.27` |
|---|---|---|---|---|---|---|---|---|---|
| **`0.78`** | `0.235` | `0.222` | `0.197` | `0.183` | `0.173` | `0.166` | `0.146` | `0.113` | `0.075` |
| **`0.74`** | `0.250` | `0.232` | `0.216` | `0.201` | `0.180` | `0.171` | `0.169` | `0.147` | `0.109` |
| **`0.72`** | `0.260` | `0.239` | `0.218` | `0.205` | `0.183` | `0.182` | `0.181` | `0.155` | `0.126` |
| **`0.66`** | `0.292` | `0.281` | `0.241` | `0.226` | `0.218` | `0.210` | `0.198` | `0.175` | `0.142` |
| **`0.64`** | `0.288` | `0.281` | `0.243` | `0.228` | `0.219` | `0.211` | `0.197` | `0.175` | `0.139` |
| **`0.62`** | `0.284` | `0.275` | `0.240` | `0.229` | `0.220` | `0.210` | `0.195` | `0.170` | `0.130` |

</details>

### 2.3. Vùng Thân Quả Lê, Lưng & Đuôi (`y = 0.14 .. 0.525 m`)

| Mức cao `y` (m) | Bán kính ngang `rx` (m) | Mặt lưng `zMin` (m) | Mặt bụng `zMax` (m) | Tâm `cz` (m) | Ghi chú |
|---|---|---|---|---|---|
| `0.17` | `0.2335` | `-0.1865` | `+0.1527` | `-0.0169` | Hông dưới / gấu áo dài |
| `0.21` | `0.2373` | **`-0.2778`** *(đuôi)* | `+0.1833` | `-0.0472` | Bắt đầu vùng đuôi sau |
| `0.25` | `0.2416` | **`-0.2922`** *(đỉnh đuôi)* | `+0.1985` | `-0.0468` | Đuôi lồi `|x| < 0.07` tới `z = -0.292` |
| `0.29` | `0.2402` | **`-0.2820`** *(đuôi)* | **`+0.2015`** | `-0.0402` | Bụng phình lớn nhất phía trước |
| `0.33` | `0.2442` | `-0.2350` | `+0.1988` | `-0.0181` | Tâm thân chuẩn (`outfitMount`) |
| `0.37` | **`0.2449`** | `-0.2303` | `+0.1881` | `-0.0211` | Lưng trên (sạch đuôi — vị trí `socket_back`) |
| `0.41` | `0.2448` | `-0.2198` | `+0.1756` | `-0.0221` | Ngang nách / vai |
| `0.45` | `0.2447` | `-0.2078` | `+0.1600` | `-0.0239` | Ngực trên |
| `0.49` | `0.2449` | `-0.1931` | `+0.1377` | `-0.0277` | Sát chân cổ |

> **Lưu ý quan trọng về đuôi:** Ở `y ∈ [0.21, 0.30]`, `|x| < 0.07`, đuôi Bao nhô ra sau tới `z = -0.292 m`. Áo mặc đến hông cần **để gấu áo dừng ở `y ≥ 0.24 m`** hoặc **khoét/phồng nhẹ sau lưng** để đuôi không xuyên lưới áo (trừ khi cố tình để đuôi chui ra đáng yêu).

### 2.4. Vùng Cánh Tay & Bàn Tay (Phải — Trái đối xứng qua `x = 0`)

| Lát cắt `x` (m) | Tâm `cy` (m) | Tâm `cz` (m) | Bán kính `ry` (m) | Bán kính `rz` (m) | Ghi chú |
|---|---|---|---|---|---|
| `0.24` | `0.370` | `-0.023` | `0.137` | `0.081` | Khớp nách nối vào thân |
| `0.26` | `0.406` | `-0.017` | `0.090` | `0.082` | Đầu vai ngoài |
| `0.28` | `0.394` | `-0.011` | `0.090` | `0.083` | Bắp tay trên |
| **`0.30`** | **`0.381`** | **`+0.013`** | **`0.090`** | **`0.100`** | **Bán kính tay lớn nhất `rMax = 0.100 m`** |
| `0.32` | `0.368` | `+0.017` | `0.088` | `0.097` | Giữa cánh tay |
| `0.34` | `0.354` | `+0.021` | `0.084` | `0.092` | Cẳng tay |
| `0.36` | `0.337` | `+0.027` | `0.081` | `0.086` | **Cổ tay (điểm dừng bo tay áo)** |
| `0.38` | `0.323` | `+0.031` | `0.072` | `0.075` | Bàn tay |
| `0.40` | `0.309` | `+0.035` | `0.057` | `0.054` | Chóp bàn tay (`xMax = 0.4224 m`) |

- **Trục tâm đoạn ống tay áo (vai → cổ tay):**
  - Điểm đầu vai: `pStart = (±0.240, 0.408, -0.012)`
  - Điểm cổ tay: `pEnd = (±0.360, 0.337, +0.028)`
  - Trung điểm ống tay: **`(±0.300, 0.3725, +0.008)`**, độ dài **`L = 0.145 m`**
  - Vectơ trục đơn vị từ vai ra cổ tay: **`dir = (±0.828, -0.490, +0.276)`**
- **Bán kính trong tối thiểu của tay áo:** vai `≥ 0.106 m`, cổ tay `≥ 0.095 m` (tay áo rộng/Hán phục có thể loe `0.12–0.135 m`).
- **Khoảng hở tay–bụng:** Tại `y ∈ [0.25, 0.31]`, bụng dừng ở `|x| ≤ 0.242 m`, tay bắt đầu ở `|x| ≥ 0.272 m` (khe trống `3 cm`).

### 2.5. Vùng Bàn Chân (`y = 0.000 .. 0.120 m`)

| Chỉ số | Chân trái (`x < 0`) | Chân phải (`x > 0`) | Yêu cầu dựng giày GLB |
|---|---|---|---|
| Tâm đế tiếp đất (`y = 0`) | **`(-0.120, 0.000, -0.011)`** | **`(+0.120, 0.000, -0.011)`** | Khớp chính xác `socket_foot_L` / `socket_foot_R` |
| Bề rộng bàn chân (`y = 0..0.04`) | `0.170 m` (`x ∈ [-0.206, -0.036]`) | `0.168 m` (`x ∈ [+0.037, +0.205]`) | Bề rộng ngoài giày: **`0.185 – 0.205 m`** (tối đa `0.215 m` để 2 chiếc không đâm nhau ở `x = 0`) |
| Chiều dài bàn chân (`y = 0..0.04`) | `0.201 m` (`z ∈ [-0.112, +0.089]`) | `0.199 m` (`z ∈ [-0.111, +0.088]`) | Chiều dài ngoài giày: **`0.215 – 0.235 m`** |
| Chiều cao cổ chân (tách háng) | `y = 0.08 – 0.11 m` | `y = 0.08 – 0.11 m` | Giày thấp cổ cao `0.09 – 0.11 m`; ủng cao tối đa `0.14 – 0.16 m` |

---

## 3. Bảng Tọa Độ & Hướng Toàn Bộ Socket / Ngàm Gắn Đồ (Chuẩn Mét 1:1)

Mọi socket trong `glbRig.ts` đều có **`scale = (1, 1, 1)`** và gắn trực tiếp vào xương tương ứng của bộ 11 xương Auto-Rig/Mixamo nên tự chuyển động đồng bộ theo mọi pose (`wave`, `walk`, `sit`, `kungfu`, `dance`, `sleep`, `use_prop`...).

| Tên Socket / Ngàm | Xương cha | Tọa độ thế giới `(x, y, z)` (m) | Hướng trục local | Công dụng |
|---|---|---|---|---|
| **`socket_hat`** | `Head` | `(0.000, 0.915, -0.015)` | `+Z` trước, `+Y` lên | Mũ, vương miện, nơ, trâm, bờm |
| **`socket_glasses`** | `Head` | `(0.000, 0.725, +0.272)` | `+Z` trước, `+Y` lên | Kính mắt, bịt mắt ngủ, mặt nạ Kinh kịch |
| **`cheekMountL`** | `Head` | `(-0.165, 0.650, +0.219)` | `+Z` = pháp tuyến má `(-0.314, +0.240, +0.918)` | Miếng dán má trái (`cheek_L` trong GLB) |
| **`cheekMountR`** | `Head` | `(+0.165, 0.650, +0.219)` | `+Z` = pháp tuyến má `(+0.314, +0.240, +0.918)` | Miếng dán má phải (`cheek_R` trong GLB) |
| **`outfitMount`** | `Spine` | `(0.000, 0.335, -0.018)` | `+Z` trước, `+Y` lên | Thân áo rigid / khăn choàng |
| **`sleeveMountL`** | `LeftArm` | `(-0.300, 0.3725, +0.008)` | **`-Y`** dọc vai→cổ tay `(-0.828, -0.490, +0.276)` | Ống tay áo trái (`sleeve_L` trong GLB) |
| **`sleeveMountR`** | `RightArm` | `(+0.300, 0.3725, +0.008)` | **`-Y`** dọc vai→cổ tay `(+0.828, -0.490, +0.276)` | Ống tay áo phải (`sleeve_R` trong GLB) |
| **`socket_hand_R`** | `RightHand` | `(+0.395, 0.296, +0.055)` | `+Z` trước, `+Y` lên | Phụ kiện cầm tay phải (`prop`) |
| **`socket_hand_L`** | `LeftHand` | `(-0.395, 0.296, +0.055)` | `+Z` trước, `+Y` lên | Phụ kiện cầm tay trái (dự phòng) |
| **`socket_back`** | `Spine` | `(0.000, 0.375, -0.230)` | `+Z` vào lưng, **`-Z` hướng ra sau** | Ba lô, hào quang nốt nhạc, áo choàng (`bamboo-cape`) |
| **`socket_foot_L`** | `LeftFoot` | `(-0.120, 0.000, -0.011)` | `+Z` mũi chân, `+Y` lên, `y = 0` mặt sàn | Giày / dép / ủng chân trái |
| **`socket_foot_R`** | `RightFoot` | `(+0.120, 0.000, -0.011)` | `+Z` mũi chân, `+Y` lên, `y = 0` mặt sàn | Giày / dép / ủng chân phải |
| **`socket_seat`** | `Hips` | `(0.000, 0.220, 0.000)` | `+Z` trước, `+Y` lên | Điểm tham chiếu ngồi xe |

### Danh sách 11 xương chuẩn (dành cho áo `SkinnedMesh`)

Hệ xương dựng trực tiếp trong không gian `characterPivot` (`H = 1.040 m`, chân `y = 0`):

| # | Tên xương | Xương cha | Tọa độ thế giới nghỉ `(x, y, z)` (m) |
|---|---|---|---|
| 0 | `Hips` | *(root)* | `(0.000, 0.190, 0.000)` |
| 1 | `Spine` | `Hips` | `(0.000, 0.340, 0.000)` |
| 2 | `Head` | `Spine` | `(0.000, 0.530, +0.005)` |
| 3 | `LeftArm` | `Spine` | `(-0.228, 0.415, +0.010)` |
| 4 | `LeftHand` | `LeftArm` | `(-0.397, 0.296, +0.055)` |
| 5 | `RightArm` | `Spine` | `(+0.228, 0.415, +0.010)` |
| 6 | `RightHand` | `RightArm` | `(+0.397, 0.296, +0.055)` |
| 7 | `LeftUpLeg` | `Hips` | `(-0.120, 0.125, +0.005)` |
| 8 | `LeftFoot` | `LeftUpLeg` | `(-0.125, 0.036, +0.018)` |
| 9 | `RightUpLeg` | `Hips` | `(+0.120, 0.125, +0.005)` |
| 10 | `RightFoot` | `RightUpLeg` | `(+0.125, 0.036, +0.018)` |

*(Lưu ý: `bindSkinnedOutfitToMaster()` tự bỏ tiền tố `mixamorig:`, `DEF-`, `ORG-` nên tên xương có hay không tiền tố Mixamo đều khớp 100%.)*

---

## 4. Quy chuẩn dựng GLB theo từng Slot (Gắn phát ăn ngay)

### Quy tắc chung bắt buộc cho cả 35 món GLB
1. **Định dạng & nén:** `.glb` (glTF 2.0 binary), **Apply All Transforms** trong Blender (`Scale = 1, 1, 1`, `Rotation = 0, 0, 0`), nén Draco + texture WebP (≤ `1024×1024`, khuyên dùng `512×512`).
2. **Định hướng:** Mặt trước hướng **`+Z`**, đỉnh hướng **`+Y`**, đúng chiều mắt nhìn của Bao.
3. **Ngân sách hiệu năng:** Mỗi món đồ mặc **`2.000 – 12.000` tam giác**, dung lượng mục tiêu **`≤ 250 KB`** (tối đa `500 KB`).
4. **Chất liệu:** PBR `MeshStandardMaterial` (BaseColor + Roughness + Metallic + Normal/Bump nếu có). Engine tự chuẩn hóa thành nhựa mịn Pop Mart (`roughness 0.48–0.68`); nếu món kim loại (vương miện, trượng vàng, gọng kính kim loại) thì bật `metallic: true` trong `CATALOG_3D`.
5. **Chế độ căn chỉnh (`glbFit`):**
   - **Khuyên dùng (dựng theo đúng chuẩn tài liệu này):** đặt điểm gốc `(0, 0, 0)` đúng quy ước từng slot bên dưới + đúng kích thước thật (mét) → khai báo `glbFit: { preservePivot: true }` (không cần điền `targetSize`, engine giữ 1:1 mét nguyên bản!).
   - **Dự phòng (GLB xuất nhanh chưa đặt gốc):** bỏ `preservePivot`, engine tự căn theo `targetSize` và `fitAxis` chuẩn của slot.

---

### Slot 1: `hat` — Mũ & Đầu (`socket_hat`, 14 món)

- **Điểm gốc `(0, 0, 0)`:** Tâm vành tiếp xúc đỉnh sọ — trùng với điểm `(0.000, 0.915, -0.015)` trên Bao.
- **Hướng:** Mặt trước mũ (phù hiệu, đá quý, chữ 王, lưỡi trai) hướng **`+Z`**, đỉnh mũ hướng **`+Y`**.
- **Kích thước chuẩn (`targetSize` khi auto-fit / kích thước thật khi `preservePivot: true`):**
  - Mũ đặt giữa 2 tai (`crown`, `moon-crown`, `chef-hat`, `grad-cap`, `tea-beret`): rộng đáy **`0.30 – 0.36 m`**, tổng `maxDim = 0.36 – 0.46 m`.
  - Mũ rộng vành / cánh chuồn (`bamboo-hat`, `explorer-cap`, `zhuangyuan-hat`): rộng `0.55 – 0.68 m` (`targetSize: 0.58 – 0.68`), nâng nhẹ đáy vành lên `y ≥ -0.02` hoặc tạo khe tai ở `x = ±[0.15, 0.30]`.
  - Mũ trùm / chụp tai (`winter-fur-hat`, `tiger-hat`, `panda-earmuffs`, `bunny-ears`, `dragon-headband`): rộng trong `0.56 – 0.60 m` (ôm đầu rộng `0.587 m`), vành chụp tai rơi xuống tối đa `y = -0.28 m` (tương ứng `y = 0.635 m` trên đầu Bao).
  - Phụ kiện cài lệch (`sakura-bow`, `jade-hairpin`): đặt lệch sẵn ngay quanh `(0, 0, 0)` (ví dụ nơ đặt ở `x = +0.12, y = -0.02, z = +0.06` với `preservePivot: true`).
- **Cấu hình mẫu:**
  ```ts
  glbPath: 'models/crown.glb',
  glbFit: { preservePivot: true }, // hoặc { targetSize: 0.38, groundY: true } nếu chưa đặt gốc
  ```

---

### Slot 2: `glasses` — Kính, Mặt nạ & Miếng dán má (`socket_glasses` / `cheekMountL,R`, 7 món)

#### A. Kính & Mặt nạ (`cool-shades`, `star-glasses`, `round-scholar`, `moon-glasses`, `sleep-mask`, `opera-mask`)
- **Điểm gốc `(0, 0, 0)`:** Tâm cầu nối sống mũi giữa 2 mắt — trùng với `(0.000, 0.725, +0.272)` trên Bao.
- **Hướng:** Mặt trước kính hướng **`+Z`**, càng kính kéo lùi về **`-Z`**.
- **Số đo bắt buộc:**
  - Tâm 2 tròng kính đặt tại `x = ±0.100 m`, `y = 0.000 m`, `z = 0.000 .. +0.012 m`.
  - Hai càng kính mở rộng dần từ mép ngoài gọng `(±0.175, +0.010, 0.000)` ra thái dương **`(±0.295, +0.010, -0.220)`** → **tổng bề rộng X của kính = `0.59 m`** (hoặc riêng khung mặt trước không càng rộng **`0.36 – 0.42 m`**).
  - Mặt nạ (`sleep-mask`, `opera-mask`): uốn cong bán kính `R ≈ 0.27 m` ôm theo mặt, phần sống mũi nhô `z ≥ +0.010 m`, phần giữa mõm (`y = -0.065`) nhô `z ≥ +0.025 m`.
- **Auto-fit mặc định:** `fitAxis: 'x'`, `targetSize = 0.44 m` (với kính có càng vươn tới thái dương, **bắt buộc dùng `preservePivot: true`** hoặc `targetSize: 0.59` để gọng không bị thu nhỏ!).

#### B. Miếng dán má (`heart-blush`, `plum-sticker`)
- **Khuyến nghị:** Có thể dùng luôn bản decal uốn cong siêu mỏng đã làm sẵn trong engine, HOẶC nếu xuất GLB riêng thì đặt 2 node con tên chính xác là **`cheek_L`** và **`cheek_R`**.
  - Gốc `(0, 0, 0)` của mỗi node nằm tại tâm miếng dán; bề mặt phẳng/cong nhẹ `R = 0.24 m`, kích thước **`0.082 × 0.066 m`**, mặt vẽ hướng **`+Z`**, dày `≤ 0.003 m`.
  - Engine tự phát hiện `cheek_L` / `cheek_R` và gắn thẳng vào `cheekMountL` / `cheekMountR` (tự xoay đúng pháp tuyến má!).

---

### Slot 3: `outfit` — Trang phục (`outfitMount` + `sleeveMountL,R` hoặc `SkinnedMesh`, 13 món)

Engine hỗ trợ **3 phương án tự động** — team chọn đúng phương án theo loại trang phục:

#### Phương án A — `SkinnedMesh` đồng bộ xương *(KHUYÊN DÙNG cho 11 bộ áo có tay)*
- Dựng áo ôm trực tiếp trên `bao-master.glb` (chiều cao `1.040 m`, chân `y = 0`), gắn Skin weights vào đúng **11 xương chuẩn ở Mục 3** (`Hips`, `Spine`, `Head`, `LeftArm`, `RightArm`...).
- Khoảng hở tối thiểu so với da Bao: thân **`+1.2 – 1.8 cm`** (`rx ≥ 0.258 m`, trước `z ≥ +0.214 m`), tay áo **`+0.8 – 1.2 cm`** (bán kính trong vai `≥ 0.108 m`, cổ tay `≥ 0.095 m`, dừng ở `x = ±0.360 m` để lộ bàn tay đen đáng yêu).
- Export `.glb` giữ nguyên hệ tọa độ `1.040 m` gốc. Khi `engine.ts` thấy `SkinnedMesh`, nó **bỏ qua hoàn toàn bước recenter/rescale** và gọi thẳng `bindSkinnedOutfitToMaster(glb, glbRig)`.

#### Phương án B — Modular Rigid GLB *(Cho áo tách thân + 2 tay áo không cần skinning)*
- Export 1 file `.glb` chứa:
  - Mesh thân áo: gốc `(0, 0, 0)` tại tâm thân `(0.000, 0.335, -0.018)` (tương ứng `outfitMount`), rộng `X ≈ 0.54 m`, cao `Y ∈ [-0.15, +0.19]` (`0.34 m`), sâu `Z ∈ [-0.24, +0.23]`.
  - Hai node con đặt tên chính xác **`sleeve_L`** và **`sleeve_R`**: mỗi ống tay dựng thẳng đứng quanh gốc local `(0, 0, 0)` của chính nó, **đầu vai ở `y = +0.072 m` (`r ≥ 0.108 m`), bo cổ tay ở `y = -0.072 m` (`r ≥ 0.095 m`, hướng dọc `-Y`)**.
  - Engine tự tách `sleeve_L` / `sleeve_R` gắn vào `sleeveMountL` / `sleeveMountR` trên xương `LeftArm` / `RightArm`!
- Khai báo: `glbFit: { preservePivot: true }`.
- Với khăn choàng (`red-scarf`): chỉ cần mesh cổ áo không có `sleeve_L/R`, gốc tại `outfitMount`, vòng cổ ở `y = +0.185 m`, lỗ trong `rx ≥ 0.205 m`.

#### Phương án C — Áo choàng đeo lưng (`bamboo-cape`, `socket: 'socket_back'`)
- Gốc `(0, 0, 0)` tại điểm cài cổ/lưng trên `(0.000, 0.375, -0.230)`, tà áo rủ xuống `-Y` và bay nhẹ về **`-Z`**, chiều cao `0.38 – 0.44 m`, rộng đáy `0.48 – 0.55 m`.

---

### Slot 4: `prop` — Phụ kiện cầm tay & Đeo lưng (`socket_hand_R` / `socket_back`, 12 món)

#### A. Đồ cầm tay (`socket_hand_R`, 10 món: `boba-tea`, `bamboo-shoot`, `lantern-pin`, `tanghulu`, `paper-fan`, `rattle-drum`, `calligraphy-brush`, `paper-kite`, `oil-paper-umbrella`, `jade-flute`, `moon-staff`)
- **Điểm gốc `(0, 0, 0)`:** Đúng **điểm tay Bao nắm vào thân/cán đồ vật** — trùng với `(+0.395, 0.296, +0.055)`.
- **Hướng:** Cán/thân vật hướng lên **`+Y`**, mặt đẹp nhất hướng ra trước **`+Z`** (riêng `jade-flute` nằm ngang gần trục `X` để kê sát miệng khi thổi).
- **Kích thước chốt (`maxDim`):**
  - Đồ uống / xiên kẹo / trống lắc / măng tre / quạt xếp / bút lông (`boba-tea`, `tanghulu`, `rattle-drum`, `bamboo-shoot`, `paper-fan`, `calligraphy-brush`): **`0.28 – 0.38 m`**.
  - Đèn lồng cầm tay (`lantern-pin`): **`0.38 m`** (đã có `public/models/lantern-pin.glb`).
  - Sáo ngọc / diều giấy (`jade-flute`, `paper-kite`): **`0.42 – 0.48 m`**.
  - Ô giấy dầu / quyền trượng Nguyệt Thần (`oil-paper-umbrella`, `moon-staff`): **`0.62 – 0.72 m`** (tán ô mở cao trên đầu Bao, không xuyên tai).

#### B. Đồ đeo lưng (`socket_back`, 2 món: `orange-backpack`, `music-notes`)
- **Điểm gốc `(0, 0, 0)`:** Mặt áp sát lưng trên của Bao — trùng với `(0.000, 0.375, -0.230)`.
- **Hướng:** Toàn bộ thân ba lô phát triển về phía **`-Z`** (`z ≤ 0`), mặt lưng đẹp của ba lô quay về **`-Z`**; đáy ba lô dừng ở `y ≥ -0.10 m` (tương ứng `y ≥ 0.275 m` trên Bao để không đè lên đuôi).
- **Kích thước chốt:** `orange-backpack`: rộng `0.30 m` × cao `0.34 m` × dày `0.16 m` (`targetSize: 0.36`); `music-notes`: cụm nốt nhạc bay quanh vai trên `y ∈ [+0.20, +0.60]`, `targetSize: 0.65` với `preservePivot: true`.

---

### Slot 5: `shoes` — Giày dép (`socket_foot_L` & `socket_foot_R`, 7 món)

- **Điểm gốc `(0, 0, 0)`:** **Tâm mặt đáy đế giày chạm phẳng mặt sàn `y = 0.000`** — trùng với `(±0.120, 0.000, -0.011)` trên Bao.
- **Hướng:** Mũi giày hướng **`+Z`**, gót hướng **`-Z`**, thân giày hướng lên **`+Y`** (`min.y = 0.000`).
- **Hai cách xuất GLB đều được hỗ trợ tự động:**
  1. **GLB 1 chiếc chân trái *(KHUYÊN DÙNG — nhẹ 50% dung lượng)*:** Dựng chiếc giày chân trái đúng kích thước thật rồi export. Engine tự gắn vào `socket_foot_L` và **tự nhân bản + lật gương trục X (`scale.x = -1`)** sang `socket_foot_R` (tắt lật gương bằng `mirrorRight: false` nếu giày đối xứng hoàn toàn).
  2. **GLB trọn đôi 2 chiếc:** Đặt tên 2 node con chính xác là **`shoe_L`** và **`shoe_R`** (mỗi node có gốc `(0,0,0)` tại tâm đế của riêng chiếc đó). Engine tự tách gắn vào từng chân!
- **Kích thước chốt:**
  - Chiều dài trục `Z` (`fitAxis: 'z'`): **`0.22 m`** (giày vải / dép cói `0.215 m`; sneaker / giày hổ / ủng mưa / ủng Nguyệt Thần `0.225 – 0.235 m`).
  - Bề rộng trục `X`: **`0.185 – 0.205 m`** (tối đa `0.215 m` để giữ khe thoáng giữa 2 bàn chân!).
  - Chiều cao trục `Y`: dép cói `0.06 m`, giày thường `0.095 – 0.11 m`, ủng (`rain-boots`, `moon-boots`) `0.13 – 0.16 m`.

---

## 5. Checklist nghiệm thu khi gắn GLB mới vào `CATALOG_3D`

1. Đặt file vào `public/models/<item-id>.glb`.
2. Thêm `glbPath: 'models/<item-id>.glb'` và `glbFit: { preservePivot: true }` (hoặc `targetSize` nếu auto-fit) trong `src/services/bao3d/catalog3d.ts`.
3. Chạy kiểm định tự động:
   ```bash
   npm test
   npm run build
   ```
4. Kiểm tra trực quan trên `http://localhost:5173/#/shop` (bật nút phóng to `⛶`):
   - Thử xoay 360° kiểm tra không lòi da / không xuyên tai / không đè đuôi / 2 giày không chạm nhau.
   - Bật lần lượt pose **Chào hỏi**, **Đi dạo**, **Ngồi nghỉ**, **Kung Fu** để xác nhận mũ/kính/tay áo/đồ cầm tay/giày bám chắc theo xương.
   - Xác nhận ảnh thu nhỏ 3D trong thẻ Tiệm (tự render từ GLB bởi `itemThumbnails.ts`) hiển thị rõ đúng món đồ.
