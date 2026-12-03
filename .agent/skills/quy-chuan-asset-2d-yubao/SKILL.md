---
name: quy-chuan-asset-2d-yubao
description: Use when designing, drawing, generating, or QC-ing any 2D chibi character, clothing, accessory, pet, or vehicle sprite for Yubao World (the 2D town/world mode). Enforces the locked character rig, canvas, anchors, outline color, 14-layer Z-order matrix and per-direction layer rules from the GDD, so items always fit the base character.
---

# Quy chuẩn asset 2D — Yubao World

Mọi sprite nhân vật/đồ cho Yubao World phải theo đúng chuẩn này. Đặc tả gốc: `yubao-world-2d-gdd.md` Phần 5–6.

## Khuôn nhân vật khóa cứng (Master Chibi Rig)

- Canvas mỗi frame: **128 × 128 px**, neo chân đế **(64, 114)**. Pet Bao: 64 × 64, neo (32, 56).
- 3 hướng: `down` (chính diện), `up` (quay lưng), `side` (ngang — lật ngang dùng chung 2 chiều).
- Viền: nâu đậm **#3B2A2E**, dày 2.5px ở canvas chuẩn. Tô màu phẳng cel-shading 2 tông, không gradient, không hiệu ứng 3D.
- Tỉ lệ: đầu ≈ 45–50% chiều cao toàn thân. Cả hai giới tính dùng CÙNG canvas, CÙNG điểm neo (đỉnh đầu · vai · eo · chân đế) — đo bằng pixel và ghi lại số đo cạnh asset.

## Luật sản xuất (rút từ lỗi đã trả giá)

- Nhân vật game là BỘ MẢNH TÁCH LỚP trên khuôn khóa, KHÔNG phải một tấm tranh sinh tự do. Cấm sinh mỗi nhân vật/mỗi bộ đồ thành một ảnh độc lập rồi coi là asset — gắn lên sẽ lệch và không tái sử dụng được.
- Mọi món đồ vẽ ĐÈ TRÊN khuôn gốc, theo đúng điểm neo của slot nó thuộc về.
- Kiểm fit bằng cách XẾP CHỒNG THẬT lên nhân vật gốc rồi coi kết quả gộp — không kiểm từng lớp riêng lẻ, không đếm số lớp thay cho kiểm khớp.

## Ma trận 14 lớp Z-order & luật theo hướng

| Z | Slot | Luật đặc biệt |
|---:|---|---|
| 1 | shadow | Tách riêng, ở yên dưới đất khi nhân vật nhảy/bay |
| 2 | aura_back | Sau lưng |
| 3 | wing_back | Khi hướng `up`: đẩy lên Z=13 |
| 4 | hair_back | Khi `up`: đẩy lên Z=11; ẩn khi đội mũ trùm kín |
| 5 | body | Đổi pose `sit_car` / `ride_bike` / `float` khi lên xe — đây là chống lỗi thừa tay |
| 6 | shoes | `hideInCar: true` — ẩn khi ngồi ô tô/thuyền/giỏ khinh khí cầu |
| 7 | bottom | Tự ẩn khi mặc fullset |
| 8 | top / fullset | Tay áo bám đúng góc cánh tay của body |
| 9 | face | Chớp mắt mỗi 3.6s; ẩn khi `up` |
| 10 | glasses | Ẩn khi `up` |
| 11 | hair_front | Phủ gọn trên trán |
| 12 | hat | Mũ trùm kín → ẩn hair_front + hair_back |
| 13 | prop | Neo theo bàn tay; tự cất khi hai tay lái vô-lăng/ghi-đông |
| 14 | aura_front | Không che bóng thoại chat |

## Xe cộ

Mỗi xe tách đúng 2 lớp: `vehicle_back` → [người lái + người ngồi phụ/Pet] → `vehicle_front`. Xe chỉ vẽ 1 hướng ngang, lật trái/phải dùng chung.
