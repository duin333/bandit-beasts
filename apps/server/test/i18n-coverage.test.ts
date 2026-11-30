// X4: mọi chuỗi cố định server gửi cho người chơi (toast / lỗi) phải có bản dịch trong từ điển client.
// Chuỗi có tham số (`${...}`) phải khớp một PATTERN regex. Test này bắt lỗi "sửa câu ở server làm vỡ bản dịch".
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { AUGMENTS, EVENTS, TEAM_NAMES } from "@bb/shared";
import { MOBILE_EVENT_HINTS } from "../../web/src/i18n/mobile-copy.ts";

const web = join(import.meta.dirname, "../../web/src");
const dictSrc = readFileSync(join(web, "i18n/i18n-dict.ts"), "utf8");
const i18nSrc = readFileSync(join(web, "i18n/i18n.ts"), "utf8");
const keys = new Set<string>();
for (const line of dictSrc.split("\n")) { const p = line.split(" | ").map((x) => x.trim()); if (p.length === 5 && p.every(Boolean)) keys.add(p[0]); }
const mobileCopy = [
  "CHỌN LÕI", "Đã chọn", "Lõi Bản Đồ", "Lõi Bạc", "Lõi Vàng", "Lõi Kim Cương",
  "Phòng chờ", "Rời phòng", "Bắt đầu", "Đội bạn thắng", "Hòa trận!", "Két", "Về trang chủ",
  "Kiểm tra kết quả", "Mã xác minh khớp", "Mã xác minh không khớp", "lần thả rương", "lần cướp két",
  "Cài Bandit Beasts", "Chia sẻ → Thêm vào màn hình chính", "Cài ứng dụng", "Đang kết nối lại…",
  ...TEAM_NAMES,
  ...Object.values(MOBILE_EVENT_HINTS),
  ...[...AUGMENTS, ...Object.values(EVENTS)].flatMap(({ name, desc }) => [name, desc]),
];
for (const source of mobileCopy) assert.ok(keys.has(source), `Mobile copy is missing one or more translations: ${source}`);
const patterns = [...i18nSrc.matchAll(/\[\/(\^.+?\$)\/,\s*\["/g)].map((m) => new RegExp(m[1]));
const srv = join(import.meta.dirname, "../src");
const missing: string[] = [];
let n = 0, dyn = 0;
const strip = (s: string) => s.replace(/^[\p{Extended_Pictographic}️\s]+/u, "").trim();
function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walkTs(p));
    else if (e.name.endsWith(".ts")) out.push(p);
  }
  return out;
}
for (const f of walkTs(srv)) {
  const src = readFileSync(f, "utf8");
  const re = /(?:msg:\s*|toastTeam\([^,]+,\s*|toastAll\(|\berr\("[A-Z_]+",\s*)(`[^`]*`|"[^"\n]*")/g;
  for (const m of src.matchAll(re)) {
    const raw = m[1].slice(1, -1);
    n++;
    const full = raw, bare = strip(raw);
    if (raw.includes("${")) {
      dyn++;
      // thử khớp pattern với ví dụ đã thay tham số bằng "X"
      const sample = raw.replace(/\$\{[^}]*\}/g, "1");
      if (![sample, strip(sample)].some((s) => patterns.some((p) => p.test(s)))) missing.push(`${f}: (có tham số) ${raw}`);
    } else if (!keys.has(full) && !keys.has(bare)) missing.push(`${f}: ${raw}`);
  }
}
if (missing.length) { console.log(`Thiếu bản dịch (${missing.length}/${n}):\n` + missing.join("\n")); }
assert.equal(missing.length, 0, "còn chuỗi server chưa có bản dịch");
console.log(`✅ i18n: ${n} chuỗi server (${dyn} có tham số) đều có bản dịch`);
