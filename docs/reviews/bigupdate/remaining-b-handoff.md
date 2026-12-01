# Bàn giao B cho Nhật — 01/12/2026

Nhánh `bb/bigupdate-b`, đã tích hợp A Wave2 `6d686ea` qua `febd84a`. Đủ12map/24memberships. Checklist `tasks/todo-bigupdate.md`:19/19task triển khai/kiểm tự động/đo và báo cáo đã hoàn thành; đây không phải chứng nhận60FPS hay đóng H5.

## Đã làm trong B5

- 24native browser full flows result→8srematch→vote→match, reload/resume, duo/FFA/squad. Test-onlyIPC tiến objective/lineup, không thêm production debug route.
- 2464camera cases/24memberships;72ảnh warning/active/reset từ MechanicsEngine thật. Warning N/A khi không có hazard warning.
- Sửa sàn GLB trỏ nhầmplaceholder, kính không ẩn khi vỡ, camera mái Landmark, FFA winner/reward/slot labels và vote translations.
- Batch palette/static shadows/moving rigs giữ world transforms, night emissive và inverse-transpose normals. Pixel fixtures zero difference;20map lifecycle không dispose cache/double disposal.
- Preview830entries/813PNG, chạy cache0written/830hits. Typecheck/build exit0; full suite exit0 có1predict retry, giữlog.
- B5.2 đủ12map Medium60s với8thú/skin/VFX/3shell, High/Low Huế60s và jitter/network/tick/payload logs. [Kết quả](final-benchmark.md), [raw](performance.json).

## Nhật / người chơi nghiệm thu tiếp

1. Medium IntelUHD36.7–48.3FPS và High Huế25.9FPS chưa đạt60: H5 performance vẫn mở. Low Huế60.003FPS chỉ chứng minh cửa sổ đo đó; không suy ra12map/mobile. Không hạ ngưỡng để tick nghiệm thu.
2. Physical mobile, H3 blind recognition/playtest, Internet NAT/TURN chưa đo. Voice/friends đã có code/test; TURN operator cần cấu hình theo contacts-contract.md.
3. A5.2 official registry/UI cutover chưa thực hiện; catalog hiện mở bằng BIGUPDATE_VIETNAM=1 (alias BIGUPDATE_WAVE1=1). Không tự merge/deploy main/A.
4. Kiểm người chơi theo [local-test-guide.md](local-test-guide.md), nghe nhạc/cue từng map, kiểm7mechanics/reset, FFA và profile/shop. Không cần tìm asset âm thanh để unblock code hiện tại.

Provenance:12mẫu Medium trước chỉnh normal rigid cuối; High/Low và phase profiles sau chỉnh. Nội dung geometry/preset/shell không cắt giảm. Đọc client-report.md và optimization-ledger.md để xem phạm vi và lịch sử lỗi.
