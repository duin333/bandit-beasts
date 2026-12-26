import { icon } from "../ui/icons";
// Đa ngôn ngữ: giữ nguyên chuỗi tiếng Việt trong code/HTML, dịch trực tiếp trên DOM theo từ điển (i18n-dict.ts).
// Node văn bản và thuộc tính (placeholder/title/alt/aria-label) được dịch lúc tạo và khi thay đổi; đổi ngôn ngữ dịch lại từ bản gốc.
import { RAW } from "./i18n-dict";

export type Lang = "vi" | "en" | "zh" | "ja" | "ko";
export const LANGS: { id: Lang; name: string; short: string }[] = [
  { id: "vi", name: "Tiếng Việt", short: "VI" }, { id: "en", name: "English", short: "EN" },
  { id: "zh", name: "中文", short: "中" }, { id: "ja", name: "日本語", short: "日" }, { id: "ko", name: "한국어", short: "한" },
];
const IDX: Record<Exclude<Lang, "vi">, number> = { en: 0, zh: 1, ja: 2, ko: 3 };
const DICT = new Map<string, string[]>();
const EMOJI_LEAD = /^[\s\p{Extended_Pictographic}\uFE0F\u200D]+/u;
for (const line of RAW.split("\n")) {
  const p = line.split(" | ").map((x) => x.trim());
  if (p.length >= 2 && p[0]) {
    const vals = p.slice(1, 5);
    DICT.set(p[0], vals);
    // Nếu key có emoji/ký hiệu mở đầu (vd "✔ Đã nhận thưởng"), đăng ký thêm bản đã bỏ emoji để khớp với trSlow()
    const stripped = p[0].replace(EMOJI_LEAD, "").trim();
    if (stripped && stripped !== p[0] && !DICT.has(stripped)) {
      DICT.set(stripped, vals.map((v) => v.replace(EMOJI_LEAD, "").trim()));
    }
  }
}

const KEY = "bb.lang";
function urlLang(): Lang | null {
  const selected = new URLSearchParams(location.search).get("lang");
  return LANGS.some(x => x.id === selected) ? selected as Lang : null;
}
function detect(): Lang {
  const fromUrl = urlLang();
  if (fromUrl) return fromUrl;
  const saved = localStorage.getItem(KEY) as Lang | null;
  if (saved && LANGS.some((l) => l.id === saved)) return saved;
  const n = (navigator.language || "vi").toLowerCase();
  return n.startsWith("zh") ? "zh" : n.startsWith("ja") ? "ja" : n.startsWith("ko") ? "ko" : n.startsWith("en") ? "en" : "vi";
}
let lang: Lang = detect();
export const getLang = () => lang;
export const englishName = (name: string) => DICT.get(name)?.[0] || name;

