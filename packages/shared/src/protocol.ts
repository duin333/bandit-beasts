// "Hợp đồng" giữa client và server. Hai bạn chốt file này trước rồi làm song song.
import type { PingKind, QuickChatId } from "./social";
import type { Album, ChCounters, PeriodProg } from "./challenges";
import type { CustomMapSpec } from "./maps/custom";
import type { AnimalId } from "./animals";
import type { DonatePack, ModeId } from "./constants";
import type { LootRarity, LootSocket } from "./loot";
import type { EventId } from "./events";
import type { FeatureProfile } from "./profiles";
import type { MapId } from "./map";
import type { RosterEntry } from "./codec";
import type { SkinId } from "./skins";
import type { FrameId, FxId, FxSlots, StatId } from "./cosmetics";
import type { EmoteId } from "./emotes";
import type { ChaosQueueView, StreamTriggerEvent, StreamStatusSnap, StreamerPolicy, CreatorDashboardSnap, StreamPlatform, StreamVoteView } from "./stream";
import type { GameModeId, ModeSnapshot, TeamFormat } from "./modes";
import type { MechanicSnapshot } from "./mechanics";

export type Visibility = "public" | "private";
export type MapMode = "random" | "pick";

export interface ModeRoomOptions { gameMode?: GameModeId; teamFormat?: TeamFormat; mapPool?: MapId[] }

/** Cài đặt phòng (không bao giờ chứa mật khẩu) */
export interface RoomSettings extends ModeRoomOptions {
  lineupEndsAt?: number;
  name: string;
  visibility: Visibility;
  mapMode: MapMode;
  map: MapId;
  /** Danh sách một phần tử cho client cũ. Bản đồ đang chơi là map. */
  maps: MapId[];
  mode: ModeId;
  bots: boolean;
  postMatchVote: boolean;
  /** Biến thể đêm: trời tối, đèn quanh két */
  night: boolean;
  /** Thời gian trận (giây). 0 = không giới hạn, chơi đến khi có đội thắng. Mặc định 600 */
  durationSec: number;
  /** Chế độ Đại tiệc: 3 hiệp × 3 phút, đội thấp nhất bị loại sau hiệp 1 và 2 */
  party?: boolean;
  /** Bản đồ do người chơi tạo (spec 1/4 map, server đã kiểm hợp lệ) — thiếu = dùng map gốc */
  customMap?: CustomMapSpec | null;
  /** Donate (K7/K8): host bật/tắt, tỉ lệ chia cho host (0–100), hiện tên người donate, hiện tin nhắn kèm */
  donate?: boolean;
  donatePct?: number;
  donateName?: boolean;
  donateMsg?: boolean;
}

export interface RoomInfo extends ModeRoomOptions {
  code: string;
  name: string;
  host: string;
  map: MapId | "random";
  mode: ModeId;
  humans: number;
  maxHumans: number;
  state: "lobby" | "playing";
  locked: boolean;
  visibility: Visibility;
}

/** Trận đang diễn ra cho màn "Xem trận" (không chứa snapshot, chỉ số liệu tóm tắt) */
export interface LiveInfo {
  code: string; name: string; host: string; map: MapId; mode: ModeId; teamFormat?: TeamFormat;
  timeLeft: number; banks: number[]; viewers: number; hype: number; hypeMax: number;
  donate: boolean; region: string; humans: number; locked: boolean;
}

export interface EquippedLootVisual {
  itemId: string;
  rarity: LootRarity;
  socket: LootSocket;
  serialNo?: number | null;
  maxSupply?: number | null;
  streamerTag?: string | null;
}

export interface StreamDropEvent {
  dropId: string;
  crateId: string;
  rarity: LootRarity;
  totalSlots: number;
  claimedCount: number;
  expiresAt: number;
  triggeredBy: string;
  streamerTag: string;
  claimUrl: string;
}

export interface LobbyPlayer { id: string; name: string; team: number; animal: AnimalId; bot: boolean; skin?: SkinId; frame?: FrameId; fx?: FxId; fxSlots?: FxSlots; avatar?: string; equippedItem?: EquippedLootVisual | null; vipRank?: 1 | 2 | 3; ready: boolean }

