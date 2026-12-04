# Nhạc Nền Yubao World (Mục E — Do Chenliu / User tự sản xuất bằng ACE)

Đặt các file nhạc nền `.mp3` không lời (loop mượt) vào thư mục này theo đúng tên slug:

1. `bgm_pho_ngay.mp3` — Phố ban ngày
2. `bgm_pho_dem.mp3` — Phố ban đêm / hoàng hôn
3. `bgm_cafe.mp3` — Quán Café Nhạc 3 tầng & Quán Trà Sữa
4. `bgm_ho_cau.mp3` — 3 Khu Câu Cá (Hồ Tây · Bến Sông · Vịnh Biển)
5. `bgm_giai_tri.mp3` — Khu Giải Trí & Rạp Phim

Hệ thống `src/services/bgmManager.ts` sẽ tự động nạp & crossfade theo khu vực. File nào chưa có thì khu đó tạm im lặng, tuyệt đối không lấy nhạc ngoài thay thế.
