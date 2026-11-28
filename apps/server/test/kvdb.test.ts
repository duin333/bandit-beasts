// E4: SQLite — nhập file JSON cũ một lần, không mất dữ liệu khi tiến trình bị giết đột ngột (SIGKILL), chữ ký thanh toán là khoá duy nhất giữa hai tiến trình.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "kv-"));

// 1) nhập JSON cũ một lần; lần mở sau không nhập lại (dữ liệu sửa trong DB được giữ)
const legacy = join(dir, "cos.json");
writeFileSync(legacy, JSON.stringify({ W1: ["frame:gold"] }));
const runChild = (code: string, env: Record<string, string>, kill = false) => new Promise<string>((res) => {
  const c = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", code], { cwd: process.cwd(), env: { ...process.env, ...env, NODE_NO_WARNINGS: "1" } });
  let out = ""; c.stdout.on("data", (d) => { out += d; if (kill && /WROTE/.test(out)) c.kill("SIGKILL"); });
  c.on("close", () => res(out));
});
const cosEnv = { COSSTORE_FILE: legacy };
let out = await runChild(`const s = await import("./src/storage/cosstore.ts"); console.log("OWN", JSON.stringify(s.ownedBy("W1")));`, cosEnv);
assert.match(out, /OWN \["frame:gold"\]/, "nhập từ JSON cũ");
// 2) ghi rồi bị SIGKILL ngay: dữ liệu vẫn còn (ghi giao dịch tức thời)
out = await runChild(`const s = await import("./src/storage/cosstore.ts"); s.grant("W2", "fx", "rainbow"); console.log("WROTE"); setInterval(() => {}, 1000);`, cosEnv, true);
assert.match(out, /WROTE/);
out = await runChild(`const s = await import("./src/storage/cosstore.ts"); console.log("OWN2", JSON.stringify(s.ownedBy("W2")));`, cosEnv);
assert.match(out, /OWN2 \["fx:rainbow"\]/, "không mất dữ liệu sau SIGKILL");
const db = new DatabaseSync(join(dir, "cos.sqlite"));
assert.equal((db.prepare("SELECT COUNT(*) c FROM kv WHERE ns='cos'").get() as { c: number }).c, 2);
console.log("✅ kvdb: nhập JSON cũ + sống sót sau SIGKILL");

// 3) hai tiến trình cùng dùng MỘT chữ ký: chỉ một bên thắng (khoá duy nhất)
const payEnv = { PAYSTORE_FILE: join(dir, "pay.json") };
const racer = `const s = await import("./src/storage/paystore.ts"); const n = s.issueNonce("W"); console.log("RES", s.consume("W", n, "SAMESIG"));`;
const results = await Promise.all([runChild(racer, payEnv), runChild(racer, payEnv), runChild(racer, payEnv)]);
const wins = results.filter((r) => /RES true/.test(r)).length;
assert.equal(wins, 1, `đúng 1 tiến trình dùng được chữ ký (thật ${wins})`);
console.log("✅ kvdb: chữ ký thanh toán là khoá duy nhất giữa các tiến trình");
process.exit(0);
