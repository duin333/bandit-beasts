// Súng xốp: nhặt → bắn → trúng đầu choáng + rơi kho; không bắn đồng đội; hết đạn thì mất súng
import assert from "node:assert/strict";
import { PROFILES, FOAM } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const m: any = new Match("FOAM1", "duo", "h", true, PROFILES.hackathon_full, () => {}, "foam_range");
m.addPlayer("h", "H", "panda", false, () => {});
await m.start("h"); clearInterval(m.loop);
m.map.sweepers = []; // isolate shooting from moving arena hazards; stress tests cover those separately
const me = m.players.get("h");
const foe = [...m.players.values()].find((p: any) => p.team !== me.team);
const tick = (n = 1) => { for (let i = 0; i < n; i++) m.tick(1 / 60); };
for (const p of m.players.values()) if (p !== me && p !== foe) p.body.setTranslation({ x: 100, y: 30, z: 100 }, true);
m.activateEvent("foam_drop");
assert.equal(m.guns.length, FOAM.maxGuns, "4 súng rơi");
const g = m.guns[0];
me.body.setTranslation({ x: g.x, y: g.y, z: g.z }, true);
tick(3);
assert.ok(m.holders.has("h"), "nhặt được súng");
// kẻ địch đứng cách 8m phía trước (yaw 0 → +z), bất động
// tìm làn thoáng (không hộp nào chắn đạn) dài 10m theo +z
const boxes = m.map.boxes;
const clear = (x: number, z0: number) => { for (let z = z0; z <= z0 + 10; z += 0.4) for (const b of boxes) if (b.kind !== "bridge" && Math.abs(x - b.pos[0]) < b.size[0] / 2 + 0.7 && Math.abs(z - b.pos[2]) < b.size[2] / 2 + 0.7 && b.pos[1] + b.size[1] / 2 > 0.2 && b.pos[1] - b.size[1] / 2 < 3.5) return false; return true; };
let lane: [number, number] | null = null;
for (let x = -30; x <= 30 && !lane; x += 2) for (let z = -30; z <= 18 && !lane; z += 2) if (clear(x, z)) lane = [x, z];
assert.ok(lane, "có làn thoáng");
me.body.setTranslation({ x: lane![0], y: 1.5, z: lane![1] }, true);
foe.body.setTranslation({ x: lane![0], y: 1.5, z: lane![1] + 8 }, true);
foe.bot = false; foe.input = { ...foe.input, mx: 0, mz: 0 };
me.input = { ...me.input, yaw: 0, punch: true, mx: 0, mz: 0 };
let hit = false;
for (let i = 0; i < 90 && !hit; i++) { me.input.punch = i % 40 === 0; tick(); hit = m.isDazed(foe); }
console.log("trúng:", hit, "đạn còn:", m.holders.get("h")?.ammo);
assert.ok(hit, "trúng đầu → choáng");
assert.ok(m.holders.get("h")!.ammo < FOAM.ammo, "bắn trừ đạn");
// bắn hết đạn → mất súng
for (let i = 0; i < 60 * 8; i++) { me.input.punch = i % 20 === 0; tick(); }
assert.ok(!m.holders.has("h"), "hết đạn mất súng");
console.log("✅ súng xốp");
process.exit(0);
