#!/usr/bin/env node
/**
 * Mobile 3D Asset Size Audit & Compression Helper (Meshopt + WebP via gltf-transform).
 * Usage:
 *   node scripts/compress-mobile-assets.mjs          # Dry-run: report GLB counts & total size
 *   node scripts/compress-mobile-assets.mjs --apply  # Run gltf-transform optimize + webp (requires @gltf-transform/cli)
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_DIRS = [
  path.join(ROOT, "apps/web/public/models"),
  path.join(ROOT, "apps/web/public/assets/polyfork"),
];

const apply = process.argv.includes("--apply");

function walkGlb(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkGlb(full, out);
    else if (ent.isFile() && ent.name.toLowerCase().endsWith(".glb")) out.push(full);
  }
  return out;
}

const files = TARGET_DIRS.flatMap((d) => walkGlb(d));
let totalBefore = 0;
let totalAfter = 0;

for (const file of files) {
  const before = fs.statSync(file).size;
  totalBefore += before;
  if (!apply) {
    totalAfter += before;
    continue;
  }
  const tmp = `${file}.opt.glb`;
  try {
    execFileSync(
      process.platform === "win32" ? "npx.cmd" : "npx",
      ["-y", "@gltf-transform/cli", "optimize", file, tmp, "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "1024"],
      { stdio: "pipe" },
    );
    const after = fs.statSync(tmp).size;
    if (after > 0 && after < before) {
      fs.renameSync(tmp, file);
      totalAfter += after;
      console.log(`[opt] ${path.relative(ROOT, file)}: ${(before / 1024).toFixed(1)}KB -> ${(after / 1024).toFixed(1)}KB`);
    } else {
      fs.rmSync(tmp, { force: true });
      totalAfter += before;
    }
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    totalAfter += before;
    console.warn(`[skip] ${path.relative(ROOT, file)}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

const mb = (b) => (b / (1024 * 1024)).toFixed(2);
console.log(
  `[mobile-assets] ${files.length} GLB files | before=${mb(totalBefore)} MB | after=${mb(totalAfter)} MB (${apply ? "applied" : "dry-run"})`,
);
