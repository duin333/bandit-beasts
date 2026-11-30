# Track B — triển khai và bằng chứng kiểm tra

Cập nhật ngày 29/11/2026. **Đây là báo cáo tiến độ, chưa phải xác nhận phát hành V1.**
Trạng thái mới nhất: Checkpoint B1 đã hoàn tất; dừng báo cáo theo yêu cầu người dùng.
Tiêu chí gốc nằm trong [plan](../../../tasks/plan.md), [todo](../../../tasks/todo.md)
và các spec V1. Các mục còn mở bên dưới phải được hoàn tất trước khi tuyên bố
toàn bộ Track B đạt yêu cầu.

## B1 — Vật phẩm, serial và Stream Drop

Serial được cấp trong transaction SQLite theo item/mùa, giữ nguồn gốc và streamer
tag. Trần NFT 50 được ưu tiên; Epic 250 và Legendary 100 áp dụng cho vật phẩm
không mang trần NFT. Bậc thấp vẫn đánh số nhưng không giới hạn nguồn cung.
Claim Drop 30 giây có số suất hữu hạn, idempotency và merge fid sang ví.

Chrome thật đã xác minh serial/max/season giống nhau trong Kho đồ và Chợ, dùng
frame GUI pack hiện có. Bài thử dùng SIWS ký thật bằng khóa ephemeral và server
cô lập với admin fixture được bật rõ ràng. Nó không thực hiện thanh toán Chợ.

- Stream Drop đã được nghiệm thu trên server, khán giả và OBS.
- B1.2 đã hoàn tất: 1.200 tổ hợp qua bốn thú/Cửa hàng/trận thật, 160 NFT GPU
  readback và duyệt 40 ảnh. Đã sửa head clipping và NFT texture blank.

## B2 — Marketplace Anchor

Program `programs/bb-market/` dùng Anchor 0.30.1 và Metaplex Core CPI. Địa chỉ:
`6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6`.

NFT được chuyển vào Listing PDA khi niêm yết. Fixed sale chuyển NFT và chia tiền
nguyên tử; auction/offer giữ SOL trong account program sở hữu. Tổng phí 350 bps;
khi có referral hợp lệ, affiliate nhận một nửa phần phí đã floor và Treasury nhận
phần còn lại. Seller nhận gross trừ tổng phí. Tất cả phép tính lamport dùng số
nguyên; codec dùng BigInt, không ép u64 sang Number.

Config chỉ được init bởi upgrade authority thật của program. Asset phải được
server authority đăng ký với URI/item/instance đã attested. Referral PDA canonical
là account bắt buộc kể cả khi chưa init, ngăn caller bỏ qua referral đang có.
Binding hết hạn sau 30 ngày và self-referral không nhận phí.

Auction có bước tăng giá ít nhất 5% hoặc 0.005 SOL, hoàn bid cũ trong cùng tx,
chặn seller tự bid, gia hạn +60 giây trong phút cuối với trần +600 giây. Sau một
sale, asset phải chờ 5 phút để bán lại. Offer có hủy và expiry trả tiền đúng buyer.
Keeper có thể chốt auction hoặc expire offer mà không cần chữ ký người bán.

IDL được sinh từ hợp đồng biên dịch, đồng bộ vào shared; test đối chiếu đủ 13
instruction và account privileges. Runtime codec không phụ thuộc Anchor JS;
Anchor JS chỉ được cài như devDependency để kiểm ABI.

Bài thử localnet đầu tiên đã hoàn thành 12 kiểm tra, 34 giao dịch thật:
init authority, NFT escrow/cancel, fixed fees, referral fees, hai buyer đồng thời,
bid/refund, offer accept/cancel, anti-snipe +60 giây, settlement có/không bid,
offer expiry và resale sau đúng 5 phút. Nó phát hiện và giúp sửa lỗi CPI sau khi
trực tiếp thay lamport: Core CPI nay chạy trước giải ngân escrow, trong cùng tx.
Lượt chạy lại toàn bộ launcher đã **exit 0**, thu đủ 12 kiểm tra/34 giao dịch và
dọn validator/ledger riêng. Đây là kết quả localnet; Checkpoint B2 vẫn chưa đạt.

- [Giao dịch localnet](market-anchor-report.json), [log launcher](market-localnet.log).
- [Unit Rust: 3/3](market-unit.log), gồm fee đến u64 tối đa và biên anti-snipe.
- [Hướng dẫn toolchain/test](../../../programs/bb-market/README.md).
- **Còn mở B2.3:** deploy Devnet, indexer/cursor/recovery, price history/floor,
  wallet transaction UI và thay các handler Chợ SQLite cũ. Localnet không chứng
  minh Devnet hay giao dịch từ giao diện người dùng.

