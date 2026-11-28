// Byte Run Registry & Sticky-End Store (cô lập hoàn toàn cho chế độ Byte AI Streamer).
// Giữ bản chụp kết quả cuối 2 giờ để GET /api/byte/state không bao giờ 404 sau khi trận kết thúc (§5, §8, §14).
import { randomBytes } from "node:crypto";
import { ANIMAL_SKILLS, ANIMALS, OBJECTIVE, TEAM_NAMES, type AnimalId, type MapId } from "@bb/shared";
import type { Match, Player } from "../game/match.js";
import { clearByteHighlights, getByteHighlights, isByteTactic, type ByteTactic } from "./autopilot.js";

const STICKY_TTL_MS = 2 * 60 * 60 * 1000; // 2 giờ theo byte-spec §4 & §5

export interface ByteRosterRow {
  id: string;
  label: string;
  team: number;
  teamName: string;
  beast: AnimalId;
  rank: number;
  score: number;
  sold: number;
  isYou: boolean;
  done: boolean;
}

export interface ByteStatePayload {
  status: "waiting" | "playing" | "augment_vote" | "over";
  worldId: string;
  runId: string;
  moves: number;
  matchTimeSec: number;
  timeRemainingSec: number;
  mapId: MapId;
  mapName: string;
  mode: "duo" | "squad";
  callsign: string;
  myBeast: AnimalId;
  myTeam: number;
  myTeamName: string;
  myTeamSold: number;
  winTarget: number;
  currentTactic: ByteTactic;
  carryingTreasure: boolean;
  dazed: boolean;
  dead: boolean;
  weapon: string | null;
  skillName: string;
  skillReady: boolean;
  canUseSkill: boolean;
  canPassTreasure: boolean;
  canVoteAugment: boolean;
  augmentVote: {
    phase: number;
    tier: string;
    remainingSec: number;
    cards: { index: number; id: string; name: string; desc: string }[];
  } | null;
  treasures: { id: number; state: string; carrier: string | null; sellProgress: number }[];
  vaults: { team: number; teamName: string; sold: number; bank: number }[];
  roster: ByteRosterRow[];
  recentHighlights: string[];
  solanaProof: { seedCommit: string; seedReveal: string | null };
  won: boolean | null;
  finalScore: number;
}

export interface ByteRun {
  apiKey: string;
  runId: string;
  worldId: string;
  playerId: string;
  callsign: string;
  moves: number;
  lastMoveId?: string;
  createdAt: number;
  endedAt?: number;
  stickyState?: ByteStatePayload;
}

const byApiKey = new Map<string, ByteRun>();
const byWorld = new Map<string, Set<string>>(); // worldId -> Set<apiKey>

export function createByteRun(opts: { worldId: string; playerId: string; callsign: string }): ByteRun {
  sweepExpiredRuns();
  const apiKey = `bb_byte_${randomBytes(16).toString("hex")}`;
  const runId = `run_${randomBytes(6).toString("hex")}`;
  const run: ByteRun = {
    apiKey,
    runId,
    worldId: opts.worldId,
    playerId: opts.playerId,
    callsign: opts.callsign,
    moves: 0,
    createdAt: Date.now(),
  };
  byApiKey.set(apiKey, run);
  const set = byWorld.get(opts.worldId) ?? new Set<string>();
  set.add(apiKey);
  byWorld.set(opts.worldId, set);
  return run;
}

export function getByteRunByKey(apiKey: string): ByteRun | null {
  sweepExpiredRuns();
  return byApiKey.get(apiKey) ?? null;
}

export function countByteAgentsInWorld(worldId: string): number {
  return byWorld.get(worldId)?.size ?? 0;
}

function calcPlayerScore(m: Match, p: Player, winner: number): number {
  const sold = m.tr.telemetry.sold[p.team] ?? 0;
  const winBonus = winner >= 0 && winner === p.team ? 50 : 0;
  return sold * 100 + (p.mst.dazes ?? 0) * 10 + (p.mst.steals ?? 0) * 25 + winBonus;
}