export type WeaponKind = "fish" | "bat" | "pan" | "balloon" | "shovel" | "hammer" | "lollipop" | "plunger";
export const WEAPON_KINDS: WeaponKind[] = ["fish", "bat", "pan", "balloon", "shovel", "hammer", "lollipop", "plunger"];
export type PowerWeaponKind = "rocket" | "hot_potato" | "blower";
export interface PowerPadDef { id: number; pos: [number, number, number]; weapon: PowerWeaponKind; respawnSec: number }
export interface PowerPadSnap { id: number; p: [number, number, number]; kind: PowerWeaponKind; readyIn: number }
export interface ProjectileSnap { id: number; kind: Exclude<PowerWeaponKind, "blower">; p: [number, number, number]; v: [number, number, number] }
export interface PowerWeaponSnap { kind: PowerWeaponKind; ammo: number }
export type MimicState = "idle" | "arming" | "fleeing";
export type TreasureKind = "normal" | "cursed" | "heavy";
export const TREASURE_KINDS: TreasureKind[] = ["normal", "cursed", "heavy"];
export type TreasureState = "incoming" | "ground" | "carried" | "selling" | "thrown";
export interface TreasureSnap {
  id: number;
  state: TreasureState;
  p: [number, number, number];
  carrier: string | null;
  sellTeam: number; // -1 = không
  sellProgress: number; // 0..1
  value: number;
  landAt: number; // giờ server khi chạm đất (state incoming)
  stolenFrom: number; // -1 = kho thả dù
  kind?: TreasureKind; // thiếu = normal
  isMimic?: boolean;
  mimicState?: MimicState;
  mimicYaw?: number;
}

export interface TreasureEvent {
  k: "incoming" | "picked" | "dropped" | "selling" | "sold" | "stolen" | "respawn" | "passed" | "cursed";
  team?: number;
  by?: string;
  p?: [number, number, number];
  from?: number;
}

export interface EquipSkin { id: SkinId; asset: string }

export interface InputState {
  seq: number;
  mx: number; // -1..1 trục ngang (đã xoay theo camera ở client)
  mz: number;
  yaw: number; // hướng nhìn / ngắm của camera (đấm, chộp, lao dùng hướng này)
  pitch?: number; // camera tilt, used to aim a rocket near the player's feet
  by?: number; // hướng thân thú (quay theo hướng chạy); thiếu thì dùng yaw
  jump: boolean;
  run: boolean;
  punch: boolean;
  grab: boolean; // giữ để tóm, thả để ném
  dive: boolean;
  interact: boolean; // E: gửi/đột nhập két
  skill?: boolean; // F: kỹ năng đặc trưng của thú
  /** "đã nhấn kể từ lần gửi trước" (latch): không mất cú bấm nhanh hơn chu kỳ gửi 30Hz */
  jp?: boolean; pp?: boolean; gp?: boolean; dp?: boolean; sp?: boolean;
  vt?: number; // thời điểm server mà client đang nhìn thấy (lag compensation)
}

