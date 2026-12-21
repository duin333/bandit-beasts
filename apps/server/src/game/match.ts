import { PRACTICE_MAP, PRACTICE_TARGETS, PRACTICE_RACK, SKINS, type SkinId } from "@bb/shared";
// Một trận đấu: physics Rapier 60Hz + luật cướp két + lõi + sự kiện. Server là nguồn sự thật duy nhất.
import { mayUse } from "../storage/cosstore.js";
import { addStat, getProgress, recordMatch } from "../storage/profstore.js";
import { ReplayRecorder, type ReplayMark } from "./replay.js";
import { saveCommunityMap } from "../storage/custommaps.js";
import RAPIER from "@dimforge/rapier3d-compat";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import {
  mapForMode, ANIMALS, AUGMENTS, AUGMENT_CARDS_PER_ROUND, AUGMENT_MAX_ROUNDS, CHAT_MAX, EMOTES, isExtraEmote, AUGMENT_VOTE_SEC, ECON, OBJECTIVE, EVENTS, EVENT_TIMES_SEC, EVENT_VOTE_SEC, MAP_IDS, MAPS, MODES, isVietnamMap,
  PHASE_TIER_ODDS, PHASE_TIMES_SEC, PHYS, STAMINA, TEAM_NAMES, TICK_HZ, SNAPSHOT_HZ,
  derive, DeltaSender, encodeSnapshot, COYOTE, JUMP_BUFFER, jumpVelocity, moveSpeed, zoneEffect, moverPos, groundY, onMechanicSurface, FOAM, LEVER_RANGE, sweeperPos, sweeperDir, withMatchSweepers, resolveStats, rng, stepHorizontalVel, withAck,
  type AnimalId, type AugmentTier, type EmoteId, type RoomSettings, type Visibility, type AugmentDef, type CardView, type EventId, type FeatureProfile, type InputState,
  type Fx, type Hazard, type MapDef, type MapId, type ModeId, type Modifier, type RosterEntry, type S2C, type Snapshot, type StatKey, type Tier,
  type BoxDef,
  hitZone, poseAt, rewindTime, POSE_HISTORY_SEC, type Pose,
  passive, ANIMAL_SKILLS,
  PING_KINDS, PING_COOLDOWN_MS, PING_MAX_RANGE, isQuickChat, type PingKind, BOUNTY, LEDGE, PARTY, findLedge as findLedgeShared, ledgeClimbPos, WEAPONS, validateCustomSpec, registerCustomMap, type CustomMapSpec, type WeaponKind, emptyCh, type ChCounters,
  DONATE, ELO, BOMB_SPEED_MUL, LAST_STAND_RULES, matchTeamCapacities, modeForTeamFormat,
} from "@bb/shared";
import { botThink } from "./bots.js";
import { byteThink, recordByteHighlight } from "../byte/autopilot.js";
import { TreasureSystem } from "./treasure.js";
import { Crowd } from "./crowd.js";
import { fanKey } from "../storage/fanstore.js";
import { applyMatch, getElo } from "../storage/elostore.js";
import { dropWinCrate, getInventory, lootOwnerKey } from "../storage/lootstore.js";
import { verifyPaidVote } from "../chain/solana.js";
import { chain } from "../chain/chain.js";
import { mintBadge, nftEnabled } from "../chain/nft.js";
import { rayVsExpandedAABBHit, type SweptHit } from "./swept-sphere.js";
import { ChaosGameplay } from "./chaos-gameplay.js";
import { MechanicsEngine } from "./mechanics-engine.js";

import { v0y, EMPTY_INPUT, HH, R, dist2, RESUME_GRACE_MS, type Vec3, type Stats, type Player, type Decoy, type HazardState, type Coin } from "./match-types.js";
export { EMPTY_INPUT, RESUME_GRACE_MS, type Player } from "./match-types.js";
const CARRIER_MASS = 1.35;
const PLAYER_FRICTION = 0.18;
const ICE_FRICTION = 0.025;
const FOAM_RADIUS = 0.06;
const FOAM_SHAPE = new RAPIER.Ball(FOAM_RADIUS);
const IDENTITY_ROTATION = { x: 0, y: 0, z: 0, w: 1 };
const STATIC_VELOCITY = { x: 0, y: 0, z: 0 };

import { ModeEngine } from "./modes/mode-engine.js";
import { readRoomMode, type RoomMode } from "./modes/room-mode.js";
import type { MutatorId, ObjectiveEvent } from "@bb/shared";

export class Match {
  roomMode?: RoomMode;
  lineupEndsAt?: number;
  private lineupTimer?: NodeJS.Timeout;
  private modeEngine?: ModeEngine;
  mechanics?: MechanicsEngine;
  private modeSlots: { id: string; group: number }[] = [];
  private modeSlotById = new Map<string, number>();
  get gameMode() { return this.roomMode?.gameMode ?? "classic"; }
  get teamFormat() { return this.roomMode?.teamFormat ?? this.mode; }
  get mapPool() { return this.roomMode ? [...this.roomMode.mapPool] : [this.map.id]; }
  get roundNumber() { return this.modeEngine?.roundNumber; }
  get arenaLeverMask() { return this.leverMask; }
  get usesModeRules() { return this.modeEngine !== undefined; }
  hasMutator(id: MutatorId) { return this.modeEngine?.mutators.includes(id) ?? false; }
  allied(a: Player, b: Player) { return a === b || (this.teamFormat !== "ffa" && a.team === b.team); }

  onObjectiveEvent(event: ObjectiveEvent) {
    return this.state === "playing" && (this.modeEngine?.onObjectiveEvent(event) ?? false);
  }

  private modeState() {
    const state = this.modeEngine?.snapshot();
    return state && { ...state, slots: this.modeSlots, ...(this.gameMode === "heist_rush" && this.mechanics ? { extractOpen: this.mechanics.gateOpen } : {}) };
  }

  private get roundTarget() { return this.modeEngine?.targetScore ?? this.target; }
  private get roundDuration() { return this.modeEngine?.roundSeconds ?? (Number.isFinite(this.durationSec) ? this.durationSec : 0); }

