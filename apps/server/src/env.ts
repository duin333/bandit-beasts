// Nạp file .env ở gốc repo (nếu có) trước mọi module khác. Biến đã đặt sẵn trong môi trường được ưu tiên.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const file = resolve(import.meta.dirname, "../../../.env");
if (existsSync(file)) {
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if (!v.startsWith('"') && !v.startsWith("'")) {
      const hashIdx = v.indexOf("#");
      if (hashIdx !== -1) v = v.slice(0, hashIdx).trim();
    } else {
      v = v.replace(/^["']|["']$/g, "");
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
  console.log("[env] đã nạp .env");
}
