// Read-only audit of the shipped web assets. Dynamic loaders are listed by family.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const prefix = "apps/web/public/assets/";
const directory = path.join(root, prefix);
const protectRef = process.argv.find(arg => arg.startsWith("--protect-ref="))?.slice("--protect-ref=".length);
if (protectRef) execFileSync("git", ["rev-parse", "--verify", protectRef], { cwd: root, stdio: "ignore" });
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" })
  .split("\0").filter(Boolean);
const references = files.filter(file =>
  /\.(?:tsx?|[cm]?[jt]sx?|html|json|css|md|py|webmanifest)$/i.test(file) &&
  !/(^|\/)(?:package-lock.json|polyfork-bounds.ts)$/.test(file) &&
  !file.startsWith(prefix + "polyfork/") && fs.existsSync(path.join(root, file)))
  .map(file => read(file).replaceAll("\\", "/")).join("\n");

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [path.relative(directory, full).replaceAll("\\", "/")];
});
const assets = walk(directory).sort();
const meta = JSON.parse(read(prefix + "animals/meta.json"));
const names = new Set(Object.keys(meta));
const imageLinks = new Set();
for (const file of assets.filter(file => file.endsWith(".glb"))) {
  const bytes = fs.readFileSync(path.join(directory, file));
  if (bytes.toString("ascii", 0, 4) !== "glTF") throw new Error(`Invalid GLB: ${file}`);
  const contents = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  for (const image of contents.images ?? []) {
    if (image.uri && !image.uri.startsWith("data:")) {
      imageLinks.add(path.posix.normalize(path.posix.join(path.posix.dirname(file), decodeURIComponent(image.uri))));
    }
  }
}

function reason(file) {
  const [family] = file.split("/");
  const basename = path.posix.basename(file);
  const stem = basename.replace(/(?:\.night)?\.[^.]+$/, "");
  if (imageLinks.has(file)) return "GLB texture URI";
  if (references.includes(file) || (family !== "animals" && references.includes(basename))) return "literal or manifest";
  if (family === "props" && file.endsWith(".glb")) return "Vite menu editor catalogue";
  if (family === "animals" && names.has(stem) && /\.(abin|jpg|json)$/.test(file)) return "animal metadata and computed paths";
  if (["audio", "emotes", "icons", "keycaps", "map-thumbs", "medals", "sky"].includes(family)) return "computed media path";
  if (family === "loot" || family === "nfts") return "inventory and on-chain metadata";
  if (family === "polyfork" && (references.includes(`"${stem}"`) ||
     references.includes(`'${stem}'`) || references.includes(`/${stem}`))) return "map key or Polyfork source";
  if (protectRef) {
    const match = spawnSync("git", ["grep", "-q", "-F", "-e", `/assets/${file}`, protectRef, "--", "apps", "packages"], { cwd: root });
    if (match.status === 0) return `referenced at ${protectRef}`;
    if (match.status !== 1) throw new Error(`git grep failed at ${protectRef}: ${String(match.stderr)}`);
  }
  return null;
}

const orphaned = [];
const protectedBy = new Map();
for (const file of assets) {
  const usage = reason(file);
  if (!usage) orphaned.push(file);
  else protectedBy.set(usage, (protectedBy.get(usage) ?? 0) + 1);
}
console.log(`Audited ${assets.length} files in ${prefix}`);
for (const [usage, count] of protectedBy) console.log(`  ${count} ${usage}`);
for (const file of orphaned) console.log(`Review: ${file}`);
if (orphaned.length && process.argv.includes("--strict")) process.exitCode = 1;
