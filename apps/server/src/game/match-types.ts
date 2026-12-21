// Kiểu dữ liệu + hằng số dùng chung của Match (tách khỏi match.ts — C4)
import { mayUse } from "../storage/cosstore.js";
import { addStat, getProgress, recordMatch } from "../storage/profstore.js";
import { ReplayRecorder, type ReplayMark } from "./replay.js";
import { saveCommunityMap } from "../storage/custommaps.js";
import RAPIER from "@dimforge/rapier3d-compat";
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import {
  ANIMALS, AUGMENTS, CHAT_MAX, MAX_MAP_POOL, EMOTES, isExtraEmote, AUGMENT_VOTE_SEC, ECON, OBJECTIVE, EVENTS, EVENT_TIMES_SEC, EVENT_VOTE_SEC, MAPS, MODES,
  PHASE_TIER_ODDS, PHASE_TIMES_SEC, PHYS, STAMINA, TEAM_COUNT, TEAM_NAMES, TICK_HZ, SNAPSHOT_HZ,
  derive, DeltaSender, encodeSnapshot, COYOTE, JUMP_BUFFER, jumpVelocity, moveSpeed, zoneEffect, moverPos, FOAM, LEVER_RANGE, sweeperPos, sweeperDir, resolveStats, rng, steerK, withAck,
  type AnimalId, type EmoteId, type MapMode, type RoomSettings, type Visibility, type AugmentDef, type CardView, type EventId, type FeatureProfile, type InputState,
  type Fx, type Hazard, type MapDef, type MapId, type ModeId, type Modifier, type RosterEntry, type S2C, type Snapshot, type StatKey, type Tier,
  type BoxDef, type EquippedLootVisual,
  hitZone, poseAt, rewindTime, POSE_HISTORY_SEC, type Pose,
  passive, ANIMAL_SKILLS,
  PING_KINDS, PING_COOLDOWN_MS, PING_MAX_RANGE, isQuickChat, type PingKind, BOUNTY, LEDGE, PARTY, findLedge as findLedgeShared, ledgeClimbPos, WEAPONS, validateCustomSpec, registerCustomMap, type CustomMapSpec, type WeaponKind, emptyCh, type ChCounters,
  DONATE, ELO,
} from "@bb/shared";
import { botThink } from "./bots.js";
import { TreasureSystem } from "./treasure.js";
import { Crowd } from "./crowd.js";
import { fanKey } from "../storage/fanstore.js";
import { applyMatch, getElo } from "../storage/elostore.js";
import { verifyPaidVote } from "../chain/solana.js";
import { chain } from "../chain/chain.js";
import { mintBadge, nftEnabled } from "../chain/nft.js";

export type Vec3 = { x: number; y: number; z: number };
export type Stats = Record<StatKey, number>;

export const v0y = (b: { linvel(): { y: number } }) => b.linvel().y;
export const EMPTY_INPUT: InputState = { seq: 0, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false };

export interface Player {
  id: string;
  name: string;
  team: number;
  animal: AnimalId;
  bot: boolean;
  /** N5: mã vào lại trận; bot thay thế giữ chỗ đến `resumeUntil` (ms epoch) */
  resumeToken?: string;
  resumeUntil?: number;
  send: (m: S2C) => void;
  sendBin?: (b: Uint8Array) => void;
  input: InputState;
  prev: InputState;
  /** cạnh nhấn chờ xử lý (đặt khi nhận input hoặc từ bot, tiêu thụ trong tick) */
  edge: { jump: boolean; punch: boolean; grab: boolean; dive: boolean; skill: boolean };
  inQ: InputState[]; // hàng đợi input theo bước 60Hz của client (mỗi tick tiêu thụ 1 bước)
  jumpBufUntil: number;
  groundedAt: number; // lần cuối chạm đất (dùng để cấm bán rương khi đang rơi/lơ lửng)
  body?: RAPIER.RigidBody;
  collider?: RAPIER.Collider;
  colliderScale: number;
  massBurdened?: boolean;
  launchUntil?: number;
  carry: number;
  treasure: number | null; // id kho báu đang ôm
  passCd: number;
  ready: boolean;
  stamina: number;
  dazedUntil: number;
  stunImmuneUntil: number; // sau khi hồi choáng: miễn choáng 1.5s (chống khoá liên hoàn)
  dmgLog: { t: number; f: number }[];
  deadUntil: number;
  punchCd: number;
  punchAnimUntil: number;
  diveCd: number;
  dodgeUntil?: number;
  skillRush?: { until: number; x: number; z: number; hits: Set<string> };
  diveUntil: number;
  diveHit: Set<string>;
  jumpsUsed: number;
  grabTarget: string | null;
  grabbedBy: string | null;
  grabStart: number;
  stealProgress: number;
  stealVault: number;
  stealWarned: boolean;
  markedUntil: number;
  shieldUsed: boolean;
  botMem: Record<string, unknown>;
  lastInputAt: number;
  hist: Pose[];
  viewTime?: number;
  invisUntil: number;
  weaponHits: number;
  weaponKind: WeaponKind;
  mst: ChCounters; // số liệu cá nhân trong trận (thử thách/album)
  panUntil: number; // chảo đang đỡ đến lúc này
  lastHit: { id: string; t: number } | null; // người địch đánh/đẩy gần nhất (cho treo thưởng và killcam)
  batMul: number;
  safe: [number, number, number] | null; // vị trí đứng vững gần nhất (thùng thưởng rơi ở đây nếu bị đẩy rơi map)
  batAt: number; // gậy bóng chày: lúc cú vung thật sự chạm (0 = không có)
  hang: { x: number; y: number; z: number; dx: number; dz: number; top: number; until: number } | null;
  hangCd: number;
  floatUntil: number;
  cloneCd: number;
  skillCdUntil: number;
  skillBuffUntil: number;
  skillSpeedMul: number;
  wallet?: string; // pubkey đã xác thực SIWS
  skin?: import("@bb/shared").SkinId; // skin NFT đã kiểm tra sở hữu on-chain
  /** Chế độ Byte AI Streamer cô lập (không ảnh hưởng người chơi/bot thường) */
  byteAgent?: boolean;
  byteTactic?: string;
  bytePendingSkill?: boolean;
  bytePendingPass?: boolean;
  frame?: import("@bb/shared").FrameId; // khung tên (mỹ phẩm, đã lọc id hợp lệ)
  fxSlots?: import("@bb/shared").FxSlots;
  fx?: import("@bb/shared").FxId; // hiệu ứng vệt chân
  avatar?: string; // ảnh đại diện cá nhân (data URL đã nén & kiểm duyệt kích thước)
  equippedItem?: EquippedLootVisual;
}

export interface Decoy { facing?: number; id: string; src: Player; x: number; y: number; z: number; until: number }
export interface HazardState extends Hazard { heading?: number; born: number; team?: number; exUntil?: number }

export interface Coin { id: number; p: [number, number, number]; v: number }

export const HH = 0.5; // nửa chiều cao phần trụ capsule
export const R = 0.45;
export const dist2 = (a: Vec3, b: { x: number; z: number }) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** Thời gian giữ chỗ cho người rớt mạng (bot điều khiển tạm) */
export const RESUME_GRACE_MS = 30_000;