// ===== Client → Server =====
export type C2S = import('./contacts').ContactsC2S
  | (ModeRoomOptions & { t: "quick"; name: string; animal: AnimalId; region?: string; fid?: string; skin?: EquipSkin; frame?: FrameId; fx?: FxId; fxSlots?: FxSlots; avatar?: string })
  | (ModeRoomOptions & { t: "practice"; name: string; animal: AnimalId; fid?: string; skin?: EquipSkin; frame?: FrameId; fx?: FxId; fxSlots?: FxSlots; avatar?: string })
  | (ModeRoomOptions & { t: "create"; name: string; animal: AnimalId; mode: ModeId; bots: boolean; map?: MapId; skin?: EquipSkin; frame?: FrameId; fx?: FxId; fxSlots?: FxSlots; avatar?: string; room?: { name?: string; visibility?: Visibility; password?: string; mapMode?: MapMode; maps?: MapId[]; postMatchVote?: boolean; night?: boolean; durationSec?: number } })
  | (ModeRoomOptions & { t: "join"; code: string; name: string; animal: AnimalId; skin?: EquipSkin; frame?: FrameId; fx?: FxId; fxSlots?: FxSlots; avatar?: string; password?: string })
  | { t: "listRooms" }
  | { t: "setRoom"; patch: Partial<RoomSettings> & { password?: string | null } }
  | { t: "kick"; playerId: string }
  | { t: "setTeam"; playerId: string; team: number }
  | { t: "ready"; on: boolean }
  | { t: "pickAnimal"; animal: AnimalId }
  | { t: "practiceLook"; animal: AnimalId; skin?: SkinId; reset?: boolean }
  | { t: 'pickSkin'; skin: EquipSkin | null }
  | { t: "likeMap"; id: string }
  | { t: "startMapVote" }
  | { t: "voteMap"; map: MapId }
  | { t: "leaveRoom" }
  | { t: "inputs"; l: InputState[] } // lô các bước input 60Hz (mỗi bước = 1 tick server)
  | { t: "resume"; code: string; token: string } // vào lại trận sau khi rớt mạng (N5)
  | { t: "payNonce" } // xin nonce thanh toán do server cấp (cần đã SIWS)
  | { t: "buySkin"; skin: SkinId; nonce: string; signature: string }
  | { t: "buyCos"; kind: "frame" | "fx" | "emote"; id: string; nonce: string; signature: string }
  | { t: "listLive" }
  | { t: "spectate"; code: string; fid?: string; remote?: boolean } // remote: phone controls without 3D snapshot traffic
  | { t: "cheer"; team: number }
  | { t: "overlaySub"; code: string; key: string }
  | { t: "donateIntent"; pack: DonatePack; nonce: string; msg?: string; event?: EventId }
  | { t: "donateQuote"; requestId: string; matchId: string; pack: DonatePack; msg?: string; event?: EventId }
  | { t: "donateQuoteCancel"; nonce: string; pack: DonatePack }
  | { t: "donate"; pack: DonatePack; nonce: string; signature: string; msg?: string; event?: EventId; onchain?: boolean }
  | { t: "hostCmd"; cmd: "pauseDonate" | "resumeDonate" | "cancelPredict" | "overlayLink" }
  | ({ t: "streamTestTrigger" } & Omit<StreamTriggerEvent, "eventId" | "count" | "simulated"> & { eventId?: string })
  | { t: "streamConnect"; platform: "tiktok" | "twitch"; handle: string }
  | { t: "streamDisconnect"; platform: "tiktok" | "twitch" }
  | { t: "streamGetStatus" }
  | { t: "streamOpenVote" }
  | { t: "creatorRegisterCode"; code: string }
  | { t: "creatorBindRef"; code: string; fid?: string; renew?: boolean }
  | { t: "creatorGetDashboard" }
  | { t: "creatorUpdatePolicy"; policy: Partial<StreamerPolicy> }
  | { t: "creatorWithdraw"; amountLamports: number; withdrawId?: string }
  | { t: "predict"; qid: string; option: number; points: number }
  | { t: "specChaos"; kind: "hype" | "crate" | "event" | "roulette"; event?: EventId }
  | { t: "specAct" } // khán giả báo còn đang xem (chống treo máy lấy Điểm Fan)
  | { t: "start" }
  | { t: "input"; i: InputState }
  | { t: "voteAug"; cardId: string }
  | { t: "voteEvent"; option: EventId }
  | { t: "chat"; text: string }
  | { t: "emote"; id: EmoteId }
  | { t: "ping"; k: PingKind; p: [number, number, number] }
  | { t: "qc"; code: QuickChatId }
  | { t: "paidVote"; signature: string; option: EventId; qty: number }
  | { t: "siwsNonce" }
  | { t: "siwsVerify"; pubkey: string; message: string; signature: string; fid?: string }
  | { t: "siwsResume"; token: string; fid?: string }
  // ---- Kho đồ, Rương CS:GO, Chìa khóa, Vòng quay may mắn & Chợ Reselling/Đấu giá Solana ----
  | { t: "getInv"; fid?: string }
  | { t: "buyKey"; rarity: LootRarity; nonce: string; signature: string }
  | { t: "claimQuestKey"; rarity: LootRarity; questKey: string; fid?: string }
  | { t: "openCrate"; crateId: string; fid?: string }
  | { t: "spinWheel"; fid?: string }
  | { t: "equipLoot"; instanceId: string | null; fid?: string }
  | { t: "mintLoot"; instanceId: string }
  | { t: "getMarket" }
  | { t: "marketList"; instanceId: string; kind: "fixed" | "auction"; priceLamports: number; durationSec?: number; sellerName?: string; txSig?: string }
  | { t: "marketCancel"; listingId: string; txSig?: string }
  | { t: "marketBuy"; listingId: string; nonce?: string; signature?: string; txSig?: string }
  | { t: "marketBid"; listingId: string; bidLamports: number; bidderName?: string; txSig?: string }
  | { t: "marketOffer"; itemId?: string; instanceId?: string; mintAddress?: string; priceLamports?: number; amountLamports?: number; expiresInSec?: number; txSig?: string }
  | { t: "marketAcceptOffer"; offerId: string; txSig?: string }
  | { t: "marketCancelOffer"; offerId: string; txSig?: string }
  | { t: "marketHistory"; itemId: string }
  | { t: "marketCommitTx"; txSig: string }
  | { t: "claimStreamDrop"; dropId: string; fid?: string }
  | { t: "adminGrant"; fid?: string };

