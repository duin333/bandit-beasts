import assert from "node:assert/strict";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { Keypair } from "@solana/web3.js";
import { connectWithSiws, spawnIsolatedServer, WsClient } from "./e2e/harness.ts";
const transactions = new Map<string, unknown>();
const rpc = createServer(async (req, res) => {
  const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
  const body = JSON.parse(Buffer.concat(chunks).toString());
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: body.method === "getTransaction" ? transactions.get(body.params[0]) ?? null : null }));
});
await new Promise<void>(r => rpc.listen(0, "127.0.0.1", r));
const treasury = Keypair.generate().publicKey.toBase58();
const srv = await spawnIsolatedServer({ SOLANA_RPC: `http://127.0.0.1:${(rpc.address() as { port: number }).port}`, TREASURY_PUBKEY: treasury, BB_VOTE_PROGRAM_ID: "", NO_START_AUG: "1" });
const clients: WsClient[] = [];
try {
  const anon = await WsClient.connect(srv.wsUrl); clients.push(anon); await anon.waitForMsg("welcome");
  anon.sendRaw({ t: "creatorRegisterCode", code: "FORGED" }); assert.equal((await anon.waitForMsg("error")).code, "NEED_WALLET");
  const creator = await connectWithSiws(srv.wsUrl); clients.push(creator.client);
  creator.client.sendRaw({ t: "creatorRegisterCode", code: "STREAMER" });
  const outside = await creator.client.waitForMsg("creatorDashboard"); assert.equal(outside.overlayUrl, "", "No room secret is disclosed outside the host's room");
  creator.client.sendRaw({ t: "create", name: "Creator Host", animal: "cat", bots: true });
  const lobby = await creator.client.waitForMsg("lobby");
  creator.client.sendRaw({ t: "creatorGetDashboard" }); const hostDash = await creator.client.waitForMsg("creatorDashboard");
  assert.match(String(hostDash.overlayUrl), /key=/); assert.match(String(hostDash.shareUrl), /ref=STREAMER/);
  anon.sendRaw({ t: "creatorBindRef", code: "STREAMER", fid: "new-ref-viewer" }); await anon.waitForMsg("creatorRefBound");
  const buyer = await connectWithSiws(srv.wsUrl, undefined, "new-ref-viewer"); clients.push(buyer.client);
  const db = new DatabaseSync(srv.dbPath);
  try {
    assert.ok(db.prepare("SELECT 1 FROM referral_bindings WHERE user_key=?").get(`w:${buyer.pubkey}`), "SIWS merges anonymous referral into the verified wallet");
    assert.equal(db.prepare("SELECT 1 FROM referral_bindings WHERE user_key='f:new-ref-viewer'").get(), undefined);
    const before = (db.prepare("SELECT expires_at FROM referral_bindings WHERE user_key=?").get(`w:${buyer.pubkey}`) as { expires_at: number }).expires_at;
    buyer.client.sendRaw({ t: "creatorBindRef", code: "STREAMER", renew: false }); await buyer.client.waitForMsg("creatorRefBound");
    assert.equal((db.prepare("SELECT expires_at FROM referral_bindings WHERE user_key=?").get(`w:${buyer.pubkey}`) as { expires_at: number }).expires_at, before, "Background resume must not silently renew referral TTL");
    creator.client.sendRaw({ t: "creatorBindRef", code: "STREAMER" }); assert.equal((await creator.client.waitForMsg("error")).code, "CREATOR_REF_INVALID");
    buyer.client.sendRaw({ t: "creatorRegisterCode", code: "OTHER" }); await buyer.client.waitForMsg("creatorDashboard");
    buyer.client.sendRaw({ t: "creatorUpdatePolicy", policy: { paused: true } }); assert.equal((await buyer.client.waitForMsg("error")).code, "CREATOR_DENIED");
    const started = Date.now(); creator.client.sendRaw({ t: "creatorUpdatePolicy", policy: { paused: true, ttsEnabled: false, disabledEvents: ["quake"], minAlertUsd: 2 } });
    const policy = await creator.client.waitForMsg(m => m.t === "creatorDashboard" && (m.policy as { paused?: boolean }).paused === true);
    assert.ok(Date.now() - started < 300); assert.equal((policy.policy as { ttsEnabled: boolean }).ttsEnabled, false);
    creator.client.sendRaw({ t: "creatorUpdatePolicy", policy: null }); assert.equal((await creator.client.waitForMsg("error")).code, "CREATOR_INVALID");
    buyer.client.sendRaw({ t: "payNonce" }); const { nonce } = await buyer.client.waitForMsg("payNonce");
    const signature = "creator-key-fixture";
    transactions.set(signature, { blockTime: Math.floor(Date.now() / 1000), meta: { err: null }, transaction: { message: { instructions: [
      { program: "system", programId: "11111111111111111111111111111111", parsed: { type: "transfer", info: { source: buyer.pubkey, destination: treasury, lamports: 100_000_000 } } },
      { programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", parsed: `bb:key:legendary:${nonce}` },
    ] } } });
    buyer.client.sendRaw({ t: "buyKey", rarity: "legendary", nonce, signature });
    await buyer.client.waitForMsg(m => m.t === "invState" && (m.keys as { legendary: number }).legendary === 1);
    creator.client.sendRaw({ t: "creatorGetDashboard" }); const earned = await creator.client.waitForMsg("creatorDashboard");
    assert.equal(earned.totalAffiliateLamports, 1_750_000); assert.equal(earned.balanceLamports, 1_750_000);
    assert.equal(earned.activeReferrals, 1);
    buyer.client.sendRaw({ t: "buyKey", rarity: "legendary", nonce, signature }); assert.equal((await buyer.client.waitForMsg("error")).code, "PAYMENT_REPLAY");
    assert.equal((db.prepare("SELECT COUNT(*) AS n FROM creator_ledger WHERE ref_id=?").get(`key:${signature}`) as { n: number }).n, 1);
  } finally { db.close(); }
  console.log("✅ Creator WS: SIWS registry, private overlay URL, referral merge/TTL/self-referral, host-only policy <300ms, verified key affiliate and replay protection");
} finally { await Promise.all(clients.map(c => c.close())); await srv.close(); await new Promise<void>(r => rpc.close(() => r())); }
