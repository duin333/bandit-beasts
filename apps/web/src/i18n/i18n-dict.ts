// Từ điển giao diện: khoá = câu tiếng Việt gốc (đúng như trong code/HTML); cột: en | zh | ja | ko.
// Thêm chuỗi mới: thêm một dòng "vi | en | zh | ja | ko". Chuỗi không có trong từ điển giữ nguyên tiếng Việt.
export const RAW = `
BẠN | YOU | 你 | あなた | 나
LOẠI | OUT | 淘汰 | 脱落 | 탈락
Đã loại | Out | 已淘汰 | 脱落 | 탈락
Đang theo dõi | Following | 正在观战 | 観戦中 | 관전 중
Chờ vòng tiếp theo | Waiting for the next round | 等待下一轮 | 次のラウンドを待機中 | 다음 라운드 대기 중
Dẫn đầu | Leading | 领先 | リード | 선두
Chọn 1/3 lõi | Pick one of three | 三选一 | 3つから選択 | 셋 중 하나 선택
Đập tay | High five | 击掌 | ハイタッチ | 하이파이브
Ăn mừng | Celebrate | 庆祝 | お祝い | 축하
Chụp kỷ niệm | Take photo | 拍照 | 記念撮影 | 사진 찍기
Bảng xếp hạng | Standings | 排名 | 順位 | 순위
Trận | Match | 比赛 | 試合 | 경기
Mẹo | Tip | 提示 | ヒント | 팁
Máy chủ · Đang khởi động | Server · Starting | 服务器 · 启动中 | サーバー · 起動中 | 서버 · 시작 중
Máy chủ · Đã kết nối | Server · Connected | 服务器 · 已连接 | サーバー · 接続済み | 서버 · 연결됨
Đội thú đang lao về Két Kho Báu | The beasts are racing to the vault | 萌兽正在冲向宝库 | 動物たちが宝庫へ急行中 | 동물들이 금고로 달려갑니다
Đứng gần mép bục cao đánh địch đang leo lên — họ sẽ phải thả tay chống đỡ! | Hit a climbing opponent from the ledge to break their grip! | 从平台边缘攻击正在攀爬的对手，让他们松手！ | 段差の端から登ってくる相手を攻撃して手を離させよう！ | 가장자리에서 올라오는 상대를 공격해 손을 놓게 하세요!
Đang nạp đấu trường & mô hình thú… | Loading arena and beasts… | 正在加载竞技场和动物… | ステージと動物を読み込み中… | 경기장 및 동물 불러오는 중…
Đang khởi động | Warming up | 热身中 | ウォームアップ中 | 준비 운동 중
Nhặt | Pick up | 拾取 | 拾う | 줍기
Đánh | Attack | 攻击 | 攻撃 | 공격
WASD Chạy · Space Nhảy · Click Đấm · E Nhặt | WASD Move · Space Jump · Click Punch · E Pick up | WASD 移动 · 空格 跳跃 · 点击 出拳 · E 拾取 | WASD 移動 · Space ジャンプ · クリック パンチ · E 拾う | WASD 이동 · Space 점프 · 클릭 펀치 · E 줍기
chế độ chơi | game modes | 游戏模式 | ゲームモード | 게임 모드
Bước 2 · Chọn đội hình và tạo phòng | Step 2 · Pick teams and create a room | 第 2 步 · 设置队伍并创建房间 | 手順 2 · チームを選んでルームを作成 | 2단계 · 팀 구성 및 방 만들기
Vào phòng ngay | Join now | 立即加入 | 今すぐ参加 | 바로 입장
Xem trực tiếp | Watch live | 观看直播 | ライブ観戦 | 실시간 관전
Mẹo: Bạn có thể dán nhanh mã 6 ký tự từ khay nhớ tạm. | Tip: Paste the 6-character code from your clipboard. | 提示：可粘贴剪贴板中的 6 位房间码。 | ヒント：6 文字のコードを貼り付けられます。 | 팁: 클립보드에서 6자리 코드를 붙여넣으세요.
Tự cập nhật mỗi 3 giây | Refreshes every 3 seconds | 每 3 秒刷新 | 3 秒ごとに更新 | 3초마다 갱신
Chưa tìm thấy phòng phù hợp? Tạo phòng mới và mời bạn bè bằng mã 6 ký tự! | No suitable room? Create one and invite friends with a 6-character code! | 没有合适的房间？创建房间，用 6 位代码邀请好友！ | ルームが見つからない？新しく作って 6 文字のコードで友達を招待しよう！ | 원하는 방이 없나요? 방을 만들고 6자리 코드로 친구를 초대하세요!
Tạo phòng mới | New room | 新建房间 | 新規ルーム | 새 방 만들기
Cài đặt trận đấu | Match settings | 比赛设置 | 試合設定 | 경기 설정
Tự động thêm Bot | Auto-fill with bots | 自动添加机器人 | ボットを自動追加 | 봇 자동 추가
Tự lấp các ô trống để bắt đầu ngay | Fill empty slots to start right away | 填满空位即可开局 | 空き枠を埋めて今すぐ開始 | 빈자리를 채워 바로 시작
Chế độ Ban đêm | Night mode | 夜间模式 | 夜間モード | 야간 모드
Đấu trường ban đêm kèm hiệu ứng đèn | Night arena with lighting effects | 带灯光效果的夜间竞技场 | 照明付きの夜のアリーナ | 조명 효과가 있는 야간 경기장
Có Bot | With bots | 有机器人 | ボットあり | 봇 포함
Đang chờ sẵn sàng… | Waiting for ready… | 等待准备… | 準備待ち… | 준비 대기 중…
Bình chọn bản đồ yêu thích — trận đấu bắt đầu ngay khi mọi người bầu xong hoặc hết giờ. | Pick a map. The match starts when everyone votes or time runs out. | 选择地图。全员投票或倒计时结束后开局。 | マップを選択。全員の投票完了か時間切れで試合開始。 | 맵을 선택하세요. 모두 투표하거나 시간이 끝나면 경기가 시작됩니다.
đã bầu | voted | 已投票 | 投票済み | 투표 완료
Trò chuyện phòng chờ | Lobby chat | 大厅聊天 | ロビーチャット | 대기실 채팅
Tóm tắt | Summary | 概览 | 概要 | 요약
Phòng đang mở | Open rooms | 开放房间 | 募集中 | 열린 방
Bình chọn bản đồ | Map vote | 地图投票 | マップ投票 | 맵 투표
Kho báu | Treasure | 宝藏 | 宝物 | 보물
Sinh tồn | Survival | 生存 | サバイバル | 생존
Đấu đội | Team play | 团队战 | チーム戦 | 팀전
Cướp kho báu | Heist | 夺宝 | 宝物争奪 | 보물 쟁탈
Hỗn loạn | Chaos | 混战 | カオス | 혼돈
sao | stars | 星 | つ星 | 별
điểm | points | 分 | ポイント | 점
Cuộn xuống xem thêm | Scroll down for more | 下滑查看更多 | 下にスクロール | 아래로 스크롤
Cuộn lên | Scroll up | 向上滚动 | 上にスクロール | 위로 스크롤
Mẹo: Hoàn thành Thử thách Ngày & Tuần để nhận Chìa khóa miễn phí, hoặc mua nhanh bằng SOL. | Tip: Earn free keys from daily and weekly challenges or buy them with SOL. | 提示：完成每日和每周挑战以免费获得钥匙，或用 SOL 购买。 | ヒント：デイリー・週間挑戦で鍵を獲得するか、SOL で購入できます。 | 팁: 일일 및 주간 도전으로 열쇠를 얻거나 SOL로 구매하세요.
bậc độ hiếm | rarity tiers | 种稀有度 | 段階のレア度 | 등급
Mở Rương kho báu hoặc quay Vòng quay may mắn để sưu tầm {count} vật phẩm độc quyền. | Open treasure chests or spin the Lucky Wheel to collect {count} exclusive items. | 开宝箱或转动幸运转盘，收集 {count} 件专属物品。 | 宝箱やルーレットで限定アイテムを{count}種類集めよう。 | 보물 상자나 행운의 룰렛으로 한정 아이템 {count}종을 모으세요.
Phần thưởng nổi bật | Featured rewards | 精选奖励 | 注目の報酬 | 주요 보상
ô thưởng | prizes | 个奖格 | 枠 | 보상 칸
Tỷ lệ gốc | Base odds | 基础概率 | 基本確率 | 기본 확률
Dùng 1 Vé quay / lượt · Nhận Vé khi mở Rương kho báu | 1 ticket per spin · Find tickets in treasure chests | 每次消耗1张抽奖券 · 开宝箱可得 | 1回につきチケット1枚 · 宝箱から入手 | 1회당 티켓 1장 · 보물 상자에서 획득
Kệ trưng bày | Display shelf | 展示架 | 展示棚 | 진열대
Bấm ô trống để ghim danh hiệu | Tap an empty slot to pin a title | 点击空位固定称号 | 空き枠を押して称号を固定 | 빈칸을 눌러 칭호 고정
Bấm để gỡ | Tap to remove | 点击移除 | 押して外す | 눌러서 해제
Đã ghim · Bấm gỡ | Pinned · Tap to unpin | 已固定 · 点击取消 | 固定中 · 押して解除 | 고정됨 · 눌러서 해제
Ghim danh hiệu | Pin title | 固定称号 | 称号を固定 | 칭호 고정
Ô trống | Empty slot | 空位 | 空き枠 | 빈칸
Mở thêm danh hiệu | Unlock more titles | 解锁更多称号 | 称号をもっと解放 | 칭호 더 잠금 해제
Đã gộp vật phẩm & rương từ phiên xem vào ví! | Items and crates from your viewing session have been merged into your wallet! | 观看期间的物品和宝箱已合并到你的钱包！ | 視聴セッションのアイテムとクレートをウォレットに統合しました！ | 시청 세션의 아이템과 상자가 지갑에 통합되었습니다!
Vào chơi | Play | 开始游戏 | プレイ | 플레이
Chưa đăng ký Creator | Creator registration required | 请先注册创作者 | クリエイター登録が必要です | 크리에이터 등록이 필요합니다
Mã Creator cần 3–16 ký tự A-Z, 0-9 hoặc _ | Creator codes need 3–16 letters A–Z, digits or underscores | 创作者代码须由 3–16 个英文字母、数字或下划线组成 | クリエイターコードは英数字またはアンダースコアで3～16文字です | 크리에이터 코드는 영문 대문자, 숫자, 밑줄로 3~16자여야 합니다
Mã Creator đã được dùng | That Creator code is already taken | 此创作者代码已被使用 | このクリエイターコードは使用されています | 이미 사용 중인 크리에이터 코드입니다
Không thể đổi mã Creator đã đăng ký | A registered Creator code cannot be changed | 已注册的创作者代码无法更改 | 登録済みのクリエイターコードは変更できません | 등록한 크리에이터 코드는 변경할 수 없습니다
Hãy kết nối ví (SIWS) trước khi rút SOL | Sign in with your wallet (SIWS) before withdrawing SOL | 提取 SOL 前请使用钱包登录（SIWS） | SOLを引き出す前にウォレットでログインしてください（SIWS） | SOL을 출금하기 전에 지갑으로 로그인하세요(SIWS)
Mã giới thiệu không hợp lệ hoặc là mã của bạn | This referral code is invalid or belongs to you | 推荐码无效或属于您本人 | 紹介コードが無効か、ご自身のコードです | 추천 코드가 잘못되었거나 본인의 코드입니다
Chỉ chủ phòng được chỉnh chính sách stream | Only the room host can change stream policies | 只有房主可以修改直播策略 | 配信ポリシーを変更できるのはルーム主催者だけです | 방장만 방송 정책을 변경할 수 있습니다
Chính sách không hợp lệ | Invalid policy | 策略无效 | 無効なポリシーです | 유효하지 않은 정책입니다
Đã đồng bộ giao dịch Chợ Solana! | Solana Market transaction synced! | Solana 市场交易已同步！ | Solanaマーケットの取引を同期しました！ | Solana 마켓 거래를 동기화했습니다!
Thiếu chữ ký giao dịch Solana (txSig) | Missing Solana transaction signature (txSig) | 缺少 Solana 交易签名（txSig） | Solanaのトランザクション署名（txSig）がありません | Solana 거래 서명(txSig)이 없습니다
Đã hủy tin rao trên Chợ Solana! | Solana Market listing cancelled! | 已取消 Solana 市场挂单！ | Solanaマーケットの出品を取り消しました！ | Solana 마켓 등록을 취소했습니다!
Món đồ đã được người khác mua | Someone else already bought this item | 该物品已被他人购买 | このアイテムは他の人が購入しました | 다른 사람이 이미 이 아이템을 구매했습니다
Hãy kết nối ví Solana để gửi hoặc quản lý Offer | Connect a Solana wallet to make or manage offers | 请连接 Solana 钱包以提交或管理报价 | オファーを作成・管理するにはSolanaウォレットを接続してください | 제안을 보내거나 관리하려면 Solana 지갑을 연결하세요
Đã gửi Offer lên Chợ Solana! | Offer submitted to the Solana Market! | 报价已提交至 Solana 市场！ | Solanaマーケットにオファーを送信しました！ | Solana 마켓에 제안을 보냈습니다!
Đã chấp nhận Offer và chuyển giao vật phẩm! | Offer accepted and item transferred! | 已接受报价并转移物品！ | オファーを承認し、アイテムを移転しました！ | 제안을 수락하고 아이템을 이전했습니다!
Đã hủy Offer và hoàn SOL ký quỹ! | Offer cancelled and escrowed SOL refunded! | 已取消报价并退回托管的 SOL！ | オファーを取り消し、預託SOLを返金しました！ | 제안을 취소하고 예치된 SOL을 반환했습니다!
Chế độ thử Kho đồ chưa được bật trên server | Inventory testing is disabled on this server | 此服务器未启用库存测试模式 | このサーバーではインベントリのテストモードが無効です | 이 서버에서 인벤토리 테스트 모드가 비활성화되어 있습니다
Alert tối thiểu (USD) | Minimum alert amount (USD) | 最低提醒金额 (USD) | 最小アラート額 (USD) | 최소 알림 금액 (USD)
Ẩn / hiện · H | Toggle visibility · H | 显示/隐藏 · H | 表示切替 · H | 표시 전환 · H
Animation | Animation | 动画 | アニメーション | 애니메이션
Áp | Apply | 应用 | 適用 | 적용
Áp dụng | Apply | 应用 | 適用 | 적용
Bản gốc (khung dây) | Original (wireframe) | 原始（线框） | オリジナル（ワイヤーフレーム） | 원본 (와이어프레임)
ZoozDays | ZoozDays | ZoozDays | ZoozDays | ZoozDays
ZoozDays cần JavaScript và WebGL để chơi. | ZoozDays requires JavaScript and WebGL. | ZoozDays 需要 JavaScript 和 WebGL 才能游玩。 | ZoozDaysのプレイにはJavaScriptとWebGLが必要です。 | ZoozDays는 JavaScript와 WebGL이 필요합니다.
Bỏ | Remove | 移除 | 削除 | 제거
Bỏ chọn | Deselect | 取消选择 | 選択解除 | 선택 해제
Bộ phận (chọn để dời / xoay) | Part (select to move or rotate) | 部件（选择以移动/旋转） | パーツ（選択して移動・回転） | 부위 (선택하여 이동/회전)
Bộ phận đang chọn | Selected part | 当前部件 | 選択中のパーツ | 선택한 부위
Bộ phận này chưa chỉnh gì (đang mặc định) nên không có gì để sao chép | This part still has its default settings. | 该部件仍为默认设置，无可复制内容。 | このパーツは初期設定のままです。 | 이 부위는 기본 설정 상태입니다.
Bộ phận này không có bên đối diện | This part has no opposite side. | 该部件没有对称侧。 | このパーツには反対側がありません。 | 이 부위는 반대쪽이 없습니다.
Bỏ vật cầm | Remove held prop | 移除手持道具 | 持ち物を外す | 장착 소품 제거
Bởi | By | 作者 | 作成者 | 작성자
Bơm Hype miễn phí | Boost Hype for free | 免费充能热度 | 無料Hypeブースト | 무료 열기 부스트
Bot | Bot | 机器人 | ボット | 봇
Bước 0.25m / 15° | Step 0.25 m / 15° | 步进 0.25m / 15° | ステップ 0.25m / 15° | 단위 0.25m / 15°
Camera menu | Menu camera | 菜单镜头 | メニューカメラ | 메뉴 카메라
Cần kết nối ví Solana! | Connect your Solana wallet first. | 请先连接 Solana 钱包。 | 先にSolanaウォレットを接続してください。 | 먼저 Solana 지갑을 연결하세요.
Cấp | Level | 等级 | レベル | 레벨
Chấp nhận | Accept | 接受 | 承認 | 수락
Chép link | Copy link | 复制链接 | リンクをコピー | 링크 복사
Chép link OBS | Copy OBS link | 复制 OBS 链接 | OBSリンクをコピー | OBS 링크 복사
Chỉnh | Edit | 编辑 | 編集 | 편집
Chỉnh riêng clip đang chọn / chỉnh chung mọi clip của thú | Edit the selected clip or all clips for this beast | 编辑所选片段或该动物的全部片段 | 選択クリップまたは全クリップを編集 | 선택한 클립 또는 모든 클립 편집
Chọn đáp án · 10 Điểm Fan | Choose an answer · 10 Fan Points | 选择答案 · 10 粉丝积分 | 回答を選択・10ファンPt | 답 선택 · 10 팬 포인트
Chọn một vật (bấm trong cảnh hoặc danh sách) để chỉnh. | Select a prop in the scene or list to edit it. | 在场景或列表中选择一个道具进行编辑。 | シーンまたは一覧から小道具を選択して編集。 | 장면이나 목록에서 소품을 선택해 편집하세요.
Chọn nhanh phím 7 · 8 · 9 | Quick select with 7, 8 or 9 | 按 7 · 8 · 9 快速选择 | 7・8・9キーで素早く選択 | 7·8·9 키로 빠른 선택
Chọn sự kiện rồi bấm | Select an event, then press | 选择事件后点击 | イベントを選んで押す | 이벤트 선택 후 누르기
Chọn tất cả | Select all | 全选 | すべて選択 | 모두 선택
Chưa chọn bộ phận | No part selected | 未选择部件 | パーツ未選択 | 부위 미선택
Chưa chọn clip | No clip selected | 未选择片段 | クリップ未選択 | 클립 미선택
Chưa chọn thú nào | No beast selected | 未选择动物 | 動物未選択 | 동물 미선택
Chưa có đề nghị (Offer) nào | No offers yet | 暂无报价 | オファーはありません | 제안이 없습니다
Chưa có giao dịch hoàn tất nào | No completed trades yet | 暂无已完成交易 | 完了した取引はありません | 완료된 거래가 없습니다
Chưa đủ dữ liệu biểu đồ | Not enough data for a chart | 图表数据不足 | チャート用データが不足しています | 차트 데이터가 부족합니다
Chuột phải: xoay · giữa: kéo · lăn: zoom · trái: chọn. | Right: orbit · middle: pan · wheel: zoom · left: select. | 右键旋转 · 中键平移 · 滚轮缩放 · 左键选择。 | 右：回転・中：移動・ホイール：ズーム・左：選択。 | 우클릭: 회전 · 휠클릭: 이동 · 스크롤: 확대 · 좌클릭: 선택.
Clip này chưa chỉnh gì nên không có gì để sao chép | This clip has no edits to copy. | 该片段未修改，无可复制内容。 | このクリップにコピーする編集はありません。 | 이 클립에는 복사할 편집 내용이 없습니다.
Công cụ (W / E / R) | Tools (W / E / R) | 工具 (W / E / R) | ツール (W / E / R) | 도구 (W / E / R)
Creator & doanh thu | Creator & earnings | 创作者与收益 | クリエイター＆収益 | 크리에이터 및 수익
Ctrl+Z/Y hoàn tác · Ctrl+D nhân đôi · Del xóa · F: nhìn vật đang chọn. | Ctrl+Z/Y: undo/redo · Ctrl+D: duplicate · Del: delete · F: frame selection. | Ctrl+Z/Y 撤销/重做 · Ctrl+D 复制 · Del 删除 · F 聚焦。 | Ctrl+Z/Y 元に戻す/やり直し・Ctrl+D 複製・Del 削除・F フォーカス。 | Ctrl+Z/Y 실행 취소/다시 실행 · Ctrl+D 복제 · Del 삭제 · F 포커스.
Cục bộ / toàn cục · Q | Local / world space · Q | 局部/全局 · Q | ローカル/ワールド · Q | 로컬/월드 · Q
Cùng chơi với streamer | Play along with the streamer | 与主播一起玩 | 配信者と一緒に遊ぶ | 스트리머와 함께 플레이
Đã đặt lại bộ phận | Part reset | 已重置部件 | パーツをリセット | 부위 초기화됨
Đã đặt lại cả thú | Beast reset | 已重置动物 | 動物をリセット | 동물 초기화됨
Đã hoàn tác/làm lại chỉnh animation | Animation edit undone or redone | 已撤销/重做动画编辑 | アニメーション編集を戻す/やり直す | 애니메이션 편집 실행 취소/다시 실행됨
Đã kết nối | Connected | 已连接 | 接続済み | 연결됨
Đã lấy góc camera hiện tại | Current camera angle saved | 已保存当前镜头角度 | 現在のカメラ角度を保存 | 현재 카메라 각도 저장됨
Đã lưu (rig.json + anim.json) — tải lại game để thấy | Saved rig.json and anim.json. Reload the game to see the changes. | 已保存 rig.json 与 anim.json，刷新游戏查看。 | rig.jsonとanim.jsonを保存しました。再読み込みして確認。 | rig.json 및 anim.json 저장됨. 게임을 새로고침하세요.
Đã lưu apps/web/public/assets/menu.json — build lại (npm run build) để bản chạy thật nhận thay đổi | Saved apps/web/public/assets/menu.json. Run npm run build to ship the changes. | 已保存 menu.json，请运行 npm run build 生效。 | menu.jsonを保存しました。npm run buildで反映されます。 | menu.json 저장됨. npm run build로 반영하세요.
Đang chấp nhận Offer trên Solana Devnet… | Accepting the offer on Solana Devnet… | 正在 Solana Devnet 接受报价… | Solana Devnetでオファーを承認中… | Solana Devnet에서 제안 수락 중…
Đang chờ tương tác | Waiting for interactions | 等待互动中 | 連携待機中 | 상호작용 대기 중
Đang chọn | Selected | 已选择 | 選択中 | 선택됨
Đang gửi giao dịch rút SOL lên Solana… | Submitting the SOL withdrawal to Solana… | 正在提交 SOL 提现至 Solana… | SolanaへSOL出金を送信中… | Solana로 SOL 출금 전송 중…
Đang kết nối… | Connecting… | 正在连接… | 接続中… | 연결 중…
Đang kết nối lại… | Reconnecting… | 正在重新连接… | 再接続中… | 다시 연결 중…
Đang ký lệnh đấu giá trên Solana Devnet… | Signing the auction on Solana Devnet… | 正在 Solana Devnet 签署出价… | Solana Devnetで入札に署名中… | Solana Devnet에서 경매 입찰 서명 중…
Đăng ký mã | Register code | 注册代码 | コード登録 | 코드 등록
Đang ký Offer trên Solana Devnet… | Signing the offer on Solana Devnet… | 正在 Solana Devnet 签署报价… | Solana Devnetでオファーに署名中… | Solana Devnet에서 제안 서명 중…
Đặt lại bộ phận | Reset part | 重置部件 | パーツをリセット | 부위 초기화
Đặt lại cả thú | Reset beast | 重置动物 | 動物をリセット | 동물 초기화
Đặt lại nền menu về mặc định? (chưa ghi file cho tới khi bấm Lưu) | Reset the menu scene to its defaults? Changes are written when you save. | 重置菜单背景为默认？（点击保存后生效） | メニュー背景を初期状態に戻しますか？（保存で反映） | 메뉴 배경을 기본값으로 초기화할까요? (저장 시 반영)
Đề nghị | Offer | 报价 | オファー | 제안
Đề nghị (Offers) | Offers | 报价 | オファー | 제안
Đều | Uniform | 均匀 | 均等 | 균일
Devnet | Devnet | Devnet | Devnet | Devnet
Di chuyển · G | Move · G | 移动 · G | 移動 · G | 이동 · G
Điểm khớp | Joint | 关节点 | 関節 | 관절
Điều phối stream | Stream controls | 直播控制 | 配信制御 | 방송 제어
Độ dày | Thickness | 厚度 | 厚み | 두께
Độ lệch cộng thêm lên tư thế/animation đang chạy. | Offset added to the current pose or animation. | 叠加到当前姿态/动画的偏移值。 | 現在のポーズ・アニメへの加算オフセット。 | 현재 포즈/애니메이션에 더해지는 오프셋.
Đọc hướng dẫn chơi và luật tranh kho báu. | Read the game guide and treasure rules. | 查看玩法指南与夺宝规则。 | 遊び方と宝物争奪ルールを読む。 | 게임 가이드와 보물 규칙 읽기.
Dời | Move | 移动 | 移動 | 이동
Đối xứng trái / phải | Mirror left and right | 左右对称 | 左右対称 | 좌우 대칭
Donate & Streamer | Donations & streaming | 打赏与直播 | ドネート＆配信 | 후원 및 스트리밍
Donate SOL · Devnet | Donate SOL · Devnet | SOL 打赏 · Devnet | SOLドネート・Devnet | SOL 후원 · Devnet
Đóng · Esc | Close · Esc | 关闭 · Esc | 閉じる · Esc | 닫기 · Esc
Fan | Fan | 粉丝 | ファン | 팬
Giá Offer không hợp lệ | Invalid offer price | 报价无效 | オファー価格が無効です | 유효하지 않은 제안 가격
Giờ | Time | 时间 | 時刻 | 시간
Giọng đọc OBS | OBS voice | OBS 语音 | OBS読み上げ | OBS 음성
Giữ hàng đợi | Pause queue | 暂停队列 | キュー一時停止 | 대기열 일시정지
Gói tương tác | Interaction pack | 互动礼包 | 連携パック | 상호작용 팩
Gửi lời cổ vũ | Send a cheer | 发送助威 | 応援を送る | 응원 보내기
Hãy kết nối ví Solana để gửi Offer! | Connect your Solana wallet to make an offer. | 请连接 Solana 钱包发送报价。 | オファーを送るにはSolanaウォレットを接続してください。 | 제안을 보내려면 Solana 지갑을 연결하세요.
Hiện xương | Show skeleton | 显示骨骼 | ボーン表示 | 뼈대 표시
Hoàn tác · Ctrl+Z | Undo · Ctrl+Z | 撤销 · Ctrl+Z | 元に戻す · Ctrl+Z | 실행 취소 · Ctrl+Z
Hoàn tác (Ctrl+Z) | Undo (Ctrl+Z) | 撤销 (Ctrl+Z) | 元に戻す (Ctrl+Z) | 실행 취소 (Ctrl+Z)
Hồi | Heal | 恢复 | 回復 | 회복
Host | Host | 房主 | ホスト | 방장
Huy hiệu NFT | NFT badge | NFT 徽章 | NFTバッジ | NFT 배지
Hủy Offer | Cancel offer | 取消报价 | オファー取消 | 제안 취소
Hype | Hype | 热度 | Hype | 열기
Hype để thả rương | Hype required for a drop | 空投所需热度 | ドロップ必要Hype | 상자 투하 필요 열기
kéo chuột xoay, lăn chuột zoom | Drag to orbit, scroll to zoom | 拖动旋转，滚轮缩放 | ドラッグで回転・ホイールでズーム | 드래그 회전, 스크롤 확대
Kết nối | Connect | 连接 | 接続 | 연결
Kết nối ví để đăng ký Creator | Connect a wallet to register as a Creator | 连接钱包注册创作者 | ウォレット接続でクリエイター登録 | 지갑 연결하여 크리에이터 등록
khán giả | spectators | 观众 | 観客 | 관전자
Kho Báu · cướp · hạ gục | Treasure · raids · knockouts | 宝藏 · 抢夺 · 击倒 | 宝物・強奪・KO | 보물 · 약탈 · 처치
Không còn bước nào | No steps remaining | 已无剩余步骤 | 残りのステップはありません | 남은 단계 없음
Không đọc được danh sách model (cần chạy bằng vite dev) | Could not load the model list. Run the Vite dev server. | 无法读取模型列表（需运行 vite dev）。 | モデル一覧を読み込めません（vite devが必要）。 | 모델 목록을 불러올 수 없습니다 (vite dev 필요).
Không ghi được file (không chạy dev server?) → đã tải về rig.json, hãy chép vào public/assets/animals/ | Could not save directly. Copy the downloaded rig.json into public/assets/animals/. | 无法直接保存，请将下载的 rig.json 复制到 public/assets/animals/。 | 直接保存できませんでした。rig.jsonをpublic/assets/animals/へコピーしてください。 | 직접 저장할 수 없어 rig.json을 다운로드했습니다. public/assets/animals/로 복사하세요.
Khung | Frame | 边框 | フレーム | 프레임
Khung dây | Wireframe | 线框 | ワイヤーフレーム | 와이어프레임
Kích hoạt ngay sự kiện bạn chọn bên dưới | Trigger the event you select below | 立即触发下方所选事件 | 下で選んだイベントを即時発動 | 아래 선택한 이벤트 즉시 발동
Kick | Kick | 踢出 | キック | 강퇴
Lắc nhẹ | Slight sway | 轻微摆动 | 軽く揺れる | 살짝 흔들림
Làm lại · Ctrl+Y | Redo · Ctrl+Y | 重做 · Ctrl+Y | やり直し · Ctrl+Y | 다시 실행 · Ctrl+Y
Làm lại (Ctrl+Y) | Redo (Ctrl+Y) | 重做 (Ctrl+Y) | やり直し (Ctrl+Y) | 다시 실행 (Ctrl+Y)
Làm mờ bộ phận khác | Dim other parts | 淡化其他部件 | 他パーツを暗くする | 다른 부위 흐리게
Làm mới | Refresh | 刷新 | 更新 | 새로고침
Làm mới doanh thu | Refresh earnings | 刷新收益 | 収益を更新 | 수익 새로고침
Lật | Flip | 翻转 | 反転 | 뒤집기
Lật theo X | Flip X | 沿 X 翻转 | X軸反転 | X축 반전
Lật theo Y | Flip Y | 沿 Y 翻转 | Y軸反転 | Y축 반전
Lật theo Z | Flip Z | 沿 Z 翻转 | Z軸反転 | Z축 반전
Lấy góc này | Use this angle | 使用此角度 | この角度を使う | 이 각도 사용
Lịch sử giá | Price history | 价格历史 | 価格履歴 | 가격 기록
Giá sàn | Floor price | 底价 | フロア価格 | 최저가
Bán gần nhất | Latest sale | 最近成交 | 直近取引 | 최근 거래
Biểu đồ giá giao dịch | Trade price chart | 成交价格图表 | 取引価格チャート | 거래 가격 차트
Mở giao dịch trên Solana Explorer | Open transaction in Solana Explorer | 在 Solana Explorer 查看交易 | Solana Explorerで取引を開く | Solana Explorer에서 거래 보기
Link giới thiệu | Referral link | 推荐链接 | 紹介リンク | 추천 링크
Link OBS riêng tư · giữ kín khóa | Private OBS link · keep the key secret | 私密 OBS 链接 · 请保管密钥 | 非公開OBSリンク・キー秘匿 | 비공개 OBS 링크 · 키 보안 유지
Link overlay OBS | OBS overlay link | OBS 覆盖层链接 | OBSオーバーレイURL | OBS 오버레이 링크
Loài | Species | 物种 | 種族 | 종족
Loại | Type | 类型 | 種類 | 유형
Lời nhắn | Message | 留言 | メッセージ | 메시지
Lưới | Grid | 网格 | グリッド | 그리드
Lưu | Save | 保存 | 保存 | 저장
Lưu ngưỡng | Save thresholds | 保存阈值 | しきい値を保存 | 임계값 저장
Lưu vào game · Ctrl+S | Save to game · Ctrl+S | 保存到游戏 · Ctrl+S | ゲームに保存 · Ctrl+S | 게임에 저장 · Ctrl+S
Mã Creator · 3–16 ký tự A–Z, 0–9, _ | Creator code · 3–16 characters: A–Z, 0–9, _ | 创作者代码 · 3–16 位 A–Z, 0–9, _ | クリエイターコード・3〜16文字 | 크리에이터 코드 · 3~16자
Mã phòng | Room code | 房间代码 | ルームコード | 방 코드
Mã QR mở trang cổ vũ trên điện thoại | QR code opens the Phone Remote | 扫码在手机上打开助威页 | QRコードでスマホ応援ページを開く | QR 코드로 모바일 응원 페이지 열기
Mất kết nối, đang thử lại… | Disconnected. Reconnecting… | 连接断开，正在重连… | 切断されました。再接続中… | 연결 끊김, 재연결 중…
Mất kết nối; đang thử lại… | Disconnected. Trying again… | 连接断开，正在重试… | 切断されました。再試行中… | 연결 끊김, 다시 시도 중…
Mint | Mint | 铸造 | ミント | 민팅
Mint NFT | Mint NFT | 铸造 NFT | NFTミント | NFT 민팅
Mở trang cổ vũ | Open Phone Remote | 打开手机助威页 | スマホ応援を開く | 모바일 응원 열기
Model | Model | 模型 | モデル | 모델
Model đang nạp… | Loading model… | 模型加载中… | モデル読み込み中… | 모델 로딩 중…
Nhân đôi | Duplicate | 复制 | 複製 | 복제
Nhận rương | Claim crate | 领取宝箱 | クレートを受け取る | 상자 받기
Nhập mã phòng để cổ vũ | Enter a room code to cheer | 输入房间代码助威 | ルームコードを入力して応援 | 응원할 방 코드 입력
Nhập mật khẩu… | Enter password… | 输入密码… | パスワードを入力… | 비밀번호 입력…
Nhìn gần bộ phận · F | Frame part · F | 聚焦部件 · F | パーツにフォーカス · F | 부위 포커스 · F
Nhìn từ dưới lên (kiểm tra hở lỗ) | View from below (check for gaps) | 仰视（检查缝隙） | 下から見る（隙間確認） | 아래에서 보기 (틈 확인)
Offer | Offer | 报价 | オファー | 제안
Phải | Right | 右 | 右 | 오른쪽
Phải · Numpad 3 | Right · Numpad 3 | 右 · Numpad 3 | 右 · Numpad 3 | 오른쪽 · Numpad 3
Phát / dừng · Space | Play / pause · Space | 播放/暂停 · Space | 再生/一時停止 · Space | 재생/일시정지 · Space
phiếu | votes | 票 | 票 | 표
Phòng của | Room hosted by | 房主 | ホスト | 방장
Quay ngẫu nhiên 2 sự kiện chồng nhau cùng lúc! | Roll two overlapping events at once! | 同时随机触发 2 个叠加事件！ | 2つのイベントを同時ランダム発動！ | 2개 이벤트 동시 랜덤 발동!
Quick chat | Quick chat | 快捷聊天 | クイックチャット | 빠른 채팅
Rút SOL | Withdraw SOL | 提取 SOL | SOL出金 | SOL 출금
Safe Mode 30 giây cuối | Safe Mode for the final 30 seconds | 最后 30 秒安全模式 | 残り30秒セーフモード | 마지막 30초 세이프 모드
Sàn tối thiểu | Minimum floor | 最低底价 | 最低フロア | 최소 하한
Sao chép thông số sang thú khác | Copy settings to another beast | 复制参数到其他动物 | 他動物へ設定をコピー | 다른 동물로 설정 복사
Sao sang bên đối diện | Copy to opposite side | 复制到对称侧 | 反対側へコピー | 반대쪽으로 복사
Sau | Back | 后 | 後ろ | 뒤
Scale | Scale | 缩放 | スケール | 크기
Scale · S | Scale · S | 缩放 · S | スケール · S | 크기 · S
Serial | Serial | 编号 | シリアル | 시리얼
Snap · giữ Ctrl | Snap · hold Ctrl | 吸附 · 按住 Ctrl | スナップ · Ctrl長押し | 스냅 · Ctrl 누르기
Stream Drop | Stream Drop | 直播空投 | ストリームドロップ | 스트림 드롭
Sự kiện được phép chạy | Allowed events | 允许触发的事件 | 許可するイベント | 허용된 이벤트
Sương mù & ánh sáng | Fog & lighting | 雾气与光照 | 霧とライト | 안개 및 조명
Tải rig.json | Download rig.json | 下载 rig.json | rig.jsonをダウンロード | rig.json 다운로드
Tắt giọng đọc | Mute voice | 静音播报 | 音声ミュート | 음성 음소거
Tay cầm | Handheld | 手持 | 手持ち | 휴대용
Test animation · T | Test animation · T | 测试动画 · T | アニメテスト · T | 애니메이션 테스트 · T
Test Bits | Test Bits | 测试 Bits | Bitsテスト | Bits 테스트
Test Drop | Test Drop | 测试空投 | ドロップテスト | 드롭 테스트
Test Gift | Test Gift | 测试礼物 | ギフトテスト | 선물 테스트
Thả ngay 1 thùng vũ khí xuống giữa sân | Drop a weapon crate in the middle of the arena | 立即在赛场中央空投武器箱 | フィールド中央に武器クレート投下 | 경기장 중앙에 무기 상자 투하
Thắng trận nhận | Match reward | 对局奖励 | 試合報酬 | 경기 보상
Thêm | Add | 添加 | 追加 | 추가
Thêm key tại thời điểm đang xem (giữ giá trị hiện tại) | Add a key at the playhead using the current value | 在当前时间点添加关键帧 | 再生位置にキーを追加 | 현재 위치에 키 추가
Thêm model (kéo vào cảnh) | Add model (drag into the scene) | 添加模型（拖入场景） | モデル追加（ドラッグ配置） | 모델 추가 (장면으로 드래그)
Thiếu ?code=…&key=… | Missing ?code=…&key=… | 缺少 ?code=…&key=… | ?code=…&key=… が不足しています | ?code=…&key=… 누락
thú | beasts | 只动物 | 体 | 마리
Thú này chưa chỉnh animation nên không có gì để sao chép | This beast has no animation edits to copy. | 该动物无动画编辑可复制。 | この動物にコピーするアニメ編集はありません。 | 이 동물에는 복사할 애니메이션 편집이 없습니다.
Thú này chưa có bản gắn xương | This beast has no rigged model yet. | 该动物暂无骨骼模型。 | この動物にはリグモデルがありません。 | 이 동물은 아직 리깅 모델이 없습니다.
Tìm model… | Find a model… | 搜索模型… | モデル検索… | 모델 검색…
Tìm tên / #serial… | Search name / #serial… | 搜索名称 / #编号… | 名前・#シリアル検索… | 이름 / #시리얼 검색…
Toàn bộ thú | All beasts | 全部动物 | 全動物 | 모든 동물
Top Fan | Top Fans | 榜首粉丝 | トップファン | 톱 팬
Trái | Left | 左 | 左 | 왼쪽
trận | matches | 场 | 試合 | 판
Trang cổ vũ không tải đấu trường 3D. | Phone Remote runs without the 3D arena. | 手机助威页不加载 3D 赛场。 | スマホ応援ページは3D描画なしで動作します。 | 모바일 응원 페이지는 3D 경기장 없이 실행됩니다.
Trên | Top | 顶 | 上 | 위
Trên · Numpad 7 | Top · Numpad 7 | 顶 · Numpad 7 | 上 · Numpad 7 | 위 · Numpad 7
Trước · Numpad 1 | Front · Numpad 1 | 前 · Numpad 1 | 前 · Numpad 1 | 앞 · Numpad 1
Tư thế mặc định | Default pose | 默认姿态 | 初期ポーズ | 기본 포즈
Ủng hộ bằng SOL | Support with SOL | 使用 SOL 支持 | SOLで応援 | SOL로 후원
Vào game xem Kho đồ | Open your inventory in the game | 进入游戏查看背包 | ゲームでインベントリを開く | 게임에서 인벤토리 열기
Vào xem & nhận | Watch & claim | 观战并领取 | 観戦して受け取る | 관전 및 수령
Vật cầm | Held prop | 手持道具 | 持ち物 | 장착 소품
Vật cầm đang nạp… | Loading held prop… | 手持道具加载中… | 持ち物読み込み中… | 장착 소품 로딩 중…
Vật trong cảnh | Scene props | 场景道具 | シーン内の小道具 | 장면 소품
Về thú | Back to beast | 返回动物 | 動物に戻る | 동물로 돌아가기
Ví | Wallet | 钱包 | ウォレット | 지갑
Vị trí | Position | 位置 | 位置 | 위치
Vote Sự kiện Hỗn loạn! (Phím 7 · 8 · 9) | Vote for a Chaos Event! (Keys 7, 8 or 9) | 投票选择混乱事件！（键 7 · 8 · 9） | カオスイベント投票！（7・8・9キー） | 혼돈 이벤트 투표! (7·8·9 키)
Xem góc lưu | View saved angle | 查看保存角度 | 保存角度を見る | 저장된 각도 보기
Xem trên Solana Explorer | View on Solana Explorer | 在 Solana Explorer 查看 | Solana Explorerで見る | Solana Explorer에서 보기
Xóa | Delete | 删除 | 削除 | 삭제
Xoá key gần thời điểm đang xem | Remove the key nearest the playhead | 删除最近关键帧 | 最寄りのキーを削除 | 가장 가까운 키 삭제
Xoay | Rotate | 旋转 | 回転 | 회전
Xoay · R | Rotate · R | 旋转 · R | 回転 · R | 회전 · R
Xoay (độ) | Rotation (degrees) | 旋转（度） | 回転（度） | 회전 (도)
Xuống đất | Drop to ground | 落至地面 | 地面に落とす | 바닥에 놓기
Súng tên lửa | Rocket Launcher | 火箭发射器 | ロケットランチャー | 로켓 발사기
Bom chuyền tay | Hot Potato | 接力炸弹 | 爆弾リレー | 폭탄 돌리기
Máy thổi gió | Super Blower | 强力吹风机 | スーパーブロワー | 슈퍼 블로어
Chạm hoặc đấm để chuyền bom | Bump or punch to pass the bomb | 碰撞或出拳传递炸弹 | 体当たりかパンチで爆弾を渡す | 부딪치거나 주먹으로 폭탄을 넘기세요
Ngắm xuống để bật lên | Aim down to rocket jump | 向下瞄准可火箭跳 | 下を狙ってロケットジャンプ | 아래를 조준해 로켓 점프
Hướng dẫn | Guide | 指南 | ガイド | 가이드
Tìm phòng | Find room | 查找房间 | ルーム検索 | 방 찾기
Cửa hàng | Shop | 商店 | ショップ | 상점
Cài đặt | Settings | 设置 | 設定 | 설정
Thoát game | Quit | 退出游戏 | ゲーム終了 | 게임 종료
Cảm ơn đã chơi! | Thanks for playing! | 感谢游玩! | プレイありがとう! | 플레이해 주셔서 감사합니다!
Bạn có thể đóng tab này. | You can close this tab. | 你可以关闭此标签页。 | このタブを閉じてOKです。 | 이 탭을 닫아도 됩니다.
Ví Solana | Solana wallet | Solana 钱包 | Solanaウォレット | Solana 지갑
Kết nối ví | Connect wallet | 连接钱包 | ウォレット接続 | 지갑 연결
Nhận SOL devnet | Get devnet SOL | 领取 devnet SOL | devnet SOLを受け取る | devnet SOL 받기
Đang xin SOL devnet… | Requesting devnet SOL… | 正在领取 devnet SOL… | devnet SOLを取得中… | devnet SOL 요청 중…
Đã nhận 1 SOL devnet | Received 1 devnet SOL | 已领取 1 devnet SOL | 1 devnet SOLを受け取りました | 1 devnet SOL 수령 완료
Faucet bận, mở faucet.solana.com | Faucet busy, open faucet.solana.com | 水龙头繁忙,请打开 faucet.solana.com | Faucetが混雑中。faucet.solana.comを開いてください | 파우셋이 혼잡합니다. faucet.solana.com을 여세요
Chưa cài ví Solana (Phantom/Solflare/Backpack) | No Solana wallet installed (Phantom/Solflare/Backpack) | 未安装 Solana 钱包 (Phantom/Solflare/Backpack) | Solanaウォレット未インストール (Phantom/Solflare/Backpack) | Solana 지갑 미설치 (Phantom/Solflare/Backpack)
Quay lại | Back | 返回 | 戻る | 뒤로
Tiếp tục | Continue | 继续 | 続ける | 계속
Bắt đầu | Start | 开始 | スタート | 시작
Huỷ | Cancel | 取消 | キャンセル | 취소
Đồng ý | OK | 确定 | OK | 확인
Skin | Skins | 皮肤 | スキン | 스킨
Emote | Emotes | 表情 | エモート | 이모트
Khung tên | Name frames | 名牌框 | ネームフレーム | 이름 프레임
Hiệu ứng | Effects | 特效 | エフェクト | 효과
Dùng | Equip | 使用 | 装備 | 사용
Đang dùng | Equipped | 使用中 | 装備中 | 사용 중
Đang ký… | Signing… | 签名中… | 署名中… | 서명 중…
Đang mint… | Minting… | 铸造中… | ミント中… | 민팅 중…
Lỗi | Error | 错误 | エラー | 오류
Gốc | Default | 默认 | デフォルト | 기본
Hiếm | Rare | 稀有 | レア | 희귀
Sử thi | Epic | 史诗 | エピック | 영웅
Huyền thoại | Legendary | 传说 | レジェンド | 전설
Hoa Anh Đào | Cherry Blossom | 樱花 | 桜 | 벚꽃
Neon Đêm | Night Neon | 夜霓虹 | ナイトネオン | 나이트 네온
Thiên Hà | Galaxy | 银河 | ギャラクシー | 은하수
Hoàng Kim | Royal Gold | 黄金 | ロイヤルゴールド | 황금
Tên & chế độ | Name & mode | 名称与模式 | 名前とモード | 이름 및 모드
Tên của bạn | Your name | 你的名字 | あなたの名前 | 내 이름
Tên bạn | Your name | 你的名字 | あなたの名前 | 내 이름
Chế độ | Mode | 模式 | モード | 모드
Nội tại | Passive | 被动技能 | パッシブ | 패시브
Hiện bản đồ nhỏ | Show minimap | 显示小地图 | ミニマップを表示 | 미니맵 표시
Bản đồ nhỏ | Minimap | 小地图 | ミニマップ | 미니맵
FPS & Ping | FPS & Ping | 帧率与延迟 | FPS・Ping | FPS·핑
Gửi dữ liệu hiệu năng | Share perf data | 发送性能数据 | 性能データ送信 | 성능 데이터 전송
Ping đồng đội | Team pings | 队友标记 | 味方ピン | 팀 핑
Nút Ping & Chat nhanh | Ping & quick chat | 标记与快捷聊天 | ピン・定型文 | 핑·빠른 채팅
Vương miện thưởng | Bounty crown | 悬赏皇冠 | 賞金クラウン | 현상금 왕관
Killcam khi rơi | Fall killcam | 坠落回放 | 落下キルカム | 낙하 킬캠
Tuỳ chỉnh bố cục nút | Customize touch layout | 自定义按键布局 | タッチ配置を編集 | 터치 배치 편집
Chủ phòng | Host tools | 房主工具 | ホスト機能 | 방장 도구
Huỷ dự đoán | Cancel predictions | 取消预测 | 予測を中止 | 예측 취소
Link OBS | OBS link | OBS 链接 | OBS リンク | OBS 링크
Giảm rung & nháy | Reduce motion | 减少抖动闪烁 | 揺れ・点滅軽減 | 흔들림·깜빡임 줄이기
Ký hiệu đội (mù màu) | Team symbols (colorblind) | 队伍图标（色盲） | チーム記号（色覚） | 팀 기호 (색약)
Chế độ một tay | One-hand mode | 单手模式 | 片手モード | 한 손 모드
Replay ở màn kết thúc · Camera tự do: WASD, Q/E, Shift. | Replay on end screen · Free cam: WASD, Q/E, Shift. | 结算页可看回放 · 自由视角：WASD、Q/E、Shift。 | 結果画面でリプレイ · 自由カメラ: WASD, Q/E, Shift。 | 결과 화면에서 리플레이 · 자유 카메라: WASD, Q/E, Shift.
Tự chỉnh phân giải | Auto resolution | 自动分辨率 | 自動解像度 | 자동 해상도
Hiệu ứng màu | Color grading | 色彩效果 | カラー効果 | 색상 효과
Hạt môi trường | Ambient particles | 环境粒子 | 環境パーティクル | 환경 입자
Chống nóng (30 FPS) | Cool-down (30 FPS) | 防发热 (30 FPS) | 省電力 (30 FPS) | 발열 방지 (30 FPS)
Vùng chết cần | Stick deadzone | 摇杆死区 | スティック死角 | 스틱 데드존
Chạm để giữ Chộp | Tap to hold Grab | 点击保持抓取 | タップで掴み維持 | 탭하여 잡기 유지
Xoay camera: vuốt nửa phải | Camera: swipe right half | 视角：滑动右半屏 | カメラ: 右半分スワイプ | 카메라: 오른쪽 스와이프
Phím tắt (bấm để đổi) | Keybinds (click to change) | 快捷键（点击修改） | キー設定（クリックで変更） | 단축키 (클릭해 변경)
Đặt lại | Reset | 重置 | リセット | 초기화
Tỉ lệ nét khung hình 3D; giảm xuống để tăng FPS | 3D render sharpness; lower to boost FPS | 3D 渲染清晰度；降低可提升帧率 | 3D描画の鮮明さ；下げるとFPS向上 | 3D 렌더링 선명도; 낮추면 FPS 상승
Tự động hạ độ phân giải khi FPS tụt để giữ mượt | Auto-lowers resolution on FPS drops to stay smooth | 帧率下降时自动降分辨率以保持流畅 | FPS低下時に解像度を自動調整して滑らかさを維持 | FPS 저하 시 해상도를 자동 조절해 부드럽게 유지
Độ rộng góc camera; cao hơn thấy rộng xung quanh hơn | Camera field of view; higher shows wider area | 镜头视野宽度；数值越高视野越广 | カメラ視野角；高いほど周囲が広く見える | 카메라 시야각; 높을수록 주변이 넓게 보임
Khoảng cách hiển thị vật thể xa trên bản đồ | Render distance for distant map objects | 地图远景物体的显示距离 | 遠くのマップオブジェクトの描画距離 | 먼 맵 오브젝트의 표시 거리
Ánh sáng viền nổi bật nhân vật trong cảnh | Rim lighting to make beasts pop in scenes | 角色边缘高光，让动物更立体醒目 | キャラを際立たせる輪郭ライト | 캐릭터를 돋보이게 하는 외곽 조명
Nét viền hoạt hình quanh thú và vật thể | Cartoon outlines around beasts and props | 动物与物体的卡通描边效果 | キャラや物のカートゥーン輪郭線 | 캐릭터와 오브젝트의 카툰 외곽선
Hiệu ứng mờ nhẹ khi xoay camera nhanh | Subtle blur when turning camera quickly | 快速转动镜头时的轻微动态模糊 | カメラ急回転時の軽いモーションブラー | 카메라 빠른 회전 시 약한 모션 블러
Quầng sáng rực rỡ ở đèn, kỹ năng và kho báu | Bright glow on lights, skills, and chests | 灯光、技能与宝箱的发光效果 | 光やスキル、宝箱の輝きエフェクト | 조명, 스킬, 보물의 발광 효과
Tăng tương phản màu sắc và làm tối nhẹ góc màn hình | Richer color contrast with subtle edge vignette | 增强色彩对比并轻微压暗画面四角 | 色彩コントラストと四隅の軽いビネット | 색상 대비 강화 및 화면 모서리 비네팅
Bụi bay, đom đóm và hạt không khí theo chủ đề map | Floating dust, fireflies, and map weather particles | 随地图主题飘动的尘埃、萤火虫与粒子 | マップに応じた埃や蛍などの環境粒子 | 맵 테마에 맞춘 먼지·반딧불 등 환경 입자
Mật độ hiệu ứng va chạm, vệt chân và vụ nổ | Density of hit, trail, and explosion particles | 碰撞、足迹与爆炸特效的粒子密度 | ヒット・足跡・爆発のパーティクル量 | 타격·발자국·폭발 파티클 밀도
Giảm đồ họa và khóa 30 FPS giúp máy mát, tiết kiệm pin | Lowers graphics and caps 30 FPS to save battery | 降低画质并锁定 30 帧，减少发热省电 | 低画質＋30FPS固定で発熱・電池消費を抑える | 저화질·30FPS 고정으로 발열과 배터리 절감
Tốc độ xoay camera khi di chuyển chuột | Camera rotation speed when moving mouse | 移动鼠标时的视角旋转速度 | マウス移動時のカメラ回転速度 | 마우스 이동 시 카메라 회전 속도
Tốc độ xoay camera khi vuốt màn hình | Camera rotation speed when swiping screen | 滑动屏幕时的视角旋转速度 | 画面スワイプ時のカメラ回転速度 | 화면 스와이프 시 카메라 회전 속도
Bỏ qua độ lệch nhỏ của cần analog tay cầm | Ignores small analog stick drift on gamepads | 忽略手柄摇杆的轻微漂移 | ゲームパッドのスティックの微細なズレを無視 | 게임패드 스틱의 미세한 쏠림 무시
Đẩy chuột lên để nhìn xuống và ngược lại | Push up to look down and vice versa | 向上推鼠标改为向下看，反之亦然 | 上入力で下を向くように反転 | 위로 밀면 아래를 보도록 반전
Chạm 1 lần để giữ tóm, chạm lại để thả | Tap once to hold grab, tap again to release | 点一下保持抓取，再点一下松开 | 1回タップで掴み維持、再タップで解除 | 한 번 탭해 잡기 유지, 다시 탭해 해제
Hiển thị bản đồ thu nhỏ ở góc dưới phải | Shows the minimap at the bottom-right corner | 在右下角显示小地图 | 右下にミニマップを表示 | 오른쪽 아래에 미니맵 표시
Hiện tốc độ khung hình và độ trễ mạng | Displays live FPS and network latency | 显示实时帧率与网络延迟 | リアルタイムFPSと通信遅延を表示 | 실시간 FPS 및 네트워크 지연 표시
Gửi số liệu FPS ẩn danh sau trận giúp tối ưu game | Sends anonymous FPS stats post-match to improve game | 赛后发送匿名帧率数据帮助优化游戏 | 試合後に匿名FPSデータを送信し最適化に協力 | 경기 후 익명 FPS 데이터를 전송해 최적화에 기여
Hiện điểm đánh dấu chiến thuật của đồng đội | Shows tactical map pings from teammates | 显示队友发出的战术标记 | 味方の戦術ピンを表示 | 팀원의 전술 핑 표시
Hiện vương miện trên đầu người bị treo thưởng | Shows a crown above bountied leading players | 在被悬赏的领先玩家头顶显示皇冠 | 賞金首プレイヤーの頭上に王冠を表示 | 현상금이 걸린 선두 플레이어 머리 위 왕관 표시
Phát lại vài giây cuối khi bạn rơi khỏi bản đồ | Replays the last few seconds when you ring out | 掉出地图时回放最后几秒画面 | 場外落下時に直前の数秒をリプレイ | 맵 밖으로 떨어질 때 직전 몇 초 리플레이
Hiện nút Ping và Chat nhanh trên màn hình cảm ứng | Shows Ping and Quick Chat buttons on touchscreens | 在触屏上显示标记与快捷聊天按钮 | タッチ画面にピン・定型文ボタンを表示 | 터치 화면에 핑·빠른 채팅 버튼 표시
Tắt rung camera và hiệu ứng dừng khung hình khi va chạm | Disables camera shake and hit-stop freeze frames | 关闭镜头抖动与受击顿帧效果 | カメラ揺れとヒットストップを無効化 | 카메라 흔들림 및 히트스톱 효과 끄기
Thêm biểu tượng hình học riêng cho từng màu đội | Adds distinct geometric shapes for each team color | 为每种队伍颜色添加独立几何图标 | 各チームカラーに固有の図形記号を追加 | 각 팀 색상에 고유한 도형 기호 추가
Gom cần gạt và các nút hành động về phía ngón cái phải | Groups stick and action buttons near right thumb | 将摇杆与操作按钮集中到右手拇指侧 | スティックとボタンを右親指側に集約 | 스틱과 액션 버튼을 오른쪽 엄지 쪽으로 모음
Phóng to hoặc thu nhỏ toàn bộ HUD trong trận | Scales the overall in-match HUD size | 放大或缩小对局内整体 HUD 界面 | 試合中のHUD全体のサイズを調整 | 경기 중 전체 HUD 크기 조절
Điều chỉnh kích thước các nút bấm cảm ứng | Adjusts the size of touchscreen buttons | 调整触屏操作按钮的大小 | タッチ操作ボタンのサイズを調整 | 터치 조작 버튼 크기 조절
Độ nhạy vuốt | Swipe sensitivity | 滑动灵敏度 | スワイプ感度 | 스와이프 감도
Vùng chết cần analog | Stick deadzone | 摇杆死区 | スティックのデッドゾーン | 스틱 데드존
Duo 4×2 | Duo 4×2 | 双人 4×2 | デュオ 4×2 | 듀오 4×2
Thú | Animal | 动物 | どうぶつ | 동물
Thú: | Animal: | 动物: | どうぶつ: | 동물:
Bản đồ | Map | 地图 | マップ | 맵
Phòng | Room | 房间 | ルーム | 방
1/4 · Tên & chế độ | 1/4 · Name & mode | 1/4 · 名称与模式 | 1/4 · 名前とモード | 1/4 · 이름 및 모드
2/4 · Thú | 2/4 · Animal | 2/4 · 动物 | 2/4 · どうぶつ | 2/4 · 동물
3/4 · Bản đồ | 3/4 · Map | 3/4 · 地图 | 3/4 · マップ | 3/4 · 맵
4/4 · Phòng | 4/4 · Room | 4/4 · 房间 | 4/4 · ルーム | 4/4 · 방
Tạo phòng | Create Room | 创建房间 | ルーム作成 | 방 만들기
Vào phòng | Join Room | 加入房间 | ルーム参加 | 방 입장
Rời phòng | Leave room | 离开房间 | ルームを出る | 방 나가기
Xem | Watch | 观战 | 観戦 | 관전
Đang xem | Watching | 观战中 | 観戦中 | 관전 중
Nhập mã | Enter code | 输入代码 | コード入力 | 코드 입력
MÃ PHÒNG | ROOM CODE | 房间代码 | ルームコード | 방 코드
Mật khẩu | Password | 密码 | パスワード | 비밀번호
Mật khẩu mới | New password | 新密码 | 新しいパスワード | 새 비밀번호
Đặt mật khẩu (4–20 ký tự) | Set password (4–20 chars) | 设置密码 (4–20 个字符) | パスワード設定 (4〜20文字) | 비밀번호 설정 (4–20자)
Phòng có mật khẩu | Password-protected room | 有密码的房间 | パスワード付きルーム | 비밀번호 방
Phòng private cần mật khẩu 4–20 ký tự | Private rooms need a 4–20 character password | 私人房间需要 4–20 个字符的密码 | プライベートルームには4〜20文字のパスワードが必要です | 비공개 방은 4–20자 비밀번호가 필요합니다
Nhập tên 2–16 ký tự trước khi vào phòng | Enter a 2–16 character name before joining | 加入前请输入 2–16 个字符的名字 | 参加前に2〜16文字の名前を入力してください | 입장 전에 2–16자 이름을 입력하세요
2–16 ký tự | 2–16 characters | 2–16 个字符 | 2〜16文字 | 2–16자
Chưa có phòng | No rooms yet | 暂无房间 | ルームなし | 방이 없습니다
Không có phòng cùng mạng | No rooms on your network | 同网络内没有房间 | 同じネットワークにルームなし | 같은 네트워크에 방 없음
Cùng mạng | Same network | 同一网络 | 同一ネットワーク | 같은 네트워크
Sẵn sàng | Ready | 准备 | 準備完了 | 준비
Huỷ sẵn sàng | Cancel ready | 取消准备 | 準備解除 | 준비 취소
Đã bạn bị chủ phòng mời ra khỏi phòng | You were kicked from the room | 你被房主移出了房间 | ホストにキックされました | 방장에게 강퇴당했습니다
Bạn đã bị chủ phòng mời ra khỏi phòng | You were kicked from the room | 你被房主移出了房间 | ホストにキックされました | 방장에게 강퇴당했습니다
Ngẫu nhiên | Random | 随机 | ランダム | 무작위
Public | Public | 公开 | 公開 | 공개
Private | Private | 私密 | 非公開 | 비공개
Âm thanh | Audio | 音频 | サウンド | 오디오
Đồ hoạ | Graphics | 画面 | グラフィック | 그래픽
Điều khiển | Controls | 控制 | 操作 | 조작
Hiển thị | Display | 显示 | 表示 | 화면 표시
Tổng | Master volume | 总音量 | マスター音量 | 전체 음량
Nhạc | Music | 音乐 | BGM | 배경 음악
Âm hiệu | Effects (SFX) | 音效 (SFX) | 効果音 (SFX) | 효과음 (SFX)
Chất lượng | Quality | 画质 | 画質 | 품질
Thấp (máy yếu/điện thoại) | Low (weak PC/phone) | 低 (低配电脑/手机) | 低 (低スペック/スマホ) | 낮음 (저사양/폰)
Vừa | Medium | 中 | 中 | 중간
Cao | Height | 高 | 高さ | 높이
Độ phân giải động (tự giảm khi tụt FPS) | Dynamic resolution (lowers when FPS drops) | 动态分辨率 (帧数下降时自动降低) | 動的解像度 (FPS低下時に自動で下げる) | 동적 해상도 (FPS 하락 시 자동 감소)
Bóng đổ | Shadows | 阴影 | 影 | 그림자
Hiện FPS, ping, số draw call | Show FPS, ping, draw calls | 显示 FPS、延迟、绘制调用 | FPS・ping・描画コールを表示 | FPS, 핑, 드로우콜 표시
Ngôn ngữ | Language | 语言 | 言語 | 언어
Tắt tiếng | Mute | 静音 | ミュート | 음소거
Bật tiếng | Unmute | 取消静音 | ミュート解除 | 음소거 해제
Gấu | Bear | 熊 | クマ | 곰
Mèo | Cat | 猫 | ネコ | 고양이
Thỏ | Rabbit | 兔子 | ウサギ | 토끼
Heo | Pig | 猪 | ブタ | 돼지
Bò | Bull | 公牛 | 雄牛 | 황소
Cáo | Fox | 狐狸 | キツネ | 여우
Gấu cam | Teddy | 橙熊 | オレンジのクマ | 주황 곰
Cừu | Sheep | 绵羊 | ヒツジ | 양
Gấu mèo | Raccoon | 浣熊 | アライグマ | 너구리
Ngựa vằn | Zebra | 斑马 | シマウマ | 얼룩말
Chó | Dog | 狗 | イヌ | 개
Chó bull | Bulldog | 斗牛犬 | ブルドッグ | 불독
Sư tử | Lion | 狮子 | ライオン | 사자
Bò sữa | Cow | 奶牛 | ウシ | 젖소
Khỉ | Monkey | 猴子 | サル | 원숭이
Nai sừng tấm | Moose | 驼鹿 | ヘラジカ | 무스
Voi | Elephant | 大象 | ゾウ | 코끼리
Koala | Koala | 考拉 | コアラ | 코알라
Kỳ lân | Unicorn | 独角兽 | ユニコーン | 유니콘
Hà mã | Hippo | 河马 | カバ | 하마
Ngựa | Horse | 马 | ウマ | 말
Tê giác | Rhino | 犀牛 | サイ | 코뿔소
Sóc | Squirrel | 松鼠 | リス | 다람쥐
Hươu | Deer | 鹿 | シカ | 사슴
Lừa | Donkey | 驴 | ロバ | 당나귀
Chỉ số riêng (chưa có nội tại) | Own stats (no passive yet) | 专属属性(暂无被动) | 固有ステータス(パッシブなし) | 고유 능력치 (패시브 없음)
Ôm ấm: choáng ngắn hơn 20%, nhận lực đẩy ít hơn 10% | Cuddly: stuns 20% shorter, 10% less knockback | 温暖拥抱:眩晕缩短20%,受击退减少10% | ぬくぬく:スタン20%短縮、ノックバック10%軽減 | 포근함: 기절 20% 단축, 넉백 10% 감소
Len dày: nhận lực đẩy ít hơn 25%, choáng ngắn hơn 15% | Thick wool: 25% less knockback, stuns 15% shorter | 厚羊毛:受击退减少25%,眩晕缩短15% | 厚い毛:ノックバック25%軽減、スタン15%短縮 | 두꺼운 털: 넉백 25% 감소, 기절 15% 단축
Tay trộm: nhặt Kho Báu từ xa hơn 50%, cướp két nhanh hơn 20% | Sticky paws: 50% longer treasure pickup range, 20% faster vault stealing | 神偷之手:拾取宝藏范围+50%,偷金库快20% | 盗みの手:宝の拾得範囲+50%、金庫強奪20%高速 | 도둑 손: 보물 획득 범위 +50%, 금고 탈취 20% 빠름
Chạy bền: hồi thể lực nhanh hơn 35% | Endurance: 35% faster stamina regen | 耐力:体力恢复快35% | 持久走:スタミナ回復35%高速 | 지구력: 스태미나 회복 35% 빠름
Đánh hơi: chạy nhanh hơn 8% | Sniffer: 8% faster running | 嗅觉:奔跑速度+8% | 嗅覚:ダッシュ8%高速 | 후각: 달리기 8% 빠름
Cú đấm nặng: đòn đấm và lặn đẩy xa hơn 15% | Heavy hitter: punches and dives knock 15% farther | 重拳:拳击和扑击击退+15% | 重いパンチ:パンチとダイブの吹き飛ばし+15% | 묵직한 주먹: 펀치·다이브 넉백 +15%
Gầm vang: địch trúng đòn choáng lâu hơn 20% | Roar: enemies you hit stay stunned 20% longer | 狮吼:被击中的敌人眩晕延长20% | 咆哮:命中した敵のスタン20%延長 | 포효: 맞은 적의 기절 20% 연장
Sữa bổ: hồi thể lực nhanh hơn 20%, thể lực tối đa +10% | Nourishing milk: 20% faster stamina regen, +10% max stamina | 滋补牛奶:体力恢复快20%,最大体力+10% | 栄養ミルク:スタミナ回復20%高速、最大+10% | 영양 우유: 스태미나 회복 20% 빠름, 최대 +10%
Leo trèo: nhảy cao hơn 10%, chuyền Kho Báu xa hơn 30% | Climber: 10% higher jump, 30% longer treasure pass range | 攀爬:跳跃+10%,传递宝藏距离+30% | クライミング:ジャンプ+10%、宝のパス距離+30% | 클라이밍: 점프 +10%, 보물 패스 거리 +30%
Thân đồ sộ: nặng hơn 10%, nhận lực đẩy ít hơn 10% | Massive frame: 10% heavier, 10% less knockback | 庞大身躯:体重+10%,受击退减少10% | 巨体:重量+10%、ノックバック10%軽減 | 거대한 체구: 무게 +10%, 넉백 10% 감소
Voi ma mút: nặng hơn 15%, nhận lực đẩy ít hơn 15% | Mammoth: 15% heavier, 15% less knockback | 猛犸象:体重+15%,受击退减少15% | マンモス:重量+15%、ノックバック15%軽減 | 매머드: 무게 +15%, 넉백 15% 감소
Bám chặt: bị tóm chỉ giữ được 70% thời gian | Clinging: grabs on you last only 70% as long | 紧抓不放:被抓时间只有70% | しがみつき:掴まれる時間が70% | 꼭 붙기: 붙잡히는 시간 70%
Phép màu: hồi sinh nhanh hơn 25%, nhảy cao hơn 5% | Miracle: 25% faster respawn, 5% higher jump | 奇迹:复活快25%,跳跃+5% | 奇跡:復活25%高速、ジャンプ+5% | 기적: 부활 25% 빠름, 점프 +5%
Da dày: nhận lực đẩy ít hơn 20%, choáng ngắn hơn 10% | Thick hide: 20% less knockback, stuns 10% shorter | 厚皮:受击退减少20%,眩晕缩短10% | 厚い皮:ノックバック20%軽減、スタン10%短縮 | 두꺼운 가죽: 넉백 20% 감소, 기절 10% 단축
Phi nước đại: chạy nhanh hơn 10% | Gallop: 10% faster running | 疾驰:奔跑速度+10% | 駆け足:ダッシュ10%高速 | 질주: 달리기 10% 빠름
Sừng tê giác: lặn trúng địch gây choáng 0.5s, đẩy xa hơn 10% | Horn: diving into enemies stuns 0.5s, 10% more knockback | 犀角:扑击命中眩晕0.5秒,击退+10% | 角:ダイブ命中で0.5秒スタン、吹き飛ばし+10% | 뿔: 다이브 적중 시 0.5초 기절, 넉백 +10%
Tích trữ: bán Kho Báu nhanh hơn 15%, nhặt từ xa hơn 30% | Hoarder: 15% faster treasure selling, 30% longer pickup range | 囤积:出售宝藏快15%,拾取范围+30% | 貯め込み:宝の売却15%高速、拾得範囲+30% | 비축: 보물 판매 15% 빠름, 획득 범위 +30%
Chân nai: nhảy cao hơn 12%, nhận lực đẩy ít hơn 10% | Deer legs: 12% higher jump, 10% less knockback | 鹿腿:跳跃+12%,受击退减少10% | 鹿の脚:ジャンプ+12%、ノックバック10%軽減 | 사슴 다리: 점프 +12%, 넉백 10% 감소
Lừa thồ hàng: ôm Kho Báu không bị chậm và không bị nhảy thấp | Pack mule: no slowdown or jump penalty when carrying treasure | 驮货之驴:抱宝藏不减速不降跳跃 | 荷運びロバ:宝を持っても減速・ジャンプ低下なし | 짐꾼 당나귀: 보물을 들어도 감속·점프 저하 없음
Gấu trúc | Panda | 熊猫 | パンダ | 판다
Hổ | Tiger | 老虎 | トラ | 호랑이
Tank | Tank | 坦克 | タンク | 탱커
Trộm | Thief | 盗贼 | シーフ | 도둑
Runner | Runner | 跑者 | ランナー | 러너
Bruiser | Bruiser | 斗士 | ブルーザー | 브루저
Hỗ trợ | Support | 辅助 | サポート | 서포터
Grappler | Grappler | 擒拿者 | グラップラー | 그래플러
Tốc độ | Speed | 速度 | スピード | 속도
Nhảy | Jump | 跳跃 | ジャンプ | 점프
Tóm | Grab | 抓取 | つかみ | 잡기
Nặng | Weight | 重量 | 重さ | 무게
Bền | Stamina | 耐力 | スタミナ | 지구력
Đấm mạnh hơn 10% khi đứng yên | Punches 10% harder when standing still | 站立不动时拳击威力 +10% | 静止中のパンチが10%強くなる | 가만히 있을 때 펀치 10% 강화
Đột nhập két nhanh hơn 20% | Breaks into vaults 20% faster | 破解金库速度 +20% | 金庫侵入が20%速い | 금고 침입 20% 빠름
Nhảy đôi | Double jump | 二段跳 | 二段ジャンプ | 더블 점프
Lăn tròn: lặn xa hơn 30% | Roll: dives 30% farther | 翻滚: 飞扑距离 +30% | ローリング: ダイブ距離+30% | 구르기: 다이브 거리 +30%
Húc đầu: cú lặn trúng địch gây choáng ngắn 0.8s | Headbutt: a dive hit stuns for 0.8s | 头槌: 飞扑命中使敌人眩晕 0.8 秒 | 頭突き: ダイブ命中で0.8秒スタン | 박치기: 다이브 적중 시 0.8초 기절
Cướp két không bị đánh dấu, nhặt xu không phát tiếng | Vault raids leave no mark; coin pickup is silent | 抢金库不会被标记,拾取金币无声 | 金庫強奪でマークされず、コイン回収は無音 | 금고 약탈 시 표시되지 않고 코인 획득 소리 없음
Ôm ấp: đồng đội trong 8m hồi choáng nhanh 30% | Cuddle: allies within 8m recover from stun 30% faster | 抱抱: 8米内队友眩晕恢复快 30% | ハグ: 8m以内の味方のスタン回復+30% | 꽥: 8m 내 아군 기절 회복 30% 빠름
Tóm giữ lâu hơn 50%, ném xa hơn | Holds 50% longer, throws farther | 抓取持续 +50%,投掷更远 | つかみ時間+50%、投げ距離アップ | 잡기 50% 길게, 더 멀리 던짐
Đỏ | Red | 红 | 赤 | 빨강
Xanh | Blue | 蓝 | 青 | 파랑
Vàng | Yellow | 黄 | 黄 | 노랑
Lục | Green | 绿 | 緑 | 초록
Cảng Cá Hoàng Hôn | Sunset Harbor | 黄昏渔港 | 夕暮れの漁港 | 노을 항구
Ngân Hàng Trên Mây | Sky Bank | 云端银行 | 空の銀行 | 구름 위 은행
Đảo Cướp Biển | Pirate Isle | 海盗岛 | 海賊の島 | 해적 섬
Nhà Máy Băng Chuyền | Conveyor Factory | 传送带工厂 | コンベア工場 | 컨베이어 공장
Thị Trấn Cổ Tích | Fairy-tale Town | 童话小镇 | おとぎの町 | 동화 마을
Khu Phố Ngoại Ô | Suburb | 郊区街道 | 郊外の住宅街 | 교외 주택가
Ga Tàu Hàng | Freight Yard | 货运车站 | 貨物駅 | 화물역
Trạm Mặt Trăng | Moon Base | 月球基地 | 月面基地 | 달 기지
Rừng Sinh Tồn | Survival Forest | 生存森林 | サバイバルの森 | 생존 숲
Phòng Đồ Chơi Khổng Lồ | Giant Toy Room | 巨型玩具房 | 巨大おもちゃ部屋 | 거대 장난감 방
Trường Bắn Xốp | Foam Range | 泡沫靶场 | フォーム射撃場 | 폼 사격장
Chọn lõi | Pick a core | 选择核心 | コア選択 | 코어 선택
Vote Sự kiện Hỗn loạn! | Vote for a Chaos Event! | 为混乱事件投票! | カオスイベントに投票! | 혼돈 이벤트 투표!
Bạn đang xem trận. Có thể vote Sự kiện Hỗn loạn! | You're spectating. You can vote for a Chaos Event! | 你正在观战,可以为混乱事件投票! | 観戦中です。カオスイベントに投票できます! | 관전 중입니다. 혼돈 이벤트에 투표할 수 있어요!
Trận kế tiếp | Next match | 下一场 | 次の試合 | 다음 경기
Đội bạn thắng | Your team wins | 你的队伍获胜 | あなたのチームの勝ち | 우리 팀 승리
Về trang chủ | Home | 返回首页 | ホームへ | 홈으로
Kiểm tra kết quả | Verify result | 验证结果 | 結果を検証 | 결과 검증
Mã xác minh khớp | Verification code matches | 验证码匹配 | 検証コード一致 | 검증 코드 일치
Mã xác minh không khớp | Verification code mismatch | 验证码不匹配 | 検証コード不一致 | 검증 코드 불일치
lần thả rương | chest drops | 次宝箱掉落 | 回の宝箱投下 | 회 상자 투하
lần cướp két | vault raids | 次抢金库 | 回の金庫強奪 | 회 금고 약탈
Đầu to ×1.8 | Head size ×1.8 | 头部放大 ×1.8 | 頭の大きさ×1.8 | 머리 크기 ×1.8
Nhảy cao trong 30s | Higher jumps for 30s | 30 秒跳得更高 | 30秒間ジャンプ強化 | 30초간 높이 점프
4 súng xốp | 4 foam guns | 4 把泡沫枪 | フォームガン4丁 | 폼건 4정
Sàn trơn trong 25s | Slippery floor for 25s | 地面打滑 25 秒 | 25秒間床が滑る | 25초간 미끄러운 바닥
Hất văng ×1.8 | Knockback ×1.8 | 击退 ×1.8 | 吹き飛ばし×1.8 | 넉백 ×1.8
Chạy nhanh ×1.55 | Run speed ×1.55 | 移速 ×1.55 | 移動速度×1.55 | 이동 속도 ×1.55
Rung đất, hất tung | Quakes launch players | 地震震飞玩家 | 地震で吹き飛ぶ | 지진으로 날아오름
Gió đổi hướng | Shifting winds | 风向不断变化 | 風向きが変わる | 바뀌는 바람 방향
Giảm tầm nhìn | Reduced visibility | 能见度降低 | 視界が狭くなる | 시야 감소
Thả rương và mưa xu | Chest and coin rain | 空投宝箱和金币雨 | 宝箱投下とコインの雨 | 상자 투하와 코인 비
Thả rương ngay | Instant chest drop | 立刻空投宝箱 | 宝箱を即座に投下 | 상자 즉시 투하
Đang hồi sinh… | Respawning… | 复活中… | リスポーン中… | 부활 중…
Đang đột nhập két… | Breaking into the vault… | 正在破解金库… | 金庫に侵入中… | 금고 침입 중…
Đang tóm | Grabbing | 抓取中 | つかみ中 | 잡는 중
Choáng | Stunned | 眩晕 | スタン | 기절
Choáng! | Stunned! | 眩晕！ | 気絶！ | 기절!
Đã gửi | Sent | 已发送 | 送信済み | 전송됨
Két | Vault | 金库 | 金庫 | 금고
Nhào lộn | Dive | 飞扑 | ダイブ | 다이브
Đấm | Punch | 拳击 | パンチ | 펀치
E · Gạt | E · Lever | E · 拉杆 | E · レバー | E · 레버
Kho Báu | Treasure | 宝藏 | 宝物 | 보물
Giành Kho Báu · giữ E ở base địch để cướp 1 kho | Grab treasure · hold E at an enemy base to steal one | 夺取宝藏 · 在敌方基地按住 E 抢 1 个 | 宝物を奪え · 敵基地でEを長押しで1つ奪う | 보물 쟁탈 · 적 기지에서 E를 길게 눌러 1개 약탈
Không kết nối được server | Can't connect to server | 无法连接服务器 | サーバーに接続できません | 서버에 연결할 수 없음
Mất kết nối server | Lost connection to server | 与服务器断开 | サーバーとの接続が切れました | 서버 연결이 끊김
Đã kết nối lại server | Reconnected to server | 已重新连接服务器 | サーバーに再接続しました | 서버에 다시 연결됨
Tự động (theo trạng thái) | Auto (by state) | 自动 (按状态) | 自動 (状態に応じて) | 자동 (상태별)
Xem thú | Animal viewer | 动物预览 | どうぶつビューア | 동물 보기
Nhà Máy | Factory | 工厂 | 工場 | 공장
Khiên Bất Khuất | Unyielding Shield | 不屈之盾 | 不屈の盾 | 불굴의 방패
Chặn lần choáng đầu mỗi mạng (rơi biển vẫn chết) | Blocks the first stun each life (falling into the sea still kills) | 每条命抵挡第一次眩晕 (掉海仍会死亡) | 各ライフで最初のスタンを防ぐ (海に落ちると死亡) | 목숨마다 첫 기절 방어 (바다에 빠지면 사망)
Giác Quan Thú | Beast Senses | 野兽感知 | 獣の感覚 | 야수 감각
Thấy địch ôm Kho Báu xuyên tường trong 15m | See treasure carriers through walls within 15m | 15 米内透视携带宝藏的敌人 | 15m以内で宝物を持つ敵が壁越しに見える | 15m 내 보물 소지 적을 벽 너머로 봄
Lướt Gió | Wind Glide | 疾风滑行 | 風のグライド | 바람 활공
Phổi Thép | Iron Lungs | 钢铁之肺 | 鉄の肺 | 강철 폐
Stamina tối đa +20% | Max stamina +20% | 最大体力 +20% | 最大スタミナ+20% | 최대 지구력 +20%
Chân Lò Xo | Spring Legs | 弹簧腿 | バネの脚 | 스프링 다리
Nhảy cao +25% | Jump +25% higher | 跳跃高度 +25% | ジャンプ力+25% | 점프 높이 +25%
Tay Khỏe | Strong Arms | 强壮手臂 | 強い腕 | 강한 팔
Nắm Đấm Sắt | Iron Fist | 铁拳 | 鉄拳 | 강철 주먹
Đấm đẩy lùi +15% | Punch knockback +15% | 拳击击退 +15% | パンチのノックバック+15% | 펀치 넉백 +15%
Tay Dính | Sticky Hands | 黏手 | ネバネバの手 | 끈끈한 손
Ôm Chặt | Tight Hug | 紧抱 | ぎゅっと抱える | 꽉 껴안기
Phân Thân | Decoy | 分身 | 分身 | 분신
Bị đánh khi ôm Kho Báu: thả bản sao giả chạy về két (hồi 30s) | When hit while carrying treasure: drops a decoy that runs to the vault (30s cooldown) | 携带宝藏被击中时: 放出分身跑向金库 (冷却 30 秒) | 宝物所持中に被弾: 金庫へ走る分身を出す (CT30秒) | 보물 소지 중 피격 시: 금고로 달리는 분신 소환 (30초 쿨다운)
Bóng Đêm | Shadow | 暗影 | 影 | 그림자
Tàng hình 3s sau khi cướp két (đấm sẽ lộ) | Invisible for 3s after raiding a vault (punching reveals you) | 抢劫金库后隐身 3 秒 (出拳会暴露) | 金庫強奪後3秒透明 (パンチで解除) | 금고 약탈 후 3초 투명 (펀치하면 노출)
Khóa Két | Vault Lock | 金库锁 | 金庫ロック | 금고 잠금
Két đội mình khó phá (+50% thời gian) | Your vault is harder to crack (+50% time) | 己方金库更难破解 (+50% 时间) | 自陣の金庫が破られにくい (+50%時間) | 우리 금고가 더 단단함 (+50% 시간)
Hồi Sinh Nhanh | Quick Respawn | 快速复活 | 早期復活 | 빠른 부활
Hồi sinh nhanh hơn 40% | Respawn 40% faster | 复活速度 +40% | 復活が40%速い | 부활 40% 빠름
Đứng Dậy Nhanh | Quick Recovery | 快速起身 | 早く立ち上がる | 빠른 회복
Thời gian choáng −30% | Stun time −30% | 眩晕时间 −30% | スタン時間−30% | 기절 시간 −30%
Khổng Lồ | Giant | 巨大化 | 巨大化 | 거대화
To ×1.4, nặng ×2, chậm −15% (hitbox to, dễ bị tóm) | Size ×1.4, weight ×2, speed −15% (bigger hitbox, easier to grab) | 体型 ×1.4,重量 ×2,速度 −15% (判定更大,易被抓) | サイズ×1.4、重さ×2、速度−15% (当たり判定大、つかまれやすい) | 크기 ×1.4, 무게 ×2, 속도 −15% (히트박스 큼, 잡히기 쉬움)
Nhặt Kho Báu từ xa 4m | Pick up treasure from 4m away | 从 4 米外拾取宝藏 | 4m離れた宝物を拾える | 4m 거리에서 보물 줍기
Nhào lộn xa hơn 30% | Dive 30% farther | 飞扑距离 +30% | ダイブ距離+30% | 다이브 거리 +30%
Tóm lâu +40%, ném xa +25% | Grab +40% longer, throw +25% farther | 抓取时间 +40%,投掷 +25% | つかみ+40%、投げ+25% | 잡기 +40%, 던지기 +25%
Ôm Kho Báu chỉ chậm một nửa so với bình thường | Carrying treasure slows you only half as much | 携带宝藏的减速减半 | 宝物所持時の減速が半分 | 보물 소지 감속이 절반
Có đồng đội trong 6m: tốc độ +15% | Ally within 6m: speed +15% | 6 米内有队友: 速度 +15% | 6m以内に味方: 速度+15% | 6m 내 아군 있으면 속도 +15%
Cướp két nhanh gấp đôi, nhưng ôm Kho Báu chậm hơn | Raid vaults twice as fast, but carry treasure slower | 抢金库速度翻倍,但携带宝藏更慢 | 金庫強奪が2倍速、ただし宝物所持時は遅い | 금고 약탈 2배 빠름, 대신 보물 소지 시 느림
Mọi đội bán Kho Báu nhanh hơn 3 giây | All teams sell treasure 3 seconds faster | 所有队伍出售宝藏快 3 秒 | 全チームの宝物売却が3秒速い | 모든 팀 보물 판매 3초 빠름
Kho Báu kế tiếp được thả ngay | The next treasure drops immediately | 下一个宝藏立即掉落 | 次の宝物がすぐ落ちる | 다음 보물이 즉시 투하됨
Nghỉ giữa hai lần thả Kho Báu ngắn hơn 38% | 38% shorter pause between treasure drops | 两次宝藏掉落间隔缩短 38% | 宝物投下の間隔が38%短い | 보물 투하 간격 38% 단축
Thấy địch ôm Kho Báu | See treasure carriers | 看到携带宝藏的敌人 | 宝物所持者が見える | 보물 소지 적 확인
Sét đánh người đang ôm Kho Báu | Lightning strikes treasure carriers | 闪电劈向携带宝藏的人 | 宝物所持者に落雷 | 보물 소지자에게 번개
Sét Đánh Kẻ Ôm Kho | Lightning on Carriers | 雷劈持宝者 | 宝物持ちに落雷 | 소지자 낙뢰
Bóng Bay Hỗn Loạn | Chaos Balloons | 混乱气球 | カオスバルーン | 혼돈 풍선
4 bóng bay mỗi 30s, chạm vào sẽ bay lên | 4 balloons every 30s; touch one to float up | 每 30 秒 4 个气球,碰到会飘起 | 30秒ごとに風船4つ、触れると浮かぶ | 30초마다 풍선 4개, 닿으면 떠오름
Gió Lốc | Whirlwind | 旋风 | つむじ風 | 회오리바람
Gió đẩy mọi người theo 1 hướng mỗi 8s | Wind pushes everyone one way every 8s | 每 8 秒一阵风推动所有人 | 8秒ごとに全員を風が押す | 8초마다 바람이 모두를 밈
Rương Nặng | Heavy Chest | 沉重宝箱 | 重いチェスト | 무거운 상자
Kho Báu thả dù rất nặng: ôm chậm, bán lâu — cần đồng đội đứng cạnh cùng khiêng | Airdrop treasures are very heavy: slow to carry, slow to sell — a teammate standing close must help carry | 空投宝藏非常沉重:搬运慢、出售慢——需要队友在旁一起搬 | 空投の宝は非常に重い:運ぶのも売るのも遅い——仲間が近くで一緒に運ぶ必要あり | 공중 투하 보물이 매우 무거움: 운반·판매가 느림 — 옆에 있는 팀원이 함께 들어야 함
Lốc Xoáy Kép | Twin Tornadoes | 双龙卷风 | ツイントルネード | 쌍둥이 회오리
2 cơn lốc đi lang thang hất tung mọi người | 2 roaming tornadoes toss everyone around | 2 个游荡的龙卷风把人抛起 | 2つの竜巻がさまよい全員を吹き飛ばす | 2개의 회오리가 돌아다니며 모두를 날림
Động Đất | Earthquake | 地震 | 地震 | 지진
Mặt đất rung, hất tung mọi thứ | The ground shakes and tosses everything | 地面震动,把一切抛起 | 地面が揺れ全てを吹き飛ばす | 땅이 흔들려 모든 것을 날림
Thủy Triều Dâng | Rising Tide | 潮水上涨 | 満ち潮 | 밀물
Mép map ngập dần 3 bậc, đứng ngoài bị choáng | The map edge floods in 3 stages; standing outside stuns you | 地图边缘分 3 阶段被淹,站在外面会眩晕 | マップの端が3段階で浸水、外にいるとスタン | 맵 가장자리가 3단계로 잠김, 밖에 있으면 기절
Sàn Trơn | Slippery Floor | 湿滑地面 | すべる床 | 미끄러운 바닥
Mặt đất trơn, khó dừng/đổi hướng | Slippery ground; hard to stop or turn | 地面湿滑,难以停下或转向 | 滑る地面、止まる・曲がるのが難しい | 미끄러운 바닥, 멈추거나 방향 전환이 어려움
Đảo Ngược Trọng Lực | Gravity Flip | 重力反转 | 重力反転 | 중력 반전
Mỗi 60s mọi người bị hút lên trời 2.5s (báo trước 3s) | Every 60s everyone is pulled skyward for 2.5s (3s warning) | 每 60 秒所有人被吸向天空 2.5 秒 (提前 3 秒预警) | 60秒ごとに全員が2.5秒空へ吸い上げられる (3秒前に警告) | 60초마다 모두 2.5초간 하늘로 끌려감 (3초 전 경고)
Trọng Lực Thấp | Low Gravity | 低重力 | 低重力 | 저중력
Sương Mù | Fog | 浓雾 | 霧 | 안개
Sương Mù Nhẹ | Light Fog | 薄雾 | 薄い霧 | 옅은 안개
Tầm nhìn giảm mạnh | Visibility drops sharply | 能见度大幅下降 | 視界が大きく悪くなる | 시야가 크게 줄어듦
Giảm tầm nhìn toàn map | Reduces visibility across the map | 全图能见度降低 | マップ全体の視界が下がる | 맵 전체 시야 감소
Thùng Gỗ Rơi | Falling Crates | 掉落木箱 | 落ちてくる木箱 | 떨어지는 나무 상자
4 thùng mỗi 40s: nhặt được cá khô, 3 cú đấm cực mạnh | 4 crates every 40s: pick up a dried fish for 3 super punches | 每 40 秒 4 个箱子: 拾到鱼干可打出 3 记超强拳 | 40秒ごとに箱4つ: 干し魚で超強力パンチ3発 | 40초마다 상자 4개: 건어물로 초강력 펀치 3회
Thả Súng Xốp | Foam Gun Drop | 空投泡沫枪 | フォームガン投下 | 폼 건 투하
4 súng xốp rơi xuống: bắn đầu là choáng | 4 foam guns drop: a headshot stuns | 空投 4 把泡沫枪: 爆头可使敌人眩晕 | フォームガン4丁が落下: ヘッドショットでスタン | 폼 건 4정 투하: 헤드샷은 기절
Hàng Rơi Nhanh | Fast Drops | 加速空投 | 高速投下 | 빠른 투하
Máy Bay Đến Sớm | Early Plane | 飞机提前到达 | 飛行機が早く到着 | 비행기 조기 도착
Phiếu Hỗn Loạn | Chaos Vote | 混乱投票 | カオス投票 | 혼돈 투표
Đàn Trâu | Buffalo Herd | 水牛群 | 水牛の群れ | 들소 떼
Thùng rượu lăn khắp lối | Barrels roll along the paths | 酒桶在路上滚动 | 樽が通路を転がる | 술통이 길을 굴러다님
Vua Cướp Biển | Pirate King | 海盗王 | 海賊王 | 해적왕
Bạc | Silver | 白银 | シルバー | 실버
Kim cương | Diamond | 钻石 | ダイヤモンド | 다이아몬드
Hợp đồng | Contract | 合约 | 契約 | 계약
Đầu To | Big Head | 大头 | 大頭 | 큰 머리
Ai cũng đầu to (chỉ hình ảnh) | Everyone gets a big head (visual only) | 所有人都是大头 (仅外观) | 全員が大頭に (見た目のみ) | 모두 머리가 커짐 (외형만)
Gom xu → mang về két. Giữ E ở két địch để cướp! | Collect coins → bring them to your vault. Hold E at an enemy vault to raid it! | 收集金币 → 带回金库。在敌方金库按住 E 抢劫! | コインを集めて金庫へ。敵の金庫でEを長押しして強奪! | 코인을 모아 금고로. 적 금고에서 E를 길게 눌러 약탈!
Bấm để điều khiển camera | Click to control the camera | 点击以控制镜头 | クリックでカメラ操作 | 클릭하여 카메라 조작
(đổi trong phòng chờ) | (change in the lobby) | (可在大厅更改) | (ロビーで変更可) | (대기실에서 변경)
Đêm | Night | 夜晚 | 夜 | 밤
Ngày | Day | 白天 | 昼 | 낮
Tên phòng | Room name | 房间名称 | ルーム名 | 방 이름
Chạy (không chạy được khi ôm Kho Báu) | Sprint (not while carrying treasure) | 奔跑 (携带宝藏时不可) | ダッシュ (宝物所持中は不可) | 달리기 (보물 소지 중 불가)
Di chuyển | Move | 移动 | 移動 | 이동
Giữ để tóm · ôm rương: chuyền cho đồng đội phía trước | Hold to grab · carrying a chest: pass to the ally ahead | 按住抓取 · 抱着宝箱时: 传给前方队友 | 長押しでつかむ · 宝箱所持中: 前の味方へパス | 길게 눌러 잡기 · 상자 소지 중: 앞의 아군에게 전달
Giữ ở base mình: bán Kho Báu · ở base địch: cướp 1 kho | Hold at your base: sell treasure · at an enemy base: steal one | 在己方基地按住: 出售宝藏 · 在敌方基地: 抢 1 个 | 自陣で長押し: 宝物を売却 · 敵基地: 1つ奪う | 우리 기지에서 길게: 보물 판매 · 적 기지: 1개 약탈
Thông số mạng · bật/tắt dự đoán | Network stats · toggle prediction | 网络数据 · 开关预测 | ネットワーク情報 · 予測切替 | 네트워크 정보 · 예측 전환
Đảo trục dọc | Invert Y axis | 反转纵轴 | 縦軸反転 | 세로축 반전
Đấm (không đấm được khi ôm rương) | Punch (not while carrying a chest) | 拳击 (抱着宝箱时不可) | パンチ (宝箱所持中は不可) | 펀치 (상자 소지 중 불가)
Độ nhạy | Mouse sensitivity | 鼠标灵敏度 | マウス感度 | 마우스 감도
Quay lại game | Back to game | 返回游戏 | ゲームに戻る | 게임으로 돌아가기
Tên cần 2–16 ký tự | Name must be 2–16 characters | 名字需要 2–16 个字符 | 名前は2〜16文字 | 이름은 2–16자여야 합니다
Server chưa cấu hình kho bạc (TREASURY_PUBKEY) | Server treasury not configured (TREASURY_PUBKEY) | 服务器未配置金库 (TREASURY_PUBKEY) | サーバーの財布が未設定 (TREASURY_PUBKEY) | 서버 금고가 설정되지 않음 (TREASURY_PUBKEY)
Bay bổng 30s | Float for 30s | 漂浮 30 秒 | 30秒浮遊 | 30초 부양
Đã mint huy hiệu vô địch vào ví của bạn! | Champion badge minted to your wallet! | 冠军徽章已铸造到你的钱包! | 優勝バッジをウォレットにミントしました! | 우승 배지가 지갑에 민팅되었습니다!
Huy hiệu NFT: | NFT Badge: | NFT 徽章： | NFTバッジ： | NFT 배지:
xem trên Explorer | view on Explorer | 在浏览器查看 | Explorerで見る | 익스플로러에서 보기
Huy hiệu vô địch: | Champion badges: | 冠军徽章: | 優勝バッジ: | 우승 배지:
Đang ôm Kho Báu: vào vòng bán ở base để tự bán · | Carrying treasure: enter your base ring to auto-sell · | 携带宝藏: 进入基地圈自动出售 · | 宝物所持中: 拠点サークルで自動売却 · | 보물 소지 중: 기지 원 안에서 자동 판매 ·
để bán · | to sell · | 出售 · | で売却 · | 로 판매 ·
chuyền | pass | 传递 | パス | 패스
Giành Kho Báu · giữ | Capture Treasure · hold | 争夺宝藏 · 按住 | 宝物争奪・長押し | 보물 쟁탈 · 길게 누르기
ở base địch để cướp 1 kho | at an enemy base to steal one | 在敌方基地抢 1 个 | 敵基地で1つ奪う | 적 기지에서 1개 약탈
Mỗi 25s gió đẩy theo hướng ngẫu nhiên 4s | Every 25s wind pushes you in a random direction for 4s | 每 25 秒随机风向推 4 秒 | 25秒ごとにランダムな向きの風が4秒吹く | 25초마다 무작위 방향 바람이 4초간 밂
Băng chuyền vòng + piston | Loop conveyors + pistons | 环形传送带 + 活塞 | 環状コンベア + ピストン | 순환 컨베이어 + 피스톤
Bục/cầu giữa sụp 6s mỗi 40s (báo trước 3s) | Center platform/bridge collapses for 6s every 40s (3s warning) | 中央平台/桥每 40 秒坍塌 6 秒 (提前 3 秒预警) | 中央の足場/橋が40秒ごとに6秒崩落 (3秒前に警告) | 중앙 발판/다리가 40초마다 6초간 붕괴 (3초 전 경고)
Sân tập nhỏ, bệ nhảy | Small practice yard, jump pads | 小型练习场、弹跳台 | 小さな練習場、ジャンプ台 | 작은 연습장, 점프대
Sông đẩy người, thác ring-out | River pushes you; waterfall ring-outs | 河流推人,瀑布出界 | 川が押し流す、滝でリングアウト | 강이 밀어냄, 폭포 링아웃
Trọng lực thấp, hố vực | Low gravity, pits | 低重力、深坑 | 低重力、穴 | 저중력, 구덩이
Tàu chạy cắt ngang đường ray | Trains cross the tracks | 火车横穿铁轨 | 列車が線路を横切る | 열차가 선로를 가로지름
Xe chạy đường vành đai | Cars drive the ring road | 汽车沿环路行驶 | 車が環状道路を走る | 차가 순환도로를 달림
Xe kéo lăn dọc phố | Tow trucks roll down the street | 拖车沿街滚动 | レッカー車が通りを走る | 견인차가 거리를 달림
Xe tải chạy vòng bến | Trucks loop around the dock | 卡车绕码头行驶 | トラックが埠頭を周回 | 트럭이 부두를 순환
Đường đua nổi, xe đồ chơi | Floating race track, toy cars | 浮空赛道、玩具车 | 浮かぶレーストラック、おもちゃの車 | 떠 있는 레이스 트랙, 장난감 차
Ống gió lên bục cao | Wind tubes up to high platforms | 风管通向高台 | 風のチューブで高台へ | 바람 관으로 높은 발판까지
Chợ Đêm | Night Market | 夜市 | ナイトマーケット | 야시장
Cầu Sập | Collapsing Bridge | 坍塌之桥 | 崩れる橋 | 무너지는 다리
Đội | Team | 队伍 | チーム | 팀
Tốc độ đi (m/s) | Walk speed (m/s) | 行走速度 (米/秒) | 移動速度 (m/秒) | 이동 속도 (m/s)
Tốc độ clip | Clip speed | 动画速度 | クリップ速度 | 클립 속도
Tự quay camera | Auto-rotate camera | 自动旋转镜头 | カメラ自動回転 | 카메라 자동 회전
Đang đấm (lặp) | Punching (loop) | 出拳中 (循环) | パンチ中 (ループ) | 펀치 중 (반복)
Thử ragdoll (2.5s) | Try ragdoll (2.5s) | 试试布娃娃 (2.5 秒) | ラグドール試験 (2.5秒) | 래그돌 시험 (2.5초)
Trạng thái mô phỏng (khi Tự động) | Simulated state (in Auto) | 模拟状态 (自动模式) | シミュレーション状態 (自動時) | 시뮬레이션 상태 (자동일 때)
Ragdoll hình ảnh | Visual ragdoll | 视觉布娃娃 | ビジュアルラグドール | 시각 래그돌
Hết giờ! Đang bán dở → thêm giờ! | Time's up! A sale is in progress → overtime! | 时间到! 正在出售 → 加时! | 時間切れ! 売却中 → 延長! | 시간 종료! 판매 진행 중 → 연장!
HÒA! Đá luân lưu: đội nào bán được Kho Báu kế tiếp trước sẽ thắng! | TIE! Sudden death: the first team to sell the next treasure wins! | 平局! 点球大战: 先卖出下一个宝藏的队伍获胜! | 同点! サドンデス: 次の宝物を先に売ったチームの勝ち! | 무승부! 서든데스: 다음 보물을 먼저 판매하는 팀이 승리!
Thủy triều đang dâng, tránh xa mép cảng! | The tide is rising, stay away from the harbor edge! | 潮水上涨,远离港口边缘! | 潮が満ちてきた、港の端から離れて! | 밀물이 차오릅니다. 항구 가장자리에서 떨어지세요!
Gậy bóng chày: 3 cú hất xa gấp đôi (vung chậm)! | Baseball bat: 3 hits that launch twice as far (slow swing)! | 棒球棍:3 记击飞距离翻倍(挥动较慢)! | バット:吹き飛ばし2倍の3発(振りは遅い)! | 야구 방망이: 2배로 날리는 3회 (휘두르기 느림)!
Chảo: đỡ 1 cú đấm từ phía trước trong 15s! | Frying pan: blocks 1 punch from the front within 15s! | 平底锅:15 秒内可挡住正面一拳! | フライパン:15秒間、正面からのパンチを1回防ぐ! | 프라이팬: 15초 안에 정면 펀치 1회 막기!
Bóng nước: 2 quả, bấm Đấm để ném vòng cung! | Water balloons: 2 shots, press Punch to lob them! | 水球:2 个,按拳击键抛出! | 水風船:2個、パンチで山なりに投げる! | 물풍선: 2개, 펀치로 포물선 투척!
Chảo đỡ được cú đấm! | The pan blocked the punch! | 锅挡住了这一拳! | フライパンがパンチを防いだ! | 프라이팬이 펀치를 막았다!
Cầm cá khô: 3 cú đấm cực mạnh! | Holding dried fish: 3 super punches! | 持有鱼干: 3 记超强拳! | 干し魚所持: 超強力パンチ3発! | 건어물 소지: 초강력 펀치 3회!
Xẻng sắt: 4 cú hất tung đối thủ lên trời! | Iron shovel: 4 hits that launch foes sky-high! | 铁铲: 4 记把对手挑飞上天! | シャベル: 敵を空高く打ち上げる4発! | 삽: 상대를 하늘 높이 띄우는 4회!
Búa tạ: 2 cú nện siêu nặng hất bay cực xa! | Sledgehammer: 2 heavy smashes with massive knockback! | 大锤: 2 记超重锤击飞极远! | ハンマー: 超強力ノックバックの2発! | 망치: 초강력 넉백 2회!
Kẹo mút khổng lồ: 4 cú vung siêu nhanh! | Giant lollipop: 4 ultra-fast swings! | 巨型棒棒糖: 4 记超快连击! | 巨大キャンディ: 超高速スイング4発! | 대형 롤리팝: 초고속 스윙 4회!
Thông cống: 3 cú gõ gây choáng cực mạnh! | Plunger: 3 bonks with heavy stun buildup! | 马桶搋: 3 记强力眩晕敲击! | ラバーカップ: 強い気絶効果の3発! | 뚫어뻥: 강력한 기절 효과 3회!
Bạn làm rơi Kho Báu! | You dropped the treasure! | 你弄掉了宝藏! | 宝物を落とした! | 보물을 떨어뜨렸어요!
Cướp được 1 Kho Báu! Ôm về base mình và bán (đứng trong vòng bán)! | Stole 1 treasure! Carry it to your base ring to sell it! | 抢到 1 个宝藏! 带回基地圈内即可出售! | 宝物を1つ奪った! 自陣サークルに持ち帰れば売却! | 보물 1개 약탈! 기지 원 안으로 가져가면 판매됩니다!
Kho báu bị lạc! Thả lại ở vị trí mới! | Treasure got lost! Re-dropped at a new spot! | 宝藏丢失了! 已在新位置重新投放! | 宝物が迷子に! 新しい場所に再投下! | 보물이 사라졌어요! 새 위치에 다시 투하!
Máy bay đang thả Kho Báu! Chạy tới điểm rơi! | A plane is dropping treasure! Run to the landing spot! | 飞机正在空投宝藏! 快跑向落点! | 飛行機が宝物を投下中! 落下地点へ走れ! | 비행기가 보물을 투하 중! 낙하 지점으로 달려가세요!
Trọng lực sắp đảo ngược! | Gravity is about to flip! | 重力即将反转! | まもなく重力が反転! | 곧 중력이 뒤집힙니다!
Khiên Bất Khuất đã chặn 1 lần choáng! | Unyielding Shield blocked a stun! | 不屈之盾抵挡了一次眩晕! | 不屈の盾がスタンを1回防いだ! | 불굴의 방패가 기절 1회를 막았습니다!
Phòng đã đầy | Room is full | 房间已满 | ルームが満員です | 방이 가득 찼습니다
Không tìm thấy phòng | Room not found | 找不到房间 | ルームが見つかりません | 방을 찾을 수 없습니다
Trận đấu đã kết thúc | Match has already ended | 比赛已结束 | 試合はすでに終了しました | 경기가 이미 종료되었습니다
Trận đã bắt đầu | The match has already started | 比赛已开始 | 試合は既に始まっています | 경기가 이미 시작되었습니다
Chỉ chủ phòng mới đổi được | Only the host can change this | 只有房主可以更改 | ホストのみ変更できます | 방장만 변경할 수 있습니다
Nhập sai nhiều lần, thử lại sau 30 giây | Too many wrong attempts, try again in 30 seconds | 错误次数过多,请 30 秒后重试 | 間違いが多すぎます。30秒後に再試行してください | 여러 번 틀렸습니다. 30초 후 다시 시도하세요
Hãy kết nối ví (SIWS) trước | Connect your wallet (SIWS) first | 请先连接钱包 (SIWS) | 先にウォレット (SIWS) を接続してください | 먼저 지갑(SIWS)을 연결하세요
Chữ ký không hợp lệ | Invalid signature | 签名无效 | 署名が無効です | 서명이 올바르지 않습니다
Chọn ít nhất 1 bản đồ | Pick at least 1 map | 至少选择 1 张地图 | マップを1つ以上選んでください | 맵을 1개 이상 선택하세요
Chế độ, đội hoặc bản đồ không hợp lệ | Invalid mode, team format, or map | 模式、组队形式或地图无效 | モード、チーム形式、またはマップが無効です | 모드, 팀 형식 또는 맵이 올바르지 않습니다
Phòng không khớp lựa chọn | This room does not match your selection | 房间与所选条件不匹配 | この部屋は選択した条件に合いません | 이 방은 선택한 조건과 일치하지 않습니다
Chưa đủ người hoặc đội để bắt đầu | More players or teams are needed to start | 玩家或队伍数量不足，无法开始 | 開始するにはプレイヤーまたはチームが足りません | 시작하려면 플레이어 또는 팀이 더 필요합니다
Không đổi luật trong lúc chuẩn bị | Room rules are locked during the lineup | 准备期间无法更改房间规则 | 準備中は部屋のルールを変更できません | 준비 중에는 방 규칙을 변경할 수 없습니다
Bản đồ không hợp lệ | Invalid map | 地图无效 | 無効なマップです | 올바르지 않은 맵입니다
Phòng private cần mật khẩu | Private rooms need a password | 私人房间需要密码 | プライベートルームにはパスワードが必要です | 비공개 방은 비밀번호가 필요합니다
Mint skin thất bại, thử lại sau | Minting the skin failed, try again later | 皮肤铸造失败,请稍后重试 | スキンのミントに失敗。後で再試行してください | 스킨 민팅 실패, 나중에 다시 시도하세요
Không xác minh được skin NFT trong ví | Couldn't verify the skin NFT in your wallet | 无法验证钱包中的皮肤 NFT | ウォレット内のスキンNFTを確認できません | 지갑의 스킨 NFT를 확인할 수 없습니다
Không thấy giao dịch thanh toán hợp lệ | No valid payment transaction found | 未找到有效的支付交易 | 有効な支払い取引が見つかりません | 유효한 결제 거래를 찾을 수 없습니다
Cực cao | Ultra | 极致 | ウルトラ | 울트라
Tùy chỉnh | Custom | 自定义 | カスタム | 사용자 지정
Hình ảnh | Image | 画面 | 画像 | 화면
Ánh sáng | Lighting & shadows | 光照与阴影 | ライティングと影 | 조명 및 그림자
Độ phân giải | Render scale | 渲染比例 | レンダースケール | 렌더 배율
Góc nhìn (FOV) | Field of view (FOV) | 视野 (FOV) | 視野角 (FOV) | 시야각 (FOV)
Sương mù / tầm nhìn xa (nhỏ = xa hơn) | Fog / view distance (lower = farther) | 雾 / 视距 (越小越远) | 霧 / 描画距離 (小さいほど遠く) | 안개 / 시야 거리 (작을수록 멀리)
Giới hạn FPS | FPS limit | 帧率限制 | FPS上限 | FPS 제한
Không giới hạn | Unlimited | 不限时 | 無制限 | 무제한
Tắt | Off | 关 | オフ | 끄기
Thấp | Low | 低 | 低 | 낮음
Viền sáng (rim light) | Rim light | 边缘光 | リムライト | 림 라이트
Viền đen quanh vật thể | Black outlines | 物体黑色描边 | オブジェクトの黒い輪郭 | 오브젝트 검은 외곽선
Chất lượng nước biển | Water quality | 海水质量 | 海の品質 | 바다 품질
Đơn giản | Simple | 简单 | シンプル | 단순
Tiêu chuẩn (sóng, bọt, phản chiếu) | Standard (waves, foam, reflections) | 标准 (波浪、泡沫、反射) | 標準 (波・泡・反射) | 표준 (파도, 거품, 반사)
Cao (sóng chi tiết) | High (detailed waves) | 高 (精细波浪) | 高 (細かい波) | 높음 (정교한 파도)
Phát sáng (bloom) | Bloom | 泛光 (Bloom) | ブルーム | 블룸
Mờ chuyển động (motion blur) | Motion blur | 动态模糊 | モーションブラー | 모션 블러
Cường độ motion blur | Motion blur strength | 动态模糊强度 | モーションブラーの強さ | 모션 블러 강도
Tiếp tục trận | Resume match | 继续比赛 | 試合に戻る | 경기 계속
Thoát trận | Leave match | 退出比赛 | 試合を抜ける | 경기 나가기
Cài đặt (O) | Settings (O) | 设置 (O) | 設定 (O) | 설정 (O)
Chỉnh màu & vignette | Color grading & vignette | 调色与暗角 | カラーグレーディングとビネット | 색보정 및 비네트
Bụi / đom đóm trong không khí | Floating dust / fireflies | 空气中的灰尘 / 萤火虫 | 空気中の塵 / 蛍 | 공기 중 먼지 / 반딧불
Hạt | Particle density | 粒子密度 | パーティクル密度 | 파티클 밀도
Thời gian trận | Match length | 比赛时长 | 試合時間 | 경기 시간
5 phút | 5 minutes | 5分钟 | 5分 | 5분
10 phút (mặc định) | 10 minutes (default) | 10分钟(默认) | 10分(標準) | 10분 (기본)
15 phút | 15 minutes | 15分钟 | 15分 | 15분
20 phút | 20 minutes | 20分钟 | 20分 | 20분
30 phút | 30 minutes | 30分钟 | 30分 | 30분
Không giới hạn — đến khi có đội thắng | Unlimited — until a team wins | 不限时 — 直到有队伍获胜 | 無制限 — どこかのチームが勝つまで | 무제한 — 승리 팀이 나올 때까지
Tự giảm độ phân giải | Dynamic resolution | 动态分辨率 | 動的解像度 | 동적 해상도
Tầm nhìn | Fog / view distance | 雾 / 视距 | 霧 / 描画距離 | 안개 / 시야 거리
Tiêu chuẩn | Standard | 标准 | 標準 | 표준
Nước biển | Water quality | 海水质量 | 海の品質 | 바다 품질
Mờ chuyển động | Motion blur | 动态模糊 | モーションブラー | 모션 블러
Độ mờ | Motion blur strength | 动态模糊强度 | モーションブラーの強さ | 모션 블러 강도
Phát sáng | Bloom | 泛光 | ブルーム | 블룸
Tranh sơn dầu | Painterly | 油画风格 | 油絵風 | 유화 스타일
Hậu kỳ Kuwahara + vân vải canvas kiểu tranh vẽ (tắt mặc định để tối đa FPS) | Kuwahara oil-painting filter and canvas grain (off by default for max FPS) | Kuwahara 油画滤镜与画布纹理（默认关闭以保持最高帧率） | クワハラ油絵フィルターとキャンバス質感（高FPS維持のため初期オフ） | 쿠와하라 유화 필터 및 캔버스 질감 (최대 FPS를 위해 기본 꺼짐)
Viền sáng | Rim light | 边缘光 | リムライト | 림 라이트
Viền đen | Black outlines | 物体黑色描边 | オブジェクトの黒い輪郭 | 오브젝트 검은 외곽선
Góc nhìn | Field of view | 视野 | 視野角 | 시야각
Hiện FPS / ping | Show FPS, ping, draw calls | 显示 FPS、延迟、绘制调用 | FPS・ping・描画コールを表示 | FPS, 핑, 드로우콜 표시
Chạy | Sprint | 奔跑 | ダッシュ | 달리기
Tóm / chuyền | Grab / pass chest | 抓取 / 传宝箱 | つかむ / 宝箱パス | 잡기 / 상자 전달
Bán / cướp | Sell / steal treasure | 出售 / 抢夺宝藏 | 売却 / 強奪 | 판매 / 탈취
Ping | Network stats | 网络数据 | ネットワーク情報 | 네트워크 정보
Thanh nhanh | Quick bar | 快捷栏 | クイックバー | 퀵 바
Thêm vào thanh | Add to bar | 加入快捷栏 | バーに追加 | 바에 추가
Bỏ khỏi thanh | Remove from bar | 移出快捷栏 | バーから外す | 바에서 제거
Chạm một emote để xem thử | Tap an emote to preview | 点按表情预览 | タップしてプレビュー | 탭하여 미리보기
Có sẵn | Owned | 已拥有 | 所持 | 보유
Đã mua | Purchased | 已购买 | 購入済み | 구매함
Đại tiệc | Grand Feast | 盛宴 | 大宴会 | 대잔치
3 hiệp × 3 phút, đội thấp nhất bị loại sau hiệp 1 và 2 | 3 rounds × 3 min; the lowest team is eliminated after rounds 1 and 2 | 3 轮 × 3 分钟,第 1、2 轮后得分最低的队伍被淘汰 | 3ラウンド×3分、ラウンド1・2後に最下位チームが脱落 | 3라운드 × 3분, 1·2라운드 후 최하위 팀 탈락
Xem lại trận | Watch replay | 观看回放 | リプレイを見る | 리플레이 보기
Cướp két | Vault steal | 抢金库 | 金庫強奪 | 금고 탈취
Bán rương | Chest sold | 卖出宝箱 | チェスト売却 | 상자 판매
Treo thưởng | Bounty | 悬赏 | 賞金首 | 현상금
Rơi khỏi map | Fell off the map | 掉出地图 | マップ外へ落下 | 맵 밖으로 추락
Chiến thắng | Victory | 胜利 | 勝利 | 승리
Quay clip 10s | Record 10s clip | 录制 10 秒片段 | 10秒クリップを録画 | 10초 클립 녹화
Đang quay… | Recording… | 录制中… | 録画中… | 녹화 중…
Trình duyệt không hỗ trợ | Not supported by this browser | 浏览器不支持 | ブラウザ非対応 | 브라우저 미지원
Replay đã hết hạn (giữ 48 giờ) | Replay expired (kept 48 hours) | 回放已过期(保留 48 小时) | リプレイは期限切れ(48時間保存) | 리플레이 만료(48시간 보관)
Killcam khi rơi khỏi map | Killcam when falling off the map | 掉出地图时回放击杀镜头 | マップ外へ落ちた時のキルカム | 맵 밖으로 떨어질 때 킬캠
Bản đồ tự tạo | Custom map | 自制地图 | カスタムマップ | 커스텀 맵
Mô tả 1/4 bản đồ bằng JSON — tự nhân 4 đối xứng xoay 90° cho 4 đội. Chỉ hộp màu (không model ngoài). | Describe a quarter of the map in JSON — it is mirrored 4× (90° rotations) for the 4 teams. Colored boxes only (no external models). | 用 JSON 描述 1/4 地图——自动按 90° 旋转复制 4 份给 4 支队伍。仅限彩色方块(不支持外部模型)。 | マップの1/4をJSONで記述——4チーム分に90°回転で自動複製。カラーボックスのみ(外部モデル不可)。 | JSON으로 맵의 1/4을 설명하면 4팀용으로 90° 회전 복제됩니다. 색 상자만 가능(외부 모델 불가).
Mẫu | Template | 模板 | テンプレート | 템플릿
Kiểm tra | Validate | 检查 | 検証 | 검사
Dùng cho phòng | Use in this room | 用于本房间 | この部屋で使う | 이 방에서 사용
Về map gốc | Back to stock maps | 返回原版地图 | 標準マップへ戻す | 기본 맵으로
Xuất .json | Export .json | 导出 .json | .jsonを書き出す | .json 내보내기
Nhập file | Import file | 导入文件 | ファイルを読み込む | 파일 가져오기
Cộng đồng | Community | 社区 | コミュニティ | 커뮤니티
👍 Bản đồ hay | 👍 Great map | 👍 好地图 | 👍 いいマップ | 👍 좋은 맵
Đã bình chọn bản đồ! | Map vote recorded! | 已为地图投票! | マップに投票しました! | 맵에 투표했습니다!
Tạm dừng | Pause | 暂停 | 一時停止 | 일시정지
Phát | Play | 播放 | 再生 | 재생
Đổi góc | Switch view | 切换视角 | 視点切替 | 시점 변경
Thoát | Exit | 退出 | 終了 | 나가기
Camera tự do | Free camera | 自由视角 | フリーカメラ | 자유 카메라
Bám thú | Follow beast | 跟随动物 | 動物を追う | 동물 따라가기
Bục | Platform | 平台 | プラットフォーム | 플랫폼
Khối | Block | 方块 | ブロック | 블록
Cầu thang | Stairs | 楼梯 | 階段 | 계단
+ Thêm | + Add | + 添加 | + 追加 | + 추가
Rộng | Width | 宽 | 幅 | 너비
Sâu | Depth | 深 | 奥行 | 깊이
Bấm hộp để chọn, kéo để di chuyển, bấm chỗ trống để đặt hộp mới. Chỉ vẽ 1/4 — tự nhân 4. | Click a box to select, drag to move, click empty space to place a new one. Draw one quarter only — it is mirrored x4. | 点击方块选择，拖动移动，点击空白处放置新方块。只需绘制四分之一，自动复制4份。 | ボックスをクリックで選択、ドラッグで移動、空きをクリックで新規配置。1/4だけ描けば4倍に複製されます。 | 상자를 클릭해 선택, 드래그해 이동, 빈 곳을 클릭해 새로 배치. 1/4만 그리면 4배로 복제됩니다.
Xoá | Delete | 删除 | 削除 | 삭제
Tường | Wall | 墙 | 壁 | 벽
Thùng | Crate | 木箱 | 木箱 | 상자
Thông tin | Info | 信息 | 情報 | 정보
Hiện FPS và ping mạng | Show FPS and network ping | 显示 FPS 和网络延迟 | FPS とネットワーク ping を表示 | FPS와 네트워크 핑 표시
Phối hợp đội | Teamwork | 团队配合 | チーム連携 | 팀 협동
Hiện ping của đồng đội | Show teammate pings | 显示队友标记 | チームメイトのピンを表示 | 팀원 핑 표시
Hiện nút Ping và Chat nhanh | Show Ping and Quick chat buttons | 显示标记和快捷聊天按钮 | ピンとクイックチャットのボタンを表示 | 핑과 빠른 채팅 버튼 표시
Trong trận | In match | 对局中 | 試合中 | 경기 중
Hiện vương miện treo thưởng | Show bounty crowns | 显示悬赏皇冠 | 懸賞の王冠を表示 | 현상금 왕관 표시
Killcam sau khi rơi khỏi bản đồ | Killcam after falling off the map | 掉出地图后的击杀回放 | マップ外へ落ちた後のキルカム | 맵 밖으로 떨어진 뒤 킬캠
Replay trận đấu mở từ màn hình kết thúc. Camera tự do dùng WASD, Q và E, giữ Shift để di chuyển nhanh. | Match replays open from the end screen. Free camera uses WASD, Q and E, hold Shift to move faster. | 对局回放可在结算界面打开。自由视角使用 WASD、Q 和 E，按住 Shift 加速。 | リプレイは結果画面から開けます。フリーカメラは WASD、Q、E で操作し、Shift 長押しで高速移動します。 | 리플레이는 결과 화면에서 열 수 있습니다. 자유 카메라는 WASD, Q, E를 사용하며 Shift를 누르면 빨라집니다.
Ping cho đồng đội | Ping for teammates | 给队友标记 | チームメイトにピン | 팀원에게 핑
Chat nhanh | Quick chat | 快捷聊天 | クイックチャット | 빠른 채팅
Giữ để mở chat nhanh, bấm 1 đến 8 để gửi | Hold to open quick chat, press 1 to 8 to send | 按住打开快捷聊天，按 1 到 8 发送 | 長押しでクイックチャット、1〜8 で送信 | 길게 눌러 빠른 채팅을 열고 1~8로 전송
Giữ để mở emote | Hold to open emotes | 按住打开表情 | 長押しでエモート | 길게 눌러 이모트 열기
Chat | Chat | 聊天 | チャット | 채팅
Cài đặt trong trận | In match settings | 对局设置 | 試合中の設定 | 경기 중 설정
Chuột giữa | Middle mouse | 鼠标中键 | マウス中ボタン | 마우스 가운데 버튼
Thông số mạng và bật/tắt dự đoán | Network stats and prediction toggle | 网络信息与预测开关 | ネットワーク情報と予測の切り替え | 네트워크 정보 및 예측 전환
Vẽ một phần tư bản đồ, game tự nhân thành bốn góc đối xứng cho bốn đội. Chỉ dùng khối màu, không dùng model ngoài. | Draw one quarter of the map and the game mirrors it into four symmetric corners for the four teams. Colored blocks only, no external models. | 绘制四分之一的地图，游戏会自动镜像成四个对称的角分给四支队伍。只能使用彩色方块，不支持外部模型。 | マップの四分の一を描くと、ゲームが四チーム分の対称な四つの角に複製します。色付きブロックのみで、外部モデルは使えません。 | 맵의 4분의 1만 그리면 게임이 네 팀을 위한 대칭 모서리 네 개로 복제합니다. 색 블록만 사용하며 외부 모델은 쓸 수 없습니다.
Bấm hộp để chọn, kéo để di chuyển, bấm chỗ trống để đặt hộp mới. Chỉ vẽ 1/4, tự nhân 4. | Click a box to select, drag to move, click empty space to place a new one. Draw one quarter only, it is mirrored four times. | 点击方块选择，拖动移动，点击空白处放置新方块。只需绘制四分之一，会自动复制四份。 | ボックスをクリックで選択、ドラッグで移動、空きをクリックで新規配置。四分の一だけ描けば四倍に複製されます。 | 상자를 클릭해 선택, 드래그해 이동, 빈 곳을 클릭해 새로 배치합니다. 1/4만 그리면 4배로 복제됩니다.
Ba hiệp, mỗi hiệp ba phút. Đội thấp điểm nhất bị loại sau hiệp một và hai, đội thắng hiệp cuối là nhà vô địch. | Three rounds of three minutes. The lowest scoring team is out after rounds one and two, and the winner of the last round is champion. | 共三回合，每回合三分钟。第一、二回合后得分最低的队伍被淘汰，最后一回合的获胜队伍为冠军。 | 三ラウンド、各三分。ラウンド一と二のあと最も得点の低いチームが脱落し、最終ラウンドの勝者がチャンピオンです。 | 세 라운드, 라운드당 3분. 1, 2라운드 뒤에 점수가 가장 낮은 팀이 탈락하고, 마지막 라운드 우승 팀이 챔피언입니다.
Ba hiệp, đội thấp điểm nhất bị loại sau hiệp một và hai. | Three rounds, the lowest scoring team is out after rounds one and two. | 共三回合，第一、二回合后得分最低的队伍被淘汰。 | 三ラウンド制。ラウンド一と二のあと最も得点の低いチームが脱落します。 | 세 라운드. 1, 2라운드 뒤에 점수가 가장 낮은 팀이 탈락합니다.
Đóng | Close | 关闭 | 閉じる | 닫기
Không kết nối được máy chủ để tải replay | Could not reach the server to load the replay | 无法连接服务器加载回放 | リプレイを読み込むサーバーに接続できません | 리플레이를 불러올 서버에 연결할 수 없습니다
Máy chủ không trả về file replay (cần chuyển tiếp đường /replay tới máy chủ game) | The server did not return a replay file (the /replay path must be forwarded to the game server) | 服务器没有返回回放文件（需要把 /replay 路径转发到游戏服务器） | サーバーがリプレイファイルを返しませんでした（/replay をゲームサーバーへ転送する必要があります） | 서버가 리플레이 파일을 반환하지 않았습니다(/replay 경로를 게임 서버로 전달해야 합니다)
Thử thách | Challenges | 挑战 | チャレンジ | 도전 과제
Album thú | Beast album | 动物图鉴 | 動物アルバム | 동물 앨범
Thử thách ngày | Daily challenges | 每日挑战 | デイリーチャレンジ | 일일 도전
Thử thách tuần | Weekly challenges | 每周挑战 | ウィークリーチャレンジ | 주간 도전
Làm mới sau | Resets in | 刷新倒计时 | リセットまで | 초기화까지
Chưa chơi | Not played yet | 尚未游玩 | 未プレイ | 아직 안 함
Hoàn thành thử thách để mở khung tên "Thử Thách" (5 thử thách). Tiến trình lưu theo ví nếu đã kết nối. | Complete challenges to unlock the "Challenger" name frame (5 challenges). Progress is saved to your wallet when connected. | 完成挑战可解锁"挑战者"名称框(5 个挑战)。连接钱包后进度按钱包保存。 | チャレンジを達成すると「チャレンジャー」名前フレームが解放(5個)。ウォレット接続時は進捗がウォレットに保存されます。 | 도전을 완료하면 "도전자" 이름 프레임이 열립니다(5개). 지갑을 연결하면 진행도가 지갑에 저장됩니다.
Bậc Thầy Thử Thách | Challenge Master | 挑战大师 | チャレンジマスター | 도전 마스터
Thử Thách | Challenger | 挑战者 | チャレンジャー | 도전자
Đồng | Bronze | 青铜 | ブロンズ | 브론즈
Kim Cương | Diamond | 钻石 | ダイヤモンド | 다이아몬드
Lửa | Fire | 火焰 | ファイア | 불꽃
Băng | Ice | 冰霜 | アイス | 얼음
Sấm Sét | Thunder | 雷电 | サンダー | 번개
Neon | Neon | 霓虹 | ネオン | 네온
Rồng Vàng | Golden Dragon | 金龙 | ゴールデンドラゴン | 황금 용
Cầu Vồng | Rainbow | 彩虹 | レインボー | 무지개
Sao Lấp Lánh | Twinkle Stars | 闪耀星星 | きらめく星 | 반짝이는 별
Trái Tim | Hearts | 爱心 | ハート | 하트
Lửa Cháy | Flames | 烈焰 | フレイム | 화염
Tuyết Rơi | Snowfall | 飘雪 | 降る雪 | 눈송이
Bong Bóng | Bubbles | 泡泡 | バブル | 거품
Lá Rơi | Falling Leaves | 落叶 | 落ち葉 | 낙엽
Tia Điện | Sparks | 电光 | スパーク | 전기 스파크
Hào Quang | Aura | 光环 | オーラ | 오라
Bóng Ma | Wisps | 幽灵 | ウィスプ | 도깨비불
Băng Giá | Ice | 冰霜 | アイス | 빙하
Dung Nham | Lava | 熔岩 | ラヴァ | 용암
Rừng Xanh | Forest | 青林 | フォレスト | 숲
Hoàng Hôn | Sunset | 黄昏 | サンセット | 석양
Đại Dương | Ocean | 海洋 | オーシャン | 바다
Kẹo Ngọt | Candy | 糖果 | キャンディ | 캔디
Bạch Kim | Platinum | 铂金 | プラチナ | 플래티넘
Ngọc Lục Bảo | Emerald | 祖母绿 | エメラルド | 에메랄드
Hồng Ngọc | Ruby | 红宝石 | ルビー | 루비
Bạc Sáng | Bright Silver | 亮银 | ブライトシルバー | 밝은 은색
Đồng Cổ | Antique Bronze | 古铜 | アンティークブロンズ | 고동색
Ma Quái | Spooky | 诡异 | スプーキー | 으스스
Mật Ong | Honey | 蜂蜜 | ハニー | 꿀
Oải Hương | Lavender | 薰衣草 | ラベンダー | 라벤더
Bạc Hà | Mint | 薄荷 | ミント | 민트
San Hô | Coral | 珊瑚 | コーラル | 산호
Cyber Punk | Cyberpunk | 赛博朋克 | サイバーパンク | 사이버펑크
Lá Thu | Autumn Leaf | 秋叶 | 秋の葉 | 가을 낙엽
Cực Quang | Aurora | 极光 | オーロラ | 오로라
Vào | Join | 加入 | 参加 | 입장
Đang chờ | Waiting | 等待中 | 待機中 | 대기 중
Đang chơi | In Match | 比赛中 | 試合中 | 경기 중
phút | min | 分钟 | 分 | 분
Thoát game? | Quit game? | 退出游戏? | ゲームを終了? | 게임을 종료할까요?
Bạn có chắc muốn thoát không? | Are you sure you want to quit? | 确定要退出吗? | 本当に終了しますか? | 정말 종료하시겠습니까?
Mật khẩu (4–20 ký tự) | Password (4–20 chars) | 密码(4–20 个字符) | パスワード(4〜20文字) | 비밀번호(4–20자)
Mua | Buy | 购买 | 購入 | 구매
Khóa | Locked | 未解锁 | ロック中 | 잠김
Xem thử | Preview | 预览 | プレビュー | 미리보기
Mặc định | Default | 默认 | デフォルト | 기본
Không khung | No Frame | 无边框 | フレームなし | 프레임 없음
Không hiệu ứng | No Effect | 无特效 | エフェクトなし | 효과 없음
Thanh nhanh có 1–10 emote | Quick bar holds 1–10 emotes | 快捷栏可放 1–10 个表情 | クイックバーは1〜10個 | 퀵 바는 1–10개
Cửa hàng trả phí không khả dụng ở chế độ này | The paid shop isn't available in this mode | 此模式下无法使用付费商店 | このモードでは有料ショップは使えません | 이 모드에서는 유료 상점을 쓸 수 없습니다
Đang xác minh… | Verifying… | 验证中… | 確認中… | 확인 중…
Đã mở khóa vật phẩm! | Item unlocked! | 物品已解锁! | アイテム解放! | 아이템 잠금 해제!
Đã mở | Unlocked | 已解锁 | 解放済み | 해금됨
BẬT | ON | 开 | ON | ON
TẮT | OFF | 关 | OFF | OFF
đang bán | selling | 出售中 | 売却中 | 판매 중
bán dở | half sold | 半售 | 売却途中 | 판매 중단
chờ | wait | 等待 | 待機 | 대기
Xoay ngang điện thoại để chơi | Rotate your phone to landscape to play | 请横屏游玩 | 横向きにして遊んでね | 가로 모드로 돌려서 플레이하세요
Shop/mint NFT: làm ở giai đoạn tiếp theo (xem README) | Shop/NFT minting: coming in a later phase (see README) | 商店/NFT 铸造: 将在后续阶段推出(见 README) | ショップ/NFTミント: 次のフェーズで対応(READMEを参照) | 상점/NFT 민팅: 다음 단계에서 제공(README 참고)
Sai mật khẩu | Wrong password | 密码错误 | パスワードが違います | 비밀번호가 틀렸습니다
Không vào lại được trận | Could not rejoin the match | 无法重新加入比赛 | 試合に復帰できませんでした | 경기에 다시 참가할 수 없습니다
Phòng private: chỉ xem được khi cùng mạng | Private room: spectate only from the same network | 私人房间: 仅同一网络可观战 | プライベートルーム: 同じネットワークからのみ観戦可 | 비공개 방: 같은 네트워크에서만 관전 가능
Không khả dụng tại khu vực của bạn | Not available in your region | 您所在地区不可用 | お住まいの地域では利用できません | 해당 지역에서는 사용할 수 없습니다
Kết nối ví không khả dụng ở chế độ này | Wallet connection is unavailable in this mode | 此模式下无法连接钱包 | このモードではウォレット接続は使えません | 이 모드에서는 지갑 연결을 사용할 수 없습니다
Không khả dụng | Unavailable | 不可用 | 利用できません | 사용할 수 없음
Cửa hàng không khả dụng ở chế độ này | The shop is unavailable in this mode | 此模式下商店不可用 | このモードではショップは使えません | 이 모드에서는 상점을 사용할 수 없습니다
Vật phẩm này không bán | This item is not for sale | 此物品不出售 | このアイテムは販売していません | 이 아이템은 판매하지 않습니다
Nonce/chữ ký không hợp lệ hoặc đã dùng — hãy thanh toán lại | Invalid or already-used nonce/signature — please pay again | Nonce/签名无效或已使用 — 请重新支付 | Nonce/署名が無効、または使用済みです — もう一度お支払いください | Nonce/서명이 유효하지 않거나 이미 사용됨 — 다시 결제하세요
Shop chưa được cấu hình (SERVER_KEYPAIR) | Shop is not configured (SERVER_KEYPAIR) | 商店未配置 (SERVER_KEYPAIR) | ショップが未設定です (SERVER_KEYPAIR) | 상점이 설정되지 않았습니다 (SERVER_KEYPAIR)
Mint skin thất bại — đã nhận tiền, liên hệ hỗ trợ kèm chữ ký | Skin mint failed — payment received, contact support with your signature | 皮肤铸造失败 — 已收款, 请携带签名联系客服 | スキンのミントに失敗 — 入金済み。署名を添えてサポートへ連絡してください | 스킨 민팅 실패 — 결제는 확인됨, 서명과 함께 고객지원에 문의하세요
Vote trả phí không khả dụng ở chế độ này | Paid voting is unavailable in this mode | 此模式下无法付费投票 | このモードでは有料投票は使えません | 이 모드에서는 유료 투표를 사용할 수 없습니다
Người đang chơi chỉ có phiếu miễn phí (chống pay-to-win) | Players only get free votes (anti pay-to-win) | 玩家只有免费投票(防止付费变强) | プレイヤーは無料投票のみ(課金優位防止) | 플레이어는 무료 투표만 가능(페이투윈 방지)
Gió nổi! | The wind is rising! | 起风了! | 風が出てきた! | 바람이 불기 시작했다!
Bục giữa sắp sập! | The center platform is about to collapse! | 中央平台即将坍塌! | 中央の足場がもうすぐ崩れる! | 중앙 발판이 곧 무너집니다!
Chế độ chống nóng máy (nhẹ + 30 FPS) | Anti-overheat mode (light + 30 FPS) | 防过热模式(低画质 + 30 帧) | 発熱対策モード(軽量 + 30FPS) | 발열 방지 모드(경량 + 30FPS)
Nút Chộp: chạm để giữ / chạm lại để thả | Grab button: tap to hold / tap again to release | 抓取按钮: 点一下保持 / 再点一下松开 | つかみボタン: タップで保持 / もう一度タップで解除 | 잡기 버튼: 한 번 누르면 유지 / 다시 누르면 해제
Đã đồng bộ skin NFT từ ví | Synced NFT skins from your wallet | 已从钱包同步 NFT 皮肤 | ウォレットからNFTスキンを同期しました | 지갑에서 NFT 스킨을 동기화했습니다
Đã vào lại trận | Rejoined the match | 已重新加入比赛 | 試合に復帰しました | 경기에 다시 참가했습니다
Điểm Fan | Fan points | 粉丝积分 | ファンポイント | 팬 포인트
Thanh Hype | Hype bar | 热度条 | 盛り上がりゲージ | 열기 게이지
Theo dõi | Follow | 跟随 | 追従 | 따라가기
Tự do | Free | 自由 | フリー | 자유
Đạo diễn | Director | 导播 | ディレクター | 감독
Dự đoán | Predictions | 预测 | 予想 | 예측
Cổ vũ | Cheer | 加油 | 応援 | 응원
Khán giả | Spectators | 观众 | 観客 | 관객
Khoá sau | Locks in | 锁定倒计时 | 締切まで | 마감까지
Đã khoá | Locked | 已锁定 | 締切済 | 마감됨
Hoàn điểm | Refunded | 已退还 | 返還済 | 환불됨
Đã đặt | Staked | 已押注 | 賭け済 | 베팅됨
Bạn đúng! | You won! | 猜对了！ | 的中！ | 적중!
Chưa đúng | Missed | 没猜中 | ハズレ | 빗나감
Đang ôm rương | Carrying chest | 正在搬箱 | 宝箱運搬中 | 상자 운반 중
Đang bán | Selling | 出售中 | 売却中 | 판매 중
Sự kiện kế tiếp | Next event | 下一个事件 | 次のイベント | 다음 이벤트
Đội nào thắng trận? | Which team wins? | 哪支队伍会获胜？ | どのチームが勝つ？ | 어느 팀이 이길까요?
Đội nào bán Kho Báu kế tiếp? | Which team sells the next treasure? | 哪支队伍会卖出下一个宝藏？ | 次に宝物を売るのはどのチーム？ | 다음 보물을 파는 팀은?
Sự kiện nào sẽ được chọn? | Which event will be chosen? | 哪个事件会被选中？ | どのイベントが選ばれる？ | 어떤 이벤트가 선택될까요?
Có | Yes | 是 | はい | 예
Không | None | 无 | なし | 없음
Replay quá dài nên một phần đã bị lược bớt | The replay was too long, so part of it was trimmed | 回放过长，部分内容已被精简 | リプレイが長すぎるため一部が省略されました | 리플레이가 너무 길어 일부가 생략되었습니다
Mất kết nối đồ hoạ, đang thử khôi phục… | Graphics context lost, recovering… | 图形上下文丢失，正在恢复… | 描画コンテキスト喪失、復旧中… | 그래픽 컨텍스트 손실, 복구 중…
Đồ hoạ đã khôi phục | Graphics restored | 图形已恢复 | 描画が復旧しました | 그래픽이 복구되었습니다
Máy chủ sắp khởi động lại, trận này sẽ dừng. Xin lỗi bạn! | The server is about to restart and this match will stop. Sorry! | 服务器即将重启，本局将中止。抱歉！ | サーバーが再起動するため、この試合は中断されます。ごめんなさい！ | 서버가 곧 재시작되어 이 경기가 중단됩니다. 죄송합니다!
Chơi ngay | Play now | 立即游戏 | すぐ遊ぶ | 바로 플레이
Luyện tập | Practice | 练习 | 練習 | 연습
Bạn | You | 你 | あなた | 나
Trận đấu | Match | 比赛 | 試合 | 경기
Tuỳ chọn thêm | More options | 更多选项 | その他の設定 | 추가 옵션
Bản đồ chọn trong phòng chờ. | Pick the map in the lobby. | 在大厅选择地图。 | マップはロビーで選びます。 | 맵은 대기실에서 고릅니다.
Bỏ qua | Skip | 跳过 | スキップ | 건너뛰기
Ra menu | Back to menu | 返回菜单 | メニューへ | 메뉴로
Hoàn thành hướng dẫn! | Tutorial complete! | 教程完成！ | チュートリアル完了！ | 튜토리얼 완료!
Nhảy lên thùng hoặc bục | Jump onto a crate or platform | 跳上箱子或平台 | 箱や台にジャンプ | 상자나 단상 위로 점프
Đi tới rương để nhặt | Walk up to a chest to pick it up | 靠近宝箱即可拾取 | 宝箱に近づいて拾う | 상자에 다가가 주우세요
Mang rương vào vòng bán ở két đội mình | Bring the chest into your team's sell ring | 把宝箱带进本队的出售圈 | 宝箱を自チームの売却エリアへ運ぶ | 상자를 우리 팀 판매 구역으로 옮기기
Đấm bot 3 lần (kẻ bị đấm sẽ choáng) | Punch a bot 3 times (a punched foe gets dazed) | 打机器人3次（被打中会眩晕） | ボットを3回殴る（殴られると気絶） | 봇을 3번 때리기 (맞으면 기절)
Tóm một bot hoặc bám mép thùng | Grab a bot or hang from a crate edge | 抓住机器人或挂在箱子边缘 | ボットをつかむか箱の縁にぶら下がる | 봇을 잡거나 상자 가장자리에 매달리기
Kéo cần bên trái để chạy | Drag the left stick to run | 拖动左侧摇杆奔跑 | 左のスティックで走る | 왼쪽 스틱으로 달리기
Bấm nút Nhảy | Tap the Jump button | 点按跳跃按钮 | ジャンプボタンを押す | 점프 버튼 누르기
Kéo cần di chuyển lại gần rương | Move the stick to approach the chest | 用摇杆靠近宝箱 | スティックで宝箱に近づく | 스틱으로 상자에 다가가세요
Chạy vào vòng bán màu đội | Run into the team-coloured sell ring | 跑进队伍颜色的出售圈 | チーム色の売却エリアへ走る | 팀 색 판매 구역으로 달리기
Bấm nút Đấm | Tap the Punch button | 点按拳击按钮 | パンチボタンを押す | 펀치 버튼 누르기
Giữ nút Tóm | Hold the Grab button | 按住抓取按钮 | つかむボタンを長押し | 잡기 버튼 길게 누르기
Xong rồi! Bạn đã biết cách chơi. | Done! You know how to play. | 完成！你已经会玩了。 | 完了！遊び方はバッチリです。 | 완료! 이제 플레이 방법을 알아요.
Ra menu để vào trận thật, hoặc cứ chơi tiếp cho quen tay. | Head to the menu for a real match, or keep playing to get the feel. | 返回菜单开始正式比赛，或继续练习熟悉手感。 | メニューで本番へ。続けて練習してもOK。 | 메뉴에서 실전을 시작하거나 계속 연습하세요.
Cần trái | Left stick | 左摇杆 | 左スティック | 왼쪽 스틱
Cần phải | Right stick | 右摇杆 | 右スティック | 오른쪽 스틱
Xoay camera | Rotate camera | 旋转镜头 | カメラ回転 | 카메라 회전
Tay cầm (đang kết nối) | Gamepad (connected) | 手柄（已连接） | ゲームパッド（接続中） | 게임패드 (연결됨)
Tay cầm (chưa phát hiện) | Gamepad (not detected) | 手柄（未检测到） | ゲームパッド（未検出） | 게임패드 (감지 안 됨)
Trợ năng | Accessibility | 无障碍 | アクセシビリティ | 접근성
Giảm rung và nháy (tắt rung camera, dừng khung hình) | Reduce shake and flashes (no camera shake, no hit-stop) | 减少抖动和闪烁（关闭镜头抖动与顿帧） | 揺れと点滅を減らす（カメラ揺れ・ヒットストップなし） | 흔들림·깜빡임 줄이기 (카메라 흔들림·히트스톱 끔)
Ký hiệu hình cho từng đội (người mù màu) | Shape symbols for each team (colour-blind) | 为每支队伍添加形状符号（色盲） | チームごとの形状記号（色覚対応） | 팀별 도형 기호 (색약용)
Cỡ giao diện | Interface size | 界面大小 | UIサイズ | 인터페이스 크기
Cỡ nút cảm ứng | Touch button size | 触控按钮大小 | タッチボタンのサイズ | 터치 버튼 크기
Gửi số liệu hiệu năng ẩn danh khi hết trận (giúp tối ưu game) | Send anonymous performance stats after each match (helps us optimise) | 赛后发送匿名性能数据（帮助我们优化） | 試合後に匿名の性能データを送信（最適化に役立ちます） | 경기 후 익명 성능 데이터 전송 (최적화에 도움)
Đang tải… | Loading… | 加载中… | 読み込み中… | 로딩 중…
Máy chủ đang đầy, thử lại sau ít phút | The server is full, please try again in a few minutes | 服务器已满，请几分钟后再试 | サーバーが満員です。数分後にもう一度お試しください | 서버가 가득 찼습니다. 잠시 후 다시 시도해 주세요
Máy tính | Computer | 电脑 | パソコン | 컴퓨터
Điện thoại | Phone | 手机 | スマホ | 휴대폰
Cỡ | Size | 大小 | サイズ | 크기
Đặt lại mục này | Reset this item | 重置此项 | この項目をリセット | 이 항목 초기화
Đặt lại tất cả | Reset all | 全部重置 | すべてリセット | 모두 초기화
Xong | Done | 完成 | 完了 | 완료
Chạm vào một phần tử để chọn | Tap an element to select it | 点按一个元素进行选择 | 要素をタップして選択 | 요소를 눌러 선택
Bố cục | Layout | 布局 | レイアウト | 레이아웃
Chỉnh vị trí và cỡ từng nút (máy tính và điện thoại) | Adjust position and size of each button (computer and phone) | 调整每个按钮的位置和大小（电脑和手机） | 各ボタンの位置とサイズを調整（PC・スマホ） | 각 버튼의 위치와 크기 조정 (컴퓨터·휴대폰)
Điểm đội | Team scores | 队伍分数 | チームスコア | 팀 점수
Đồng hồ | Clock | 时钟 | 時計 | 시계
Nút cài đặt | Settings button | 设置按钮 | 設定ボタン | 설정 버튼
Gợi ý hành động | Action hint | 操作提示 | 操作ヒント | 행동 힌트
Lõi đang có | Active cores | 当前核心 | 発動中のコア | 보유 코어
Cần di chuyển | Move stick | 移动摇杆 | 移動スティック | 이동 스틱
Nút Đấm | Punch button | 拳击按钮 | パンチボタン | 펀치 버튼
Nút Tóm | Grab button | 抓取按钮 | つかむボタン | 잡기 버튼
Nút Nhảy | Jump button | 跳跃按钮 | ジャンプボタン | 점프 버튼
Nút Nhào lộn | Dive button | 潜水按钮 | ダイブボタン | 다이브 버튼
Nút Két | Vault button | 保险库按钮 | 金庫ボタン | 금고 버튼
Nút Emote | Emote button | 表情按钮 | エモートボタン | 이모트 버튼
Nút Ping | Ping button | 标记按钮 | ピンボタン | 핑 버튼
Nút Chat nhanh | Quick chat button | 快捷聊天按钮 | クイックチャットボタン | 빠른 채팅 버튼
Nút Chat | Chat button | 聊天按钮 | チャットボタン | 채팅 버튼
Lõi mẫu | Sample core | 示例核心 | サンプルコア | 샘플 코어
Chỉ khán giả mới donate được (người chơi không được, chống pay-to-win) | Only spectators can donate (players cannot, anti pay-to-win) | 只有观众可以赠送（玩家不可，防止付费获胜） | ドネートできるのは観客のみ（プレイヤー不可・課金有利防止） | 관전자만 후원할 수 있습니다 (플레이어 불가, 페이투윈 방지)
Donate không khả dụng ở chế độ này | Donations are unavailable in this mode | 此模式下无法赠送 | このモードではドネートできません | 이 모드에서는 후원할 수 없습니다
Gói không hợp lệ | Invalid pack | 无效的礼包 | 無効なパック | 잘못된 패키지
Phòng đang không nhận donate | Room is not accepting donations | 当前房间未开启打赏 | このルームはドネート非対応 | 이 방은 후원을 받지 않습니다
Không thấy giao dịch donate hợp lệ | No valid donation transaction found | 未找到有效的赠送交易 | 有効なドネート取引が見つかりません | 유효한 후원 거래를 찾을 수 없습니다
Chủ phòng huỷ các dự đoán (hoàn điểm) | The host cancelled the predictions (points refunded) | 房主取消了预测（返还积分） | ホストが予想を取り消しました（ポイント返却） | 방장이 예측을 취소했습니다 (포인트 환불)
Sai mã phòng hoặc khoá overlay | Wrong room code or overlay key | 房间代码或覆盖层密钥错误 | ルームコードまたはオーバーレイキーが違います | 방 코드 또는 오버레이 키가 잘못되었습니다
Chủ phòng tạm dừng nhận donate | The host paused donations | 房主暂停了接收赠送 | ホストがドネートを一時停止しました | 방장이 후원을 일시 중지했습니다
Chủ phòng mở lại donate | The host resumed donations | 房主恢复了赠送 | ホストがドネートを再開しました | 방장이 후원을 다시 열었습니다
Đã chép link overlay OBS | OBS overlay link copied | 已复制 OBS 覆盖层链接 | OBSオーバーレイのリンクをコピーしました | OBS 오버레이 링크를 복사했습니다
Đang ký giao dịch… | Signing transaction… | 正在签署交易… | 取引に署名中… | 거래 서명 중…
Donate | Donate | 赠送 | ドネート | 후원
Gửi | Send | 发送 | 送信 | 보내기
Tin nhắn (tuỳ chọn) | Message (optional) | 留言（可选） | メッセージ（任意） | 메시지 (선택)
Chưa có vote sự kiện đang mở | No event vote is open | 当前没有进行中的事件投票 | 開催中のイベント投票はありません | 진행 중인 이벤트 투표가 없습니다
100% cho dự án | 100% to the project | 100% 归项目 | 100%プロジェクトへ | 100% 프로젝트로
Pháo hoa | Fireworks | 烟花 | 花火 | 불꽃놀이
Gọi sự kiện | Call event | 召唤事件 | イベント呼び出し | 이벤트 호출
Sự kiện ngay | Instant event | 立即事件 | 即時イベント | 즉시 이벤트
Donate và streamer | Donations and streaming | 赠送与直播 | ドネートと配信 | 후원 및 스트리밍
Nhận donate | Accept donations | 接收赠送 | ドネートを受ける | 후원 받기
Hiện tên | Show name | 显示名字 | 名前を表示 | 이름 표시
Hiện tin nhắn | Show messages | 显示留言 | メッセージを表示 | 메시지 표시
Lấy link overlay OBS | Copy OBS overlay link | 复制 OBS 覆盖层链接 | OBSオーバーレイURL取得 | OBS 오버레이 링크 복사
Công cụ chủ phòng | Host tools | 房主工具 | ホストツール | 방장 도구
Tạm dừng donate | Pause donations | 暂停赠送 | ドネート一時停止 | 후원 일시 중지
Mở lại donate | Resume donations | 恢复赠送 | ドネート再開 | 후원 다시 열기
Huỷ dự đoán (hoàn điểm) | Cancel predictions (refund) | 取消预测（返还） | 予想を取り消し（返却） | 예측 취소 (환불)
Đã gửi donate, đang chờ xác nhận trên chain… | Donation sent, waiting for on-chain confirmation… | 赠送已发送，等待链上确认… | ドネートを送信しました。オンチェーン確認待ち… | 후원을 보냈습니다. 온체인 확인 대기 중…
Máy có vẻ đang nóng hoặc quá tải: đã bật Chế độ chống nóng (có thể tắt trong Cài đặt) | The device seems hot or overloaded: Cooling mode was turned on (you can turn it off in Settings) | 设备似乎过热或负载过高：已开启防发热模式（可在设置中关闭） | 端末が高温または高負荷のようです：冷却モードをオンにしました（設定でオフにできます） | 기기가 뜨겁거나 과부하 상태입니다: 발열 방지 모드를 켰습니다 (설정에서 끌 수 있음)
Chế độ một tay (cần gạt và nút gom về phía ngón cái phải) | One-handed mode (stick and buttons grouped near the right thumb) | 单手模式（摇杆和按钮集中到右手拇指附近） | 片手モード（スティックとボタンを右親指側に集約） | 한 손 모드 (스틱과 버튼을 오른쪽 엄지 쪽으로 모음)
Xem trận | Watch | 观战 | 観戦 | 관전
Tất cả | All | 全部 | すべて | 전체
Có donate | Donate ON | 开启打赏 | ドネートあり | 후원 활성
Sắp kết thúc | Ending soon | 即将结束 | まもなく終了 | 곧 종료
Không donate | No donate | 无打赏 | ドネートなし | 후원 없음
Chưa có trận nào đang diễn ra | No live matches right now | 当前没有进行中的比赛 | 現在進行中の試合はありません | 현재 진행 중인 경기가 없습니다
Không có trận phù hợp | No matching matches | 没有符合条件的比赛 | 条件に合う試合がありません | 일치하는 경기가 없습니다
Đổi thú: | Beast: | 更换动物: | 動物: | 동물:
Đổi Thú | Change Beast | 更换动物 | どうぶつ変更 | 동물 변경
Đổi thú | Change beast | 更换动物 | 動物を変更 | 동물 변경
CHƠI NGAY | PLAY NOW | 立即开始 | 今すぐプレイ | 지금 플레이
Phòng chơi | Rooms | 房间 | ルーム | 방
Phòng mở | Open rooms | 开放房间 | 公開ルーム | 공개 방
Hồ sơ | Profile | 个人资料 | プロフィール | 프로필
Tổng quan | Overview | 概览 | 概要 | 개요
Tủ Thú | Beast Locker | 动物仓库 | 動物ロッカー | 동물 보관함
Tài khoản & Ví | Account & Wallet | 账号与钱包 | アカウント＆ウォレット | 계정 및 지갑
Khách | Guest | 游客 | ゲスト | 게스트
Chế độ Khách | Guest mode | 游客模式 | ゲストモード | 게스트 모드
Người chơi mới | New player | 新玩家 | 新規プレイヤー | 신규 플레이어
Lưu tên | Save name | 保存名字 | 名前を保存 | 이름 저장
Đã lưu tên hiển thị | Display name saved | 已保存显示名 | 表示名を保存しました | 표시 이름이 저장되었습니다
Trận đã chơi | Matches played | 已玩场次 | プレイ試合数 | 플레이한 경기
Kho Báu đã bán | Treasures sold | 已售宝藏 | 売却した宝物 | 판매한 보물
Thử thách xong | Challenges done | 已完成挑战 | 達成チャレンジ | 완료한 도전
Huy hiệu vô địch | Champion badges | 冠军徽章 | チャンピオンバッジ | 챔피언 배지
Tuỳ biến thêm | Customize more | 更多装扮 | さらにカスタマイズ | 더 꾸미기
Tài khoản ZoozDays | ZoozDays Account | ZoozDays 账号 | ZoozDays アカウント | ZoozDays 계정
Đăng nhập | Log in | 登录 | ログイン | 로그인
Tạo tài khoản | Create account | 创建账号 | アカウント作成 | 계정 만들기
Đăng ký | Sign up | 注册 | 登録 | 가입
Đăng xuất | Log out | 退出登录 | ログアウト | 로그아웃
Đổi bản đồ | Change map | 更换地图 | マップ変更 | 맵 변경
Chọn bản đồ | Choose map | 选择地图 | マップを選択 | 맵 선택
Bản đồ khởi đầu | Starting map | 初始地图 | 開始マップ | 시작 맵
Tự điền Bot | Fill with Bots | 自动填充机器人 | ボット補充 | 봇 자동 채우기
Ban đêm | Night mode | 夜间模式 | ナイトモード | 야간 모드
Công khai | Public | 公开 | 公開 | 공개
Riêng tư | Private | 私密 | 非公開 | 비공개
Tạo phòng ngay | Create room | 立即创建房间 | ルームを作成 | 방 만들기
Tạo phòng đầu tiên | Create the first room | 创建第一个房间 | 最初のルームを作成 | 첫 번째 방 만들기
Cài đặt phòng & Donate | Room & Donate settings | 房间与打赏设置 | ルーム＆ドネート設定 | 방 및 후원 설정
Cài đặt phòng | Room settings | 房间设置 | ルーム設定 | 방 설정
Thú của bạn | Your beast | 你的动物 | 自分の動物 | 내 동물
Chế độ Đại tiệc | Grand Feast mode | 大宴会模式 | 大宴会モード | 대잔치 모드
CHỌN LÕI | PICK CORE | 选择核心 | コア選択 | 코어 선택
Bấm phím 1 · 2 · 3 hoặc chạm | Press 1 · 2 · 3 or tap | 按 1 · 2 · 3 或点击 | 1・2・3キーまたはタップ | 1 · 2 · 3 키 또는 탭
Đã chọn | Picked | 已选择 | 選択済み | 선택됨
Lõi Đội | Team Core | 团队核心 | チームコア | 팀 코어
Lõi Map | Map Core | 地图核心 | マップコア | 맵 코어
Về màn hình chính | Back to Home | 返回主页 | ホームへ戻る | 홈으로
Bản đồ hay | Great map | 好地图 | いいマップ | 좋은 맵
Đặt tên nhân vật | Set player name | 设置角色名 | プレイヤー名を設定 | 플레이어 이름 설정
Vào trận | Enter match | 进入比赛 | 試合に入る | 경기 입장
Vào tập | Start practice | 开始练习 | 練習を始める | 연습 시작
Kho đồ | Inventory | 背包 | インベントリ | 인벤토리
Chợ Solana | Solana Market | Solana 市场 | Solana市場 | 솔라나 마켓
Rương | Crates | 宝箱 | チェスト | 상자
Chìa khóa | Keys | 钥匙 | 鍵 | 열쇠
Chìa | Keys | 钥匙 | 鍵 | 열쇠
Vật phẩm | Items | 物品 | アイテム | 아이템
Vòng quay | Lucky Wheel | 幸运转盘 | ルーレット | 룰렛
Vé quay | Spins | 抽奖券 | チケット | 티켓
Mua ngay | Buy Now | 立即购买 | 今すぐ購入 | 즉시 구매
Đấu giá | Auctions | 拍卖 | オークション | 경매
Tin của tôi | My Listings | 我的上架 | 出品中 | 내 판매
Thường | Common | 普通 | コモン | 일반
Ít gặp | Uncommon | 精良 | アンコモン | 고급
Cổ Điển | Classic | 经典 | クラシック | 클래식
Rừng Rậm | Jungle | 丛林 | ジャングル | 정글
Hải Tặc | Pirate | 海盗 | パイレーツ | 해적
Cổ Đại | Ancient | 远古 | エンシェント | 고대
Pha Lê | Crystal | 水晶 | クリスタル | 크리스탈
Ma Thuật | Magic | 魔法 | マジック | 마법
Hoàng Gia | Royal | 皇家 | ロイヤル | 로열
Hư Không | Void | 虚空 | ヴォイド | 공허
Rương Cổ Điển | Classic Crate | 经典宝箱 | クラシック宝箱 | 클래식 상자
Rương Rừng Rậm | Jungle Crate | 丛林宝箱 | ジャングル宝箱 | 정글 상자
Rương Hải Tặc | Pirate Crate | 海盗宝箱 | パイレーツ宝箱 | 해적 상자
Rương Băng Giá | Ice Crate | 冰霜宝箱 | アイス宝箱 | 빙하 상자
Rương Dung Nham | Lava Crate | 熔岩宝箱 | ラヴァ宝箱 | 용암 상자
Rương Cổ Đại | Ancient Crate | 远古宝箱 | エンシェント宝箱 | 고대 상자
Rương Pha Lê | Crystal Crate | 水晶宝箱 | クリスタル宝箱 | 크리스탈 상자
Rương Ma Thuật | Magic Crate | 魔法宝箱 | マジック宝箱 | 마법 상자
Rương Hoàng Gia | Royal Crate | 皇家宝箱 | ロイヤル宝箱 | 로열 상자
Rương Hư Không | Void Crate | 虚空宝箱 | ヴォイド宝箱 | 공허 상자
Chìa Sắt | Iron Key | 铁钥匙 | 鉄の鍵 | 철 열쇠
Chìa Đồng | Brass Key | 铜钥匙 | 銅の鍵 | 구리 열쇠
Chìa Cổ Ngữ | Runic Key | 符文钥匙 | ルーンの鍵 | 룬 열쇠
Chìa Bạc Thánh | Silver Key | 圣银钥匙 | 銀の鍵 | 은 열쇠
Chìa Hoàng Kim | Gold Key | 黄金钥匙 | 黄金の鍵 | 황금 열쇠
15 món | 15 Items | 15件物品 | 15種 | 15종
Mở | Open | 开启 | 開く | 열기
Đeo | Equip | 装备 | 装備 | 장착
Đang đeo | Equipped | 已装备 | 装備中 | 장착 중
Bán | Sell | 出售 | 出品 | 판매
Đăng bán | List | 上架 | 出品 | 등록
Mở đấu giá | Start Auction | 开始拍卖 | 出品開始 | 경매 시작
Quay ngay | Spin | 立即抽奖 | 回す | 돌리기
Nhận | Claim | 领取 | 受け取る | 받기
Trên Chợ | Listed | 已上架 | 出品中 | 판매 중
Phí 5% | 5% Fee | 5% 手续费 | 手数料5% | 수수료 5%
Hủy | Cancel | 取消 | キャンセル | 취소
Trúng | Won | 中奖 | 当選 | 당첨
Giá | Price | 价格 | 価格 | 가격
Khởi điểm | Start | 起拍价 | 開始価格 | 시작가
Sàn | Floor | 底价 | 下限 | 하한
Đấu Trường Không Trọng Lực | Zero-Gravity Arena | 零重力竞技场 | 無重力アリーナ | 무중력 아레나
Mưa Vũ Khí Party | Party Weapon Rain | 派对武器雨 | パーティー武器の雨 | 파티 무기 비
Sàn Băng Vô Cực | Endless Ice Floor | 无尽冰面 | 無限の氷床 | 무한 얼음 바닥
Đêm Săn Kho | Vault Hunt Night | 暗夜夺宝 | 暗夜の宝探し | 암흑 보물 사냥
Khu Vực Cấm Địa | Forbidden Zone | 禁区缩圈 | 立ち入り禁止区域 | 금지 구역
Cơn Bão Sa Mạc | Desert Storm | 沙漠风暴 | 砂漠の嵐 | 사막 폭풍
Chợ Đen Tốc Độ | Speed Black Market | 极速黑市 | 高速ブラックマーケット | 스피드 암시장
Cầu Tử Thần | Bridge of Doom | 死亡断桥 | 崩壊ブリッジ | 붕괴의 다리
Kho Báu Ngàn Cân | Heavyweight Treasure | 千斤宝藏 | 超重量トレジャー | 천근 보물
Trường Đấu Siêu Năng | Hyper Skill Arena | 超能竞技场 | 超能力アリーナ | 초능력 아레나
Trọng lực toàn map giảm 35%, mọi cú nhảy và hất văng đều bay bổng hơn | Map gravity -35%, jumps and knockbacks fly higher | 全图重力降低 35%，跳跃与击飞更加飘逸 | マップ全体の重力-35%、ジャンプと吹き飛ばしが滞空 | 맵 전체 중력 -35%, 점프와 넉백이 더 높이 뜹니다
Thùng vũ khí rơi nhanh gấp đôi và tối đa 5 thùng cùng lúc trên sân | Weapon crates drop 2× faster with up to 5 active on the map | 武器箱掉落速度翻倍，场上最多同时存在 5 个 | 武器クレートの落下速度2倍、最大5個同時出現 | 무기 상자 낙하 속도 2배, 최대 5개 동시 출현
Mặt sàn trơn trượt cực mạnh, trượt đà dài khi phanh hoặc đổi hướng | Extreme icy floor — long slides when braking or turning | 地面极度湿滑，急停或转向时会大幅滑行 | 床が超ツルツルになりブレーキや方向転換で大きく滑る | 바닥이 매우 미끄러워 방향 전환 시 길게 미끄러집니다
Sương mù bao phủ toàn bản đồ, giảm tầm nhìn và tăng kịch tính ẩn nấp | Thick fog covers the entire map, reducing vision for stealth plays | 浓雾笼罩全图，视野大幅降低，潜行更刺激 | 霧がマップ全体を覆い、視界低下でステルス戦に | 짙은 안개가 맵 전체를 덮어 시야가 줄어듭니다
Mép bản đồ thu hẹp dần theo thời gian, đứng ngoài vùng an toàn sẽ bị choáng | Safe zone shrinks over time; standing outside stuns you | 地图安全区随时间缩小，站在区外会被眩晕 | 安全地帯が時間経過で縮小し、外にいると気絶 | 안전 구역이 점점 좁아지며 구역 밖은 기절합니다
Cứ 20s nổi gió lớn 4s thổi ngang toàn bản đồ đẩy lệch hướng chạy | Every 20s a 4s gust blows across the map pushing everyone sideways | 每 20 秒刮起 4 秒强风横扫全图，吹偏移动方向 | 20秒ごとに4秒間の強風が吹き全員を押し流す | 20초마다 4초간 강풍이 불어 모두를 밀어냅니다
Thời gian bán Kho Báu giảm 3 giây cho mọi đội, giao tranh dồn dập hơn | Treasure sell time -3s for all teams, sparking nonstop fights | 所有队伍出售宝藏时间减少 3 秒，交战更激烈 | 全チームの売却時間-3秒、激しい乱戦に | 모든 팀 보물 판매 시간 -3초, 격렬한 교전 유발
Các nhịp cầu / bục trung tâm sập định kỳ 5s mỗi 35s (có cảnh báo trước) | Center bridges collapse for 5s every 35s (with warning) | 中心桥梁/平台每 35 秒坍塌 5 秒（提前预警） | 中央の橋や足場が35秒ごとに5秒間崩壊（予告あり） | 중앙 다리/발판이 35초마다 5초간 붕괴됩니다(사전 경고)
Mọi rương rơi đều siêu nặng, cần đồng đội đứng cạnh mới chạy và bán nhanh | All dropped treasures are super heavy — team up to carry & sell fast | 所有掉落宝箱极重，需队友协同才能快速搬运与出售 | 全トレジャーが超重量化、味方と協力で高速運搬＆売却 | 모든 보물이 초중량화되어 팀원과 함께해야 빠릅니다
Thời gian hồi chiêu kỹ năng đặc trưng của mọi thú giảm 35% toàn trận | All beasts' active skill cooldowns -35% for the whole match | 全场所有动物的主动技能冷却减少 35% | 全員の固有スキルCDが試合中ずっと-35% | 모든 동물의 고유 스킬 쿨타임이 경기 내내 -35%
Bước Nhảy Lò Xo | Spring Leap | 弹簧跳跃 | スプリングジャンプ | 스프링 점프
Đôi Chân Gió | Windstrider | 疾风双足 | 風の脚 | 바람의 발
Nhịp Thở Dẻo Dai | Deep Breath | 坚韧呼吸 | タフブレス | 강인한 호흡
Bình Thể Lực Lớn | Stamina Tank | 大容量体力瓶 | 大容量スタミナ | 대용량 스태미나
Cú Đấm Gọn Gàng | Snappy Jab | 利落出拳 | クイックジャブ | 날렵한 펀치
Lộn Vòng Mượt | Smooth Dive | 丝滑翻滚 | スムーズダイブ | 매끄러운 다이브
Tỉnh Táo Nhanh | Quick Recovery | 快速清醒 | クイックリカバリー | 빠른 회복
Vác Rương Nhẹ Tênh | Featherweight Carry | 轻盈搬箱 | 軽量キャリー | 가벼운 운반
Tay Bắt Nhạy | Magnetic Hands | 灵敏抓握 | キャッチ上手 | 민첩한 손길
Khởi Động Tức Thì | Quick Warmup | 瞬间启动 | クイックスタート | 즉각 시동
Bám Mép Chuyên Nghiệp | Pro Ledge Grip | 专业扒边 | プロ崖掴み | 프로 매달리기
Ném Xa Vượt Tầm | Power Throw | 超远投掷 | パワースロー | 파워 스로우
Trở Lại Nhanh | Fast Respawn | 极速复活 | 高速リスポーン | 빠른 부활
Bán Hàng Chớp Nhoáng | Flash Sale | 闪电出售 | フラッシュセール | 번개 판매
Thợ Săn Vũ Khí | Weapon Hunter | 武器猎人 | ウェポンハンター | 무기 사냥꾼
Độ cao nhảy tăng thêm +20% | Jump height +20% | 跳跃高度提高 +20% | ジャンプ高度+20% | 점프 높이 +20%
Tốc độ di chuyển tăng +10% | Movement speed +10% | 移动速度提高 +10% | 移動速度+10% | 이동 속도 +10%
Tốc độ hồi thể lực tăng +35% | Stamina regen +35% | 体力恢复速度 +35% | スタミナ回復速度+35% | 스태미나 회복 속도 +35%
Thể lực tối đa tăng +30% | Max stamina +30% | 最大体力提高 +30% | 最大スタミナ+30% | 최대 스태미나 +30%
Hồi chiêu đấm giảm 18% | Punch cooldown -18% | 出拳冷却减少 18% | パンチCD-18% | 펀치 쿨타임 -18%
Cú lặn (Dive) lao xa hơn +25% | Dive distance +25% | 扑击距离增加 +25% | ダイブ距離+25% | 다이브 거리 +25%
Thời gian bị choáng giảm 25% | Stun duration -25% | 眩晕持续时间减少 25% | 気絶時間-25% | 기절 시간 -25%
Giảm 40% độ chậm khi đang ôm Kho Báu | Carrying treasure slow reduced by 40% | 搬运宝藏时的减速减少 40% | 宝運搬時の減速-40% | 보물 운반 감속 -40%
Tầm nhặt Kho Báu và thùng vũ khí tăng +35% | Treasure & weapon pickup range +35% | 拾取宝藏与武器箱范围 +35% | 宝と武器箱の拾得範囲+35% | 보물 및 무기 상자 습득 범위 +35%
Giảm 15% thời gian hồi kỹ năng đặc trưng | Active skill cooldown -15% | 主动技能冷却减少 15% | 固有スキルCD-15% | 고유 스킬 쿨타임 -15%
Thời gian bám mép lâu gấp đôi và tốn nửa thể lực | Ledge hang lasts 2× longer and costs half stamina | 扒边时间翻倍且消耗减半 | 崖掴み時間2倍＆スタミナ消費半減 | 매달리기 시간 2배, 스태미나 소모 절반
Lực ném đối thủ và tầm chuyền Kho Báu tăng +25% | Throw force & treasure pass range +25% | 投掷力度与传箱距离 +25% | 投げ威力＆宝パス距離+25% | 던지기 힘 및 보물 패스 거리 +25%
Thời gian hồi sinh sau khi rơi vực giảm 25% | Respawn time after ring-out -25% | 掉落复活时间减少 25% | 落下後の復活時間-25% | 낙하 후 부활 시간 -25%
Tốc độ bán Kho Báu trong vòng base tăng +15% | Treasure sell speed in base +15% | 基地圈内出售宝藏速度 +15% | 拠点での売却速度+15% | 기지 내 보물 판매 속도 +15%
Mọi vũ khí nhặt từ thùng có thêm +1 lượt đánh | All crate weapons gain +1 extra hit | 武器箱武器全部 +1 次耐久 | クレート武器の使用回数+1 | 상자 무기 내구도 +1회
Cú Đấm Sấm Sét | Thunder Punch | 雷霆重拳 | サンダーパンチ | 번개 펀치
Bầy Đàn Hung Hãn | Pack Mentality | 狂暴狼群 | 群れの結束 | 맹렬한 무리
Két Sắt Thép | Steel Vault | 钢铁金库 | 鋼鉄の金庫 | 강철 금고
Bàn Tay Siêu Trộm | Master Thief | 神偷妙手 | 怪盗の手 | 전설의 괴도
Màn Đêm Ẩn Mình | Night Cloak | 暗夜隐身 | 闇夜の隠密 | 어둠의 은신
Gọng Kìm Khóa Chặt | Iron Vice | 铁钳死锁 | 鉄の万力 | 강철 집게
Hồi Chiêu Thần Tốc | Rapid Cooldown | 极速冷却 | ラピッドCD | 쾌속 쿨타임
Cơ Thể Vững Chãi | Solid Frame | 稳如磐石 | 堅牢ボディ | 단단한 체격
Ra Đa Truy Lùng | Treasure Radar | 寻宝雷达 | トレジャーレーダー | 보물 레이더
Lao Như Tên Bắn | Rocket Dive | 箭步飞扑 | ロケットダイブ | 로켓 다이브
Đội Hình Bán Nhanh | Express Sell | 极速交易队 | 高速売却隊 | 쾌속 판매대
Không Thể Chặn Bước | Unstoppable | 势不可挡 | アンストッパブル | 멈출 수 없는 질주
Bật Dậy Phản Công | Counter Rise | 起身反击 | カウンターライズ | 반격의 기상
Hồi Sinh Tức Khắc | Instant Respawn | 瞬间复活 | インスタント復活 | 즉각 부활
Xung Kích Toàn Diện | Full Assault | 全面突击 | フルアサルト | 전면 돌격
Lực đẩy khi đấm +30% và tích choáng nhanh hơn +20% | Punch knockback +30% & stun buildup +20% | 出拳击飞 +30%，眩晕累积 +20% | パンチ吹き飛ばし+30%＆気絶蓄積+20% | 펀치 넉백 +30%, 기절 누적 +20%
Có đồng đội trong 7m: tốc độ +18% và lực đẩy +15% | Ally within 7m: speed +18% & knockback +15% | 7米内有队友：移速 +18%，击飞 +15% | 7m以内に味方がいると移動+18%＆吹き飛ばし+15% | 7m 내 아군 있으면 이동 +18%, 넉백 +15%
Két đội mình khó phá hơn (+60% thời gian cướp) | Your vault takes +60% longer for enemies to raid | 己方金库更难破解（敌方偷取耗时 +60%） | 自チーム金庫の強奪時間+60% | 아군 금고 약탈 소요 시간 +60%
Tốc độ cướp két địch nhanh hơn +45% | Enemy vault raid speed +45% | 偷取敌方金库速度 +45% | 敵金庫の強奪速度+45% | 적 금고 약탈 속도 +45%
Cướp két xong tự động tàng hình 3.5 giây (đấm sẽ lộ) | Auto-stealth for 3.5s after vault raid (punching reveals) | 抢完金库自动隐身 3.5 秒（出拳现形） | 金庫強奪後3.5秒透明化（攻撃で解除） | 금고 약탈 후 3.5초 자동 은신(공격 시 해제)
Tóm giữ địch lâu hơn +50% và ném xa hơn +35% | Grab hold +50% longer & throw force +35% | 抓取时长 +50%，投掷力度 +35% | 掴み時間+50%＆投げ威力+35% | 잡기 유지 +50%, 던지기 힘 +35%
Giảm 30% thời gian hồi kỹ năng đặc trưng của thú | Active skill cooldown -30% | 动物主动技能冷却减少 30% | 固有スキルCD-30% | 고유 스킬 쿨타임 -30%
Khối lượng +35%, giảm 25% lực hất văng nhận vào | Mass +35%, incoming knockback -25% | 体重 +35%，受到的击飞减少 25% | 質量+35%、受ける吹き飛ばし-25% | 질량 +35%, 받는 넉백 -25%
Nhìn thấy kẻ địch đang ôm Kho Báu xuyên tường trong 22m | See enemy treasure carriers through walls within 22m | 22米内透视搬运宝藏的敌人 | 22m以内の宝持ち敵を壁越しに透視 | 22m 내 보물 운반 적을 벽 너머로 투시
Lặn (Dive) hồi nhanh hơn 35% và lao xa hơn +35% | Dive cooldown -35% & distance +35% | 扑击冷却 -35%，距离 +35% | ダイブCD-35%＆距離+35% | 다이브 쿨타임 -35%, 거리 +35%
Tốc độ bán Kho Báu tăng +30% khi đứng trong vòng base | Treasure sell speed +30% inside base ring | 基地圈内出售宝藏速度 +30% | 拠点サークル内での売却速度+30% | 기지 원 내 보물 판매 속도 +30%
Ôm Kho Báu không còn bị giảm tốc độ chạy | Carrying treasure no longer slows you down | 搬运宝藏不再降低移速 | 宝運搬時の移動速度低下を無効化 | 보물 운반 시 이동 속도 감소 없음
Hết choáng nhận 2.5s miễn choáng và tăng +20% tốc độ | After stun: 2.5s stun immunity & +20% speed | 眩晕结束后获得 2.5 秒免疫眩晕与 +20% 移速 | 気絶復帰後に2.5秒気絶無効＆移動+20% | 기절 해제 후 2.5초 기절 면역 및 속도 +20%
Thời gian hồi sinh giảm mạnh 50% | Respawn time cut by 50% | 复活时间大幅减少 50% | リスポーン時間-50% | 부활 시간 -50%
Tốc độ chạy +16% và độ cao nhảy +16% | Move speed +16% & jump height +16% | 移动速度 +16%，跳跃高度 +16% | 移動速度+16%＆ジャンプ高度+16% | 이동 속도 +16%, 점프 높이 +16%
Người Khổng Lồ Đấu Trường | Arena Colossus | 竞技场巨人 | アリーナ巨人 | 아레나 거인
Tí Hon Siêu Tốc | Tiny Turbo | 极速小不点 | タイニーターボ | 초고속 꼬마
Giáp Bất Khuất | Unyielding Armor | 不屈护甲 | 不屈アーマー | 불굴의 갑옷
Bóng Ma Phân Thân | Phantom Decoy | 幻影分身 | ファントム分身 | 환영 분신
Đạo Chích Huyền Thoại | Legendary Burglar | 传奇大盗 | 伝説の大泥棒 | 전설의 대도
Bậc Thầy Kỹ Năng | Skill Master | 技能大师 | スキルマスター | 스킬 마스터
Cú Đấm Hủy Diệt | Meteor Punch | 毁灭重拳 | 破壊パンチ | 파괴의 펀치
Cơn Lốc Thể Lực | Stamina Storm | 体力风暴 | スタミナストーム | 스태미나 폭풍
Thương Gia Hoàng Kim | Golden Merchant | 黄金商人 | 黄金の商人 | 황금 상인
Vũ Khí Tối Thượng | Ultimate Arsenal | 终极兵器 | アルティメット武器 | 궁극의 무기
To ×1.35, nặng ×2.2, lực đẩy +45% (đổi lại chạy chậm 12%) | Size ×1.35, mass ×2.2, knockback +45% (-12% speed) | 体型 ×1.35、体重 ×2.2、击飞 +45%（移速 -12%） | サイズ×1.35、質量×2.2、吹き飛ばし+45%（移動-12%） | 크기 ×1.35, 질량 ×2.2, 넉백 +45%(이동 -12%)
Nhỏ ×0.75, chạy +28%, nhảy +22% (đổi lại nhẹ hơn, dễ bay xa) | Size ×0.75, speed +28%, jump +22% (lighter) | 体型 ×0.75、移速 +28%、跳跃 +22%（体重变轻） | サイズ×0.75、移動+28%、ジャンプ+22%（軽量化） | 크기 ×0.75, 이동 +28%, 점프 +22%(가벼워짐)
Chặn hoàn toàn lần choáng đầu mỗi mạng (rơi vực vẫn chết) | Blocks the first stun each life (ring-out still KOs) | 每条命完全免疫首次眩晕（掉落仍阵亡） | 毎ライフ最初の気絶を完全無効（落下は対象外） | 매 목숨 첫 기절 완전 방어(낙하 제외)
Bị đánh khi ôm Kho Báu tách 1 bản sao giả chạy về két (hồi 25s) | When hit carrying treasure, spawns a decoy running to vault (25s CD) | 搬箱受击时分出 1 个假身跑向金库（冷却 25 秒） | 宝運搬中に被弾で偽分身を拠点へ走らせる（CD25秒） | 보물 운반 중 피격 시 금고로 뛰는 분신 생성(25초 CD)
Cướp két nhanh gấp đôi và nhận lá chắn 2s khi vừa cướp xong | Raid vaults 2× faster & gain a 2s shield after stealing | 抢金库速度翻倍，得手后获得 2 秒护盾 | 金庫強奪速度2倍＆強奪直後に2秒シールド | 금고 약탈 속도 2배 및 약탈 직후 2초 보호막
Giảm 50% thời gian hồi chiêu kỹ năng đặc trưng toàn trận | Active skill cooldown -50% for the entire match | 全场主动技能冷却减少 50% | 試合中ずっと固有スキルCD-50% | 경기 내내 고유 스킬 쿨타임 -50%
Lực đẩy khi đấm +55% nhưng hồi chiêu đấm chậm hơn 20% | Punch knockback +55% (+20% punch cooldown) | 出拳击飞 +55%，但出拳冷却增加 20% | パンチ吹き飛ばし+55%（CD+20%） | 펀치 넉백 +55%(쿨타임 +20%)
Thể lực tối đa ×2, hồi ×2.5 và lặn hồi nhanh gấp đôi | Max stamina ×2, regen ×2.5 & dive cooldown 2× faster | 最大体力 ×2、恢复 ×2.5、扑击冷却减半 | 最大スタミナ×2、回復×2.5、ダイブCD半減 | 최대 스태미나 ×2, 회복 ×2.5, 다이브 쿨타임 절반
Tốc độ bán Kho Báu tăng +50% trong vòng base | Treasure sell speed +50% inside base ring | 基地圈内出售宝藏速度 +50% | 拠点サークル内での売却速度+50% | 기지 원 내 보물 판매 속도 +50%
Vũ khí từ thùng có +2 lượt đánh và lực đẩy mạnh thêm +30% | Crate weapons gain +2 hits & +30% knockback | 武器箱武器 +2 次耐久且击飞 +30% | クレート武器の使用回数+2＆吹き飛ばし+30% | 상자 무기 내구도 +2회, 넉백 +30%
Đập Đất | Ground Slam | 震地猛击 | グラウンドスラム | 지면 강타
Vồ Nhanh | Swift Pounce | 迅捷猛扑 | スウィフトパウンズ | 재빠른 덮치기
Siêu Bật | Super Bounce | 超级弹跳 | スーパーバウンス | 슈퍼 바운스
Lăn Ủi | Rolling Charge | 翻滚冲撞 | ローリングチャージ | 구르기 돌진
Húc Điên Cuồng | Raging Bull | 狂暴冲锋 | レイジングブル | 광란의 돌진
Ảo Ảnh | Shadow Veil | 幻影潜行 | シャドウベール | 그림자 은신
Đang ẩn thân | Hidden | 隐身中 | 隠れ中 | 은신 중
Vùng va chạm | Contact radius | 碰撞半径 | 接触半径 | 충돌 반경
Tầm | Range | 范围 | 範囲 | 범위
Miễn choáng | Stun immunity | 免疫眩晕 | 気絶無効 | 기절 면역
Hào Quang Trúc | Bamboo Aura | 竹林光环 | バンブーオーラ | 대나무 오라
Vồ Mồi | Predator Leap | 猛虎扑食 | プレデターリープ | 맹수 도약
Ôm Giáp | Bear Hug Shield | 护盾抱抱 | ベアハグシールド | 포옹 방패
Đệm Len | Wool Cushion | 羊毛缓冲 | ウールクッション | 양털 쿠션
Khói Mù | Smoke Bomb | 烟雾弹 | スモークボム | 연막탄
Nước Rút | Full Sprint | 极速冲刺 | フルスプリント | 전력 질주
Sủa Đuổi | Sonic Bark | 声波狂吠 | ソニックバーク | 음파 짖기
Cú Nện Bull | Bull Smash | 斗牛重砸 | ブルスマッシュ | 불 스매시
Tiếng Gầm Sư Tử | Lion's Roar | 狮王怒吼 | ライオンロア | 사자의 포효
Đạp Chuồng | Barn Stomp | 踏栏震击 | バーンストンプ | 축사 밟기
Đu Xà | Vine Swing | 飞跃荡跃 | バインスイング | 덩굴 도약
Húc Sừng | Antler Ram | 巨角顶撞 | アントラーラム | 뿔 박치기
Dậm Chấn Động | Quake Stomp | 地震践踏 | クエイクストンプ | 지진 밟기
Kéo Ghì | Hook and Brake | 抓拉急停 | 引き寄せブレーキ | 멈춰서 당기기
Nhảy Cầu Vồng | Rainbow Leap | 彩虹飞跃 | レインボーリープ | 무지개 도약
Sóng Hà Mã | Hippo Wave | 河马震波 | ヒッポウェーブ | 하마 파동
Phi Nước Đại | Gallop Dash | 疾驰飞奔 | ギャロップダッシュ | 질주 대시
Thiết Giáp Húc | Iron Horn | 铁甲冲撞 | アイアンホーン | 철갑 돌진
Bật Đuôi | Tail Spring | 尾弹簧跳 | テールスプリング | 꼬리 도약
Vọt Rừng | Forest Bound | 林间飞跃 | フォレストバウンド | 숲의 도약
Đá Hậu | Mule Kick | 强力后踢 | ミュールキック | 뒤발차기
Nện xuống đất hất văng địch xung quanh | Slams the ground, blasting nearby enemies away | 重击地面，震飞周围敌人 | 地面を叩き周囲の敵を吹き飛ばす | 지면을 강타해 주변 적을 날려버립니다
Vồ mục tiêu đầu tiên và hồi ít thể lực | Pounce on the first foe and regain some stamina | 扑击首个敌人并恢复少量体力 | 最初の敵に飛びつきスタミナを少し回復 | 첫 적에게 뛰어들며 스태미나 소량 회복
Nhảy bật cực cao vượt mọi chướng ngại | Super high leap clearing any obstacle | 超高弹跳越过所有障碍 | あらゆる障害物を越える超高ジャンプ | 모든 장애물을 넘는 초고도 점프
Lăn tới, gạt địch sang hai bên | Roll forward, pushing foes sideways | 翻滚向前，将敌人推向两侧 | 転がって敵を左右に押しのける | 굴러서 적을 양옆으로 밀침
Húc rồi dừng, choáng ngắn mục tiêu đầu tiên | Stop at the first foe and briefly stun them | 撞停并短暂击晕首个敌人 | 最初の敵にぶつかって止まり短時間気絶させる | 첫 적과 충돌 후 멈추며 잠시 기절시킴
Ẩn thân và tăng tốc trong 1,8 giây | Hide and sprint for 1.8s | 隐身加速1.8秒 | 1.8秒間透明化して加速 | 1.8초간 은신 및 가속
Giải choáng và hồi 30 thể lực cho nhóm ở gần | Cleanse stuns and restore 30 stamina to nearby teammates | 为附近队友解除眩晕并恢复30体力 | 近くの味方の気絶を解除しスタミナを30回復 | 주변 아군 기절 해제 및 스태미나 30 회복
Lao xuyên, đẩy mạnh mục tiêu đầu tiên về trước | Rush through, driving the first foe forward | 突进猛推首个敌人 | 突進し最初の敵を前に押し飛ばす | 돌진해 첫 적을 앞으로 밀침
Thoát tóm và chống choáng cho mình cùng đồng đội gần nhất | Break grabs and block stuns for yourself and the nearest ally | 自己和最近的队友挣脱抓取并免晕 | 自分と最も近い味方のつかみを解除し気絶を防ぐ | 자신과 가장 가까운 아군의 잡기를 풀고 기절 방지
Bật lớp len đẩy văng địch áp sát & miễn choáng | Wool barrier knocks back nearby foes & grants stun immunity | 展开羊毛护盾震飞近身敌人并免疫眩晕 | 羊毛バリアで敵を弾き気絶無効 | 양털 방벽으로 적을 밀치고 기절 면역
Để lại bản sao và ẩn thân thoáng chốc | Leave a decoy and briefly vanish | 留下分身并短暂隐身 | 分身を残して姿を消す | 분신을 남기고 잠시 은신
Lướt theo hướng di chuyển, tăng tốc 20% trong 2 giây và hồi 35 thể lực | Dash in your movement direction, gain 20% speed for 2s and restore 35 stamina | 沿移动方向冲刺，提速20%持续2秒，恢复35体力 | 移動方向にダッシュし、2秒間20%加速してスタミナを35回復 | 이동 방향으로 돌진하고 2초간 속도 20% 증가, 스태미나 35 회복
Sủa đẩy lùi và làm lộ địch ẩn thân phía trước | Bark to push back and reveal hidden foes ahead | 吠叫击退前方敌人并破隐 | 吠えて前方の敵を押し戻し透明化を解除 | 짖어서 앞의 적을 밀치고 은신 해제
Nện choáng một địch gần nhất phía trước | Stun the closest foe in front | 击晕前方最近的敌人 | 正面の最も近い敵を気絶させる | 전방 가장 가까운 적 기절
Gầm gây choáng ngắn theo hình quạt rộng | Briefly stun foes in a wide cone | 短暂击晕前方扇形区域的敌人 | 前方広範囲の敵を短時間気絶させる | 전방 부채꼴 범위의 적을 잠시 기절시킴
Đẩy nhẹ địch và hồi 45 thể lực cho nhóm ở gần | Nudge foes and restore 45 stamina to nearby teammates | 推开敌人并为附近队友恢复45体力 | 敵を押し近くの味方のスタミナを45回復 | 적을 밀고 주변 아군 스태미나 45 회복
Đu tới và có thể nhảy thêm một lần trên không | Swing forward and gain another midair jump | 向前摆荡后可再空中跳跃一次 | 前に跳び空中でもう一度ジャンプ可能 | 앞으로 뛰고 공중에서 한 번 더 점프
Dùng sừng hất tung địch trên đường lao | Lift foes along your charge with your antlers | 用鹿角挑飞沿途敌人 | 角で進路上の敵を打ち上げる | 돌진 경로의 적을 뿔로 띄움
Chấn động đẩy địch trong vành đai 2–5 m | Shockwave pushes foes in a 2–5 m ring | 震波推开2至5米环内的敌人 | 衝撃波で2〜5mの敵を押し戻す | 2~5m 고리 안의 적을 밀침
Hãm đà và kéo một địch phía trước lại gần | Brake and pull one foe in front closer | 急停并拉近前方一个敌人 | 急停止して前方の敵1体を引き寄せる | 급정지하고 전방의 적 하나를 끌어당김
Nhảy lên và tăng tốc cho nhóm ở gần | Leap and speed up nearby teammates | 跳跃并为附近队友加速 | 跳んで近くの味方を加速 | 도약하며 주변 아군 가속
Sóng hẹp đẩy cả hàng địch thẳng về trước | Drive a line of foes forward with a narrow wave | 窄浪直推前方一排敌人 | 細い波で敵をまとめて前方へ押す | 좁은 파도로 적들을 앞으로 밀침
Phi thẳng rồi tăng tốc chạy trong chốc lát | Gallop forward, then run faster briefly | 冲刺后短暂加速 | 突進後しばらく加速 | 돌진 후 잠시 가속
Chống choáng khi lao mở đường đẩy địch | Charge through foes with stun protection | 免晕冲锋推开敌人 | 気絶を防ぎながら敵を押しのける | 기절을 막으며 돌진해 적을 밀침
Bật lùi, né một đòn tay trong 0,4 giây và hồi 30 thể lực | Hop back, dodge one unarmed hit within 0.4s and recover 30 stamina | 后跳，0.4秒内闪避一次徒手攻击并恢复30体力 | 後ろに跳び0.4秒間に素手の攻撃を1回かわしスタミナを30回復 | 뒤로 뛰며 0.4초 내 맨손 공격 한 번 회피 및 스태미나 30 회복
Bật nhảy thanh thoát & tăng tốc nhẹ | Graceful leap with a light speed boost | 轻盈飞跃并小幅加速 | 軽やかな跳躍＆軽い加速 | 가볍게 도약하며 이동 속도 증가
Đá văng địch bám sát sau lưng | Kick away foes close behind you | 踢飞身后的近敌 | 背後に迫る敵を蹴り飛ばす | 등 뒤 가까운 적을 걷어참
Đầu To Khổng Lồ | Giant Heads | 超级大头 | 巨大ヘッド | 초대형 머리
Mưa Súng Xốp | Foam Gun Rain | 泡沫枪雨 | フォームガン雨 | 폼건 비
Sàn Băng Trơn | Slippery Ice | 极滑冰面 | ツルツル氷床 | 미끄러운 얼음
Đấm Siêu Văng | Mega Knockback | 超级击飞 | メガノックバック | 메가 넉백
Tăng Tốc Hỗn Loạn | Turbo Rush | 狂飙加速 | ターボラッシュ | 터보 러시
Động Đất Nảy Tưng | Bouncy Quake | 弹跳地震 | バウンシー地震 | 통통 지진
Gió Lốc Cuốn Bay | Sweeping Gale | 狂风横扫 | 吹き荒れる突風 | 휘몰아치는 돌풍
Sương Mù Huyền Bí | Mystic Fog | 神秘迷雾 | 神秘の霧 | 신비의 안개
Phi Đội Kho Báu | Treasure Squadron | 宝藏机队 | トレジャー編隊 | 보물 편대
Đầu mọi thú phình to ×1.8 siêu hài | All beasts get ×1.8 giant hilarious heads | 所有动物头部膨胀 ×1.8 超级搞笑 | 全員の頭が×1.8に巨大化 | 모든 동물 머리 ×1.8 거대화
Nhảy cao bay bổng 30s trên không | Floaty high jumps for 30s | 30 秒飘逸高跳 | 30秒間ふわっと高ジャンプ | 30초간 둥실 높은 점프
Thả 4 súng xốp: bắn đầu là choáng ngay | Drops 4 foam guns: headshots stun instantly | 掉落 4 把泡沫枪：爆头立即眩晕 | フォームガン4丁落下：頭撃ちで即気絶 | 폼건 4정 투하: 헤드샷 시 즉시 기절
Cả sân hóa băng trơn trượt 25s | Entire arena turns into slippery ice for 25s | 全场化作滑冰场 25 秒 | 25秒間アリーナ全体が氷床化 | 25초간 경기장 전체가 빙판으로 변화
Mọi cú đấm & húc tăng ×1.8 lực văng 20s | All punches & dives deal ×1.8 knockback for 20s | 20 秒内所有出拳与冲撞击飞 ×1.8 | 20秒間パンチとダイブの吹き飛ばし×1.8 | 20초간 펀치·다이브 넉백 ×1.8
Toàn sân chạy nhanh ×1.55 trong 20s | Everyone runs ×1.55 faster for 20s | 全场移速提升 ×1.55，持续 20 秒 | 20秒間全員の移動速度×1.55 | 20초간 전원 이동 속도 ×1.55
Mặt đất rung lắc hất tung mọi thứ | Ground shakes violently launching everything | 地面剧烈震动弹飞一切 | 地面が激しく揺れ全てを打ち上げる | 지면이 격렬히 흔들려 모두를 띄웁니다
Gió mạnh đổi hướng liên tục đẩy trượt sân | Strong gusts shift direction pushing everyone | 强风不断变向推滑全场 | 強風が向きを変えながら全員を押し流す | 강풍이 방향을 바꾸며 모두를 밀어냅니다
Phủ sương mù dày đặc toàn đấu trường | Thick fog blankets the entire arena | 浓雾覆盖整个竞技场 | 濃い霧がアリーナ全体を覆う | 짙은 안개가 경기장 전체를 덮습니다
Thả ngay Kho Báu kế tiếp + mưa xu vàng! | Drops the next Treasure immediately + gold coin rain! | 立即空投下一个宝藏 + 金币雨！ | 次の宝を即投下＋コインの雨！ | 다음 보물 즉시 투하 + 황금 코인 비!
Pháo Hoa | Fireworks | 烟花 | 花火 | 불꽃놀이
Gọi Hỗn Loạn | Summon Chaos | 召唤混乱 | カオス召喚 | 혼돈 소환
Treo Thưởng | Bounty Hunt | 悬赏追击 | 賞金首 | 현상금 사냥
Vòng Quay Combo | Combo Roulette | 连击转盘 | コンボルーレット | 콤보 룰렛
Pháo hoa + Alert tin nhắn nổi bật | Fireworks + highlighted stream alert | 烟花 + 醒目直播弹幕提示 | 花火＋目立つ配信アラート | 불꽃놀이 + 스트림 강조 알림
Kích hoạt ngay 1 trong 10 sự kiện vui | Instantly triggers 1 of 10 fun events | 立即触发 10 种趣味事件之一 | 10種の楽しいイベントを即発動 | 10가지 재미있는 이벤트 중 1개 즉시 발동
Gắn vương miện truy nã kẻ dẫn đầu | Places a bounty crown on the leader | 给领先者戴上悬赏王冠 | 首位のプレイヤーに賞金王冠を付与 | 선두 플레이어에게 현상금 왕관 부여
Quay ngẫu nhiên 2 sự kiện cùng lúc! | Spins 2 random chaos events at once! | 随机同时触发 2 个混乱事件！ | ランダムで2つのイベントを同時発動！ | 랜덤 이벤트 2개 동시 발동!
Bậc Thầy | Taskmaster | 大师 | マスター | 마스터
Hắc Diện | Obsidian | 黑曜石 | オブシディアン | 흑요석
Solflare | Solflare | 索尔耀斑 | ソルフレア | 솔플레어
Cyber Grid | Cyber Grid | 赛博网格 | サイバーグリッド | 사이버 그리드
Thiên Giới | Celestial | 天界 | セレスティアル | 천계
Cánh Anh Đào | Sakura Petals | 樱花瓣 | 桜の花びら | 벚꽃잎
Khói Độc | Poison Mist | 毒雾 | 毒の霧 | 독안개
Bão Tinh Thể | Frost Nova | 冰晶风暴 | フロストノヴァ | 서리 폭풍
Cyber Matrix | Cyber Matrix | 赛博矩阵 | サイバーマトリックス | 사이버 매트릭스
Lôi Đình | Thunderbolt | 雷霆 | サンダーボルト | 뇌정
Huyết Nguyệt | Blood Moon | 血月 | ブラッドムーン | 블러드 문
Khe Hư Không | Void Rift | 虚空裂隙 | ヴォイドリフト | 공허 균열
Nhật Thực | Solar Flare | 日蚀 | ソーラーフレア | 일식
Đảo Hải Tặc | Pirate Isle | 海盗岛 | パイレーツ島 | 해적섬
Rừng Nguyên Sinh | Wild Forest | 原始森林 | 原生林 | 원시림
Phòng Đồ Chơi | Toy Room | 玩具房 | おもちゃ部屋 | 장난감 방
Đấu Trường Súng Xốp | Foam Range | 泡沫枪竞技场 | フォームアリーナ | 폼건 아레나
Xe tải tuần tra vòng cảng & container 2 tầng | Patrol trucks looping the harbor & 2-story containers | 巡逻卡车环绕港口与双层集装箱 | 港を巡回するトラック＆2階建てコンテナ | 항구 순찰 트럭과 2층 컨테이너
Đảo bay, cầu ánh sáng cần gạt & ống gió đẩy lên | Floating islands, lever light-bridges & updraft tubes | 浮空岛、拉杆光桥与上升风道 | 浮島・レバー光橋・上昇気流チューブ | 공중섬, 레버 빛다리, 상승 기류 튜브
Pháo đài 2 tầng, đại bác & chiến thuyền hải tặc | 2-tier fortress, cannons & pirate warships | 双层堡垒、大炮与海盗战船 | 2階建て要塞・大砲・海賊船 | 2층 요새, 대포, 해적선
Băng chuyền chạy vòng tròn & xe đẩy công nghiệp | Looping conveyor belts & industrial carts | 环形传送带与工业推车 | 循環コンベア＆工場カート | 순환 컨베이어 벨트와 공장 카트
Cối xay gió, ngõ chợ & lối tắt nhảy mái | Windmills, market alleys & rooftop jump shortcuts | 风车、集市小巷与屋顶捷径 | 風車・市場通り・屋根ジャンプ近道 | 풍차, 시장 골목, 지붕 점프 지름길
Ngã tư xe cộ chạy nhanh & 4 khu nhà vườn | Fast traffic crossroads & 4 garden yards | 高速车流十字路口与 4 座庭院 | 高速交通の交差点＆4つの庭 | 고속 교차로와 4개의 정원 구역
Đoàn tàu chạy xuyên ga & cầu vượt tầng 2 | Trains speeding through the station & 2nd-floor overpass | 穿站列车与二层天桥 | 駅を貫く列車＆2階陸橋 | 역을 관통하는 열차와 2층 육교
Trọng lực thấp 0.55g, căn cứ vũ trụ & bệ phóng | Low 0.55g gravity, space base & launch pads | 0.55g 低重力、太空基地与发射台 | 低重力0.55g・宇宙基地・ジャンプ台 | 0.55g 저중력, 우주 기지, 발사대
Dòng sông chảy xiết, cầu thân cây & đồi cổ thụ | Rushing river, log bridges & ancient tree hills | 湍急河流、独木桥与古树山丘 | 急流の川・丸太橋・古木の丘 | 급류 강, 통나무 다리, 고목 언덕
Đường đua xe đồ chơi & chuỗi bệ bật liên hoàn | Toy car racetrack & chained bounce pads | 玩具车赛道与连环弹跳板 | おもちゃサーキット＆連続ジャンプ台 | 장난감 트랙과 연속 점프대
Đấu trường 3 lane chiến thuật & lô cốt bắn tỉa | 3-lane tactical arena & sniper bunkers | 三路战术竞技场与狙击碉堡 | 3レーン戦術アリーナ＆狙撃トーチカ | 3레인 전술 아레나와 저격 벙커
Tân Binh Đấu Trường | Arena Rookie | 竞技场新秀 | アリーナルーキー | 아레나 신인
Kẻ Cướp Két | Vault Raider | 金库大盗 | 金庫レイダー | 금고 약탈자
Thợ Săn Kho Báu | Treasure Hunter | 宝藏猎人 | トレジャーハンター | 보물 사냥꾼
Chiến Binh Bất Bại | Undefeated Warrior | 不败战士 | 無敗の戦士 | 무패의 전사
Lão Làng Đấu Trường | Arena Veteran | 竞技场老将 | アリーナ古参 | 아레나 베테랑
Nhà Sưu Tầm Thú | Beast Collector | 动物收藏家 | どうぶつコレクター | 동물 수집가
Triệu Phú Xu | Coin Millionaire | 金币富豪 | コイン長者 | 코인 백만장자
Huyền Thoại Bandit | Bandit Legend | 劫匪传奇 | バンディット伝説 | 밴딧 전설
Lõi Bản Đồ | Map Core | 地图核心 | マップコア | 맵 코어
Lõi Bạc | Silver Core | 白银核心 | シルバーコア | 실버 코어
Lõi Vàng | Gold Core | 黄金核心 | ゴールドコア | 골드 코어
Lõi Kim Cương | Diamond Core | 钻石核心 | ダイヤモンドコア | 다이아몬드 코어
Kỹ năng đặc trưng | Signature Skill | 专属技能 | 固有スキル | 고유 스킬
Hòa trận! | Draw! | 平局！ | 引き分け！ | 무승부!
Chúc mừng trúng thưởng! | Congratulations! | 恭喜中奖！ | 当選おめでとう！ | 당첨을 축하합니다!
Đang gửi… | Sending… | 发送中… | 送信中… | 전송 중…
Tin nhắn nổi bật trên stream (tuỳ chọn) | Highlighted stream message (optional) | 直播醒目弹幕（可选） | 配信に目立つメッセージ（任意） | 스트림 강조 메시지 (선택)
Phiên ví đã hết hạn, vui lòng kết nối lại ví | Wallet session expired, please reconnect | 钱包会话已过期，请重新连接 | ウォレットのセッション切れです。再接続してください | 지갑 세션이 만료되었습니다. 다시 연결하세요
Tất cả người chơi trong phòng phải bấm Sẵn sàng | All players in the room must click Ready | 房间内所有玩家必须点击准备 | ルーム内の全員が準備完了する必要があります | 방의 모든 플레이어가 준비를 눌러야 합니다
Chờ tất cả người chơi bấm Sẵn sàng trước khi bắt đầu! | Waiting for all players to click Ready! | 请等待所有玩家点击准备后再开始！ | 全員が準備完了するまで開始できません！ | 모든 플레이어가 준비할 때까지 기다려 주세요!
Phá Sân | Chaos | 搞事 | カオス | 난입
Bơm Hype | Boost Hype | 充能热度 | ハイプ注入 | 하입 충전
Thả Vũ Khí | Drop Weapon | 空投武器 | 武器投下 | 무기 투하
Gọi Sự Kiện | Call Event | 召唤事件 | イベント召喚 | 이벤트 소환
Combo x2 | Combo ×2 | 双倍连击 | コンボ×2 | 콤보 ×2
Miễn phí | Free | 免费 | 無料 | 무료
Tác động vui nhộn miễn phí / bằng Điểm Fan | Trigger fun match chaos for free or with Fan Points | 免费或使用粉丝积分触发趣味混乱 | 無料またはファンポイントで試合を盛り上げる | 무료 또는 팬 포인트로 경기 난입
📦 Khán giả thả Thùng Vũ Khí xuống giữa đấu trường! | 📦 Spectators dropped a Weapon Crate into the arena! | 📦 观众向竞技场空投了武器箱！ | 📦 観客がアリーナに武器クレートを投下！ | 📦 관객이 경기장에 무기 상자를 투하했습니다!
Người chơi | Player | 玩家 | プレイヤー | 플레이어
Vote Bản Đồ | Map Vote | 地图投票 | マップ投票 | 맵 투표
Chọn bản đồ bạn muốn chơi — đủ phiếu sẽ vào trận ngay, hết 60s chọn bản đồ nhiều phiếu nhất. | Pick a map — starts as soon as everyone votes, or highest votes after 60s. | 选择想玩的地图 — 投满立即开赛，60秒后选票最多地图获胜。 | マップを選択 — 全員投票で即開始、60秒後は最多票マップに決定。 | 원하는 맵을 선택하세요 — 전원 투표 시 즉시 시작, 60초 후 최다 득표 맵 선정.
Chưa liên kết ví Solana | No Solana wallet linked | 未绑定 Solana 钱包 | Solanaウォレット未連携 | Solana 지갑 미연결
Chưa liên kết ví | Wallet not linked | 未绑定钱包 | ウォレット未連携 | 지갑 미연결
Phòng chờ | Lobby | 大厅 | ロビー | 로비
Hồ sơ người chơi | Player Profile | 玩家资料 | プレイヤープロフィール | 플레이어 프로필
Tiện ích | Utilities | 功能栏 | ユーティリティ | 유틸리티
Ping mạng | Network Ping | 网络延迟 | ネットワークPing | 네트워크 핑
Chế độ chơi | Game Mode | 游戏模式 | ゲームモード | 게임 모드
Thú trước | Previous Beast | 上一只动物 | 前のどうぶつ | 이전 동물
Thú sau | Next Beast | 下一只动物 | 次のどうぶつ | 다음 동물
Bấm để sao chép mã phòng | Click to copy room code | 点击复制房间码 | クリックしてルームコードをコピー | 클릭해 방 코드 복사
Lưu tiến trình, thử thách, tủ thú và hạng ELO đồng bộ trên mọi thiết bị khi kết nối DB. | Syncs progress, challenges, beasts, and ELO across devices when connected to DB. | 连接数据库后跨设备同步进度、挑战、动物库与 ELO 段位。 | DB接続時に進行状況・チャレンジ・どうぶつ・ELOを全端末で同期。 | DB 연결 시 진행도, 도전, 동물, ELO가 모든 기기에서 동기화됩니다.
Tên đăng nhập | Username | 用户名 | ユーザー名 | 사용자 이름
Nhập lại mật khẩu | Confirm password | 确认密码 | パスワード再入力 | 비밀번호 확인
Thú đã mở | Unlocked Beasts | 已解锁动物 | 解放済みどうぶつ | 해금된 동물
Tỉ lệ thắng | Win Rate | 胜率 | 勝率 | 승률
EXP 10 trận gần nhất (Xanh = Thắng · Đỏ = Thua) | EXP of last 10 matches (Green = Win · Red = Loss) | 近 10 场经验（绿 = 胜 · 红 = 负） | 直近10試合のEXP（緑=勝・赤=敗） | 최근 10경기 EXP (초록=승 · 빨강=패)
Chơi trận đầu tiên để ghi biểu đồ phong độ | Play your first match to record your form chart | 进行首场比赛以记录战绩曲线 | 最初の試合をプレイして戦績グラフを記録 | 첫 경기를 플레이해 전적 그래프를 기록하세요
Lên cấp! | Level Up! | 升级！ | レベルアップ！ | 레벨 업!
Chưa có lịch sử đấu. Hãy vào trận để nhận EXP, Xu và mở khóa thú mới! | No match history yet. Play a match to earn EXP, Coins, and unlock new beasts! | 暂无对战记录。快去对战赚取经验、金币并解锁新动物吧！ | 対戦履歴がありません。試合をしてEXP・コインを獲得しよう！ | 경기 기록이 없습니다. 경기를 플레이해 EXP와 코인을 얻으세요!
Thắng một trận khi đã liên kết ví để nhận Huy hiệu Vô địch soulbound. | Win a match with a linked wallet to earn a soulbound Champion Badge. | 绑定钱包并赢得比赛即可获得灵魂绑定冠军徽章。 | ウォレット連携で勝利するとソウルバウンド優勝バッジを獲得。 | 지갑 연결 후 승리하면 소울바운드 우승 배지를 받습니다.
Đang chọn: | Selected: | 当前选择： | 選択中： | 선택 중:
· Đã mở: | · Unlocked: | · 已解锁： | · 解放済： | · 해금됨:
· Ví: | · Balance: | · 余额： | · 所持： | · 보유:
· Hiệu ứng: | · Effect: | · 特效： | · エフェクト： | · 이펙트:
Đang đăng nhập với | Signed in as | 当前登录： | ログイン中： | 로그인 계정:
Tiến trình, tủ thú và thành tích được gắn với tài khoản này. | Progress, beasts, and achievements are linked to this account. | 进度、动物库与成就已绑定到此账号。 | 進行・どうぶつ・実績はこのアカウントに紐付いています。 | 진행도, 동물, 업적이 이 계정에 연동됩니다.
Đang chơi ở chế độ | Playing in mode | 当前模式： | 現在のモード： | 현재 모드:
Khách (lưu cục bộ trên máy) | Guest (saved locally) | 游客（仅本地保存） | ゲスト（端末に保存） | 게스트 (기기 로컬 저장)
Đăng nhập hoặc tạo tài khoản để đồng bộ tên, tiến trình và bảng xếp hạng khi bật cơ sở dữ liệu. | Sign in or create an account to sync name, progress, and leaderboard. | 登录或注册账号以同步昵称、进度与排行榜。 | ログインまたは登録で名前・進行・ランキングを同期。 | 로그인 또는 계정 생성으로 이름·진행도·랭킹을 동기화하세요.
Tự động đồng bộ tiến trình thử thách, skin NFT và nhận Huy hiệu Vô địch. | Auto-syncs challenges, NFT skins, and Champion Badges. | 自动同步挑战进度、NFT 皮肤与冠军徽章。 | チャレンジ・NFTスキン・優勝バッジを自動同期。 | 도전 진행도, NFT 스킨, 우승 배지가 자동 동기화됩니다.
Chưa liên kết ví Web3 | No Web3 wallet linked | 未绑定 Web3 钱包 | Web3ウォレット未連携 | Web3 지갑 미연결
Hỗ trợ Phantom, Solflare, Backpack, OKX… Kết nối ví (Devnet) để sở hữu skin NFT & nhận huy hiệu vô địch. | Supports Phantom, Solflare, Backpack, OKX… Connect (Devnet) for NFT skins & badges. | 支持 Phantom、Solflare、Backpack、OKX… 连接 Devnet 钱包获取 NFT 皮肤与徽章。 | Phantom・Solflare・Backpack・OKX対応。Devnet接続でNFTスキン＆バッジ取得。 | Phantom, Solflare, Backpack, OKX 지원. Devnet 연결로 NFT 스킨 및 배지 획득.
Vừa xong | Just now | 刚刚 | たった今 | 방금 전
Tạo tài khoản ZoozDays | Create ZoozDays Account | 创建 ZoozDays 账号 | ZoozDaysアカウント作成 | ZoozDays 계정 만들기
Đăng nhập tài khoản | Log in to Account | 登录账号 | アカウントにログイン | 계정 로그인
3–20 ký tự (chữ, số, _) | 3–20 chars (letters, numbers, _) | 3–20 个字符（字母、数字、_） | 3〜20文字（英数字・_） | 3~20자 (영문, 숫자, _)
Tối thiểu 6 ký tự | At least 6 characters | 至少 6 个字符 | 6文字以上 | 최소 6자
Tải ảnh đại diện cá nhân | Upload custom avatar | 上传自定义头像 | カスタムアバターをアップロード | 개인 프로필 사진 업로드
Dùng lại ảnh thú mặc định | Reset to beast avatar | 恢复默认动物头像 | デフォルトの動物アイコンに戻す | 기본 동물 사진으로 복원
Tên hiển thị (2–16 ký tự) | Display name (2–16 chars) | 显示名称（2–16 个字符） | 表示名（2〜16文字） | 표시 이름 (2~16자)
Thắng | Win | 胜 | 勝 | 승
THẮNG | WIN | 胜 | 勝 | 승
THUA | LOSS | 负 | 敗 | 패
Bấm để gắn | Click to equip | 点击佩戴 | クリックして装備 | 클릭해 장착
Đã cập nhật ảnh đại diện cá nhân! | Custom avatar updated! | 自定义头像已更新！ | カスタムアバターを更新しました！ | 프로필 사진이 업데이트되었습니다!
Không thể đọc file ảnh này | Could not read this image file | 无法读取该图片文件 | 画像ファイルを読み込めません | 이미지 파일을 읽을 수 없습니다
Đã khôi phục ảnh thú mặc định | Restored default beast avatar | 已恢复默认动物头像 | デフォルトの動物アイコンに戻しました | 기본 동물 사진으로 복원했습니다
Đã trang bị danh hiệu! | Title equipped! | 已佩戴称号！ | 称号を装備しました！ | 칭호를 장착했습니다!
Chưa đủ điều kiện mở khóa danh hiệu này | Unlock condition not met for this title | 尚未满足该称号的解锁条件 | この称号の解放条件を満たしていません | 이 칭호의 해금 조건을 충족하지 않았습니다
Chọn ví Solana | Choose Solana wallet | 选择 Solana 钱包 | Solanaウォレット選択 | Solana 지갑 선택
Không khả dụng ở chế độ này | Unavailable in this mode | 当前模式不可用 | このモードでは利用不可 | 이 모드에서는 사용 불가
Đã đăng xuất về chế độ Khách | Signed out to Guest mode | 已退出并切换为游客模式 | ゲストモードにログアウトしました | 게스트 모드로 로그아웃했습니다
Ánh sáng & bóng | Lighting & Shadows | 光照与阴影 | 光と影 | 조명 및 그림자
Chat / Cài đặt trong trận | Chat / In-match Settings | 聊天 / 局内设置 | チャット / 試合中設定 | 채팅 / 인게임 설정
Di chuyển: cần trái | Move: Left stick | 移动：左摇杆 | 移動：左スティック | 이동: 왼쪽 스틱
Tóm / chuyền rương | Grab / Pass Treasure | 抓取 / 传递宝藏 | 掴む / 宝をパス | 잡기 / 보물 패스
Bán / cướp Kho Báu | Sell / Raid Treasure | 出售 / 抢夺宝藏 | 売却 / 宝を強奪 | 보물 판매 / 약탈
(đang kết nối) | (connected) | （已连接） | （接続中） | (연결됨)
(chưa phát hiện) | (not detected) | （未检测到） | （未検出） | (감지 안 됨)
Đã khôi phục phím mặc định | Default keybinds restored | 已恢复默认按键 | デフォルトキーに戻しました | 기본 단축키로 복원했습니다
Nhấn phím… (ESC huỷ) | Press a key… (ESC cancel) | 请按键…（ESC 取消） | キーを入力…（ESC取消） | 키 입력… (ESC 취소)
Bán ngay | Buy Now | 一口价 | 即決購入 | 즉시 구매
Mở rương | Open Crate | 开启宝箱 | 宝箱を開封 | 상자 열기
2 giờ | 2 hours | 2 小时 | 2時間 | 2시간
24 giờ | 24 hours | 24 小时 | 24時間 | 24시간
Giá bán (SOL) | Sale Price (SOL) | 售价 (SOL) | 販売価格 (SOL) | 판매가 (SOL)
Giá khởi điểm (SOL) | Starting Bid (SOL) | 起拍价 (SOL) | 開始価格 (SOL) | 시작가 (SOL)
Chưa có vật phẩm đang rao | No active listings yet | 暂无在售物品 | 出品中のアイテムはありません | 등록된 아이템이 없습니다
Đang chốt… | Settling… | 结算中… | 決済中… | 정산 중…
Đang đấu giá | Bidding | 竞拍中 | 入札中 | 입찰 중
3 hiệp loại dần đội thấp điểm nhất. | 3 rounds eliminating the lowest-scoring team each round. | 3 轮淘汰赛，每轮淘汰得分最低的队伍。 | 3ラウンド制、毎ラウンド最下位チームが脱落。 | 3라운드 동안 매 라운드 최하위 팀 탈락.
10 phút | 10 min | 10 分钟 | 10分 | 10분
Nhận thưởng | Claim Reward | 领取奖励 | 報酬を受け取る | 보상 받기
Hoàn thành thử thách để nhận Xu mua thú, EXP lên cấp và mở khóa khung tên "Thử Thách". | Complete challenges for Coins, EXP, and the "Challenger" name frame. | 完成挑战赢取金币、经验并解锁「挑战」名牌框。 | チャレンジ達成でコイン・EXP・限定フレームを獲得。 | 도전을 완료해 코인, EXP, "도전" 프레임을 해금하세요.
✔ Đã nhận | ✔ Claimed | ✔ 已领取 | ✔ 受取済 | ✔ 수령함
Thắng trận đầu với mỗi thú nhận thêm +50 Xu & +40 EXP | First win with each beast grants +50 Coins & +40 EXP | 每只动物首胜额外奖励 +50 金币与 +40 经验 | 各どうぶつ初勝利で+50コイン＆+40 EXP | 각 동물 첫 승리 시 +50 코인 & +40 EXP 추가 지급
Nhận +50 Xu | Claim +50 Coins | 领取 +50 金币 | +50コイン受取 | +50 코인 받기
✔ Đã nhận thưởng | ✔ Reward Claimed | ✔ 已领奖 | ✔ 報酬受取済 | ✔ 보상 수령 완료
+50 Xu khi thắng | +50 Coins on win | 获胜 +50 金币 | 勝利で+50コイン | 승리 시 +50 코인
Chưa chơi · +50 Xu khi thắng | Unplayed · +50 Coins on win | 未游玩 · 获胜 +50 金币 | 未プレイ・勝利で+50コイン | 미플레이 · 승리 시 +50 코인
Chọn tên hiển thị trong trận (2–16 ký tự). Bạn có thể đổi lại trong Hồ sơ bất cứ lúc nào. | Choose your in-game name (2–16 chars). You can change it anytime in Profile. | 选择局内显示名称（2–16 字），随时可在个人资料修改。 | 試合中の表示名（2〜16文字）を入力。プロフィールでいつでも変更可。 | 게임 내 표시 이름(2~16자)을 입력하세요. 프로필에서 언제든 변경 가능.
Chọn ví đã cài trên trình duyệt của bạn. Nhớ chuyển mạng ví sang | Choose an installed wallet. Remember to switch your wallet network to | 选择已安装的浏览器钱包，请记得将网络切换至 | インストール済みのウォレットを選択。ネットワークを次へ切替： | 설치된 지갑을 선택하세요. 지갑 네트워크를 다음으로 전환:
Chủ phòng nhận | Host receives | 房主获得 | ホスト取り分 | 방장 배분
4–20 ký tự | 4–20 characters | 4–20 个字符 | 4〜20文字 | 4~20자
Nhập tên của bạn… | Enter your name… | 输入你的名字… | 名前を入力… | 이름을 입력하세요…
Đã cài | Installed | 已安装 | 導入済 | 설치됨
Chưa cài | Not installed | 未安装 | 未導入 | 미설치
Đã sở hữu | Owned | 已拥有 | 所持済 | 보유 중
Chọn thú | Pick Beast | 选择动物 | 選択 | 선택
Suy nghĩ… | Thinking… | 思考中… | 考え中… | 생각 중…
Mồ hôi | Sweat | 流汗 | 汗 | 땀
Buồn ngủ | Sleepy | 困倦 | 眠い | 졸림
Súng xốp | Foam Gun | 泡沫枪 | フォームガン | 폼건
Bản Đồ | Map | 地图 | マップ | 맵
Sự kiện Hỗn loạn | Chaos Event | 混乱事件 | カオスイベント | 혼돈 이벤트
Đã xác nhận trên chain, đang kích hoạt… | Confirmed on-chain, activating… | 链上已确认，正在激活… | オンチェーン確認済、発動中… | 온체인 확인됨, 발동 중…
Hãy kết nối ví Solana để mua chìa khóa! | Connect a Solana wallet to buy keys! | 请先连接 Solana 钱包购买钥匙！ | 鍵の購入にはSolanaウォレット接続が必要です！ | 열쇠를 구매하려면 Solana 지갑을 연결하세요!
Chưa cấu hình ví kho bạc (TREASURY_PUBKEY) | Treasury wallet not configured (TREASURY_PUBKEY) | 未配置国库钱包 (TREASURY_PUBKEY) | トレジャリー未設定 (TREASURY_PUBKEY) | 국고 지갑이 설정되지 않았습니다 (TREASURY_PUBKEY)
Hãy kết nối ví Solana để Mint NFT! | Connect a Solana wallet to Mint NFT! | 请连接 Solana 钱包铸造 NFT！ | NFTミントにはSolanaウォレット接続が必要です！ | NFT 민팅을 위해 Solana 지갑을 연결하세요!
Đang mint vật phẩm lên Solana Devnet… | Minting item to Solana Devnet… | 正在将物品铸造到 Solana Devnet… | Solana Devnetへミント中… | Solana Devnet에 민팅 중…
Hãy kết nối ví Solana để đăng bán / đấu giá! | Connect a Solana wallet to list / auction! | 请连接 Solana 钱包上架 / 拍卖！ | 出品・オークションにはSolanaウォレット接続が必要です！ | 판매/경매 등록을 위해 Solana 지갑을 연결하세요!
Hãy kết nối ví Solana để mua! | Connect a Solana wallet to buy! | 请连接 Solana 钱包购买！ | 購入にはSolanaウォレット接続が必要です！ | 구매를 위해 Solana 지갑을 연결하세요!
Đang ký giao dịch mua trên Solana Devnet… | Signing purchase on Solana Devnet… | 正在 Solana Devnet 签名购买交易… | Solana Devnetで購入署名中… | Solana Devnet 구매 서명 중…
Hãy kết nối ví Solana để đặt giá! | Connect a Solana wallet to place a bid! | 请连接 Solana 钱包出价！ | 入札にはSolanaウォレット接続が必要です！ | 입찰을 위해 Solana 지갑을 연결하세요!
Đã ngắt kết nối ví — bạn có thể chọn ví khác | Wallet disconnected — you can pick another wallet | 已断开钱包 — 可选择其他钱包 | ウォレット切断済 — 別のウォレットを選択できます | 지갑 연결 해제됨 — 다른 지갑을 선택할 수 있습니다
Đã Mint vật phẩm thành NFT trên Solana Devnet! | Item minted as NFT on Solana Devnet! | 物品已成功铸造为 Solana Devnet NFT！ | Solana DevnetにNFTミント完了！ | Solana Devnet NFT 민팅 완료!
Xu | Coins | 金币 | コイン | 코인
Đổi ảnh | Change avatar | 更换头像 | 画像変更 | 사진 변경
Biểu đồ phong độ | Performance Chart | 状态图表 | パフォーマンス | 성적 차트
Lịch sử đấu gần đây | Recent Matches | 最近战绩 | 最近の試合 | 최근 경기 기록
Huy hiệu vô địch (NFT) | Champion Badges (NFT) | 冠军徽章 (NFT) | チャンピオンバッジ (NFT) | 챔피언 배지 (NFT)
Ví Solana (Devnet) | Solana Wallet (Devnet) | Solana 钱包 (Devnet) | Solanaウォレット (Devnet) | Solana 지갑 (Devnet)
Nhận 1 SOL devnet | Claim 1 SOL Devnet | 领取 1 SOL 测试币 | 1 SOL Devnet受取 | 1 SOL Devnet 받기
Đổi ví | Switch wallet | 切换钱包 | ウォレット切替 | 지갑 변경
Chọn ví Solana (Devnet) | Choose Solana Wallet (Devnet) | 选择 Solana 钱包 (Devnet) | Solanaウォレット選択 (Devnet) | Solana 지갑 선택 (Devnet)
Đã mở: | Unlocked: | 已解锁： | 解放済： | 해금됨:
Ví: | Balance: | 余额： | 所持： | 보유:
Khung: | Frame: | 边框： | フレーム： | 프레임:
· Khung: | · Frame: | · 边框： | · フレーム： | · 프레임:
Hiệu ứng: | Effect: | 特效： | エフェクト： | 이펙트:
Chơi 3 trận | Play 3 matches | 进行 3 场比赛 | 3試合プレイ | 3판 플레이
Bán 5 Kho Báu | Sell 5 Treasures | 出售 5 个宝藏 | 宝物を5個売却 | 보물 5개 판매
Thắng 3 trận | Win 3 matches | 赢得 3 场比赛 | 3勝する | 3승 달성
Đạt Cấp 5 | Reach Lv.5 | 达到 5 级 | レベル5到達 | 레벨 5 달성
Sở hữu 10 thú | Own 10 beasts | 拥有 10 只动物 | どうぶつ10体所持 | 동물 10마리 보유
Kiếm tổng 1.000 Xu | Earn 1,000 Coins total | 累计获得 1,000 金币 | 累計1,000コイン獲得 | 누적 1,000 코인 획득
Thắng 15 trận hoặc Cấp 10 | Win 15 matches or Lv.10 | 赢得 15 场或达到 10 级 | 15勝またはLv.10 | 15승 또는 레벨 10
Đã nhận | Claimed | 已领取 | 受取済 | 수령 완료
Thử thách Ngày | Daily Challenge | 每日挑战 | デイリー挑戦 | 일일 도전
2 Thử thách Ngày | 2 Daily Challenges | 2 个每日挑战 | デイリー挑戦×2 | 일일 도전 2회
Thử thách Tuần | Weekly Challenge | 每周挑战 | ウィークリー挑戦 | 주간 도전
2 Thử thách Tuần | 2 Weekly Challenges | 2 个每周挑战 | ウィークリー挑戦×2 | 주간 도전 2회
Vòng quay / SOL | Lucky Wheel / SOL | 转盘 / SOL | ルーレット / SOL | 룰렛 / SOL
Phụ kiện 3D | 3D Accessory | 3D 配饰 | 3Dアクセサリ | 3D 액세서리
Vũ khí 3D | 3D Weapon | 3D 武器 | 3D武器 | 3D 무기
Giáp 3D | 3D Armor | 3D 护甲 | 3D防具 | 3D 방어구
Cổ vật 3D | 3D Relic | 3D 圣物 | 3Dレリック | 3D 유물
NFT độc quyền Solana · Mintable | Exclusive Solana NFT · Mintable | Solana 专属 NFT · 可铸造 | Solana限定NFT・ミント可能 | 솔라나 독점 NFT · 민팅 가능
15 món cổ điển & 2 NFT Tân Binh | 15 classic items & 2 Rookie NFTs | 15 件经典物品与 2 个新秀 NFT | クラシック15種＆ルーキーNFT2種 | 클래식 15종 & 루키 NFT 2종
15 món săn bắt & 2 NFT Rừng Sâu | 15 hunter items & 2 Jungle NFTs | 15 件狩猎物品与 2 个深林 NFT | ジャングル15種＆深林NFT2種 | 정글 15종 & 정글 NFT 2종
15 món hải tặc & 2 NFT Đại Dương | 15 pirate items & 2 Ocean NFTs | 15 件海盗物品与 2 个海洋 NFT | 海賊15種＆海洋NFT2種 | 해적 15종 & 해양 NFT 2종
15 món băng giá & 2 NFT Băng Vương | 15 frost items & 2 Frost King NFTs | 15 件冰霜物品与 2 个冰王 NFT | 氷霜15種＆氷王NFT2種 | 빙하 15종 & 빙왕 NFT 2종
15 món hỏa ngục & 2 NFT Dung Nham | 15 inferno items & 2 Lava NFTs | 15 件地狱物品与 2 个熔岩 NFT | 溶岩15種＆ラヴァNFT2種 | 용암 15종 & 라바 NFT 2종
15 món cổ đại & 2 NFT Di Tích | 15 ancient items & 2 Relic NFTs | 15 件远古物品与 2 个遗迹 NFT | 古代15種＆遺跡NFT2種 | 고대 15종 & 유적 NFT 2종
15 món pha lê & 2 NFT Tinh Thể Solana | 15 crystal items & 2 Solana Crystal NFTs | 15 件水晶物品与 2 个 Solana 晶体 NFT | 結晶15種＆SolanaクリスタルNFT2種 | 크리스탈 15종 & 솔라나 수정 NFT 2종
15 món ma pháp & 2 NFT Đại Pháp Sư | 15 arcane items & 2 Archmage NFTs | 15 件魔法物品与 2 个大法师 NFT | 魔法15種＆大魔導師NFT2種 | 마법 15종 & 대마법사 NFT 2종
15 món hoàng gia & 2 NFT Vương Miện | 15 royal items & 2 Crown NFTs | 15 件皇家物品与 2 个王冠 NFT | 王室15種＆王冠NFT2種 | 왕실 15종 & 왕관 NFT 2종
15 món hư không & 2 NFT Chúa Tể Solana | 15 void items & 2 Solana Lord NFTs | 15 件虚空物品与 2 个 Solana 领主 NFT | 虚空15種＆SolanaロードNFT2種 | 공허 15종 & 솔라나 군주 NFT 2종
Sàn tối thiểu: | Min floor: | 最低底价： | 最低下限： | 최소 하한:
Độ nhạy chuột | Mouse sensitivity | 鼠标灵敏度 | マウス感度 | 마우스 감도
Bấm để đổi phím | Click to rebind | 点击改键 | クリックで変更 | 클릭하여 변경
Di chuyển tiến | Move forward | 向前移动 | 前進 | 앞으로 이동
Di chuyển lùi | Move backward | 向后移动 | 後退 | 뒤로 이동
Di chuyển trái | Move left | 向左移动 | 左移動 | 왼쪽 이동
Di chuyển phải | Move right | 向右移动 | 右移動 | 오른쪽 이동
Chạy nhanh | Sprint | 奔跑 | ダッシュ | 달리기
Tóm / Chuyền rương | Grab / Pass chest | 抓取 / 传递宝箱 | 掴み / パス | 잡기 / 패스
Bán / Cướp két | Sell / Raid vault | 出售 / 抢金库 | 売却 / 強奪 | 판매 / 금고 털기
Mở chat nhanh | Quick chat wheel | 快捷聊天轮盘 | クイックチャット | 빠른 채팅
Mở thanh emote | Emote bar | 表情栏 | エモートバー | 이모트 바
Tắt / Bật tiếng | Mute / Unmute | 静音 / 取消静音 | ミュート切替 | 음소거 전환
Chuột trái | Left Click | 鼠标左键 | 左クリック | 좌클릭
Chuột phải | Right Click | 鼠标右键 | 右クリック | 우클릭
Chuột 4 | Mouse 4 | 鼠标侧键 4 | マウス4 | 마우스 4
Chuột 5 | Mouse 5 | 鼠标侧键 5 | マウス5 | 마우스 5
Chọn chế độ chơi | Choose Game Mode | 选择游戏模式 | モード選択 | 게임 모드 선택
Chọn Thú chiến đấu | Choose Your Beast | 选择出战动物 | どうぶつ選択 | 전투 동물 선택
Bước tiếp theo: chọn loài thú và nội tại riêng. | Next step: pick your animal and unique passive. | 下一步：选择动物与专属被动。 | 次へ：動物と固有パッシブを選択。 | 다음 단계: 동물과 고유 패시브를 선택하세요.
Vào phòng chờ | Enter Lobby | 进入大厅 | ロビーへ | 로비 입장
4v4 · 2 Đội | 4v4 · 2 Teams | 4v4 · 2 支队伍 | 4v4・2チーム | 4v4 · 2팀
Hai đội bốn người đối đầu trực diện, phối hợp cướp và bán 3 Kho Báu. | Two teams of four clash head-on to raid and sell 3 Treasures. | 两支四人队伍正面交锋，协作抢夺并出售 3 个宝藏。 | 4人×2チームが激突し、協力して宝物3個を奪い売る。 | 4인 2팀이 정면 대결해 보물 3개를 쟁탈하고 판매합니다.
Duo 4×2 · 4 Đội | Duo 4×2 · 4 Teams | 双人 4×2 · 4 支队伍 | デュオ 4×2・4チーム | 듀오 4×2 · 4팀
Bốn đội hai người hỗn chiến tranh kho báu từ mọi hướng. | Four teams of two battle for treasure from every direction. | 四支双人队伍四面混战争夺宝藏。 | 2人×4チームがあらゆる方向から宝を奪い合う乱戦。 | 2인 4팀이 사방에서 보물을 두고 난전을 벌입니다.
Đại tiệc · 3 Hiệp | Party · 3 Rounds | 派对 · 3 回合 | パーティー・3ラウンド | 파티 · 3라운드
Loại dần đội thấp điểm nhất sau mỗi hiệp. Đội thắng hiệp cuối vô địch! | Lowest-scoring team is eliminated each round. Final round winner takes all! | 每回合淘汰最低分队伍，最终胜者夺冠！ | 各ラウンド最下位が脱落。最終勝者がチャンピオン！ | 매 라운드 최저점 팀 탈락. 최종 승리 팀이 우승!
Tự điền Bot cho đủ đội | Auto-fill empty slots with Bots | 自动填充机器人补位 | 空き枠をボットで補充 | 빈자리 봇 자동 채우기
Bản đồ ban đêm | Night map | 夜间地图 | ナイトマップ | 야간 맵
Chế độ đấu | Match Mode | 对战模式 | 対戦モード | 대전 모드
4v4 (2 đội) | 4v4 (2 teams) | 4v4（2 队） | 4v4（2チーム） | 4v4 (2팀)
Duo 4×2 (4 đội) | Duo 4×2 (4 teams) | 双人 4×2（4 队） | デュオ 4×2（4チーム） | 듀오 4×2 (4팀)
Quyền riêng tư | Privacy | 房间隐私 | 公開設定 | 공개 설정
Mật khẩu phòng (4–20 ký tự) | Room password (4–20 chars) | 房间密码（4–20 字） | パスワード（4〜20文字） | 방 비밀번호 (4~20자)
Thú đang chọn: | Selected beast: | 当前动物： | 選択中の動物： | 선택된 동물:
Nhập mã phòng 6 ký tự | Enter 6-character room code | 输入 6 位房间代码 | 6桁のルームコードを入力 | 6자리 방 코드 입력
Xin mã từ chủ phòng để vào chơi cùng hoặc xem trực tiếp. | Ask the host for the code to play together or watch live. | 向房主索取代码即可一起游玩或观看直播。 | ホストからコードを聞いて参加または観戦できます。 | 방장에게 코드를 받아 함께 플레이하거나 관전하세요.
Chưa có phòng nào đang mở | No open rooms yet | 暂无开放房间 | 公開中のルームはありません | 열려 있는 방이 없습니다
Không tìm thấy phòng cùng mạng LAN | No LAN rooms found | 未找到局域网房间 | LAN内のルームが見つかりません | LAN 방을 찾을 수 없습니다
Nổi bật | Featured | 精选 | 注目 | 추천
Chọn Thú | Choose Beast | 选择动物 | どうぶつ選択 | 동물 선택
Đổi mật khẩu phòng | Change room password | 修改房间密码 | パスワード変更 | 방 비밀번호 변경
Trước | Back | 上一步 | 前へ | 이전
Kỹ năng thú | Beast Skill | 动物技能 | 固有スキル | 동물 스킬
Bến Tây | West pier | 西侧码头 | 西の桟橋 | 서쪽 선착장
Bến Đông | East pier | 东侧码头 | 東の桟橋 | 동쪽 선착장
Mang rương tới bến đang mở | Carry the chest to the open pier | 将宝箱带到开放的码头 | 宝箱を開いている桟橋へ運ぶ | 상자를 열린 선착장으로 옮기세요
Chờ bến thoát mở | Wait for a pier to open | 等待撤离码头开放 | 脱出用の桟橋が開くのを待つ | 탈출 선착장이 열릴 때까지 기다리세요
Nhặt rương để đưa tới bến | Pick up a chest to take to a pier | 拾取宝箱并送往码头 | 宝箱を拾って桟橋へ運ぶ | 상자를 주워 선착장으로 옮기세요
Sống sót để thắng vòng | Survive to win the round | 存活以赢得本轮 | 生き残ってラウンドに勝つ | 살아남아 라운드에서 승리하세요
Đưa vật ghi điểm vào mục tiêu | Bring the scoring item to the goal | 将得分物品送入目标 | 得点アイテムをゴールへ運ぶ | 점수 아이템을 목표로 가져가세요
Giành Kho Báu | Capture Treasure | 争夺宝藏 | 宝物争奪 | 보물 쟁탈
Bám theo từng người chơi (dùng ◀ ▶ hoặc Tab để đổi) | Follow a player (use ◀ ▶ or Tab to switch) | 跟随玩家视角（按 ◀ ▶ 或 Tab 切换） | プレイヤー追従（◀ ▶ または Tab で切替） | 플레이어 추적 (◀ ▶ 또는 Tab으로 전환)
Bay tự do bằng WASD/Q/E, ẩn chuột để xoay góc nhìn | Fly freely with WASD/Q/E, click to lock mouse & look | WASD/Q/E 自由飞行，点击锁定鼠标旋转视角 | WASD/Q/Eで自由飛行、クリックで視点操作 | WASD/Q/E 자유 비행, 클릭하여 시점 회전
Camera tự động quay theo pha gay cấn nhất (ôm rương, cướp két, giao tranh) | Auto-tracks the hottest action (treasure, raids, fights) | 自动追踪最激烈的画面（宝藏、抢金库、团战） | 最も熱い場面（宝・強奪・戦闘）を自動追跡 | 가장 치열한 장면(보물, 약탈, 교전)을 자동 추적
Người chơi trước (←) | Previous player (←) | 上一位玩家 (←) | 前のプレイヤー (←) | 이전 플레이어 (←)
Người chơi kế tiếp (→ / Tab) | Next player (→ / Tab) | 下一位玩家 (→ / Tab) | 次のプレイヤー (→ / Tab) | 다음 플레이어 (→ / Tab)
Gửi Donate ủng hộ chủ phòng | Send a Donate to support the host | 打赏支持房主 | ホストを応援ドネート | 방장 후원하기
Bấm vào sân để ẩn chuột & xoay camera · WASD / Q / E · ESC hiện chuột | Click arena to lock mouse & look · WASD / Q / E · ESC to unlock | 点击赛场锁定鼠标旋转视角 · WASD / Q / E · ESC 显示鼠标 | クリックで視点操作 · WASD / Q / E · ESCで解除 | 클릭하여 시점 회전 · WASD / Q / E · ESC로 해제
Điểm Fan: | Fan Points: | 粉丝积分： | ファンPt： | 팬 포인트:
· Chọn sự kiện rồi bấm | · Pick an event then click | · 选择事件后点击 | · イベントを選んで押す | · 이벤트 선택 후 클릭
hoặc thử vận may | or try your luck | 或试试手气 | または運試し | 또는 행운 시험
Ví Solana khác | Other Solana Wallet | 其他 Solana 钱包 | その他のSolanaウォレット | 기타 Solana 지갑
Chưa tìm thấy ví Solana (hãy cài Phantom / Solflare / Backpack) | No Solana wallet found (install Phantom / Solflare / Backpack) | 未检测到 Solana 钱包（请安装 Phantom / Solflare / Backpack） | Solanaウォレット未検出（Phantom / Solflare / Backpackを導入） | Solana 지갑을 찾을 수 없습니다 (Phantom / Solflare / Backpack 설치)
Ví Solana chưa được mở khóa — hãy kết nối lại ví | Solana wallet is locked — please reconnect | Solana 钱包未解锁 — 请重新连接 | Solanaウォレットがロック中 — 再接続してください | Solana 지갑이 잠겨 있습니다 — 다시 연결하세요
Tên đăng nhập 3–20 ký tự (chữ, số, _ . -) | Username must be 3–20 chars (letters, digits, _ . -) | 用户名需 3–20 位（字母、数字、_ . -） | ユーザー名は3〜20文字（英数字・_ . -） | 아이디는 3~20자(영문, 숫자, _ . -)여야 합니다
Mật khẩu cần 6–64 ký tự | Password must be 6–64 characters | 密码需 6–64 个字符 | パスワードは6〜64文字 | 비밀번호는 6~64자여야 합니다
Mật khẩu nhập lại không khớp | Passwords do not match | 两次输入的密码不一致 | パスワードが一致しません | 비밀번호가 일치하지 않습니다
Đăng nhập thất bại | Login failed | 登录失败 | ログイン失敗 | 로그인 실패
Đăng nhập thành công | Logged in | 登录成功 | ログイン成功 | 로그인 성공
✔ Hợp lệ | ✔ Valid | ✔ 有效 | ✔ 有効 | ✔ 유효함
Chỉ chủ phòng mới đổi được map | Only the host can change the map | 只有房主可以更换地图 | マップ変更はホストのみ可能 | 방장만 맵을 변경할 수 있습니다
Đã gửi lên phòng… | Sent to room… | 已发送至房间… | ルームへ送信中… | 방으로 전송됨…
File quá lớn (tối đa 64 KB) | File too large (max 64 KB) | 文件过大（最大 64 KB） | ファイルが大きすぎます（最大64KB） | 파일이 너무 큽니다 (최대 64KB)
Không tải được danh sách | Failed to load list | 无法加载列表 | リストの読み込みに失敗 | 목록을 불러올 수 없습니다
Chưa có bản đồ cộng đồng nào. | No community maps yet. | 暂无社区地图。 | コミュニティマップはまだありません。 | 커뮤니티 맵이 아직 없습니다.
Mang về vòng bán · | Carry to sell ring · | 带回出售圈 · | 販売サークルへ運ぶ・ | 판매 원으로 운반 ·
ở két địch để cướp | at enemy vault to raid | 在敌方金库抢夺 | 敵金庫で強奪 | 적 금고에서 약탈
Thắng trận nhận: | Victory drop: | 获胜掉落： | 勝利ドロップ： | 승리 보상:
— Mở trong Kho đồ! | — Open in Inventory! | — 在背包中开启！ | — インベントリで開封！ | — 인벤토리에서 열기!
số rương đã bán | chests sold | 出售宝箱数 | 売却チェスト数 | 판매한 상자 수
số lần cướp két | vault raids | 抢金库次数 | 金庫強奪回数 | 금고 약탈 횟수
tổng lượt hạ gục | total KOs | 总击倒数 | 総KO数 | 총 처치 수
HÒA TRẬN! Hai đội ngang tài ngang sức! | DRAW! Both teams are evenly matched! | 平局！双方势均力敌！ | 引き分け！両チーム互角！ | 무승부! 양 팀 막상막하!
Ví này đang chơi trong phòng nên không donate được | Players in the match cannot donate | 正在参赛的钱包无法打赏 | 試合参加中のウォレットはドネート不可 | 경기 중인 지갑은 후원할 수 없습니다
Đã đạt giới hạn sự kiện Donate trong trận này | Match donate event limit reached | 本局打赏事件已达上限 | この試合のドネートイベント上限に到達 | 이번 경기 후원 이벤트 한도 도달
Trận sắp kết thúc — không thể gọi thêm sự kiện | Match ending soon — cannot trigger events | 比赛即将结束，无法再触发事件 | 試合終了間近のためイベント発動不可 | 경기 종료 임박 — 이벤트 호출 불가
Bạn đã dùng hết lượt Vòng Quay Combo trong trận này | You used all Combo Roulette spins this match | 本局连招转盘次数已用完 | この試合のコンボルーレット回数上限 | 이번 경기 콤보 룰렛 횟수를 모두 사용함
Ẩn danh | Anonymous | 匿名 | 匿名 | 익명
Trận đấu chưa diễn ra | Match has not started | 比赛尚未开始 | 試合はまだ開始していません | 경기가 아직 시작되지 않았습니다
Trận sắp kết thúc | Match ending soon | 比赛即将结束 | 試合終了間近 | 경기 종료 임박
Chỉ khán giả mới dùng được Phá Sân | Only spectators can use Chaos actions | 仅观战者可使用捣乱互动 | カオス操作は観戦者のみ可能 | 관전자만 난장판 기능을 사용할 수 있습니다
Tập luyện | Practice | 练习 | 練習 | 연습
Không xác định được tài khoản kho đồ | Could not identify inventory account | 无法识别背包账号 | インベントリアカウント不明 | 인벤토리 계정을 확인할 수 없습니다
Hãy kết nối ví Solana (SIWS) trước | Please connect your Solana wallet (SIWS) first | 请先连接 Solana 钱包（SIWS） | 先にSolanaウォレット（SIWS）を接続してください | 먼저 Solana 지갑(SIWS)을 연결하세요
Loại chìa khóa không hợp lệ | Invalid key type | 无效的钥匙类型 | 無効な鍵の種類 | 유효하지 않은 열쇠 종류
Nonce/chữ ký đã dùng — hãy thanh toán lại | Nonce/signature already used — please pay again | 交易凭证已使用，请重新支付 | 使用済みの署名です。再度お支払いください | 이미 사용된 서명입니다 — 다시 결제하세요
Yêu cầu không hợp lệ | Invalid request | 无效请求 | 無効なリクエスト | 잘못된 요청
Đã nhận chìa nhiệm vụ này rồi | Already claimed this quest key | 已领取过该任务钥匙 | このクエスト鍵は受取済 | 이미 이 퀘스트 열쇠를 수령했습니다
Hãy kết nối ví Solana để Mint NFT | Connect a Solana wallet to Mint NFT | 请连接 Solana 钱包铸造 NFT | NFTミントにはSolanaウォレット接続が必要 | NFT 민팅을 위해 Solana 지갑을 연결하세요
Server chưa cấu hình SERVER_KEYPAIR để Mint NFT | Server has not configured SERVER_KEYPAIR for NFT Mint | 服务器未配置 SERVER_KEYPAIR，无法铸造 NFT | サーバーにSERVER_KEYPAIRが未設定 | 서버에 NFT 민팅용 SERVER_KEYPAIR가 미설정됨
Không tìm thấy vật phẩm trong Kho đồ ví này | Item not found in this wallet's Inventory | 该钱包背包中未找到此物品 | このウォレットのインベントリにアイテムなし | 이 지갑의 인벤토리에 아이템이 없습니다
Vật phẩm này đã được Mint trên Solana rồi | This item is already minted on Solana | 该物品已在 Solana 上铸造 | このアイテムはすでにミント済み | 이미 Solana에 민팅된 아이템입니다
Mint NFT lên Solana Devnet thất bại (kiểm tra số dư SOL ví server) | Failed to Mint NFT on Solana Devnet (check server SOL balance) | Solana Devnet 铸造 NFT 失败（请检查服务器 SOL 余额） | Solana DevnetへのNFTミント失敗（サーバー残高確認） | Solana Devnet NFT 민팅 실패 (서버 SOL 잔액 확인)
Hãy kết nối ví Solana để đăng bán / đấu giá | Connect a Solana wallet to list / auction | 请连接 Solana 钱包上架 / 拍卖 | 出品・オークションにはSolanaウォレット接続が必要 | 판매/경매 등록을 위해 Solana 지갑을 연결하세요
Đã mở phiên đấu giá trên Chợ Solana! | Auction started on Solana Market! | 已在 Solana 市场开启拍卖！ | Solana市場でオークション開始！ | 솔라나 마켓에 경매가 시작되었습니다!
Đã đăng bán vật phẩm lên Chợ Solana! | Item listed on Solana Market! | 物品已上架 Solana 市场！ | Solana市場に出品しました！ | 솔라나 마켓에 아이템이 등록되었습니다!
Hãy kết nối ví Solana trước | Connect a Solana wallet first | 请先连接 Solana 钱包 | 先にSolanaウォレットを接続してください | 먼저 Solana 지갑을 연결하세요
Không thể hủy | Cannot cancel | 无法取消 | キャンセルできません | 취소할 수 없습니다
Hãy kết nối ví Solana để mua | Connect a Solana wallet to buy | 请连接 Solana 钱包购买 | 購入にはSolanaウォレット接続が必要 | 구매를 위해 Solana 지갑을 연결하세요
Món đồ không còn bán | Item is no longer for sale | 该物品已下架 | このアイテムは販売終了 | 더 이상 판매되지 않는 아이템입니다
Nonce/chữ ký đã dùng | Nonce/signature already used | 交易凭证已使用 | 使用済みの署名 | 이미 사용된 서명
Không thấy giao dịch thanh toán hợp lệ trên Solana | No valid payment transaction found on Solana | 未在 Solana 上找到有效支付交易 | Solana上で有効な決済が見つかりません | Solana에서 유효한 결제 내역을 찾을 수 없습니다
Mua thất bại | Purchase failed | 购买失败 | 購入に失敗しました | 구매 실패
Hãy kết nối ví Solana để đặt giá đấu giá | Connect a Solana wallet to place a bid | 请连接 Solana 钱包出价 | 入札にはSolanaウォレット接続が必要 | 입찰을 위해 Solana 지갑을 연결하세요
Đặt giá thất bại | Bid failed | 出价失败 | 入札に失敗しました | 입찰 실패
Đã đặt giá đấu giá cao nhất! | Placed highest bid! | 已成为当前最高出价！ | 最高入札額を更新！ | 최고 입찰가로 입찰했습니다!
Admin Mode: Đã cấp full Thú, Skin, Khung, FX, Rương, Chìa, Vé quay & 150 Vật phẩm! | Admin Mode: Granted all Beasts, Skins, Frames, FX, Crates, Keys, Spins & 150 Items! | 管理员模式：已发放全动物、皮肤、边框、特效、宝箱、钥匙、转盘券与 150 件物品！ | 管理者モード：全動物・スキン・枠・FX・宝箱・鍵・チケット＆150種付与！ | 관리자 모드: 모든 동물, 스킨, 프레임, FX, 상자, 열쇠, 티켓 및 150종 지급!
100% → Sự kiện | 100% → Event | 100% → 触发事件 | 100%→イベント | 100% → 이벤트
Điểm Fan dùng để Phá Sân miễn phí hoặc đặt Dự đoán (+12/phút xem · +3 mỗi lần Cổ vũ) | Fan Points are used for Free Chaos & Predictions (+12/min watching · +3 per Cheer) | 粉丝积分可用于免费捣乱与竞猜（观战每分钟 +12 · 每次助威 +3） | ファンPtは無料カオスや予想に使用（視聴毎分+12・応援+3） | 팬 포인트는 무료 난장판 및 예측에 사용됩니다(시청 분당 +12 · 응원 +3)
Thanh Hype đạt 100% sẽ tự kích hoạt 1 Sự kiện Hỗn loạn trên sân! Bấm Cổ vũ hoặc Bơm Hype để tăng nhanh | Reaching 100% Hype automatically triggers a Chaos Event! Click Cheer or Boost Hype to fill it faster | 热度条达到 100% 将自动触发混乱事件！点击助威或充能热度可快速攒满 | Hypeが100%になるとカオスイベントが自動発動！応援やブーストで加速 | Hype가 100%에 도달하면 혼돈 이벤트가 자동 발동됩니다! 응원이나 부스트로 채우세요
Gió lốc cực mạnh! | Fierce whirlwind gust! | 强旋风来袭！ | 猛烈な突風発生！ | 강력한 회오리 돌풍!
Thông tin phòng | Room Info | 房间信息 | ルーム情報 | 방 정보
Luật chơi & Nhân vật | Match Rules & Beast | 规则与角色 | ルール＆キャラクター | 규칙 및 캐릭터
Thú đang chọn | Selected Beast | 当前动物 | 選択中の動物 | 선택된 동물
Bản đồ sẽ được chọn & bình chọn trong phòng chờ | Maps are picked & voted on inside the lobby | 地图将在大厅中选择与投票 | マップはロビーで選択・投票します | 맵은 로비에서 선택 및 투표합니다
Bản đồ sẽ được bình chọn khi vào trận | Map will be voted on when match starts | 开局时将投票选择地图 | 試合開始時にマップ投票を行います | 경기 시작 시 맵 투표를 진행합니다
Chọn sẵn bản đồ | Pre-select map | 预选地图 | マップを事前選択 | 맵 미리 선택
Hợp lệ | Valid | 有效 | 有効 | 유효함
Đã nhận thưởng | Reward claimed | 已领取奖励 | 報酬を受取済 | 보상 수령 완료
Phí % | Fee % | 手续费 % | 手数料 % | 수수료 %
Phí sàn | Market fee | 市场手续费 | 市場手数料 | 마켓 수수료
Tx | Transaction | 交易 | 取引 | 거래
Người mua: … | Buyer: … | 买家：… | 購入者：… | 구매자: …
DEVNET · Token thử nghiệm không có giá trị. Chọn mạng Devnet trong ví. | DEVNET · Test tokens have no value. Select Devnet in your wallet. | DEVNET · 测试代币无实际价值，请在钱包中选择 Devnet。 | DEVNET・テストトークンに価値はありません。ウォレットでDevnetを選択してください。 | DEVNET · 테스트 토큰은 가치가 없습니다. 지갑에서 Devnet을 선택하세요.
Tiếng Việt | Tiếng Việt | Tiếng Việt | Tiếng Việt | Tiếng Việt
English | English | English | English | English
15 Vật phẩm | 15 Items | 15 件物品 | アイテム15種 | 아이템 15종
+ Vé quay | + Spin tickets | + 转盘券 | + ルーレット券 | + 룰렛 티켓
Cổ vũ streamer | Cheer for the streamer | 为主播助威 | 配信者を応援 | 스트리머 응원
Màu sương | Fog color | 雾气颜色 | 霧の色 | 안개 색상
Bám theo từng người chơi (dùng phím mũi tên hoặc Tab để đổi) | Follow a player (press an arrow key or Tab to switch) | 跟随玩家（按方向键或 Tab 切换） | プレイヤー追従（矢印キーまたはTabで切替） | 플레이어 추적 (화살표 또는 Tab 전환)
Người chơi trước | Previous player | 上一位玩家 | 前のプレイヤー | 이전 플레이어
Người chơi kế tiếp | Next player | 下一位玩家 | 次のプレイヤー | 다음 플레이어
VD: A1B2C3 | e.g. A1B2C3 | 例：A1B2C3 | 例：A1B2C3 | 예: A1B2C3
Thanh nhanh: | Quick bar: | 快捷栏： | クイックバー： | 퀵 바:
CHỌN LÕI · ĐỢT | CHOOSE A CORE · WAVE | 选择核心 · 波次 | コア選択・ウェーブ | 코어 선택 · 웨이브
Người mua: | Buyer: | 买家： | 購入者： | 구매자:
Phí | Fee | 手续费 | 手数料 | 수수료
Cùng mạng LAN | Same LAN | 同一局域网 | 同じLAN | 같은 LAN
bạn | you | 你 | あなた | 나
Còn | Remaining | 剩余 | 残り | 남음
đã nhận | claimed | 已领取 | 受取済 | 수령함
0 Xu | 0 Coins | 0 金币 | 0 コイン | 0 코인
ZoozDays — Cổ vũ streamer | ZoozDays — Streamer Remote | ZoozDays — 直播互动遥控 | ZoozDays — 配信リモコン | ZoozDays — 스트리머 리모컨
Bước 1/2 · Chọn chế độ chơi | Step 1/2 · Choose Game Mode | 步骤 1/2 · 选择游戏模式 | ステップ1/2・モード選択 | 1/2단계 · 게임 모드 선택
Studio streamer | Streamer Studio | 主播工作室 | 配信スタジオ | 스트리머 스튜디오
Kết nối livestream hoặc thử tương tác trước khi lên sóng. Các nút thử không tạo doanh thu. | Connect a livestream or test interactions before going live. Tests do not create earnings. | 连接直播或在开播前测试互动。测试不会产生收入。 | 配信に接続するか、配信前に連携をテストできます。テストでは収益は発生しません。 | 방송에 연결하거나 방송 전에 상호작용을 테스트하세요. 테스트는 수익을 만들지 않습니다.
Kết nối livestream hoặc thử tương tác trước khi lên sóng. | Connect a livestream or test interactions before going live. | 连接直播或在开播前测试互动。 | 配信に接続するか、配信前に連携をテストできます。 | 방송에 연결하거나 방송 전에 상호작용을 테스트하세요.
Tên kênh | Channel name | 频道名称 | チャンネル名 | 채널 이름
Chưa kết nối | Not connected | 未连接 | 未接続 | 연결되지 않음
Không kết nối được | Unable to connect | 无法连接 | 接続できません | 연결할 수 없음
Ngắt | Disconnect | 断开 | 切断 | 연결 해제
Hàng đợi | Queue | 队列 | キュー | 대기열
Chờ | Wait | 等待 | 待機 | 대기
Không xử lý được tương tác TikTok | Could not process the TikTok interaction | 无法处理 TikTok 互动 | TikTokの連携を処理できませんでした | TikTok 상호작용을 처리할 수 없습니다
Tên TikTok không hợp lệ | Invalid TikTok username | TikTok 用户名无效 | TikTokのユーザー名が無効です | 잘못된 TikTok 사용자 이름입니다
Không kết nối được TikTok; đang thử lại | TikTok connection failed; retrying | TikTok 连接失败，正在重试 | TikTokへの接続に失敗しました。再試行中です | TikTok 연결 실패, 재시도 중입니다
Thiếu cấu hình OAuth Twitch hoặc tên kênh không hợp lệ | Twitch OAuth is not configured or the channel name is invalid | 未配置 Twitch OAuth 或频道名称无效 | TwitchのOAuth設定がないか、チャンネル名が無効です | Twitch OAuth 설정이 없거나 채널 이름이 잘못되었습니다
Không kết nối được Twitch; kiểm tra OAuth và quyền truy cập | Twitch connection failed; check OAuth and permissions | Twitch 连接失败，请检查 OAuth 和权限 | Twitchへの接続に失敗しました。OAuthと権限を確認してください | Twitch 연결 실패, OAuth 및 권한을 확인하세요
Chỉ chủ phòng được thử tương tác stream | Only the host can test stream interactions | 只有房主可以测试直播互动 | 配信連携のテストはホストのみ可能です | 방장만 방송 상호작용을 테스트할 수 있습니다
Hãy chờ trước khi thử tiếp | Please wait before testing again | 请稍候再测试 | 次のテストまでお待ちください | 다시 테스트하기 전에 기다려 주세요
Chưa thể mở vote chat | Chat voting is currently unavailable | 暂时无法开启聊天投票 | 現在チャット投票を開始できません | 지금은 채팅 투표를 시작할 수 없습니다
Mở vote chat | Open chat vote | 开启聊天投票 | チャット投票を開始 | 채팅 투표 시작
Sự kiện không hợp lệ | Invalid event | 无效事件 | 無効なイベントです | 잘못된 이벤트입니다
Hàng đợi đầy, sự kiện trùng hoặc dữ liệu không hợp lệ | Queue full, duplicate event, or invalid data | 队列已满、事件重复或数据无效 | キュー満杯、重複イベント、または無効なデータです | 대기열이 가득 찼거나 중복 이벤트 또는 잘못된 데이터입니다
Không xác định được tài khoản | Cannot identify account | 无法识别账户 | アカウントを確認できません | 계정을 확인할 수 없습니다
LIVE · Studio streamer | LIVE · Streamer Studio | 直播中 · 主播工作室 | LIVE・配信スタジオ | LIVE · 스트리머 스튜디오
Hàng đợi Chaos | Chaos queue | 混乱队列 | カオスキュー | 혼돈 대기열
Đang giữ hàng đợi | Queue paused | 队列已暂停 | キュー一時停止中 | 대기열 일시정지
Thử quà tặng | Test Gift | 测试礼物 | ギフトテスト | 선물 테스트
Thử Quà | Test Gift | 测试礼物 | ギフトテスト | 선물 테스트
Thử Bits | Test Bits | 测试 Bits | Bitsテスト | Bits 테스트
Thử thả rương | Test Drop | 测试空投 | ドロップテスト | 상자 테스트
Thử Rương | Test Drop | 测试空投 | ドロップテスト | 상자 테스트
Cài ZoozDays làm ứng dụng toàn màn hình! | Install ZoozDays as a full-screen app! | 将 ZoozDays 安装为全屏应用！ | ZoozDaysを全画面アプリとして追加！ | ZoozDays를 전체 화면 앱으로 설치하세요!
Cài ứng dụng | Install app | 安装应用 | アプリをインストール | 앱 설치
Cài ZoozDays | Install ZoozDays | 安装 ZoozDays | ZoozDays を追加 | ZoozDays 설치
Chia sẻ → Thêm vào màn hình chính | Share → Add to Home Screen | 分享 → 添加到主屏幕 | 共有 → ホーム画面に追加 | 공유 → 홈 화면에 추가
Để cài ZoozDays toàn màn hình, chọn Chia sẻ rồi chọn Thêm vào màn hình chính. | To install ZoozDays as a full-screen app, choose Share, then Add to Home Screen. | 要全屏安装 ZoozDays，请点击分享并选择“添加到主屏幕”。 | 全画面で追加するには、共有から「ホーム画面に追加」を選択してください。 | 전체 화면으로 설치하려면 공유에서 홈 화면에 추가를 선택하세요.
Khán giả mua thêm phiếu (devnet) | Viewers can buy extra votes (Devnet) | 观众可购买额外票数（Devnet） | 観客は追加票を購入可能（Devnet） | 관전자는 추가 표를 구매할 수 있습니다 (Devnet)
Nhập giá đề nghị (SOL) | Enter offer amount (SOL) | 输入报价（SOL） | オファー額を入力（SOL） | 제안 금액 입력 (SOL)
Nhập giá đấu giá (SOL) | Enter bid amount (SOL) | 输入出价（SOL） | 入札額を入力（SOL） | 입찰 금액 입력 (SOL)
Gần nhất | Latest | 最近成交 | 直近 | 최근
Tìm vật phẩm… | Search items… | 搜索物品… | アイテム検索… | 아이템 검색…
Đề nghị | Offers | 报价 | オファー | 제안
Chưa có đề nghị | No offers yet | 暂无报价 | オファーはありません | 제안이 없습니다
Chưa có giao dịch | No trades yet | 暂无成交记录 | 取引履歴はありません | 거래 내역이 없습니다
Lịch sử giá | Price history | 价格历史 | 価格履歴 | 가격 기록
Giá sàn | Floor price | 底价 | フロア価格 | 최저가
Bán gần nhất | Last sale | 最近成交 | 直近取引 | 최근 거래
Giờ | Time | 时间 | 時刻 | 시간
Loại | Type | 类型 | 種類 | 유형
Giá | Price | 价格 | 価格 | 가격
Serial | Serial | 编号 | シリアル | 시리얼
Devnet | Devnet | Devnet | Devnet | Devnet
Chấp nhận | Accept | 接受 | 承認 | 수락
Hủy Offer | Cancel Offer | 取消报价 | オファー取消 | 제안 취소
Doanh thu | Earnings | 收益 | 収益 | 수익
Mã Creator | Creator Code | 创作者代码 | クリエイターコード | 크리에이터 코드
3–16 ký tự A–Z, 0–9 hoặc _ | 3–16 chars: A–Z, 0–9 or _ | 3–16 位字母、数字或下划线 | 3〜16文字（A〜Z・0〜9・_） | 3~16자 (A-Z, 0-9, _)
Link giới thiệu | Referral link | 推荐链接 | 紹介リンク | 추천 링크
Link OBS | OBS link | OBS 链接 | OBSリンク | OBS 링크
Link riêng tư — giữ kín khóa này | Private link — keep this key secret | 私密链接 — 请妥善保管密钥 | 非公開リンク — キーは秘密にしてください | 비공개 링크 — 키를 안전하게 보관하세요
Chép | Copy | 复制 | コピー | 복사
Điều phối | Controls | 播控 | 配信制御 | 방송 제어
Safe Mode | Safe Mode | 安全模式 | セーフモード | 세이프 모드
Giọng đọc | TTS Voice | 语音播报 | 読み上げ | 음성 읽기
Sự kiện | Events | 事件 | イベント | 이벤트
Ngưỡng Alert | Alert min | 提醒门槛 | アラート下限 | 알림 최소액
Mức USD tối thiểu để hiện Alert | Minimum USD to show an Alert | 触发提醒的最低美元金额 | アラート表示の最小USD | 알림 표시 최소 USD
Ngưỡng Hype | Hype goal | 热度目标 | Hype目標 | 열기 목표
Điểm Hype cần đạt để thả rương | Hype required to drop a crate | 触发空投宝箱所需的热度 | クレート投下に必要なHype | 상자 투하에 필요한 열기
Rút SOL | Withdraw SOL | 提取 SOL | SOL出金 | SOL 출금
Chế độ Đại tiệc | Grand Feast | 盛宴模式 | 大宴会モード | 대잔치 모드
3 hiệp loại dần đội thấp điểm nhất. | 3 rounds, eliminating the lowest team each round. | 共 3 回合，每回合淘汰得分最低的队伍。 | 3ラウンド制、各ラウンド最下位チームが脱落。 | 3라운드, 매 라운드 최저점 팀 탈락.
Danh Hiệu Tấu Hài | Fun Awards | 趣味奖项 | おもしろ賞 | 재미 시상
Kẻ Hủy Diệt Đồng Đội | Friendly Fire Specialist | 友军杀手 | 味方クラッシャー | 아군 파괴자
Lần trúng đồng đội | Friendly hits | 误伤队友次数 | 味方ヒット数 | 아군 적중 횟수
Vua Bay Khỏi Map | Ring-Out Royalty | 飞出地图之王 | 場外キング | 추락왕
Lần rơi khỏi bản đồ | Falls off the map | 掉出地图次数 | 場外落下回数 | 맵 추락 횟수
Chuyên Gia Chuyền Bom | Hot Potato Pro | 传炸弹大师 | 爆弾パスの達人 | 폭탄 패스 장인
Lần chuyền bom | Bomb passes | 传递炸弹次数 | 爆弾パス回数 | 폭탄 패스 횟수
Cú Strike Bowling | Bowling Strike | 保龄球全中 | ボウリングストライク | 볼링 스트라이크
Đối thủ trúng Bowling | Opponents hit | 撞倒对手数 | ヒットした相手 | 볼링 적중 수
Nạn Nhân Rương Giả | Mimic Magnet | 假宝箱受害者 | ミミックの餌食 | 미믹 피해자
Rương giả đã mở | Mimics opened | 开启假宝箱次数 | 開けたミミック数 | 연 미믹 수
Bỏ hiệu ứng | Remove effect | 移除特效 | エフェクト解除 | 효과 해제
Đổi hiệu ứng | Change effects | 更换特效 | エフェクト変更 | 효과 변경
Đầu | Head | 头部 | 頭 | 머리
Tay và thân | Body & hands | 手与身体 | 手と体 | 손과 몸
Dấu chân | Footprints | 脚印 | 足跡 | 발자국
Cánh Đào Tay | Sakura Hands | 樱花之手 | 桜の拳 | 벚꽃 손길
Băng Quyền | Frost Fists | 寒冰之拳 | 氷結の拳 | 서리 주먹
Tinh Vân Quyền | Nebula Fists | 星云之拳 | 星雲の拳 | 성운 주먹
Hoàng Kim Quyền | Golden Fists | 黄金之拳 | 黄金の拳 | 황금 주먹
Bước Dung Nham | Magma Steps | 熔岩步履 | 溶岩の足跡 | 용암 발걸음
Bước Thiên Hà | Cosmic Steps | 银河步履 | 銀河の足跡 | 은하 발걸음
Bước Hoàng Kim | Golden Steps | 黄金步履 | 黄金の足跡 | 황금 발걸음
Bước Cực Quang | Aurora Steps | 极光步履 | オーロラの足跡 | 오로라 발걸음
Vòng Anh Đào | Sakura Crown | 樱花光环 | 桜の冠 | 벚꽃 왕관
Vương Miện Băng | Frost Crown | 冰霜王冠 | 氷の王冠 | 서리 왕관
Vòng Cyber | Cyber Halo | 赛博光环 | サイバーハロー | 사이버 헤일로
Vầng Cực Quang | Aurora Halo | 极光光环 | オーロラハロー | 오로라 헤일로
Chọn chế độ | Select Mode | 选择模式 | モード選択 | 모드 선택
Chọn bản đồ | Select Maps | 选择地图 | マップ選択 | 맵 선택
Đội hình | Team Format | 队伍形式 | チーム形式 | 팀 구성
Chọn chế độ và đội hình. | Choose a mode and team format. | 选择模式和队伍形式。 | モードとチーム形式を選択。 | 모드와 팀 구성을 선택하세요.
Chọn bản đồ để tìm hoặc tạo phòng. | Select maps to find or create a lobby. | 选择地图以查找或创建房间。 | マップを選んでロビーを検索・作成。 | 맵을 선택해 방을 찾거나 만드세요.
Chọn ít nhất một bản đồ. | Select at least one map. | 请至少选择一张地图。 | マップを1つ以上選択してください。 | 맵을 하나 이상 선택하세요.
Chưa có bản đồ cho chế độ này. | Maps for this mode are not available yet. | 此模式暂无可用地图。 | このモードのマップはまだありません。 | 이 모드의 맵은 아직 없습니다.
Cướp và thoát | Loot and Escape | 掠夺与逃脱 | 奪って脱出 | 약탈과 탈출
Luật biến đổi | Changing Rules | 变化规则 | 変化するルール | 변화하는 규칙
Ghi điểm | Score Points | 得分 | 得点 | 득점
Sống sót | Survive | 生存 | 生き残れ | 생존
Tạo phòng | Create Lobby | 创建房间 | ロビー作成 | 방 만들기
Tìm phòng | Find Lobby | 查找房间 | ロビー検索 | 방 찾기
Bỏ chọn | Select None | 全部取消 | 全解除 | 선택 해제
Sống sót và giành ba sao để thắng. | Survive and earn three stars to win. | 生存并赢得三颗星以获胜。 | 生き残って星を3つ獲得すると勝利。 | 생존하고 별 세 개를 모아 승리하세요.
Đưa vật ghi điểm vào mục tiêu của đội. | Deliver the scoring object to your team's goal. | 将得分物品送入己方目标。 | 得点アイテムをチームのゴールへ運ぶ。 | 득점 물체를 팀 목표 지점으로 운반하세요.
Mang chiến lợi phẩm đến cổng thoát để ghi điểm. | Carry loot to an exit gate to score. | 将战利品带到出口得分。 | 戦利品を脱出口へ運んで得点。 | 전리품을 탈출구로 운반해 득점하세요.
Sống sót qua các vòng với luật biến đổi. | Survive rounds with changing rules. | 在变化规则的回合中生存。 | 変化するルールの各ラウンドを生き残る。 | 변화하는 규칙 속에서 라운드를 생존하세요.
Thành tựu | Achievements | 成就 | 実績 | 업적
Album | Album | 图鉴 | アルバム | 앨범
Micro | Microphone | 麦克风 | マイク | 마이크
Bạn bè | Friends | 好友 | フレンド | 친구
Âm thanh | Audio | 音频 | オーディオ | 오디오
Khoảnh khắc | Moments | 精彩瞬间 | 思い出 | 순간
Chưa có ảnh trong album. | No photos in this album yet. | 相册中暂无照片。 | アルバムにはまだ写真がありません。 | 아직 앨범에 사진이 없습니다.
Lọc | Filter | 筛选 | フィルター | 필터
Sắp xếp | Sort | 排序 | 並び替え | 정렬
Hoàn thành | Completed | 已完成 | 完了 | 완료
Chưa hoàn thành | Incomplete | 未完成 | 未完了 | 미완료
Tiến độ | Progress | 进度 | 進捗 | 진행도
Tên | Name | 名称 | 名前 | 이름
Trưng bày thành tựu | Achievement showcase | 成就展示 | 実績ショーケース | 업적 전시
Chưa ghim | Not pinned | 未置顶 | 未ピン留め | 고정되지 않음
Ghim thành tựu | Pin achievement | 置顶成就 | 実績をピン留め | 업적 고정
Ghim | Pin | 置顶 | ピン留め | 고정
Nước đang dâng | Water Rising | 水位上涨 | 水位上昇 | 수위 상승
Gió giật | Wind Gust | 阵风 | 突風 | 돌풍
Sàn sắp vỡ | Floor Breaking | 地板即将破裂 | 床が崩れる | 바닥 붕괴 경고
Sàn đóng băng | Floor Freezing | 地板结冰 | 床が凍結 | 바닥 결빙
Sắp ngạt nước! | Drowning! | 即将溺水！ | 溺れそう！ | 익사 위험!
Lên vùng cao ngay! | Get to High Ground! | 快去高处！ | 高台へ逃げろ！ | 높은 곳으로 대피!
Ghe đang dịch chuyển | Boats Moving | 船只移动 | 船が移動中 | 배 이동 중
Mục tiêu ghi điểm | Scoring Objective | 得分目标 | 得点目標 | 득점 목표
Cổng thoát | Escape Gate | 逃生出口 | 脱出口 | 탈출구
Vòng | Round | 回合 | ラウンド | 라운드
Còn sống | Alive | 存活 | 生存 | 생존
Sương độc | Toxic Fog | 毒雾 | 毒霧 | 독성 안개
Hiệp phụ | Overtime | 加时赛 | 延長戦 | 연장전
Cổng thoát đang mở | Escape Gate Open | 出口已开启 | 脱出口開放中 | 탈출구 열림
Cổng thoát đang đóng | Escape Gate Closed | 出口已关闭 | 脱出口閉鎖中 | 탈출구 닫힘
Trọng lực thấp | Low Gravity | 低重力 | 低重力 | 저중력
Trọng lực còn 55%, nhảy và rơi chậm hơn | Gravity is 55%; slower jumps and falls | 重力降至55%，跳跃和下落更慢 | 重力55％、ジャンプと落下がゆっくり | 중력 55%, 점프와 낙하가 느려집니다
Kích thước nhân vật tăng 20% | Character size increases by 20% | 角色体型增大20% | キャラクターの大きさが20％増加 | 캐릭터 크기가 20% 증가합니다
Vũ khí rơi thêm trong vòng này | Extra weapons fall during this round | 本回合额外掉落武器 | このラウンド中に武器が追加で降る | 이번 라운드에 무기가 추가로 떨어집니다
Sàn giảm bám khi đổi hướng và dừng | Less floor grip when turning and stopping | 转向和停止时地面抓地力降低 | 方向転換と停止時に床が滑りやすい | 방향 전환과 정지 시 바닥 접지력이 줄어듭니다
Tốc độ di chuyển tăng 30% | Movement speed increases by 30% | 移动速度提高30% | 移動速度が30％増加 | 이동 속도가 30% 증가합니다
Lực đẩy lùi tăng gấp đôi | Knockback force is doubled | 击退力加倍 | ノックバックの力が2倍 | 밀쳐내는 힘이 두 배가 됩니다
Cổng sắp đóng | Gate closing | 出口即将关闭 | ゲートが閉じる | 출구가 곧 닫힙니다
Đầu lớn | Big Head | 大头 | ビッグヘッド | 큰 머리
Mưa vũ khí | Weapon Rain | 武器雨 | 武器の雨 | 무기 비
Sàn trơn | Slippery Floor | 湿滑地面 | 滑る床 | 미끄러운 바닥
Tăng tốc | Turbo Speed | 加速 | スピードアップ | 속도 증가
Đẩy lùi gấp đôi | Double Knockback | 双倍击退 | 吹き飛ばし2倍 | 넉백 두 배
Đổi skin | Change Skin | 更换皮肤 | スキン変更 | 스킨 변경
Yêu thích | Favorite | 收藏 | お気に入り | 즐겨찾기
Nổi bật | Featured | 精选 | おすすめ | 추천
Hồ sơ người chơi | Player Profile | 玩家资料 | プレイヤープロフィール | 플레이어 프로필
Emote nhanh | Quick Emotes | 快捷表情 | クイックエモート | 빠른 이모트
Bỏ emote | Remove Emote | 移除表情 | エモートを外す | 이모트 제거
Chọn emote | Choose Emotes | 选择表情 | エモートを選ぶ | 이모트 선택
Ghe di động | Moving Boats | 移动船只 | 動く船 | 움직이는 배
Phần thưởng | Rewards | 奖励 | 報酬 | 보상
Menu | Menu | 菜单 | メニュー | 메뉴
Last Stand | Last Stand | 最后生还 | ラストスタンド | 최후의 생존자
Team Score | Team Score | 团队得分 | チームスコア | 팀 득점
Heist Rush | Heist Rush | 劫掠突围 | ハイストラッシュ | 강탈 탈출
Chaos Lab | Chaos Lab | 混沌实验室 | カオスラボ | 혼돈 실험실
Cổ điển | Classic | 经典模式 | クラシック | 클래식
Giành kho báu | Treasure Hunt | 争夺宝藏 | 宝の争奪 | 보물 쟁탈
Bán kho báu tại két đội mình và cướp xu từ két đối thủ. | Sell treasure at your team vault and steal coins from rival vaults. | 在己方金库出售宝藏，并从对手金库偷取金币。 | 味方の金庫で宝を売り、敵の金庫からコインを奪おう。 | 아군 금고에서 보물을 팔고 상대 금고에서 코인을 훔치세요.
Mất kết nối | Disconnected | 连接已断开 | 接続が切れました | 연결 끊김
Tàu Ngầm Cam Ranh | Cam Ranh Submarine | 金兰湾潜艇 | カムラン潜水艦 | 깜라인 잠수함
Vịnh Hạ Long | Ha Long Bay | 下龙湾 | ハロン湾 | 하롱베이
Cầu Vàng Đà Nẵng | Da Nang Golden Bridge | 岘港金桥 | ダナン・ゴールデンブリッジ | 다낭 골든 브리지
Đỉnh Fansipan | Fansipan Peak | 番西邦峰 | ファンシーパン山頂 | 판시판 정상
Chợ Nổi Cái Răng | Cai Rang Floating Market | 丐让水上市场 | カイラン水上マーケット | 까이랑 수상시장
Phố Cổ Hội An | Hoi An Old Town | 会安古城 | ホイアン旧市街 | 호이안 구시가지
Chợ Bến Thành | Ben Thanh Market | 滨城市场 | ベンタイン市場 | 벤탄 시장
Ga Hà Nội | Hanoi Station | 河内车站 | ハノイ駅 | 하노이역
Nhà Thi Đấu Mỹ Đình | My Dinh Arena | 美亭体育馆 | ミーディン・アリーナ | 미딘 경기장
Cố Đô Huế | Hue Imperial Hall | 顺化皇城 | フエ王宮 | 후에 황궁
Xưởng Kẹo Dừa Bến Tre | Ben Tre Coconut Candy Factory | 槟椥椰子糖工厂 | ベンチェ・ココナッツ工場 | 벤째 코코넛 사탕 공장
Sảnh Kính Landmark 81 | Landmark 81 Skyhall | 地标81玻璃大厅 | ランドマーク81スカイホール | 랜드마크 81 스카이홀
Nước dâng · lên tháp | Rising water · reach the tower | 涨水 · 登上高塔 | 水位上昇・塔へ登ろう | 수위 상승 · 탑으로 이동
Cầu gỗ sập theo nhịp | Collapsing wooden bridges | 定时坍塌的木桥 | 周期的に崩れる木の橋 | 주기적으로 무너지는 나무다리
Gió giật · núp sau trụ | Wind gusts · shelter behind pillars | 阵风 · 躲到柱后 | 突風・柱の陰へ | 돌풍 · 기둥 뒤로 대피
Sàn băng · biển mây 3.143m | Icy floor · sea of clouds at 3,143 m | 冰面 · 海拔3143米的云海 | 凍結床・標高3,143mの雲海 | 얼음 바닥 · 해발 3,143m 구름바다
Ghe nổi bob · dạt ra xa | Bobbing boats · outward drift | 浮船起伏 · 向外漂移 | 揺れる船・外側へ漂流 | 흔들리는 배 · 바깥쪽으로 표류
Nước lũ · bến thoát luân phiên | Floodwater · rotating escape docks | 洪水 · 轮换逃生码头 | 洪水・交代する脱出桟橋 | 홍수 · 번갈아 열리는 탈출 부두
Bóng năng lượng · 5 bàn thắng | Energy ball · 5 goals | 能量球 · 5个进球 | エナジーボール・5ゴール | 에너지 공 · 5골
Kiện than · 2 tàu hỏa · cửa ga | Coal crates · 2 trains · station exits | 煤箱 · 2列火车 · 车站出口 | 石炭の木箱・2本の列車・駅の出口 | 석탄 상자 · 열차 2대 · 역 출구
4 cổng luân phiên · sạp chợ 3 trục | 4 rotating gates · market stalls on 3 axes | 4个轮换出口 · 三轴市场摊位 | 交代する4つの門・3軸の市場屋台 | 번갈아 열리는 문 4개 · 3축 시장 가판대
Cầu lửa thần công · cổng Ngọ Môn | Cannon fireball · Meridian Gate | 火炮火球 · 午门 | 大砲の火球・午門 | 대포 화염구 · 응오몬
Sàn kính vỡ · thang máy thoát hiểm | Breaking glass floors · escape elevators | 碎裂玻璃地板 · 逃生电梯 | 割れるガラス床・脱出エレベーター | 깨지는 유리 바닥 · 탈출 엘리베이터
Kẹo dừa · băng chuyền 2 tầng · bến sông | Coconut candy · 2-level conveyors · river docks | 椰子糖 · 双层传送带 · 河岸码头 | ココナッツ飴・2階建てコンベヤー・川の桟橋 | 코코넛 사탕 · 2층 컨베이어 · 강 부두
Vào phòng trước khi bật micro. | Join a room before enabling your microphone. | 请先加入房间再开启麦克风。 | マイクを有効にする前にルームに参加してください。 | 마이크를 켜기 전에 방에 입장하세요.
Không mở được micro. Kiểm tra quyền trình duyệt. | Cannot open microphone. Check browser permissions. | 无法开启麦克风，请检查浏览器权限。 | マイクを開けません。ブラウザーの権限を確認してください。 | 마이크를 열 수 없습니다. 브라우저 권한을 확인하세요.
Chạm màn hình để nghe voice. | Tap the screen to hear voice chat. | 点击屏幕收听语音。 | 画面をタップしてボイスチャットを再生してください。 | 화면을 눌러 음성 채팅을 들으세요.
Không kết nối được voice. Thử tắt và bật lại micro. | Voice connection failed. Toggle the microphone to retry. | 语音连接失败，请关闭并重新开启麦克风。 | 音声接続に失敗しました。マイクをオフにして再度オンにしてください。 | 음성 연결에 실패했습니다. 마이크를 껐다 다시 켜세요.
Kết nối và xác thực ví trước. | Connect and verify your wallet first. | 请先连接并验证钱包。 | 先にウォレットを接続して認証してください。 | 먼저 지갑을 연결하고 인증하세요.
Yêu cầu bạn bè không hợp lệ. | Invalid friend request. | 好友请求无效。 | 無効なフレンド申請です。 | 잘못된 친구 요청입니다.
Địa chỉ ví bạn bè | Friend wallet address | 好友钱包地址 | フレンドのウォレットアドレス | 친구 지갑 주소
Gửi lời mời | Send request | 发送请求 | 申請を送る | 요청 보내기
Chưa có bạn bè. | No friends yet. | 暂无好友。 | フレンドはまだいません。 | 아직 친구가 없습니다.
Lời mời kết bạn | Friend requests | 好友请求 | フレンド申請 | 친구 요청
Từ chối | Decline | 拒绝 | 拒否 | 거절
Không hợp lệ | Invalid | 无效 | 無効 | 잘못된 요청
Hãy kết nối ví (SIWS) trước | Connect your wallet (SIWS) first | 请先连接钱包（SIWS） | 先にウォレットを接続してください（SIWS） | 먼저 지갑을 연결하세요(SIWS)
{name} thắng | {name} wins | {name}获胜 | {name}の勝利 | {name} 승리
Đã chọn {map} — đủ người vote sẽ vào trận ngay! | Selected {map} — the match starts when everyone votes! | 已选择{map}，所有人投票后立即开始！ | {map}を選択しました。全員の投票後に開始します！ | {map} 선택 — 모두 투표하면 경기가 시작됩니다!
Ngôn ngữ | Language | 语言 | 言語 | 언어
Chọn chế độ chơi. | Choose a game mode. | 请选择游戏模式。 | ゲームモードを選択してください。 | 게임 모드를 선택하세요.
Tuỳ chỉnh phòng rồi tạo hoặc tìm phòng. | Configure room settings, then create or find a lobby. | 配置房间设置，然后创建或寻找房间。 | ルーム設定を行い、作成または検索してください。 | 방 설정을 구성한 뒤 방을 만들거나 찾으세요.
Chế độ phòng | Room visibility | 房间可见性 | ルーム公開設定 | 방 공개 설정
Công khai | Public | 公开 | 公開 | 공개
Riêng tư | Private | 私密 | 非公開 | 비공개
Thời lượng | Duration | 时长 | 試合時間 | 경기 시간
Thêm Bot lấp chỗ trống | Fill empty slots with bots | 用机器人填补空位 | 空き枠にボットを追加 | 빈 자리에 봇 채우기
Ban đêm | Night | 夜间 | 夜間 | 야간
Bước tiếp theo: Chọn thú (90s) → Vote bản đồ (40s) → Vào trận. | Next: Pick Beast (90s) → Map Vote (40s) → Match. | 下一步：选择猛兽（90秒）→ 地图投票（40秒）→ 开始比赛。 | 次へ：アニマル選択（90秒）→ マップ投票（40秒）→ 試合開始。 | 다음: 동물 선택(90초) → 맵 투표(40초) → 경기 시작.
Bản đồ sẽ được bình chọn trong 40s sau bước Chọn thú. | Maps are voted on for 40s after Beast Select. | 选择猛兽后将进行40秒地图投票。 | アニマル選択後に40秒間のマップ投票を行います。 | 동물 선택 후 40초간 맵 투표를 진행합니다.
Đã sẵn sàng | Ready | 已准备 | 準備完了 | 준비 완료
Chọn bản đồ bạn muốn chơi — đủ phiếu sẽ vào trận ngay, hết 40s chọn bản đồ nhiều phiếu nhất. | Vote for a map — starts once all vote, or highest votes after 40s. | 选择想玩的地图 — 全员投票后立即开始，40秒后选择票数最高的地图。 | 遊びたいマップに投票 — 全員投票で即開始、40秒後に最多得票マップで開始。 | 플레이할 맵을 투표하세요 — 모두 투표하면 즉시 시작, 40초 후 최다 득표 맵 선택.
Đấu trường Việt Nam | Vietnam Arenas | 越南竞技场 | ベトナムアリーナ | 베트남 아레나
12 Bản đồ · 4 Chế độ | 12 Maps · 4 Modes | 12张地图 · 4种模式 | 12マップ・4モード | 12개 맵 · 4개 모드
Skin · Hiệu ứng · Chợ Solana | Skins · Effects · Solana Market | 皮肤 · 特效 · Solana市场 | スキン・エフェクト・Solana市場 | 스킨 · 이펙트 · Solana 마켓
Đấu đội 4v4 | 4v4 Team | 4v4 组队 | 4v4 チーム | 4v4 팀전
Cặp đôi (2v2) | Duos (2v2) | 双人组队 (2v2) | デュオ (2v2) | 듀오 (2v2)
Đấu đơn (Tự do) | Free-for-All | 自由混战 | フリーフォーオール | 개인전 (자유)
2 người × 3 đội | 3 teams of 2 | 3 队，每队 2 人 | 2人 × 3チーム | 2명 × 3팀
3 người × 2 đội | 2 teams of 3 | 2 队，每队 3 人 | 3人 × 2チーム | 3명 × 2팀
2 người × 2 đội | 2 teams of 2 | 2 队，每队 2 人 | 2人 × 2チーム | 2명 × 2팀
Cài đặt trận | Match Settings | 比赛设置 | 試合設定 | 경기 설정
Thống kê | Stats & History | 统计与战绩 | 統計・履歴 | 통계 및 전적
Lịch sử | History | 战绩 | 履歴 | 전적
Đồ của tôi | My Items | 我的物品 | 所持アイテム | 내 아이템
Danh mục | Catalog | 图鉴目录 | カタログ | 도감
Tất cả rương | All Crates | 全部宝箱 | すべてのクレート | 모든 상자
Chưa có | Unowned | 未拥有 | 未所持 | 미보유
Bạn chưa sở hữu vật phẩm nào. | You don't own any items yet. | 您还没有任何物品。 | まだアイテムを所持していません。 | 아직 보유한 아이템이 없습니다.
Mở rương ngay | Open Crates | 立即开箱 | クレートを開ける | 상자 열기
Đã chọn | Picked | 已选择 | 選択済み | 선택 완료
Nguồn dữ liệu & Ghi công | Credits & Map Data | 数据来源与致谢 | クレジット・地図データ | 출처 및 지도 데이터
Dữ liệu bản đồ địa lý: | Map geographic data: | 地理地图数据： | 地図データ： | 지도 지리 데이터:
`;
