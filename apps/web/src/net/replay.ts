// Trình phát replay + killcam (V4 §3.9). Dùng chính GameScene: snapshot đọc từ file (hoặc bộ đệm client) thay vì WebSocket.
import { MAPS, mapForMode, decodeSnapshot, type MapId, type RosterEntry, type Snapshot } from "@bb/shared";
import * as THREE from "three";
import type { GameScene } from "../engine/scene";

export interface ReplayMarkT { t: number; k: "steal" | "sold" | "bounty" | "ringout" | "win"; team?: number; name?: string }
export interface ReplayData { mapId: MapId; night: boolean; snaps: Snapshot[]; marks: ReplayMarkT[]; truncated?: boolean }

const httpBase = () => {
  const u = import.meta.env.VITE_SERVER_URL as string | undefined;
  return u ? u.replace(/^ws/, "http").replace(/\/ws$/, "") : location.origin;
};
/** Tải + giải nén + giải mã file replay do server ghi (định dạng BBR1, xem apps/server/src/replay.ts) */
export async function fetchReplay(id: string): Promise<ReplayData> {
  // Thử tối đa 3 lần: lỗi mạng thoáng qua hoặc proxy cắt giữa chừng không nên làm mất replay
  let raw: Uint8Array<ArrayBuffer> | null = null, lastErr = "";
  for (let i = 0; i < 3 && !raw; i++) {
    if (i) await new Promise((r) => setTimeout(r, 600 * i));
    let r: Response;
    try { r = await fetch(`${httpBase()}/replay/${encodeURIComponent(id)}`, { cache: "no-store" }); } catch { lastErr = `Không kết nối được máy chủ tại ${httpBase()} để tải replay`; continue; }
    if (r.status === 404) throw new Error("Replay không còn trên máy chủ (hết hạn sau 48 giờ, hoặc máy chủ chưa kịp lưu)");
    if (!r.ok) { lastErr = `Máy chủ trả mã ${r.status} khi tải replay`; continue; }
    try { raw = new Uint8Array(await r.arrayBuffer()); } catch { lastErr = "Tải replay bị ngắt giữa chừng"; }
  }
  if (!raw) throw new Error(lastErr || "Không tải được replay");
  // file replay là gzip (1f 8b). Nếu nhận về trang HTML thì địa chỉ /replay chưa được chuyển tiếp tới máy chủ game
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) throw new Error("Máy chủ không trả về file replay. Cần chuyển tiếp đường /replay tới máy chủ game");
  try {
    const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    return parseReplay(buf);
  } catch (e) { throw new Error(`File replay bị hỏng hoặc không giải nén được. ${(e as Error).message}`); }
}
export function parseReplay(buf: ArrayBuffer): ReplayData {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  if (String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== "BBR1") throw new Error("File replay không hợp lệ");
  const hl = v.getUint32(4, true), dec = new TextDecoder();
  const header = JSON.parse(dec.decode(u8.subarray(8, 8 + hl)));
  let o = 8 + hl, roster: RosterEntry[] = [];
  const snaps: Snapshot[] = [], marks: ReplayMarkT[] = [];
  while (o + 5 <= buf.byteLength) {
    const type = v.getUint8(o), len = v.getUint32(o + 1, true); o += 5;
    if (o + len > buf.byteLength) break;
    const part = u8.subarray(o, o + len); o += len;
    if (type === 0) roster = JSON.parse(dec.decode(part));
    else if (type === 1) snaps.push(decodeSnapshot(part.slice().buffer, roster));
    else if (type === 2) marks.push(JSON.parse(dec.decode(part)));
  }
  return { mapId: header.mapId, night: !!header.night, snaps, marks, truncated: !!header.truncated };
}

/** Phát một dãy snapshot theo thời gian thực (có tốc độ, tạm dừng, tua) */
export class ReplayPlayer {
  playing = true; speed = 1; simT: number; idx = 0; ended = false;
  constructor(private gs: GameScene, public snaps: Snapshot[], private onEnd?: () => void, private endT = Infinity) {
    this.simT = snaps[0]?.time ?? 0;
  }
  get start() { return this.snaps[0]?.time ?? 0; }
  get end() { return Math.min(this.snaps[this.snaps.length - 1]?.time ?? 0, this.endT); }
  seek(t: number) {
    this.gs.replayEnd();
    let i = 0; while (i < this.snaps.length - 1 && this.snaps[i].time < t) i++;
    this.idx = Math.max(0, i - 1); this.simT = this.snaps[this.idx]?.time ?? t; this.ended = false;
    this.pushDue(0);
  }
  private pushDue(_dt: number) {
    while (this.idx < this.snaps.length && this.snaps[this.idx].time <= this.simT) this.gs.replayPush(this.snaps[this.idx++]);
  }
  tick(dt: number) {
    if (this.ended) return;
    if (this.playing) this.simT += dt * this.speed;
    this.pushDue(dt);
    if (this.simT >= this.end) { this.ended = true; this.playing = false; this.onEnd?.(); }
  }
}

