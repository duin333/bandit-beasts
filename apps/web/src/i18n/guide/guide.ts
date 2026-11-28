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
  intro: "info", start: "play", controls: "gamepad", treasure: "coin", combat: "fist", ledge: "ed-under", animals: "user", weapons: "star",
  special: "warn", augments: "diamond", solana_loot: "chest", team: "users", party: "trophy", maps: "map", replay: "ed-film", progress: "target", shop: "wallet", settings: "gear", tips: "check",
};


const VI: Chapter[] = [
  {
    id: "intro", title: "Giới thiệu",
    blocks: [
      { p: "Bandit Beasts là game hành động nhiều người chơi, nơi các loài thú đối đầu để giành Kho Báu từ trên trời rơi xuống. Có hai đội trong 4v4 và bốn đội trong Duo. Mỗi đội có một két riêng đặt ở góc bản đồ." },
      { p: "Đội đầu tiên bán thành công ba Kho Báu sẽ giành chiến thắng. Bạn có thể nhặt Kho Báu, mang về két của mình để bán, cướp Kho Báu từ két đối thủ, hoặc đấm và tóm đối thủ để họ đánh rơi những gì đang ôm." },
      { h: "Hai chế độ chơi" },
      { rows: [["4v4", "Hai đội, bốn người mỗi đội."], ["Duo", "Mỗi đội hai người. Trận kéo dài mười phút."]], head: ["Chế độ", "Mô tả"] },
      { tip: "Mọi tính toán vật lý và luật chơi đều do máy chủ quyết định, nên không ai gian lận được bằng cách sửa dữ liệu trên máy mình." },
    ],
  },
  {
    id: "start", title: "Vào trận",
    blocks: [
      { p: "Từ màn hình chính, chọn Vào chơi để đi qua bốn bước. Bạn có thể quay lại bất cứ lúc nào." },
      { steps: ["Chọn chế độ 4v4 hoặc Duo.", "Chọn loài thú bạn muốn dùng. Mỗi loài có chỉ số và nội tại riêng.", "Đặt tên nhân vật và chọn trang phục, khung tên, hiệu ứng đã mở khoá.", "Tạo phòng mới hoặc vào phòng có sẵn."] },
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
      { p: "Kho Báu là mục tiêu chính của trận. Tại mỗi thời điểm chỉ có đúng 1 rương thả dù trên sân cho tới khi được bán xong (chỉ cướp két địch mới có thể tạo rương thứ 2 cùng lúc)." },
      { h: "Nhặt và mang" },
      { ul: ["Đi lại gần rương để nhặt. Người vừa làm rơi rương không thể nhặt lại trong một giây.", "Khi ôm rương, bạn chạy chậm hơn và nhảy thấp hơn. Bạn cũng không thể bám mép.", "Rương nằm trên đất quá ba mươi giây mà không ai chạm vào sẽ được thả lại ở một vị trí mới.", "Khi đang ôm rương, hãy quay mặt về một đồng đội đứng phía trước trong khoảng tám mét rồi nhấn Tóm để chuyền rương cho họ. Chuyền rương giúp thoát khỏi kẻ đang đuổi. Rương nặng không chuyền được."] },
      { h: "Bán Kho Báu" },
      { steps: ["Mang rương về vòng bán quanh két của đội mình.", "Chỉ cần đứng trong vòng, không cần bấm phím nào. Thanh tiến độ tự chạy trong khoảng mười giây. Nếu có địch đứng trong vòng thì việc bán bị dừng lại.", "Mỗi đồng đội đứng trong vòng làm quá trình nhanh thêm mười lăm phần trăm, tối đa hai người.", "Bán xong thì đội được một điểm. Đội đủ ba điểm đầu tiên thắng trận."] },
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
      { p: "Thùng vũ khí rơi đều đặn trên sân (từ giây 18, mỗi 22 giây, tối đa 3 thùng cùng lúc). Nhặt thùng để nhận ngẫu nhiên 1 trong 8 vũ khí cận chiến/ném có model 3D riêng trên tay:" },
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
        ["Âm thanh", "Chỉnh âm lượng tổng, nhạc nền và âm hiệu."],
        ["Đồ hoạ", "Chọn mức chất lượng, độ phân giải, bóng đổ, nước biển và các hiệu ứng hình ảnh. Có chế độ chống nóng máy cho điện thoại."],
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
      { p: "Bandit Beasts is a multiplayer action game where animals fight over treasure dropped from the sky. There are two teams in 4v4 and four in Duo. Each team has its own vault in a corner of the map." },
      { p: "The first team to sell three treasures wins. Pick up treasure, carry it to your vault and sell it, steal treasure from other vaults, or punch and grab rivals so they drop what they carry." },
      { h: "Two game modes" },
      { rows: [["4v4", "Two teams of four players."], ["Duo", "Two players per team. A match lasts ten minutes."]], head: ["Mode", "Description"] },
      { tip: "All physics and rules are decided by the server, so nobody can cheat by editing data on their own machine." },
    ],
  },
  {
    id: "start", title: "Starting a match",
    blocks: [
      { p: "From the main screen choose Play to go through four steps. You can go back at any time." },
      { steps: ["Choose 4v4 or Duo.", "Choose your animal. Every animal has its own stats and passive.", "Enter a name and pick the outfit, name frame and effect you have unlocked.", "Create a new room or join an existing one."] },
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
      { ul: ["Walk up to a chest to pick it up. Whoever just dropped a chest cannot pick it up again for one second.", "While carrying a chest you run slower and jump lower. You also cannot hang from ledges.", "A chest left on the ground for thirty seconds with nobody touching it is moved to a new spot.", "While carrying a chest, face a teammate standing in front of you within about eight metres and press Grab to pass it to them. Passing is a good way to escape a chaser. Heavy chests cannot be passed."] },
      { h: "Selling treasure" },
      { steps: ["Carry the chest into the sell circle around your own vault.", "Just stand in the circle; no key is needed. The progress bar fills by itself in about ten seconds. If an enemy stands in the circle, the sale pauses.", "Every teammate standing in the circle speeds this up by fifteen percent, up to two teammates.", "When the sale finishes your team scores one point. The first team to three points wins."] },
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
      { p: "Weapon crates appear on the map, first at ninety seconds and then every seventy-five seconds. Pick one up to get one of four items at random. Weapons are used with the Punch button. Every swing uses up one charge, even when it misses. The baseball bat winds up for about a third of a second before it lands." },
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
        ["Audio", "Adjust master volume, music and sound effects."],
        ["Graphics", "Choose quality, resolution, shadows, water and visual effects. A cool down mode is available for phones."],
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
