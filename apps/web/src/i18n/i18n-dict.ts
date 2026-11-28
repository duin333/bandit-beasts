// Từ điển giao diện: khoá = câu tiếng Việt gốc (đúng như trong code/HTML); cột: en | zh | ja | ko.
// Thêm chuỗi mới: thêm một dòng "vi | en | zh | ja | ko". Chuỗi không có trong từ điển giữ nguyên tiếng Việt.
export const RAW = `
Vào chơi | Play | 开始游戏 | プレイ | 플레이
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
Hiếm | Rare | 稀有 | レア | 레어
Sử thi | Epic | 史诗 | エピック | 에픽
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
Tuỳ chỉnh bố cục nút | Customize HUD layout | 自定义按键布局 | ボタン配置編集 | 버튼 레이아웃 편집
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
Chống nóng (30 FPS) | Cooling (30 FPS) | 防过热（30 帧） | 発熱対策（30FPS） | 발열 방지 (30FPS)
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
Tạo phòng | Create room | 创建房间 | ルーム作成 | 방 만들기
Vào phòng | Join room | 加入房间 | ルームに入る | 방 입장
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
Cao | High | 高 | 高 | 높음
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
Đang hồi sinh… | Respawning… | 复活中… | 復活中… | 부활 중…
Đang đột nhập két… | Breaking into the vault… | 正在破解金库… | 金庫に侵入中… | 금고 침입 중…
Đang tóm | Grabbing | 抓取中 | つかみ中 | 잡는 중
Choáng | Stunned | 眩晕 | スタン | 기절
Choáng! | Stunned! | 眩晕! | スタン! | 기절!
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
Huy hiệu NFT: | NFT badge: | NFT 徽章: | NFTバッジ: | NFT 배지:
xem trên Explorer | view on Explorer | 在浏览器中查看 | Explorerで見る | 익스플로러에서 보기
Huy hiệu vô địch: | Champion badges: | 冠军徽章: | 優勝バッジ: | 우승 배지:
Đang ôm Kho Báu: vào vòng bán ở base để tự bán · | Carrying treasure: enter your base ring to auto-sell · | 携带宝藏: 进入基地圈自动出售 · | 宝物所持中: 拠点サークルで自動売却 · | 보물 소지 중: 기지 원 안에서 자동 판매 · 
để bán · | to sell · | 出售 · | で売却 · | 로 판매 ·
chuyền | pass | 传递 | パス | 전달
Giành Kho Báu · giữ | Grab treasure · hold | 夺取宝藏 · 按住 | 宝物を奪え · 長押し | 보물 쟁탈 · 길게 누르기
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
Không giới hạn | Unlimited | 不限制 | 無制限 | 제한 없음
Bóng đổ | Shadows | 阴影 | 影 | 그림자
Tắt | Off | 关 | オフ | 끄기
Thấp | Low | 低 | 低 | 낮음
Viền sáng (rim light) | Rim light | 边缘光 | リムライト | 림 라이트
Viền đen quanh vật thể | Black outlines | 物体黑色描边 | オブジェクトの黒い輪郭 | 오브젝트 검은 외곽선
Hiệu ứng | Effects | 特效 | エフェクト | 효과
Chất lượng nước biển | Water quality | 海水质量 | 海の品質 | 바다 품질
Đơn giản | Simple | 简单 | シンプル | 단순
Tiêu chuẩn (sóng, bọt, phản chiếu) | Standard (waves, foam, reflections) | 标准 (波浪、泡沫、反射) | 標準 (波・泡・反射) | 표준 (파도, 거품, 반사)
Cao (sóng chi tiết) | High (detailed waves) | 高 (精细波浪) | 高 (細かい波) | 높음 (정교한 파도)
Phát sáng (bloom) | Bloom | 泛光 (Bloom) | ブルーム | 블룸
Mờ chuyển động (motion blur) | Motion blur | 动态模糊 | モーションブラー | 모션 블러
Cường độ motion blur | Motion blur strength | 动态模糊强度 | モーションブラーの強さ | 모션 블러 강도
Tiếp tục trận | Resume match | 继续比赛 | 試合に戻る | 경기 계속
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
Không giới hạn | Unlimited | 不限时 | 無制限 | 무제한
Tự giảm độ phân giải | Dynamic resolution | 动态分辨率 | 動的解像度 | 동적 해상도
Tầm nhìn | Fog / view distance | 雾 / 视距 | 霧 / 描画距離 | 안개 / 시야 거리
Tiêu chuẩn | Standard | 标准 | 標準 | 표준
Nước biển | Water quality | 海水质量 | 海の品質 | 바다 품질
Mờ chuyển động | Motion blur | 动态模糊 | モーションブラー | 모션 블러
Độ mờ | Motion blur strength | 动态模糊强度 | モーションブラーの強さ | 모션 블러 강도
Phát sáng | Bloom | 泛光 | ブルーム | 블룸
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
Cao | Height | 高 | 高さ | 높이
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
Băng Giá | Frost | 冰霜 | フロスト | 서리
Dung Nham | Lava | 熔岩 | ラバ | 용암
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
Đang chơi | Playing | 游戏中 | プレイ中 | 플레이 중
phút | min | 分钟 | 分 | 분
Thoát game? | Quit game? | 退出游戏? | ゲームを終了? | 게임을 종료할까요?
Bạn có chắc muốn thoát không? | Are you sure you want to quit? | 确定要退出吗? | 本当に終了しますか? | 정말 종료하시겠습니까?
Mật khẩu (4–20 ký tự) | Password (4–20 chars) | 密码(4–20 个字符) | パスワード(4〜20文字) | 비밀번호(4–20자)
Mua | Buy | 购买 | 購入 | 구매
Khóa | Locked | 未解锁 | ロック中 | 잠김
Xem thử | Preview | 预览 | プレビュー | 미리보기
Mặc định | Default | 默认 | デフォルト | 기본
Không khung | No frame | 无边框 | フレームなし | 프레임 없음
Không hiệu ứng | No effect | 无特效 | エフェクトなし | 효과 없음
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
Khoá sau | Locks in | 锁定倒计时 | ロックまで | 잠금까지
Đã khoá | Locked | 已锁定 | ロック済み | 잠김
Hoàn điểm | Refunded | 已退还 | 返却 | 환불됨
Đã đặt | Bet | 已下注 | ベット済み | 베팅함
Bạn đúng! | You got it! | 你猜对了！ | 正解！ | 정답!
Chưa đúng | Not this time | 这次没猜中 | 残念 | 아쉽게 실패
Đang ôm rương | Carrying a chest | 正抱着宝箱 | 宝箱を持っている | 상자를 든 사람
Đang bán | Selling | 出售中 | 売却中 | 판매 중
Sự kiện kế tiếp | Next event | 下一个事件 | 次のイベント | 다음 이벤트
Đội nào thắng trận? | Which team wins? | 哪支队伍会获胜？ | どのチームが勝つ？ | 어느 팀이 이길까요?
Đội nào bán Kho Báu kế tiếp? | Which team sells the next treasure? | 哪支队伍会卖出下一个宝藏？ | 次に宝物を売るのはどのチーム？ | 다음 보물을 파는 팀은?
Sự kiện nào sẽ được chọn? | Which event will be chosen? | 哪个事件会被选中？ | どのイベントが選ばれる？ | 어떤 이벤트가 선택될까요?
Có | Yes | 是 | はい | 예
Không | No | 否 | いいえ | 아니오
Replay quá dài nên một phần đã bị lược bớt | The replay was too long, so part of it was trimmed | 回放过长，部分内容已被精简 | リプレイが長すぎるため一部が省略されました | 리플레이가 너무 길어 일부가 생략되었습니다
Mất kết nối đồ hoạ, đang thử khôi phục… | Graphics context lost, trying to recover… | 图形上下文丢失，正在尝试恢复… | グラフィックが失われました。復旧を試みています… | 그래픽 연결이 끊겨 복구를 시도하는 중…
Đồ hoạ đã khôi phục | Graphics restored | 图形已恢复 | グラフィックを復旧しました | 그래픽이 복구되었습니다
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
Đang tải… | Loading… | 加载中… | 読み込み中… | 불러오는 중…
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
Bản đồ nhỏ | Minimap | 小地图 | ミニマップ | 미니맵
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
Phòng đang không nhận donate | This room is not accepting donations | 房间当前不接受赠送 | このルームはドネートを受け付けていません | 이 방은 후원을 받지 않습니다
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
Lấy link overlay OBS | Get OBS overlay link | 获取 OBS 覆盖层链接 | OBSオーバーレイのリンクを取得 | OBS 오버레이 링크 받기
Công cụ chủ phòng | Host tools | 房主工具 | ホストツール | 방장 도구
Tạm dừng donate | Pause donations | 暂停赠送 | ドネート一時停止 | 후원 일시 중지
Mở lại donate | Resume donations | 恢复赠送 | ドネート再開 | 후원 다시 열기
Huỷ dự đoán (hoàn điểm) | Cancel predictions (refund) | 取消预测（返还） | 予想を取り消し（返却） | 예측 취소 (환불)
Đã gửi donate, đang chờ xác nhận trên chain… | Donation sent, waiting for on-chain confirmation… | 赠送已发送，等待链上确认… | ドネートを送信しました。オンチェーン確認待ち… | 후원을 보냈습니다. 온체인 확인 대기 중…
Máy có vẻ đang nóng hoặc quá tải: đã bật Chế độ chống nóng (có thể tắt trong Cài đặt) | The device seems hot or overloaded: Cooling mode was turned on (you can turn it off in Settings) | 设备似乎过热或负载过高：已开启防发热模式（可在设置中关闭） | 端末が高温または高負荷のようです：冷却モードをオンにしました（設定でオフにできます） | 기기가 뜨겁거나 과부하 상태입니다: 발열 방지 모드를 켰습니다 (설정에서 끌 수 있음)
Chế độ một tay (cần gạt và nút gom về phía ngón cái phải) | One-handed mode (stick and buttons grouped near the right thumb) | 单手模式（摇杆和按钮集中到右手拇指附近） | 片手モード（スティックとボタンを右親指側に集約） | 한 손 모드 (스틱과 버튼을 오른쪽 엄지 쪽으로 모음)
Xem trận | Watch live | 观看比赛 | 試合を観戦 | 경기 관전
Tất cả | All | 全部 | すべて | 전체
Có donate | Donations on | 可打赏 | ドネーションあり | 후원 가능
Sắp kết thúc | Ending soon | 即将结束 | まもなく終了 | 곧 종료
Không donate | No donations | 不可打赏 | ドネーションなし | 후원 없음
Chưa có trận nào đang diễn ra | No live matches right now | 暂无进行中的比赛 | 進行中の試合はありません | 진행 중인 경기가 없습니다
Không có trận phù hợp | No matching matches | 没有符合的比赛 | 該当する試合なし | 해당하는 경기가 없습니다
Đổi thú: | Beast: | 更换动物: | 動物: | 동물:
Đổi Thú | Change Beast | 更换动物 | 動物を変更 | 동물 변경
Đổi thú | Change beast | 更换动物 | 動物を変更 | 동물 변경
CHƠI NGAY | PLAY NOW | 立即开始 | 今すぐプレイ | 지금 플레이
Phòng chơi | Rooms | 房间 | ルーム | 방
Phòng mở | Open rooms | 开放房间 | 公開ルーム | 공개 방
Nhập mã | Enter code | 输入代码 | コード入力 | 코드 입력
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
Tài khoản Bandit Beasts | Bandit Beasts Account | Bandit Beasts 账号 | Bandit Beasts アカウント | Bandit Beasts 계정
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
Tất cả | All | 全部 | すべて | 전체
Thường | Common | 普通 | コモン | 일반
Ít gặp | Uncommon | 精良 | アンコモン | 고급
Hiếm | Rare | 稀有 | レア | 희귀
Sử thi | Epic | 史诗 | エピック | 영웅
Huyền thoại | Legendary | 传说 | レジェンド | 전설
Cổ Điển | Classic | 经典 | クラシック | 클래식
Rừng Rậm | Jungle | 丛林 | ジャングル | 정글
Hải Tặc | Pirate | 海盗 | パイレーツ | 해적
Băng Giá | Ice | 冰霜 | アイス | 빙하
Dung Nham | Lava | 熔岩 | ラヴァ | 용암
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
Mua | Buy | 购买 | 購入 | 구매
Trúng | Won | 中奖 | 当選 | 당첨
Giá | Price | 价格 | 価格 | 가격
Khởi điểm | Start | 起拍价 | 開始価格 | 시작가
Sàn | Floor | 底价 | 下限 | 하한
`;
