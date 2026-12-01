# B — Bàn giao cho Nhật

Nhánh local: `bb/bigupdate-b`. Chỉ commit; không push, deploy hay merge vào nhánh của người nhận.

## Phạm vi đã hoàn tất

- B0.1: visual reference board, fixture H0 bốn mode/19 tổ hợp format-phase, preview manifest contract và trang preview riêng.
- B0.2: fur spike Bear/Sakura 0/3/5 shell, giữ skin hook/cache và animation; kiểm tra tài nguyên sau 20 lần đóng/mở mỗi viewport.
- Checklist âm thanh 12 map: [audio-test-checklist.md](audio-test-checklist.md). Đây là kế hoạch test, chưa phải kết quả nghe nghiệm thu.

## Commit và dữ liệu nền

- `fd6ab00`: tích hợp main `5730d6c` và nhánh A `6c79d80` vào nhánh B.
- `58fdd94`: fixture H0, preview manifest contract, fur spike và regression tests.
- `5d2052e`: preview harness, browser runner, ảnh/số đo và checklist B0.
- Bản ghi checklist trước tích hợp vẫn được lưu trong stash local `codex-b0-before-integration`; nội dung thiếu H0 đã được thay bằng tiến độ mới. Không áp lại ghi chú cũ lên checklist hiện tại.

Nếu nhánh đích đã có code A/main, người nhận có thể chọn các commit B riêng sau khi đối chiếu dependency; không cần mang theo `.agents/` hoặc `skills-lock.json` đang untracked ở workspace này.

## Cách review

```text
npm ci --no-audit --no-fund
npm --workspace=@bb/web run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

Mở `http://127.0.0.1:5187/preview.html`. Harness không chạy từ production index. Bản review riêng có thể build bằng `npm --workspace=@bb/web run build -- --mode preview-review`; build thường không chứa trang preview.

Lệnh và bằng chứng: [visual-reference.md](visual-reference.md). TC, build production/review và regression suite đạt; test B0 cuối cùng đạt 3 test. Suite đầy đủ đã chạy với 2 test B0 ban đầu; test bổ sung skin hook/cache được chạy focused sau đó. Có 100 ảnh PNG dev/build, tổng 8.9 MB; không thêm hoặc sửa GLB. Số đo một thú trên Intel UHD không xác nhận FPS tám thú hay mobile thật.

## Phạm vi chưa hoàn tất

**B1–B5 còn mở: 17 task. Không coi bản bàn giao này là hoàn tất toàn bộ B.**

- B1: client prediction/reset, visual/audio mechanic telegraphs, camera indoor và batching.
- B2: tất cả thú/skin, quality presets và vòng đời production/preview đầy đủ.
- B3: generator ảnh thật, static image consumers và locker/lineup stage.
- B4: bottom bar, wizard, lobby, profile/achievements/album, locker, shop và HUD năm ngôn ngữ.
- B5: gallery đủ scope/24 membership, end-to-end và benchmark thiết bị thực.

`soundscape.ts` hiện chỉ được tìm thấy trên nhánh `bb/shader-ragdoll`, chưa tích hợp vào B. API cue mechanic trên nhánh đó chưa thấy caller; cần xử lý tại B1.2. A4/Wave 2 chưa bàn giao sáu map còn lại; B5 cần map/objective thật cùng gate H4. Theo dõi tiến độ chính tại [todo-bigupdate.md](../../../tasks/todo-bigupdate.md).
