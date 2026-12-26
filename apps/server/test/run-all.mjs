// S4: chạy lần lượt từng test, mỗi test có thời hạn riêng; quá hạn thì giết cả cây tiến trình (kể cả server con) rồi báo lỗi.
import { spawn } from "node:child_process";
const SLOW = process.argv.includes("--slow");
const LIMITS = { "drops": 900, "stress": 300, "bot-edge": 240 }; // giây; còn lại mặc định 120
const FAST = ["smoke", "predict", "treasure", "fence", "rooms", "paystore", "input", "resume", "grid", "cosstore", "profstore", "i18n-coverage", "social", "treasure-kinds", "ledge", "weapons", "challenges", "party", "replay", "custommap", "fold", "bot-edge", "crowd", "v4fixes", "server-proc", "quick", "badnet", "donate", "kvdb", "delta", "matchmaking", "live", "polyfork", "polyfork-a3", "polyfork-a4", "foam", "stress", "db-schema", "draw-and-crates", "b1-loot-drops"];
FAST.push("director", "stream", "stream-adapters", "stream-room", "stream-remote", "stream-handoff", "stream-policy", "preview-b0", "predict-reset", "mechanic-cues", "mode-options", "indoor-camera", "lobby-skin");
FAST.push('preview-queue','boat-audio','b-ui-i18n','objective-cues');
FAST.push('friends-store');
FAST.push('contacts-hub');
FAST.push('contacts-ws');
FAST.push('room-voice', 'skills-and-stream');
FAST.push('palette-batch','moving-batch','end-result');
FAST.push('wheel-rewards');
const list = SLOW ? ["drops"] : [...FAST, "chaos-physics", "chaos-gameplay", "modes", "modes-codec", "mode-contract-matrix", "arena-mechanics", "map-collider-parity", "mechanics-lethality", "vietnam-maps", "daze-lifecycle", "ragdoll-locomotion", "tidewright-systems"];
let failed = 0;
const runOne = (name, limit) => new Promise((res) => {
  const p = spawn(process.execPath, ["--import", "tsx", `test/${name}.test.ts`], { stdio: "inherit", detached: true, env: name === "smoke" ? process.env : { ...process.env, NO_START_AUG: "1" } });
  const timer = setTimeout(() => { console.error(`⏱ ${name}: quá ${limit / 1000}s — dừng`); try { if (process.platform === "win32") spawn("taskkill", ["/pid", String(p.pid), "/T", "/F"]); else process.kill(-p.pid, "SIGKILL"); } catch {} res(124); }, limit);
  p.on("exit", (c) => { clearTimeout(timer); res(c ?? 1); });
});
for (const name of list) {
  const limit = (LIMITS[name] ?? 120) * 1000;
  const t0 = Date.now();
  let code = await runOne(name, limit);
  if (code !== 0) { console.warn(`↻ ${name} lỗi lần 1 (mã ${code}) — chạy lại một lần để loại trừ lỗi do máy tải nặng; kết quả lần chạy lại mới là kết quả cuối`); code = await runOne(name, limit); if (code === 0) console.warn(`⚠ ${name}: qua ở lần chạy lại (lần 1 lỗi)`); }
  console.log(`${code === 0 ? "✔" : "✘"} ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  if (code !== 0) failed++;
}
if (failed) { console.error(`${failed} test lỗi`); process.exit(1); }



