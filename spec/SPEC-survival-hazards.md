# Spec Delta — Hiểm họa theo thời gian của vòng đấu · V1

Trạng thái: Đã duyệt để lập kế hoạch.

## Mục tiêu

Trong Last Stand, người chơi nhìn nước, tuyết hoặc khí độc để quyết định lúc nào phải đổi vị trí. Người chơi có cơ hội chạy thoát khi lỡ vào vùng nguy hiểm và nhận ra mình sắp bị loại qua hiệu ứng trên màn hình và trên thú.

Luật gốc nằm trong [luật chế độ và cơ chế bản đồ](SPEC-mechanics-rules.md), [Core Modes](SPEC-core-modes.md) và [Mode HUD](SPEC-mode-map-ui.md). Thay đổi này thay lịch nước lên/xuống, bo độc chung và đồng hồ cảnh báo của Last Stand, đồng thời quy định cách dùng cùng hệ cảnh báo ở các chế độ khác.

## Last Stand

- **150 giây mỗi vòng**, kết thúc sớm nếu chỉ còn một đội. Nếu còn nhiều đội ở giây 150, đấu thêm tối đa 30 giây với hiểm họa giữ ở mức cuối. Đội sống sót duy nhất được một sao, đạt ba sao thì thắng. Nếu hết hiệp phụ vẫn còn nhiều đội hoặc tất cả đội cuối bị loại cùng tick, vòng hòa và không phát sao. Áp dụng cho cả bốn đội solo và ba đội đôi.
- Hiểm họa bắt đầu di chuyển ngay từ đầu vòng. Vị trí xuất phát và tốc độ đoạn đầu phải cho tất cả spawn thời gian rời chỗ. Tốc độ tăng mượt về cuối vòng. Nước và khí tăng cao độ, bán kính bão tuyết giảm liên tục. Các profile đạt mức cuối ở giây 150, giữ nguyên khi sang hiệp phụ và về mức đầu khi mở vòng mới.
- **Từ giây 90**, mực nước đã qua đầu thú đứng trên các sàn thấp chính của từng map nước. Chừa đường chạy lên điểm cao ngay cả khi một lối phụ bị sập hoặc ghe đã dạt. Cuối vòng, vùng khô còn lại tập trung quanh khu giao tranh và có đường tiếp cận trên sàn chơi. Đạo cụ trang trí hoặc vị trí kẹt collider không được thành chỗ trú. Một profile hiểm họa chính mỗi map, bỏ bo độc chung ở các map bên dưới.

| Map | Hiểm họa chính và đường thoát |
| --- | --- |
| Tàu Ngầm Cam Ranh (`cam_ranh_sub`) | Nước dâng từ dưới thân tàu, qua đầu thú trên boong thấp vào giây 90. Hai hướng leo lên tháp là đường thoát cuối vòng. |
| Vịnh Hạ Long (`ha_long_bay`) | Nước dâng qua cầu gỗ và mặt đảo thấp. Gò cao ở đảo giữa là điểm tụ. Từ mỗi đảo ngoài có đường qua được sau khi cầu gỗ sập theo lịch. |
| Chợ Nổi Cái Răng (`cai_rang_market`) | Nước phủ các cầu bến cố định thấp. Ghe vẫn nổi và có thể dạt, dùng để qua nước. Quỹ đạo ghe vẫn cho người chơi về được bến cao giữa chợ trước khi ghe dạt khỏi tầm. |
| Phố Cổ Hội An (`hoi_an_lantern`) | Nước dâng qua đầu thú ở bến thấp, sau đó tràn vào phố. Lối dốc dẫn lên điểm cao gần phố giữa. Lịch lũ của Heist Rush có cấu hình riêng. |
| Đỉnh Fansipan (`fansipan_peak`) | Vòng tròn an toàn thu về sân đá gần giữa đỉnh. Ngoài vòng có màn tuyết xiên, sương sát đất và băng phủ lông ngay khi thú bước ra. Băng lan dần, rồi đóng thành lớp băng cứng toàn thân và khóa điều khiển khi hết thời gian thoát. Cabin vẫn chạy. Sàn trơn ở rìa bão dùng cùng ranh giới với VFX. |
| Cầu Vàng (`golden_bridge`) | Khí độc dâng từ thung lũng, vượt mặt cầu hai đầu trước, rồi tràn về đoạn giữa. Bắt đầu thử nâng cả mặt cầu **0,5 m** và làm đoạn giữa cao hơn hai đầu khoảng **0,75 m** bằng dốc liền mạch. Các số đo có thể chỉnh khi playtest theo mốc an toàn và đường chạy. Mặt gỗ, collider, lan can, trụ, điểm tựa tay đá, spawn và điểm rơi đồ phải khớp độ cao. Gió giật và chỗ khuất gió sau trụ tiếp tục hoạt động. |

