import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { Keypair } from "@solana/web3.js";
import { creditRevenue, getCreatorData, getWithdrawal, registerCreator } from "../src/storage/creatorstore.js";
import { executeCreatorWithdraw, type PayoutTransport } from "../src/chain/payout.js";

test("creatorWithdraw concurrency, pre-send refund, and RPC timeout safety", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bb-payout-"));
  const prevDb = process.env.BB_DB_PATH;
  process.env.BB_DB_PATH = path.join(dir, "test.sqlite");
  try {
    const wallet = Keypair.generate().publicKey.toBase58();
    registerCreator(wallet, "STREAMVIP");
    creditRevenue({ creatorWallet: wallet, source: "key_affiliate", amountLamports: 15_000_000, refId: "aff-1", settledOnchain: false });

    let prepareCalls = 0;
    let submitCalls = 0;
    const slowTransport: PayoutTransport = {
      async prepare(_w, _amt) {
        prepareCalls++;
        await new Promise((r) => setTimeout(r, 40));
        return { signature: `sig_${prepareCalls}`, signedTx: "AQID", lastValidBlockHeight: 999999 };
      },
      async submitAndConfirm() {
        submitCalls++;
        await new Promise((r) => setTimeout(r, 40));
      },
    };

    // 1. Hai request rút song song 0.01 SOL khi số dư chỉ có 0.015 SOL → đúng 1 cái thành công, không bao giờ rút quá hoặc gửi trùng tx
    const [r1, r2] = await Promise.allSettled([
      executeCreatorWithdraw(wallet, 10_000_000, "wd-race-1", slowTransport),
      executeCreatorWithdraw(wallet, 10_000_000, "wd-race-2", slowTransport),
    ]);
    const ok = [r1, r2].filter((r) => r.status === "fulfilled");
    const fail = [r1, r2].filter((r) => r.status === "rejected");
    assert.equal(ok.length, 1);
    assert.equal(fail.length, 1);
    assert.equal(prepareCalls, 1);
    assert.equal(submitCalls, 1);
    assert.equal(getCreatorData(wallet)!.balanceLamports, 5_000_000);
    assert.match((ok[0] as PromiseFulfilledResult<{ explorerUrl: string }>).value.explorerUrl, /explorer\.solana\.com\/tx\/sig_1/);

    // 2. Nạp thêm 0.01 SOL → lỗi TRƯỚC lúc gửi (prepare fail) phải hoàn số dư an toàn
    creditRevenue({ creatorWallet: wallet, source: "key_affiliate", amountLamports: 10_000_000, refId: "aff-2", settledOnchain: false });
    assert.equal(getCreatorData(wallet)!.balanceLamports, 15_000_000);
    await assert.rejects(
      () => executeCreatorWithdraw(wallet, 10_000_000, "wd-prep-fail", {
        async prepare() { throw new Error("RPC blockhash unavailable"); },
        async submitAndConfirm() { throw new Error("should not submit"); },
      }),
      /blockhash unavailable/,
    );
    assert.equal(getCreatorData(wallet)!.balanceLamports, 15_000_000);
    assert.equal(getWithdrawal("wd-prep-fail")?.status, "failed");

    // 3. Lỗi timeout SAU lúc gửi (submitAndConfirm timeout) → KHÔNG tự hoàn số dư để chống double-spend
    await assert.rejects(
      () => executeCreatorWithdraw(wallet, 10_000_000, "wd-rpc-timeout", {
        async prepare() { return { signature: "sig_timeout", signedTx: "AQID", lastValidBlockHeight: 999999 }; },
        async submitAndConfirm() { throw new Error("RPC timeout"); },
      }),
      /RPC timeout/,
    );
    assert.equal(getCreatorData(wallet)!.balanceLamports, 5_000_000);
    assert.equal(getWithdrawal("wd-rpc-timeout")?.status, "submitted");
  } finally {
    if (prevDb === undefined) delete process.env.BB_DB_PATH;
    else process.env.BB_DB_PATH = prevDb;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