/** Dựng payload JSON gọn nhẹ, tự giải thích, không có tác dụng phụ (side-effect-free) */
export function buildByteState(run: ByteRun, m: Match | null, forcedWinner?: number): ByteStatePayload {
  if (run.stickyState) return { ...run.stickyState, moves: run.moves };
  if (!m) {
    return {
      status: "over",
      worldId: run.worldId,
      runId: run.runId,
      moves: run.moves,
      matchTimeSec: 0,
      timeRemainingSec: 0,
      mapId: "harbor_sunset",
      mapName: "Unknown",
      mode: "duo",
      callsign: run.callsign,
      myBeast: "bear",
      myTeam: 0,
      myTeamName: TEAM_NAMES[0],
      myTeamSold: 0,
      winTarget: OBJECTIVE.winCount,
      currentTactic: "hunt_treasure",
      carryingTreasure: false,
      dazed: false,
      dead: false,
      weapon: null,
      skillName: "Skill",
      skillReady: false,
      canUseSkill: false,
      canPassTreasure: false,
      canVoteAugment: false,
      augmentVote: null,
      treasures: [],
      vaults: [],
      roster: [],
      recentHighlights: getByteHighlights(run.worldId),
      solanaProof: { seedCommit: "", seedReveal: null },
      won: false,
      finalScore: 0,
    };
  }

  const me = m.players.get(run.playerId);
  const myTeam = me?.team ?? 0;
  const myBeast: AnimalId = me?.animal ?? "bear";
  const isOver = m.state === "ended" || forcedWinner !== undefined;
  const winner = forcedWinner ?? (isOver ? m.vaults.slice().sort((a, b) => (m.tr.telemetry.sold[b.team] ?? 0) - (m.tr.telemetry.sold[a.team] ?? 0))[0]?.team ?? -1 : -1);

  const aug = (m as unknown as { aug: { phase: number; tier: string; remSec: number; cards: { id: string; name: string; desc: string }[] } | null }).aug;
  const status: ByteStatePayload["status"] = isOver
    ? "over"
    : m.state === "lobby"
      ? "waiting"
      : aug
        ? "augment_vote"
        : "playing";

  const rawRows = [...m.players.values()].map((p) => {
    const sold = m.tr.telemetry.sold[p.team] ?? 0;
    const score = calcPlayerScore(m, p, isOver ? winner : -1);
    return {
      id: p.id,
      label: p.name,
      team: p.team,
      teamName: TEAM_NAMES[p.team] ?? `Team ${p.team}`,
      beast: p.animal,
      score,
      sold,
      isYou: p.id === run.playerId,
      done: isOver,
    };
  });
  rawRows.sort((a, b) => b.score - a.score || b.sold - a.sold);
  const roster: ByteRosterRow[] = rawRows.map((r, i) => ({ ...r, rank: i + 1 }));

  const myRow = roster.find((r) => r.isYou);
  const myTeamSold = m.tr.telemetry.sold[myTeam] ?? 0;
  const skillDef = ANIMAL_SKILLS[myBeast];
  const skillReady = !!me && m.time >= me.skillCdUntil;
  const carryingTreasure = !!me && me.treasure != null;
  const dazed = !!me && m.isDazed(me);
  const dead = !!me && m.isDead(me);
  const weapon = me && (me.weaponHits > 0 || m.time < me.panUntil) ? me.weaponKind : null;
  const tactic: ByteTactic = me && isByteTactic(me.byteTactic) ? me.byteTactic : "hunt_treasure";

  const canUseSkill = status === "playing" && skillReady && !dazed && !dead;
  const canPassTreasure = status === "playing" && carryingTreasure && !dazed && !dead;
  const canVoteAugment = status === "augment_vote" && !!aug;

  const seedReveal = isOver ? (m as unknown as { salt?: string }).salt ?? null : null;
  const won = isOver ? (winner >= 0 && winner === myTeam) : null;
  const finalScore = myRow?.score ?? myTeamSold * 100;

  return {
    status,
    worldId: m.code,
    runId: run.runId,
    moves: run.moves,
    matchTimeSec: Math.round(m.time),
    timeRemainingSec: Math.max(0, Math.round(m.matchSec - m.time)),
    mapId: m.map.id,
    mapName: m.map.name,
    mode: m.mode,
    callsign: run.callsign,
    myBeast,
    myTeam,
    myTeamName: TEAM_NAMES[myTeam] ?? `Team ${myTeam}`,
    myTeamSold,
    winTarget: OBJECTIVE.winCount,
    currentTactic: tactic,
    carryingTreasure,
    dazed,
    dead,
    weapon,
    skillName: skillDef?.name ?? ANIMALS[myBeast].name,
    skillReady,
    canUseSkill,
    canPassTreasure,
    canVoteAugment,
    augmentVote: aug
      ? {
          phase: aug.phase,
          tier: aug.tier,
          remainingSec: Math.max(0, Math.round(aug.remSec)),
          cards: aug.cards.map((c, idx) => ({ index: idx, id: c.id, name: c.name, desc: c.desc })),
        }
      : null,
    treasures: m.tr.list.map((tr) => ({
      id: tr.id,
      state: tr.state,
      carrier: tr.carrier ? (m.players.get(tr.carrier)?.name ?? tr.carrier) : null,
      sellProgress: +tr.sellProgress.toFixed(2),
    })),
    vaults: m.vaults.map((v) => ({
      team: v.team,
      teamName: TEAM_NAMES[v.team] ?? `Team ${v.team}`,
      sold: m.tr.telemetry.sold[v.team] ?? 0,
      bank: Math.floor(v.bank),
    })),
    roster,
    recentHighlights: getByteHighlights(m.code),
    solanaProof: { seedCommit: m.seedCommit, seedReveal },
    won,
    finalScore,
  };
}

/** Chụp lại sticky-end state cho mọi Byte Agent trong phòng ngay khi trận kết thúc */
export function finalizeByteWorld(m: Match, winner: number) {
  const keys = byWorld.get(m.code);
  if (!keys) return;
  const now = Date.now();
  for (const k of keys) {
    const run = byApiKey.get(k);
    if (!run || run.stickyState) continue;
    run.endedAt = now;
    run.stickyState = buildByteState(run, m, winner);
  }
}

export function markByteRunEnded(run: ByteRun, m: Match | null) {
  if (run.stickyState) return;
  run.endedAt = Date.now();
  const base = buildByteState(run, m);
  run.stickyState = {
    ...base,
    status: "over",
    won: base.won ?? false,
    roster: base.roster.map((r) => ({ ...r, done: true })),
  };
}

function sweepExpiredRuns() {
  const cutoff = Date.now() - STICKY_TTL_MS;
  for (const [k, r] of byApiKey) {
    if (r.endedAt && r.endedAt < cutoff) {
      byApiKey.delete(k);
      const set = byWorld.get(r.worldId);
      if (set) {
        set.delete(k);
        if (set.size === 0) {
          byWorld.delete(r.worldId);
          clearByteHighlights(r.worldId);
        }
      }
    }
  }
}
