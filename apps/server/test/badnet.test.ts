// V4 D3: mạng xấu — proxy giả lập trễ 150 ms ± 30 ms (đảo thứ tự được), mất 5% gói snapshot. Kiểm tra: kết nối bền, vẫn nhận đủ tỉ lệ snapshot,
// server nhận đầu vào qua mạng xấu (người chơi di chuyển được). Không đo sai lệch dự đoán phía client (cần trình duyệt).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket, { WebSocketServer } from "ws";
import { decodeSnapshot, SNAP_TAG } from "@bb/shared";

const PORT = 29000 + Math.floor(Math.random() * 500), PROXY = PORT + 600;
const dir = mkdtempSync(join(tmpdir(), "bbn-"));
const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: new URL("..", import.meta.url),
  env: { ...process.env, PORT: String(PORT), REPLAY_DIR: dir, PROFSTORE_FILE: join(dir, "p.json"), PROFILE: "hackathon_full" }, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; child.stdout.on("data", (d) => (log += d)); child.stderr.on("data", (d) => (log += d));
const done = (e?: unknown) => { child.kill("SIGKILL"); if (e) { console.error(log); throw e; } };
const jitter = () => 150 + (Math.random() * 60 - 30);
try {
  for (let i = 0; i < 100 && !log.includes("Bandit Beasts server"); i++) await new Promise((r) => setTimeout(r, 100));
  // proxy WS: client ⇄ proxy ⇄ server, mỗi tin bị trễ ngẫu nhiên; tin nhị phân (snapshot) từ server mất 5%
  const http = createServer(); const wss = new WebSocketServer({ server: http, path: "/ws" });
  let dropped = 0, passed = 0;
  wss.on("connection", (c) => {
    const up = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); const q: [Buffer | string, boolean][] = [];
    up.on("open", () => q.splice(0).forEach(([d, b]) => up.send(d, { binary: b })));
    c.on("message", (d, bin) => setTimeout(() => (up.readyState === 1 ? up.send(d as Buffer, { binary: bin }) : q.push([d as Buffer, bin])), jitter()));
    up.on("message", (d, bin) => { if (bin && Math.random() < 0.05) { dropped++; return; } if (bin) passed++; setTimeout(() => c.readyState === 1 && c.send(d as Buffer, { binary: bin }), jitter()); });
    c.on("close", () => up.close()); up.on("close", () => c.close());
  });
  await new Promise<void>((r) => http.listen(PROXY, r));
  const ws = new WebSocket(`ws://127.0.0.1:${PROXY}/ws`);
  const msgs: any[] = []; let snaps = 0; let firstT = 0, lastT = 0, moved = 0, keyframes = 0, maxAck = 0; let p0: number[] | null = null; let myId = "";
  ws.on("message", (d, bin) => {
    if (!bin) { const m = JSON.parse(d.toString()); msgs.push(m); if (m.t === "welcome") myId = m.id; return; }
    snaps++;
    // Packet loss breaks delta chains. Measure positions only from independent keyframes,
    // while counting every packet for the snapshot-rate assertion below.
    const b = d as Buffer;
    if (b[0] !== SNAP_TAG) return;
    try {
      const roster = [...msgs].reverse().find((m) => m.t === "roster")?.entries;
      if (!roster) return;
      const s = decodeSnapshot(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, roster);
      const me = s.players.find(p => p.id === myId);
      if (!me) return;
      keyframes++; maxAck = Math.max(maxAck, s.ackSeq);
      if (!p0) p0 = me.p;
      else moved = Math.max(moved, Math.hypot(me.p[0] - p0[0], me.p[2] - p0[2]));
      if (!firstT) firstT = Date.now(); lastT = Date.now();
    } catch { /* roster/keyframe may arrive out of order through the proxy */ }
  });
  await new Promise((r) => ws.on("open", r));
  const send = (o: unknown) => ws.send(JSON.stringify(o));
  while (!myId) await new Promise((r) => setTimeout(r, 50));
  send({ t: "practice", name: "Net", animal: "bear" });
  const t0 = Date.now();
  while (!msgs.some((m) => m.t === "start") && Date.now() - t0 < 12000) await new Promise((r) => setTimeout(r, 100));
  assert.ok(msgs.some((m) => m.t === "start"), "vẫn vào được trận qua mạng xấu");
  let seq = 0; const driveAt = Date.now();
  const iv = setInterval(() => {
    // Turn periodically so this network test does not depend on one obstacle-free spawn ray.
    const [mx, mz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor((Date.now() - driveAt) / 2000) % 4];
    send({ t: "inputs", l: [{ seq: ++seq, mx, mz, yaw: Math.atan2(mx, mz), by: 0, jump: false, run: true, punch: false, grab: false, dive: false, interact: false, jp: false, pp: false, gp: false, dp: false }] });
  }, 50);
  const w0 = Date.now(), s0 = snaps; await new Promise((r) => setTimeout(r, 8000)); clearInterval(iv);
  const rate = (snaps - s0) / ((Date.now() - w0) / 1000);
  assert.ok(ws.readyState === 1, "kết nối còn sống");
  assert.ok(rate > 17 * 0.85 && rate <= 21, `tỉ lệ snapshot ${rate.toFixed(1)}/s (20/s trừ 5% mất)`);
  assert.ok(dropped > 0, "proxy có làm mất gói");
  assert.ok(keyframes >= 2 && maxAck > 0, "nhận keyframe hợp lệ và server đã xử lý đầu vào");
  assert.ok(moved > 3, `người chơi di chuyển được dù trễ + mất gói (đi ${moved.toFixed(1)} m)`);
  console.log(`badnet OK: ${rate.toFixed(1)} snapshot/s (mất ${dropped}/${dropped + passed}), đi ${moved.toFixed(1)} m, trễ 150±30 ms`);
  done(); process.exit(0);
} catch (e) { done(e); }
