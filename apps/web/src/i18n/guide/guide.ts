// Sách hướng dẫn trong game: nút hình cuốn sách cạnh nút "Thoát game" ở màn hình chính, mở trang hướng dẫn đầy đủ.
// Nội dung có đủ 5 ngôn ngữ: Việt, Anh (file này) và Trung, Nhật, Hàn (guide-zh/ja/ko).
import { getLang, onTitleLayout } from "../i18n";
import { hydrateIcons, icon, key } from "../../ui/icons";
import { go } from "../../ui/ui";
import { kc, type Chapter } from "./guide-types";
import { ZH } from "./guide-zh";
import { JA } from "./guide-ja";
import { KO } from "./guide-ko";

/** Icon Kenney có sẵn của game cho từng chương, dùng chung bộ icon với phần còn lại của giao diện */
const CH_ICON: Record<string, string> = {
  intro: "info", modes: "gamepad", start: "play", controls: "gamepad", treasure: "coin", combat: "fist", ledge: "ed-under", animals: "user", weapons: "star",
  special: "warn", augments: "diamond", solana_loot: "chest", stream_donate: "share", team: "users", party: "trophy", maps: "map", replay: "ed-film", progress: "target", shop: "wallet", settings: "gear", tips: "check",
};


const VI: Chapter[] = [
  {
    id: "intro", title: "Giới thiệu",
    blocks: [
      { p: "ZoozDays là game hành động nhiều người chơi. Điều kiện thắng và cách chia đội phụ thuộc vào chế độ bạn chọn." },
      { rows: [["Cổ điển", "Hai đội bốn người hoặc bốn đội hai người. Đội đầu tiên bán đủ ba rương ở két của mình thắng."], ["Last Stand", "1vs3 hoặc ba đội hai người. Đội sống cuối mỗi vòng nhận một sao. Đội đạt ba sao thắng."], ["Team Score", "Hai đội, mỗi đội hai hoặc ba người. Đưa vật ghi điểm vào mục tiêu của đội để ghi điểm."], ["Heist Rush", "Mang chiến lợi phẩm qua cổng thoát để cộng điểm qua các vòng."], ["Chaos Lab", "Sống sót qua các vòng loại với luật biến đổi."]], head: ["Chế độ", "Mô tả"] },
      { tip: "Mọi tính toán vật lý và luật chơi đều do máy chủ quyết định, nên không ai gian lận được bằng cách sửa dữ liệu trên máy mình." },
    ],
  },
  {
    id: "modes", title: "Các chế độ chơi",
    blocks: [
      { h: "Cổ điển" },
      { p: "Hai đội 4 người hoặc bốn đội 2 người, trên 11 bản đồ Cổ điển." },
      { p: "Nhặt rương rồi đứng trong vòng bán ở két đội mình để bán tự động. Đội bán đủ 3 rương hợp lệ trước thắng. Chủ phòng chọn thời lượng trận. Nếu đang bán dở khi hết giờ, trận được kéo dài tối đa 30 giây. Nếu vẫn hòa ở vị trí dẫn đầu và đã có đội bán được rương, trận vào 90 giây quyết định. Đội bán được rương tiếp theo thắng." },
      { h: "Last Stand" },
      { p: "1vs3 là mỗi người một đội, đấu với ba đối thủ. Thể thức còn lại có ba đội, mỗi đội 2 người." },
      { p: "Mỗi vòng kéo dài 150 giây, có thể thêm 30 giây hiệp phụ. Đội trụ cuối nhận một sao. Hòa thì không tính sao. Đủ ba sao là thắng. Người bị loại trở lại ở vòng sau." },
      { ul: ["Choáng tối đa 2 giây. Vũ khí rơi thành cụm ở vị trí ngẫu nhiên từ giây thứ 5, sau đó mỗi 18 giây.","Nước dâng liên tục ở Cam Ranh, Hạ Long, Cái Răng và Hội An. Đến phút cuối, nước có thể ngập đầu thú ở vùng thấp. Hãy lên cao. Ở Cầu Vàng, tránh khí độc bằng cách chạy về giữa cầu.","Trên Fansipan, chạy về sân đá trong vòng tuyết đang thu nhỏ. Bước ra ngoài sẽ trượt và phủ băng dần.","Khi ngập đầu trong nước, khí độc hoặc ra ngoài vòng tuyết, viền màn hình đậm dần thay cho đồng hồ. Bạn có 3,5 giây để thoát. Ở nơi an toàn nửa giây để hồi phục. Quá hạn, thú bị khóa rồi bị loại sau nửa giây.","Sau khi bị hạ, camera ưu tiên đồng đội còn sống, rồi bám đối thủ nếu đội bạn đã bị loại."] },
      { h: "Team Score" },
      { p: "Hai đội, mỗi đội 3 hoặc 2 người. Trận chính kéo dài 180 giây, người bị hạ hồi sinh sau 3 giây. Khi bị hạ, bạn làm rơi bóng tại chỗ." },
      { p: "Đưa vật ghi điểm vào mục tiêu theo bản đồ. Mỹ Đình cần 5 bàn, các bản đồ Team Score còn lại cần 100 điểm. Đội đạt mục tiêu trước hoặc dẫn khi hết giờ thắng. Nếu hòa, trận vào Golden Score tối đa 30 giây. Điểm tiếp theo kết thúc trận. Nếu hết giờ phụ mà vẫn hòa, trận kết thúc hòa." },
      { h: "Heist Rush" },
      { p: "Hai đội 4 người hoặc bốn đội 2 người. Có ba hiệp 90 giây và người bị hạ hồi sinh sau 3 giây. Tại Hội An, đi theo đường cao tới bến mở để tránh lũ. Nếu bị hạ, bạn làm rơi loot tại chỗ." },
      { p: "Thu gom chiến lợi phẩm rồi mang qua cổng thoát đang mở. Đồng hồ của cổng cho biết khi nào cổng đóng hoặc đổi vị trí. Đội có tổng điểm cao nhất sau ba hiệp thắng. Nếu hòa đầu bảng, chơi thêm một hiệp 90 giây với chiến lợi phẩm mới. Nếu vẫn hòa, trận kết thúc hòa." },
      { h: "Chaos Lab" },
      { p: "Bốn đội 2 người, tối đa ba hiệp 90 giây. Mỗi hiệp có hai biến thể, chẳng hạn trọng lực thấp, sàn trơn hoặc lực đẩy gấp đôi. Nước, khí và bão tuyết nhẹ hơn Last Stand, mạnh dần từ giây 45. Chú ý viền màn hình." },
      { p: "Người bị hạ ngồi ngoài đến hết hiệp. Mỗi hiệp xếp hạng các đội theo thời gian trụ lại. Sau hai hiệp đầu, đội xếp cuối bị loại khỏi trận. Hai đội còn lại tranh thắng ở hiệp cuối. Xem HUD đầu hiệp để biết biến thể nào đang chạy." },
    ],
  },
  {
    id: "start", title: "Vào trận",
    blocks: [
      { p: "Từ màn hình chính, chọn Vào chơi để đi qua bốn bước. Bạn có thể quay lại bất cứ lúc nào." },
      { steps: ["Chọn chế độ và thể thức. Trong Last Stand, 1vs3 là đấu đơn với ba đối thủ.", "Chọn loài thú bạn muốn dùng. Mỗi loài có chỉ số và nội tại riêng.", "Đặt tên nhân vật và chọn trang phục, khung tên, hiệu ứng đã mở khoá.", "Tạo phòng mới hoặc vào phòng có sẵn."] },
      { h: "Phòng chờ" },
      { ul: ["Chủ phòng chọn bản đồ, chế độ ban ngày hay ban đêm, thời lượng trận và có thêm máy hay không.", "Mỗi người chọn đội và bấm Sẵn sàng. Chủ phòng bấm Bắt đầu khi mọi người đã sẵn sàng.", "Phòng có thể đặt mật khẩu hoặc để công khai. Ở mục Tìm phòng bạn thấy các phòng đang mở.", "Trận kế tiếp dùng bản đồ hiện tại của phòng."] },
    ],
  },
  {
    id: "controls", title: "Điều khiển",
    blocks: [
      { h: "Bàn phím và chuột" },
      { rows: [
        [key("keyboard_w", 26) + key("keyboard_a", 26) + key("keyboard_s", 26) + key("keyboard_d", 26), "Di chuyển"],
        [key("mouse_move", 26), "Xoay camera"],
        [key("keyboard_space", 26), "Nhảy. Nhấn lần nữa trên không để nhảy đôi với loài có nội tại này."],
        [key("keyboard_shift", 26), "Chạy. Tiêu hao thể lực."],
        [key("mouse_left", 26) + key("keyboard_j", 26), "Đấm"],
        [key("mouse_right", 26) + key("keyboard_k", 26), "Tóm người, chuyền Kho Báu và bám mép"],
        [key("keyboard_ctrl", 26) + key("keyboard_c", 26), "Lao người về phía trước"],
        [key("keyboard_e", 26), "Bán Kho Báu hoặc cướp két"],
        [kc("F"), "Kích hoạt kỹ năng chủ động đặc trưng của thú (có hồi chiêu)"],
        [kc("1") + kc("2") + kc("3"), "Chọn nhanh 1 trong 3 thẻ Lõi khi đóng băng trận"],
        [kc("G") + kc("Chuột giữa"), "Ping cho đồng đội"],
        [kc("Q"), "Giữ để mở vòng chat nhanh, bấm số từ 1 đến 8 để gửi"],
        [kc("V"), "Giữ để mở thanh emote"],
        [kc("Enter"), "Mở khung chat"],
        [kc("O"), "Cài đặt trong trận"],
        [kc("M"), "Tắt hoặc bật tiếng"],
      ] },
      { h: "Màn hình cảm ứng" },
      { ul: ["Cần điều khiển bên trái để di chuyển.", "Vuốt ở nửa phải màn hình để xoay camera.", "Các nút bên phải gồm Nhảy, Đấm, Tóm, Lao và Bán hoặc cướp. Có thêm nút Ping, Chat nhanh, Emote và Chat.", "Trong Cài đặt có tuỳ chọn chạm một lần để giữ nút Tóm và chạm lần nữa để thả."] },
      { h: "Tay cầm" },
      { p: "Game nhận tay cầm thông thường. Cần trái để di chuyển, cần phải để xoay camera, các nút chính tương ứng với Nhảy, Đấm, Tóm và Lao." },
    ],
  },
  {
    id: "treasure", title: "Kho Báu và két",
    blocks: [
      { p: "Trong Cổ điển, Kho Báu là mục tiêu chính của trận. Tại mỗi thời điểm chỉ có đúng 1 rương thả dù trên sân cho tới khi được bán xong (chỉ cướp két địch mới có thể tạo rương thứ 2 cùng lúc)." },
      { h: "Nhặt và mang" },
      { ul: ["Đi lại gần rương để nhặt. Người vừa làm rơi rương không thể nhặt lại trong một giây.", "Khi ôm rương, bạn chạy chậm hơn và nhảy thấp hơn. Bạn cũng không thể bám mép.", "Rương nằm trên đất quá ba mươi giây mà không ai chạm vào sẽ được thả lại ở một vị trí mới.", "Khi đang ôm rương, chỉ cần có đồng đội đứng trong bán kính mười hai mét (bất kể hướng nào) rồi nhấn Tóm để chuyền rương cho họ. Chuyền rương giúp thoát khỏi kẻ đang đuổi. Rương nặng không chuyền được."] },
      { h: "Bán Kho Báu" },
      { steps: ["Mang rương về vòng bán quanh két của đội mình.", "Chỉ cần đứng trong vòng, không cần bấm phím nào. Thanh tiến độ tự chạy trong khoảng ba giây (địch phải đánh choáng, tóm hoặc đẩy bạn ra khỏi vòng mới ngắt được).", "Mỗi đồng đội đứng trong vòng làm quá trình nhanh thêm mười lăm phần trăm, tối đa hai người.", "Bán xong thì đội được một điểm. Đội đủ ba điểm đầu tiên thắng trận."] },
      { p: "Nếu bạn bị đánh rơi rương giữa chừng hoặc rời vòng, phần trăm đã bán vẫn được giữ lại. Nhưng nếu đội khác nhặt được rương, tiến độ sẽ bị đặt lại từ đầu." },
      { h: "Cướp két" },
      { ul: ["Đến két của đội khác, giữ phím Bán trong khoảng năm giây để cướp một Kho Báu.", "Két vừa bị cướp được bảo vệ trong sáu mươi giây, và một đội chỉ có thể bị cướp tối đa bốn lần.", "Kẻ vừa cướp bị đánh dấu trong vài giây, nên hãy chạy nhanh hoặc nhờ đồng đội chặn đường.", "Thẻ lõi Khoá Két giúp két của đội bạn khó bị phá hơn."] },
      { h: "Kết thúc trận" },
      { ul: ["Trận kết thúc ngay khi một đội bán đủ ba Kho Báu.", "Hết giờ thì đội có nhiều điểm hơn thắng. Nếu đang có rương bán dở, trận được cộng thêm tối đa 30 giây (Overtime).", "Nếu hoà điểm, trận chuyển sang đá luân lưu (Sudden Death) 90 giây: đội nào bán Kho Báu trước thắng ngay.", "Nếu hết luân lưu vẫn hoà, xét chỉ số phụ theo thứ tự: Rương bán > Cướp két > Hạ gục. Nếu vẫn bằng tuyệt đối → xử Hòa trận công bằng."] },
    ],
  },
  {
    id: "combat", title: "Chiến đấu",
    blocks: [
      { h: "Đấm" },
      { p: "Cú đấm đẩy đối thủ lùi lại theo hướng bạn nhìn. Mỗi cú đấm có thời gian chờ ngắn. Loài nặng ký đẩy mạnh hơn và khó bị đẩy hơn." },
      { h: "Choáng" },
      { p: "Khi một người nhận đủ lực đấm trong hai giây, họ bị choáng. Người bị choáng không thể di chuyển và đánh rơi phần lớn những gì đang ôm. Những cú đấm tiếp theo vào lúc này đẩy mục tiêu xa hơn rất nhiều." },
      { h: "Tóm và ném" },
      { p: "Giữ phím Tóm để chộp đối thủ ở gần. Bạn có thể giữ tối đa ba giây rồi ném họ đi. Ném người ra khỏi mép bản đồ là cách nhanh nhất để loại họ." },
      { h: "Lao" },
      { p: "Lao người về phía trước để tiếp cận nhanh hoặc húc trúng đối thủ. Thời gian chờ giữa hai lần lao hơn một giây một chút." },
      { h: "Thể lực" },
      { p: "Chạy và tóm tiêu hao thể lực. Khi thể lực cạn, bạn không chạy hay tóm được cho đến khi nó hồi lại. Đứng yên hồi nhanh nhất." },
      { h: "Rơi khỏi bản đồ" },
      { p: "Rơi xuống nước hoặc xuống vực thì bạn bị loại khỏi trận trong vài giây, đồng thời đánh rơi toàn bộ Kho Báu đang ôm. Bạn hồi sinh sau khoảng năm giây, và vũ khí đang cầm cũng bị thu lại." },
    ],
  },
  {
    id: "ledge", title: "Leo bám mép",
    blocks: [
      { p: "Khi đang rơi sát cạnh một bục, bạn có thể chộp lấy mép trên của nó thay vì rơi xuống." },
      { steps: ["Nhảy hoặc rơi về phía bục sao cho bàn tay ngang với mép trên, đồng thời nhìn về phía bục.", "Giữ phím Tóm. Nhân vật bám vào mép và treo tại chỗ.", "Nhấn Nhảy để leo lên mặt bục, hoặc thả phím Tóm để rơi xuống."] },
      { ul: ["Treo được tối đa ba giây và tiêu hao thể lực.", "Không thể bám mép khi đang ôm Kho Báu.", "Bị đấm hoặc bị người khác tóm sẽ rơi khỏi mép.", "Sau khi buông, cần chờ nửa giây mới bám lại được."] },
      { tip: "Mẹo phòng thủ: đứng gần mép bục cao rồi đánh những người đang cố leo lên. Họ phải thả tay để chống đỡ." },
    ],
  },
  {
    id: "animals", title: "Các loài thú",
    blocks: [
      { p: "Game có hơn hai mươi loài thú. Mỗi loài thuộc một vai trò, có chỉ số khối lượng, tốc độ, khả năng nhảy, sức tóm và thể lực khác nhau, cùng một nội tại riêng." },
      { rows: [
        ["Tank", "Nặng và khó bị đẩy. Hợp để giữ két và chặn đường. Ví dụ: Gấu, Sư tử, Voi."],
        ["Trộm", "Nhanh và nhẹ. Giỏi cướp két và chạy thoát. Ví dụ: Mèo, Cáo, Gấu mèo."],
        ["Runner", "Rất nhanh, nhảy tốt. Giỏi mang rương về két. Ví dụ: Thỏ, Chó, Ngựa vằn."],
        ["Bruiser", "Cân bằng giữa sức mạnh và tốc độ. Ví dụ: Heo, Bò, Chó bull."],
        ["Grappler", "Tóm lâu và ném xa. Ví dụ: Hổ."],
        ["Hỗ trợ", "Giúp đồng đội hồi phục và chịu đòn tốt. Ví dụ: Gấu trúc, Cừu."],
      ], head: ["Vai trò", "Đặc điểm"] },
      { h: "Một số nội tại tiêu biểu" },
      { ul: ["Gấu: đấm mạnh hơn mười phần trăm khi đứng yên.", "Mèo: cướp két nhanh hơn hai mươi phần trăm.", "Thỏ: nhảy đôi.", "Cáo: cướp két không bị đánh dấu.", "Gấu trúc: đồng đội trong tám mét hồi choáng nhanh hơn.", "Hổ: tóm lâu hơn năm mươi phần trăm và ném xa hơn."] },
      { tip: "Trong màn hình chọn thú, bạn có thể xoay và xem mô hình từng loài trước khi quyết định." },
    ],
  },
  {
    id: "weapons", title: "Vũ khí vui (8 loại)",
    blocks: [
      { p: "Trong Cổ điển, thùng vũ khí bắt đầu rơi từ giây 18, mỗi 22 giây, tối đa 3 thùng cùng lúc. Nhặt thùng để nhận ngẫu nhiên 1 trong 8 vũ khí cận chiến/ném có model 3D riêng trên tay:" },
      { rows: [
        ["Cá khổng lồ", "3 cú đánh lực đẩy mạnh hơn +60%."],
        ["Gậy bóng chày", "3 cú vung hất bay gấp đôi (lấy đà nhẹ)."],
        ["Chảo sắt", "15 giây đỡ cú đấm từ phía trước và phản choáng đối thủ."],
        ["Bóng nước", "2 quả ném vòng cung, nổ choáng diện rộng 2m."],
        ["Xẻng sắt", "4 lượt hất tung đối thủ lên cao."],
        ["Búa tạ", "2 đòn nện cực nặng hất bay siêu xa."],
        ["Kẹo mút khổng lồ", "4 lượt vung liên hoàn cực nhanh."],
        ["Cây thụt bồn cầu", "3 lượt đánh gây tích choáng mạnh."],
      ], head: ["Vũ khí", "Tác dụng"] },
      { tip: "Ngoài ra trên bản đồ Trường Bắn Xốp có Súng Xốp kèm tâm ngắm giữa màn hình." },
    ],
  },
  {
    id: "special", title: "Rương đặc biệt và treo thưởng",
    blocks: [
      { h: "Rương nguyền" },
      { p: "Từ phút thứ tư, một số rương rơi xuống là rương nguyền. Khi lại gần, bạn thấy ánh sáng tím. Bán rương nguyền không được điểm nào, mà còn phát nổ làm choáng mọi người quanh két trong khoảng một giây rưỡi. Bạn có thể dùng nó để gài đối thủ đang đứng vây quanh két của bạn." },
      { h: "Rương nặng" },
      { p: "Khi thẻ lõi Rương Nặng được chọn, các Kho Báu rất nặng. Ôm một mình thì chậm hơn hai mươi phần trăm và bán lâu hơn rưỡi lần. Có đồng đội đứng gần cùng khiêng thì không bị phạt." },
      { h: "Treo thưởng" },
      { p: "Khi một đội dẫn trước ít nhất hai điểm so với đội nhì, người đang ôm rương của đội đó bị treo thưởng và có vương miện trên đầu. Đội nào hạ gục người đó, kể cả đẩy họ rơi khỏi bản đồ ngay sau một cú đánh, sẽ có một thùng vũ khí rơi xuống tại chỗ. Trong năm giây đầu chỉ đội hạ gục nhặt được. Treo thưởng có thời gian hồi ba mươi giây." },
    ],
  },
  {
    id: "augments", title: "Hệ thống 50 Lõi (3 thẻ)",
    blocks: [
      { p: "Đợt 1 mở ngay đầu trận (vote 3 Lõi Bản Đồ); sau mỗi lần bán Kho Báu lại mở thêm 1 đợt gồm 3 thẻ cùng bậc (Bạc / Vàng / Kim Cương), tối đa 9 đợt. Khi mở bảng chọn Lõi, trận đấu tạm dừng tối đa 20 giây (hoặc đóng ngay khi tất cả người chơi đã chọn)." },
      { rows: [
        ["10 Lõi Bản Đồ", "Biến đổi luật toàn sân: không trọng lực, bão cát, cầu sập, mưa thùng vũ khí, rương nặng…"],
        ["15 Lõi Bạc", "Cường hóa cơ bản cho đội: tốc độ, nhảy cao, thể lực, hồi sinh nhanh…"],
        ["15 Lõi Vàng", "Cường hóa chiến thuật mạnh: tàng hình cướp két, khiên choáng, nhìn xuyên tường…"],
        ["10 Lõi Kim Cương", "Đột biến cực mạnh: cú đấm hủy diệt, khổng lồ, phân thân bóng ma…"],
      ], head: ["Bậc Lõi", "Tác dụng"] },
      { tip: "Khi hòa phiếu giữa các thẻ đồng hạng, hệ thống bốc ngẫu nhiên công bằng (hoặc ưu tiên đội thấp điểm khi có chênh điểm)." },
    ],
  },
  {
    id: "solana_loot", title: "Kho đồ, Rương & Chợ Solana",
    blocks: [
      { p: "Thắng mỗi trận đấu, thành viên đội thắng nhận ngẫu nhiên 1 trong 10 loại Rương vào Kho đồ (5 bậc: Thường, Ít gặp, Hiếm, Sử thi, Huyền thoại). Mỗi rương chứa đúng 15 vật phẩm độc quyền riêng → tổng cộng 150 vật phẩm (130 vật phẩm 3D + 20 NFT chủ lực)." },
      { h: "Chìa khóa & Mở rương kiểu CS:GO" },
      { ul: ["Mở rương cần 1 Chìa khóa cùng bậc (mua bằng SOL Devnet trong Kho đồ hoặc nhận miễn phí khi hoàn thành Thử thách Ngày/Tuần).", "Bấm '15 món' để xem trước toàn bộ vật phẩm bên trong từng rương.", "Khi mở rương có cơ hội rơi kèm Vé Vòng Quay May Mắn để quay trúng NFT hiếm, Chìa bậc cao, Rương Hư Không hoặc Xu thưởng."] },
      { h: "Mint NFT & Chợ Reselling / Đấu giá P2P" },
      { ul: ["Cả 150 vật phẩm đều có thể trang bị và Mint trực tiếp thành NFT (Metaplex Core) trên mạng Solana Devnet.", "Trong Chợ Solana, người chơi tự do đăng bán giá cố định hoặc mở phiên Đấu giá P2P giữa người chơi với nhau.", "Mỗi vật phẩm đều có Giá sàn tối thiểu (Base Min Floor Price) theo độ hiếm (từ 0.004 SOL đến 0.150 SOL). Phí sàn 5%, 95% về người bán."] },
    ],
  },
  {
    id: "stream_donate", title: "Xem Stream, Phá Sân & Donate",
    blocks: [
      { p: "Khán giả có thể vào xem bất kỳ phòng nào đang thi đấu mà không cần trực tiếp chơi. Hệ thống hỗ trợ đầy đủ từ tương tác miễn phí bằng Điểm Fan cho tới Donate trực tiếp trên mạng Solana Devnet — 100% vui nhộn, đối xứng và không bao giờ bán sức mạnh (No Pay-to-Win)." },
      { h: "Góc máy xem trận & OBS Overlay" },
      { ul: [
        "3 chế độ camera: Theo dõi (bám sát 1 người chơi), Tự do (bay quanh sân bằng WASD, Q/E lên xuống, Shift bay nhanh) và Đạo diễn (tự động lia theo Kho Báu & giao tranh nóng nhất).",
        "Dùng phím Tab hoặc mũi tên ← / → để đổi nhanh người chơi đang theo dõi.",
        "Trễ phát sóng 3 giây: hình ảnh khán giả tự động trễ 3 giây để chống soi vị trí qua stream (anti-stream-snipe).",
        "Hỗ trợ OBS Overlay (/overlay.html) hiển thị bảng điểm, Thanh Hype và thông báo sự kiện trực tiếp lên luồng livestream.",
      ] },
      { h: "Cổ vũ, Điểm Fan, Thanh Hype & Dự đoán" },
      { ul: [
        "Điểm Fan: mỗi khán giả bắt đầu với 120 Điểm Fan và nhận thêm +12 Điểm Fan mỗi phút khi đang xem và tương tác tích cực.",
        "Cổ vũ (Cheer): bấm chọn đội để tung pháo giấy cổ vũ, cộng +2 Hype và +3 Điểm Fan (hồi 3 giây, tối đa 20 lần/trận).",
        "Thanh Hype: đầy 100% sẽ tự động kích hoạt 1 Sự kiện Hỗn loạn ngẫu nhiên trên sân (tối đa 6 lần/trận, cách nhau tối thiểu 35 giây, tắt ở 30 giây cuối trận).",
        "Dự đoán (Pari-mutuel): đặt 10 / 50 / 100 / 500 Điểm Fan để đoán đội thắng, đội bán rương tiếp theo hoặc két sắp bị cướp. Đoán đúng chia quỹ thưởng theo tỷ lệ cược; nếu chỉ có 1 cửa đặt thì hoàn trả toàn bộ Điểm Fan.",
      ] },
      { h: "Phá Sân Miễn Phí / Điểm Fan (Không cần Donate)" },
      { p: "Mọi khán giả — kể cả chưa kết nối ví — đều có thể bấm nút ⚡ Phá Sân để trực tiếp làm trận đấu điên rồ hơn:" },
      { rows: [
        ["Bơm Hype (Miễn phí)", "Cộng ngay +14 Hype vào thanh toàn phòng (hồi 15 giây) để đẩy nhanh sự kiện tiếp theo."],
        ["Thả Vũ Khí (35 Điểm Fan)", "Thả ngay 1 thùng vũ khí cận chiến bất ngờ giữa đấu trường + cộng +8 Hype (hồi 20 giây)."],
        ["Gọi Sự Kiện (60 Điểm Fan)", "Tự chọn và kích hoạt ngay 1 trong 10 Sự kiện Hỗn loạn (hồi 25 giây)."],
        ["Combo ×2 (100 Điểm Fan)", "Quay ngẫu nhiên kích hoạt 2 Sự kiện Hỗn loạn cùng lúc + hiện Alert toàn sân (hồi 25 giây)."],
      ], head: ["Hành động Phá Sân", "Tác dụng"] },
      { h: "Donate Solana Devnet (4 gói & Chia % Chủ phòng)" },
      { p: "Khán giả đã kết nối ví Solana (Devnet) có thể Donate kèm lời nhắn tối đa 48 ký tự để hiện Livestream Alert Banner nổi bật và kích hoạt hiệu ứng ngay lập tức (hỗ trợ cả Solana Blinks). Doanh thu tự động chia cho ví Chủ phòng (mặc định 70%, chủ phòng chỉnh được trong phòng chờ) và kho bạc." },
      { rows: [
        ["Pháo Hoa (0.001 SOL)", "Bắn pháo hoa toàn sân + hiện Livestream Alert Banner kèm lời nhắn (+10 Hype)."],
        ["Gọi Hỗn Loạn (0.005 SOL)", "Chọn và kích hoạt ngay 1 trong 10 Sự kiện Hỗn loạn (+30 Hype, hồi 25 giây)."],
        ["Treo Thưởng (0.010 SOL)", "Gắn vương miện truy nã trang trí lên thành viên đội đang dẫn đầu (+20 Hype)."],
        ["Vòng Quay Combo (0.020 SOL)", "Quay ngẫu nhiên 2 Sự kiện Hỗn loạn cùng lúc + pháo hoa + Alert Banner (+60 Hype, hồi 25 giây)."],
      ], head: ["Gói Donate", "Hiệu ứng"] },
      { h: "10 Sự Kiện Hỗn Loạn (Dùng cho cả Phá Sân & Donate)" },
      { rows: [
        ["Đầu To Khổng Lồ (45s)", "Đầu mọi thú phình to ×1.8 cực hài hước."],
        ["Trọng Lực Thấp (30s)", "Cả sân nhảy cao và bay bổng trên không."],
        ["Mưa Súng Xốp (30s)", "Thả 4 khẩu súng xốp giữa sân — bắn trúng đầu làm choáng ngay lập tức."],
        ["Sàn Băng Trơn (25s)", "Toàn bộ mặt đất hóa băng trơn trượt khó phanh."],
        ["Đấm Siêu Văng (20s)", "Mọi cú đấm và húc tăng ×1.8 lực đẩy bay."],
        ["Tăng Tốc Hỗn Loạn (20s)", "Tất cả người chơi chạy nhanh ×1.55 toàn đấu trường."],
        ["Động Đất Nảy Tưng (20s)", "Mặt đất rung lắc liên tục, hất tung mọi thú và rương."],
        ["Gió Lốc Cuốn Bay (35s)", "Gió mạnh đổi hướng liên tục đẩy trượt người chơi."],
        ["Sương Mù Huyền Bí (35s)", "Phủ sương mù dày đặc làm giảm tầm nhìn toàn sân."],
        ["Phi Đội Kho Báu (2s)", "Thả ngay Kho Báu kế tiếp kèm hiệu ứng mưa xu vàng."],
      ], head: ["Sự kiện", "Tác động lên đấu trường"] },
      { tip: "Để giữ công bằng tuyệt đối, người đang trực tiếp thi đấu trong trận không được tự Donate vào trận của mình, và mọi Sự kiện Hỗn loạn đều tác động công bằng lên tất cả các đội." },
    ],
  },
  {
    id: "team", title: "Phối hợp đồng đội",
    blocks: [
      { h: "Ping" },
      { p: "Nhắm vào một điểm rồi bấm G hoặc chuột giữa để đánh dấu cho đồng đội. Ping hiện trong sáu giây và chỉ đồng đội của bạn nhìn thấy. Các loại ping gồm Đi tới, Nguy hiểm, Cần hỗ trợ và Có rương." },
      { h: "Chat nhanh" },
      { p: "Giữ Q để mở vòng tám câu thường dùng: Tôi giữ két, Đi cướp, Rương bên trái, Rương bên phải, Cần hỗ trợ, Rút lui, Tập hợp và Cảm ơn. Mỗi người nhận câu theo ngôn ngữ của chính mình, nên cả đội nói chuyện được dù dùng ngôn ngữ khác nhau." },
      { h: "Emote và chat" },
      { p: "Giữ V để chọn emote, hoặc nhấn Enter để gõ tin nhắn. Có thể mở thêm nhiều emote bằng cách chơi và hoàn thành thử thách." },
    ],
  },
  {
    id: "party", title: "Chế độ Đại tiệc",
    blocks: [
      { p: "Đại tiệc là chế độ nhiều hiệp dành cho phòng đông người. Chủ phòng bật tuỳ chọn này trong phòng chờ." },
      { ul: ["Có ba hiệp, mỗi hiệp ba phút, nghỉ mười giây giữa các hiệp.", "Sau hiệp một và hiệp hai, đội có ít điểm nhất bị loại. Người của đội bị loại chuyển sang ngồi xem.", "Cả ba hiệp dùng bản đồ chủ phòng đã chọn.", "Đội thắng ở hiệp cuối là nhà vô địch Đại tiệc."] },
    ],
  },
  {
    id: "maps", title: "Bản đồ",
    blocks: [
      { p: "Mỗi bản đồ có bố cục, bẫy và cơ chế riêng. Chủ phòng chọn một bản đồ trong phòng chờ." },
      { p: "Mép bản đồ không có hàng rào do game dựng. Có mép trống thì bạn rơi xuống, có mép bị vật cản như cây, tường hoặc xe chắn lại. Mỗi bản đồ một kiểu, nên hãy nhìn trước khi chạy ra rìa." },
      { rows: [
        ["Cảng Cá Hoàng Hôn", "Bến cảng với ụ tàu và nước bao quanh."],
        ["Nhà Máy Băng Chuyền", "Băng chuyền đẩy người chơi theo từng hướng."],
        ["Thị Trấn Cổ Tích", "Thị trấn nhiều mái nhà và cầu thang."],
        ["Trường Bắn Xốp", "Sân tập với các bục chắn và súng xốp."],
        ["Rừng Sinh Tồn", "Rừng rậm với nhiều thân cây làm vật cản."],
        ["Trạm Mặt Trăng", "Trọng lực thấp và nhiều bệ nhảy."],
        ["Đảo Cướp Biển", "Các đảo nối với nhau bằng ván gỗ."],
        ["Ga Tàu Hàng", "Nhà ga với toa tàu và đường ray."],
        ["Ngân Hàng Trên Mây", "Các bục nổi giữa bầu trời."],
        ["Khu Phố Ngoại Ô", "Khu dân cư với sân vườn và hàng rào."],
        ["Phòng Đồ Chơi Khổng Lồ", "Căn phòng với đồ chơi cỡ lớn."],
      ], head: ["Bản đồ", "Đặc điểm"] },
      { h: "Bản đồ tự tạo" },
      { p: "Trong phòng chờ, chủ phòng mở mục Bản đồ tự tạo để thiết kế bản đồ riêng. Bạn chỉ cần vẽ một phần tư bản đồ, game sẽ tự nhân thành bốn góc đối xứng cho bốn đội." },
      { ul: ["Bấm vào khoảng trống để đặt một khối mới, bấm vào khối để chọn, kéo để di chuyển.", "Chỉnh chiều rộng, chiều sâu và chiều cao của khối đang chọn. Có năm loại: bục, tường, khối, thùng và cầu thang.", "Nút Kiểm tra cho biết bản đồ có hợp lệ không. Két, điểm hồi sinh không được nằm trên vực hoặc bị chắn, và các két phải đi tới được với nhau.", "Có thể lưu hoặc nạp bản đồ dưới dạng tệp, và chia sẻ lên thư viện cộng đồng để người khác thích và dùng."] },
    ],
  },
  {
    id: "replay", title: "Replay và Killcam",
    blocks: [
      { h: "Killcam" },
      { p: "Khi bạn rơi khỏi bản đồ, game phát lại bốn giây cuối từ góc nhìn của kẻ đã đẩy bạn. Bạn có thể tắt tính năng này trong Cài đặt, mục Hiển thị." },
      { h: "Replay trận đấu" },
      { p: "Sau mỗi trận, màn hình kết thúc có nút xem lại. Replay được lưu trong bốn mươi tám giờ." },
      { ul: ["Tạm dừng, tua theo thanh thời gian và đổi tốc độ từ một phần tư đến gấp bốn.", "Các điểm nhấn như cướp két, bán rương, treo thưởng và rơi khỏi bản đồ được đánh dấu để bấm nhảy tới.", "Nút Đổi góc chuyển camera sang người chơi khác. Phím Tab cũng làm điều này.", "Nút Camera tự do cho phép bay quanh bản đồ bằng W, A, S, D, hạ thấp bằng Q và nâng cao bằng E. Giữ Shift để bay nhanh.", "Nút Quay clip lưu mười giây hình ảnh thành một tệp video để bạn chia sẻ."] },
    ],
  },
  {
    id: "progress", title: "Thử thách và phần thưởng",
    blocks: [
      { p: "Màn hình Thử thách có ba phần." },
      { rows: [
        ["Thử thách ngày", "Nhiệm vụ mới mỗi ngày, ví dụ bán số rương nhất định hoặc thắng một trận."],
        ["Thử thách tuần", "Nhiệm vụ lớn hơn, đổi mới mỗi tuần."],
        ["Album thú", "Thống kê riêng cho từng loài thú: số trận, số trận thắng, số rương đã bán và số lần hạ gục."],
      ], head: ["Mục", "Nội dung"] },
      { p: "Hoàn thành thử thách sẽ mở khung tên Thử Thách ở năm thử thách và khung Bậc Thầy Thử Thách ở hai mươi thử thách. Tiến trình được lưu theo ví nếu bạn đã kết nối, hoặc lưu trên máy nếu chưa." },
      { h: "Mở khoá trang phục" },
      { ul: ["Một số khung tên, hiệu ứng và emote mở khi bạn đạt số trận, số trận thắng hoặc số rương bán nhất định.", "Một số vật phẩm hiếm có thể mua trong Cửa hàng bằng SOL trên mạng thử nghiệm Devnet."] },
    ],
  },
  {
    id: "shop", title: "Cửa hàng và ví Solana",
    blocks: [
      { p: "Cửa hàng bán trang phục, khung tên, hiệu ứng vệt và emote. Tất cả chỉ để trang trí và không ảnh hưởng đến sức mạnh trong trận." },
      { ul: ["Kết nối ví Solana ở màn hình chính để lưu vật phẩm và tiến trình theo ví.", "Việc mua bán hiện chạy trên mạng thử nghiệm Devnet, nên không dùng tiền thật.", "Mỗi vật phẩm có thể xem thử trên nhân vật trước khi mua.", "Vật phẩm đã mua được máy chủ xác minh giao dịch rồi mới ghi nhận."] },
    ],
  },
  {
    id: "settings", title: "Cài đặt",
    blocks: [
      { rows: [
        ["Âm thanh", "Chỉnh âm lượng tổng, nhạc nền và âm hiệu. Game tổng hợp âm thanh môi trường (gió, sóng biển, mưa, sấm chớp, vệt nước thuyền) và nhạc nền thích ứng theo thời tiết hoàn toàn bằng Web Audio API."],
        ["Đồ hoạ", "Chọn mức chất lượng, độ phân giải, bóng đổ, nước biển sóng Gerstner dập dìu (kèm bọt sóng và vệt nước chữ V sau thuyền), bầu trời mây/chớp/mưa xiên, và tùy chọn hậu kỳ Tranh sơn dầu (Kuwahara + vân vải, tắt mặc định để tối đa FPS). Có chế độ chống nóng máy cho điện thoại."],
        ["Điều khiển", "Độ nhạy chuột, đảo trục dọc, nút Tóm kiểu chạm để giữ trên cảm ứng, và bảng phím tắt."],
        ["Hiển thị", "Hiện FPS và ping mạng, hiện ping của đồng đội, hiện vương miện treo thưởng, bật tắt Killcam và nút Ping, Chat nhanh trên cảm ứng."],
      ], head: ["Mục", "Chức năng"] },
      { p: "Bạn cũng có thể mở Cài đặt trong lúc chơi bằng phím O hoặc nút ở góc màn hình. Nút chọn ngôn ngữ nằm cạnh nút Cài đặt ở màn hình chính, hỗ trợ Tiếng Việt, English, Trung, Nhật và Hàn." },
      { tip: "Nếu máy nóng hoặc tụt khung hình, hãy bật chế độ chống nóng máy hoặc hạ mức chất lượng xuống Vừa." },
    ],
  },
  {
    id: "tips", title: "Mẹo chơi",
    blocks: [
      { ul: [
        "Đừng ôm rương một mình khi có địch gần. Chuyền cho đồng đội đang đứng tốt hơn.",
        "Nhìn thanh tiến độ bán. Phần trăm đã bán được giữ lại, nên đôi khi nên rút lui rồi quay lại bán tiếp.",
        "Hạ gục người đang ôm rương gần mép bản đồ là cách nhanh nhất để lấy lại thế trận.",
        "Rương nguyền là vũ khí chứ không phải phần thưởng. Hãy bán nó khi đối thủ đang đứng quanh két.",
        "Đội đang dẫn đầu sẽ bị treo thưởng. Hãy chủ động bảo vệ người ôm rương của đội mình.",
        "Dùng ping và chat nhanh để báo rương và nguy hiểm, vì bạn không cần chung ngôn ngữ với đồng đội.",
        "Học bám mép. Nó giúp bạn tự cứu mình và bất ngờ tiếp cận bục cao.",
        "Xem lại replay sau trận để hiểu vì sao mình thua và đối thủ đã làm gì.",
      ] },
    ],
  },
];