## B3 — Stream adapters, Chaos Director và OBS

Director có hàng đợi giới hạn 12, batch 500ms, cooldown 18 giây, Safe Mode 30 giây
cuối, replay protection có giới hạn, lọc event tắt và conflict wind/quake. Rematch
cùng host chuyển queue/dedupe/cooldown/policy và giữ session; thay host thì thu hồi
adapter. Sự kiện ở màn hình kết thúc được giữ cho trận sau.

TikTok connector 2.5.0 xử lý Gift kết thúc streak, burst Like và comment vote.
Twitch dùng EventSub WebSocket, kiểm OAuth/scopes/owner, sáu subscription,
keepalive, reconnect handoff và đóng session sạch. Provider fixtures kiểm tra
lifecycle và lỗi mạng; không giả trạng thái connected để thay cho bằng chứng live.

OBS có alert rương GLB, hàng đợi card, TTS có giới hạn, mute/minimum USD và lọc
văn bản. QR chỉ chứa link công khai, giữ server override an toàn và không chứa
overlayKey. Phone remote không tải GLB/Three hay snapshot 3D, vẫn dùng quyền
spectator cho cheer, prediction và claim Drop.

- [Twitch fixture E2E](twitch-e2e.json), [Creator UI](browser/creator-panel-report.json),
  [Phone remote](browser/phone-remote-report.json).
- Policy round-trip trong browser từng đo 51ms; Test Gift 551ms. Đây là simulator,
  không phải độ trễ Gift/Bits live từ nhà cung cấp.
- **Còn mở:** phiên TikTok/Twitch live/OAuth thật; hợp nhất SOL Donate và full Hype
  vào cooldown/queue chung; âm thanh thật trong OBS CEF. Browser intercept TTS chỉ
  chứng minh lời gọi/queue/mute. Phone remote cần receipt recheck và khôi phục
  pending sau mất kết nối/reload; signature của ví chưa đủ để báo thanh toán xong.

## B4 — Creator revenue

Creator store schema v4 có registry/code bất biến, referral TTL 30 ngày, merge
fid→wallet, chặn self-referral, ledger UNIQUE và reserve rút tiền trong transaction
IMMEDIATE. Doanh thu đã trả trực tiếp on-chain mang trạng thái settled và không
được cộng lại vào số dư rút. Giao dịch đã prepared/submitted không được hoàn số dư
chỉ do timeout RPC; phải kiểm tra thất bại hoặc expiry để tránh chi trùng.

CreatorPanel có đăng ký code sau SIWS, share URL, OBS URL riêng cho đúng host,
provider controls, pause/Safe Mode/TTS/disabled events, ngưỡng Drop/Alert và doanh
thu. Hoa hồng mua chìa 1.75% đã được kiểm tra qua RPC fixture với replay protection.

**Còn mở:** ghi nhận affiliate marketplace, SOL Donate/VIP donors, payout worker/
handler/UI rút tiền, concurrency/recovery và payout Devnet. Storage reserve test
không thay được bằng chứng chuyển SOL. Không được trả lại khoản host đã nhận
trực tiếp trong giao dịch Donate.

## Kiểm tra chung và phạm vi còn lại

- [Bộ hồi quy](test-output-current.log): 52/52 nhóm pass, 0 retry; codec pass riêng
  sau đó. Runner đã thêm codec thành 53 nhóm cho lần chạy kế tiếp.
- [Typecheck server/web](typecheck-current.log): pass; production web build pass.
- Production npm audit: chín moderate, không high/critical. Audit toàn bộ có thêm
  advisory dev trong chuỗi Anchor/TOML; không gọi toàn bộ dependency là sạch.
- Key loader đã sửa đường dẫn repo-relative và không log fragment secret. Test
  không được kế thừa SERVER_KEYPAIR thật. `adminGrant` mặc định bị chặn, chỉ bật
  khi server chủ động đặt `ENABLE_ADMIN_GRANT=1` cho môi trường thử nghiệm.
- GPU Track A đã đo RTX 3050 thật; vẫn còn spike >33ms nên chưa đóng mục tiêu FPS
  ổn định liên tục. Số draw call dưới 180 không thay cho benchmark trong trận.
- Giữ nguyên Byte/bot và `apps/server/src/game/match.ts` theo phân công chat khác.
  Chưa commit/push hay shutdown khi các mục bắt buộc trên còn mở.

Chi tiết quyết định và khôi phục môi trường:
[tasks/track-b-decisions.md](../../../tasks/track-b-decisions.md).
