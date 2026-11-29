import assert from "node:assert/strict";
import { connectWithSiws, spawnIsolatedServer, WsClient } from "./e2e/harness.ts";
const restricted = await spawnIsolatedServer({ PROFILE: "vn_demo" });
try {
  for (const method of ["GET", "POST"]) {
    const response = await fetch(`${restricted.baseUrl}/api/actions/donate?code=UNKNOWN&pack=call`, {
      method, ...(method === "POST" ? { headers: { "content-type": "application/json" }, body: JSON.stringify({ account: "invalid" }) } : {}),
    });
    assert.equal(response.status, 403, "Actions endpoint must respect the same profile as wallet payments");
    assert.equal((await response.json() as { code: string }).code, "FEATURE_RESTRICTED_REGION");
  }
} finally { await restricted.close(); }
const srv = await spawnIsolatedServer({ NO_START_AUG: "1", SPECTATOR_DELAY_SEC: "0", TREASURY_PUBKEY: "11111111111111111111111111111111" });
const clients: WsClient[] = [];
const connect = async () => { const c = await WsClient.connect(srv.wsUrl); clients.push(c); await c.waitForMsg("welcome"); return c; };
try {
  const host = await connect(); host.sendRaw({ t: "create", name: "Remote Host", animal: "bear", bots: true });
  const lobby = await host.waitForMsg("lobby"); host.sendRaw({ t: "start" }); await host.waitForMsg("start");
  const full = await connect(); full.sendRaw({ t: "spectate", code: lobby.code, fid: "full-viewer" }); await full.waitForMsg("start");
  await full.waitForBin();
  const cfg = await full.waitForMsg<{ t: "donateCfg"; matchId: string }>("donateCfg");
  full.sendRaw({ t: "donateQuote", requestId: "guest", matchId: cfg.matchId, pack: "bounty" });
  assert.equal((await full.waitForMsg("donateQuote")).nonce, null);
  const { client: donor } = await connectWithSiws(srv.wsUrl); clients.push(donor);
  donor.sendRaw({ t: "spectate", code: lobby.code, fid: "quoted-viewer" }); await donor.waitForMsg("start");
  donor.sendRaw({ t: "donateQuote", requestId: "stale", matchId: "old-match", pack: "bounty" });
  assert.equal((await donor.waitForMsg("donateQuote")).nonce, null);
  donor.sendRaw({ t: "donateQuote", requestId: "current", matchId: cfg.matchId, pack: "bounty" });
  const quotedNonce = String((await donor.waitForMsg("donateQuote")).nonce);
  assert.match(quotedNonce, /^[a-f0-9]{12}$/);
  donor.sendRaw({ t: "donateQuote", requestId: "repeat", matchId: cfg.matchId, pack: "bounty" });
  assert.equal((await donor.waitForMsg("donateQuote")).nonce, null);
  donor.sendRaw({ t: "donateQuoteCancel", nonce: quotedNonce, pack: "bounty" });
  donor.sendRaw({ t: "donateQuote", requestId: "after-cancel", matchId: cfg.matchId, pack: "bounty" });
  assert.match(String((await donor.waitForMsg("donateQuote")).nonce), /^[a-f0-9]{12}$/);
  const remote = await connect(); remote.sendRaw({ t: "spectate", code: lobby.code, fid: "remote-lite-viewer", remote: true });
  await remote.waitForMsg("start"); await remote.waitForMsg("fan");
  await assert.rejects(() => remote.waitForBin(700), "The phone remote must not receive 3D snapshots");
  remote.sendRaw({ t: "cheer", team: 0 }); assert.ok(Number((await remote.waitForMsg("fan")).points) >= 123);
  host.sendRaw({ t: "streamTestTrigger", platform: "tiktok", action: "stream_drop", senderName: "Remote Donor", valueUsdEst: 5, rawLabel: "Test Drop" });
  const message = await remote.waitForMsg("streamDrop"), drop = message.drop as { dropId: string };
  remote.sendRaw({ t: "claimStreamDrop", dropId: drop.dropId, fid: "remote-lite-viewer" }); await remote.waitForMsg("streamDropClaimed");
  assert.ok(Object.keys((await remote.waitForMsg("invState")).crates as object).length > 0);
  // The same socket can subsequently enter a game and receive snapshots normally.
  remote.sendRaw({ t: "leaveRoom" }); await remote.waitForMsg("left");
  remote.sendRaw({ t: "create", name: "Now Playing", animal: "cat", bots: true }); await remote.waitForMsg("lobby");
  remote.sendRaw({ t: "start" }); await remote.waitForMsg("start"); await remote.waitForBin();
  console.log("✅ Phone remote: lightweight transport, cheers, atomic drop claim, gameplay snapshots, authenticated SOL quote and cancellation");
} finally { await Promise.all(clients.map(c => c.close())); await srv.close(); }