const EN: Chapter[] = [
  {
    id: "intro", title: "Introduction",
    blocks: [
      { p: "ZoozDays is a multiplayer action game. Team formats and win conditions depend on the selected mode." },
      { rows: [["Classic", "Two teams of four or four teams of two. Sell three treasures at your vault to win."], ["Last Stand", "1vs3 or three teams of two. The last team alive earns a star each round. First to three stars wins."], ["Team Score", "Two teams of two or three. Deliver the scoring object to your team's objective."], ["Heist Rush", "Extract loot through an open gate to build your team's score across rounds."], ["Chaos Lab", "Survive elimination rounds with rotating mutators."]], head: ["Mode", "Description"] },
      { tip: "All physics and rules are decided by the server, so nobody can cheat by editing data on their own machine." },
    ],
  },
  {
    id: "modes", title: "Game modes",
    blocks: [
      { h: "Classic" },
      { p: "Two teams of four or four teams of two, across 11 Classic maps." },
      { p: "Pick up a treasure and stay inside your vault’s sell ring to sell it automatically. First to sell three qualifying treasures wins. The host chooses the match length. A sale in progress at expiry can extend play by up to 30 seconds. If the leading teams are still tied and at least one treasure has sold, a 90-second sudden death begins. The next sale wins." },
      { h: "Last Stand" },
      { p: "Choose 1vs3 to play solo against three opponents, or play in three teams of two." },
      { p: "Rounds last 150 seconds with up to 30 seconds of overtime. The last team standing earns a star. A draw awards none. First to three wins. Eliminated players return next round." },
      { ul: ["Stuns last up to 2 seconds. Weapons drop together at a random location after 5 seconds, then every 18 seconds.","Water rises steadily at Cam Ranh, Ha Long, Cai Rang and Hoi An. Reach high ground before the last minute. On Golden Bridge, run uphill to the middle to escape rising gas.","On Fansipan, stay inside the shrinking snow circle. Outside it, you slip and ice gradually covers your animal.","When your head goes under water or gas, or you leave the circle, the screen edges darken instead of showing a timer. Escape within 3.5 seconds and stay safe for half a second to recover. Otherwise you lose control and are eliminated half a second later.","After elimination, the camera follows a surviving teammate, or an opponent once your team is out."] },
      { h: "Team Score" },
      { p: "Two teams of three or two teams of two. Regulation lasts 180 seconds. Knocked-out players respawn after three seconds. A knockout drops the ball where you fell." },
      { p: "Deliver the scoring object to the map’s objective. Mỹ Đình requires five goals. The other Team Score maps require 100 points. Reach the target first or lead at expiry to win. A tie starts up to 30 seconds of Golden Score. The next score wins. If nobody scores, the match is a draw." },
      { h: "Heist Rush" },
      { p: "Two teams of four or four teams of two play three 90-second rounds. Knocked-out players respawn after three seconds. In Hoi An, follow the high path to the open gate to avoid flooding. A knockout drops your loot in place." },
      { p: "Collect loot and carry it through the active escape gate. Watch the gate timer as the active exit rotates. The highest total across three rounds wins. A tie for first adds one 90-second round with fresh loot. If the top score is still tied, the match is a draw." },
      { h: "Chaos Lab" },
      { p: "Four teams of two play up to three 90-second rounds. Each round has two mutators, such as low gravity, a slippery floor, or double knockback. Water, gas and snow are milder than in Last Stand and intensify after 45 seconds. Watch the screen edges." },
      { p: "Knocked-out players sit out the round. Teams are ranked by how long they survive. The lowest-ranked team is eliminated after each of the first two rounds. The final two teams play for the win. Check the HUD at the start of each round for the active mutators." },
    ],
  },
  {
    id: "start", title: "Starting a match",
    blocks: [
      { p: "From the main screen choose Play to go through four steps. You can go back at any time." },
      { steps: ["Choose a mode and format. In Last Stand, 1vs3 means playing solo against three opponents.", "Choose your animal. Every animal has its own stats and passive.", "Enter a name and pick the outfit, name frame and effect you have unlocked.", "Create a new room or join an existing one."] },
      { h: "The lobby" },
      { ul: ["The host picks the map, day or night, match length and whether bots fill empty slots.", "Everyone picks a team and presses Ready. The host presses Start once everyone is ready.", "Rooms can have a password or be public. Find Room lists the open rooms.", "Rematches use the selected map."] },
    ],
  },
  {
    id: "controls", title: "Controls",
    blocks: [
      { h: "Keyboard and mouse" },
      { rows: [
        [key("keyboard_w", 26) + key("keyboard_a", 26) + key("keyboard_s", 26) + key("keyboard_d", 26), "Move"],
        [key("mouse_move", 26), "Look around"],
        [key("keyboard_space", 26), "Jump. Press again in the air for a double jump on animals that have it."],
        [key("keyboard_shift", 26), "Run. Uses stamina."],
        [key("mouse_left", 26) + key("keyboard_j", 26), "Punch"],
        [key("mouse_right", 26) + key("keyboard_k", 26), "Grab players, pass treasure and hang from ledges"],
        [key("keyboard_ctrl", 26) + key("keyboard_c", 26), "Dive forward"],
        [key("keyboard_e", 26), "Sell treasure or steal from a vault"],
        [kc("G") + kc("Middle mouse"), "Ping for your teammates"],
        [kc("Q"), "Hold to open the quick chat wheel, press 1 to 8 to send"],
        [kc("V"), "Hold to open the emote bar"],
        [kc("Enter"), "Open chat"],
        [kc("O"), "In match settings"],
        [kc("M"), "Mute or unmute"],
      ] },
      { h: "Touch screens" },
      { ul: ["Use the stick on the left to move.", "Swipe on the right half of the screen to turn the camera.", "The buttons on the right are Jump, Punch, Grab, Dive and Sell or Steal. There are also Ping, Quick chat, Emote and Chat buttons.", "In Settings you can make the Grab button a toggle: tap once to hold, tap again to release."] },
      { h: "Gamepad" },
      { p: "Standard gamepads are supported. Use the left stick to move and the right stick to look. The face buttons match Jump, Punch, Grab and Dive." },
    ],
  },
  {
    id: "treasure", title: "Treasure and vaults",
    blocks: [
      { p: "Treasure is the main objective. A plane drops chests onto the map starting at fifteen seconds and then every minute and a half. Up to three chests can be on the map at once. A warning marker shows before a chest lands." },
      { h: "Picking up and carrying" },
      { ul: ["Walk up to a chest to pick it up. Whoever just dropped a chest cannot pick it up again for one second.", "While carrying a chest you run slower and jump lower. You also cannot hang from ledges.", "A chest left on the ground for thirty seconds with nobody touching it is moved to a new spot.", "While carrying a chest, press Grab whenever a teammate is within twelve metres in any direction to pass it to them. Passing is a good way to escape a chaser. Heavy chests cannot be passed."] },
      { h: "Selling treasure" },
      { steps: ["Carry the chest into the sell circle around your own vault.", "Just stand in the circle; no key is needed. The progress bar fills by itself in about three seconds (enemies must daze, grab, or knock you out of the circle to interrupt).", "Every teammate standing in the circle speeds this up by fifteen percent, up to two teammates.", "When the sale finishes your team scores one point. The first team to three points wins."] },
      { p: "If you are knocked off the chest halfway or leave the circle, the percentage already sold is kept. If another team picks the chest up, the progress is reset." },
      { h: "Stealing from vaults" },
      { ul: ["Go to another team's vault and hold the Sell key for about five seconds to steal one treasure.", "A vault that was just robbed is protected for sixty seconds, and a team can be robbed at most four times.", "The thief is marked for a few seconds, so run fast or have a teammate block the way.", "The Vault Lock augment makes your team's vault harder to crack."] },
      { h: "How a match ends" },
      { ul: ["The match ends the moment a team sells its third treasure.", "When time runs out the team with more points wins. If a sale is in progress the match is extended by up to thirty seconds.", "If points are tied, a ninety second sudden death starts. The first team to sell the next treasure wins."] },
    ],
  },
  {
    id: "combat", title: "Combat",
    blocks: [
      { h: "Punching" },
      { p: "A punch pushes the target away in the direction you face. There is a short cooldown between punches. Heavy animals push harder and are harder to push." },
      { h: "Daze" },
      { p: "A player who takes enough punch force within two seconds is dazed. A dazed player cannot move and drops most of what they carry. Further punches during a daze send the target much farther." },
      { h: "Grab and throw" },
      { p: "Hold Grab to seize a nearby opponent. You can hold for up to three seconds and then throw them. Throwing someone off the edge of the map is the fastest way to remove them." },
      { h: "Dive" },
      { p: "Dive forward to close distance quickly or ram an opponent. The cooldown is a little over a second." },
      { h: "Stamina" },
      { p: "Running and grabbing use stamina. When it runs out you cannot run or grab until it recovers. Standing still recovers it fastest." },
      { h: "Falling off the map" },
      { p: "Falling into water or a pit removes you for a few seconds and makes you drop all treasure you carry. You respawn after about five seconds, and any weapon you held is taken away." },
    ],
  },
  {
    id: "ledge", title: "Ledge climbing",
    blocks: [
      { p: "When you are falling next to a platform you can catch its top edge instead of dropping." },
      { steps: ["Jump or fall toward the platform so your hands are level with the top edge, while facing it.", "Hold Grab. Your animal catches the edge and hangs in place.", "Press Jump to climb onto the platform, or release Grab to drop."] },
      { ul: ["You can hang for up to three seconds and it uses stamina.", "You cannot hang while carrying treasure.", "Getting punched or grabbed makes you fall off the ledge.", "After letting go you must wait half a second before hanging again."] },
      { tip: "Defensive tip: stand near the edge of a high platform and hit players trying to climb up. They have to let go to defend themselves." },
    ],
  },
  {
    id: "animals", title: "The animals",
    blocks: [
      { p: "There are more than twenty animals. Each belongs to a role, has its own mass, speed, jump, grip and stamina, and a unique passive." },
      { rows: [
        ["Tank", "Heavy and hard to push. Great for guarding a vault and blocking paths. Examples: Bear, Lion, Elephant."],
        ["Thief", "Fast and light. Good at stealing and escaping. Examples: Cat, Fox, Raccoon."],
        ["Runner", "Very fast with good jumps. Great at carrying chests home. Examples: Rabbit, Dog, Zebra."],
        ["Bruiser", "A balance of power and speed. Examples: Pig, Bull, Bulldog."],
        ["Grappler", "Holds longer and throws farther. Example: Tiger."],
        ["Support", "Helps teammates recover and takes hits well. Examples: Panda, Sheep."],
      ], head: ["Role", "Strengths"] },
      { h: "A few passives" },
      { ul: ["Bear: ten percent stronger punches while standing still.", "Cat: twenty percent faster vault stealing.", "Rabbit: double jump.", "Fox: stealing from a vault does not mark you.", "Panda: teammates within eight metres recover from daze faster.", "Tiger: fifty percent longer grabs and longer throws."] },
      { tip: "On the animal selection screen you can rotate and inspect each model before choosing." },
    ],
  },
  {
    id: "weapons", title: "Fun weapons",
    blocks: [
      { p: "In Classic, weapon crates start dropping at 18 seconds, then every 22 seconds, with up to three on the map at once. Each crate grants a random weapon. Weapons are used with the Punch button. Every swing uses up one charge, even when it misses. The baseball bat winds up for about a third of a second before it lands." },
      { rows: [
        ["Dried fish", "Three punches that hit about sixty percent harder."],
        ["Bat", "Three swings that launch twice as far, but the swing is a little slower."],
        ["Frying pan", "For fifteen seconds it blocks one punch from the front and counters with a short daze."],
        ["Water balloon", "Two of them. Thrown in an arc up to eight metres, it bursts and dazes everyone within two metres."],
      ], head: ["Weapon", "Effect"] },
    ],
  },
  {
    id: "special", title: "Special chests and bounty",
    blocks: [
      { h: "Cursed chest" },
      { p: "From minute four some chests that drop are cursed. You see a purple glow when you get close. Selling a cursed chest gives no points and instead blasts everyone around the vault with a daze of about a second and a half. Use it to trap rivals who crowd around your vault." },
      { h: "Heavy chest" },
      { p: "When the Heavy Chests augment is picked, treasure is very heavy. Carrying one alone makes you twenty percent slower and selling takes one and a half times as long. With a teammate standing close to help carry there is no penalty." },
      { h: "Bounty" },
      { p: "When a team leads the second team by at least two points, whoever carries that team's chest gets a bounty and a crown above their head. The team that takes them down, including by knocking them off the map right after a hit, gets a weapon crate dropped on the spot. For the first five seconds only that team can pick it up. The bounty has a thirty second cooldown." },
    ],
  },
  {
    id: "augments", title: "50 Augments (3-Card Vote)",
    blocks: [
      { p: "Round 1 opens at match start with 3 Map Augments. After every non-winning treasure sale, the match freezes for up to 20s to vote on 3 cards of the same tier (Silver / Gold / Diamond), up to 9 rounds total." },
      { rows: [
        ["10 Map Augments", "Mutate the entire arena: low gravity, sandstorm, collapsing bridges, weapon crate rain, heavy chests…"],
        ["15 Silver Augments", "Core team boosts: speed, jump height, stamina, faster respawn…"],
        ["15 Gold Augments", "Tactical upgrades: stealth raid, stun shield, x-ray carrier vision…"],
        ["10 Diamond Augments", "Game-changing powers: mega punch, giant mode, decoy clone…"],
      ], head: ["Tier", "Effect"] },
      { tip: "Tied votes break fairly at random (or favor the trailing team when scores differ)." },
    ],
  },
  {
    id: "solana_loot", title: "Inventory, Crates & Solana Market",
    blocks: [
      { p: "Every match win drops 1 of 10 random Crates into the winning team's Inventory across 5 rarities (Common to Legendary). Each crate contains its own exclusive 15-item pool — 150 unique items total (130 3D models + 20 flagship NFTs)." },
      { h: "Keys, CS:GO Unbox & Lucky Wheel" },
      { ul: ["Open crates with a matching-tier Key (buy with Devnet SOL or earn free from Daily/Weekly Quests).", "Inspect any crate's 15-item pool before opening.", "Crates also drop Lucky Wheel Spin Tickets for extra chances at rare NFTs, high-tier Keys, Void Crates, or bonus Coins."] },
      { h: "Mint NFT & P2P Reselling / Auctions" },
      { ul: ["All 150 exclusive items can be equipped and minted on-chain as Solana Metaplex Core NFTs.", "List items in the Solana Market for Fixed-Price Buy Now or timed P2P Auctions.", "Every rarity enforces a Base Min Floor Price (0.004 to 0.150 SOL) with a 5% market fee (95% to seller)."] },
    ],
  },
  {
    id: "stream_donate", title: "Stream, Free Chaos & Donate",
    blocks: [
      { p: "Spectators can watch any live match and actively shape the show — from free Fan Point chaos actions to on-chain Solana Devnet donations. Every crowd effect is 100% symmetric and fun, with zero Pay-to-Win." },
      { h: "Spectator Cameras & OBS Overlay" },
      { ul: [
        "3 camera modes: Follow (track a player), Free (fly around with WASD, Q/E down/up, Shift for speed), and Director (auto-follows treasure and the hottest fights).",
        "Press Tab or ← / → to cycle between players quickly.",
        "3-second broadcast delay prevents stream-sniping live positions.",
        "Built-in OBS Overlay (/overlay.html) displays live scores, Hype Bar, and chaos alerts directly on your stream.",
      ] },
      { h: "Cheer, Fan Points, Hype Bar & Predictions" },
      { ul: [
        "Fan Points: every spectator starts with 120 Fan Points and earns +12/min passively while watching actively.",
        "Cheer: root for a team with confetti for +2 Hype and +3 Fan Points (3s cooldown, up to 20 per match).",
        "Hype Bar: reaching 100% automatically triggers a random Chaos Event (up to 6 per match, 35s minimum gap, paused in the final 30s).",
        "Predictions (Pari-mutuel): stake 10 / 50 / 100 / 500 Fan Points on the match winner, next treasure sold, or vault raid. Winners split the pool proportionally; one-sided pools are automatically refunded.",
      ] },
      { h: "Free Chaos (No Donation Required)" },
      { p: "Any spectator — even without a wallet — can open ⚡ Chaos to turn the arena upside down using free cooldowns or Fan Points:" },
      { rows: [
        ["Hype Boost (Free)", "Adds +14 Hype immediately to speed up the next crowd event (15s cooldown)."],
        ["Drop Weapon (35 Fan)", "Air-drops a bonus melee weapon crate into the arena + adds +8 Hype (20s cooldown)."],
        ["Call Event (60 Fan)", "Pick and trigger 1 of 10 Chaos Events immediately (25s cooldown)."],
        ["Combo ×2 (100 Fan)", "Triggers 2 random Chaos Events at once + shows an arena Alert Banner (25s cooldown)."],
      ], head: ["Free Chaos Action", "Effect"] },
      { h: "Solana Devnet Donate (4 Packs & Host Split)" },
      { p: "Spectators with a connected Solana Devnet wallet can donate with a custom message (up to 48 characters) to display a Livestream Alert Banner and trigger instant arena effects (Solana Blinks supported). Revenue automatically splits between the room Host (default 70%, configurable in lobby) and the treasury." },
      { rows: [
        ["Fireworks (0.001 SOL)", "Arena-wide fireworks + Livestream Alert Banner with your message (+10 Hype)."],
        ["Call Chaos (0.005 SOL)", "Pick and trigger 1 of 10 Chaos Events immediately (+30 Hype, 25s cooldown)."],
        ["Bounty Crown (0.010 SOL)", "Places a decorative bounty crown on a leading team's player (+20 Hype)."],
        ["Combo Roulette (0.020 SOL)", "Spins 2 random Chaos Events simultaneously + fireworks + Alert Banner (+60 Hype, 25s cooldown)."],
      ], head: ["Donate Pack", "Effect"] },
      { h: "All 10 Chaos Events (Free Chaos & Donate)" },
      { rows: [
        ["Giant Heads (45s)", "Inflates every animal's head ×1.8 for pure comedy."],
        ["Low Gravity (30s)", "Moon-style super jumps and floaty air battles."],
        ["Foam Gun Drop (30s)", "Drops 4 foam blasters — headshots stun instantly."],
        ["Ice Floor (25s)", "Turns the entire arena floor into slippery ice."],
        ["Mega Knockback (20s)", "All punches and tackles launch ×1.8 farther."],
        ["Turbo Rush (20s)", "Everyone moves at ×1.55 speed across the map."],
        ["Bouncy Quake (20s)", "Continuous ground tremors bounce players and chests."],
        ["Whirlwind Gust (35s)", "Shifting strong winds shove everyone across the arena."],
        ["Mystery Fog (35s)", "Thick fog blankets the arena and cuts visibility."],
        ["Treasure Rush (2s)", "Immediately drops the next Treasure Chest with golden coin rain."],
      ], head: ["Event", "Arena Effect"] },
      { tip: "To keep matches 100% fair, active players in the match cannot donate to their own match, and every Chaos Event affects all teams equally." },
    ],
  },
  {
    id: "team", title: "Teamwork",
    blocks: [
      { h: "Pings" },
      { p: "Aim at a spot and press G or the middle mouse button to mark it for your team. A ping lasts six seconds and only your teammates see it. The types are Go, Danger, Need help and Treasure here." },
      { h: "Quick chat" },
      { p: "Hold Q to open a wheel of eight common phrases: I guard the vault, Let's raid, Treasure on the left, Treasure on the right, Need backup, Fall back, Regroup and Thanks. Everyone reads the phrase in their own language, so your team can talk even without a shared language." },
      { h: "Emotes and chat" },
      { p: "Hold V to pick an emote or press Enter to type a message. More emotes unlock as you play and complete challenges." },
    ],
  },
  {
    id: "party", title: "Party mode",
    blocks: [
      { p: "Party is a multi round mode for bigger rooms. The host turns it on in the lobby." },
      { ul: ["There are three rounds of three minutes each, with ten seconds of rest between rounds.", "After rounds one and two the team with the fewest points is eliminated. Its players become spectators.", "All three rounds use the selected map.", "The team that wins the final round is the Party champion."] },
    ],
  },
  {
    id: "maps", title: "Maps",
    blocks: [
      { p: "Each map has its own layout, hazards and mechanics. The host selects one map in the lobby." },
      { p: "The game builds no fence around the edge of the maps. Open edges drop you off, while other edges are blocked by scenery such as trees, walls or vehicles. Every map is different, so look before you run to the rim." },
      { rows: [
        ["Sunset Harbor", "A harbor with docks and water all around."],
        ["Conveyor Factory", "Conveyor belts push players in different directions."],
        ["Fairy-tale Town", "A town full of rooftops and stairs."],
        ["Foam Range", "A training ground with cover and foam guns."],
        ["Survival Forest", "A dense forest with trees as obstacles."],
        ["Moon Base", "Low gravity and many jump pads."],
        ["Pirate Isle", "Islands linked by wooden planks."],
        ["Freight Yard", "A rail yard with train cars and tracks."],
        ["Sky Bank", "Floating platforms in the sky."],
        ["Suburb", "Houses with yards and fences."],
        ["Giant Toy Room", "A room filled with oversized toys."],
      ], head: ["Map", "Feature"] },
      { h: "Custom maps" },
      { p: "In the lobby the host can open Custom Map to design a map. You only draw one quarter of the map and the game mirrors it into four symmetric corners for the four teams." },
      { ul: ["Click empty space to place a new block, click a block to select it and drag to move it.", "Adjust the width, depth and height of the selected block. There are five kinds: platform, wall, block, crate and stairs.", "The Check button tells you whether the map is valid. Vaults and spawn points must not be over a pit or blocked, and all vaults must be reachable from each other.", "Maps can be saved to and loaded from a file, and shared to the community library for others to like and play."] },
    ],
  },
  {
    id: "replay", title: "Replay and killcam",
    blocks: [
      { h: "Killcam" },
      { p: "When you fall off the map the game replays the last four seconds from the point of view of whoever pushed you. You can turn this off in Settings under Display." },
      { h: "Match replay" },
      { p: "After each match the end screen has a replay button. Replays are kept for forty eight hours." },
      { ul: ["Pause, scrub along the timeline and change speed from one quarter to four times.", "Highlights such as steals, sales, bounties and falls are marked so you can jump to them.", "Switch View moves the camera to another player. The Tab key does the same.", "Free Camera lets you fly around the map with W, A, S and D, lower with Q and rise with E. Hold Shift to fly faster.", "Record Clip saves ten seconds of video to a file you can share."] },
    ],
  },
  {
    id: "progress", title: "Challenges and rewards",
    blocks: [
      { p: "The Challenges screen has three parts." },
      { rows: [
        ["Daily challenges", "New tasks every day, for example sell a number of chests or win a match."],
        ["Weekly challenges", "Bigger tasks that refresh every week."],
        ["Beast album", "Separate stats for each animal: matches, wins, chests sold and takedowns."],
      ], head: ["Section", "Content"] },
      { p: "Completing challenges unlocks the Challenger name frame at five challenges and the Challenge Master frame at twenty. Progress is saved to your wallet if connected, or on your device if not." },
      { h: "Unlocking cosmetics" },
      { ul: ["Some name frames, effects and emotes unlock when you reach a certain number of matches, wins or chests sold.", "Some rare items can be bought in the Shop with SOL on the Devnet test network."] },
    ],
  },
  {
    id: "shop", title: "Shop and Solana wallet",
    blocks: [
      { p: "The shop sells outfits, name frames, trail effects and emotes. They are purely cosmetic and never affect power in a match." },
      { ul: ["Connect a Solana wallet on the main screen to keep items and progress tied to your wallet.", "Purchases currently run on the Devnet test network, so no real money is used.", "Every item can be previewed on your animal before buying.", "The server verifies each transaction before an item is granted."] },
    ],
  },
  {
    id: "settings", title: "Settings",
    blocks: [
      { rows: [
        ["Audio", "Adjust master volume, music and sound effects. Ambient wind, rolling waves, rain, thunder, boat wakes and adaptive weather music are synthesized in real time via Web Audio API."],
        ["Graphics", "Choose quality, resolution, shadows, Gerstner rolling ocean waves (with crest foam and V-shaped boat wakes), dynamic storm clouds/lightning/slanted rain, and the optional Painterly (Kuwahara + canvas grain) filter (off by default for max FPS). A cool down mode is available for phones."],
        ["Controls", "Mouse sensitivity, invert vertical axis, tap to hold Grab on touch screens, and the key list."],
        ["Display", "Show FPS and network ping, show teammate pings, show bounty crowns, toggle Killcam and the Ping and Quick chat buttons on touch screens."],
      ], head: ["Tab", "What it does"] },
      { p: "You can also open Settings during a match with the O key or the button in the corner. The language button sits next to the Settings button on the main screen and supports Vietnamese, English, Chinese, Japanese and Korean." },
      { tip: "If your device runs hot or the frame rate drops, turn on the cool down mode or lower quality to Medium." },
    ],
  },
  {
    id: "tips", title: "Tips",
    blocks: [
      { ul: [
        "Do not carry a chest alone when enemies are near. Passing it to a nearby teammate is better.",
        "Watch the sell progress. The percentage sold is kept, so sometimes it is smart to retreat and come back to finish.",
        "Knocking a chest carrier off near the edge of the map is the fastest way to turn a fight around.",
        "A cursed chest is a weapon, not a reward. Sell it when rivals stand around the vault.",
        "The leading team gets a bounty. Protect your own chest carrier.",
        "Use pings and quick chat to call out chests and danger. You do not need a shared language.",
        "Learn ledge hanging. It saves you from falls and surprises opponents on high platforms.",
        "Watch the replay after a match to see why you lost and what your opponent did.",
      ] },
    ],
  },
];

