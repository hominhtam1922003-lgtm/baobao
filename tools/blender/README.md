# Quy trình làm Bao 3D mịn kiểu Pop Mart & đồ Modular (Chi phí 0đ)

Engine `src/services/bao3d/` đã được nâng cấp sẵn sàng cho **file `.glb` thật có xương (Mixamo + `AnimationMixer`)** và **quần áo `SkinnedMesh` uốn theo người**. Ngay khi bạn đặt `public/models/bao-master.glb`, app sẽ tự động chuyển từ 2D sang Bao 3D mịn!

---

## Bước 1: Tạo file `bao-base.glb` từ ảnh chuẩn A-pose (2 phút, 0đ)
Ảnh mẫu Bao mịn kiểu Pop Mart (A-pose cân đối, chưa mặc đồ) đã nằm sẵn tại:
- `tools/blender/bao-master-apose.jpg`

1. Mở **Microsoft TRELLIS** miễn phí trên Hugging Face (giấy phép MIT, dùng thương mại hợp pháp):
   - `https://huggingface.co/spaces/trellis-community/TRELLIS`
2. Tải ảnh `tools/blender/bao-master-apose.jpg` lên -> bấm **Generate** -> sau khi xem 3D đẹp thì bấm **Extract GLB** -> tải về máy.
3. **Thử nhanh ngay trong 10 giây (chưa cần Mixamo/Blender):**
   - Đổi tên file vừa tải thành `bao-master.glb` và chép vào `public/models/bao-master.glb`.
   - Tải lại `http://localhost:5173/#/shop`: engine sẽ tự cân chiều cao, tự chuẩn hóa bề mặt mịn lì Pop Mart và hiện Bao 3D ngay!

---

## Bước 2: Gắn xương + chuyển động tự động miễn phí trên Mixamo (3 phút, 0đ)
Để Bao biết **thở tự nhiên, vẫy tay, nhảy ăn mừng, ngồi xe** và **áo quần cử động theo tay/chân**:

1. Mở **Blender 4.x LTS** (miễn phí tại `https://www.blender.org`):
   - `File > Import > glTF 2.0 (.glb)` chọn file TRELLIS -> `File > Export > FBX (.fbx)` (tích `Path Mode: Copy` + bấm biểu tượng đóng gói texture) -> lưu `tools/blender/bao-for-mixamo.fbx`.
2. Mở **Adobe Mixamo** (`https://www.mixamo.com`, đăng nhập miễn phí):
   - Bấm **Upload Character** -> chọn `bao-for-mixamo.fbx`.
   - Chấm 5 điểm khớp (`Chin`, `Wrists`, `Elbows`, `Knees`, `Groin`), chọn **Skeleton LOD: Standard Skeleton (65)** -> Next.
   - Tải động tác đầu tiên (**Idle**, chọn `Format: FBX Binary`, `Skin: With Skin`) lưu thành `tools/blender/bao-mixamo.fbx`.
   - (Tùy chọn) Tải thêm `Waving`, `Victory`, `Sitting` (`Without Skin`) rồi gộp các Action trong Blender NLA Editor (đặt tên clip chứa từ khóa `idle`, `wave`, `victory`, `sit` — `engine.ts` sẽ tự động nhận diện!).
3. Chạy script chuẩn hóa 1 dòng để tự gắn 8 `socket_*` vào xương và xuất `public/models/bao-master.glb`:
   ```powershell
   blender --background --python tools/blender/setup_bao_from_glb.py -- tools/blender/bao-mixamo.fbx
   ```

---

## Bước 3: Làm quần áo & phụ kiện khớp 100% lên khuôn `Bao_Master_Rigged.blend`

### A. Phụ kiện cứng (Mũ, Kính, Đạo cụ cầm tay, Giày, Ba lô)
1. Tạo `.glb` của món đồ bằng TRELLIS từ ảnh `public/items/art-<id>.webp` (hoặc tự dựng nhanh trong Blender).
2. Mở `tools/blender/Bao_Master_Rigged.blend` -> `File > Import > glTF 2.0 (.glb)` và ướm khít lên đúng vị trí trên Bao.
3. Đưa tâm (`Origin`) của món đồ về đúng socket tương ứng (`socket_hat`, `socket_glasses`, `socket_hand_R`, `socket_foot_L`...) bằng `Shift + S > Cursor to Selected` trên socket -> chọn món -> `Object > Set Origin > Origin to 3D Cursor`, sau đó đưa vị trí món về `(0, 0, 0)`.
4. Xuất `Selected Objects` sang `public/models/<id>.glb` (giữ ≤ 1.500 tam giác).

### B. Quần áo mềm theo người (Áo Đường trang, Quần yếm, Hoodie, Hán phục)
1. Mở `tools/blender/Bao_Master_Rigged.blend`, chọn mesh thân Bao -> nhân bản vùng mặc áo (`Shift + D`, `P > Selection`), thêm `Solidify` (độ dày `0.015–0.025m` kiểu Pop Mart chunky) rồi chỉnh cổ/tay/túi.
2. Thêm modifier **Data Transfer** chọn `Source = Bao Body` -> tích `Vertex Data > Vertex Groups` -> bấm **Generate Data Layers** -> **Apply**. (Hoặc chọn áo + giữ Shift chọn Armature -> `Ctrl + P > With Automatic Weights`).
3. Chọn **cả áo và Armature** -> `File > Export > glTF 2.0 (.glb)` (tích `Selected Objects` + `Skinning`) -> lưu `public/models/<id>.glb`.
4. Khai báo `glbPath: 'models/<id>.glb'` trong `src/services/bao3d/catalog3d.ts`. Engine `Bao3DController` sẽ tự gắn `SkinnedMesh` của áo vào đúng bộ xương của `bao-master.glb`!

---

## Bước 4: Nén siêu nhẹ cho Web & Mobile (0đ)
```powershell
npx @gltf-transform/cli optimize public/models/bao-master.glb public/models/bao-master.glb --compress draco --texture-compress webp --texture-size 1024
```
Bộ giải nén Draco đã được cài sẵn trong `public/draco/`, nên file nén Draco sẽ chạy ngay không cần cấu hình thêm.