## Phơi nhiễm và cảnh báo

- Bắt đầu tích thời gian khi **đầu thú chìm dưới mặt nước**, **đầu thú ở dưới lớp khí**, hoặc **tâm thú trên mặt phẳng XZ ở ngoài bán kính an toàn**. Nước ngập chân vẫn làm chậm và có hiệu ứng bì bõm trước khi đầu chìm. Độ sâu nước, nhảy ra ngoài vòng tuyết và mutator không rút ngắn thời gian thoát.
- Sau **3,5 giây phơi nhiễm** bắt đầu hoạt ảnh KO và mất điều khiển. Sau **0,5 giây** hoàn tất loại hoặc chuyển sang hồi sinh theo mode. Vào chỗ an toàn trước mốc 3,5 giây dừng tích ngay. An toàn liên tục **0,5 giây** thì xóa tích lũy. Nếu tái phơi nhiễm sớm hơn, tiếp tục từ mức cũ để tránh nhấp mép vùng nguy hiểm liên tục. Nhiều nguồn cùng chạm một thú chỉ tích một lần mỗi tick. Các nguyên nhân ring-out thông thường vẫn xử lý theo luật riêng, ví dụ rơi khỏi sàn xuống vực.
- Cảnh báo cá nhân tăng theo tỷ lệ phơi nhiễm. Nước tạo viền xanh sẫm, gợn và âm thanh nghẹt. Tuyết tạo tinh thể băng từ góc màn hình, hơi thở lạnh và viền băng trên thú. Khí độc dùng màn sương viền vàng lục, nhịp ho hoặc thở gấp. Mức nguy hiểm cao thu hẹp tầm nhìn ở rìa, giữ nhân vật và lối thoát đọc được ở giữa. Cue hình dạng/chuyển động vẫn phân biệt được khi màu khó nhận ra hoặc tắt âm. Preset thấp và giảm chuyển động giữ viền cảnh báo rõ bằng lớp tĩnh, không chớp nhanh.
- Last Stand ẩn đồng hồ vòng, thời gian hiệp phụ, đồng hồ hiểm họa và số đếm phơi nhiễm khi đang chơi. HUD giữ sao và số người còn sống. Người xem vẫn nhìn thấy ranh giới hiểm họa, băng trên thú và hoạt ảnh KO. Viền nguy hiểm cá nhân chỉ theo thú do người chơi điều khiển, tắt khi chết hoặc vào spectate.
- Server quyết định ranh giới, mức phơi nhiễm và KO. Client nội suy hình ảnh theo snapshot để lớp nước/khí hoặc mép bão trùng với vùng gameplay. KO phát một lần, làm rơi đồ một lần. Tải lại hoặc nối lại giữa vòng khôi phục mức hiện tại, chuyển vòng/hồi sinh xóa trạng thái cũ, tua replay khôi phục theo snapshot đích. Replay đời cũ dùng trạng thái hiểm họa đã ghi và mặc định hiệu ứng mới bằng 0 nếu thiếu dữ liệu. Bot dùng cùng ranh giới để chạy theo đường leo/lối vòng thực tế.

## Áp dụng theo chế độ