  readonly id = randomUUID();
  state: "lobby" | "playing" | "ended" = "lobby";
  players = new Map<string, Player>();
  spectators = new Map<string, (m: S2C) => void>(); // khán giả: xem + vote trả phí
  spectatorBin = new Map<string, (b: Uint8Array) => void>();
  crowd = new Crowd(this);
  private specQ: { at: number; bin: Uint8Array | null; roster: RosterEntry[]; key: string; snap: Snapshot }[] = []; // hàng đợi trễ cho khán giả
  private rosterSent = new Map<string, string>();
  netBytes = { bin: 0, json: 0, full: 0 };
  world!: RAPIER.World;
  time = 0;
  coins: Coin[] = [];
  private coinSeq = 1;
  vaults = [0, 1, 2, 3].map((team) => ({ team, bank: 0, crackedUntil: 0 }));
  teamMods: Modifier[][] = [[], [], [], []];
  mapMods: Modifier[] = [];
  teamStats: Stats[] = [0, 1, 2, 3].map(() => resolveStats([]));
  mapStats: Stats = resolveStats([]);
  private seed = randomBytes(4).readUInt32LE();
  private salt = randomBytes(16).toString("hex");
  readonly seedCommit: string;
  readonly sweeperSeed = Math.floor(Math.random() * 0x7fffffff);
  rand: () => number;
  /** RNG riêng cho bot (theo seed trận) — không dùng chung với `rand` để việc bot quyết định không làm lệch chuỗi loot có thể kiểm chứng */
  botRand: () => number;
  private usedAug = new Set<string>();
  private aug: null | { phase: number; tier: AugmentTier; cards: AugmentDef[]; remSec: number; votes: Map<string, string> } = null;
  private phaseIdx = 0;
  private ev: null | { window: number; options: EventId[]; endsAt: number; free: Map<string, EventId>; paid: Map<EventId, number>; closing?: boolean } = null;
  private evIdx = 0;
  private usedSigs = new Set<string>();
  /** Donate khán giả (K7/K8): cấu hình do host đặt; overlayKey cấp cho host để mở trang OBS */
  donate: { on: boolean; pct: number; showName: boolean; showMsg: boolean; paused: boolean } = { on: true, pct: DONATE.defaultHostPct, showName: true, showMsg: true, paused: false };
  /** Trang overlay OBS (K8): chỉ nhận tin hiển thị, không có quyền nào khác */
  overlays = new Map<string, (m: S2C) => void>();
  overlayKey = randomUUID().replace(/-/g, "").slice(0, 16);
  decorBounty: null | { pid: string; by: string } = null;
  hostWallet(): string | null { return this.players.get(this.hostId)?.wallet ?? null; }
  /** Thêm phiếu trả phí (gói "Gọi sự kiện") cho một lựa chọn đang vote; false nếu không có vote đang mở */
  donateVote(option: EventId, n: number): boolean {
    if (!this.ev || this.ev.closing || !this.ev.options.includes(option)) return false;
    this.ev.paid.set(option, (this.ev.paid.get(option) ?? 0) + n); return true;
  }
  eventOptions(): EventId[] { return this.ev && !this.ev.closing ? this.ev.options : []; }
  /** Gói "Treo thưởng": đánh dấu (chỉ trang trí) người ôm rương của đội dẫn, hoặc người sống bất kỳ của đội dẫn */
  donateBounty(by: string): string | null {
    const banks = this.vaults.map((v) => v.bank), lead = banks.indexOf(Math.max(...banks));
    const c = [...this.players.values()].filter((p) => p.team === lead && !this.isDead(p));
    const t = c.find((p) => p.treasure != null) ?? c[Math.floor(this.rand() * c.length)];
    if (!t) return null;
    this.decorBounty = { pid: t.id, by };
    this.toastAll(`💰 ${by} treo thưởng ${t.name}! Ai hạ gục sẽ nhận vương miện`, "warn");
    return t.name;
  }
  activeEvents = new Map<EventId, number>(); // id → hết hạn
  byteMode = false; // chế độ Byte AI Streamer cô lập: private, không hiện listRooms/quick, không ảnh hưởng Elo
  onByteEnd?: (m: Match, winner: number) => void;
  private fx: Fx[] = [];
  emit(k: Fx["k"], at: { x: number; y: number; z: number } | [number, number, number], id?: string, v?: number, by?: string, wk?: WeaponKind, yaw?: number, slowmo = false) {
    const p: [number, number, number] = Array.isArray(at) ? [+at[0].toFixed(2), +at[1].toFixed(2), +at[2].toFixed(2)] : [+at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2)];
    if (this.fx.length === 64) {
      if (!slowmo) return;
      this.fx.pop();
    }
    this.fx.push({ k, p, id, v, by, ...(wk ? { wk } : {}), ...(yaw !== undefined ? { yaw: +yaw.toFixed(2) } : {}), ...(slowmo ? { slowmo: true } : {}) });
  }
  stats = { selfFalls: 0, steals: 0, dazes: 0, deposits: 0, ringOuts: 0, punches: 0, grabs: 0, throws: 0, headHits: 0, legHits: 0 }; // telemetry
  dazeTrace: { tick: number; time: number; playerId: string; action: string; reason: string; dazedUntil: number; stunImmuneUntil: number; by?: string; duration?: number }[] = [];
  private recordDazeTrace(p: Player, action: string, reason: string, by?: Player, duration?: number) {
    if (this.dazeTrace.length >= 256) this.dazeTrace.shift();
    this.dazeTrace.push({
      tick: Math.round(this.time * TICK_HZ),
      time: Math.round(this.time * 1000) / 1000,
      playerId: p.id,
      action,
      reason,
      dazedUntil: Math.round(p.dazedUntil * 1000) / 1000,
      stunImmuneUntil: Math.round(p.stunImmuneUntil * 1000) / 1000,
      by: by?.id,
      duration: duration !== undefined ? Math.round(duration * 1000) / 1000 : undefined,
    });
  }
  private clearDaze(p: Player, reason: "end_expired" | "end_heal" | "end_ring_out" | "end_respawn" | "end_round_reset", by?: Player, liftY = false) {
    const wasDazed = p.dazedUntil > 0;
    p.dazedUntil = 0;
    p.dmgLog = [];
    if (p.body && (wasDazed || liftY)) {
      p.body.lockRotations(true, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      p.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      if (liftY) {
        const cur = p.body.translation();
        p.body.setTranslation({ x: cur.x, y: cur.y + 0.4, z: cur.z }, true);
      }
    }
    if (wasDazed) this.recordDazeTrace(p, "end", reason, by);
  }
  private nextCoinWave = 0;
  private nextWind = 0;
  private windDir = { x: 0, z: 0 };
  private windUntil = 0;
  private nextLightning = 0;
  private lightningAt = 0;
  private suddenDeath = false;
  private decoys: Decoy[] = [];
  private hazards: HazardState[] = [];
  private hazardSeq = 1;
  private nextBalloon = 0;
  // ---------- Đại tiệc nhiều hiệp (V4 §3.7) ----------
  party = false;
  /** Trận tập (T1) / vào nhanh (T2): không tính nhiệm vụ xếp hạng, không ghép người lạ vào trận tập */
  practice = false;
  quickAuto = false;
  /** T6: vùng của chủ phòng (ghép trận) */
  region = "other";
  /** khoá Elo theo người chơi (ví hoặc mã ẩn danh) */
  ratingKeys = new Map<string, string>();
  avgElo() { const ks = [...this.ratingKeys.values()]; return ks.length ? ks.reduce((a, k) => a + getElo(k), 0) / ks.length : ELO.start; }
  customSpec: CustomMapSpec | null = null; // bản đồ người chơi tạo (đã kiểm hợp lệ)
  ps: { round: number; maps: MapId[]; eliminated: number[]; acc: Map<string, { mst: ChCounters; sold: number }> } | null = null;
  partyHost = ""; // chủ phòng lúc bắt đầu Đại tiệc, trả lại khi kết thúc
  psBench: Player[] = []; // người của đội bị loại: xem trận từ ghế khán giả, được trả lại khi kết thúc Đại tiệc
  rec: ReplayRecorder | null = null;
  private recKey = "";
  mark(k: ReplayMark["k"], team?: number, name?: string) { this.rec?.mark({ t: +this.time.toFixed(2), k, team, name }); }
  private nextCrate = 0;
  private nextWeaponCrate: number = WEAPONS.crateFirstSec;
  /** bóng nước đang bay: nổ khi đến giờ */
  splashes: { at: number; x: number; y: number; z: number; team: number; by: string }[] = [];
  private collapsibles: RAPIER.Collider[] = [];
  private projectileBoxes: { collider: RAPIER.Collider; half: Vec3; center?: Vec3; moves?: boolean }[] = [];
  private iceFriction = false;
  private moverBodies: RAPIER.RigidBody[] = [];
  private leverCols: { shut: RAPIER.Collider[]; open: RAPIER.Collider[] }[] = [];
  private leverMask = 0;
  private leverCd = 0;
  private leverHeld = new Set<string>();
  // Súng xốp
  private guns: { x: number; y: number; z: number; ammo: number }[] = [];
  private foamProj: { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: string; life: number }[] = [];
  private holders = new Map<string, { ammo: number; until: number; cd: number }>();
  private foamHeld = new Set<string>();
  private foamTick = 0;
  private foamSig = "";
  private foamActive = false;
  private foamRespawn = 0;
  private nextCollapse = 0;
  private collapseUntil = 0;
  private collapseWarned = false;
  private nextFlip = 0;
  private flipUntil = 0;
  private flipWarned = false;
  private tideStart = 0;
  zone: number | null = null;
  map: MapDef;
  private loop?: NodeJS.Timeout;
  private snapAcc = 0;
  durationSec: number;
  private target: number;
  tr = new TreasureSystem(this);
  readonly chaos = new ChaosGameplay(this);

  constructor(
    public readonly code: string,
    public mode: ModeId,
    public hostId: string,
    public fillBots: boolean,
    public readonly profile: FeatureProfile,
    private onEmpty: () => void,
    mapId: MapId = "harbor_sunset",
    roomMode?: RoomMode,
  ) {
    this.roomMode = roomMode;
    if (roomMode && matchTeamCapacities(roomMode.teamFormat)) {
      this.mode = mode = modeForTeamFormat(roomMode.teamFormat);
    }
    const selected = roomMode && !roomMode.mapPool.includes(mapId) ? roomMode.mapPool[0] : mapId;
    this.map = mapForMode(Object.hasOwn(MAPS, selected) && (roomMode || !isVietnamMap(selected)) ? MAPS[selected] : MAPS.harbor_sunset, mode);
    this.vaults.length = this.teamCount;
    this.durationSec = Number(process.env.MATCH_SECONDS) || MODES[mode].durationSec;
    this.target = OBJECTIVE.winCount;
    this.seedCommit = createHash("sha256").update(`${this.salt}:${this.seed}`).digest("hex");
    this.rand = rng(this.seed);
    this.botRand = rng((this.seed ^ 0x5bd1e995) >>> 0);
  }

  // ---------- Cài đặt phòng ----------
  roomName = "";
  visibility: Visibility = "public";
  night = false;
  /** Thời gian trận host chọn: 0 = vô hạn, mặc định 10 phút */
  matchSec = 600;
  ipKey = "";
  private passSalt?: Buffer;
  private passHash?: Buffer;
  /** index.ts gắn vào: tạo trận mới trong cùng phòng sau khi vote map */
  onRematch?: (map: MapId) => void;
  private voteTimer?: NodeJS.Timeout;
  private vacantTimer?: NodeJS.Timeout;

  get locked() { return !!this.passHash; }
  setPassword(pw: string | null | undefined) {
    if (!pw) { this.passSalt = this.passHash = undefined; return; }
    this.passSalt = randomBytes(16);
    this.passHash = scryptSync(pw, this.passSalt, 32);
  }
  checkPassword(pw: string | undefined) {
    if (!this.passHash || !this.passSalt) return true;
    const h = scryptSync(String(pw ?? ""), this.passSalt, 32);
    return timingSafeEqual(h, this.passHash);
  }
  settings(): RoomSettings {
    return { name: this.roomName, visibility: this.visibility, mapMode: "pick", map: this.map.id, maps: this.mapPool, gameMode: this.gameMode, teamFormat: this.teamFormat, mapPool: this.mapPool, lineupEndsAt: this.lineupEndsAt, mode: this.mode, bots: this.fillBots, postMatchVote: false, night: this.night, party: this.party, customMap: this.customSpec ?? undefined, durationSec: this.matchSec, donate: this.donate.on, donatePct: this.donate.pct, donateName: this.donate.showName, donateMsg: this.donate.showMsg };
  }
  hostName() { return this.players.get(this.hostId)?.name ?? "—"; }
  streamerTag(): string {
    const raw = this.hostName().replace(/^@/, "").trim();
    if (!raw || raw === "—") return "BanditBeasts";
    return raw.slice(0, 24);
  }
  get maxHumans() { return matchTeamCapacities(this.teamFormat)?.reduce((sum, size) => sum + size, 0) ?? this.teamCount * this.teamSize; }

  /** Chỉ host, chỉ khi còn ở lobby. Trả chuỗi lỗi nếu bị từ chối. */
  setRoom(by: string, patch: Partial<RoomSettings> & { password?: string | null }): string | null {
    if (this.state !== "lobby" || by !== this.hostId) return "Chỉ chủ phòng mới đổi được";
    const visibility = patch.visibility ?? this.visibility;
    const pw = patch.password;
    if (pw != null && pw !== "" && (typeof pw !== "string" || pw.length < 4 || pw.length > 20)) return "Mật khẩu 4–20 ký tự";
    if (visibility === "private" && !(pw === undefined ? this.locked : pw)) return "Phòng private cần mật khẩu 4–20 ký tự";
    // Older clients send a list. Keep one arena and accept custom maps via their validated spec.
    if (this.lineupEndsAt) return "Không đổi luật trong lúc chuẩn bị";
    const hasModePatch = patch.gameMode !== undefined || patch.teamFormat !== undefined || patch.mapPool !== undefined || this.roomMode !== undefined;
    const nextGameMode = patch.gameMode ?? this.gameMode;
    const previousFormat = this.teamFormat;
    const changingGame = nextGameMode !== this.gameMode;
    const selectedPool = patch.mapPool ?? patch.maps ?? (patch.map ? [patch.map] : changingGame ? undefined : this.roomMode?.mapPool);
    const legacyFormat = nextGameMode === "classic" || nextGameMode === "heist_rush" || nextGameMode === "chaos_lab" ? patch.mode : undefined;
    const nextMode = hasModePatch ? readRoomMode(nextGameMode, patch.teamFormat ?? legacyFormat ?? (changingGame ? undefined : this.teamFormat), selectedPool) : undefined;
    if (nextMode === null || (nextMode && (patch.customMap || patch.party))) return "Chế độ, đội hoặc bản đồ không hợp lệ";
    const nextCapacities = nextMode && matchTeamCapacities(nextMode.teamFormat);
    if (nextCapacities && this.players.size > nextCapacities.reduce((sum, size) => sum + size, 0)) return "Phòng đã đầy";
    const selectable = (id: MapId) => nextMode ? nextMode.mapPool.includes(id) : MAP_IDS.includes(id) || id === this.map.id;
    const selected = patch.map ?? (nextMode && !selectable(this.map.id) ? nextMode.mapPool[0] : Array.isArray(patch.maps) ? patch.maps.find(selectable) : undefined);
    if ((patch.map || patch.maps) && (!selected || !selectable(selected))) return "Chọn ít nhất 1 bản đồ";
    const custom = patch.customMap == null ? null : validateCustomSpec(patch.customMap);
    if (custom && !custom.ok) return "Bản đồ không hợp lệ: " + custom.errors.slice(0, 3).join("; ");

    if (patch.name !== undefined) this.roomName = String(patch.name).replace(/[<>]/g, "").trim().slice(0, 24) || this.roomName;
    if (visibility === "public" || visibility === "private") this.visibility = visibility;
    if (pw !== undefined || patch.visibility === "public") this.setPassword(pw);
    if (nextMode) {
      const previous = this.roomMode;
      this.roomMode = nextMode; this.party = false;
      if (!previous || previous.gameMode !== nextMode.gameMode || previous.teamFormat !== nextMode.teamFormat || previous.mapPool.join() !== nextMode.mapPool.join()) {
        for (const player of this.humans()) player.ready = false;
        if (this.preMapOpts.length) {
          clearTimeout(this.voteTimer);
          this.voteTimer = undefined;
          this.preMapOpts = [];
          this.preMapVotes.clear();
          this.broadcast({ t: "mapVote", options: [], endsAt: 0, tally: {}, auto: false });
        }
      }
      patch = { ...patch, mode: modeForTeamFormat(nextMode.teamFormat) };
    }
    if (selected && selected !== this.map.id) {
      this.map = MAPS[selected];
      this.customSpec = null;
    }
    if (typeof patch.bots === "boolean") this.fillBots = patch.bots;
    if (typeof patch.night === "boolean") this.night = patch.night;
    if (typeof patch.party === "boolean") this.party = patch.party;
    if (typeof patch.donate === "boolean") this.donate.on = patch.donate;
    if (typeof patch.donatePct === "number" && patch.donatePct >= 0 && patch.donatePct <= 100) this.donate.pct = Math.round(patch.donatePct);
    if (typeof patch.donateName === "boolean") this.donate.showName = patch.donateName;
    if (typeof patch.donateMsg === "boolean") this.donate.showMsg = patch.donateMsg;
    if (typeof patch.durationSec === "number" && (patch.durationSec === 0 || (patch.durationSec >= 120 && patch.durationSec <= 3600))) this.matchSec = Math.round(patch.durationSec);
    if (custom?.ok) {
      this.customSpec = custom.spec;
      this.map = registerCustomMap(custom.spec);
    } else if (patch.customMap === null && this.customSpec) {
      this.customSpec = null;
      this.map = MAPS.harbor_sunset;
    }
    if (patch.mode && (patch.mode !== this.mode || this.teamFormat !== previousFormat) && (patch.mode === "squad" || patch.mode === "duo")) {
      const humans = [...this.players.values()];
      this.mode = patch.mode;
      const counts = Array<number>(this.teamCount).fill(0);
      for (const p of humans) { const t = this.pickOpenTeam(counts); p.team = t; counts[t]++; }
    }
    if (this.mode === "squad") this.party = false;
    this.map = mapForMode(MAPS[this.map.id], this.mode);
    this.vaults = this.map.vaults.map((_, team) => ({ team, bank: 0, crackedUntil: 0 }));
    this.broadcastLobby();
    return null;
  }

  kick(by: string, id: string): boolean {
    if (this.state !== "lobby" || by !== this.hostId || id === by) return false;
    const p = this.players.get(id);
    if (!p) return false;
    if (!p.bot) p.send({ t: "kicked" });
    this.players.delete(id);
    this.broadcastLobby();
    return true;
  }

  setTeam(by: string, id: string, team: number): boolean {
    if (this.state !== "lobby" || by !== this.hostId) return false;
    const p = this.players.get(id);
    if (!p || !Number.isInteger(team) || team < 0 || team >= this.teamCount) return false;
    if ([...this.players.values()].filter((o) => o.team === team && o !== p).length >= this.teamCapacity(team)) return false;
    p.team = team;
    this.broadcastLobby();
    return true;
  }

  setReady(id: string, on: boolean) {
    const p = this.players.get(id);
    if (!p || this.state !== "lobby") return;
    p.ready = !!on;
    if (this.lineupEndsAt && p.ready) {
      const humans = this.humans();
      if (humans.length > 0 && humans.every((h) => h.ready)) {
        clearTimeout(this.lineupTimer);
        this.lineupTimer = undefined;
        this.openPreMapVote();
        return;
      }
    }
    this.broadcastLobby();
  }

  private practiceSlot = -1;
  private nextPracticeChange = 0;

  practiceLook(id: string, animal: AnimalId, skin?: SkinId, reset = false) {
    if (!this.practice || this.state !== "playing" || id !== this.hostId || this.time < this.nextPracticeChange) return;
    const p = this.players.get(id);
    if (!p || !p.body || typeof animal !== "string" || !Object.hasOwn(ANIMALS, animal)) return;
    if (skin !== undefined && (typeof skin !== "string" || !Object.hasOwn(SKINS, skin))) return;
    this.nextPracticeChange = this.time + 0.1;
    p.skin = skin;
    if (animal !== p.animal || reset) {
      p.animal = animal;
      this.rebuildCollider(p);
      p.skillCdUntil = p.skillBuffUntil = 0;
      p.invisUntil = p.stunImmuneUntil = p.dodgeUntil = 0;
      this.decoys = this.decoys.filter(d => d.src !== p);
      p.skillSpeedMul = 1;
      p.skillRush = undefined;
      p.shieldUsed = false;
      p.stamina = this.staminaMax(p);
      p.send({ t: "skillCd", readyAt: 0, cd: 0 });
    }
    if (reset) {
      this.clearPracticeWeapon(p);
      this.practiceSlot = -1;
      for (const actor of this.players.values()) {
        if (actor.grabTarget) this.releaseGrab(actor, false);
        actor.deadUntil = 0;
        this.spawn(actor);
      }
    }
  }

  private clearPracticeWeapon(p: Player) {
    this.chaos.disarm(p);
    this.holders.delete(p.id);
    p.weaponHits = p.panUntil = p.batAt = 0;
  }

  private practicePickup() {
    const p = this.players.get(this.hostId);
    if (!p?.body || this.isDead(p) || this.isDazed(p)) return;
    const pos = p.body.translation();
    const index = PRACTICE_RACK.findIndex(s => Math.hypot(pos.x - s.x, pos.z - s.z) < 0.95 && Math.abs(pos.y - 1) < 1.3);
    if (index === this.practiceSlot) return;
    this.practiceSlot = index;
    if (index < 0) return;
    this.clearPracticeWeapon(p);
    const kind = PRACTICE_RACK[index].weapon;
    if (kind === "foam") this.holders.set(p.id, {ammo: FOAM.ammo, until: this.time + FOAM.holdSec, cd: 0});
    else if (kind === "rocket" || kind === "blower" || kind === "hot_potato") this.chaos.practiceWeapon(p, kind);
    else {
      p.weaponKind = kind;
      if (kind === "pan") p.panUntil = this.time + WEAPONS.pan.guardSec;
      else p.weaponHits = kind === "balloon" ? WEAPONS.balloon.shots : WEAPONS[kind].hits;
    }
    this.emit("pickup", pos, p.id, 1);
  }

  pickAnimal(id: string, animal: AnimalId) {
    const p = this.players.get(id);
    if (!p || this.state !== "lobby" || !ANIMALS[animal]) return;
    p.animal = animal;
    this.broadcastLobby();
  }

  private preMapOpts: MapId[] = [];
  private preMapVotes = new Map<string, MapId>();
  private preMapEndAt = 0;

  /** Danh sách người chơi thật (trừ chủ phòng) chưa bấm Sẵn sàng */
  unreadyHumans() {
    return this.humans().filter((p) => p.id !== this.hostId && !p.ready);
  }

  /** Bắt đầu luồng vào trận: nếu có chế độ chuẩn thì mở Step 3 (chọn thú 90s) rồi mới tới Step 4 (vote map 40s) */
  startMapVote(by: string): string | null {
    if (this.state !== "lobby" || by !== this.hostId || this.lineupEndsAt || this.preMapOpts.length) return null;
    if (this.unreadyHumans().length > 0) return "Chờ tất cả người chơi bấm Sẵn sàng trước khi bắt đầu!";
    if (this.practice || this.customSpec) { void this.start(by); return null; }
    if (this.roomMode) {
      if (!this.canStartMode(by)) return "Chưa đủ người hoặc đội để bắt đầu";
      this.beginLineupPhase(90);
      return null;
    }
    this.openPreMapVote();
    return null;
  }

  private beginLineupPhase(secs = 90) {
    clearTimeout(this.lineupTimer);
    for (const h of this.humans()) h.ready = false;
    this.lineupEndsAt = Date.now() + secs * 1000;
    this.lineupTimer = setTimeout(() => {
      this.lineupTimer = undefined;
      if (this.state === "lobby" && this.humans().length) this.openPreMapVote();
    }, secs * 1000);
    this.broadcastLobby();
  }

  /** Step 4: Mở vòng vote bản đồ 40s trước khi vào trận — vote đủ người thật thì vào ngay, hết 40s chọn map nhiều phiếu nhất */
  private openPreMapVote() {
    if (this.state !== "lobby") return;
    clearTimeout(this.lineupTimer);
    this.lineupTimer = undefined;
    this.lineupEndsAt = undefined;
    if (this.voteTimer) clearTimeout(this.voteTimer);
    this.preMapOpts = this.roomMode ? this.mapPool : [...MAP_IDS];
    this.preMapVotes.clear();
    if (this.preMapOpts.length <= 1) {
      if (this.preMapOpts[0]) this.map = mapForMode(MAPS[this.preMapOpts[0]], this.mode);
      this.preMapOpts = [];
      void this.startPlaying(this.hostId);
      return;
    }
    const secs = 40;
    this.preMapEndAt = Date.now() + secs * 1000;
    this.broadcastLobby();
    this.voteTimer = setTimeout(() => this.finishPreMapVote(), secs * 1000);
  }

  voteMap(id: string, map: MapId) {
    if (this.state !== "lobby" || !this.preMapOpts.length) return;
    const p = this.players.get(id);
    if (!p || p.bot || !this.preMapOpts.includes(map)) return;
    this.preMapVotes.set(id, map);
    this.broadcastPreMapVote();
    const humans = this.humans();
    if (humans.length > 0 && humans.every((h) => this.preMapVotes.has(h.id))) {
      this.finishPreMapVote();
    }
  }

  private preMapTally(): Record<string, number> {
    const tally: Record<string, number> = {};
    for (const m of this.preMapOpts) tally[m] = 0;
    for (const m of this.preMapVotes.values()) tally[m] = (tally[m] ?? 0) + 1;
    return tally;
  }

  private broadcastPreMapVote() {
    const rem = Math.max(0, Math.ceil((this.preMapEndAt - Date.now()) / 1000));
    this.broadcast({ t: "mapVote", options: this.preMapOpts, endsAt: rem, tally: this.preMapTally(), auto: false });
  }

  private finishPreMapVote() {
    if (this.voteTimer) { clearTimeout(this.voteTimer); this.voteTimer = undefined; }
    if (this.state !== "lobby" || !this.preMapOpts.length) return;
    const tally = this.preMapTally();
    let bestCount = -1;
    let bestMaps: MapId[] = [this.map.id];
    for (const m of this.preMapOpts) {
      const c = tally[m] ?? 0;
      if (c > bestCount) { bestCount = c; bestMaps = [m]; }
      else if (c === bestCount) bestMaps.push(m);
    }
    const chosen = bestMaps[Math.floor(Math.random() * bestMaps.length)] ?? this.map.id;
    this.preMapOpts = [];
    this.preMapVotes.clear();
    this.map = mapForMode(MAPS[chosen], this.mode);
    this.vaults = this.map.vaults.map((_, team) => ({ team, bank: 0, crackedUntil: 0 }));
    void this.startPlaying(this.hostId);
  }

  private scheduleRematch() {
    const secs = 8;
    this.broadcast({ t: "mapVote", options: [], endsAt: secs, tally: {}, auto: true });
    this.voteTimer = setTimeout(() => {
      this.broadcast({ t: "nextMatch", map: this.map.id });
      this.onRematch?.(this.map.id);
    }, secs * 1000);
  }

  /** Dựng trận mới trong cùng phòng, giữ người, giữ cài đặt, đội cũ */
  rematch(mapId: MapId, onEmpty: () => void): Match {
    const n = new Match(this.code, this.mode, this.hostId, this.fillBots, this.profile, onEmpty, mapId, this.roomMode);
    n.roomName = this.roomName; n.visibility = this.visibility; n.night = this.night; n.party = this.party; n.customSpec = this.customSpec; n.practice = this.practice; n.matchSec = this.matchSec; n.ipKey = this.ipKey;
    n.donate = { ...this.donate, paused: false }; n.overlayKey = this.overlayKey; n.region = this.region; n.ratingKeys = this.ratingKeys; n.overlays = this.overlays; for (const o of n.overlays.values()) n.crowd.joinOverlay(o); n.passSalt = this.passSalt; n.passHash = this.passHash; n.onRematch = this.onRematch;
    const bench = [...this.psBench];
    const keepBench = !!this.ps; // Đại tiệc còn tiếp: đội bị loại ngồi ghế khán giả
    for (const p of this.players.values()) {
      if (p.bot) continue;
      if (keepBench && this.ps!.eliminated.includes(p.team)) { bench.push(p); n.spectators.set(p.id, p.send); if (p.sendBin) n.spectatorBin.set(p.id, p.sendBin); n.crowd.join(p.id, fanKey(p.wallet, undefined, p.id), p.send); continue; }
      const q = n.addPlayer(p.id, p.name, p.animal, false, p.send, p.team);
      if (typeof q === "string") continue;
      q.resumeToken = p.resumeToken;
      q.sendBin = p.sendBin; q.wallet = p.wallet; q.skin = p.skin; q.frame = p.frame; q.fx = p.fx; q.fxSlots = p.fxSlots; q.avatar = p.avatar; q.equippedItem = p.equippedItem;
    }
    if (keepBench) { n.ps = this.ps; n.psBench = bench; }
    else for (const b of bench) { // Đại tiệc đã xong: trả người bị loại về ghế người chơi
      const q = n.addPlayer(b.id, b.name, b.animal, false, b.send, b.team);
      if (typeof q === "string") continue;
      q.resumeToken = b.resumeToken;
      q.sendBin = b.sendBin; q.wallet = b.wallet; q.skin = b.skin; q.frame = b.frame; q.fx = b.fx; q.fxSlots = b.fxSlots; q.avatar = b.avatar; q.equippedItem = b.equippedItem;
    }
    for (const [id, send] of this.spectators) { if (!keepBench && bench.some((b) => b.id === id)) continue; n.spectators.set(id, send); const b = this.spectatorBin.get(id); if (b) n.spectatorBin.set(id, b); if (!n.crowd.keyOf(id)) n.crowd.join(id, this.crowd.keyOf(id) ?? fanKey(undefined, undefined, id), send); }
    n.partyHost = this.partyHost;
    if (!n.ps && n.partyHost && n.players.has(n.partyHost)) { n.hostId = n.partyHost; n.partyHost = ""; } // Đại tiệc xong: trả quyền chủ phòng
    if (!n.players.has(n.hostId)) n.hostId = n.humans()[0]?.id ?? "";
    return n;
  }

  get teamCount() { return matchTeamCapacities(this.teamFormat)?.length ?? MODES[this.mode].teamCount; }
  get teamSize() { return MODES[this.mode].teamSize; }
  private teamCapacity(team: number) { return matchTeamCapacities(this.teamFormat)?.[team] ?? this.teamSize; }

  private pickOpenTeam(counts: readonly number[], preferred?: number): number {
    if (preferred !== undefined && counts[preferred] < this.teamCapacity(preferred)) return preferred;
    let available = -1;
    for (const [team, count] of counts.entries()) {
      if (count < this.teamCapacity(team) && (available < 0 || count < counts[available])) available = team;
    }
    return available;
  }
  humans() { return [...this.players.values()].filter((p) => !p.bot); }

  // ---------- Lobby ----------
  addPlayer(id: string, name: string, animal: AnimalId, bot: boolean, send: (m: S2C) => void, preferTeam?: number): Player | string {
    if (this.state !== "lobby") return "Trận đã bắt đầu";
    const counts = Array<number>(this.teamCount).fill(0);
    for (const p of this.players.values()) counts[p.team]++;
    const team = this.pickOpenTeam(counts, preferTeam);
    if (team < 0) return "Phòng đã đầy";
    const p: Player = {
      id, name: name.slice(0, 16) || "Thú", team, animal: ANIMALS[animal] ? animal : "bear", bot, send,
      input: { ...EMPTY_INPUT }, prev: { ...EMPTY_INPUT }, edge: { jump: false, punch: false, grab: false, dive: false, skill: false }, groundedAt: 0, inQ: [], jumpBufUntil: 0, colliderScale: 1, carry: 0, stunImmuneUntil: 0, treasure: null, passCd: 0, ready: bot, stamina: 100, dazedUntil: 0,
      dmgLog: [], deadUntil: 0, punchCd: 0, punchAnimUntil: 0, diveCd: 0, diveUntil: 0, diveHit: new Set(), jumpsUsed: 0,
      grabTarget: null, grabbedBy: null, grabStart: 0, stealProgress: 0, stealVault: -1, stealWarned: false, markedUntil: 0,
      shieldUsed: false, botMem: {}, lastInputAt: 0, hist: [], invisUntil: 0, weaponHits: 0, weaponKind: "fish", mst: emptyCh(), panUntil: 0, lastHit: null, batAt: 0, batMul: 1, safe: null, hang: null, hangCd: 0, floatUntil: 0, cloneCd: 0,
      skillCdUntil: 0, skillBuffUntil: 0, skillSpeedMul: 1,
    };
    this.players.set(id, p);
    this.broadcastLobby();
    return p;
  }

  removePlayer(id: string, resumable = false) {
    const p = this.players.get(id);
    if (!p) { // người bị loại (Đại tiệc) đang ngồi ghế khán giả rời đi
      if (this.spectators.delete(id)) {
        this.spectatorBin.delete(id);
        this.crowd.leave(id);
        this.psBench = this.psBench.filter((b) => b.id !== id);
        this.cleanupIfVacant();
      }
      return;
    }
    if (this.state === "playing") {
      // Backfill: bot thay người thoát (mục 6.2)
      p.bot = true;
      if (resumable && p.resumeToken) p.resumeUntil = Date.now() + RESUME_GRACE_MS; else p.resumeToken = undefined;
      p.name = `${p.name} (bot)`;
      p.send = () => {};
      p.sendBin = undefined;
    } else {
      this.players.delete(id);
      this.sweepHitAt.delete(id); this.foamHeld.delete(id); this.holders.delete(id); // S3: dọn trạng thái theo id
    }
    if (this.hostId === id) this.hostId = this.humans()[0]?.id ?? "";
    if (!this.cleanupIfVacant()) this.broadcastLobby();
  }

  cleanupIfVacant() {
    if (this.humans().length || this.spectators.size) return false;
    let keepUntil = 0;
    if (this.state === "playing") {
      for (const p of this.players.values()) {
        if (p.bot && p.resumeToken) keepUntil = Math.max(keepUntil, p.resumeUntil ?? 0);
      }
    }
    clearTimeout(this.vacantTimer);
    const left = keepUntil - Date.now();
    if (left > 0) this.vacantTimer = setTimeout(() => this.cleanupIfVacant(), left);
    else this.destroy();
    return true;
  }

  broadcastLobby() {
    if (this.state !== "lobby") return;
    this.broadcast({
      t: "lobby", code: this.code, mode: this.mode, map: this.map.id, host: this.hostId,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot, skin: p.skin, frame: p.frame, fx: p.fx, fxSlots: p.fxSlots, avatar: p.avatar, equippedItem: p.equippedItem, ready: p.ready })),
      room: this.settings(), locked: this.locked, spectators: this.spectators.size,
    });
    if (this.preMapOpts.length) this.broadcastPreMapVote();
  }

  // ---------- Treo thưởng người dẫn đầu (V4 §3.3) ----------
  bountyIds = new Set<string>();
  private bountyCd = new Map<string, number>();
  private bountyKey = "";
  private updateBounty() {
    const banks = this.vaults.map((v) => Math.floor(v.bank));
    const top = Math.max(...banks), second = [...banks].sort((a, b) => b - a)[1] ?? 0;
    const lead = banks.indexOf(top);
    const on = top >= BOUNTY.minBank && top - second >= BOUNTY.lead && banks.filter((b) => b === top).length === 1;
    const ids = new Set<string>();
    if (on) for (const p of this.players.values()) if (p.team === lead && p.treasure != null && p.body && !this.isDead(p)) ids.add(p.id);
    const key = [...ids].sort().join(",");
    if (key !== this.bountyKey) { this.bountyKey = key; this.bountyIds = ids; this.broadcast({ t: "bounty", ids: [...ids] }); }
  }

  private chatAt = new Map<string, number[]>();
  allow(id: string, n: number, windowMs: number) {
    const now = Date.now();
    const a = (this.chatAt.get(id) ?? []).filter((t) => now - t < windowMs);
    if (a.length >= n) { this.chatAt.set(id, a); return false; }
    a.push(now); this.chatAt.set(id, a); return true;
  }
  chat(id: string, raw: unknown) {
    const p = this.players.get(id);
    if (!p || p.bot || typeof raw !== "string") return;
    const text = raw.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, CHAT_MAX);
    if (!text || !this.allow(id, 4, 5000)) return;
    this.broadcast({ t: "chat", from: id, name: p.name, team: p.team, text });
  }
  /** Ping chiến thuật: chỉ gửi cho ĐỒNG ĐỘI (người thật). Kiểm loại, toạ độ hữu hạn, trong tầm xa hợp lý, giới hạn tốc độ. */
  ping(id: string, k: unknown, pt: unknown) {
    const p = this.players.get(id);
    if (!p || p.bot || this.state !== "playing" || this.isDead(p) || !(PING_KINDS as readonly string[]).includes(k as string)) return;
    if (!Array.isArray(pt) || pt.length !== 3 || !pt.every((v) => typeof v === "number" && Number.isFinite(v))) return;
    const t = this.pos(p);
    if (Math.hypot(pt[0] - t.x, pt[2] - t.z) > PING_MAX_RANGE || Math.abs(pt[0]) > 200 || Math.abs(pt[2]) > 200 || pt[1] < -20 || pt[1] > 80) return;
    if (!this.allow(id + "g", 1, PING_COOLDOWN_MS)) return;
    const msg: S2C = { t: "ping", from: id, name: p.name, team: p.team, k: k as PingKind, p: [+pt[0].toFixed(2), +pt[1].toFixed(2), +pt[2].toFixed(2)] };
    p.mst.pings++;
    for (const q of this.players.values()) if (!q.bot && q.team === p.team) q.send(msg);
  }
  /** Câu chat nhanh theo mã: đồng đội thấy (dịch phía client) */
  quickChat(id: string, code: unknown) {
    const p = this.players.get(id);
    if (!p || p.bot || !isQuickChat(code) || !this.allow(id + "q", 3, 4000)) return;
    const msg: S2C = { t: "qc", from: id, name: p.name, team: p.team, code };
    for (const q of this.players.values()) if (!q.bot && q.team === p.team) q.send(msg);
  }
  emote(id: string, e: unknown) {
    const p = this.players.get(id);
    if (!p || p.bot || !((EMOTES as readonly string[]).includes(e as string) || isExtraEmote(e)) || !this.allow(id + "e", 3, 3000)) return;
    if (isExtraEmote(e) && !mayUse(p.wallet, "emote", e)) return;
    addStat(p.wallet, "emotes"); // X2: emote bán bằng SOL cần ví đã mua
    this.broadcast({ t: "emote", from: id, id: e as EmoteId });
  }

  /** N5: người chơi rớt mạng quay lại trong thời gian giữ chỗ → lấy lại nhân vật từ bot thay thế */
  resumePlayer(token: string, send: (m: S2C) => void, sendBin?: (b: Uint8Array) => void): Player | null {
    if (this.state !== "playing") return null;
    for (const p of this.players.values()) {
      if (!p.bot || !p.resumeToken || p.resumeToken !== token || (p.resumeUntil ?? 0) < Date.now()) continue;
      p.bot = false;
      p.name = p.name.replace(/ \(bot\)$/, "");
      p.send = send; p.sendBin = sendBin;
      p.resumeUntil = undefined;
      clearTimeout(this.vacantTimer);
      this.vacantTimer = undefined;
      if (!this.hostId) this.hostId = p.id;
      p.input = { ...EMPTY_INPUT }; p.inQ = [];
      this.rosterSent.delete(p.id);
      return p;
    }
    return null;
  }
  /** Gửi lại trạng thái "đang trong trận" cho người vừa vào lại */
  /** Gửi thông tin trận đang chơi cho một kết nối (khán giả vào giữa trận) */
  sendStartTo(send: (m: S2C) => void) {
    if (this.state !== "playing") return;
    send({ t: "start", gameMode: this.gameMode, teamFormat: this.teamFormat, mode: this.mode, target: this.roundTarget, durationSec: this.roundDuration, seedCommit: this.seedCommit, mapId: this.map.id, customMap: this.customSpec ?? undefined, night: this.night, sweeperSeed: this.sweeperSeed });
    this.sendAugVote(send);
    if (this.leverMask) send({ t: "levers", mask: this.leverMask });
    if (this.bountyIds.size) send({ t: "bounty", ids: [...this.bountyIds] });
    if (this.guns.length || this.holders.size) {
      send({ t: "foam", guns: this.guns.map((g) => [g.x, g.y, g.z]), proj: this.foamProj.map((b) => [b.x, b.y, b.z]), held: [...this.holders].map(([id, h]) => ({ id, ammo: h.ammo })) });
    }
  }
  resync(p: Player) {
    this.sendStartTo(p.send);
  }

  broadcast(m: S2C) {
    for (const p of this.players.values()) if (!p.bot) p.send(m);
    for (const send of this.spectators.values()) send(m);
    for (const send of this.overlays.values()) send(m);
  }
  toastTeam(team: number, msg: string, kind: "info" | "warn" | "good" = "info") {
    for (const p of this.players.values()) if (!p.bot && p.team === team) p.send({ t: "toast", msg, kind });
  }

  // ---------- Bắt đầu trận ----------
  private canStartMode(by: string) {
    if (!this.roomMode || this.fillBots) return true;
    const groups = this.teamFormat === "ffa" ? this.players.size : new Set([...this.players.values()].map(player => player.team)).size;
    const exactTeams = matchTeamCapacities(this.teamFormat);
    if (exactTeams ? this.players.size === this.maxHumans : groups >= (this.gameMode === "chaos_lab" ? 4 : 2)) return true;
    this.players.get(by)?.send({ t: "toast", kind: "warn", msg: "Chưa đủ người hoặc đội để bắt đầu" });
    return false;
  }

  async start(by: string) {
    if (this.state !== "lobby" || by !== this.hostId || this.lineupEndsAt || this.preMapOpts.length) return;
    if (this.roomMode) {
      if (!this.canStartMode(by)) return;
      this.beginLineupPhase(10);
      return;
    }
    await this.startPlaying(by);
  }

  private async startPlaying(by: string) {
    if (this.state !== "lobby" || by !== this.hostId) return;
    await RAPIER.init();
    if (this.state !== "lobby") return;
    this.lineupEndsAt = undefined;
    if (by !== this.hostId || !this.canStartMode(by)) {
      this.broadcast({ t: "mapVote", options: [], endsAt: 0, tally: {}, auto: false });
      this.broadcastLobby();
      return;
    }
    if (this.fillBots) {
      const animals = Object.keys(ANIMALS) as AnimalId[];
      let n = 1;
      for (let team = 0; team < this.teamCount; team++) {
        if (this.practice && team === 0) continue;
        if (this.ps?.eliminated.includes(team)) continue; // đội đã bị loại: không thêm bot
        while ([...this.players.values()].filter((p) => p.team === team).length < this.teamCapacity(team)) {
          this.addPlayer(`bot-${n}`, `Bot ${n}`, animals[(n * 3 + team) % animals.length], true, () => {}, team);
          n++;
        }
      }
    }
    if (this.party && !this.ps) {
      const maps = Array<MapId>(PARTY.rounds).fill(this.map.id);
      this.ps = { round: 1, maps, eliminated: [], acc: new Map() }; this.partyHost = this.hostId;
    }
    if (this.ps) this.map = MAPS[this.ps.maps[this.ps.round - 1]];
    this.map = this.practice ? PRACTICE_MAP : mapForMode(this.map, this.mode);
    this.world = new RAPIER.World({ x: 0, y: PHYS.gravity, z: 0 });
    this.world.timestep = 1 / TICK_HZ;
    this.world.maxCcdSubsteps = 4;
    this.projectileBoxes.length = 0;
    this.iceFriction = !!this.mapStats.slippery;
    const arenaSurfaces: (RAPIER.Collider | undefined)[] = [];
    for (const [index, b] of this.map.boxes.entries()) {
      if (b.ghost) continue;
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...b.pos));
      const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setFriction(0.8), body);
      this.projectileBoxes.push({ collider: col, half: col.halfExtents()!, center: body.translation() });
      arenaSurfaces[index] = col;
      if (b.kind === "platform" || b.kind === "bridge") this.collapsibles.push(col);
    }
    // sàn di động: thân kinematic, vị trí tính theo giờ trận (client dự đoán cùng công thức)
    this.moverBodies = this.map.movers.map((m) => {
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...moverPos(m, 0)));
      const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(m.size[0] / 2, m.size[1] / 2, m.size[2] / 2).setFriction(1.2), body);
      this.projectileBoxes.push({ collider: col, half: col.halfExtents()!, moves: true });
      return body;
    });
    // cần gạt: collider của "shut" bật khi tắt, của "open" bật khi bật
    this.leverMask = 0;
    this.leverCols = this.map.levers.map((lv) => {
      const mk = (b: BoxDef, on: boolean) => {
        const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...b.pos));
        const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setFriction(0.8), body);
        this.projectileBoxes.push({ collider: col, half: col.halfExtents()!, center: body.translation() });
        col.setEnabled(on);
        return col;
      };
      return { shut: lv.shut.map((b) => mk(b, true)), open: lv.open.map((b) => mk(b, false)) };
    });
    for (const p of this.players.values()) this.spawn(p);
    if (this.practice) this.durationSec = Infinity;
    else if (!process.env.MATCH_SECONDS) this.durationSec = this.ps ? PARTY.roundSec : this.matchSec > 0 ? this.matchSec : Infinity;
    if (this.roomMode && this.roomMode.gameMode !== "classic") {
      this.modeSlots = [...this.players.values()].map((p, i) => ({ id: p.id, group: this.teamFormat === "ffa" ? i : p.team }));
      this.modeSlotById = new Map(this.modeSlots.map((slot, i) => [slot.id, i]));
      this.modeEngine = new ModeEngine(this.roomMode.gameMode, this.teamFormat === "ffa" ? this.modeSlots.length : this.teamCount, this.seed, this.map.targetScore, this.modeSlots.map(slot => slot.group));
      this.durationSec = Infinity;
      this.applyRoundMutators();
    }
    if (this.modeEngine && (this.map.mechanics?.length || this.map.survival)) this.mechanics = new MechanicsEngine(this, arenaSurfaces);
    this.state = "playing";
    if (this.customSpec) saveCommunityMap(this.customSpec, this.players.get(this.hostId)?.name ?? "");
    this.map = withMatchSweepers(this.map, this.sweeperSeed);
    this.chaos.start();
    if (!this.practice && !process.env.REPLAY_OFF) this.rec = new ReplayRecorder({ id: this.id, mapId: this.map.id, night: this.night, mode: this.mode, seedCommit: this.seedCommit, startedAt: Date.now() });
    this.broadcast({ t: "start", gameMode: this.gameMode, teamFormat: this.teamFormat, mode: this.mode, target: this.roundTarget, durationSec: this.roundDuration, seedCommit: this.seedCommit, mapId: this.map.id, customMap: this.customSpec ?? undefined, night: this.night, sweeperSeed: this.sweeperSeed });
    this.broadcast({ t: "levers", mask: 0 });
    if (!this.practice && !this.modeEngine && ECON.ambientCoins) { this.spawnCoinWave(); this.nextCoinWave = ECON.coinWaveEverySec; }
    // Đợt 1 (mới vào trận): luôn mở vote 5 Lõi Map và đóng băng trận 20s
    if (!this.practice && !this.modeEngine && !process.env.NO_START_AUG) this.openAugVote("map");
    // Test nhanh: DEBUG_AUGS=M04,M13,S10 → bật sẵn các lõi này cho mọi đội từ đầu trận
    const dbg = (process.env.DEBUG_AUGS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    for (const id of dbg) {
      const a = AUGMENTS.find((x) => x.id === id);
      if (!a) continue;
      if (a.scope === "map") this.mapMods.push(...a.modifiers);
      else for (let t = 0; t < this.teamCount; t++) this.teamMods[t].push(...a.modifiers);
      this.usedAug.add(id);
    }
    if (dbg.length) { this.recomputeStats(); console.log("[debug] bật sẵn lõi:", dbg.join(",")); }
    // P11: bộ tích lũy bước cố định — setInterval trên Windows lệch ~15.6ms nên không dùng round(); chạy bù tối đa 4 tick
    const STEP = 1000 / TICK_HZ;
    let last = performance.now();
    let acc = 0;
    const perf = !!process.env.PERF_LOG;
    let worst = 0, sum = 0, n = 0, lastLog = last;
    this.loop = setInterval(() => {
      const now = performance.now();
      acc = Math.min(acc + (now - last), STEP * 4);
      last = now;
      while (acc >= STEP) {
        acc -= STEP;
        const t0 = perf ? performance.now() : 0;
        this.tick(1 / TICK_HZ);
        if (perf) { const d = performance.now() - t0; worst = Math.max(worst, d); sum += d; n++; }
      }
      if (perf && now - lastLog > 5000) {
        console.log(`[perf] ${this.code} tick avg ${(sum / Math.max(1, n)).toFixed(2)}ms worst ${worst.toFixed(2)}ms n=${n}`);
        worst = sum = n = 0; lastLog = now;
      }
    }, STEP / 2);
  }

  destroy() {
    clearTimeout(this.lineupTimer);
    clearTimeout(this.vacantTimer);
    this.vacantTimer = undefined;
    if (this.loop) clearInterval(this.loop);
    this.loop = undefined;
    if (this.voteTimer) clearTimeout(this.voteTimer);
    this.voteTimer = undefined;
    this.state = "ended";
    this.onEmpty();
  }

  private applyRoundMutators() {
    for (const p of this.players.values()) {
      const scale = this.teamStats[p.team].scale * (this.hasMutator("big_head") ? 1.2 : 1);
      if (p.colliderScale !== scale) this.rebuildCollider(p);
    }
  }

  private resetModeRound() {
    const state = this.modeEngine!.snapshot();
    this.zone = null;
    this.collapseUntil = 0;
    this.collapseWarned = false;
    for (const collider of this.collapsibles) collider.setEnabled(true);
    this.tr.resetRound();
    this.chaos.resetRound();
    this.leverMask = 0;
    for (const lever of this.leverCols) {
      for (const collider of lever.shut) collider.setEnabled(true);
      for (const collider of lever.open) collider.setEnabled(false);
    }
    this.broadcast({ t: "levers", mask: 0 });
    this.holders.clear();
    this.foamProj.length = 0;
    this.hazards.length = 0;
    this.decoys.length = 0;
    this.coins.length = 0;
    for (const p of this.players.values()) {
      this.releaseGrab(p, false);
      p.inQ.length = 0;
      p.hist.length = 0;
      p.hang = null;
      p.lastHit = null;
      p.weaponHits = 0;
      p.panUntil = 0;
      p.batAt = 0;
      p.carry = 0;
      p.deadUntil = state.eliminatedTeams.includes(p.team) ? Infinity : 0;
      p.body!.setEnabled(!this.isDead(p));
      if (!this.isDead(p)) this.spawn(p);
    }
    this.mechanics?.reset(this.modeEngine!.roundNumber);
    this.map.movers.forEach((m, i) => {
      const boat = this.mechanics?.boatPosition(i);
      if (!boat) return;
      const [x, y, z] = boat;
      this.moverBodies[i].setTranslation({ x, y, z }, true);
      this.moverBodies[i].setNextKinematicTranslation({ x, y, z });
    });
    this.applyRoundMutators();
  }

  private spawn(p: Player) {
    const [sx, sy, sz] = this.map.spawns[p.team];
    const slot = [...this.players.values()].filter(other => other.team === p.team).indexOf(p);
    if (this.practice && p.bot) p.input = { ...EMPTY_INPUT, by: Math.PI, yaw: Math.PI };
    const x = this.practice ? (p.bot ? PRACTICE_TARGETS[slot] ?? sx : 0) : sx + ((slot % 2) - 0.5) * 1.6;
    const z = this.practice ? sz : sz + (Math.floor(slot / 2) - 0.5) * 1.6;
    if (!p.body) {
      p.body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(x, sy, z).lockRotations().setLinearDamping(0).setAngularDamping(1).setCcdEnabled(true),
      );
      this.rebuildCollider(p);
    } else {
      p.body.setTranslation({ x, y: sy, z }, true);
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      p.body.lockRotations(true, true);
      p.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    }
    p.stamina = this.staminaMax(p);
    if (p.dazedUntil > 0) this.clearDaze(p, "end_respawn");
    else p.dazedUntil = 0;
    p.launchUntil = 0;
    p.dodgeUntil = 0;
    p.skillRush = undefined;
    p.shieldUsed = false;
    p.dmgLog = [];
    this.mechanics?.clearPlayer(p.id);
  }

  /** B03 — Mode-aware drowning handler called once by MechanicsEngine when submergeSec >= drownSec. */
  handleDrown(p: Player) {
    if (!p.body || this.isDead(p)) return;
    const t = p.body.translation();
    const survival = !!this.modeEngine?.survival;
    if (survival) {
      const slot = this.modeSlotById.get(p.id);
      if (slot !== undefined) this.onObjectiveEvent({ kind: "ring_out", id: p.id, round: this.modeEngine!.roundNumber, slot });
    }
    this.stats.ringOuts++;
    this.chaos.count(p, "ringOuts");
    const killer = p.lastHit && this.time - p.lastHit.t <= 3 ? this.players.get(p.lastHit.id) : undefined;
    this.emit("ringout", t, p.id, p.carry, killer?.id);
    // Drop carried objective/treasure IN PLACE so teammates or rivals can contest it
    this.mechanics?.dropBallBy(p);
    if (p.treasure != null) this.tr.drop(p);
    p.weaponHits = 0; p.panUntil = 0; p.batAt = 0; p.lastHit = null;
    this.chaos.disarm(p);
    this.holders.delete(p.id);
    p.carry = 0;
    this.releaseGrab(p, false);
    if (p.dazedUntil > 0) this.clearDaze(p, "end_ring_out");
    // Last Stand & Chaos Lab: round-locked elimination; Team Score & Heist Rush: 3s respawn at safe spawn
    p.deadUntil = survival ? Infinity : this.time + 3;
    p.body.setEnabled(false);
  }

  staminaMax(p: Player) { return derive(ANIMALS[p.animal]).staminaMax * this.teamStats[p.team].staminaMul * (passive(p.animal).staminaMax ?? 1); }

  private rebuildCollider(p: Player) {
    const st = this.teamStats[p.team];
    const s = st.scale * (this.hasMutator("big_head") ? 1.2 : 1);
    if (p.collider) this.world.removeCollider(p.collider, true);
    p.massBurdened = p.treasure != null;
    const mass = derive(ANIMALS[p.animal]).massKg * st.massMul * (passive(p.animal).massMul ?? 1) * (p.massBurdened ? CARRIER_MASS : 1);
    // Rapier resolves contact impulses, Coulomb friction and penetration correction.
    p.collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(HH * s, R * s).setMass(mass)
        .setRestitution(0.16).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setFriction(this.iceFriction ? ICE_FRICTION : PLAYER_FRICTION).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
      p.body!,
    );
    p.colliderScale = s;
  }

  private syncCarrierMass(p: Player) {
    const burdened = p.treasure != null;
    if (!p.collider || !p.body || burdened === p.massBurdened) return;
    p.collider.setMass(p.collider.mass() * (burdened ? CARRIER_MASS : 1 / CARRIER_MASS));
    p.body.recomputeMassPropertiesFromColliders();
    p.massBurdened = burdened;
  }

  /** Vật chạy theo lịch (cẩu, tàu, xe…): chạm thân = bị hất theo chiều chạy + choáng. Nhảy qua được nếu vật thấp. */
  private sweepHitAt = new Map<string, number>();
  /** Sàn di động đi tiếp 1 bước + cần gạt: nhấn E gần cần (hồi 1.5s) để đảo trạng thái */
  private updateMovers(dt: number) {
    // chở người đứng trên sàn (cùng công thức với client predictStep.ride)
    for (const [i, m] of this.map.movers.entries()) {
      if (this.mechanics?.isBoat(i)) continue;
      const p0 = moverPos(m, this.time), p1 = moverPos(m, this.time + dt);
      const top = p0[1] + m.size[1] / 2;
      for (const pl of this.players.values()) {
        if (!pl.body || this.isDead(pl)) continue;
        const t = pl.body.translation(), feet = t.y - 0.95 * pl.colliderScale;
        if (Math.abs(t.x - p0[0]) > m.size[0] / 2 || Math.abs(t.z - p0[2]) > m.size[2] / 2 || Math.abs(feet - top) > 0.35 || pl.body.linvel().y > 1) continue;
        pl.body.setTranslation({ x: t.x + p1[0] - p0[0], y: t.y + p1[1] - p0[1], z: t.z + p1[2] - p0[2] }, true);
      }
    }
    this.map.movers.forEach((m, i) => {
      const body = this.moverBodies[i], boat = this.mechanics?.boatPosition(i);
      const [x, y, z] = boat ?? moverPos(m, this.time + dt);
      if (boat) {
        const old = body.translation();
        for (const loot of this.tr.list) {
          if (loot.state !== "ground" || loot.vel || !onMechanicSurface({ x: loot.p[0], y: loot.p[1] - 0.4, z: loot.p[2] }, { pos: [old.x, old.y, old.z], size: m.size })) continue;
          loot.p = [loot.p[0] + x - old.x, loot.p[1] + y - old.y, loot.p[2] + z - old.z];
        }
      }
      body.setNextKinematicTranslation({ x, y, z });
    });
    if (!this.map.levers.length) return;
    if (this.time >= this.leverCd) {
      for (const p of this.players.values()) {
        const was = this.leverHeld.has(p.id);
        if (p.input.interact) this.leverHeld.add(p.id); else this.leverHeld.delete(p.id);
        if (this.isDead(p) || !p.body || !p.input.interact || was) continue;
        const t = p.body.translation();
        const i = this.map.levers.findIndex((lv) => Math.hypot(lv.pos[0] - t.x, lv.pos[2] - t.z) < LEVER_RANGE && Math.abs(lv.pos[1] - t.y) < 3);
        if (i < 0) continue;
        const k = this.map.levers[i].link ?? i;
        this.leverMask ^= 1 << k;
        const on = !!((this.leverMask >> k) & 1);
        this.leverCols[k].shut.forEach((c) => c.setEnabled(!on));
        this.leverCols[k].open.forEach((c) => c.setEnabled(on));
        this.leverCd = this.time + 1.5;
        this.broadcast({ t: "levers", mask: this.leverMask });
        this.emit("hit", t, p.id, 300);
        break;
      }
    }
    if (Math.floor(this.time * 60) % 120 === 0) this.broadcast({ t: "levers", mask: this.leverMask }); // gửi lại định kỳ cho người mới vào
  }

  projectileWallHit(origin: Vec3, delta: Vec3, radius: number, includeMotion: boolean): SweptHit | null {
    let best: SweptHit | null = null;
    for (const { collider, half, center, moves } of this.projectileBoxes) {
      if (!collider.isEnabled()) continue;
      const from = center ?? collider.translation();
      const next = moves && includeMotion ? collider.parent()?.nextTranslation() : undefined;
      const relative = next
        ? { x: delta.x + from.x - next.x, y: delta.y + from.y - next.y, z: delta.z + from.z - next.z }
        : delta;
      const hit = rayVsExpandedAABBHit(origin, relative, from, half, radius);
      if (hit && (!best || hit.t < best.t)) best = hit;
    }
    return best;
  }

  projectileWallTime(origin: Vec3, delta: Vec3, radius: number, includeMotion: boolean) {
    return this.projectileWallHit(origin, delta, radius, includeMotion)?.t ?? Infinity;
  }

  /** Súng xốp: nhặt, bắn (chuột trái), đạn bay có trọng lực nhẹ; trúng đầu → choáng 0.5s + rơi kho, trúng thân → đẩy lùi */
  private updateFoam(dt: number) {
    // Trường Bắn Xốp: luôn có súng, thùng súng hồi lại mỗi 30s khi không còn súng nào trên sân
    if (this.map.id === "foam_range" && !this.guns.length && !this.holders.size && this.time >= this.foamRespawn) {
      this.foamRespawn = this.time + 30;
      this.map.dropPoints.slice(0, FOAM.maxGuns).forEach((p) => this.guns.push({ x: p[0], y: p[1] + 0.9, z: p[2], ammo: FOAM.ammo }));
    }
    if (!this.guns.length && !this.foamProj.length && !this.holders.size) {
      if (this.foamActive) {
        this.broadcast({t: "foam", guns: [], proj: [], held: []});
        this.foamActive = false;
        this.foamSig = "";
      }
      return;
    }
    this.foamActive = true;
    const live = [...this.players.values()].filter((p) => p.body && !this.isDead(p));
    for (const p of live) {
      const h = this.holders.get(p.id), t = p.body!.translation();
      if (h) {
        h.cd -= dt;
        // choáng / hết hạn / hết đạn → rơi súng (còn đạn thì người khác nhặt tiếp)
        if (this.isDazed(p) || this.time >= h.until || h.ammo <= 0) {
          this.holders.delete(p.id);
          if (!this.practice && h.ammo > 0 && this.time < h.until) this.guns.push({ x: t.x, y: t.y, z: t.z, ammo: h.ammo });
        } else {
          const fire = p.input.punch && !this.foamHeld.has(p.id);
          if (fire && h.cd <= 0) {
            h.cd = FOAM.cooldown; h.ammo--;
            const yaw = p.input.yaw, dx = Math.sin(yaw), dz = Math.cos(yaw);
            const origin = { x: t.x, y: t.y + 0.6, z: t.z };
            const muzzle = { x: dx * 0.7, y: 0, z: dz * 0.7 };
            if (this.projectileWallTime(origin, muzzle, FOAM_RADIUS, false) > 1) {
              this.foamProj.push({ x: origin.x + muzzle.x, y: origin.y, z: origin.z + muzzle.z, vx: dx * FOAM.speed, vy: 0, vz: dz * FOAM.speed, owner: p.id, life: FOAM.rangeSec });
            }
            this.emit("hit", t, p.id, 120);
          }
        }
      } else if (p.treasure == null && !this.isDazed(p) && !this.chaos.weapon(p)) {
        const gi = this.guns.findIndex((g) => Math.hypot(g.x - t.x, g.z - t.z) < FOAM.pickupRadius && Math.abs(g.y - t.y) < 2.5);
        if (gi >= 0) { this.holders.set(p.id, { ammo: this.guns[gi].ammo, until: this.time + FOAM.holdSec, cd: 0.2 }); this.guns.splice(gi, 1); }
      }
      if (p.input.punch) this.foamHeld.add(p.id); else this.foamHeld.delete(p.id);
    }
    // đạn
    for (let i = this.foamProj.length - 1; i >= 0; i--) {
      const b = this.foamProj[i];
      b.life -= dt; b.vy -= FOAM.gravity * dt;
      if (b.life <= 0) { this.foamProj.splice(i, 1); continue; }
      const delta = { x: b.vx * dt, y: b.vy * dt, z: b.vz * dt };
      let fraction = this.projectileWallTime(b, delta, FOAM_RADIUS, true);
      const by = this.players.get(b.owner);
      let target: Player | undefined;
      for (const p of live) {
        if (p.id === b.owner || (by && this.allied(by, p)) || !p.collider?.isEnabled()) continue;
        const hit = p.collider.castShape(STATIC_VELOCITY, FOAM_SHAPE, b, IDENTITY_ROTATION, delta, 0, Math.min(1, fraction), true);
        if (!hit || hit.time_of_impact >= fraction) continue;
        fraction = hit.time_of_impact;
        target = p;
      }
      if (target) {
        const t = target.body!.translation();
        const len = Math.hypot(b.vx, b.vz) || 1;
        const dir = { x: b.vx / len, z: b.vz / len };
        if (b.y + delta.y * fraction > t.y + 0.3 * target.colliderScale) {
          if (by) this.daze(target, by, FOAM.headStun);
          this.emit("hit", t, target.id, 400, by?.id, undefined, Math.atan2(dir.x, dir.z));
        } else if (by) {
          this.hit(by, target, dir, FOAM.bodyImpulse * target.body!.mass(), 0.3);
          this.daze(target, by, FOAM.bodyStun);
        }
      }
      if (fraction <= 1) this.foamProj.splice(i, 1);
      else { b.x += delta.x; b.y += delta.y; b.z += delta.z; }
    }
    // gửi trạng thái 20Hz (3 tick/lần) + 1 lần rỗng cuối để client dọn
    if (++this.foamTick % 3 === 0) {
      const msg = { t: "foam" as const, guns: this.guns.map((g) => [g.x, g.y, g.z] as [number, number, number]), proj: this.foamProj.map((b) => [b.x, b.y, b.z] as [number, number, number]), held: [...this.holders].map(([id, h]) => ({ id, ammo: h.ammo })) };
      // N7: không có đạn bay và (súng, người cầm) không đổi so với lần gửi trước → bỏ qua
      const sig = msg.proj.length ? "" : JSON.stringify([msg.guns, msg.held]);
      if (!sig || sig !== this.foamSig) this.broadcast(msg);
      this.foamSig = sig;
    }
  }

  dropFoam(p: Player) {
    const held = this.holders.get(p.id);
    if (!held) return;
    this.holders.delete(p.id);
    if (!this.practice && held.ammo > 0 && this.time < held.until) this.guns.push({ ...this.pos(p), ammo: held.ammo });
  }

  private updateSweepers() {
    const list = this.map.sweepers;
    if (!list.length) return;
    for (const p of this.players.values()) {
      if (this.isDead(p) || !p.body || this.time < (this.sweepHitAt.get(p.id) ?? 0)) continue;
      const t = p.body.translation();
      const hh = 0.95 * p.colliderScale;
      for (const s of list) {
        const [cx, cz] = sweeperPos(s, this.time);
        if (Math.abs(t.x - cx) > s.size[0] / 2 + 0.45 || Math.abs(t.z - cz) > s.size[2] / 2 + 0.45) continue;
        if (t.y - hh > s.y + s.size[1] * 0.85 || t.y + hh < s.y) continue;
        const [dx, dz] = sweeperDir(s, this.time);
        const v = p.body.linvel();
        p.body.setLinvel({ x: v.x + dx * 11, y: Math.max(v.y, 0) + 5, z: v.z + dz * 11 }, true);
        this.emit("hit", t, p.id, 600);
        this.sweepHitAt.set(p.id, this.time + 1.5);
        this.daze(p, undefined, PHYS.sweeperDaze);
        break;
      }
    }
  }

  // ---------- Vòng lặp ----------
  private tick(dt: number) {
    if (this.state !== "playing") return;
    // Đóng băng hoàn toàn trận đấu khi đang mở bảng Chọn Lõi (không tính vào thời gian chơi)
    if (this.aug) {
      this.aug.remSec -= dt;
      if (this.aug.remSec <= 0) this.closeAugVote();
      this.snapAcc += dt;
      if (this.snapAcc >= 1 / SNAPSHOT_HZ) { this.snapAcc = 0; this.sendSnapshot(); }
      return;
    }
    this.time += dt;
    const engine = this.modeEngine;
    if (engine?.currentPhase === "round_end") {
      const oldRound = engine.roundNumber;
      engine.step(dt);
      if (engine.roundNumber !== oldRound) this.resetModeRound();
      this.snapAcc += dt;
      if (this.snapAcc >= 1 / SNAPSHOT_HZ) { this.snapAcc = 0; this.sendSnapshot(); }
      return;
    }
    this.mechanics?.advance();
    const g = this.time < this.flipUntil ? 5 : PHYS.gravity * this.mapStats.gravityMul * (this.map.gravityMul ?? 1) * (this.activeEvents.has("low_grav") ? 0.45 : 1);
    this.world.gravity = { x: 0, y: g * (this.hasMutator("low_gravity") ? 0.55 : 1), z: 0 };

    for (const p of this.players.values()) {
      if (p.byteAgent) {
        p.input = byteThink(this, p);
        p.edge = { jump: p.input.jump && !p.prev.jump, punch: p.input.punch && !p.prev.punch, grab: p.input.grab && !p.prev.grab, dive: p.input.dive && !p.prev.dive, skill: !!p.input.skill && !p.prev.skill };
      } else if (!p.bot) this.nextInput(p);
      else if (p.bot && !this.practice) { p.input = botThink(this, p); p.edge = { jump: p.input.jump && !p.prev.jump, punch: p.input.punch && !p.prev.punch, grab: p.input.grab && !p.prev.grab, dive: p.input.dive && !p.prev.dive, skill: !!p.input.skill && !p.prev.skill }; }
      if (!this.isDead(p) && !this.mechanics?.knockedOut(p.id)) this.mechanics?.interact(p);
      this.updatePlayer(p, dt);
      p.prev = { ...p.input };
      p.edge = { jump: false, punch: false, grab: false, dive: false, skill: false };
    }
    for (const p of this.players.values()) { // chặn vận tốc bất thường (cộng dồn xung lực): lên tối đa 32 m/s, tổng 45 m/s
      if (!p.body) continue;
      const v = p.body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
      if (v.y > 32 || sp > 45) { const k = Math.min(1, 45 / (sp || 1)); p.body.setLinvel({ x: v.x * k, y: Math.min(v.y * k, 32), z: v.z * k }, true); }
    }
    this.updateMovers(dt);
    this.updateFoam(dt);
    this.updateSweepers();
    this.updateGrabs(dt);
    if (this.practice) this.practicePickup();
    else this.updateEvents(dt);
    this.updateAugmentMechanics(dt);
    const icy = !!this.mapStats.slippery || this.activeEvents.has("ice_floor") || this.hasMutator("slippery_floor");
    for (const p of this.players.values()) {
      this.syncCarrierMass(p);
      if (this.mechanics || icy !== this.iceFriction) p.collider?.setFriction((icy ? ICE_FRICTION : PLAYER_FRICTION) * (this.mechanics?.traction(p) ?? 1));
    }
    this.iceFriction = icy;
    this.mechanics?.beforePhysics(dt);
    this.world.step();
    this.chaos.update(dt);
    for (const q of this.players.values()) { // lịch sử tư thế cho lag compensation
      if (!q.body) continue;
      const tr = q.body.translation();
      q.hist.push({ t: this.time, x: tr.x, y: tr.y, z: tr.z, s: q.colliderScale });
      while (q.hist.length > 2 && q.hist[0].t < this.time - POSE_HISTORY_SEC) q.hist.shift();
    }
    if (!this.practice && !engine) this.updateEconomy(dt);
    if (!this.practice && (!engine || this.gameMode === "heist_rush")) this.tr.update(dt);
    this.mechanics?.afterPhysics();
    if (this.state !== "playing") return;
    if (!this.practice && !engine) { this.updateBounty(); this.updateVotes(); }
    if (engine) {
      engine.step(dt);
      const state = engine.snapshot();
      if (state.winner !== undefined) {
        const winnerId = this.teamFormat === "ffa" ? this.modeSlots[state.winner]?.id : undefined;
        this.end(winnerId ? this.players.get(winnerId)?.team ?? -1 : state.winner, winnerId);
        return;
      }
    }

    if (!this.practice && !engine && ECON.ambientCoins && this.time >= this.nextCoinWave) {
      this.spawnCoinWave();
      this.nextCoinWave += ECON.coinWaveEverySec;
    }
    if (this.time >= this.durationSec) this.timeUp();
    this.crowd.tick();

    this.snapAcc += dt;
    if (this.snapAcc >= 1 / SNAPSHOT_HZ) {
      this.snapAcc = 0;
      this.sendSnapshot();
    }
  }

  isDazed(p: Player) { return this.time < p.dazedUntil; }
  isDead(p: Player) { return this.time < p.deadUntil; }
  pos(p: Player) { return p.body!.translation(); }

  treasureGround(x: number, z: number, maxTop = Infinity) {
    if (!this.mechanics) return groundY(this.map, x, z);
    const map = this.mechanics?.supportMap() ?? this.map;
    let top = groundY(map, x, z, maxTop);
    if (this.mechanics) for (const [i, mover] of map.movers.entries()) {
      if (!this.mechanics.isBoat(i)) continue;
      const at = this.moverBodies[i].translation();
      const y = at.y + mover.size[1] / 2;
      if (y <= maxTop && Math.abs(x - at.x) <= mover.size[0] / 2 && Math.abs(z - at.z) <= mover.size[2] / 2) top = Math.max(top ?? -Infinity, y);
    }
    return top;
  }

  private boatVelocity(p: Player, dt: number): [number, number] {
    if (!this.mechanics || p.body!.linvel().y > 1) return [0, 0];
    const at = this.pos(p);
    const feet = { ...at, y: at.y - 0.95 * p.colliderScale };
    for (const [i, mover] of this.map.movers.entries()) {
      const next = this.mechanics.boatPosition(i);
      if (!next) continue;
      const old = this.moverBodies[i].translation();
      if (onMechanicSurface(feet, { pos: [old.x, old.y, old.z], size: mover.size })) {
        return [(next[0] - old.x) / dt, (next[2] - old.z) / dt];
      }
    }
    return [0, 0];
  }

  grounded(p: Player) {
    const t = p.body!.translation();
    const ray = new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRay(ray, (HH + R) * p.colliderScale + 0.15, true, undefined, undefined, undefined, p.body);
    return !!hit;
  }

  private updatePlayer(p: Player, dt: number) {
    const body = p.body!;
    const a = ANIMALS[p.animal];
    const d = derive(a);
    const st = this.teamStats[p.team];
    const t = body.translation();
    const inp = p.input;

    // Đã rơi khỏi map và đang chờ hồi sinh
    if (p.deadUntil > 0) {
      if (this.time >= p.deadUntil) {
        p.deadUntil = 0;
        body.setEnabled(true);
        this.spawn(p);
      }
      return;
    }
    // Ring-out
    if (t.y < PHYS.ringOutY) {
      const slot = this.modeSlotById.get(p.id);
      if (slot !== undefined) this.onObjectiveEvent({ kind: "ring_out", id: p.id, round: this.modeEngine!.roundNumber, slot });
      this.stats.ringOuts++;
      this.chaos.count(p, "ringOuts");
      const killer = p.lastHit && this.time - p.lastHit.t <= 3 ? this.players.get(p.lastHit.id) : undefined;
      if (!killer && p.bot) this.stats.selfFalls++; // bot tự rơi (không bị đẩy)
      this.emit("ringout", t, p.id, p.carry, killer?.id);
      const bountyOut = killer && killer.team !== p.team && this.bountyIds.has(p.id) && p.treasure != null && this.time >= (this.bountyCd.get(p.id) ?? 0);
      if (p.treasure != null) this.tr.lost(p);
      if (bountyOut && killer) this.bountyKill(p, killer, p.safe ? [p.safe[0], p.safe[1] + 0.3, p.safe[2]] : [this.pos(killer).x, this.pos(killer).y, this.pos(killer).z]);
      p.weaponHits = 0; p.panUntil = 0; p.batAt = 0; p.lastHit = null; // vũ khí không mang sang mạng sau
      this.chaos.disarm(p);
      this.holders.delete(p.id); // rơi khỏi map → bỏ súng xốp để súng có thể hồi lại
      p.carry = 0;
      this.releaseGrab(p, false);
      if (p.dazedUntil > 0) this.clearDaze(p, "end_ring_out");
      p.deadUntil = this.time + PHYS.ringOutRespawn * st.respawnMul * (passive(p.animal).respawnMul ?? 1);
      if (this.modeEngine?.survival) p.deadUntil = Infinity;
      body.setEnabled(false);
      return;
    }
    if (this.mechanics?.knockedOut(p.id)) return;
    // Hồi từ daze
    if (p.dazedUntil > 0 && this.time >= p.dazedUntil) {
      this.clearDaze(p, "end_expired", undefined, true);
      if (st.dazeCounter) {
        p.stunImmuneUntil = Math.max(p.stunImmuneUntil, this.time + 2.5);
        p.skillBuffUntil = Math.max(p.skillBuffUntil, this.time + 2.5);
        p.skillSpeedMul = Math.max(p.skillSpeedMul, 1.2);
      }
    }
    if (this.time < p.floatUntil) {
      const fv = body.linvel();
      body.setLinvel({ x: fv.x, y: Math.max(fv.y, 2.5), z: fv.z }, true);
    }
    body.setLinearDamping(this.isDazed(p) && !this.chaos.isCannonball(p) ? 1.5 : 0);
    if (p.grabbedBy && p.animal === "teddy" && !this.isDazed(p) && p.edge.skill && this.time >= p.skillCdUntil) {
      this.castAnimalSkill(p, t, {x: Math.sin(inp.yaw), z: Math.cos(inp.yaw)});
      return;
    }
    if (this.isDazed(p) || p.grabbedBy) {
      if (p.hang) { p.hang = null; p.hangCd = this.time + LEDGE.cooldown; } // bị choáng / bị người khác chộp kéo → rơi
      p.stamina = Math.min(this.staminaMax(p), p.stamina + STAMINA.regen * st.staminaRegenMul * (passive(p.animal).staminaRegen ?? 1) * dt);
      return;
    }

    // ---- Di chuyển ----
    const grounded = this.grounded(p) && body.linvel().y < 3;
    if (grounded) p.safe = [t.x, t.y, t.z]; // đang bật lên nhanh thì chưa tính là đứng đất (chặn nhảy đôi ngay tick đầu)
    if (grounded) p.groundedAt = this.time;
    if (grounded) p.jumpsUsed = 0;
    // ---- Leo bám mép (V4 §3.5) ----
    {
      const fx = Math.sin(inp.yaw), fz = Math.cos(inp.yaw);
      if (p.hang) {
        const h = p.hang;
        if (!inp.grab || this.time > h.until || p.treasure != null || p.stamina <= 0) { p.hang = null; p.hangCd = this.time + LEDGE.cooldown; }
        else if (p.edge.jump) { // leo lên mặt bục
          const c = ledgeClimbPos(h, p.colliderScale);
          body.setTranslation({ x: c[0], y: c[1], z: c[2] }, true);
          body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          p.hang = null; p.hangCd = this.time + LEDGE.cooldown; p.groundedAt = this.time; p.jumpBufUntil = 0; p.jumpsUsed = 0;
          p.edge.jump = false; // cú nhấn nhảy đã dùng để leo, không nhảy thêm trong cùng tick (nguyên nhân lệch 0.6 m)
          this.emit("jump", this.pos(p), p.id); p.mst.climbs++;
        } else {
          p.stamina -= (LEDGE.staminaPerSec / st.ledgeMul) * dt;
          body.setTranslation({ x: h.x, y: h.y, z: h.z }, true);
          body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          p.punchCd -= dt;
          return;
        }
      } else if (!grounded && inp.grab && this.time >= p.hangCd && p.treasure == null && !p.grabTarget && v0y(body) < 1.5) {
        const h = this.findLedge(p, t, fx, fz);
        if (h) { p.hang = { ...h, until: this.time + LEDGE.hangSec * st.ledgeMul }; body.setTranslation({ x: h.x, y: h.y, z: h.z }, true); body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.edge.grab = false; return; }
      }
    }
    const running = inp.run && p.stamina > 5 && (inp.mx || inp.mz);
    if (running) p.stamina -= STAMINA.run * dt;
    else if (!p.grabTarget) p.stamina = Math.min(this.staminaMax(p), p.stamina + STAMINA.regen * st.staminaRegenMul * (passive(p.animal).staminaRegen ?? 1) * dt);
    const herd = st.herd && this.teammateNear(p, t, 49) ? 1.18 : 1;
    const burden = this.tr.burdenOf(p);
    const skillMul = this.time < p.skillBuffUntil ? p.skillSpeedMul : 1;
    const turboMul = this.activeEvents.has("turbo_rush") ? 1.65 : 1;
    const speed = moveSpeed(p.animal, st, p.carry, !!running, herd, burden) * skillMul * turboMul
      * (this.chaos.bombTime(p) !== undefined ? BOMB_SPEED_MUL : 1);
    const v = body.linvel();
    const ze = this.map.zones.length ? zoneEffect(this.map.zones, t.x, t.y - 0.95 * p.colliderScale, t.z) : null; // băng chuyền / sông / bệ nhảy / ống gió
    const turbo = this.hasMutator("turbo_speed") ? 1.3 : 1;
    const [boatVx, boatVz] = this.mechanics && grounded ? this.boatVelocity(p, dt) : [0, 0];
    const env = this.mechanics?.playerEnv(p, true);
    const windVx = env?.windVel[0] ?? 0, windVz = env?.windVel[1] ?? 0;
    let tvx = inp.mx * speed * turbo + (ze ? ze.px : 0) + boatVx + windVx;
    let tvz = inp.mz * speed * turbo + (ze ? ze.pz : 0) + boatVz + windVz;
    if (p.skillRush && this.time >= p.skillRush.until) p.skillRush = undefined;
    const diving = this.time < p.diveUntil || !!p.skillRush;
    if (diving) { tvx = v.x; tvz = v.z; }
    let vy = v.y;
    if (ze) {
      if (ze.pad > 0 && vy < ze.pad * 0.6) { vy = ze.pad; this.emit("jump", t, p.id); }
      if (ze.lift !== null) vy += (ze.lift - vy) * Math.min(1, dt * 6);
    }
    const hasInput = Math.abs(inp.mx) + Math.abs(inp.mz) > 0.01;
    const hasWind = Math.abs(windVx) + Math.abs(windVz) > 0.05;
    const slippery = !!this.mapStats.slippery || this.activeEvents.has("ice_floor") || this.hasMutator("slippery_floor");
    const launched = (this.chaos.isCannonball(p) || this.time < (p.launchUntil ?? 0)) && (!grounded || v.y > 0.1);
    const [nvx, nvz] = diving || launched ? [v.x, v.z] : stepHorizontalVel(v.x, v.z, tvx, tvz, hasInput || hasWind, grounded, slippery, dt, env?.tractionMul);
    body.setLinvel({ x: nvx, y: vy, z: nvz }, true);
    const by = inp.by ?? inp.yaw; // thân quay theo hướng chạy, còn đòn đánh dùng inp.yaw (hướng ngắm)
    body.setRotation({ x: 0, y: Math.sin(by / 2), z: 0, w: Math.cos(by / 2) }, true);
    const fwd = { x: Math.sin(inp.yaw), z: Math.cos(inp.yaw) };
    const bodyFwd = { x: Math.sin(by), z: Math.cos(by) }; // hướng thú đang nhìn (dùng cho vồ/húc/lặn để quay camera sau không bị lao ngược)

    // ---- Nhảy (Thỏ nhảy đôi) ----
    if (p.edge.jump) p.jumpBufUntil = this.time + JUMP_BUFFER; // nhớ cú nhấn nhảy ngay trước khi chạm đất
    if (this.time < p.jumpBufUntil) {
      const maxJumps = p.animal === "rabbit" ? 2 : 1;
      const gj = grounded || this.time - p.groundedAt < COYOTE; // coyote time: vừa rời mép vẫn nhảy như đang đứng
      if (gj || p.jumpsUsed < maxJumps) {
        if (!gj && p.jumpsUsed === 0) p.jumpsUsed = 1;
        p.jumpsUsed++;
        p.jumpBufUntil = 0; p.groundedAt = -9;
        const jv = jumpVelocity(p.animal, st.jumpMul, this.tr.burdenOf(p));
        body.setLinvel({ x: body.linvel().x, y: jv, z: body.linvel().z }, true);
        this.emit("jump", t, p.id);
      }
    }

    // ---- Đấm ----
    p.punchCd -= dt;
    const throwing = p.edge.punch && p.grabTarget !== null;
    if (throwing) this.releaseGrab(p, true);
    if (!throwing && p.edge.punch && p.punchCd <= 0 && p.treasure == null && !this.holders.has(p.id)) {
      p.punchCd = PHYS.punchCooldown * st.punchCdMul;
      p.punchAnimUntil = this.time + 0.2;
      const bombTarget = this.chaos.bombTime(p) !== undefined ? this.findInFront(p, fwd, PHYS.punchRange * p.colliderScale, true) : null;
      if (bombTarget && this.chaos.passBomb(p, bombTarget)) return;
      if (this.chaos.attack(p)) { p.invisUntil = 0; return; }
      const still = Math.abs(inp.mx) + Math.abs(inp.mz) < 0.1;
      const kbEv = this.activeEvents.has("mega_knockback") ? 2.0 : 1;
      let mul = st.knockbackMul * kbEv * (p.animal === "bear" && still ? 1.1 : 1);
      if (p.weaponHits > 0 && p.weaponKind === "balloon") { // bóng nước: ném vòng cung, nổ choáng vùng 2m
        p.weaponHits--; p.invisUntil = 0;
        const W = WEAPONS.balloon;
        this.splashes.push({ at: this.time + W.flightSec, x: t.x + fwd.x * W.range, y: t.y - 0.9 * p.colliderScale, z: t.z + fwd.z * W.range, team: p.team, by: p.id });
        this.emit("throw", t, p.id, undefined, undefined, "balloon", inp.yaw);
        return;
      }
      let upMul = 1;
      let bonusDaze = 0;
      let swingWk: WeaponKind | undefined;
      if (p.weaponHits > 0) { // vũ khí cận chiến từ thùng (Party Animals style)
        const wk = p.weaponKind;
        swingWk = wk;
        p.weaponHits--; // mỗi lần vung đều mất một lượt, kể cả khi hụt
        mul *= st.weaponMul;
        if (wk === "bat") {
          mul *= WEAPONS.bat.mul;
          p.batAt = this.time + WEAPONS.bat.windup; p.batMul = mul; p.punchCd += WEAPONS.bat.windup; p.punchAnimUntil = p.batAt + 0.25; p.invisUntil = 0; return;
        } else if (wk === "hammer") {
          mul *= WEAPONS.hammer.mul;
          p.batAt = this.time + WEAPONS.hammer.windup; p.batMul = mul; p.punchCd += WEAPONS.hammer.windup; p.punchAnimUntil = p.batAt + 0.3; p.invisUntil = 0; return;
        } else if (wk === "shovel") {
          mul *= WEAPONS.shovel.mul; upMul = WEAPONS.shovel.upPop;
        } else if (wk === "lollipop") {
          mul *= WEAPONS.lollipop.mul; p.punchCd = WEAPONS.lollipop.cd * st.punchCdMul;
        } else if (wk === "plunger") {
          mul *= WEAPONS.plunger.mul; bonusDaze = WEAPONS.plunger.bonusDaze;
        } else {
          mul *= WEAPONS.fish.mul;
        }
      }
      p.invisUntil = 0; // đấm thì lộ (Bóng Đêm)
      if (swingWk) this.emit("swing", [t.x + fwd.x * 0.95, t.y + 0.1, t.z + fwd.z * 0.95], p.id, undefined, undefined, swingWk, inp.yaw);
      this.resolvePunch(p, fwd, mul, grounded, upMul, bonusDaze, swingWk);
    }
    if (p.batAt > 0 && this.time >= p.batAt) {
      p.batAt = 0;
      const bFwd = { x: Math.sin(inp.yaw), z: Math.cos(inp.yaw) };
      const wk = p.weaponKind;
      this.emit("swing", [t.x + bFwd.x * 1.15, t.y + 0.1, t.z + bFwd.z * 1.15], p.id, undefined, undefined, wk, inp.yaw);
      this.resolvePunch(p, bFwd, p.batMul, grounded, wk === "hammer" ? 1.45 : 1, wk === "hammer" ? 260 : 0, wk);
    }

    // ---- Lặn (dive) ----
    p.diveCd -= dt;
    if (p.skillRush) {
      this.skillContact(p, t, p.skillRush);
      if (this.isDazed(p)) return;
    }
    if (p.edge.dive && !p.skillRush && !(p.edge.skill && this.time >= p.skillCdUntil) && p.diveCd <= 0 && p.stamina > 10) {
      p.diveCd = PHYS.diveCooldown * st.diveCdMul;
      p.diveUntil = this.time + 0.5;
      p.diveHit.clear();
      p.stamina -= 10;
      const sp = 10 * PHYS.diveImpulseMul * st.diveMul * (p.animal === "pig" ? 1.3 : 1);
      body.setLinvel({ x: bodyFwd.x * sp, y: 3, z: bodyFwd.z * sp }, true);
    }
    if (this.time < p.diveUntil) {
      for (const o of this.players.values()) {
        if (o === p || this.allied(o, p) || p.diveHit.has(o.id) || !o.body?.isEnabled()) continue;
        if (dist2(this.pos(o), t) < (1.3 * p.colliderScale) ** 2 && Math.abs(this.pos(o).y - t.y) < 1.5) {
          p.diveHit.add(o.id);
          if (!this.hit(p, o, bodyFwd, PHYS.punchImpulse * 0.9 * st.knockbackMul, 0.8)) continue;
          const dd = p.animal === "bull" ? 0.8 : passive(p.animal).diveDaze;
          if (dd) this.daze(o, p, dd);
        }
      }
    }

    // ---- Tóm / ném ----
    if (p.edge.grab && p.treasure != null) this.tr.pass(p); // ôm rương: chuột phải = chuyền cho đồng đội
    else if (p.edge.grab && !p.grabTarget) {
      const target = this.findInFront(p, fwd, PHYS.grabRange * p.colliderScale);
      if (target && !target.grabbedBy && !target.grabTarget) {
        if (target.treasure != null && !this.allied(target, p)) this.tr.drop(target, t);
        p.grabTarget = target.id;
        p.grabStart = this.time;
        target.grabbedBy = p.id;
        this.stats.grabs++;
        target.stealProgress = 0;
      }
    }
    if (!inp.grab && p.prev.grab && p.grabTarget) this.releaseGrab(p, true);

    // ---- Kỹ năng chủ động đặc trưng của thú (F) — luôn hướng theo thân thú đang nhìn (bodyFwd) ----
    if (p.edge.skill && this.time >= p.skillCdUntil) {
      this.castAnimalSkill(p, t, bodyFwd);
    }

    // ---- Tương tác két ----
    this.updateVaultInteraction(p, dt);
  }

  /** Kích hoạt kỹ năng đặc trưng của thú (có hồi chiêu, gửi đồng bộ skillCd về client) */
  private castAnimalSkill(p: Player, t: Vec3, fwd: { x: number; z: number }) {
    const sk = ANIMAL_SKILLS[p.animal];
    if (!sk) return;
    const cd = +(sk.cd * this.teamStats[p.team].skillCdMul * this.mapStats.mapSkillCdMul).toFixed(2);
    p.skillCdUntil = this.time + cd;
    if (!p.bot) p.send({ t: "skillCd", readyAt: p.skillCdUntil, cd });
    if (p.animal === "zebra") {
      const length = Math.hypot(p.input.mx, p.input.mz);
      if (length > 0.15) fwd = { x: p.input.mx / length, z: p.input.mz / length };
    }
    this.broadcast({ t: "skillFx", id: p.id, animal: p.animal, at: [t.x, t.y, t.z], dir: [fwd.x, fwd.z] });
    const body = p.body!;
    const nearby = (radius: number) => [...this.players.values()].filter(a =>
      a !== p && a.body?.isEnabled() && !this.isDead(a) && this.allied(a, p) &&
      Math.abs(this.pos(a).y - t.y) < 2.6 && dist2(this.pos(a), t) <= radius ** 2);
    const protect = (a: Player) => {
      if (p.animal === "teddy" && a.grabbedBy) this.releaseGrab(a, false);
      a.stunImmuneUntil = Math.max(a.stunImmuneUntil, this.time + sk.dur!);
      if (a !== p) this.emit("shield", this.pos(a), a.id);
    };
    const haste = (a: Player) => {
      if (a.skillBuffUntil > this.time && (a.skillSpeedMul > sk.speedMul! || a.skillBuffUntil > this.time + sk.dur!)) return;
      a.skillBuffUntil = this.time + sk.dur!;
      a.skillSpeedMul = sk.speedMul!;
    };
    if (sk.stamina) p.stamina = Math.min(this.staminaMax(p), p.stamina + sk.stamina);
    if (sk.speedMul) haste(p);
    if (sk.kind === "stealth") {
      p.invisUntil = Math.max(p.invisUntil, this.time + sk.dur!);
      if (p.animal === "raccoon") {
        this.decoys.push({ id: "smoke-" + p.id, src: p, facing: Math.atan2(fwd.x, fwd.z), x: t.x, y: t.y, z: t.z, until: this.time + 2.2 });
      }
    }
    if (sk.kind === "shield" || p.animal === "rhino") protect(p);
    if (p.animal === "koala") {
      // Brake horizontal motion only. Gravity, hazards and existing stuns still apply.
      body.setLinvel({ x: 0, y: body.linvel().y, z: 0 }, true);
      p.diveUntil = 0;
      p.launchUntil = 0;
    }
    if (p.animal === "teddy") {
      const closest = nearby(sk.radius!).sort((a,b) => dist2(this.pos(a), t) - dist2(this.pos(b), t))[0];
      if (closest) protect(closest);
    }
    if (sk.kind === "heal" || p.animal === "cow" || p.animal === "unicorn") {
      if (sk.kind === "heal") protect(p);
      for (const ally of nearby(sk.radius!)) {
        if (sk.stamina) ally.stamina = Math.min(this.staminaMax(ally), ally.stamina + sk.stamina);
        if (sk.speedMul) haste(ally);
        if (sk.kind === "heal") {
          if (ally.dazedUntil > this.time) this.clearDaze(ally, "end_heal", p, true);
          protect(ally);
        }
      }
    }
    if (p.animal === "squirrel") p.dodgeUntil = this.time + 0.4;
    if (sk.dashSpeed) {
      // Forward jumps preserve running momentum, without amplifying knockback.
      const speed = sk.dashSpeed;
      const velocity = body.linvel();
      const along = velocity.x * fwd.x + velocity.z * fwd.z;
      const launch = sk.kind === "leap" && speed > 0 && !sk.force
        ? Math.max(speed, Math.min(11, along)) : speed;
      body.setLinvel({ x: fwd.x * launch, y: sk.leapY ?? 1.6, z: fwd.z * launch }, true);
      p.groundedAt = -9;
      p.jumpsUsed = p.animal === "monkey" ? 0 : Math.max(1, p.jumpsUsed);
      p.diveUntil = 0;
      p.skillRush = { until: this.time + (sk.rushSec ?? (sk.kind === "leap" && !sk.force ? 0.18 : 0.32)), ...fwd, hits: new Set() };
    }
    this.skillContact(p, t, fwd);
  }

  private skillContact(p: Player, t: Vec3, fwd: { x: number; z: number }) {
    const sk = ANIMAL_SKILLS[p.animal];
    if (!sk.force || !sk.radius) return;
    const rush = sk.dashSpeed ? p.skillRush : undefined;
    if (rush && sk.single && rush.hits.size) return;
    const minDot = sk.cone ? Math.cos(sk.cone * Math.PI / 360) : rush ? 0 : -1;
    const targets = [];
    for (const o of this.players.values()) {
      if (o === p || this.allied(o, p) || !o.body?.isEnabled() || this.isDead(o) || rush?.hits.has(o.id)) continue;
      const ot = this.pos(o);
      const dx = ot.x - t.x, dz = ot.z - t.z, len = Math.hypot(dx, dz);
      if (len > sk.radius || len < (sk.inner ?? 0) || Math.abs(ot.y - t.y) > (rush ? 1.55 : 2.3)) continue;
      if ((dx * fwd.x + dz * fwd.z) * (sk.rear ? -1 : 1) < minDot * len) continue;
      targets.push({ o, dx, dz, len });
    }
    if (sk.single) targets.sort((a,b) => a.len - b.len);
    for (const { o, dx, dz, len } of targets) {
      rush?.hits.add(o.id);
      let dir = rush || p.animal === "hippo" || !len ? fwd : { x: dx / len, z: dz / len };
      if (p.animal === "pig") {
        const side = dx * fwd.z >= dz * fwd.x ? 1 : -1;
        dir = { x: side * fwd.z, z: -side * fwd.x };
      }
      if (p.animal === "bull") {
        p.body!.setLinvel({ x: 0, y: p.body!.linvel().y, z: 0 }, true);
        p.skillRush = undefined;
      }
      if (this.hit(p, o, dir, sk.force, sk.up ?? 1, 0, undefined, sk) && p.animal === "dog") o.invisUntil = 0;
      if (sk.single || this.isDazed(p)) break;
    }
  }

  /** M5: có đồng đội còn sống trong bán kính² `r2` không (không cấp phát mảng tạm) */
  private teammateNear(p: Player, t: { x: number; y: number; z: number }, r2: number): boolean {
    for (const o of this.players.values()) if (o !== p && this.allied(o, p) && o.body && !this.isDead(o) && dist2(this.pos(o), t) < r2) return true;
    return false;
  }
  private findInFront(p: Player, fwd: { x: number; z: number }, range: number, rewind = false): Player | null {
    const rt = rewind ? rewindTime(this.time, p.viewTime) : this.time;
    const t = this.pos(p);
    let best: Player | null = null;
    let bestD = range * range;
    for (const o of this.players.values()) {
      if (o === p || this.isDead(o) || !o.body) continue;
      const ot = rewind ? (poseAt(o.hist, rt) ?? this.pos(o)) : this.pos(o);
      const dx = ot.x - t.x, dz = ot.z - t.z;
      const dd = dx * dx + dz * dz;
      if (dd > bestD || Math.abs(ot.y - t.y) > 1.8) continue;
      const len = Math.sqrt(dd) || 1;
      if ((dx * fwd.x + dz * fwd.z) / len < 0.35) continue; // phải ở phía trước
      best = o;
      bestD = dd;
    }
    return best;
  }

  /** Tìm mép hộp trong tầm với: mép trên ngang tầm tay, người ở ngoài hộp và quay mặt về phía hộp */
  findLedge(p: Player, t: { x: number; y: number; z: number }, fx: number, fz: number) {
    return findLedgeShared((this.mechanics?.supportMap() ?? this.map).boxes, t.x, t.y, t.z, p.colliderScale, fx, fz);
  }
  /** Tìm mục tiêu trước mặt và tung đòn (dùng cho cú đấm thường và các vũ khí cận chiến) */
  private resolvePunch(p: Player, fwd: { x: number; z: number }, mul: number, grounded: boolean, upMul = 1, bonusDaze = 0, wk?: WeaponKind) {
    const meleeRange = wk === "hammer" ? 3.05 : wk === "bat" ? 2.85 : wk === "shovel" ? 2.75 : wk === "fish" ? 2.55 : wk === "plunger" ? 2.5 : wk === "lollipop" ? 2.45 : PHYS.punchRange;
    const target = this.findInFront(p, fwd, meleeRange * p.colliderScale, true);
    this.stats.punches++;
    if (!target) return;
    if (!this.hit(p, target, fwd, PHYS.punchImpulse * mul, upMul, bonusDaze, wk)) return;
    // Vùng trúng theo độ cao tương đối tại thời điểm đã tua (hitbox đầu/thân/chân)
    const tp = poseAt(target.hist, rewindTime(this.time, p.viewTime)) ?? this.pos(target);
    const zone = hitZone(this.pos(p).y, tp.y, target.colliderScale, !grounded && p.body!.linvel().y < 0);
    if (!this.allied(target, p)) {
      if (zone === "head") { this.daze(target, p, 1.6); this.stats.headHits++; }
      else if (zone === "legs") { this.daze(target, p, 0.9); this.stats.legHits++; }
    }
  }
  private hit(from: Player, to: Player, dir: { x: number; z: number }, force: number, up: number, bonusDaze = 0, wk?: WeaponKind, skill?: (typeof ANIMAL_SKILLS)[AnimalId]) {
    if (this.isDead(to)) return false;
    if (!wk && !skill && !this.allied(from, to) && this.time < (to.dodgeUntil ?? 0)) {
      to.dodgeUntil = 0;
      this.emit("jump", to.body!.translation(), to.id);
      return false;
    }
    // Chảo: đỡ 1 cú từ phía trước, phản choáng người đánh
    if (this.time < to.panUntil && !this.allied(from, to)) {
      const by = to.input.by ?? to.input.yaw, fx = Math.sin(by), fz = Math.cos(by);
      if (dir.x * fx + dir.z * fz < -0.3) {
        to.panUntil = 0;
        this.emit("shield", to.body!.translation(), to.id, undefined, from.id, "pan");
        this.daze(from, to, WEAPONS.pan.counterDazeSec);
        if (!to.bot) to.send({ t: "toast", msg: "🍳 Chảo đỡ được cú đấm!", kind: "good" });
        return false;
      }
    }
    const b = to.body!;
    this.syncCarrierMass(to);
    const impulse = force * (this.hasMutator("double_knockback") ? 2 : 1) * (passive(from.animal).knockDealt ?? 1) * (passive(to.animal).knockTaken ?? 1) * this.teamStats[to.team].knockTakenMul;
    const v = b.linvel();
    // Check the pan against the incoming attack before reversing the pull.
    const pull = skill && from.animal === "koala";
    const horizontal = pull ? -Math.min(impulse, b.mass() * Math.max(0, Math.sqrt(dist2(this.pos(from),this.pos(to))) - 0.95) / 0.32) : impulse;
    b.applyImpulse({ x: dir.x * horizontal, y: (Math.max(-v.y, 0) + 2.5 * up) * b.mass(), z: dir.z * horizontal }, true);
    if (up > 0) to.launchUntil = this.time + 0.32;
    this.emit("hit", b.translation(), to.id, Math.round(force), from.id, wk, Math.atan2(dir.x, dir.z));
    if (this.allied(from, to)) return true; // đồng đội: đẩy được nhưng không gây daze
    if (this.teamStats[to.team].clone && to.treasure != null && this.time >= to.cloneCd) {
      to.cloneCd = this.time + 25;
      const tp = this.pos(to);
      this.decoys.push({ id: `decoy-${to.id}-${Math.floor(this.time)}`, src: to, x: tp.x + 0.8, y: tp.y, z: tp.z + 0.8, until: this.time + 6 });
    }
    to.lastHit = { id: from.id, t: this.time };
    // Skills have their own short stun budget, independent of the punch combo meter.
    if (skill) {
      if (skill.daze) this.daze(to, from, skill.daze);
      return true;
    }
    if (!this.isDazed(to) && this.time >= to.stunImmuneUntil) {
      to.dmgLog.push({ t: this.time, f: force * this.teamStats[from.team].dazeDealtMul + bonusDaze });
      to.dmgLog = to.dmgLog.filter((e) => this.time - e.t < 2);
      const sum = to.dmgLog.reduce((s, e) => s + e.f, 0);
      if (wk || sum > PHYS.dazeThreshold || to.stamina <= 0) this.daze(to, from);
    }
    return true;
  }

  daze(p: Player, by?: Player, duration?: number) {
    if (this.isDazed(p)) {
      this.recordDazeTrace(p, "blocked", "already_dazed", by, duration);
      return;
    }
    if (this.time < p.stunImmuneUntil) {
      this.recordDazeTrace(p, "blocked", "stun_immune", by, duration);
      return;
    }
    const bountyHit = by && by.team !== p.team && this.bountyIds.has(p.id) && p.treasure != null && this.time >= (this.bountyCd.get(p.id) ?? 0);
    const st = this.teamStats[p.team];
    if (st.dazeShield && !p.shieldUsed) {
      p.shieldUsed = true;
      p.dmgLog = [];
      this.recordDazeTrace(p, "blocked", "daze_shield", by, duration);
      this.emit("shield", p.body!.translation(), p.id);
      if (!p.bot) p.send({ t: "toast", msg: "🛡️ Khiên Bất Khuất đã chặn 1 lần choáng!", kind: "good" });
      return;
    }
    // Vịt: đồng đội trong 8m hồi choáng nhanh 30%
    const pandaNear = [...this.players.values()].some((d) => d !== p && d.animal === "panda" && this.allied(d, p) && d.body && !this.isDead(d) && dist2(this.pos(d), this.pos(p)) < 64);
    const lastStand = this.gameMode === "last_stand";
    const baseDuration = duration ?? (lastStand ? LAST_STAND_RULES.dazeSec : PHYS.dazeTime);
    const scaledDuration = Math.max(0.25, baseDuration * st.dazeTimeMul * (pandaNear ? 0.7 : 1) * (passive(p.animal).dazeTaken ?? 1) * (by ? passive(by.animal).dazeDealt ?? 1 : 1));
    const actualDur = lastStand ? Math.min(LAST_STAND_RULES.dazeSec, scaledDuration) : scaledDuration;
    p.skillRush = undefined;
    p.dazedUntil = this.time + actualDur;
    this.chaos.disarm(p);
    this.stats.dazes++;
    if (by && by.team !== p.team) by.mst.dazes++;
    this.emit("daze", p.body!.translation(), p.id);
    p.stunImmuneUntil = p.dazedUntil + 1.5;
    this.recordDazeTrace(p, "apply", by ? "hit" : "hazard", by, actualDur);
    p.dmgLog = [];
    p.stealProgress = 0;
    this.releaseGrab(p, false);
    const b = p.body!;
    b.lockRotations(false, true);
    b.applyTorqueImpulse({ x: (this.rand() - 0.5) * 30, y: 0, z: (this.rand() - 0.5) * 30 }, true);
    if (p.treasure != null) this.tr.drop(p, by ? this.pos(by) : undefined);
    if (by && !by.bot) by.send({ t: "toast", msg: `💥 Hạ gục ${p.name}!`, kind: "good" });
    p.batAt = 0;
    if (bountyHit && by) this.bountyKill(p, by, [this.pos(p).x, this.pos(p).y + 0.2, this.pos(p).z]);
    if (by && by.team !== p.team && this.decorBounty?.pid === p.id) { // vương miện trang trí từ donate: không có xu thưởng
      this.toastAll(`👑 ${by.name} hạ ${p.name} và nhận vương miện của ${this.decorBounty.by}!`, "good"); this.decorBounty = null;
    }
  }

  /** Hạ gục người treo thưởng: thả một thùng vũ khí, 5 giây đầu chỉ đội hạ gục nhặt được (V4 §7 mục 3) */
  private bountyKill(p: Player, by: Player, at: [number, number, number]) {
    by.mst.bounty++; this.mark("bounty", by.team, by.name);
    this.bountyCd.set(p.id, this.time + BOUNTY.cooldownSec);
    this.hazards.push({ id: this.hazardSeq++, k: "crate", p: [+at[0].toFixed(2), +at[1].toFixed(2), +at[2].toFixed(2)], born: this.time, team: by.team, exUntil: this.time + BOUNTY.crateExclusiveSec });
    this.toastAll(`${by.name} (đội ${TEAM_NAMES[by.team]}) hạ gục kẻ bị treo thưởng! Thùng vũ khí rơi xuống`, "good");
  }

  private releaseGrab(p: Player, throwIt: boolean) {
    // p có thể là người tóm hoặc người bị tóm
    if (p.grabbedBy) {
      const g = this.players.get(p.grabbedBy);
      if (g) g.grabTarget = null;
      p.grabbedBy = null;
    }
    if (!p.grabTarget) return;
    const o = this.players.get(p.grabTarget);
    p.grabTarget = null;
    if (!o) return;
    o.grabbedBy = null;
    if (throwIt && o.body) {
      this.stats.throws++;
      this.emit("throw", o.body.translation(), o.id);
      if (this.chaos.launchPlayer(p, o)) return;
      const yaw = p.input.yaw;
      const grip = ANIMALS[p.animal].grip;
      const sp = PHYS.throwSpeed * (grip / 6) * (p.animal === "tiger" ? 1.2 : 1) * this.teamStats[p.team].throwMul;
      o.body.setLinvel({ x: Math.sin(yaw) * sp, y: 5, z: Math.cos(yaw) * sp }, true);
      o.launchUntil = this.time + 0.32;
    }
  }

  private updateGrabs(dt: number) {
    for (const p of this.players.values()) {
      if (!p.grabTarget) continue;
      const o = this.players.get(p.grabTarget);
      const maxT = PHYS.grabMaxTime * (p.animal === "tiger" ? 1.5 : 1) * this.teamStats[p.team].gripTimeMul * (o ? passive(o.animal).grabbedMul ?? 1 : 1);
      if (!o || this.isDead(o) || this.isDead(p) || this.time - p.grabStart > maxT || p.stamina <= 0) {
        this.releaseGrab(p, false);
        continue;
      }
      p.stamina -= STAMINA.grab * dt;
      const t = this.pos(p);
      const yaw = p.input.yaw;
      const want = { x: t.x + Math.sin(yaw) * 1.2 * p.colliderScale, y: t.y + 0.9 * p.colliderScale, z: t.z + Math.cos(yaw) * 1.2 * p.colliderScale };
      const ot = this.pos(o);
      o.body!.setLinvel({ x: (want.x - ot.x) * 12, y: (want.y - ot.y) * 12, z: (want.z - ot.z) * 12 }, true);
    }
  }

  // ---------- Kinh tế: xu, két, cướp ----------
  private spawnCoinWave() {
    const v = Math.round(15 * this.mapStats.coinRainMul);
    for (const sp of this.map.coinSpawns) this.coins.push({ id: this.coinSeq++, p: [...sp], v });
  }

  private carryCap(p: Player) { return ECON.carryCap + this.teamStats[p.team].carryCap; }

  private updateEconomy(dt: number) {
    for (const p of this.players.values()) {
      if (this.isDead(p) || this.isDazed(p) || p.grabbedBy || !p.body) continue;
      const t = this.pos(p);
      const cap = this.carryCap(p);
      // nhặt xu (+ Nam Châm Xu)
      const r = Math.max(ECON.pickupRadius * p.colliderScale, this.teamStats[p.team].magnetRadius);
      for (const c of this.coins) {
        if (c.v <= 0 || p.carry >= cap) continue;
        if (dist2(t, { x: c.p[0], z: c.p[2] }) < r * r && Math.abs(c.p[1] - t.y) < 2.5) {
          const take = Math.min(c.v, cap - p.carry);
          c.v -= take;
          p.carry += take;
          if (take > 0 && p.animal !== "fox") this.emit("pickup", c.p, p.id, take);
        }
      }
      // gửi két đội mình
      const [vx, , vz] = this.map.vaults[p.team];
      if (p.carry > 0 && dist2(t, { x: vx, z: vz }) < ECON.depositRadius ** 2) {
        this.stats.deposits++;
        this.emit("deposit", t, p.id, p.carry);
        if (!p.bot) p.send({ t: "toast", msg: `🏦 Gửi ${p.carry} xu vào két!`, kind: "good" });
        p.carry = 0;
      }
    }
    this.coins = this.coins.filter((c) => c.v > 0);
  }

  /** Cướp két: giữ E 5s ở base địch để cướp 1 Kho Báu (phải đang có ≥1, và không trong 60s miễn cướp) */
  private updateVaultInteraction(p: Player, dt: number) {
    const t = this.pos(p);
    let near = -1;
    for (let team = 0; team < this.teamCount; team++) {
      if (team === p.team) continue;
      const [vx, , vz] = this.map.vaults[team];
      if (dist2(t, { x: vx, z: vz }) < ECON.stealRadius ** 2) near = team;
    }
    if (!p.input.interact || near < 0 || p.treasure != null) {
      p.stealProgress = 0;
      p.stealWarned = false;
      return;
    }
    const vault = this.vaults[near];
    if (this.time < vault.crackedUntil || vault.bank < 1) {
      p.stealProgress = 0;
      return;
    }
    if (!p.stealWarned) {
      p.stealWarned = true;
      if (this.time - ((p.botMem.warnAt as number) ?? -99) > 10) { // không spam cảnh báo
        p.botMem.warnAt = this.time;
        this.toastAll(`🚨 Đội ${TEAM_NAMES[p.team]} đang cướp két Đội ${TEAM_NAMES[near]}!`, "warn");
      }
    }
    const speed = (p.animal === "cat" ? 1.2 : 1) * (passive(p.animal).stealMul ?? 1) * this.teamStats[p.team].vaultStealMul * (this.teamStats[p.team].vaultStealPct / ECON.stealPct);
    p.stealProgress += (dt * speed) / (OBJECTIVE.stealHoldSec * this.teamStats[near].vaultDefenseMul);
    p.stealVault = near;
    if (p.stealProgress >= 1) {
      p.stealProgress = 0;
      if (this.tr.stealFrom(p, near)) {
        this.stats.steals++; p.mst.steals++; this.mark("steal", p.team, p.name);
        this.emit("steal", t, p.id, 1);
        if (p.animal !== "fox") p.markedUntil = this.time + ECON.thiefMarkSec;
        if (this.teamStats[p.team].stealth) p.invisUntil = Math.max(p.invisUntil, this.time + 3.5);
        if (this.teamStats[p.team].stealShield) p.stunImmuneUntil = Math.max(p.stunImmuneUntil, this.time + 2.0);
        if (!p.bot) p.send({ t: "toast", msg: "💰 Cướp được 1 Kho Báu! Ôm về base mình và bán (đứng trong vòng bán)!", kind: "good" });
      }
    }
  }

  checkWin(sellingTeam: number, at = this.map.vaults[sellingTeam]) {
    if (this.state !== "playing") return;
    const wins = this.suddenDeath || this.tr.telemetry.sold[sellingTeam] >= this.target;
    if (wins || this.time >= this.durationSec - 5) this.emit("photo_finish", at, undefined, undefined, undefined, undefined, undefined, true);
    if (wins) this.end(sellingTeam);
  }

  private overtimeUntil = 0;
  private timeUp() {
    const teams = [...new Set([...this.players.values()].map(p => p.team))];
    if (!teams.length) return;
    // Overtime: đang có kho bán dở thì đợi bán xong / bị đánh rơi (tối đa 30s)
    if (this.tr.selling() && !this.suddenDeath) {
      if (!this.overtimeUntil) { this.overtimeUntil = this.time + OBJECTIVE.overtimeMaxSec; this.toastAll("⏱️ Hết giờ! Đang bán dở → thêm giờ!", "warn"); }
      if (this.time < this.overtimeUntil) return;
    }
    const max = Math.max(...teams.map(t => this.vaults[t].bank));
    const tied = teams.filter(t => this.vaults[t].bank === max);
    if (tied.length > 1 && max > 0 && !this.suddenDeath) {
      this.suddenDeath = true;
      this.durationSec = this.time + OBJECTIVE.suddenDeathSec;
      for (const v of this.vaults) v.crackedUntil = 0;
      this.tr.expedite();
      this.toastAll("⚡ HÒA! Đá luân lưu: đội nào bán được Kho Báu kế tiếp trước sẽ thắng!");
      return;
    }
    if (tied.length === 1) { this.end(tied[0]); return; }
    // Hết Sudden Death vẫn hòa điểm két → xét chỉ số phụ minh bạch: Rương bán > Cướp két > Hạ gục; nếu bằng nhau tuyệt đối → Hòa (-1)
    const teamSum = (t: number, k: "steals" | "dazes") => [...this.players.values()].filter((p) => p.team === t).reduce((s, p) => s + (p.mst[k] ?? 0), 0);
    const metrics: Array<{ label: string; fn: (t: number) => number }> = [
      { label: "số rương đã bán", fn: (t) => this.tr.telemetry.sold[t] ?? 0 },
      { label: "số lần cướp két", fn: (t) => teamSum(t, "steals") },
      { label: "tổng lượt hạ gục", fn: (t) => teamSum(t, "dazes") },
    ];
    let pool = tied;
    for (const m of metrics) {
      const best = Math.max(...pool.map(m.fn));
      const next = pool.filter((t) => m.fn(t) === best);
      if (next.length === 1) {
        this.toastAll(`⚖️ Hòa điểm! Đội ${TEAM_NAMES[next[0]]} thắng nhờ hơn ${m.label}.`, "good");
        this.end(next[0]);
        return;
      }
      pool = next;
    }
    this.toastAll("🤝 HÒA TRẬN! Hai đội ngang tài ngang sức!", "warn");
    this.end(-1);
  }

  /** Đại tiệc: kết thúc hiệp. Trả true nếu còn hiệp sau (đã loại 1 đội), false nếu là hiệp cuối / không ở chế độ Đại tiệc */
  private endParty(winner: number): boolean {
    const ps = this.ps;
    if (!ps) return false;
    const banks = this.vaults.map((v) => Math.floor(v.bank));
    if (ps.round >= PARTY.rounds) { // hiệp cuối: đội thắng = vô địch
      this.broadcast({ t: "party", round: ps.round, rounds: PARTY.rounds, banks, eliminated: ps.eliminated, champion: winner });
      this.ps = null;
      return false;
    }
    const alive = [0, 1, 2, 3].filter((t) => !ps.eliminated.includes(t) && t !== winner);
    const min = Math.min(...alive.map((t) => banks[t]));
    const lows = alive.filter((t) => banks[t] === min);
    const out = lows[Math.floor(this.rand() * lows.length)];
    ps.eliminated = [...ps.eliminated, out];
    if (![...this.players.values()].some((p) => !p.bot && !ps.eliminated.includes(p.team))) { // không còn người thật nào trong các đội còn lại: kết thúc sớm, khỏi ngồi xem bot
      this.broadcast({ t: "party", round: ps.round, rounds: PARTY.rounds, banks, eliminated: ps.eliminated, champion: winner });
      this.ps = null;
      return false;
    }
    this.broadcast({ t: "party", round: ps.round, rounds: PARTY.rounds, banks, eliminated: ps.eliminated, out, next: ps.maps[ps.round] });
    return true;
  }

  private end(winner: number, winnerId?: string) {
    if (this.state !== "playing") return;
    this.state = "ended";
    this.sendSnapshot();
    this.mark("win", winner);
    if (winner >= 0) this.crowd.onEnd(winner);
    this.flushSpecQ();
    const ps0 = this.ps;
    const partyMid = winner >= 0 ? this.endParty(winner) : false; // Đại tiệc: xếp hạng hiệp, loại đội thấp nhất; true = còn hiệp sau
    const replayFile = this.rec?.save(); // gzip vào data/replays, giữ 48h
    this.broadcast({ t: "end", replayId: replayFile ? this.id : undefined, partyMid, winner, winnerId, banks: this.modeEngine?.snapshot().scores ?? this.vaults.map((v) => Math.floor(v.bank)), seedReveal: `${this.salt}:${this.seed}`, telemetry: { drops: this.tr.telemetry.drops, sold: this.tr.telemetry.sold, stolen: this.tr.telemetry.stolen }, awards: this.chaos.awards() });
    if (this.loop) clearInterval(this.loop);
    this.loop = undefined;
    if (this.byteMode) {
      this.onByteEnd?.(this, winner);
      return;
    }
    const sumCh = (x: ChCounters, y: ChCounters) => { const o = { ...x }; for (const k of Object.keys(y) as (keyof ChCounters)[]) o[k] = (o[k] ?? 0) + y[k]; return o; };
    if (partyMid && ps0) { // hiệp giữa Đại tiệc: chỉ cộng dồn, chưa tính là một trận
      for (const p of this.players.values()) {
        if (p.bot) continue;
        const a = ps0.acc.get(p.id) ?? { mst: emptyCh(), sold: 0 };
        ps0.acc.set(p.id, { mst: sumCh(a.mst, p.mst), sold: a.sold + (this.tr.telemetry.sold?.[p.team] ?? 0) });
      }
    } else {
      const accs = ps0?.acc ?? this.ps?.acc;
      const everyone = [...this.players.values(), ...this.psBench.filter((b) => !this.players.has(b.id))];
      for (const p of everyone) { // một Đại tiệc (hoặc một trận thường) = đúng một trận cho thống kê, thử thách, album
        if (p.bot) continue;
        const a = accs?.get(p.id);
        const inRound = this.players.has(p.id);
        const mst = a ? sumCh(a.mst, inRound ? p.mst : emptyCh()) : { ...p.mst };
        mst.matches = 1; mst.wins = inRound && (winnerId ? p.id === winnerId : p.team === winner) ? 1 : 0;
        if (p.wallet) {
          addStat(p.wallet, "matches"); if (mst.wins) addStat(p.wallet, "wins");
          addStat(p.wallet, "sold", (a?.sold ?? 0) + (inRound ? this.tr.telemetry.sold?.[p.team] ?? 0 : 0));
        }
        p.send({ t: "mstats", animal: p.animal, s: { ...mst } });
        if (p.wallet) { recordMatch(p.wallet, p.animal, mst); p.send({ t: "prog", ...getProgress(p.wallet) }); }
      }
    }
    const result = this.modeState();
    if (!partyMid && (!result || result.winner !== -1)) {
      const scores = result?.scores ?? this.vaults.map(v => v.bank);
      const winnerGroup = result?.winner ?? winner;
      const order = scores.map((_, group) => group).sort((a, b) => Number(b === winnerGroup) - Number(a === winnerGroup) || scores[b] - scores[a]);
      applyMatch([...this.players.values()].map(p => ({
        key: this.ratingKeys.get(p.id) ?? null,
        team: this.teamFormat === "ffa" ? this.modeSlotById.get(p.id) ?? p.team : p.team,
        bot: p.bot,
      })), order);
    }
    if (partyMid) { // không vote map: tự sang hiệp sau (đã chọn trước 3 map)
      const next = this.ps!.maps[this.ps!.round];
      this.voteTimer = setTimeout(() => { this.voteTimer = undefined; this.ps!.round++; this.broadcast({ t: "nextMatch", map: next }); this.onRematch?.(next); }, (Number(process.env.PARTY_BREAK_SEC) || PARTY.breakSec) * 1000);
    } else this.scheduleRematch();
    // Rớt ngẫu nhiên 1 trong 10 loại Rương Solana vào Kho đồ cho mỗi người chơi thật thuộc đội thắng (CS:GO style)
    if (winner >= 0 && !partyMid) {
      for (const p of this.players.values()) {
        if (p.bot || (winnerId ? p.id !== winnerId : p.team !== winner)) continue;
        const rk = this.ratingKeys.get(p.id);
        const ownerKey = lootOwnerKey(p.wallet, rk?.startsWith("f:") ? rk.slice(2) : undefined);
        if (!ownerKey) continue;
        const crate = dropWinCrate(ownerKey);
        p.send({ t: "crateDrop", crateId: crate.id, rarity: crate.rarity });
        p.send({ t: "invState", ...getInventory(ownerKey) });
      }
    }
    // Huy hiệu vô địch (cNFT/Core soulbound) cho người thắng đã liên kết ví — chỉ khi profile cho phép
    if (winner >= 0 && this.profile.solana.enabled && nftEnabled() && !partyMid) {
      for (const p of this.players.values()) {
        if (p.bot || (winnerId ? p.id !== winnerId : p.team !== winner) || !p.wallet) continue;
        void mintBadge(p.wallet, { matchId: this.id, code: this.code, mode: this.mode, map: this.map.name, team: TEAM_NAMES[winner] }).then((r) => {
          if (r) p.send({ t: "nftMinted", kind: "badge", ...r, cluster: process.env.SOLANA_CLUSTER ?? "devnet" });
        });
      }
    }
  }

  toastAll(msg: string, kind: "info" | "warn" | "good" = "info") { this.broadcast({ t: "toast", msg, kind }); }

  // ---------- Lõi (augment) ----------
  // DEMO_FAST=1: dồn timeline cho buổi demo 3 phút (lõi ở 5s/25s/45s, sự kiện ở 12s/35s/55s)
  // Trận thường: chia đều 3 giai đoạn theo thời lượng trận (15% / 45% / 75%, tối thiểu 30s cho giai đoạn 1)
  private eventTimes = process.env.DEMO_FAST ? [12, 35, 55] : EVENT_TIMES_SEC;

  private updateVotes() {
    // Sự kiện Hỗn loạn đã được thay thế hoàn toàn bởi hệ thống 50 Lõi (5 thẻ đóng băng trận)
    if (this.ev && !this.ev.closing && this.time >= this.ev.endsAt) void this.closeEventVote();
  }

  /** Gọi ngay sau khi bất kỳ đội nào bán thành công 1 Kho Báu (mà trận chưa kết thúc) → mở đợt vote 5 lõi cùng bậc */
  onTreasureSold() {
    if (this.state !== "playing" || this.aug || this.phaseIdx >= AUGMENT_MAX_ROUNDS) return;
    this.openAugVote();
  }

  private pick<T>(arr: T[], n: number): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, n);
  }

  private buildAugTally(): Record<string, number> {
    const tally: Record<string, number> = {};
    if (!this.aug) return tally;
    for (const c of this.aug.cards) tally[c.id] = 0;
    for (const cid of this.aug.votes.values()) tally[cid] = (tally[cid] ?? 0) + 1;
    return tally;
  }

  private sendAugVote(send: (m: S2C) => void) {
    if (!this.aug) return;
    const { phase, tier, cards, remSec } = this.aug;
    const view: CardView[] = cards.map(({ id, name, tier: cardTier, scope, icon, desc }) => ({ id, name, tier: cardTier, scope, icon, desc }));
    send({ t: "augVote", phase, tier, cards: view, endsAt: remSec, tally: this.buildAugTally() });
  }

  /** Blacklist các Lõi không phù hợp với đặc thù từng map (vd: không có cầu thì cấm Cầu Tử Thần, map đảo bay cấm Sàn Băng/Cấm Địa/Gió…) */
  private isAugmentAllowed(id: string): boolean {
    if (id === "MP08" && this.collapsibles.length === 0) return false; // Map không có nhịp cầu sập → không ra Cầu Tử Thần
    if (id === "MP01" && (this.map.gravityMul ?? 1) < 0.85) return false; // Map đã có trọng lực thấp sẵn (Trạm Mặt Trăng)
    const MAP_AUG_BLACKLIST: Partial<Record<MapId, readonly string[]>> = {
      sky_bank:    ["MP03", "MP05", "MP06"], // Đảo bay cầu hẹp: cấm Sàn Băng, Cấm Địa, Cơn Bão Sa Mạc
      pirate_isle: ["MP03"],                 // Đảo cướp biển ván gỗ hẹp: cấm Sàn Băng
      moon_base:   ["MP01"],                 // Đã có trọng lực thấp 0.55g sẵn
    };
    const bl = MAP_AUG_BLACKLIST[this.map.id];
    return !bl || !bl.includes(id);
  }

  openAugVote(forcedTier?: AugmentTier) {
    if (this.phaseIdx >= AUGMENT_MAX_ROUNDS) return;
    this.phaseIdx++;
    const tier: AugmentTier = forcedTier ?? (["silver", "gold", "diamond"] as const)[Math.floor(this.rand() * 3)];
    const pool = AUGMENTS.filter((a) => a.tier === tier && this.isAugmentAllowed(a.id));
    const fresh = pool.filter((a) => !this.usedAug.has(a.id));
    let cards = this.pick(fresh, AUGMENT_CARDS_PER_ROUND);
    if (cards.length < AUGMENT_CARDS_PER_ROUND) {
      const extra = this.pick(pool.filter((a) => !cards.some((c) => c.id === a.id)), AUGMENT_CARDS_PER_ROUND - cards.length);
      cards = [...cards, ...extra];
    }
    if (!cards.length) return;
    this.aug = { phase: this.phaseIdx, tier, cards, remSec: AUGMENT_VOTE_SEC, votes: new Map() };
    // Bot vote ngẫu nhiên ngay trong 5 thẻ
    for (const p of this.players.values()) if (p.bot) {
      const pick = cards[Math.floor(this.rand() * cards.length)];
      if (pick) this.aug.votes.set(p.id, pick.id);
    }
    this.sendAugVote(message => this.broadcast(message));
    // Nếu không có người chơi thật (chỉ có bot) → chốt ngay
    if (this.humans().length === 0) this.closeAugVote();
  }

  voteAug(pid: string, cardId?: string) {
    if (!this.aug || !cardId) return;
    const p = this.players.get(pid);
    if (!p) return;
    const card = this.aug.cards.find((c) => c.id === cardId);
    if (!card) return;
    this.aug.votes.set(pid, cardId);
    const tally = this.buildAugTally();
    this.broadcast({ t: "augTally", tally });
    // Đủ 100% người chơi thật đã vote → đóng bảng chọn lõi và tiếp tục trận ngay
    const humans = this.humans();
    if (humans.length > 0 && humans.every((h) => this.aug!.votes.has(h.id))) {
      this.closeAugVote();
    }
  }

  private lowestTeam() {
    const banks = this.vaults.map((v) => v.bank);
    return banks.indexOf(Math.min(...banks));
  }

  private closeAugVote() {
    const a = this.aug!;
    const tally = this.buildAugTally();
    this.aug = null;
    const teamPicks = Array<string | null>(this.teamCount).fill(null);
    let mapPick: string | null = null;
    if (a.tier === "map") {
      // Đợt 1 (Lõi Map): cả phòng cùng vote 3 lõi map → lõi nhiều phiếu nhất thắng.
      // Chỉ ưu tiên đội thấp điểm khi các đội thực sự chênh điểm (tránh thiên vị đội Đỏ khi đầu trận đều 0 điểm).
      const counts = new Map<string, number>();
      const banks = this.vaults.map((v) => v.bank);
      const hasScoreGap = Math.min(...banks) < Math.max(...banks);
      const low = hasScoreGap ? this.lowestTeam() : -1;
      const lowVotes = new Set<string>();
      for (const [pid, cid] of a.votes) {
        counts.set(cid, (counts.get(cid) ?? 0) + 1);
        if (low >= 0 && this.players.get(pid)?.team === low) lowVotes.add(cid);
      }
      const max = Math.max(0, ...counts.values());
      const top = max ? [...counts].filter(([, n]) => n === max).map(([id]) => id) : a.cards.map((c) => c.id);
      const lowTop = low >= 0 ? top.filter((id) => lowVotes.has(id)) : [];
      const chosenPool = lowTop.length ? lowTop : top;
      mapPick = this.pick(chosenPool, 1)[0] ?? a.cards[0].id;
      const mdef = AUGMENTS.find((x) => x.id === mapPick);
      if (mdef) {
        this.mapMods.push(...mdef.modifiers);
        this.usedAug.add(mdef.id);
        if (top.length > 1) this.toastAll(`⚖️ Hòa phiếu Lõi Bản Đồ → chọn "${mdef.name}"`, "info");
      }
    } else {
      // Các đợt Bạc/Vàng/Kim Cương: mỗi đội nhận lõi có nhiều phiếu nhất trong đội mình
      for (let team = 0; team < this.teamCount; team++) {
        const count = new Map<string, number>();
        for (const [pid, cid] of a.votes) if (this.players.get(pid)?.team === team) count.set(cid, (count.get(cid) ?? 0) + 1);
        const max = Math.max(0, ...count.values());
        const top = max ? [...count].filter(([, n]) => n === max).map(([id]) => id) : a.cards.map((c) => c.id);
        teamPicks[team] = top.length ? this.pick(top, 1)[0] : null;
        const def = AUGMENTS.find((x) => x.id === teamPicks[team]);
        if (def) { this.teamMods[team].push(...def.modifiers); this.usedAug.add(def.id); }
      }
    }
    this.recomputeStats();
    this.broadcast({ t: "augResult", phase: a.phase, teamPicks, mapPick, tally });
  }

  private recomputeStats() {
    this.teamStats = this.teamMods.map((m) => resolveStats(m));
    this.mapStats = resolveStats(this.mapMods);
    for (const p of this.players.values()) if (p.body && p.colliderScale !== this.teamStats[p.team].scale) this.rebuildCollider(p);
  }

  // ---------- Sự kiện Hỗn loạn ----------
  private openEventVote() {
    this.evIdx++;
    const options = this.pick(this.map.allowedEvents.filter((e) => !this.activeEvents.has(e)), 3);
    this.ev = { window: this.evIdx, options, endsAt: this.time + EVENT_VOTE_SEC, free: new Map(), paid: new Map() };
    // On-chain: dùng program bb_vote nếu đã cấu hình, không thì dùng giao dịch chuyển SOL + memo
    const onchain = this.profile.chaosVote.onchain;
    const useProgram = onchain && chain.enabled;
    if (useProgram) void chain.openRound(this.id, this.evIdx, options.length, Math.floor(Date.now() / 1000) + EVENT_VOTE_SEC + 5);
    this.broadcast({
      t: "eventVote", window: this.evIdx, options, endsAt: EVENT_VOTE_SEC, matchId: this.id,
      treasury: onchain && !useProgram ? process.env.TREASURY_PUBKEY ?? null : null,
      program: useProgram ? chain.programId!.toBase58() : null,
      round: useProgram ? chain.round(this.id, this.evIdx).toBase58() : null,
    });
    for (const p of this.players.values()) if (p.bot) this.voteEvent(p.id, this.pick(options, 1)[0]);
    this.crowd.onEventVote(options);
  }

  voteEvent(pid: string, option: EventId) {
    if (this.ev?.options.includes(option)) this.ev.free.set(pid, option);
  }

  /** Phiếu trả phí on-chain (chỉ profile hackathon_full, devnet). Server tự kiểm tra giao dịch trên chain. */
  async paidVote(pid: string, signature: string, option: EventId, qty: number) {
    const p = this.players.get(pid);
    const reply = p?.send ?? this.spectators.get(pid);
    if (!this.profile.chaosVote.paid || !this.profile.chaosVote.onchain) {
      reply?.({ t: "error", code: "FEATURE_RESTRICTED_REGION", msg: "Vote trả phí không khả dụng ở chế độ này" });
      return;
    }
    // Luật chống P2W số 3: người đang chơi trong trận không được trả tiền vote trong chính trận đó
    if (p && !process.env.ALLOW_PLAYER_PAID_VOTE) {
      p.send({ t: "error", code: "NO_P2W", msg: "Người đang chơi chỉ có phiếu miễn phí (chống pay-to-win)" });
      return;
    }
    const ev = this.ev;
    if (!ev || !ev.options.includes(option) || this.usedSigs.has(signature)) return;
    this.usedSigs.add(signature);
    if (chain.enabled) {
      // phiếu đã nằm trong VoteRound on-chain → server đọc lúc chốt, ở đây chỉ báo cho mọi người
      this.toastAll(`🗳️ Khán giả mua ${qty} phiếu cho "${EVENTS[option].name}" (on-chain)`);
      return;
    }
    const ok = await verifyPaidVote({ signature, memo: `bb:${this.id}:${ev.window}:${option}:${qty}`, qty });
    if (ok && this.ev === ev) {
      ev.paid.set(option, (ev.paid.get(option) ?? 0) + qty);
      this.toastAll(`🗳️ Khán giả mua ${qty} phiếu cho "${EVENTS[option].name}"`);
    }
  }

  private async closeEventVote() {
    const ev = this.ev!;
    ev.closing = true;
    // Phiếu trả phí đọc thẳng từ VoteRound trên chain (trận vẫn chạy trong lúc chờ, tối đa 2s)
    const onchainPaid = chain.enabled && this.profile.chaosVote.onchain ? await chain.readPaid(this.id, ev.window) : null;
    if (this.state !== "playing" || this.ev !== ev) return;
    this.ev = null;
    const tally: Record<string, number> = {};
    for (const o of ev.options) tally[o] = 0;
    for (const o of ev.free.values()) tally[o]++;
    for (const [o, n] of ev.paid) tally[o] += n;
    if (onchainPaid) ev.options.forEach((o, i) => (tally[o] += onchainPaid[i] ?? 0));
    const max = Math.max(...Object.values(tally));
    const top = ev.options.filter((o) => tally[o] === max);
    const option = this.pick(top, 1)[0];
    this.broadcast({ t: "eventResult", window: ev.window, option, tally });
    this.crowd.onEventResult(option);
    if (chain.enabled && this.profile.chaosVote.onchain) {
      const free = ev.options.map((o) => [...ev.free.values()].filter((x) => x === o).length);
      void chain.finalize(this.id, ev.window, free, [...ev.free].map(([pid, o]) => `${pid}:${o}`), ev.options.indexOf(option));
    }
    this.activateEvent(option);
  }

  activateEvent(id: EventId) {
    const def = EVENTS[id];
    this.activeEvents.set(id, this.time + def.durationSec);
    if (id === "coin_rain" || id === "treasure_rush") {
      this.tr.expedite(); // Thả ngay Kho Báu kế tiếp
      if (id === "treasure_rush") {
        // Phóng hiệu ứng mưa xu vàng + thả thêm tối đa 2 thùng vũ khí khuấy đảo giao tranh
        for (const pt of this.map.dropPoints.slice(0, 4)) this.emit("deposit", { x: pt[0], y: pt[1] + 2, z: pt[2] });
        this.spawnBonusCrate();
        this.spawnBonusCrate();
      }
    }
    if (id === "wind") this.nextWind = this.time;
    if (id === "foam_drop") {
      const cap = Math.max(0, 8 - this.guns.length);
      this.map.dropPoints.slice(0, Math.min(6, cap)).forEach((p) => this.guns.push({ x: p[0], y: p[1] + 0.9, z: p[2], ammo: FOAM.ammo }));
      this.spawnBonusCrate();
    }
  }

  private updateEvents(dt: number) {
    for (const [id, until] of this.activeEvents) {
      if (this.time >= until) {
        this.activeEvents.delete(id);
        if (id === "foam_drop" && this.map.id !== "foam_range") this.guns = [];
        this.broadcast({ t: "eventEnd", option: id });
      }
    }
    const live = [...this.players.values()].filter((p) => p.body && !this.isDead(p));
    // Gió Lốc (chỉ đẩy ngang, không nhấc lên trời)
    const evWind = this.activeEvents.has("wind");
    if (evWind || this.mapStats.wind) {
      if (!this.nextWind) this.nextWind = this.time + 2;
      if (this.time >= this.nextWind) {
        const a = this.rand() * Math.PI * 2;
        this.windDir = { x: Math.cos(a), z: Math.sin(a) };
        this.windUntil = this.time + (evWind ? 3.0 : 4);
        this.nextWind = this.time + (evWind ? 6.0 : 22);
        this.toastAll("🌪️ Gió lốc cực mạnh!", "warn");
      }
      if (this.time < this.windUntil) {
        const force = evWind ? 15 : 11;
        for (const p of live) {
          const v = p.body!.linvel();
          p.body!.setLinvel({ x: v.x + this.windDir.x * force * dt, y: v.y, z: v.z + this.windDir.z * force * dt }, true);
        }
      }
    }
    // Động Đất (CHỈ làm nảy nhẹ người đang chạm đất — tuyệt đối không cộng dồn khi đang bay trên không!)
    if (this.activeEvents.has("quake") && Math.floor(this.time / 0.95) !== Math.floor((this.time - dt) / 0.95)) {
      for (const p of live) {
        if (this.time - p.groundedAt > 0.16) continue;
        const v = p.body!.linvel();
        p.body!.setLinvel({ x: v.x + (this.rand() - 0.5) * 5.5, y: 4.5 + this.rand() * 2.0, z: v.z + (this.rand() - 0.5) * 5.5 }, true);
      }
    }
    // Sét Đánh Kẻ Giàu (lõi M09)
    if (this.mapStats.lightningRich) {
      if (!this.nextLightning) this.nextLightning = this.time + 10;
      if (!this.lightningAt && this.time >= this.nextLightning) {
        const rich = live.filter((p) => p.treasure != null);
        if (rich.length) {
          this.toastAll(`⚡ Sét sắp đánh: ${rich.map((p) => p.name).join(", ")}!`, "warn");
          this.lightningAt = this.time + 1.5;
        }
        this.nextLightning = this.time + 12;
      }
      if (this.lightningAt && this.time >= this.lightningAt) {
        this.lightningAt = 0;
        for (const p of live.filter((p) => p.treasure != null)) {
          this.emit("lightning", this.pos(p), p.id);
          const sh = p.shieldUsed;
          p.shieldUsed = true; // sét bỏ qua khiên
          this.daze(p);
          p.shieldUsed = sh;
        }
      }
    }
  }

  /** Tìm mặt sàn hợp lệ để đặt thùng vũ khí tại (x, z); trả về null nếu bị chướng ngại vật (tượng, tường, trụ) che kín */
  private crateSurfaceY(x: number, z: number): number | null {
    let ground = -Infinity;
    for (const b of this.map.boxes) {
      if (b.ghost) continue;
      const hx = b.size[0] / 2, hz = b.size[2] / 2;
      if (Math.abs(x - b.pos[0]) > hx || Math.abs(z - b.pos[2]) > hz) continue;
      const top = b.pos[1] + b.size[1] / 2;
      if (b.kind === "floor" || b.kind === "dock" || b.kind === "island" || b.kind === "bridge") {
        if (top > ground) ground = top;
      }
    }
    if (!Number.isFinite(ground)) return null;
    // Từ chối nếu có khối rắn (tường/trụ/bục cao) chiếm ngay trên vị trí (x, z)
    for (const b of this.map.boxes) {
      if (b.ghost || b.kind === "floor" || b.kind === "dock" || b.kind === "island" || b.kind === "bridge") continue;
      if (Math.abs(x - b.pos[0]) < b.size[0] / 2 + 0.55 && Math.abs(z - b.pos[2]) < b.size[2] / 2 + 0.55) {
        const bot = b.pos[1] - b.size[1] / 2;
        const top = b.pos[1] + b.size[1] / 2;
        if (bot < ground + 1.8 && top > ground + 0.1) return null;
      }
    }
    return ground;
  }

  /** Khán giả thả thêm 1 thùng vũ khí cận chiến xuống giữa đấu trường (tương tác bằng Điểm Fan) */
  spawnBonusCrate(): boolean {
    const pts = [...this.map.dropPoints, ...this.map.coinSpawns];
    for (let tries = 0; tries < 8; tries++) {
      const sp = pts[Math.floor(this.rand() * pts.length)];
      if (!sp) break;
      const gy = this.crateSurfaceY(sp[0], sp[2]);
      if (gy !== null) {
        this.hazards.push({ id: this.hazardSeq++, k: "crate", p: [sp[0], gy + 0.55, sp[2]], born: this.time });
        this.emit("crate", { x: sp[0], y: gy + 0.8, z: sp[2] });
        return true;
      }
    }
    return false;
  }

  // ---------- Cơ chế của lõi Môi trường + lõi đặc biệt ----------
  private updateAugmentMechanics(dt: number) {
    const ms = this.mapStats;
    const live = [...this.players.values()].filter((p) => p.body && !this.isDead(p));
    const near = (p: Player, h: { p: [number, number, number] }, r: number) => {
      const t = this.pos(p);
      return dist2(t, { x: h.p[0], z: h.p[2] }) < r * r && Math.abs(t.y - h.p[1]) < 2.2;
    };
    // M04 Bóng bay
    if (ms.balloons && this.time >= this.nextBalloon) {
      this.nextBalloon = this.time + 30;
      for (const dp of this.map.dropPoints) this.hazards.push({ id: this.hazardSeq++, k: "balloon", p: [dp[0], 1.8, dp[2]], born: this.time });
    }
    // M05 Thùng gỗ
    if (ms.crates && this.time >= this.nextCrate) {
      this.nextCrate = this.time + 40;
      for (const sp of this.map.coinSpawns.slice(4, 8)) {
        const gy = this.crateSurfaceY(sp[0], sp[2]);
        if (gy !== null) this.hazards.push({ id: this.hazardSeq++, k: "crate", p: [sp[0], gy + 0.55, sp[2]], born: this.time });
      }
    }
    // V4 §3.6: thùng vũ khí rơi đều đặn (MP02 Mưa Vũ Khí Party: rơi nhanh gấp đôi, tối đa 5 thùng)
    if (!ms.crates && this.time >= this.nextWeaponCrate) {
      const every = ms.crateParty ? WEAPONS.crateEverySec * 0.5 : WEAPONS.crateEverySec;
      const maxLive = ms.crateParty ? 5 : WEAPONS.crateMaxLive;
      this.nextWeaponCrate = this.time + every;
      const liveCrates = this.hazards.filter((h) => h.k === "crate");
      if (liveCrates.length < maxLive) {
        const valid = this.map.coinSpawns
          .map((sp) => ({ sp, gy: this.crateSurfaceY(sp[0], sp[2]) }))
          .filter((x): x is { sp: [number, number, number]; gy: number } =>
            x.gy !== null
            && !liveCrates.some((h) => Math.hypot(h.p[0] - x.sp[0], h.p[2] - x.sp[2]) < 4)
            && !this.guns.some((g) => Math.hypot(g.x - x.sp[0], g.z - x.sp[2]) < 3));
        const pick = valid[Math.floor(this.rand() * valid.length)];
        if (pick) {
          this.hazards.push({ id: this.hazardSeq++, k: "crate", p: [pick.sp[0], pick.gy + 0.55, pick.sp[2]], born: this.time });
        }
      }
    }
    // Bóng nước nổ: choáng vùng quanh điểm rơi (chỉ địch)
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      if (this.time < sp.at) continue;
      this.splashes.splice(i, 1);
      this.emit("pop", [sp.x, sp.y + 0.4, sp.z], sp.by, undefined, sp.by, "balloon");
      const W = WEAPONS.balloon, by = this.players.get(sp.by);
      for (const o of this.players.values()) {
        if (o.team === sp.team || !o.body || this.isDead(o)) continue;
        const ot = this.pos(o);
        if (Math.hypot(ot.x - sp.x, ot.z - sp.z) < W.radius && Math.abs(ot.y - sp.y) < 2.5) this.daze(o, by, W.dazeSec);
      }
    }
    // M13 Lốc xoáy kép
    if (ms.tornado && !this.hazards.some((h) => h.k === "tornado")) {
      for (const s of [-1, 1]) this.hazards.push({ id: this.hazardSeq++, k: "tornado", p: [12 * s, 0, 12 * s], heading: this.rand() * Math.PI * 2, born: this.time });
    }
    for (const h of this.hazards) {
      if (h.k === "balloon") {
        h.p[1] = 1.8 + Math.sin((this.time - h.born) * 2) * 0.3;
        const p = live.find((p) => !this.isDazed(p) && near(p, h, 1.4));
        if (p) { p.floatUntil = this.time + 3; this.emit("pop", h.p, p.id); h.born = -1; }
      } else if (h.k === "crate") {
        const p = live.find((p) => !this.isDazed(p) && near(p, h, 1.85 * this.teamStats[p.team].pickupMul) && (h.team === undefined || p.team === h.team || this.time >= (h.exUntil ?? 0)));
        if (p) {
          const kinds: WeaponKind[] = ["fish", "bat", "pan", "balloon", "shovel", "hammer", "lollipop", "plunger"];
          const kind = kinds[Math.floor(this.rand() * kinds.length)];
          const bonus = Math.round(this.teamStats[p.team].weaponHitsAdd);
          p.weaponKind = kind; p.weaponHits = 0; p.panUntil = 0; p.batAt = 0;
          if (kind === "fish") p.weaponHits = WEAPONS.fish.hits + bonus;
          else if (kind === "bat") p.weaponHits = WEAPONS.bat.hits + bonus;
          else if (kind === "shovel") p.weaponHits = WEAPONS.shovel.hits + bonus;
          else if (kind === "hammer") p.weaponHits = WEAPONS.hammer.hits + bonus;
          else if (kind === "lollipop") p.weaponHits = WEAPONS.lollipop.hits + bonus;
          else if (kind === "plunger") p.weaponHits = WEAPONS.plunger.hits + bonus;
          else if (kind === "balloon") p.weaponHits = WEAPONS.balloon.shots + bonus;
          else p.panUntil = this.time + WEAPONS.pan.guardSec;
          this.emit("crate", h.p, p.id); h.born = -1;
          const msg: Record<WeaponKind, string> = {
            fish: "🐟 Cầm cá khô: 3 cú đấm cực mạnh!",
            bat: "⚾ Gậy bóng chày: 3 cú hất xa gấp đôi (vung chậm)!",
            pan: "🍳 Chảo: đỡ 1 cú đấm từ phía trước trong 15s!",
            balloon: "🎈 Bóng nước: 2 quả, bấm Đấm để ném vòng cung!",
            shovel: "⛏️ Xẻng sắt: 4 cú hất tung đối thủ lên trời!",
            hammer: "🔨 Búa tạ: 2 cú nện siêu nặng hất bay cực xa!",
            lollipop: "🍭 Kẹo mút khổng lồ: 4 cú vung siêu nhanh!",
            plunger: "🪠 Thông cống: 3 cú gõ gây choáng cực mạnh!",
          };
          if (!p.bot) p.send({ t: "toast", msg: msg[kind], kind: "good" });
        }
      } else if (h.k === "tornado") {
        if (this.rand() < dt * 0.5) h.heading! += (this.rand() - 0.5) * 2;
        h.p[0] += Math.cos(h.heading!) * 3 * dt;
        h.p[2] += Math.sin(h.heading!) * 3 * dt;
        const lim = this.map.half - 6;
        if (Math.abs(h.p[0]) > lim || Math.abs(h.p[2]) > lim) { h.heading! += Math.PI; h.p[0] = Math.max(-lim, Math.min(lim, h.p[0])); h.p[2] = Math.max(-lim, Math.min(lim, h.p[2])); }
        for (const p of live) {
          if (!near(p, { p: [h.p[0], this.pos(p).y, h.p[2]] }, 2.5)) continue;
          const t = this.pos(p);
          const a = Math.atan2(t.z - h.p[2], t.x - h.p[0]) + 1.2;
          p.body!.setLinvel({ x: Math.cos(a) * 9, y: 11, z: Math.sin(a) * 9 }, true);
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.born >= 0 && (h.k === "tornado" || this.time - h.born < 45));

    // M08 Cầu sập
    if (ms.bridgeCollapse && this.collapsibles.length) {
      if (!this.nextCollapse) this.nextCollapse = this.time + 15;
      if (!this.collapseWarned && this.time >= this.nextCollapse - 3) { this.collapseWarned = true; this.toastAll("⚠️ Bục giữa sắp sập!", "warn"); }
      if (this.time >= this.nextCollapse) {
        this.nextCollapse = this.time + 40;
        this.collapseUntil = this.time + 6;
        this.collapseWarned = false;
        for (const c of this.collapsibles) c.setEnabled(false);
      }
      if (this.collapseUntil && this.time >= this.collapseUntil) {
        this.collapseUntil = 0;
        for (const c of this.collapsibles) c.setEnabled(true);
      }
    }
    // M10 Đảo ngược trọng lực
    if (ms.gravityFlip) {
      if (!this.nextFlip) this.nextFlip = this.time + 20;
      if (!this.flipWarned && this.time >= this.nextFlip - 3) { this.flipWarned = true; this.toastAll("🙃 Trọng lực sắp đảo ngược!", "warn"); }
      if (this.time >= this.nextFlip) { this.nextFlip = this.time + 60; this.flipUntil = this.time + 2.5; this.flipWarned = false; }
    }
    // M11 Thủy triều dâng: vùng an toàn thu hẹp 3 bậc (không nhỏ hơn két)
    if (ms.tideRise) {
      if (!this.tideStart) { this.tideStart = this.time; this.toastAll("🌊 Thủy triều đang dâng, tránh xa mép cảng!", "warn"); }
      const step = Math.min(3, 1 + Math.floor((this.time - this.tideStart) / 30));
      this.zone = this.map.half - 2 * step;
      for (const p of live) {
        const t = this.pos(p);
        if ((Math.abs(t.x) > this.zone || Math.abs(t.z) > this.zone) && !this.isDazed(p) && t.y < 3) {
          this.daze(p, undefined, 1.2);
          const l = Math.hypot(t.x, t.z) || 1;
          p.body!.setLinvel({ x: (-t.x / l) * 6, y: 4, z: (-t.z / l) * 6 }, true);
        }
      }
    }
    // S17 Bản sao giả chạy về két
    for (const d of this.decoys) {
      if (d.facing !== undefined) continue;
      const [vx, , vz] = this.map.vaults[d.src.team];
      const dx = vx - d.x, dz = vz - d.z;
      const l = Math.hypot(dx, dz);
      if (l > 1) { const sp = derive(ANIMALS[d.src.animal]).runSpeed * dt; d.x += (dx / l) * sp; d.z += (dz / l) * sp; }
    }
    this.decoys = this.decoys.filter((d) => this.time < d.until);
  }

  // ---------- Input & snapshot ----------
  setInput(pid: string, i: InputState) {
    const p = this.players.get(pid);
    if (!p || p.bot) return;
    // Validate input (chống gian lận): clamp vector di chuyển
    const mx = Number.isFinite(i.mx) ? i.mx : 0, mz = Number.isFinite(i.mz) ? i.mz : 0;
    const len = Math.hypot(mx, mz);
    const s = len > 1 ? 1 / len : 1;
    const step: InputState = { seq: i.seq | 0, mx: mx * s, mz: mz * s, yaw: Number.isFinite(i.yaw) ? i.yaw : 0, by: Number.isFinite(i.by) ? i.by : undefined, jump: !!i.jump, run: !!i.run, punch: !!i.punch, grab: !!i.grab, dive: !!i.dive, interact: !!i.interact, skill: !!i.skill, jp: !!i.jp, pp: !!i.pp, gp: !!i.gp, dp: !!i.dp, sp: !!i.sp };
    if (typeof i.vt === "number" && Number.isFinite(i.vt)) step.vt = i.vt;
    if (typeof i.pitch === "number" && Number.isFinite(i.pitch)) step.pitch = Math.max(-0.2, Math.min(1.2, i.pitch));
    // hàng đợi chặn trên: quá 8 bước thì gộp cờ nhấn của bước cũ nhất vào bước kế tiếp rồi bỏ nó (client chạy nhanh hơn server)
    if (p.inQ.length >= 8) { const old = p.inQ.shift()!; const nx = p.inQ[0]; if (nx) { nx.jp ||= old.jp; nx.pp ||= old.pp; nx.gp ||= old.gp; nx.dp ||= old.dp; nx.sp ||= old.sp; } }
    p.inQ.push(step);
    p.lastInputAt = this.time;
  }
  /** Mỗi tick: lấy 1 bước input (giữ nguyên bước trước nếu hàng đợi rỗng) và suy ra các cạnh nhấn */
  private nextInput(p: Player) {
    const nx = p.inQ.shift();
    if (!nx) return;
    const pv = p.input;
    p.edge.jump ||= !!nx.jp || (nx.jump && !pv.jump); p.edge.punch ||= !!nx.pp || (nx.punch && !pv.punch); p.edge.grab ||= !!nx.gp || (nx.grab && !pv.grab); p.edge.dive ||= !!nx.dp || (nx.dive && !pv.dive); p.edge.skill ||= !!nx.sp || (!!nx.skill && !pv.skill);
    p.input = nx;
    p.viewTime = nx.vt;
  }

  private sendSnapshot() {
    const players = [...this.players.values()].map((p) => {
      const t = p.body?.translation() ?? { x: 0, y: -50, z: 0 };
      const q = p.body?.rotation() ?? { x: 0, y: 0, z: 0, w: 1 };
      return {
        id: p.id, name: p.name, team: p.team, animal: p.animal, skin: p.skin, frame: p.frame, fx: p.fx, fxSlots: p.fxSlots, avatar: p.avatar, equippedItem: p.equippedItem,
        p: [+t.x.toFixed(3), +t.y.toFixed(3), +t.z.toFixed(3)] as [number, number, number],
        v: [+(p.body?.linvel().x ?? 0).toFixed(3), +(p.body?.linvel().y ?? 0).toFixed(3), +(p.body?.linvel().z ?? 0).toFixed(3)] as [number, number, number],
        q: [+q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4)] as [number, number, number, number],
        hang: p.hang != null || undefined, stam: p.stamina, wk: p.weaponHits > 0 || p.batAt > 0 || this.time < p.panUntil ? p.weaponKind : undefined,
        carry: Math.floor(p.carry), treasure: p.treasure != null, dazed: this.isDazed(p), dead: this.isDead(p), grabbing: p.grabTarget,
        punching: this.time < p.punchAnimUntil, diving: this.time < p.diveUntil || this.time < (p.skillRush?.until ?? 0), stealing: +p.stealProgress.toFixed(2), marked: this.time < p.markedUntil,
        pw: this.chaos.weapon(p), bombT: this.chaos.bombTime(p),
        scale: p.colliderScale, bot: p.bot, invis: this.time < p.invisUntil, weapon: p.weaponHits > 0 || p.batAt > 0 || this.time < p.panUntil,
        ...this.mechanics?.exposureSnapshot(p.id),
        ...((this.mechanics?.playerEnv(p).submergeRatio ?? 0) > 0 ? { submergeRatio: +(this.mechanics!.playerEnv(p).submergeRatio).toFixed(3) } : {}),
      };
    });
    for (const d of this.decoys) {
      const src = players.find((x) => x.id === d.src.id);
      if (!src) continue;
      const vault = this.map.vaults[d.src.team];
      const yaw = d.facing ?? Math.atan2(vault[0] - d.x, vault[2] - d.z);
      players.push({ ...src, id: d.id, p: [+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)], q: [0, +Math.sin(yaw / 2).toFixed(4), 0, +Math.cos(yaw / 2).toFixed(4)], dazed: false, dead: false, grabbing: null, punching: false, diving: false, stealing: 0, marked: false, invis: false, pw: undefined, bombT: undefined });
    }
    const coins = this.coins.map((c) => ({ id: c.id, p: c.p, v: c.v }));
    const vaults = this.vaults.map((v) => ({ team: v.team, bank: Math.floor(v.bank), sold: this.tr.telemetry.sold[v.team], cracked: this.time < v.crackedUntil }));
    const fx = this.fx;
    this.fx = [];
    const hazards: Hazard[] = this.hazards.map((h) => ({ id: h.id, k: h.k, p: [+h.p[0].toFixed(2), +h.p[1].toFixed(2), +h.p[2].toFixed(2)] }));
    const snap: Snapshot = {
      t: "snap", time: +this.time.toFixed(4), players, coins, vaults,
      treasures: [...this.tr.snapshot(), ...this.chaos.mimicSnapshot()],
      powerPads: this.chaos.padSnapshot(), projectiles: this.chaos.projectileSnapshot(),
      modeState: this.modeState(),
      mechanics: this.mechanics?.snapshot(),
      fx, hazards, zone: this.zone, collapsed: this.collapseUntil > 0, ackSeq: 0,
    };
    // Gói nhị phân (mặc định) — NET_JSON=1 để quay về JSON khi debug
    const roster: RosterEntry[] = players.map((p) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot, skin: p.skin, frame: p.frame, fx: p.fx, fxSlots: p.fxSlots, avatar: p.avatar, equippedItem: p.equippedItem }));
    const key = roster.map((r) => `${r.id}:${r.name}:${r.animal}:${r.skin ?? ""}:${r.frame ?? ""}:${r.fx ?? ""}:${JSON.stringify(r.fxSlots ?? {})}:${r.avatar?.length ?? 0}:${r.equippedItem?.itemId ?? ""}:${r.equippedItem?.serialNo ?? ""}`).join("|");
    const bin = process.env.NET_JSON ? null : encodeSnapshot(snap, roster);
    if (this.rec && bin) { // ghi replay: roster khi đổi, rồi snapshot (ackSeq 0)
      if (this.recKey !== key) { this.recKey = key; this.rec.roster(roster); }
      this.rec.snap(bin);
    }
    const deliver = (id: string, send: (m: S2C) => void, sendBin: ((b: Uint8Array) => void) | undefined, ack: number) => {
      if (bin && sendBin) {
        if (this.rosterSent.get(id) !== key) { this.rosterSent.set(id, key); send({ t: "roster", entries: roster }); }
        const out = this.deltaFor(sendBin).pack(withAck(bin, ack));
        sendBin(out);
        this.netBytes.bin += out.length; this.netBytes.full += bin.length;
      } else {
        const m = { ...snap, ackSeq: ack };
        this.netBytes.json += JSON.stringify(m).length;
        send(m);
      }
    };
    for (const p of this.players.values()) if (!p.bot) deliver(p.id, p.send, p.sendBin, p.input.seq);
    // Khán giả nhận snapshot trễ vài giây (tắt khi delay = 0, ví dụ phòng private cùng mạng)
    const delay = this.visibility === "private" ? 0 : this.crowd.delaySec;
    if (this.spectators.size || this.specQ.length) {
      this.specQ.push({ at: this.time, bin, roster, key, snap });
      this.flushSpecQ(delay);
    }
    void deliver;
  }

  /** D1: trạng thái nén delta theo từng kết nối (khoá bằng hàm gửi nhị phân → kết nối mới luôn bắt đầu bằng keyframe) */
  private deltas = new WeakMap<object, DeltaSender>();
  private deltaFor(sendBin: object): DeltaSender { let d = this.deltas.get(sendBin); if (!d) { d = new DeltaSender(); this.deltas.set(sendBin, d); } return d; }

  /** Gửi các snapshot đã đủ trễ cho khán giả (delay < 0: gửi hết) */
  private flushSpecQ(delay = -1) {
    while (this.specQ.length && (delay < 0 || this.time - this.specQ[0].at >= delay)) {
      const e = this.specQ.shift()!;
      for (const [id, send] of this.spectators) {
        const sendBin = this.spectatorBin.get(id);
        if (e.bin && sendBin) {
          if (this.rosterSent.get(id) !== e.key) { this.rosterSent.set(id, e.key); send({ t: "roster", entries: e.roster }); }
          const out = this.deltaFor(sendBin).pack(withAck(e.bin, 0));
          sendBin(out);
          this.netBytes.bin += out.length; this.netBytes.full += e.bin.length;
        } else send({ ...e.snap, ackSeq: 0 });
      }
    }
    if (!this.spectators.size) this.specQ.length = 0;
  }
}