const UI = {
  vi: { back: "Quay lại", title: "Sách hướng dẫn" }, en: { back: "Back", title: "Game guide" },
  zh: { back: "返回", title: "游戏指南" }, ja: { back: "戻る", title: "ゲームガイド" }, ko: { back: "뒤로", title: "게임 가이드" },
} as const;

function render(ch: Chapter): string {
  const body = ch.blocks.map((b) => {
    if ("p" in b) return `<p>${b.p}</p>`;
    if ("h" in b) return `<h3>${b.h}</h3>`;
    if ("ul" in b) return `<ul>${b.ul.map((x) => `<li>${x}</li>`).join("")}</ul>`;
    if ("steps" in b) return `<ol>${b.steps.map((x) => `<li>${x}</li>`).join("")}</ol>`;
    if ("tip" in b) return `<div class="gtip">${icon("info", 20)}<span>${b.tip}</span></div>`;
    const head = b.head ? `<thead><tr><th>${b.head[0]}</th><th>${b.head[1]}</th></tr></thead>` : "";
    return `<table class="gtab">${head}<tbody>${b.rows.map(([a, c]) => `<tr><td>${a}</td><td>${c}</td></tr>`).join("")}</tbody></table>`;
  }).join("");
  return `<article id="g-${ch.id}"><h2>${icon(CH_ICON[ch.id] ?? "info", 26)}<span>${ch.title}</span></h2>${body}</article>`;
}

