// V4 §8 G2: báo cáo dung lượng build và cảnh báo khi gói tải ban đầu vượt ngân sách.
// Chạy sau `npm run build -w apps/web`:  node scripts/size-report.mjs
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
const dist = join(import.meta.dirname, "../apps/web/dist");
if (!existsSync(dist)) { console.error("Chưa có apps/web/dist — chạy build trước"); process.exit(2); }
const BUDGET_INITIAL_JS_GZ = 480 * 1024; // gói JS tải ngay khi mở trang (không tính tải trễ: rapier, solana, editor...)
const html = readFileSync(join(dist, "index.html"), "utf8");
const initial = new Set([...html.matchAll(/assets\/([\w.-]+\.(?:js|css))/g)].map((m) => m[1]));
let initGz = 0;
const rows = [];
for (const f of readdirSync(join(dist, "assets")).filter((x) => /\.(js|css)$/.test(x))) {
  const buf = readFileSync(join(dist, "assets", f));
  const gz = gzipSync(buf).length;
  const isInit = initial.has(f);
  if (isInit) initGz += gz;
  rows.push({ f, raw: buf.length, gz, isInit });
}
rows.sort((a, b) => b.gz - a.gz);
console.log("Chunk".padEnd(34), "Thô".padStart(10), "Gzip".padStart(10), " Tải ngay");
for (const r of rows) console.log(r.f.padEnd(34), `${(r.raw / 1024).toFixed(0)} KB`.padStart(10), `${(r.gz / 1024).toFixed(0)} KB`.padStart(10), r.isInit ? "  ✔" : "");
console.log(`\nTải ngay (JS+CSS, gzip): ${(initGz / 1024).toFixed(0)} KB / ngân sách ${(BUDGET_INITIAL_JS_GZ / 1024).toFixed(0)} KB`);
const rap = rows.find((r) => r.f.startsWith("rapier"));
console.log(rap ? `Rapier (${(rap.gz / 1024).toFixed(0)} KB gzip) ${rap.isInit ? "ĐANG TẢI NGAY — sai" : "tải trễ, chỉ khi đồ hoạ cao"}` : "");
if (initGz > BUDGET_INITIAL_JS_GZ || rap?.isInit) { console.error("✘ vượt ngân sách"); process.exit(1); }
console.log("✔ trong ngân sách");