// ===== Server → Client =====
export interface PlayerSnap {
  id: string;
  name: string;
  team: number;
  animal: AnimalId;
  skin?: SkinId;
  frame?: FrameId;
  fx?: FxId; fxSlots?: FxSlots;
  avatar?: string;
  equippedItem?: EquippedLootVisual | null;
  vipRank?: 1 | 2 | 3;
  p: [number, number, number];
  q: [number, number, number, number];
  v?: [number, number, number]; // vận tốc (m/s): dự đoán phía client dùng để đồng bộ lại chính xác
  carry: number;
  dazed: boolean;
  dead: boolean;
  grabbing: string | null;
  punching: boolean;
  diving?: boolean; // đang nhào lộn/lao tới, dùng để đồng bộ clip Roll
  stealing: number; // 0..1 tiến độ đột nhập
  marked: boolean; // bị đánh dấu là kẻ trộm
  scale: number;
  bot: boolean;
  invis?: boolean; // S10 Bóng Đêm
  weapon?: boolean; // đang cầm vũ khí nhặt trên map
  wk?: WeaponKind; // loại vũ khí (thiếu = cá khô)
  hang?: boolean; // đang bám mép bục (V4 §3.5)
  stam?: number; // thể lực hiện tại (0..255, làm tròn) cho dự đoán bám mép
  treasure?: boolean; // đang ôm kho báu
  pw?: PowerWeaponSnap;
  bombT?: number; // seconds remaining on an attached Hot Potato
  decoy?: boolean; // S17 bản sao giả (chỉ server biết là giả, client hiển thị như thường)
  submergeRatio?: number; // 0..1 drowning progress during active tide_submerge
  exposure?: number; // 0..1 across water, gas and snow
  hazardKO?: boolean; // committed KO animation, before removal
}

export type PredKind = "winner" | "nextSold" | "vaultRaid" | "event";
/** Câu hỏi dự đoán (chỉ dùng Điểm Fan). lockIn: số giây còn lại trước khi khoá (≤0 = đã khoá) */
export interface PredictionQ { id: string; kind: PredKind; title: string; options: string[]; state: "open" | "locked" | "resolved" | "void"; lockIn: number; pool: number[]; result?: number; team?: number }

export interface Hazard { id: number; k: "balloon" | "crate" | "tornado"; p: [number, number, number] }

export type FxKind = "hit" | "daze" | "pickup" | "deposit" | "steal" | "ringout" | "throw" | "jump" | "shield" | "pop" | "lightning" | "crate" | "swing"
  | "power_fire" | "explosion" | "blower" | "bomb_pass" | "bowling" | "mimic_pop" | "photo_finish";
/** Sự kiện hình ảnh/âm thanh một lần (client phát hiệu ứng) */
export interface Fx { k: FxKind; p: [number, number, number]; id?: string; v?: number; by?: string; wk?: WeaponKind; yaw?: number; slowmo?: true }

export const FUN_AWARD_IDS = ["friendlyHits", "ringOuts", "bombsPassed", "bowlingHits", "mimicsOpened"] as const;
export interface FunAward { id: typeof FUN_AWARD_IDS[number]; playerName: string; count: number }

export interface Snapshot {
  modeState?: ModeSnapshot;
  mechanics?: MechanicSnapshot[];
  t: "snap";
  time: number; // giây trận đã trôi
  players: PlayerSnap[];
  coins: { id: number; p: [number, number, number]; v: number }[];
  vaults: { team: number; bank: number; sold?: number; cracked: boolean }[];
  fx: Fx[];
  hazards: Hazard[];
  treasures: TreasureSnap[];
  powerPads?: PowerPadSnap[];
  projectiles?: ProjectileSnap[];
  zone: number | null; // M11: nửa cạnh vùng an toàn
  collapsed: boolean; // M08: bục/cầu đang sập
  ackSeq: number;
}

export interface CardView {
  id: string;
  name: string;
  tier: string;
  scope: "team" | "map";
  icon: string;
  desc: string;
}

