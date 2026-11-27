// Màn "Xem trận": chỉ trận public đang chơi (private chỉ cùng mạng), sắp theo Hype rồi khán giả.
import assert from "node:assert/strict";
import { liveList } from "../src/game/live.ts";

const mk = (code: string, o: Record<string, unknown>) => ({
  code, roomName: code, hostName: () => "H", map: { id: "harbor_sunset" }, mode: "duo", state: "playing", visibility: "public", ipKey: "1.1.1.1",
  durationSec: 150, time: 30, vaults: [{ bank: 1.9 }, { bank: 0 }, { bank: 3 }, { bank: 0 }], spectators: new Map(), crowd: { hype: 0 },
  donate: { on: true, paused: false }, region: "vn", humans: () => [1], locked: false, ...o,
}) as never;
const a = mk("A", { crowd: { hype: 10 } }), b = mk("B", { crowd: { hype: 50 } }), c = mk("C", { state: "lobby" }), d = mk("D", { visibility: "private", ipKey: "9.9.9.9" });
const l = liveList([a, b, c, d]);
assert.deepEqual(l.map((x) => x.code), ["B", "A"], "bỏ lobby + private, sắp theo hype");
assert.deepEqual(l[0].banks, [1, 0, 3, 0]); assert.equal(l[0].timeLeft, 120);
assert.deepEqual(liveList([d], "9.9.9.9").map((x) => x.code), ["D"], "cùng mạng thấy private");
assert.equal(liveList([mk("E", { donate: { on: true, paused: true } })])[0].donate, false);
console.log("✅ liveList: lọc, sắp xếp, private cùng mạng, donate tạm dừng");
process.exit(0);
