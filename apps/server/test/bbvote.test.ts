// Test program bb_vote trên localnet (solana-test-validator). Chạy qua: bash scripts/test-localnet.sh
// Luôn kiểm discriminator; phần on-chain chỉ chạy khi SOLANA_RPC trỏ tới validator đang chạy.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { DISC, ballotPda, castVoteIx, decodeVoteRound, quadraticCostFrom, roundPda } from "@bb/shared/src/bbvote.ts";

for (const [name, bytes] of Object.entries(DISC)) {
  const pre = name === "VoteRound" ? `account:${name}` : `global:${name}`;
  assert.deepEqual([...bytes], [...createHash("sha256").update(pre).digest().subarray(0, 8)], `discriminator ${name} sai`);
}
console.log("✅ discriminator khớp Anchor");

const RPC = process.env.SOLANA_RPC;
if (!RPC || !process.env.BB_VOTE_PROGRAM_ID) { console.log("(bỏ qua phần on-chain: chưa có SOLANA_RPC/BB_VOTE_PROGRAM_ID)"); process.exit(0); }

const conn = new Connection(RPC, "confirmed");
const program = new PublicKey(process.env.BB_VOTE_PROGRAM_ID);
const authority = Keypair.generate(), voter = Keypair.generate(), treasury = Keypair.generate();
for (const k of [authority, voter]) await conn.confirmTransaction(await conn.requestAirdrop(k.publicKey, 5 * LAMPORTS_PER_SOL), "confirmed");
process.env.SERVER_KEYPAIR = JSON.stringify([...authority.secretKey]);
process.env.TREASURY_PUBKEY = treasury.publicKey.toBase58();
const { chain } = await import("../src/chain/chain.ts");
assert.ok(chain.enabled, "chain phải bật khi có keypair + program id");

const matchId = crypto.randomUUID();
assert.ok(await chain.openRound(matchId, 1, 3, Math.floor(Date.now() / 1000) + 60), "init_round thất bại");
const round = roundPda(program, matchId, 1);
const vote = (option: number, qty: number) => sendAndConfirmTransaction(conn, new Transaction().add(castVoteIx(program, voter.publicKey, round, option, qty)), [voter]);

const before = await conn.getBalance(round);
await vote(2, 3); // 1+4+9 = 14 đơn vị
await vote(0, 2); // phiếu 4,5 của ví này: 16+25 = 41 đơn vị (quadratic tính tiếp)
const paidLamports = (await conn.getBalance(round)) - before;
assert.equal(paidLamports, quadraticCostFrom(0, 3) + quadraticCostFrom(3, 2), "phí quadratic sai");
await assert.rejects(vote(1, 6), "vượt trần 10 phiếu/ví phải bị từ chối");
await assert.rejects(vote(7, 1), "option ngoài phạm vi phải bị từ chối");

const paid = await chain.readPaid(matchId, 1);
assert.deepEqual(paid, [2, 0, 3, 0]);
const ballot = await conn.getAccountInfo(ballotPda(program, round, voter.publicKey));
assert.equal(ballot!.data.readUInt16LE(8), 5);

assert.ok(await chain.finalize(matchId, 1, [1, 4, 0], ["p1:a", "p2:b"], 0), "finalize thất bại");
const r = decodeVoteRound((await conn.getAccountInfo(round))!.data);
assert.equal(r.finalized, true);
assert.deepEqual(r.free.slice(0, 3), [1, 4, 0]);
assert.equal(r.winner, 1, "tổng: [3, 4, 3] → lựa chọn 1 thắng");
assert.equal(await conn.getBalance(treasury.publicKey), paidLamports, "kho bạc phải nhận đủ phí");
await assert.rejects(vote(0, 1), "vote sau khi chốt phải bị từ chối");
console.log(`✅ bb_vote on-chain OK (phí ${paidLamports / LAMPORTS_PER_SOL} SOL → kho bạc, winner=${r.winner})`);
process.exit(0);