export type S2C = import('./contacts').ContactsS2C
  | { t: "welcome"; id: string; profile: FeatureProfile; treasury: string | null; explorerCluster: string }
  | { t: "lobby"; code: string; mode: ModeId; map: MapId; host: string; players: LobbyPlayer[]; room: RoomSettings; locked: boolean; spectators: number }
  | { t: "rooms"; public: RoomInfo[]; lan: RoomInfo[] }
  | { t: "live"; matches: LiveInfo[] }
  | { t: "kicked" }
  | { t: "left" }
  | { t: "mapVote"; options: MapId[]; endsAt: number; tally: Record<string, number>; auto: boolean }
  | { t: "nextMatch"; map: MapId }
  | { t: "levers"; mask: number }
  | { t: "skillCd"; readyAt: number; cd: number }
  | { t: "skillFx"; id: string; animal: AnimalId; at: [number, number, number]; dir: [number, number] }
  | { t: "foam"; guns: [number, number, number][]; proj: [number, number, number][]; held: { id: string; ammo: number }[] }
  | { t: "chat"; from: string; name: string; team: number; text: string }
  | { t: "emote"; from: string; id: EmoteId }
  | { t: "party"; round: number; rounds: number; banks: number[]; eliminated: number[]; out?: number; next?: MapId; champion?: number }
  | { t: "bounty"; ids: string[] } // người đang bị treo thưởng (rỗng = hết)
  | { t: "ping"; from: string; name: string; team: number; k: PingKind; p: [number, number, number] }
  | { t: "qc"; from: string; name: string; team: number; code: QuickChatId }
  | { t: "treasureEvent"; e: TreasureEvent }
  | { t: "start"; gameMode?: GameModeId; teamFormat?: TeamFormat; mode: ModeId; target: number; durationSec: number; seedCommit: string; mapId: MapId; night?: boolean; customMap?: CustomMapSpec; sweeperSeed?: number }
  | Snapshot
  | { t: "roster"; entries: RosterEntry[] }
  | { t: "augVote"; phase: number; tier: string; cards: CardView[]; endsAt: number; tally?: Record<string, number> }
  | { t: "augTally"; tally: Record<string, number> }
  | { t: "augResult"; phase: number; teamPicks: (string | null)[]; mapPick: string | null; tally: Record<string, number> }
  | { t: "eventVote"; window: number; options: EventId[]; endsAt: number; matchId: string; treasury: string | null; program: string | null; round: string | null }
  | { t: "hype"; v: number; max: number }
  | { t: "donateCfg"; matchId: string; open: boolean; hostPct: number; hasHost: boolean; host: string | null; treasury: string | null; program: string | null; cdLeft: number }
  | { t: "topFans"; list: { who: string; points: number }[] }
  | { t: "overlayKey"; code: string; key: string }
  | { t: "donated"; who: string; pack: DonatePack; msg?: string; sig: string; ev?: EventId; evs?: EventId[] }
  | { t: "prediction"; q: PredictionQ }
  | { t: "predResult"; qid: string; correct: number; stake: number; payout: number }
  | { t: "crowdEvent"; option: EventId; by: "hype" }
  | { t: "fan"; points: number }
  | { t: "crowd"; n: number; cheers: number[] }
  | { t: "eventResult"; window: number; option: EventId; tally: Record<string, number> }
  | { t: "eventEnd"; option: EventId }
  | { t: "toast"; msg: string; kind?: "info" | "warn" | "good" }
  | { t: "end"; winnerId?: string; replayId?: string; partyMid?: boolean; winner: number; banks: number[]; seedReveal: string; telemetry?: { drops: number; sold: number[]; stolen: number }; awards?: FunAward[] }
  | { t: "siwsNonce"; nonce: string; message: string }
  | { t: "siwsOk"; pubkey: string; token: string }
  | { t: "resumeToken"; code: string; token: string }
  | { t: "resumed"; id: string }
  | { t: "payNonce"; nonce: string }
  | { t: "donateQuote"; requestId: string; nonce: string | null; error?: string }
  | { t: "stats"; stats: Record<StatId, number> }
  | { t: "mstats"; animal: AnimalId; s: Partial<ChCounters> } // số liệu của riêng bạn trong trận vừa xong (thử thách/album)
  | { t: "prog"; prog: PeriodProg; album: Album } // tiến trình thử thách + album lưu theo ví
  | { t: "skinsOwned"; items: { skin: SkinId; asset: string }[] }
  | { t: "cosOwned"; kind: "frame" | "fx" | "emote"; id: string }
  | { t: "nftMinted"; kind: "badge" | "skin" | "loot"; asset: string; signature: string; skin?: SkinId; instanceId?: string; cluster: string }
  // ---- Phản hồi Kho đồ, Rương CS:GO, Vòng quay & Chợ Solana ----
  | { t: "crateDrop"; crateId: string; rarity: LootRarity }
  | { t: "invState"; crates: Record<string, number>; keys: Record<LootRarity, number>; spinTickets: number; items: InvItemView[] }
  | { t: "crateOpened"; crateId: string; instance: InvItemView; bonusSpins: number }
  | { t: "wheelResult"; slotIndex: number; slotId: string; rewardLabel: string; rarity: LootRarity; instance?: InvItemView; coins?: number }
  | { t: "marketState"; listings: MarketListingView[] }
  | { t: "marketHistory"; itemId: string; floorPrice: number | null; lastSale: number | null; history: MarketTradeView[] }
  | { t: "marketOffers"; offers: MarketOfferView[] }
  | { t: "marketOfferCreated"; offer: MarketOfferView; offerId?: string }
  | ({ t: "chaosQueue" } & ChaosQueueView)
  | { t: "streamAlert"; event: StreamTriggerEvent }
  | ({ t: "streamStatus" } & StreamStatusSnap)
  | { t: "streamVote"; vote: StreamVoteView | null }
  | { t: "streamPolicy"; policy: StreamerPolicy }
  | ({ t: "creatorDashboard" } & CreatorDashboardSnap)
  | { t: "creatorRefBound"; code: string }
  | { t: "creatorWithdrawn"; amountLamports: number; txSig: string; explorerUrl: string; balanceLamports: number }
  | { t: "topDonors"; list: TopDonorEntry[] }
  | { t: "vipDonors"; ranks: Record<string, 1 | 2 | 3> }
  | { t: "streamDrop"; drop: StreamDropEvent }
  | { t: "streamDropUpdate"; dropId: string; claimedCount: number; totalSlots: number }
  | { t: "streamDropClaimed"; dropId: string; crateId: string; rarity: LootRarity; claimedCount: number; totalSlots: number; streamerTag: string }
  | { t: "error"; code: string; msg: string };

