// V4 T1/T2/T6: "Chơi ngay" ghép phòng công khai đang chờ hoặc dựng phòng có bot rồi tự bắt đầu; "Luyện tập" vào trận ngay với bot.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";

const PORT = 28000 + Math.floor(Math.random() * 1500);
const dir = mkdtempSync(join(tmpdir(), "bbq-"));
const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: new URL("..", import.meta.url),
  env: { ...process.env, PORT: String(PORT), REPLAY_DIR: dir, DATA_DIR: dir, PROFILE: "hackathon_full" }, stdio: ["ignore", "pipe", "pipe"] });
let log = ""; child.stdout.on("data", (d) => (log += d)); child.stderr.on("data", (d) => (log += d));
const done = (e?: unknown) => { child.kill("SIGKILL"); if (e) { console.error(log); throw e; } };
try {
  for (let i = 0; i < 100 && !log.includes("Bandit Beasts server"); i++) await new Promise((r) => setTimeout(r, 100));
  const mk = (ip: string) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { "x-forwarded-for": ip } });
    const msgs: any[] = [];
    ws.on("message", (d, bin) => { if (!bin) msgs.push(JSON.parse(d.toString())); });
    return { ws, msgs, send: (o: unknown) => ws.send(JSON.stringify(o)), wait: async (t: string, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const m = msgs.find((x) => x.t === t); if (m) return m; await new Promise((r) => setTimeout(r, 50)); } throw new Error("chờ " + t + " quá hạn"); } };
  };
  const a = mk("10.0.0.1"), b = mk("10.0.0.2"), c = mk("10.0.0.3");
  await Promise.all([a.wait("welcome"), b.wait("welcome"), c.wait("welcome")]);
  const t0 = Date.now();
  a.send({ t: "quick", name: "Alpha", animal: "bear" });
  const la = await a.wait("lobby");
  b.send({ t: "quick", name: "Beta", animal: "fox" }); // vào ngay khi phòng của A còn chờ
  const lb = await b.wait("lobby");
  assert.equal(lb.code, la.code, "B phải ghép vào phòng của A");
  const st = await a.wait("start", 15000);
  assert.ok(Date.now() - t0 < 10000, "vào trận trong dưới 10 giây, mất " + (Date.now() - t0) + "ms");
  assert.equal(st.mode, "squad");
  const lastLobby = [...a.msgs].reverse().find((x) => x.t === "lobby");
  assert.deepEqual([0, 1].map(team => lastLobby.players.filter((p: { team: number }) => p.team === team).length), [4, 4]);
  assert.equal(st.target, 3);
  // luyện tập: phòng riêng, tự bắt đầu, không bị C ghép
  c.send({ t: "practice", name: "Gamma", animal: "cat" });
  const lc = await c.wait("lobby");
  assert.notEqual(lc.code, la.code);
  await c.wait("start", 8000);
  const d = mk("10.0.0.4"); await d.wait("welcome");
  d.send({ t: "quick", name: "Delta", animal: "dog" });
  const ld = await d.wait("lobby");
  assert.notEqual(ld.code, lc.code, "người vào nhanh không bị ghép vào phòng luyện tập");
  console.log("quick OK: ghép phòng, bot lấp chỗ, vào trận " + (Date.now() - t0) + "ms, luyện tập riêng");
  done();
} catch (e) { done(e); }
