import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.PAYSTORE_FILE = join(mkdtempSync(join(tmpdir(), "ps-")), "p.json");
const { issueNonce, consume, release } = await import("../src/storage/paystore.js");
const { checkPayment } = await import("../src/chain/solana.js");

const n = issueNonce("W1");
assert.equal(consume("W2", n, "sigA"), false, "nonce của ví khác bị từ chối");
assert.equal(consume("W1", "lạ", "sigA"), false, "nonce chưa cấp bị từ chối");
assert.equal(consume("W1", n, "sigA"), true, "lần đầu hợp lệ");
assert.equal(consume("W1", n, "sigA"), false, "dùng lại nonce/chữ ký (kể cả từ kết nối khác) bị từ chối");
const n2 = issueNonce("W1");
assert.equal(consume("W1", n2, "sigA"), false, "chữ ký cũ + nonce mới vẫn bị từ chối");
assert.equal(consume("W1", n2, "sigB"), true);
release(n2, "sigB", "W1"); // thanh toán không hợp lệ → được thử lại
assert.equal(consume("W1", n2, "sigB"), true, "sau release thử lại được");
assert.equal(checkPayment(null, "m", 1, "T"), false);
console.log("✅ paystore: nonce server cấp, chống phát lại, release");
process.exit(0);
