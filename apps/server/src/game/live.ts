import { CROWD, type LiveInfo } from "@bb/shared";
import type { Match } from "./match.js";

/** Màn "Xem trận": chỉ trận public đang chơi; trận private chỉ hiện cho cùng mạng. Sắp theo Hype rồi số khán giả. */
export const liveList = (all: Iterable<Match>, ip?: string): LiveInfo[] => [...all]
  .filter((m) => m.state === "playing" && (m.visibility === "public" || (ip !== undefined && m.ipKey === ip)))
  .map((m): LiveInfo => ({
    code: m.code, name: m.roomName || `Phòng ${m.code}`, host: m.hostName(), map: m.map.id, mode: m.mode, teamFormat: m.teamFormat,
    timeLeft: Number.isFinite(m.durationSec) ? Math.max(0, Math.round(m.durationSec - m.time)) : -1, banks: m.vaults.map((v) => Math.floor(v.bank)),
    viewers: m.spectators.size, hype: Math.round(m.crowd.hype), hypeMax: CROWD.hypeMax,
    donate: m.donate.on && !m.donate.paused, region: m.region, humans: m.humans().length, locked: m.locked,
  }))
  .sort((a, b) => b.hype - a.hype || b.viewers - a.viewers)
  .slice(0, 50);

