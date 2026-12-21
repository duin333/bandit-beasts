# SH20 — Đấm trong trận
Ước tính 95%.
- [x] Gấu, Cam Ranh, nhấn J hai lần trong trận thật. Ghi nhận bite_lunge trái và phải, vai trái xoay từ −0,05 tới −1,46 rad. Tín hiệu đấm đầu và hoạt ảnh cùng xuất hiện ở mẫu 200 ms, trước sửa lệch 120 ms.
- [x] Bốn kiểu ra đòn có chuyển động tay và trở lại tư thế ban đầu. Chỉ chỉnh hiển thị, sát thương và hồi chiêu giữ nguyên.
- [x] npm run typecheck, npm run build, tsx test/chaos-physics.test.ts và test/input.test.ts đều đạt. scripts/sh-capture.mts --hardware --maps=cam_ranh_sub --modes=last_stand --punch đạt. WebGPU 51 draw calls, 448957 tam giác, p50/p95 16,7/16,8 ms, 0 lỗi console/shader.
- Ảnh tĩnh góc sau khó thấy trọn cú vung. [Mẫu chuyển động](final/punch.json) ghi cả hai lần đấm. Chưa chụp riêng 27 loài.
![Trái](final/strike-0.png)
![Phải](final/strike-1.png)
