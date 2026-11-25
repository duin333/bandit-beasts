// Hệ thống phòng: public/private + mật khẩu (scrypt), danh sách phòng, tab LAN theo IP, host/kick/ready/chuyển host, vote map sau trận.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { WebSocket } from "ws";
import { PROFILES, type C2S, type S2C } from "@bb/shared";
import { Match } from "../src/match.ts";

const PORT = 2599;
const srv = spawn("npx", ["tsx", "src/index.ts"], { env: { ...process.env, PORT: String(PORT), PROFILE: "hackathon_full" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise<void>((res) => srv.stdout!.on("data", (d) => String(d).includes("Bandit Beasts server") && res()));

class Client {
  ws: WebSocket; msgs: S2C[] = [];
  constructor(public ip: string) {
    this.ws = new WebSocket(`ws://localhost:${PORT}/ws`, { headers: { "x-forwarded-for": ip } });
    this.ws.on("message", (d, bin) => { if (!bin) this.msgs.push(JSON.parse(String(d))); });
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
const mk = async (ip: string) => { const c = new Client(ip); await c.ready(); await c.wait("welcome"); return c; };

try {
  const A = await mk("10.0.0.1"), B = await mk("10.0.0.1"), C = await mk("10.0.0.2"), D = await mk("10.0.0.3");

  // Public room
  A.send({ t: "create", name: "Alice", animal: "bear", mode: "duo", bots: true, map: "harbor_sunset", room: { name: "Phòng Công Khai", visibility: "public" } });
  const la = await A.wait("lobby");
  assert.equal(la.room.visibility, "public"); assert.equal(la.host.length > 0, true); assert.equal(la.locked, false);
  const pubCode = la.code;

  // Private room cần mật khẩu 4–20 ký tự
  B.send({ t: "create", name: "Bob", animal: "cat", mode: "solo", bots: true, room: { visibility: "private", password: "ab" } });
  await B.err("BAD_PASSWORD");
  B.send({ t: "create", name: "Bob", animal: "cat", mode: "solo", bots: true, room: { name: "Kín", visibility: "private", password: "secret1" } });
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
  B.send({ t: "setRoom", patch: { mapMode: "random", map: "sky_bank" } });
  const lb3 = await B.wait("lobby", (m) => m.room.mapMode === "random");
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

// Vote map sau trận (in-process)
{
  const got: S2C[] = [];
  const m = new Match("VOTE01", "solo", "h", true, PROFILES.hackathon_full, () => {});
  m.addPlayer("h", "H", "bear", false, (x) => got.push(x));
  let next = "";
  m.onRematch = (map) => { next = map; };
  assert.ok(m.setRoom("h", { maps: [] }), "nhóm map rỗng phải bị từ chối");
  assert.equal(m.setRoom("h", { maps: ["harbor_sunset", "sky_bank", "harbor_sunset", "x" as any] }), null);
  assert.deepEqual(m.settings().maps, ["harbor_sunset", "sky_bank"], "bỏ trùng/bỏ id lạ, tối đa 3");
  // chat + emote
  m.chat("h", "  xin   chào <b> "); m.emote("h", "heart"); m.emote("h", "bad" as any);
  const chats = got.filter((x) => x.t === "chat") as any[];
  assert.equal(chats.length, 1); assert.equal(chats[0].text, "xin chào b");
  assert.equal(got.filter((x) => x.t === "emote").length, 1, "emote lạ bị bỏ");
  await m.start("h");
  clearInterval((m as any).loop);
  (m as any).end(2);
  const mv = got.find((x) => x.t === "mapVote") as any;
  assert.ok(mv && !mv.auto && mv.options.length >= 2 && mv.options.length <= 3 && !mv.options.includes("random"), "hết trận vote trong nhóm map đã chọn (2–3)");
  const pick = mv.options[0];
  m.voteMap("h", pick);
  const tally = [...got].reverse().find((x) => x.t === "mapVote") as any;
  assert.equal(tally.tally[pick], 1);
  // rematch giữ người + đội + host
  const n = m.rematch("sky_bank", () => {});
  assert.equal(n.players.size, 1); assert.equal(n.hostId, "h"); assert.equal(n.map.id, "sky_bank"); assert.equal(n.state, "lobby");
  m.destroy();
  console.log("✅ vote map sau trận + rematch giữ người/host");
}
process.exit(0);
