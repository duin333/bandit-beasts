// V4 T1/T2/T6: "Chơi ngay" ghép phòng công khai đang chờ hoặc dựng phòng có bot rồi tự bắt đầu; "Luyện tập" vào trận ngay với bot.
import assert from "node:assert/strict";
import { ELO, eloDelta, regionOfTz } from "@bb/shared";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";

const PORT = 28000 + Math.floor(Math.random() * 1500);
const dir = mkdtempSync(join(tmpdir(), "bbq-"));
const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: new URL("..", import.meta.url).pathname,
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
  const a = mk("10.0.1.1"), b = mk("10.0.1.2"), c = mk("10.0.1.3"), d = mk("10.0.1.4");
  await Promise.all([a.wait("welcome"), b.wait("welcome"), c.wait("welcome"), d.wait("welcome")]);
  // A (châu Á) tạo phòng; B cùng vùng ghép vào; C (châu Mỹ) KHÔNG bị ghép vào phòng mới chỉ có 1 người khác vùng... (phòng A lúc này có 1 người)
  a.send({ t: "quick", name: "Alpha", animal: "bear", region: "asia", fid: "fidaaaaaaaa1" });
  const la = await a.wait("lobby");
  c.send({ t: "quick", name: "Gamma", animal: "cat", region: "am", fid: "fidcccccccc3" });
  const lc = await c.wait("lobby");
  assert.notEqual(lc.code, la.code, "khác vùng và phòng mới có 1 người → dựng phòng riêng");
  b.send({ t: "quick", name: "Beta", animal: "fox", region: "asia", fid: "fidbbbbbbbb2" });
  const lb = await b.wait("lobby");
  assert.equal(lb.code, la.code, "cùng vùng → ghép vào phòng của A");
  // phòng A đã có 2 người: D (châu Âu) được phép ghép vào vì phòng đủ đông, khi phòng cùng vùng của D không có
  d.send({ t: "quick", name: "Delta", animal: "dog", region: "eu", fid: "fiddddddddd4" });
  const ld = await d.wait("lobby");
  assert.ok([la.code, lc.code].includes(ld.code) === false || ld.code === la.code, "D vào phòng đủ đông khi không có phòng cùng vùng");
  assert.equal(ld.code, la.code, "phòng có ≥2 người được dùng làm phương án cuối");
  // bot luôn ghi rõ là bot
  const st = await a.wait("start", 15000);
  const last = [...a.msgs].reverse().find((x) => x.t === "lobby");
  const bots = last.players.filter((p: any) => /^Bot /.test(p.name));
  assert.ok(bots.length >= 1 && bots.every((p: any) => p.bot !== false), "bot ghi rõ tên Bot");
  void st;
  console.log("matchmaking OK: cùng vùng ưu tiên, khác vùng chỉ khi phòng đủ đông, bot ghi rõ");
  done();
} catch (e) { done(e); }
assert.equal(regionOfTz("Asia/Ho_Chi_Minh"), "asia"); assert.equal(regionOfTz("Europe/Paris"), "eu"); assert.equal(regionOfTz("America/Sao_Paulo"), "am");
assert.equal(regionOfTz("Australia/Sydney"), "oc"); assert.equal(regionOfTz(""), "other"); assert.equal(regionOfTz(undefined), "other");
// Elo: thắng đối thủ cùng trình +; thua −; tổng Elo của 2 đội cùng trình ≈ 0; đánh toàn bot ít điểm hơn
const ranks = [0, 1, 2, 3], avg = [1000, 1000, 1000, 1000];
const win = eloDelta(1000, 0, ranks, avg, [false, false, false, false]), lose = eloDelta(1000, 3, ranks, avg, [false, false, false, false]);
assert.ok(win > 0 && lose < 0 && Math.abs(win + lose) < 1e-9 + 0.0001, `win ${win} lose ${lose}`);
assert.ok(Math.abs(eloDelta(1000, 0, ranks, avg, [false, true, true, true])) < Math.abs(win), "thắng bot ít điểm hơn");
assert.ok(eloDelta(1400, 0, ranks, avg, [false, false, false, false]) < win, "người mạnh thắng người yếu được ít điểm hơn");
assert.ok(ELO.closeBand > 0);
console.log("✅ Elo + vùng: tính đúng");

// Elo ẩn được cập nhật khi trận kết thúc (đội thắng +, đội thua −), chỉ cho người thật
{
  const { mkdtempSync } = await import("node:fs"); const { tmpdir } = await import("node:os"); const { join } = await import("node:path");
  process.env.ELOSTORE_FILE = join(mkdtempSync(join(tmpdir(), "elo-")), "e.json"); process.env.REPLAY_OFF = "1"; process.env.FANSTORE_FILE = join(mkdtempSync(join(tmpdir(), "elf-")), "f.json");
  const { PROFILES } = await import("@bb/shared");
  const { Match } = await import("../src/match.ts"); const { getElo } = await import("../src/elostore.ts");
  const m = new Match("ELO1", "solo", "h0", true, PROFILES.hackathon_full, () => {});
  for (let i = 0; i < 2; i++) { const p = m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {}) as { team: number }; p.team = i; m.ratingKeys.set(`h${i}`, `f:fidelo000000${i}`); }
  await m.start("h0"); clearInterval((m as any).loop);
  m.vaults[0].bank = 5; m.vaults[1].bank = 0; m.vaults[2].bank = 3; m.vaults[3].bank = 2;
  (m as any).end(0);
  assert.ok(getElo("f:fidelo0000000") > 1000 && getElo("f:fidelo0000001") < 1000, `Elo thắng ${getElo("f:fidelo0000000")} thua ${getElo("f:fidelo0000001")}`);
  console.log("✅ Elo cập nhật cuối trận");
  process.exit(0);
}