// Chuỗi có tham số: regex trên bản gốc → mẫu theo ngôn ngữ ({1} = nhóm bắt đã dịch)
const PATTERNS: [RegExp, [string, string, string, string]][] = [
  [/^Cổ vũ (Đỏ|Xanh|Vàng|Lục)$/, ["Cheer {1}", "为{1}助威", "{1}を応援", "{1} 응원"]],
  [/^Còn (\d+) suất( · \d+s)?$/, ["{1} slots left{2}", "剩余 {1} 个名额{2}", "残り{1}枠{2}", "{1}자리 남음{2}"]],
  [/^Đang vào phòng ([A-Z0-9]+)…$/, ["Joining room {1}…", "正在加入房间 {1}…", "ルーム {1} に参加中…", "방 {1} 입장 중…"]],
  [/^Đã vào phòng ([A-Z0-9]+)$/, ["Joined room {1}", "已加入房间 {1}", "ルーム {1} に参加しました", "방 {1}에 입장했습니다"]],
  [/^Ví: (.+)$/, ["Wallet: {1}", "钱包：{1}", "ウォレット：{1}", "지갑: {1}"]],
  [/^Hàng đợi: (\d+) · Chờ: (\d+)s$/, ["Queue: {1} · Wait: {2}s", "队列：{1} · 等待：{2}s", "キュー：{1}・待機：{2}秒", "대기열: {1} · 대기: {2}초"]],
  [/^Đã rút ([\d.]+) SOL ·$/, ["Withdrew {1} SOL ·", "已提取 {1} SOL ·", "{1} SOL を出金しました ·", "{1} SOL 출금 완료 ·"]],
  [/^(.+) · Có thể rút: ([\d.]+) SOL · Donate: ([\d.]+) SOL · Hoa hồng: ([\d.]+) SOL · (\d+) lượt giới thiệu$/, ["{1} · Available: {2} SOL · Donations: {3} SOL · Commission: {4} SOL · {5} referrals", "{1} · 可提取：{2} SOL · 打赏：{3} SOL · 佣金：{4} SOL · {5} 次推荐", "{1} · 出金可能：{2} SOL · ドネート：{3} SOL · 手数料：{4} SOL · 紹介 {5} 件", "{1} · 출금 가능: {2} SOL · 후원: {3} SOL · 수수료: {4} SOL · 추천 {5}건"]],
  [/^Bước (\d+)\/(\d+) · (.+)$/, ["Step {1}/{2} · {3}", "步骤 {1}/{2} · {3}", "ステップ {1}/{2} · {3}", "단계 {1}/{2} · {3}"]],
  [/^Két đội (.+) có bị cướp trong (\d+) giây tới\?$/, ["Will team {1}'s vault be raided in the next {2} seconds?", "{1}队的金库会在接下来{2}秒内被抢吗？", "{1}チームの金庫は次の{2}秒以内に襲われる？", "{1} 팀 금고가 앞으로 {2}초 안에 털릴까요?"]],
  [/^(.+) \(đội (.+)\) hạ gục kẻ bị treo thưởng! Thùng vũ khí rơi xuống$/, ["{1} (team {2}) took down the bounty target! A weapon crate dropped", "{1}（{2}队）击倒了悬赏目标！武器箱掉落", "{1}（{2}チーム）が賞金首を倒した！武器クレートが落下", "{1}({2}팀)이(가) 현상금 대상을 쓰러뜨렸습니다! 무기 상자가 떨어졌습니다"]],
  [/^(.+) treo thưởng (.+)! Ai hạ gục sẽ nhận vương miện$/, ["{1} put a bounty on {2}! Whoever takes them down gets the crown", "{1} 悬赏 {2}！击倒者获得王冠", "{1}が{2}に懸賞！倒した人が王冠を獲得", "{1}님이 {2}에게 현상금을 걸었습니다! 쓰러뜨리면 왕관을 받습니다"]],
  [/^(.+) hạ (.+) và nhận vương miện của (.+)!$/, ["{1} took down {2} and wins {3}'s crown!", "{1} 击倒 {2}，获得 {3} 的王冠！", "{1}が{2}を倒し、{3}の王冠を獲得！", "{1}님이 {2}을(를) 쓰러뜨리고 {3}의 왕관을 받았습니다!"]],
  [/^(.+) donate "(.+)"(: .+)?$/, ["{1} donated \"{2}\"{3}", "{1} 赠送了“{2}”{3}", "{1}が「{2}」をドネート{3}", "{1}님이 \"{2}\" 후원{3}"]],
  [/^Khán giả gọi "(.+)"!$/, ["Spectators called \"{1}\"!", "观众召唤了“{1}”！", "観客が「{1}」を呼んだ！", "관객이 \"{1}\"을(를) 불렀습니다!"]],
  [/^(.+) gọi "(.+)"!$/, ["{1} called \"{2}\"!", "{1} 召唤了“{2}”！", "{1}が「{2}」を呼んだ！", "{1}님이 \"{2}\"을(를) 불렀습니다!"]],
  [/^Chơi (\d+) trận · (\d+)\/(\d+)$/, ["Play {1} matches · {2}/{3}", "进行 {1} 场比赛 · {2}/{3}", "{1}試合プレイ · {2}/{3}", "{1}판 플레이 · {2}/{3}"]],
  [/^Thắng (\d+) trận · (\d+)\/(\d+)$/, ["Win {1} matches · {2}/{3}", "赢得 {1} 场比赛 · {2}/{3}", "{1}勝する · {2}/{3}", "{1}승 · {2}/{3}"]],
  [/^Bán (\d+) Kho Báu · (\d+)\/(\d+)$/, ["Sell {1} treasures · {2}/{3}", "出售 {1} 个宝藏 · {2}/{3}", "宝物を{1}個売却 · {2}/{3}", "보물 {1}개 판매 · {2}/{3}"]],
  [/^Dùng (\d+) emote · (\d+)\/(\d+)$/, ["Use {1} emotes · {2}/{3}", "使用 {1} 次表情 · {2}/{3}", "エモートを{1}回使用 · {2}/{3}", "이모트 {1}회 사용 · {2}/{3}"]],
  [/^Mua ([\d.]+) SOL$/, ["Buy {1} SOL", "购买 {1} SOL", "{1} SOLで購入", "{1} SOL 구매"]],
  [/^Thanh nhanh: (\d+)\/(\d+)$/, ["Quick bar: {1}/{2}", "快捷栏: {1}/{2}", "クイックバー: {1}/{2}", "퀵 바: {1}/{2}"]],
  [/^(.+) \(đội (.+)\) hạ gục kẻ bị treo thưởng! \+([\d.]+) Kho Báu$/, ["{1} (team {2}) took down the bounty target! +{3} Treasure", "{1}({2}队)击倒了悬赏目标!+{3} 宝藏", "{1}({2}チーム)が賞金首を撃破!+{3} 宝", "{1}({2} 팀)이 현상금 대상을 처치! +{3} 보물"]],
  [/^Rương nguyền! Đội (.+) bán trúng rương nguyền — nổ choáng quanh két, không được điểm!$/, ["Cursed chest! Team {1} sold a cursed chest — it stuns everyone around the vault and scores nothing!", "诅咒宝箱!{1}队卖出了诅咒宝箱——金库周围眩晕,不得分!", "呪いのチェスト!{1}チームが売却——金庫周辺が気絶、得点なし!", "저주받은 상자! {1} 팀이 판매 — 금고 주변 기절, 점수 없음!"]],
  [/^Hoàn thành (\d+) thử thách!$/, ["Completed {1} challenge(s)!", "完成了 {1} 个挑战!", "{1}個のチャレンジを達成!", "도전 {1}개 완료!"]],
  [/^Hoàn thành (\d+) thử thách · (\d+)\/(\d+)$/, ["Complete {1} challenges · {2}/{3}", "完成 {1} 个挑战 · {2}/{3}", "チャレンジを{1}個達成 · {2}/{3}", "도전 {1}개 완료 · {2}/{3}"]],
  [/^Chơi (\d+) trận$/, ["Play {1} matches", "进行 {1} 场比赛", "{1}試合プレイ", "{1}판 플레이"]],
  [/^Thắng (\d+) trận$/, ["Win {1} matches", "赢得 {1} 场比赛", "{1}勝する", "{1}승"]],
  [/^Bán (\d+) rương$/, ["Sell {1} chests", "出售 {1} 个宝箱", "チェストを{1}個売却", "상자 {1}개 판매"]],
  [/^Chuyền rương (\d+) lần$/, ["Pass the chest {1} times", "传递宝箱 {1} 次", "チェストを{1}回パス", "상자 {1}회 패스"]],
  [/^Cướp két (\d+) lần$/, ["Rob a vault {1} times", "抢金库 {1} 次", "金庫を{1}回強奪", "금고 {1}회 털기"]],
  [/^Hạ gục (\d+) đối thủ$/, ["Knock down {1} opponents", "击倒 {1} 名对手", "相手を{1}人ダウン", "상대 {1}명 처치"]],
  [/^Đánh dấu (\d+) lần$/, ["Ping {1} times", "标记 {1} 次", "{1}回ピンを打つ", "핑 {1}회"]],
  [/^Leo bám mép (\d+) lần$/, ["Grab a ledge {1} times", "攀住边缘 {1} 次", "{1}回ふちにつかまる", "가장자리 매달리기 {1}회"]],
  [/^Hạ gục (\d+) mục tiêu treo thưởng$/, ["Take down {1} bounty target(s)", "击倒 {1} 个悬赏目标", "賞金首を{1}人撃破", "현상금 대상 {1}명 처치"]],
  [/^Đại tiệc kết thúc — Đội (.+) vô địch!$/, ["Grand Feast over — Team {1} are champions!", "盛宴结束——{1}队夺冠!", "大宴会終了——{1}チームが優勝!", "대잔치 종료 — {1} 팀 우승!"]],
  [/^Hiệp (\d+)\/(\d+) xong · Đội (.+) bị loại · Hiệp (\d+): (.*)$/, ["Round {1}/{2} done · Team {3} eliminated · Round {4}: {5}", "第 {1}/{2} 轮结束 · {3}队被淘汰 · 第 {4} 轮:{5}", "ラウンド{1}/{2}終了 · {3}チーム脱落 · ラウンド{4}:{5}", "{1}/{2} 라운드 종료 · {3} 팀 탈락 · {4} 라운드: {5}"]],
  [/^Đội (.+) thắng$/, ["Team {1} wins", "{1}队获胜", "{1}チームの勝ち", "{1} 팀 승리"]],
  [/^Sự kiện: (.+)!$/, ["Event: {1}!", "事件: {1}!", "イベント: {1}!", "이벤트: {1}!"]],
  [/^Lõi môi trường: (.+)$/, ["Map core: {1}", "环境核心: {1}", "環境コア: {1}", "환경 코어: {1}"]],
  [/^Đội bạn nhận lõi (.+)$/, ["Your team got core {1}", "你的队伍获得核心 {1}", "チームがコア {1} を獲得", "우리 팀이 코어 {1} 획득"]],
  [/^Đã mint skin (.+)! Vào phòng mới để dùng$/, ["Minted skin {1}! Join a new room to use it", "已铸造皮肤 {1}! 进入新房间即可使用", "スキン {1} をミント! 新しいルームで使えます", "스킨 {1} 민팅 완료! 새 방에서 사용하세요"]],
  [/^Phòng của (.+)$/, ["{1}'s room", "{1}的房间", "{1}のルーム", "{1}의 방"]],
  [/^Đang bán… (\d+)% · ở trong vòng bán$/, ["Selling… {1}% · stay in the ring", "出售中… {1}% · 留在圈内", "売却中… {1}% · サークル内で待機", "판매 중… {1}% · 원 안에 머무르기"]],
  [/^Vote Lõi giai đoạn (\d+) \((.+)\)$/, ["Vote Core stage {1} ({2})", "投票核心 第 {1} 阶段 ({2})", "コア投票 ステージ{1} ({2})", "코어 투표 {1}단계 ({2})"]],
  [/^Súng xốp · ([●○]+) · chuột trái để bắn$/, ["Foam gun · {1} · left click to fire", "泡沫枪 · {1} · 左键射击", "フォームガン · {1} · 左クリックで発射", "폼 건 · {1} · 좌클릭으로 발사"]],
  [/^Map · (.+)$/, ["Map · {1}", "地图 · {1}", "マップ · {1}", "맵 · {1}"]],
  [/^Đội · (.+)$/, ["Team · {1}", "队伍 · {1}", "チーム · {1}", "팀 · {1}"]],
  [/^Kho báu bị cướp đã trở về két đội (.+)$/, ["Stolen treasure returned to team {1}'s vault", "被抢的宝藏已回到{1}队的金库", "奪われた宝物が{1}チームの金庫に戻った", "빼앗긴 보물이 {1} 팀 금고로 돌아왔습니다"]],
  [/^Sét sắp đánh: (.+)!$/, ["Lightning about to strike: {1}!", "闪电即将劈向: {1}!", "まもなく落雷: {1}!", "곧 낙뢰: {1}!"]],
  [/^(.+) \(đội (.+)\) đã ôm Kho Báu!$/, ["{1} (team {2}) grabbed the treasure!", "{1} ({2}队) 抱起了宝藏!", "{1} ({2}チーム) が宝物を持った!", "{1} ({2} 팀)이(가) 보물을 들었습니다!"]],
  [/^Gửi (\d+) xu vào két!$/, ["Deposited {1} coins into the vault!", "已向金库存入 {1} 枚金币!", "{1}コインを金庫に預けた!", "금고에 코인 {1}개 입금!"]],
  [/^Hạ gục (.+)!$/, ["Knocked out {1}!", "击倒了 {1}!", "{1} をKO!", "{1} 격파!"]],
  [/^(.+) làm rơi Kho Báu xuống biển!$/, ["{1} dropped the treasure into the sea!", "{1} 把宝藏掉进了海里!", "{1} が宝物を海に落とした!", "{1}이(가) 보물을 바다에 빠뜨렸습니다!"]],
  [/^Đội (.+) đã bán Kho Báu! \((.+)\)$/, ["Team {1} sold a treasure! ({2})", "{1}队卖出了宝藏! ({2})", "{1}チームが宝物を売却! ({2})", "{1} 팀이 보물을 판매! ({2})"]],
  [/^Đội (.+) cướp Kho Báu của đội (.+)! Đuổi theo!$/, ["Team {1} stole team {2}'s treasure! Chase them!", "{1}队抢了{2}队的宝藏! 追上去!", "{1}チームが{2}チームの宝物を強奪! 追え!", "{1} 팀이 {2} 팀의 보물을 약탈! 쫓아가세요!"]],
  [/^Đội (.+) đang bán Kho Báu — (\d+)s! Phá đi!$/, ["Team {1} is selling treasure — {2}s! Stop them!", "{1}队正在出售宝藏 — {2}秒! 快阻止!", "{1}チームが宝物を売却中 — {2}秒! 止めろ!", "{1} 팀이 보물 판매 중 — {2}초! 막으세요!"]],
  [/^Đội (.+) đang cướp két Đội (.+)!$/, ["Team {1} is raiding team {2}'s vault!", "{1}队正在抢{2}队的金库!", "{1}チームが{2}チームの金庫を強奪中!", "{1} 팀이 {2} 팀 금고를 약탈 중!"]],
  [/^Đội (.+) bán dở Kho Báu · (\d+)%$/, ["Team {1} paused a treasure sale · {2}%", "{1}队暂停出售宝藏 · {2}%", "{1}チームが宝物売却を中断 · {2}%", "{1} 팀이 보물 판매 중단 · {2}%"]],
  [/^Đã bán (\d+)% \(được giữ\) · vào vòng bán ở base để bán tiếp$/, ["Sold {1}% (kept) · enter your base ring to continue", "已出售 {1}%(已保留) · 回到基地圈内继续出售", "{1}%売却済み(保持) · 拠点サークルで続行", "{1}% 판매됨 (유지) · 기지 원 안에서 계속 판매"]],
  [/^(\d+) phút$/, ["{1} minutes", "{1}分钟", "{1}分", "{1}분"]],
  [/^Đội (.+) đang bán Kho Báu · (\d+)%$/, ["Team {1} is selling treasure · {2}%", "{1}队正在出售宝藏 · {2}%", "{1}チームが宝物を売却中 · {2}%", "{1} 팀이 보물 판매 중 · {2}%"]],
  [/^Khán giả mua (\d+) phiếu cho "(.+)" \(on-chain\)$/, ["Spectator bought {1} votes for \"{2}\" (on-chain)", "观众为「{2}」购买了 {1} 票(链上)", "観客が「{2}」に{1}票を購入(オンチェーン)", "관전자가 \"{2}\"에 {1}표 구매(온체인)"]],
  [/^Khán giả mua (\d+) phiếu cho "(.+)"$/, ["Spectator bought {1} votes for \"{2}\"", "观众为「{2}」购买了 {1} 票", "観客が「{2}」に{1}票を購入", "관전자가 \"{2}\"에 {1}표 구매"]],
  [/^Host: (.+)$/, ["Host: {1}", "房主: {1}", "ホスト: {1}", "방장: {1}"]],
  [/^(\d+) Kho Báu$/, ["{1} treasures", "{1} 个宝藏", "宝物 {1}個", "보물 {1}개"]],
  [/^(\d+) thắng$/, ["{1} wins", "{1} 胜", "{1}勝", "{1}승"]],
  [/^Tỉ lệ thắng (\d+)%$/, ["Win rate {1}%", "胜率 {1}%", "勝率 {1}%", "승률 {1}%"]],
  [/^Đã chọn (.+)$/, ["Selected {1}", "已选择 {1}", "{1}を選択しました", "{1} 선택됨"]],
  [/^Chờ sẵn sàng \((\d+)\/(\d+)\)$/, ["Waiting Ready ({1}/{2})", "等待准备 ({1}/{2})", "準備待ち ({1}/{2})", "준비 대기 ({1}/{2})"]],
  [/^Hồi (\d+)s$/, ["CD {1}s", "冷却 {1}秒", "CD {1}秒", "쿨 {1}초"]],
  [/^Khán giả gọi "(.+)" — (.+)!$/, ["Spectators called \"{1}\" — {2}!", "观众召唤了「{1}」— {2}！", "観客が「{1}」を召喚 — {2}！", "관객이 \"{1}\" 소환 — {2}!"]],
  [/^Kỹ năng đặc trưng · (\d+)s$/, ["Signature Skill · {1}s", "专属技能 · {1}秒", "固有スキル · {1}秒", "고유 스킬 · {1}초"]],
  [/^Đạt Cấp (\d+) · (\d+)\/(\d+)$/, ["Reach Lv.{1} · {2}/{3}", "达到 {1} 级 · {2}/{3}", "レベル{1}到達 · {2}/{3}", "레벨 {1} 달성 · {2}/{3}"]],
  [/^Sở hữu (\d+) thú · (\d+)\/(\d+)$/, ["Own {1} beasts · {2}/{3}", "拥有 {1} 只动物 · {2}/{3}", "どうぶつ{1}体所持 · {2}/{3}", "동물 {1}마리 보유 · {2}/{3}"]],
  [/^Mở khóa (\d+) Xu$/, ["Unlock {1} Coins", "解锁 {1} 金币", "{1}コインで解放", "{1} 코인으로 해금"]],
  [/^Lõi bản đồ: (.+)$/, ["Map Core: {1}", "地图核心: {1}", "マップコア: {1}", "맵 코어: {1}"]],
  [/^Cấp (\d+) · (\d+)\/(\d+) EXP$/, ["Lv.{1} · {2}/{3} EXP", "{1} 级 · {2}/{3} EXP", "Lv.{1} · {2}/{3} EXP", "Lv.{1} · {2}/{3} EXP"]],
  [/^Sự kiện Donate đang hồi chiêu \((\d+)s nữa\)$/, ["Donate event on cooldown ({1}s left)", "打赏事件冷却中（还剩 {1} 秒）", "ドネートイベント待機中（残り{1}秒）", "후원 이벤트 쿨타임 ({1}초 남음)"]],
  [/^Sàn ([\d.]+) SOL$/, ["Floor {1} SOL", "底价 {1} SOL", "下限 {1} SOL", "하한 {1} SOL"]],
  [/^Bắt đầu: ([\d.]+) SOL$/, ["Start: {1} SOL", "起拍: {1} SOL", "開始: {1} SOL", "시작: {1} SOL"]],
  [/^Cao nhất: ([\d.]+) SOL$/, ["Top bid: {1} SOL", "最高出价: {1} SOL", "最高入札: {1} SOL", "최고 입찰: {1} SOL"]],
  [/^Tối thiểu ([\d.]+) SOL$/, ["Min {1} SOL", "最低 {1} SOL", "最小 {1} SOL", "최소 {1} SOL"]],
  [/^Đặt ([\d.]+) SOL$/, ["Bid {1} SOL", "出价 {1} SOL", "{1} SOLで入札", "{1} SOL 입찰"]],
  [/^(\d+) lượt đặt$/, ["{1} bids", "{1} 次出价", "入札{1}件", "입찰 {1}회"]],
  [/^Chơi (\d+) · Thắng (\d+)$/, ["Played {1} · Wins {2}", "游玩 {1} · 胜 {2}", "プレイ{1}・勝利{2}", "플레이 {1} · 승 {2}"]],
  [/^(\d+)g trước$/, ["{1}h ago", "{1}小时前", "{1}時間前", "{1}시간 전"]],
  [/^(\d+)p trước$/, ["{1}m ago", "{1}分钟前", "{1}分前", "{1}분 전"]],
  [/^(\d+) ngày trước$/, ["{1}d ago", "{1}天前", "{1}日前", "{1}일 전"]],
  [/^(.+) · (\d+) Kho Báu · (\d+) cướp · (\d+) hạ gục$/, ["{1} · {2} Treasures · {3} raids · {4} KOs", "{1} · {2} 宝藏 · {3} 抢夺 · {4} 击倒", "{1} · 宝{2}・強奪{3}・KO{4}", "{1} · 보물 {2} · 약탈 {3} · 처치 {4}"]],
  [/^Đã mở khóa (.+) \(-(\d+) Xu\)!$/, ["Unlocked {1} (-{2} Coins)!", "已解锁 {1}（-{2} 金币）！", "{1}を解放（-{2}コイン）！", "{1} 해금 (-{2} 코인)!"]],
  [/^Cần (\d+) Xu \(hiện có (\d+) Xu\)$/, ["Need {1} Coins (have {2})", "需要 {1} 金币（当前 {2}）", "{1}コイン必要（所持{2}）", "{1} 코인 필요 (보유 {2})"]],
  [/^Cần (\d+) Điểm Fan \(hiện có (\d+)\)$/, ["Need {1} Fan Points (have {2})", "需要 {1} 粉丝积分（当前 {2}）", "ファンポイント{1}必要（所持{2}）", "팬 포인트 {1} 필요 (보유 {2})"]],
  [/^Bơm Hype đang hồi \((\d+)s nữa\)$/, ["Boost Hype on cooldown ({1}s left)", "充能热度冷却中（还剩 {1} 秒）", "ハイプ注入待機中（残り{1}秒）", "하입 충전 쿨타임 ({1}초 남음)"]],
  [/^Thả thùng vũ khí đang hồi \((\d+)s nữa\)$/, ["Weapon drop on cooldown ({1}s left)", "空投武器冷却中（还剩 {1} 秒）", "武器投下待機中（残り{1}秒）", "무기 투하 쿨타임 ({1}초 남음)"]],
  [/^Sự kiện khán giả đang hồi \((\d+)s nữa\)$/, ["Spectator event on cooldown ({1}s left)", "观众事件冷却中（还剩 {1} 秒）", "観客イベント待機中（残り{1}秒）", "관객 이벤트 쿨타임 ({1}초 남음)"]],
  [/^Đã nhận \+(\d+) Xu & \+(\d+) EXP!$/, ["Claimed +{1} Coins & +{2} EXP!", "已领取 +{1} 金币与 +{2} 经验！", "+{1}コイン＆+{2} EXPを獲得！", "+{1} 코인 & +{2} EXP 수령!"]],
  [/^(.+) · Mở khóa (\d+) Xu$/, ["{1} · Unlock {2} Coins", "{1} · {2} 金币解锁", "{1} · {2}コインで解放", "{1} · {2} 코인 해금"]],
  [/^(.+) · Mặc định$/, ["{1} · Default", "{1} · 默认", "{1} · デフォルト", "{1} · 기본"]],
  [/^(.+) · Đã sở hữu$/, ["{1} · Owned", "{1} · 已拥有", "{1} · 所持済", "{1} · 보유 중"]],
  [/^(\d+) Vật phẩm$/, ["{1} Items", "{1} 件物品", "{1}アイテム", "{1} 아이템"]],
  [/^(.+): (\d+) ·$/, ["{1}: {2} ·", "{1}: {2} ·", "{1}: {2} ·", "{1}: {2} ·"]],
  [/^Lv\.(\d+) · (.+)$/, ["Lv.{1} · {2}", "Lv.{1} · {2}", "Lv.{1} · {2}", "Lv.{1} · {2}"]],
  [/^Cấp (\d+)$/, ["Lv.{1}", "{1} 级", "Lv.{1}", "Lv.{1}"]],
  [/^Lên cấp (\d+): thưởng \+(\d+) Xu$/, ["Level {1}: +{2} Coins reward", "升至 {1} 级：奖励 +{2} 金币", "Lv.{1}報酬：+{2}コイン", "레벨 {1} 보상: +{2} 코인"]],
  [/^Tủ Thú \((\d+)\/(\d+)\)$/, ["Beast Locker ({1}/{2})", "动物仓库 ({1}/{2})", "動物ロッカー ({1}/{2})", "동물 보관함 ({1}/{2})"]],
  [/^Danh hiệu \((\d+)\/(\d+)\)$/, ["Titles ({1}/{2})", "称号 ({1}/{2})", "称号 ({1}/{2})", "칭호 ({1}/{2})"]],
  [/^Đã kết nối (.+):$/, ["Connected {1}:", "已连接 {1}：", "{1}接続済：", "{1} 연결됨:"]],
  [/^Huy hiệu #(\d+)$/, ["Badge #{1}", "徽章 #{1}", "バッジ #{1}", "배지 #{1}"]],
  [/^\+(\d+) Xu$/, ["+{1} Coins", "+{1} 金币", "+{1}コイン", "+{1} 코인"]],
  [/^(\d+) Xu$/, ["{1} Coins", "{1} 金币", "{1}コイン", "{1} 코인"]],
  [/^\+(\d+) Vé quay$/, ["+{1} Spin(s)", "+{1} 抽奖券", "+{1}チケット", "+{1} 티켓"]],
  [/^(.+) · 15 Vật phẩm$/, ["{1} · 15 Items", "{1} · 15 件物品", "{1} · 15アイテム", "{1} · 15 아이템"]],
  [/^(.+) · Sàn tối thiểu:$/, ["{1} · Min floor:", "{1} · 最低底价：", "{1} · 最低下限：", "{1} · 최소 하한:"]],
  [/^(.+) · Sàn ([\d.]+) SOL$/, ["{1} · Floor {2} SOL", "{1} · 底价 {2} SOL", "{1} · 下限 {2} SOL", "{1} · 하한 {2} SOL"]],
  [/^(\d+) phiếu$/, ["{1} votes", "{1} 票", "{1}票", "{1}표"]],
  [/^(\d+) lượt$/, ["{1} bids", "{1} 次出价", "入札{1}件", "입찰 {1}회"]],
  [/^(\d+) thú$/, ["{1} beasts", "{1} 只动物", "{1}体", "{1}마리"]],
  [/^Bộ sưu tập ra trận: (\d+)\/(\d+) thú$/, ["Battle collection: {1}/{2} beasts", "出战收集：{1}/{2} 只动物", "出撃コレクション：{1}/{2}体", "출전 컬렉션: {1}/{2}마리"]],
  [/^Cùng mạng LAN \((\d+)\)$/, ["Same LAN ({1})", "同一局域网 ({1})", "同一LAN ({1})", "같은 LAN ({1})"]],
  [/^(\d+) trận$/, ["{1} matches", "{1} 场比赛", "{1}試合", "{1}경기"]],
  [/^(\d+) khán giả$/, ["{1} viewers", "{1} 位观众", "{1}人観戦中", "{1}명 관전 중"]],
  [/^Cổ vũ đội (.+) \(\+2 Hype, \+3 Điểm Fan\)$/, ["Cheer team {1} (+2 Hype, +3 Fan Points)", "为 {1} 队助威（+2 热度，+3 粉丝积分）", "{1}チームを応援（+2 Hype・+3 ファンPt）", "{1} 팀 응원 (+2 Hype, +3 팬 포인트)"]],
  [/^Miễn phí! Bơm \+(\d+) Hype \(đầy 100% tự nổ sự kiện\)$/, ["Free! Boost +{1} Hype (100% triggers random event)", "免费！充能 +{1} 热度（满 100% 自动触发事件）", "無料！+{1} Hype注入（100%でイベント自動発動）", "무료! +{1} Hype 충전 (100% 도달 시 이벤트 자동 발동)"]],
  [/^Đang bán… (\d+)% · giữ trong vòng bán$/, ["Selling… {1}% · stay in sell ring", "出售中… {1}% · 保持在圈内", "売却中… {1}% · サークル内を維持", "판매 중… {1}% · 원 안에 머무르기"]],
  [/^Đã bán (\d+)% · về vòng bán tiếp$/, ["Sold {1}% · return to ring to finish", "已售 {1}% · 回圈继续出售", "{1}%売却済 · サークルへ戻って続行", "{1}% 판매됨 · 원으로 돌아가 계속 판매"]],
  [/^Khán giả bơm \+(\d+) Hype! \((\d+)\/(\d+)\)$/, ["Spectators boosted +{1} Hype! ({2}/{3})", "观众充能 +{1} 热度！（{2}/{3}）", "観客が+{1} Hype注入！（{2}/{3}）", "관객이 +{1} Hype 충전! ({2}/{3})"]],
  [/^Hòa điểm! Đội (.+) thắng nhờ hơn (.+)\.$/, ["Tiebreaker! Team {1} wins by {2}.", "平分加赛！{1}队凭借更高的{2}获胜。", "同点決着！{1}チームが{2}で勝利。", "동점 판정! {1} 팀이 {2} 우세로 승리."]],
  [/^Hòa phiếu Lõi Bản Đồ → chọn "(.+)"$/, ["Map Core vote tied → picked \"{1}\"", "地图核心平票 → 随机选中「{1}」", "マップコア同票 →「{1}」を選出", "맵 코어 동률 → \"{1}\" 선택"]],
  [/^Thắng trận! Rớt 1 (.+) \((.+)\) vào Kho đồ!$/, ["Victory! Dropped 1 {1} ({2}) into Inventory!", "获胜！掉落 1 个 {1}（{2}）到背包！", "勝利！{1}（{2}）をインベントリに獲得！", "승리! 인벤토리에 {1}({2}) 1개 드롭!"]],
  [/^Lên Cấp (\d+)! \(\+(\d+) Xu\)$/, ["Level {1}! (+{2} Coins)", "升至 {1} 级！（+{2} 金币）", "Lv.{1}到達！（+{2}コイン）", "레벨 {1}! (+{2} 코인)"]],
  [/^Lên Cấp (\d+)! Thưởng \+(\d+) Xu!$/, ["Level Up {1}! Reward +{2} Coins!", "升级至 {1} 级！奖励 +{2} 金币！", "レベルアップ Lv.{1}！報酬+{2}コイン！", "레벨 업 {1}! 보상 +{2} 코인!"]],
  [/^Đang ký giao dịch mua (.+)…$/, ["Signing purchase for {1}…", "正在签名购买 {1}…", "{1}の購入を署名中…", "{1} 구매 서명 중…"]],
  [/^Đã mua \+1 (.+)!$/, ["Purchased +1 {1}!", "已购买 +1 {1}！", "{1}を+1購入！", "{1} +1 구매 완료!"]],
  [/^Nhận thưởng \+1 (.+)!$/, ["Claimed +1 {1}!", "已领取奖励 +1 {1}！", "報酬+{1}を獲得！", "보상 {1} +1 수령!"]],
  [/^Đã mua thành công (.+)!$/, ["Successfully purchased {1}!", "成功购买 {1}！", "{1}を購入しました！", "{1} 구매 완료!"]],
  [/^Không xác minh được giao dịch: (.+)$/, ["Could not verify transaction: {1}", "无法验证交易：{1}", "取引を検証できません：{1}", "거래를 검증할 수 없습니다: {1}"]],
  [/^Không mở được replay: (.+)$/, ["Could not open replay: {1}", "无法打开回放：{1}", "リプレイを開けません：{1}", "리플레이를 열 수 없습니다: {1}"]],
  [/^(\d+)% cho chủ phòng · (\d+)% dự án$/, ["{1}% to host · {2}% project", "{1}% 归房主 · {2}% 项目方", "{1}%ホスト・{2}%運営", "방장 {1}% · 프로젝트 {2}%"]],
  [/^\+3 phiếu · ([\d.]+) SOL$/, ["+3 votes · {1} SOL", "+3 票 · {1} SOL", "+3票・{1} SOL", "+3표 · {1} SOL"]],
  [/^Phòng ([A-Z0-9]+)$/, ["Room {1}", "房间 {1}", "ルーム {1}", "방 {1}"]],
];

const idx = () => (lang === "vi" ? -1 : IDX[lang]);
const memo = new Map<string, string>(); let memoLang = "";
const renderedCopy = new Map<string, string>();
/** C1: dịch có nhớ đệm (HUD cập nhật liên tục lặp lại cùng chuỗi) + bỏ qua nhanh chuỗi không có chữ (số, giờ, ký hiệu) */
export function tr(vi: string): string {
  const i = idx(); if (i < 0) return vi;
  if (memoLang !== lang) { memo.clear(); memoLang = lang; }
  const c = memo.get(vi); if (c !== undefined) return c;
  const out = trSlow(vi, i);
  if (out !== vi) {
    if (renderedCopy.size >= 4096) renderedCopy.clear();
    renderedCopy.set(out.trim(), vi.trim());
  }
  if (memo.size > 4000) memo.clear();
  memo.set(vi, out);
  return out;
}
function trSlow(vi: string, i: number): string {
  const lead = vi.match(/^[\s\p{Extended_Pictographic}\uFE0F\u200D]*/u)![0], trail = vi.match(/\s*$/)![0], core = vi.slice(lead.length).trim();
  if (!core || !/\p{L}/u.test(core)) return vi;
  const hit = DICT.get(core);
  if (hit && hit[i]) return lead + hit[i] + trail;
  for (const [re, tpl] of PATTERNS) {
    const m = core.match(re); if (!m) continue;
    return lead + tpl[i].replace(/\{(\d)\}/g, (_, n) => (/^[●○\d]+$/.test(m[+n]) ? m[+n] : tr(m[+n] ?? ""))) + trail;
  }
  return vi;
}

const textState = new WeakMap<Text, { orig: string; out: string }>();
const ATTRS = ["placeholder", "title", "alt", "aria-label", "data-tip"];
const attrState = new WeakMap<Element, Record<string, { orig: string; out: string }>>();
const SKIP = new Set(["SCRIPT", "STYLE", "CANVAS", "TEXTAREA"]);

function doText(n: Text) {
  if (n.parentElement?.closest("[data-no-i18n]")) return;
  const st = textState.get(n);
  const orig = st && n.data === st.out ? st.orig : restoreCopy(n.data);
  const out = tr(orig);
  textState.set(n, { orig, out });
  if (n.data !== out) n.data = out;
}
function doAttrs(el: Element) {
  if (el.closest("[data-no-i18n]")) return;
  const rec = attrState.get(el) ?? {}; attrState.set(el, rec);
  for (const a of ATTRS) {
    const v = el.getAttribute(a); if (v === null) continue;
    const st = rec[a];
    const orig = st && v === st.out ? st.orig : restoreCopy(v);
    const out = tr(orig);
    rec[a] = { orig, out };
    if (v !== out) el.setAttribute(a, out);
  }
}
function restoreCopy(value: string) {
  const key = renderedCopy.get(value.trim());
  return key ? value.replace(value.trim(), key) : value;
}
function walk(root: Node) {
  if (root.nodeType === 3) { doText(root as Text); return; }
  if (root.nodeType !== 1) return;
  const el = root as Element;
  if (SKIP.has(el.tagName) || el.closest("[data-no-i18n]")) return;
  doAttrs(el);
  for (let c = el.firstChild; c; c = c.nextSibling) walk(c);
}

let obs: MutationObserver | null = null;
function start() {
  obs = new MutationObserver((recs) => {
    obs!.disconnect();
    for (const r of recs) {
      if (r.type === "childList") r.addedNodes.forEach((n) => walk(n));
      else if (r.type === "characterData") doText(r.target as Text);
      else if (r.type === "attributes") doAttrs(r.target as Element);
    }
    observe();
  });
  observe();
}
function observe() { obs?.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }

function translateDocument() {
  const title = document.querySelector("title");
  if (title) walk(title);
  walk(document.body);
}

export function setLang(l: Lang) {
  lang = l; localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
  obs?.disconnect(); translateDocument(); observe();
  document.dispatchEvent(new CustomEvent("bb:lang", { detail: l }));
}

/** Nút chọn ngôn ngữ gắn vào Top Bar của Home Hub (mở bảng chọn dạng pill, không dropdown) */
function mountButton() {
  const wrap = document.createElement("div"); wrap.id = "langBox"; wrap.setAttribute("data-no-i18n", "");
  const btn = document.createElement("button"); btn.id = "langBtn"; btn.type = "button";
  const menu = document.createElement("div"); menu.id = "langMenu"; menu.hidden = true;
  const render = () => {
    const cur = LANGS.find((x) => x.id === lang)!;
    btn.innerHTML = `${icon("lang", 18)}<span>${cur.short}</span>`;
    btn.title = cur.name; btn.setAttribute("aria-label", cur.name);
    menu.innerHTML = "";
    for (const l of LANGS) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = l.name; b.className = l.id === lang ? "on" : ""; b.dataset.lang = l.id;
      b.onclick = () => { setLang(l.id); menu.hidden = true; render(); };
      menu.append(b);
    }
  };
  btn.onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener("click", () => { menu.hidden = true; });
  wrap.append(btn, menu);
  const slot = document.getElementById("hubLangSlot");
  if (slot) { wrap.classList.add("in-hub"); slot.append(wrap); }
  else document.body.append(wrap);
  render();
}

export function initI18n(showLanguageControl = true) {
  document.documentElement.lang = lang;
  if (showLanguageControl) mountButton();
  translateDocument();
  start();
}

/** Chạy `fn` khi bố cục màn hình chính có thể đổi (thay vì hẹn giờ liên tục): đổi màn, đổi cỡ, đổi ngôn ngữ, font tải xong */
export function onTitleLayout(fn: () => void) {
  const t = document.getElementById("title");
  if (t) new MutationObserver(fn).observe(t, { attributes: true, attributeFilter: ["class", "style"], subtree: true });
  addEventListener("resize", fn); document.addEventListener("bb:screen", fn); document.addEventListener("bb:lang", fn);
  document.fonts?.ready.then(fn); requestAnimationFrame(fn); setTimeout(fn, 600);
}
