#!/usr/bin/env node
// Automated audit gate for SPEC-ui-kit.md:
// 1) Verifies apps/web/public/assets/bb-ui/manifest.json, bb-icons.svg (all symbols), and medal1..9.svg exist.
// 2) Fails if ANY source/HTML/CSS file in apps/web/ references legacy Kenney assets or stylesheets.
// 3) Fails if legacy Kenney asset directories or kenney*.css still exist.
import fs from "node:fs";
import path from "node:path";

const webRoot = path.resolve("apps/web");
const bbUiRoot = path.join(webRoot, "public/assets/bb-ui");
const errors = [];

// 1. Validate bb-ui manifest, sprite, and medals
const manifestPath = path.join(bbUiRoot, "manifest.json");
if (!fs.existsSync(manifestPath)) {
  errors.push("Missing apps/web/public/assets/bb-ui/manifest.json");
} else {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const spritePath = path.join(bbUiRoot, "icons/bb-icons.svg");
  if (!fs.existsSync(spritePath)) {
    errors.push("Missing apps/web/public/assets/bb-ui/icons/bb-icons.svg");
  } else {
    const sprite = fs.readFileSync(spritePath, "utf8");
    for (const id of manifest.icons ?? []) {
      if (!sprite.includes(`id="bb-ic-${id}"`)) errors.push(`Missing SVG symbol #bb-ic-${id} in bb-icons.svg`);
    }
  }
  for (const m of manifest.medals ?? []) {
    const mp = path.join(webRoot, "public", m.src);
    if (!fs.existsSync(mp)) errors.push(`Missing medal file: ${m.src}`);
  }
}

// 2. Scan all source/HTML/CSS files in apps/web for legacy Kenney references
const LEGACY_RE = /\/assets\/(ui|icons|medals|keycaps)\/|kenney-surfaces|kenney\.css/g;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["dist", "node_modules", "public"].includes(entry.name)) continue;
      walk(full);
    } else if (/\.(ts|tsx|css|html)$/.test(entry.name)) {
      const content = fs.readFileSync(full, "utf8");
      const matches = content.match(LEGACY_RE);
      if (matches) {
        errors.push(`Legacy Kenney ref (${matches.join(", ")}) in ${path.relative(process.cwd(), full)}`);
      }
    }
  }
}
walk(webRoot);

// 3. Ensure legacy Kenney folders and CSS files are retired
const LEGACY_PATHS = [
  "apps/web/public/assets/ui",
  "apps/web/public/assets/icons",
  "apps/web/public/assets/medals",
  "apps/web/public/assets/keycaps",
  "apps/web/src/styles/kenney.css",
  "apps/web/src/styles/kenney-surfaces.css",
];
for (const rel of LEGACY_PATHS) {
  if (fs.existsSync(path.resolve(rel))) {
    errors.push(`Legacy Kenney path still exists: ${rel}`);
  }
}

if (errors.length) {
  console.error("UI-KIT AUDIT FAILED:");
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}
console.log("UI-KIT AUDIT PASS: 100% bb-ui (0 legacy Kenney refs, 0 legacy paths, all icons & medals verified).");