export function mountGuide() {
  const settingsScr = document.getElementById("settings");
  if (!settingsScr || document.getElementById("guide")) return;
  const sec = document.createElement("section");
  sec.id = "guide"; sec.className = "screen scr-flow hidden"; sec.setAttribute("data-no-i18n", "");
  settingsScr.after(sec);
  let cur = 0;
  const data = () => ({ vi: VI, en: EN, zh: ZH, ja: JA, ko: KO })[getLang()];
  const paint = () => {
    const L = UI[getLang()], d = data();
    sec.innerHTML = `<div class="flow wide guide">
      <header class="flow-head guide-head">
        <button class="back" data-back data-icon="back" data-icon-size="18">${L.back}</button>
        <div class="flow-title center-title">${L.title}</div>
        <div class="head-spacer"></div>
      </header>
      <div class="guide-grid">
        <nav class="guide-nav">${d.map((c, i) => `<button data-i="${i}" class="${i === cur ? "on" : ""}">${icon(CH_ICON[c.id] ?? "info", 16)}<span>${c.title}</span></button>`).join("")}</nav>
        <div class="guide-body" id="guideBody">${d.map(render).join("")}</div>
      </div></div>`;
    const body = sec.querySelector<HTMLElement>("#guideBody")!;
    sec.querySelectorAll<HTMLButtonElement>(".guide-nav button").forEach((b) => b.onclick = () => {
      cur = Number(b.dataset.i);
      sec.querySelectorAll(".guide-nav button").forEach((x, i) => x.classList.toggle("on", i === cur));
      body.querySelector<HTMLElement>(`#g-${d[cur].id}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    // chương đang đọc sáng lên theo vị trí cuộn
    body.onscroll = () => {
      const top = body.getBoundingClientRect().top + 40;
      let idx = 0;
      d.forEach((c, i) => { const el = body.querySelector<HTMLElement>(`#g-${c.id}`); if (el && el.getBoundingClientRect().top <= top) idx = i; });
      if (idx !== cur) { cur = idx; sec.querySelectorAll(".guide-nav button").forEach((x, i) => x.classList.toggle("on", i === cur)); }
    };
    hydrateIcons(sec);
  };
  paint();
  document.addEventListener("bb:lang", paint);

  // Nút sách hướng dẫn đã gắn trực tiếp trên Top Bar của Home Hub ([data-go=guide])
  if (!document.querySelector("#title [data-go=guide]")) {
    const wrap = document.createElement("div"); wrap.id = "bookBox"; wrap.setAttribute("data-no-i18n", "");
    const btn = document.createElement("button"); btn.id = "bookBtn"; btn.type = "button"; btn.innerHTML = icon("book", 24);
    const setTip = () => { btn.title = UI[getLang()].title; btn.setAttribute("aria-label", btn.title); };
    setTip(); document.addEventListener("bb:lang", setTip);
    btn.onclick = (e) => { e.stopPropagation(); go("guide"); };
    wrap.append(btn); document.body.append(wrap);
    const place = () => {
      const t = document.getElementById("title"), ex = document.querySelector<HTMLElement>("#titleMenu [data-go=exit]");
      const on = !!t && !t.classList.contains("hidden") && !!ex && ex.offsetParent !== null;
      wrap.style.display = on ? "" : "none";
      if (!on) return;
      const r = ex!.getBoundingClientRect();
      wrap.style.cssText = `left:${r.right + 8}px;top:${r.top}px`; btn.style.cssText = `width:${r.height}px;height:${r.height}px`;
    };
    onTitleLayout(place);
  }
}