const MARK_LABEL: Record<ReplayMarkT["k"], string> = { steal: "Cướp két", sold: "Bán rương", bounty: "Treo thưởng", ringout: "Rơi khỏi map", win: "Chiến thắng" };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Thanh điều khiển replay trên màn hình; trả hàm thoát */
export function openReplay(gs: GameScene, data: ReplayData, onExit: () => void): () => void {
  const arena = mapForMode(MAPS[data.mapId], data.snaps[0]?.vaults.length === 2 ? "squad" : "duo");
  const gameMode = data.snaps[0]?.modeState?.mode;
  if (gs.mapDef.id !== data.mapId || gs.mapDef.vaults.length !== arena.vaults.length || gs.gameMode !== gameMode) {
    gs.buildMap(arena, gameMode);
  }
  gs.reset(); gs.setNight(data.night);
  const savedId = gs.myId; gs.myId = ""; // chế độ xem: camera bám người được chọn (Tab đổi)
  const pl = new ReplayPlayer(gs, data.snaps);
  const ids = () => [...new Set(data.snaps[pl.idx]?.players.map((p) => p.id).filter((x) => !x.startsWith("decoy")) ?? [])];
  let follow = 0;
  const setFollow = () => { const l = ids(); gs.followOverride = l.length ? l[((follow % l.length) + l.length) % l.length] : null; };
  const bar = document.createElement("div"); bar.id = "replayBar";
  bar.innerHTML = `<div class="rp-seek-row"><button type="button" class="primary" data-a="play" data-pause>Tạm dừng</button><input type="range" min="0" max="1000" value="0" data-a="seek"><span class="rp-t">0:00</span></div>
    <div class="rp-ctrl-row"><div class="rp-speeds" data-a="speeds">${[0.25, 0.5, 1, 2, 4].map((v) => `<button type="button" data-spd="${v}" class="${v === 1 ? "on" : ""}">${v}×</button>`).join("")}</div>
    <div class="rp-acts"><button type="button" data-a="who">Đổi góc</button><button type="button" data-a="free">Camera tự do</button><button type="button" data-a="clip"><span>Quay clip 10s</span></button><button type="button" class="danger" data-a="exit">Thoát</button></div></div>
    <div class="rp-marks"></div>`;
  document.body.appendChild(bar);
  const q = <T extends HTMLElement>(a: string) => bar.querySelector<T>(`[data-a="${a}"]`)!;
  const seek = q<HTMLInputElement>("seek"), tEl = bar.querySelector<HTMLElement>(".rp-t")!;
  const t0 = pl.start, span = Math.max(1, pl.end - t0);
  q("play").onclick = () => { pl.playing = !pl.playing; if (pl.ended) { pl.seek(t0); pl.playing = true; } q("play").textContent = pl.playing ? "Tạm dừng" : "Phát"; };
  bar.querySelectorAll<HTMLButtonElement>("[data-spd]").forEach((b) => b.onclick = () => {
    pl.speed = Number(b.dataset.spd);
    bar.querySelectorAll("[data-spd]").forEach((x) => x.classList.toggle("on", x === b));
  });
  seek.oninput = () => { pl.seek(t0 + (Number(seek.value) / 1000) * span); setFollow(); };
  q("who").onclick = () => { follow++; setFollow(); if (gs.freeCam) q("free").click(); };
  // Camera tự do: WASD/mũi tên lên-xuống di chuyển theo hướng nhìn, Q/E hạ/nâng
  const held = new Set<string>();
  q("free").onclick = () => {
    if (gs.freeCam) { gs.freeCam = null; q("free").textContent = "Camera tự do"; return; }
    const f = gs.animalPos(gs.followOverride ?? "");
    gs.freeCam = new THREE.Vector3(f?.[0] ?? 0, (f?.[1] ?? 0) + 1, f?.[2] ?? 0); q("free").textContent = "Bám thú";
  };
  q("exit").onclick = () => exit();
  q("clip").onclick = async () => {
    const b = q("clip"), lbl = b.querySelector("span")!;
    if (b.dataset.rec) return;
    const cv = gs.renderer.domElement as HTMLCanvasElement;
    if (!cv.captureStream || typeof MediaRecorder === "undefined") { lbl.textContent = "Trình duyệt không hỗ trợ"; return; }
    b.dataset.rec = "1"; lbl.textContent = "Đang quay…";
    const rec = new MediaRecorder(cv.captureStream(30), { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
    const parts: Blob[] = []; rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    rec.onstop = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(parts, { type: "video/webm" })); a.download = `bandit-beasts-clip-${Date.now()}.webm`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); delete b.dataset.rec; lbl.textContent = "Quay clip 10s"; };
    pl.playing = true; q("play").textContent = "Tạm dừng";
    rec.start(); setTimeout(() => rec.state !== "inactive" && rec.stop(), 10_000);
  };
  const mk = bar.querySelector<HTMLElement>(".rp-marks")!;
  for (const m of data.marks) {
    const b = document.createElement("button"); b.className = "rp-mark"; b.dataset.k = m.k;
    const t = document.createElement("b"); t.textContent = fmt(Math.max(0, m.t)); const l = document.createElement("span"); l.textContent = MARK_LABEL[m.k];
    b.append(t, " ", l); if (m.name) b.append(` · ${m.name}`);
    b.onclick = () => { pl.seek(Math.max(t0, m.t - 3)); pl.playing = true; q("play").textContent = "Tạm dừng"; setFollow(); };
    mk.appendChild(b);
  }
  let raf = 0, last = performance.now(), alive = true;
  const loop = (now: number) => {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    pl.tick(dt);
    if (!gs.followOverride) setFollow();
    if (gs.freeCam) {
      const sp = (held.has("ShiftLeft") ? 24 : 10) * dt, fw = (held.has("KeyW") ? 1 : 0) - (held.has("KeyS") ? 1 : 0), st = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0);
      const s = Math.sin(gs.camYaw), c = Math.cos(gs.camYaw);
      gs.freeCam.x += (s * fw - c * st) * sp; gs.freeCam.z += (c * fw + s * st) * sp;
      gs.freeCam.y += ((held.has("KeyE") ? 1 : 0) - (held.has("KeyQ") ? 1 : 0)) * sp;
    }
    seek.value = String(Math.round(((pl.simT - t0) / span) * 1000)); tEl.textContent = `${fmt(pl.simT - t0)} / ${fmt(span)}`;
    if (pl.ended) q("play").textContent = "Phát";
    raf = requestAnimationFrame(loop);
  };
  const keyUp = (e: KeyboardEvent) => held.delete(e.code);
  const key = (e: KeyboardEvent) => {
    held.add(e.code);
    if (e.code === "Tab") { e.preventDefault(); follow++; setFollow(); }
    else if (e.code === "Space") { e.preventDefault(); q("play").click(); }
    else if (e.code === "ArrowLeft") gs.camYaw += 0.15;
    else if (e.code === "ArrowRight") gs.camYaw -= 0.15;
    else if (e.code === "Escape") exit();
  };
  addEventListener("keydown", key); addEventListener("keyup", keyUp);
  function exit() {
    if (!alive) return; alive = false; cancelAnimationFrame(raf); removeEventListener("keydown", key); removeEventListener("keyup", keyUp); bar.remove();
    gs.replayEnd(); gs.reset(); gs.myId = savedId; onExit();
  }
  setFollow(); pl.seek(t0); raf = requestAnimationFrame(loop);
  return exit;
}

/** Killcam: phát lại ~4s cuối từ góc kẻ tấn công, từ bộ đệm snapshot phía client */
export function startKillcam(gs: GameScene, buf: Snapshot[], attackerId: string, onEnd: () => void): () => void {
  const snaps = buf.slice();
  const el = document.createElement("div"); el.id = "killcam"; el.textContent = "KILLCAM"; document.body.appendChild(el);
  const pl = new ReplayPlayer(gs, snaps, () => stop());
  pl.seek(pl.start);
  gs.followOverride = attackerId;
  let raf = 0, last = performance.now(), alive = true;
  const loop = (now: number) => { if (!alive) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; pl.tick(dt); raf = requestAnimationFrame(loop); };
  function stop() { if (!alive) return; alive = false; cancelAnimationFrame(raf); el.remove(); gs.replayEnd(); onEnd(); }
  raf = requestAnimationFrame(loop);
  return stop;
}
