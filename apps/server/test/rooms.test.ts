// Hệ thống phòng: public/private + mật khẩu (scrypt), danh sách phòng, tab LAN theo IP, host/kick/ready/chuyển host, vote map sau trận.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { WebSocket } from "ws";
import { MAPS, MAP_IDS, mapForMode, buildDropGrid, PROFILES, SNAP_TAG, decodeSnapshot, type C2S, type S2C } from "@bb/shared";
import { Match } from "../src/game/match.ts";

const PORT = 2599;
const srv = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { env: { ...process.env, PORT: String(PORT), PROFILE: "hackathon_full", BIGUPDATE_WAVE1: "1" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise<void>((res) => srv.stdout!.on("data", (d) => String(d).includes("Bandit Beasts server") && res()));

class Client {
  ws: WebSocket; msgs: S2C[] = [];
  constructor(public ip: string, snapshots = false) {
    this.ws = new WebSocket(`ws://localhost:${PORT}/ws`, { headers: { "x-forwarded-for": ip } });
    this.ws.on("message", (d, bin) => {
      if (!bin) { this.msgs.push(JSON.parse(String(d))); return; }
      if (!snapshots) return;
      const bytes = d as Buffer;
      if (bytes[0] !== SNAP_TAG) return;
      const roster = this.msgs.filter(m => m.t === "roster").at(-1);
      if (roster) {
        this.msgs.push(decodeSnapshot(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, roster.entries));
      }
    });
  }
  ready() { return new Promise<void>((r) => this.ws.once("open", () => r())); }
  send(m: C2S) { this.ws.send(JSON.stringify(m)); }
  async wait<T extends S2C["t"]>(t: T, pred: (m: Extract<S2C, { t: T }>) => boolean = () => true, ms = 3000): Promise<Extract<S2C, { t: T }>> {
    const t0 = Date.now();
    for (;;) {
      const i = this.msgs.findIndex((m) => m.t === t && pred(m as any));
      if (i >= 0) return this.msgs.splice(i, 1)[0] as any;
      if (Date.now() - t0 > ms) throw new Error(`timeout chờ ${t}; có: ${this.msgs.map((m) => m.t).join(",")}`);
      await new Promise((r) => setTimeout(r, 15));
    }
  }
  async err(code: string) { return this.wait("error", (m) => m.code === code); }
}
const mk = async (ip: string, snapshots = false) => { const c = new Client(ip, snapshots); await c.ready(); await c.wait("welcome"); return c; };

try {
  await Promise.all((["last_stand", "chaos_lab", "heist_rush"] as const).map(async (gameMode, i) => {
    const [host, guest] = await Promise.all([mk("10.51.0." + (2 * i + 1)), mk("10.51.0." + (2 * i + 2), true)]);
    try {
      const map = "hoi_an_lantern";
      host.send({ t: "create", name: "Wave 1 host", animal: "bear", mode: "duo", bots: true, map });
      await host.err("BAD_MODE");
      host.send({ t: "create", name: "Wave 1 host", animal: "bear", mode: "duo", bots: true, gameMode, map });
      const room = await host.wait("lobby", m => m.map === map);
      assert.deepEqual(room.room.mapPool, [map]);
      guest.send({ t: "join", code: room.code, name: "Wave 1 guest", animal: "cat", gameMode, mapPool: [map] });
      await guest.wait("lobby", m => m.players.length === 2);
      guest.send({ t: "ready", on: true });
      await host.wait("lobby", m => m.players.some(p => p.ready && p.name === "Wave 1 guest"));
      host.send({ t: "start" });
      await guest.wait("start", m => m.mapId === map && m.gameMode === gameMode, 18000);
      const snap = await guest.wait("snap", m => m.modeState?.mode === gameMode && !!m.mechanics?.length, 6000);
      assert.equal(snap.players.length, gameMode === "last_stand" ? 6 : 8);
      assert.ok(snap.mechanics?.some(s => s.kind === "survival" && s.hazard === "water"));
      assert.equal(snap.mechanics?.some(s => s.kind === "escape_gate"), gameMode === "heist_rush");
      host.send({ t: "leaveRoom" });
      guest.send({ t: "leaveRoom" });
      await Promise.all([host.wait("left"), guest.wait("left")]);
    } finally {
      host.ws.close();
      guest.ws.close();
    }
  }));
  console.log("✅ H3: WebSocket tạo phòng, vào trận và nhận snapshot Hội An ở cả ba mode");

  const host = await mk("10.50.0.1"), guest = await mk("10.50.0.2");
  try {
    host.send({ t: "create", name: "Mode host", animal: "bear", mode: "duo", bots: true, gameMode: "last_stand", teamFormat: "1x4", mapPool: [] });
    await host.err("BAD_MODE");
    host.send({ t: "create", name: "Mode host", animal: "bear", mode: "duo", bots: true, gameMode: "last_stand", teamFormat: "1x4", mapPool: ["sky_bank"] });
    await host.err("BAD_MODE");
    host.send({ t: "create", name: "Mode host", animal: "bear", mode: "duo", bots: true, gameMode: "last_stand", teamFormat: "1x4", mapPool: ["ha_long_bay", "ha_long_bay"] });
    const room = await host.wait("lobby", m => m.room.gameMode === "last_stand");
    assert.equal(room.room.teamFormat, "1x4");
    assert.deepEqual(room.room.mapPool, ["ha_long_bay"]);
    guest.send({ t: "join", code: room.code, name: "Mode guest", animal: "bear", gameMode: "last_stand", teamFormat: "2x3" });
    await guest.err("BAD_MODE");
    guest.send({ t: "join", code: room.code, name: "Mode guest", animal: "bear", gameMode: "last_stand", teamFormat: "1x4", mapPool: ["ha_long_bay"] });
    await guest.wait("lobby", m => m.players.length === 2);
    host.send({ t: "setRoom", patch: { gameMode: "team_score", mapPool: ["my_dinh_arena"] } });
    await guest.wait("lobby", m => m.room.gameMode === "team_score" && m.room.teamFormat === "2x2" && m.map === "my_dinh_arena");
    guest.send({ t: "leaveRoom" });
    await guest.wait("left");
    guest.send({ t: "quick", name: "Mode guest", animal: "bear", gameMode: "team_score", teamFormat: "2x2", mapPool: ["my_dinh_arena"] });
    await guest.wait("lobby", m => m.code === room.code && m.players.length === 2);
    guest.send({ t: "leaveRoom" });
    await guest.wait("left");
    host.send({ t: "leaveRoom" });
    await host.wait("left");
  } finally {
    guest.ws.close();
    host.ws.close();
  }

  const A = await mk("10.0.0.1"), B = await mk("10.0.0.1"), C = await mk("10.0.0.2"), D = await mk("10.0.0.3");

  // Public room
  A.send({ t: "create", name: "Alice", animal: "bear", mode: "duo", bots: true, map: "harbor_sunset", room: { name: "Phòng Công Khai", visibility: "public" } });
  const la = await A.wait("lobby");
  assert.equal(la.room.visibility, "public"); assert.equal(la.host.length > 0, true); assert.equal(la.locked, false);
  const pubCode = la.code;

  // Private room cần mật khẩu 4–20 ký tự
  B.send({ t: "create", name: "Bob", animal: "cat", mode: "duo", bots: true, room: { visibility: "private", password: "ab" } });
  await B.err("BAD_PASSWORD");
  B.send({ t: "create", name: "Bob", animal: "cat", mode: "duo", bots: true, room: { name: "Kín", visibility: "private", password: "secret1" } });
  const lb = await B.wait("lobby");
  assert.equal(lb.locked, true); assert.equal(JSON.stringify(lb).includes("secret1"), false, "không lộ mật khẩu");
  const privCode = lb.code;

  // listRooms: public thấy phòng public; private chỉ hiện ở tab LAN của người CÙNG IP
  const list = async (c: Client) => { c.send({ t: "listRooms" }); return c.wait("rooms"); };
  let r = await list(C);
  assert.ok(r.public.some((x) => x.code === pubCode) && !r.public.some((x) => x.code === privCode), "private không nằm ở tab public");
  assert.equal(r.lan.length, 0, "IP khác → tab LAN trống");
  r = await list(A);
  assert.ok(r.lan.some((x) => x.code === privCode && x.locked) && r.lan.some((x) => x.code === pubCode), "cùng IP → LAN thấy cả phòng private 🔒");

  // Mật khẩu: sai bị từ chối, đúng vào được; sai 5 lần khoá 30s
  C.send({ t: "join", code: privCode, name: "Cathy", animal: "fox", password: "nope" });
  await C.err("BAD_PASSWORD");
  C.send({ t: "join", code: privCode, name: "Cathy", animal: "fox", password: "secret1" });
  const lc = await C.wait("lobby");
  assert.equal(lc.players.length, 2);
  for (let i = 0; i < 5; i++) { D.send({ t: "join", code: privCode, name: "Dan", animal: "pig", password: "x" + i }); await D.err("BAD_PASSWORD").catch(() => D.err("PW_LOCKED")); }
  D.send({ t: "join", code: privCode, name: "Dan", animal: "pig", password: "secret1" });
  await D.err("PW_LOCKED");
  console.log("✅ public/private, mật khẩu, LAN theo IP, khoá sau 5 lần sai");

  // Host-only: người thường không đổi được cài đặt / kick
  C.send({ t: "setRoom", patch: { name: "Hack" } });
  await C.err("ROOM_DENIED");
  B.send({ t: "setRoom", patch: { visibility: "public", password: null } });
  const lb2 = await B.wait("lobby", (m) => m.room.visibility === "public");
  assert.equal(lb2.locked, false);
  B.send({ t: "setRoom", patch: { mapMode: "pick", map: "sky_bank" } });
  const lb3 = await B.wait("lobby", (m) => m.room.map === "sky_bank");
  assert.equal(lb3.room.map, "sky_bank");

  // Sẵn sàng, đổi thú, đổi đội
  C.send({ t: "ready", on: true });
  assert.ok((await B.wait("lobby", (m) => m.players.some((p) => p.ready && p.name === "Cathy"))));
  C.send({ t: "pickAnimal", animal: "bull" });
  assert.ok((await B.wait("lobby", (m) => m.players.some((p) => p.animal === "bull"))));
  const cid = lb3.players.find((p) => p.name === "Cathy")!.id;
  B.send({ t: "setTeam", playerId: cid, team: 3 });
  assert.equal((await B.wait("lobby", (m) => m.players.find((p) => p.id === cid)?.team === 3)).players.length, 2);

  // Kick
  B.send({ t: "kick", playerId: cid });
  await C.wait("kicked");
  assert.ok((await B.wait("lobby", (m) => m.players.length === 1)));

  // Chuyển host khi host thoát
  C.send({ t: "join", code: privCode, name: "Cathy", animal: "fox" }); // đã public, không cần mật khẩu
  await C.wait("lobby");
  const before = (await B.wait("lobby", (m) => m.players.length === 2)).host;
  B.send({ t: "leaveRoom" });
  await B.wait("left");
  const after = await C.wait("lobby", (m) => m.players.length === 1);
  assert.notEqual(after.host, before, "host phải chuyển cho người còn lại");
  console.log("✅ setRoom/ready/pickAnimal/setTeam/kick/chuyển host");
} finally {
  srv.kill();
}

// Room arena and rematch (in-process)
{
  const got: S2C[] = [];
  const m = new Match("VOTE01", "duo", "h", true, PROFILES.hackathon_full, () => {});
  m.addPlayer("h", "H", "bear", false, (x) => got.push(x));
  assert.ok(m.setRoom("h", { maps: [] }), "nhóm map rỗng phải bị từ chối");
  assert.equal(m.setRoom("h", { maps: ["harbor_sunset", "sky_bank", "harbor_sunset", "x" as any] }), null);
  assert.deepEqual(m.settings().maps, ["harbor_sunset"], "chỉ giữ một bản đồ");
  // chat + emote
  m.chat("h", "  xin   chào <b> "); m.emote("h", "heart"); m.emote("h", "bad" as any);
  const chats = got.filter((x) => x.t === "chat") as any[];
  assert.equal(chats.length, 1); assert.equal(chats[0].text, "xin chào b");
  assert.equal(got.filter((x) => x.t === "emote").length, 1, "emote lạ bị bỏ");
  await m.start("h");
  clearInterval((m as any).loop);
  (m as any).end(2);
  const mv = got.find((x) => x.t === "mapVote") as any;
  assert.ok(mv?.auto && mv.options.length === 0);
  // rematch giữ bản đồ + người + đội + host
  const n = m.rematch(m.map.id, () => {});
  assert.equal(n.players.size, 1); assert.equal(n.hostId, "h"); assert.equal(n.map.id, "harbor_sunset"); assert.equal(n.state, "lobby");
  m.destroy();
  console.log("✅ tái đấu giữ map, người và chủ phòng");
}
const squad = new Match("SQUADS", "squad", "h0", true, PROFILES.hackathon_full, () => {});
for (let i = 0; i < 8; i++) squad.addPlayer("h" + i, "Player" + i, "bear", false, () => {});
assert.equal(typeof squad.addPlayer("extra", "Extra", "fox", false, () => {}), "string");
assert.equal(squad.setTeam("h0", "h2", 3), false);
const teamSizes = () => squad.vaults.map(v => [...squad.players.values()].filter(p => p.team === v.team).length);
assert.deepEqual(teamSizes(), [4, 4]);
squad.setRoom("h0", { mode: "duo", party: true });
assert.deepEqual(teamSizes(), [2, 2, 2, 2]);
squad.setRoom("h0", { mode: "squad" });
assert.equal(squad.party, false);
assert.deepEqual(teamSizes(), [4, 4]);
for (const id of MAP_IDS) {
  const map = mapForMode(MAPS[id], "squad");
  assert.deepEqual(map.vaults, [MAPS[id].vaults[0], MAPS[id].vaults[2]]);
  const grid = buildDropGrid(map);
  assert.equal(grid.D.length, 2);
  assert.ok(grid.cand.length > 0, id + " needs a drop reachable from both vaults");
}
squad.destroy();
console.log("✅ 4v4: đủ tám chỗ, đổi đội hình, hai két và điểm thả trên 11 map");
process.exit(0);