export interface InvItemView {
  instanceId: string;
  itemId: string;
  rarity: LootRarity;
  mintAddress: string | null;
  mintTxSig: string | null;
  equipped: boolean;
  listedId: string | null;
  acquiredVia: string;
  acquiredAt: number;
  serialNo?: number | null;
  maxSupply?: number | null;
  seasonId?: string;
  origin?: string;
  streamerTag?: string | null;
}

export interface MarketListingView {
  listingId: string;
  instanceId: string;
  sellerId: string;
  sellerWallet: string;
  sellerName: string;
  itemId: string;
  rarity: LootRarity;
  mintAddress: string | null;
  kind: "fixed" | "auction";
  priceLamports: number;
  minFloorLamports: number;
  highestBidLamports: number;
  highestBidderWallet: string | null;
  highestBidderName: string | null;
  bidCount: number;
  endsAt: number | null;
  createdAt: number;
  serialNo?: number | null;
  maxSupply?: number | null;
  seasonId?: string;
  origin?: string;
  streamerTag?: string | null;
  txSig?: string | null;
  floorPrice?: number | null;
  lastSale?: number | null;
  originalEndsAt?: number | null;
}

export interface MarketTradeView {
  tradeId: string;
  itemId: string;
  instanceId: string;
  serialNo: number | null;
  sellerWallet: string;
  buyerWallet: string;
  priceLamports: number;
  sellerNet: number;
  platformFee: number;
  affiliateFee: number;
  affiliateWallet?: string | null;
  kind?: "fixed" | "auction" | "offer";
  txSig: string | null;
  settledAt: number;
}

export interface MarketOfferView {
  offerId: string;
  instanceId: string;
  itemId: string;
  mintAddress: string | null;
  buyerWallet: string;
  buyerName?: string;
  sellerWallet?: string | null;
  priceLamports: number;
  amountLamports?: number;
  expiresAt: number;
  status: "active" | "accepted" | "cancelled" | "expired";
  txSig?: string | null;
  createdAt: number;
}

export interface TopDonorEntry {
  name: string;
  platform: StreamPlatform;
  totalUsd: number;
  wallet?: string;
}
