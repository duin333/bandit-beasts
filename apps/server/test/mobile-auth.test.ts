import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";
process.env.AUTH_SECRET = randomBytes(32).toString("hex");
const { MobileChallenges, handleMobileAuth } = await import("../src/chain/mobile-auth.js");
const { verifyToken } = await import("../src/chain/siws.js");
const { createServer } = await import("node:http");
const key = nacl.sign.keyPair(), other = nacl.sign.keyPair();
const pubkey = bs58.encode(key.publicKey), second = bs58.encode(other.publicKey);
const store = new MobileChallenges();
const sign = (message: string) => bs58.encode(nacl.sign.detached(new TextEncoder().encode(message), key.secretKey));
const a = store.issue(pubkey);
assert.equal(a.cluster, "devnet");
const body = { ...a, pubkey, signature: sign(a.message) };
const token = store.verify(body);
assert.ok(token); assert.equal(verifyToken(token), pubkey);
assert.equal(store.verify(body), null, "a signature cannot be replayed");
const b = store.issue(pubkey);
assert.equal(store.verify({ ...b, pubkey: second, signature: sign(b.message) }), null, "cannot change signer");
assert.equal(store.verify({ ...b, pubkey, signature: sign(b.message) }), null, "failed attempts consume challenges");
const c = store.issue(pubkey);
assert.equal(store.verify({ ...c, pubkey, message: c.message + "!", signature: sign(c.message) }), null, "message must match exactly");
const d = store.issue(pubkey), now = Date.now;
Date.now = () => now() + 6 * 60_000;
try { assert.equal(store.verify({ ...d, pubkey, signature: sign(d.message) }), null, "expired challenges fail"); } finally { Date.now = now; }
assert.throws(() => store.issue("not a wallet"));
// Real HTTP requests on separate connections model switching to another Android app.
const server = createServer((req, res) => { void handleMobileAuth(req, res, req.url!, req.headers["x-test-disabled"] !== "1", "test-client"); });
await new Promise<void>(r => server.listen(0, "127.0.0.1", r));
const address = server.address(); assert.ok(address && typeof address === "object");
const url = `http://127.0.0.1:${address.port}/api/mobile`;
const post = (path: string, value: unknown, extra = {}) => fetch(url + path, { method: "POST", headers: { "content-type": "application/json", ...extra }, body: JSON.stringify(value) });
try {
  const challenge = await (await post("/nonce", { pubkey })).json() as { challengeId: string; message: string };
  const result = await post("/verify", { ...challenge, pubkey, signature: sign(challenge.message) });
  assert.equal(result.status, 200); assert.equal(result.headers.get("cache-control"), "no-store");
  const signed = await result.json() as { token: string }; assert.equal(verifyToken(signed.token), pubkey);
  assert.equal((await post("/verify", { ...challenge, pubkey, signature: sign(challenge.message) })).status, 401);
  assert.equal((await post("/nonce", { pubkey }, { "x-test-disabled": "1" })).status, 403);
  assert.equal((await fetch(url + "/nonce")).status, 405);
  assert.equal((await post("/nonce", { pubkey, padding: "x".repeat(4100) })).status, 400);
  assert.equal((await post("/nonce", [])).status, 400);
  console.log("mobile-auth: real Ed25519 verification, transport handoff, replay, signer/message binding, expiry, profile gating, methods and body limits passed");
} finally { await new Promise<void>(r => server.close(() => r())); }
