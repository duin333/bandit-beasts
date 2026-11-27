// Test NFT Metaplex Core trên localnet: huy hiệu soulbound, mua skin (thanh toán + memo → mint), xác minh sở hữu.
// Chạy qua scripts/test-localnet.sh (cần programs/vendor/mpl_core.so — lấy bằng scripts/fetch-mpl-core.sh).
import assert from "node:assert/strict";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, TransactionInstruction, sendAndConfirmTransaction } from "@solana/web3.js";
import { SKINS, skinMemo } from "@bb/shared";

const conn = new Connection(process.env.SOLANA_RPC!, "confirmed");
const server = Keypair.generate(), player = Keypair.generate(), other = Keypair.generate(), treasury = Keypair.generate();
for (const k of [server, player]) await conn.confirmTransaction(await conn.requestAirdrop(k.publicKey, 5 * LAMPORTS_PER_SOL), "confirmed");
process.env.SERVER_KEYPAIR = JSON.stringify([...server.secretKey]);
process.env.TREASURY_PUBKEY = treasury.publicKey.toBase58();
const { mintBadge, mintSkin, verifySkinOwnership } = await import("../src/chain/nft.ts");
const { verifyPayment } = await import("../src/chain/solana.ts");
const { createUmi } = await import("@metaplex-foundation/umi-bundle-defaults");
const { keypairIdentity, publicKey } = await import("@metaplex-foundation/umi");
const { fetchAsset, mplCore, transferV1 } = await import("@metaplex-foundation/mpl-core");

// 1) Huy hiệu vô địch: đúng chủ, bị đóng băng, chuyển nhượng phải thất bại
const badge = await mintBadge(player.publicKey.toBase58(), { matchId: "m1", code: "ABC123", mode: "duo", map: "Cảng Cá", team: "Đỏ" });
assert.ok(badge, "mint huy hiệu thất bại");
const umi = createUmi(process.env.SOLANA_RPC!, "confirmed").use(mplCore());
const b = await fetchAsset(umi, publicKey(badge.asset));
assert.equal(b.owner.toString(), player.publicKey.toBase58());
assert.equal(b.permanentFreezeDelegate?.frozen, true, "huy hiệu phải bị đóng băng (soulbound)");
umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(player.secretKey)));
await assert.rejects(transferV1(umi, { asset: publicKey(badge.asset), newOwner: publicKey(other.publicKey.toBase58()) }).sendAndConfirm(umi), "huy hiệu không được chuyển nhượng");
console.log("✅ huy hiệu soulbound OK", badge.asset);

// 2) Mua skin: người chơi chuyển SOL + memo → server xác minh → mint
const nonce = "n1";
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const payTx = (lamports: number, memo: string) => new Transaction().add(
  SystemProgram.transfer({ fromPubkey: player.publicKey, toPubkey: treasury.publicKey, lamports }),
  new TransactionInstruction({ programId: MEMO, keys: [{ pubkey: player.publicKey, isSigner: true, isWritable: false }], data: Buffer.from(memo) }),
);
const sigOk = await sendAndConfirmTransaction(conn, payTx(SKINS.neon.priceLamports, skinMemo("neon", nonce)), [player]);
const sigCheap = await sendAndConfirmTransaction(conn, payTx(SKINS.neon.priceLamports - 1, skinMemo("neon", "n2")), [player]);
assert.ok(await verifyPayment({ signature: sigOk, memo: skinMemo("neon", nonce), minLamports: SKINS.neon.priceLamports, from: player.publicKey.toBase58() }));
assert.ok(!(await verifyPayment({ signature: sigCheap, memo: skinMemo("neon", "n2"), minLamports: SKINS.neon.priceLamports })), "trả thiếu phải bị từ chối");
assert.ok(!(await verifyPayment({ signature: sigOk, memo: skinMemo("neon", nonce), minLamports: SKINS.neon.priceLamports, from: other.publicKey.toBase58() })), "sai người trả phải bị từ chối");
const skin = await mintSkin(player.publicKey.toBase58(), "neon");
assert.ok(skin, "mint skin thất bại");
const s = await fetchAsset(umi, publicKey(skin.asset));
assert.equal(s.royalties?.basisPoints, 500, "royalty 5%");
assert.ok(await verifySkinOwnership(player.publicKey.toBase58(), skin.asset, "neon"));
assert.ok(!(await verifySkinOwnership(other.publicKey.toBase58(), skin.asset, "neon")), "người khác không được khai skin này");
assert.ok(!(await verifySkinOwnership(player.publicKey.toBase58(), skin.asset, "gold")), "không được khai sai loại skin");
assert.ok(!(await verifySkinOwnership(player.publicKey.toBase58(), badge.asset, "neon")), "huy hiệu không phải skin");
// skin chuyển nhượng được
await transferV1(umi, { asset: publicKey(skin.asset), newOwner: publicKey(other.publicKey.toBase58()) }).sendAndConfirm(umi);
assert.ok(await verifySkinOwnership(other.publicKey.toBase58(), skin.asset, "neon"), "sau khi chuyển, chủ mới dùng được skin");
// 3) Hết trận: người thắng đã liên kết ví tự nhận huy hiệu
{
  const { Match } = await import("../src/game/match.ts");
  const { PROFILES } = await import("@bb/shared");
  const msgs: any[] = [];
  const m = new Match("WIN001", "duo", "h", true, PROFILES.hackathon_full, () => {});
  const p = m.addPlayer("h", "H", "cat", false, (x) => msgs.push(x)) as any;
  p.wallet = player.publicKey.toBase58();
  await m.start("h");
  clearInterval((m as any).loop);
  (m as any).end(p.team);
  for (let i = 0; i < 60 && !msgs.some((x) => x.t === "nftMinted"); i++) await new Promise((r) => setTimeout(r, 500));
  const minted = msgs.find((x) => x.t === "nftMinted");
  assert.ok(minted && minted.kind === "badge", "người thắng phải nhận huy hiệu khi hết trận");
  assert.equal((await fetchAsset(umi, publicKey(minted.asset))).owner.toString(), player.publicKey.toBase58());
  console.log("✅ hết trận tự mint huy hiệu cho người thắng");
}
console.log("✅ skin NFT OK (thanh toán, mint, royalty 5%, chuyển nhượng, chống khai man)", skin.asset);
process.exit(0);
