// V4 §8 E1/E5/E3: server thật chạy như tiến trình riêng — tin quá lớn bị ngắt, /health có số liệu, SIGTERM tắt êm.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";

const PORT = 25000 + Math.floor(Math.random() * 3000);
const dir = mkdtempSync(join(tmpdir(), "bbsp-"));
// Windows terminates a process immediately on kill("SIGTERM"). Exercise the same handler via test-only IPC.
const onWindows = process.platform === "win32";
const entry = onWindows
  ? ["--input-type=module", "-e", 'process.once("message", () => process.emit("SIGTERM")); await import("./src/index.ts")']
  : ["src/index.ts"];
const child = spawn(process.execPath, ["--import", "tsx", ...entry], {
  cwd: new URL("..", import.meta.url),
  env: { ...process.env, PORT: String(PORT), REPLAY_DIR: dir, DATA_DIR: dir, PROFILE: "hackathon_full" },
  stdio: ["ignore", "pipe", "pipe", "ipc"],
});
let log = ""; child.stdout!.on("data", (d) => (log += d)); child.stderr!.on("data", (d) => (log += d));
const exited = new Promise<number | null>((r) => child.on("exit", (c) => r(c)));
const fail = (m: string) => { child.kill("SIGKILL"); throw new Error(m + "\n--- log ---\n" + log); };
for (let i = 0; i < 100 && !log.includes("Bandit Beasts server"); i++) await new Promise((r) => setTimeout(r, 100));
if (!log.includes("Bandit Beasts server")) fail("server không khởi động");

// E3: /health
const h = await (await fetch(`http://127.0.0.1:${PORT}/health`)).json() as Record<string, number | boolean>;
assert.equal(h.ok, true); assert.equal(typeof h.rssMB, "number"); assert.equal(h.players, 0);

// E1: tin 1 MB → server ngắt kết nối (maxPayload 64 KB)
const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
await new Promise((r, j) => { ws.on("open", r); ws.on("error", j); });
const closed = new Promise<number>((r) => ws.on("close", (c) => r(c)));
ws.send("x".repeat(1024 * 1024));
const code = await Promise.race([closed, new Promise<number>((r) => setTimeout(() => r(-1), 3000))]);
assert.equal(code, 1009, "tin quá lớn phải bị ngắt với mã 1009");

// E5: SIGTERM → thoát êm mã 0 trong vài giây
if (onWindows) child.send("shutdown"); else child.kill("SIGTERM");
const ec = await Promise.race([exited, new Promise<string>((r) => setTimeout(() => r("timeout"), 6000))]);
assert.equal(ec, 0, "SIGTERM phải thoát mã 0, nhận " + ec + "\n" + log);
console.log("server-proc OK (health, maxPayload 1009, shutdown êm)");