| Chế độ | Áp lực hợp với mục tiêu |
| --- | --- |
| **Chaos Lab** | Giữ ba vòng 90 giây và luân phiên mutator. Dùng cùng loại hiểm họa theo map với ngưỡng cuối nhẹ hơn. Tăng rõ từ giây 45 đến 90, với vùng giao tranh đi được đến hết vòng. Áp dụng 3,5 giây và hiệu ứng tương ứng; KO khóa đến hết vòng. Chặn cộng dồn trơn/lực đẩy mới với mutator đến mức đường thoát không thể dùng. |
| **Team Score** | Giữ 180 giây, điểm mục tiêu và Golden Score. Hiểm họa môi trường tác động theo từng khu hoặc theo nhịp bản đồ; đường từ spawn an toàn tới bóng và hai mục tiêu vẫn đi được trong giờ chính thức lẫn Golden Score. Nếu map có nước/khí/vùng lạnh gây KO, dùng cùng cảnh báo và ngưỡng phơi nhiễm, rơi bóng tại chỗ và hồi sinh sau 3 giây tính từ lúc KO hoàn tất. Bóng kẹt ngoài vùng chơi dùng luật reset bóng của map. |
| **Heist Rush** | Giữ ba vòng 90 giây, lịch cổng và luật hòa. Hội An dùng lũ cục bộ ở bến thấp để đổi hướng chạy, với ít nhất một đường khô tới cổng đang mở trong mọi lần đổi cổng. Dùng cùng cảnh báo và ngưỡng phơi nhiễm; rơi loot tại chỗ, hồi sinh an toàn sau 3 giây tính từ lúc KO hoàn tất. Giữ thông tin thời gian cổng và thời gian vòng vì ảnh hưởng quyết định mang đồ đi bán. |
| **Cổ điển** | Tiếp tục dùng luật bản đồ legacy và đồng hồ phòng. |

## Phạm vi và nghiệm thu

- Sửa luật round và cơ chế ở `apps/server/src/game/`, cấu hình/collider trong `packages/shared/src/maps/`, trạng thái mạng trong `packages/shared/src/` và hình ảnh, âm thanh, HUD trong `apps/web/src/`. Giữ pool map, thể thức phòng, sao, scoring và luật thắng ngoài các điều chỉnh nêu trên. Thay đổi cẩm nang trong game cùng nội dung luật mới. V1 không mở thêm bản đồ hoặc tùy chọn cấu hình hiểm họa cho host.
- Kiểm thử định thời tại giây 0/45/90/150/180 và qua hai vòng liên tiếp. Kiểm tra đơn điệu của cao độ/bán kính, đầu thú vừa chạm ranh giới, thoát ở 3,49 giây, KO ở tick đầu đạt 3,5 giây, KO hoàn tất sau 0,5 giây, an toàn dưới/trên 0,5 giây, chồng hiểm họa và loại đồng thời hai đội cuối. Dung sai định thời một tick server. Kiểm tra reconnect, tua replay cũ/mới và reset khi đổi vòng hoặc hồi sinh.
- Chạy cả sáu map Last Stand qua đầu vòng, giây 90 và cuối vòng, với người chơi thật hoặc input điều khiển lặp được và bot. Đối chiếu ranh giới render với server tại cùng thời điểm, sai lệch tối đa 0,05 m với mặt nước/khí và 0,15 m với mép tuyết. Kiểm tra băng tiến dần rồi phủ toàn thân khi KO, profile khí nhìn rõ bên dưới Cầu Vàng, và đi bộ qua mép collider cầu sau khi nâng sàn. Chạy lại lượt Heist Rush Hội An qua mọi lần đổi cổng và Team Score tới Golden Score để xác minh đường objective. Trên Chaos Lab thử chồng ít nhất `slippery_floor` và `low_gravity`.
- Chạy `npm run typecheck`, `npm test` và `npm run build`. Dùng các bộ `modes`, `mode-contract-matrix`, `mechanics-lethality`, `map-collider-parity`, `modes-codec` và `replay` để bao phủ regression. Khởi động kiểm tra gameplay bằng `npm run dev:server` và `npm run dev:web` ở hai terminal.
- Khi triển khai, lưu `docs/review/<task-id>/report.md` và ảnh gameplay thật trước/sau vùng nguy hiểm, lúc sắp KO, lúc đóng băng toàn thân và ở mặt cầu đã nâng. Ghi draw calls, triangles, frame time p50/p95 và lỗi console/shader trên cấu hình đồ họa thấp/cao, cùng chế độ giảm chuyển động. Báo cáo có kết quả lệnh, checklist, điểm nghiệm thu **>80%** và các ghi chú cần chỉnh. Chỉ đánh dấu task sau khi đủ bằng chứng theo `AGENTS.md`.
