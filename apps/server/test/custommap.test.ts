// V4 §3.10: bản đồ người chơi tạo — kiểm hợp lệ, dựng đối xứng, đăng ký không lẫn vào MAPS, chạy được trong trận, thư viện cộng đồng.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.CUSTOMMAP_FILE = join(mkdtempSync(join(tmpdir(), "cm-")), "c.json");
import { MAPS, PROFILES, VIETNAM_IDS, buildCustomMap, customMapId, customTemplate, groundY, migrateMapSetting, registerCustomMap, resolveReplayMap, validateCustomSpec, type S2C } from "@bb/shared";
const { Match } = await import("../src/game/match.ts");
const { likeCommunityMap, saveCommunityMap, topCommunityMaps } = await import("../src/storage/custommaps.ts");

const base = customTemplate();
const keys0 = Object.keys(MAPS).length;
// 1) mẫu hợp lệ + dựng xác định + 4 két đối xứng xoay 90°
const v = validateCustomSpec(JSON.parse(JSON.stringify(base)));
assert.ok(v.ok, v.ok ? "" : v.errors.join("; "));
const a = buildCustomMap(base), b = buildCustomMap(JSON.parse(JSON.stringify(base)));
assert.deepEqual(a, b, "cùng spec → cùng MapDef"); assert.equal(a.id, customMapId(base));
assert.equal(a.vaults.length, 4);
const r = (p: number[]) => Math.hypot(p[0], p[2]);
for (const p of a.vaults) assert.ok(Math.abs(r(p) - r(a.vaults[0])) < 1e-6, "két cách tâm bằng nhau");
for (const p of [...a.vaults, ...a.spawns]) assert.notEqual(groundY(a, p[0], p[2]), null, "có sàn dưới két/spawn");
// 2) các spec sai bị từ chối (từng lý do)
const bad = (mut: (s: any) => void, re: RegExp) => { const s = JSON.parse(JSON.stringify(base)); mut(s); const x = validateCustomSpec(s); assert.ok(!x.ok, "phải bị từ chối: " + re); assert.ok((x as { errors: string[] }).errors.some((e) => re.test(e)), `lỗi mong đợi ${re}, được ${(x as { errors: string[] }).errors}`); };
bad((s) => { s.boxes = Array.from({ length: 49 }, () => base.boxes[0]); }, /Tối đa 48/);
bad((s) => { s.boxes[0].w = 500; }, /\.w phải/);
bad((s) => { s.boxes[0].kind = "dock"; }, /kind/);
bad((s) => { s.boxes[0].m = "x"; s.boxes[0].x = 999; }, /\.x nằm ngoài/);
bad((s) => { s.boxes[0].c = "red"; }, /màu/);
bad((s) => { s.half = 500; }, /half/);
// liên thông: tường bao kín két đội 1 → két các đội khác không có đường tới
bad((s) => { const [vx, , vz] = a.vaults[0]; s.boxes = [{ kind: "wall", x: vx + 3, z: vz, w: 1, d: 7, h: 6 }, { kind: "wall", x: vx - 3, z: vz, w: 1, d: 7, h: 6 }, { kind: "wall", x: vx, z: vz + 3, w: 7, d: 1, h: 6 }, { kind: "wall", x: vx, z: vz - 3, w: 7, d: 1, h: 6 }]; }, /không có đường đi/);
bad((s) => { s.name = "<script>"; }, /Tên/);
bad((s) => { s.basePts.v = 3; }, /basePts\.v/);
bad((s) => { s.boxes.push({ kind: "block", x: -36, z: -36, w: 6, d: 6, h: 4 }); }, /Két .* bị hộp chắn/);
bad((s) => { s.v = 2; }, /phiên bản/i);
assert.ok(!validateCustomSpec(null).ok && !validateCustomSpec("x").ok && !validateCustomSpec([]).ok);
const clean = validateCustomSpec({ ...base, evil: "x", boxes: [{ ...base.boxes[0], m: "kit/anything", extra: 1 }] });
assert.ok(clean.ok && !("m" in clean.spec.boxes[0]) && !("evil" in clean.spec), "trường lạ bị loại bỏ (không có model ngoài)");
// 3) đăng ký không lẫn vào danh sách map
const def = registerCustomMap(base);
assert.equal(MAPS[def.id], def); assert.equal(Object.keys(MAPS).length, keys0, "map tuỳ chỉnh không xuất hiện trong Object.keys(MAPS)");
// 4) chạy được trong trận: host đặt map, bắt đầu, mô phỏng 5s, không ai rơi/NaN
const got: S2C[] = [];
const m = new Match("CM1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
for (let i = 0; i < 4; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x));
assert.equal(m.setRoom("h0", { customMap: { ...base, name: "<b>" } as never }), "Bản đồ không hợp lệ: Tên 2–24 ký tự, không chứa ký tự đặc biệt");
assert.equal(m.setRoom("h1", { customMap: base }), "Chỉ chủ phòng mới đổi được");
assert.equal(m.setRoom("h0", { customMap: base }), null);
assert.equal(m.settings().customMap?.name, base.name);
await m.start("h0");
clearInterval((m as any).loop);
for (let i = 0; i < 60 * 5; i++) (m as any).tick(1 / 60);
for (const p of m.players.values()) { const t = m.pos(p); assert.ok(Number.isFinite(t.x + t.y + t.z) && t.y > -1, `${p.id} vẫn đứng trên sàn (${t.y.toFixed(2)})`); }
const start = got.find((x) => x.t === "start") as Extract<S2C, { t: "start" }>;
assert.equal(start.mapId, def.id); assert.equal(start.customMap?.name, base.name, "start mang spec để client dựng");
assert.equal(m.rematch(def.id, () => {}).customSpec?.name, base.name, "rematch giữ map tuỳ chỉnh");
// 5) thư viện cộng đồng: lưu khi dùng, 👍 mỗi người một lần, xếp theo 👍
const id = customMapId(base);
assert.equal(topCommunityMaps().some((e) => e.id === id), true, "map đã dùng được lưu vào thư viện");
assert.equal(likeCommunityMap(id, "A"), 1); assert.equal(likeCommunityMap(id, "A"), -1); assert.equal(likeCommunityMap(id, "B"), 2); assert.equal(likeCommunityMap("nope", "A"), -1);
const other = { ...base, name: "Map khác" }; saveCommunityMap(validateCustomSpec(other).ok ? (validateCustomSpec(other) as any).spec : base, "x");
assert.equal(topCommunityMaps()[0].id, id, "nhiều 👍 lên đầu");
// 6) A5.1: custom_* vẫn giữ nguyên qua migration & giải mã replay độc lập với legacy catalog
assert.equal(migrateMapSetting(id, VIETNAM_IDS, "last_stand"), id, "custom_* không bị ghi đè khi migrate");
const rOk = resolveReplayMap(id, base);
assert.ok(rOk.ok && rOk.source === "custom" && rOk.map.id === id, "replay custom_* dựng lại được từ spec");
const rMiss = resolveReplayMap(id);
assert.ok(!rMiss.ok && rMiss.reason === "missing_custom_spec", "replay custom_* thiếu spec báo lỗi rõ");
console.log("✅ bản đồ người chơi tạo: kiểm hợp lệ, đối xứng, chạy trong trận, thư viện, A5.1 migration/replay");
process.exit(0);
