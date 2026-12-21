# SH25 — Tầm kỹ năng và hoạt ảnh

Ước tính 96%. Chrome desktop, máy chủ thử nghiệm Rapier.

- [x] Đo quãng đường sau 90 tick trên sân phẳng, đứng yên trước khi dùng chiêu, không giữ phím chạy, không va chạm. [Trước](sh19-oldrange.log) và [sau](sh19-newrange.log).
- [x] Heo xoay một vòng trong 0,36 giây. Kiểm tra góc xoay vượt 1,4 rad rồi trở về 0. Bảng tên và camera giữ nguyên hướng. Tắt chuyển động lăn bổ sung khi bật giảm chuyển động.
- [x] Kích hoạt [27/27 thú](all/skills.json) qua nút kỹ năng trên sân. Kiểm tra hiệu ứng được gọi, ảnh từng thú, hồi chiêu, tác động hỗ trợ và chọn mục tiêu trên máy chủ. Sân tập chỉ có bot địch. Kiểm tra kỹ năng đồng đội trong bộ test máy chủ.
- [x] npm run typecheck, npm run build, tsx test/practice-range.test.ts, tsx test/skills-and-stream.test.ts và scripts/sh-capture.mts --hardware --practice --skills đều đạt. Lần đầu kiểm tra hồi chiêu cơ bản gặp lõi ngẫu nhiên giảm 35%. Đã tắt bỏ phiếu lõi đầu trận trong bộ test để đo đúng giá trị gốc. [Kết quả](sh19-skills25b.log)

Kỹ năng | Trước | Sau | Hồi chiêu
---|---:|---:|---:
Vồ Nhanh | 6,42 m | 7,57 m | 9 s
Siêu Bật | 1,27 m | 2,10 m | 8 s
Lăn Ủi | 5,32 m | 6,49 m | 10 s

[Đo 60 khung sau lượt thử](all/browser.json) với 53 draw calls, 60.264 tam giác, p50 16,7 ms và p95 16,8 ms. Không có lỗi console hoặc shader. Vẫn có cảnh báo normal và powerPreference. Số đo này không đại diện cho khung nặng nhất của từng chiêu. Chưa đo tỷ lệ thắng sau khi tăng tầm.

![bear](all/skill-bear.png)
![cat](all/skill-cat.png)
![rabbit](all/skill-rabbit.png)
![pig](all/skill-pig.png)
![bull](all/skill-bull.png)
![fox](all/skill-fox.png)
![panda](all/skill-panda.png)
![tiger](all/skill-tiger.png)
![teddy](all/skill-teddy.png)
![sheep](all/skill-sheep.png)
![raccoon](all/skill-raccoon.png)
![zebra](all/skill-zebra.png)
![dog](all/skill-dog.png)
![bulldog](all/skill-bulldog.png)
![lion](all/skill-lion.png)
![cow](all/skill-cow.png)
![monkey](all/skill-monkey.png)
![moose](all/skill-moose.png)
![elephant](all/skill-elephant.png)
![koala](all/skill-koala.png)
![unicorn](all/skill-unicorn.png)
![hippo](all/skill-hippo.png)
![horse](all/skill-horse.png)
![rhino](all/skill-rhino.png)
![squirrel](all/skill-squirrel.png)
![deer](all/skill-deer.png)
![donkey](all/skill-donkey.png)
