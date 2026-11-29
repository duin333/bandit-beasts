import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import anchor from "@coral-xyz/anchor";
import { Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { create, fetchAsset, mplCore } from "@metaplex-foundation/mpl-core";
import { generateSigner, keypairIdentity, publicKey } from "@metaplex-foundation/umi";
import { marketInstruction } from "../../../packages/shared/src/bbmarket.ts";

const { AnchorProvider, Program, BN } = anchor;
const provider = AnchorProvider.env(), connection = provider.connection, authority = provider.wallet.payer;
const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(connection.rpcEndpoint).hostname);
if (!isLocal && new URL(connection.rpcEndpoint).href !== "https://api.devnet.solana.com/") throw new Error("On-chain regression tests only run on localnet or the explicit official Devnet endpoint");
if (!isLocal && !process.env.TREASURY_PUBKEY) throw new Error("Devnet test requires the project's TREASURY_PUBKEY; never initialize a throwaway treasury");
const metadataBase = process.env.MARKET_METADATA_BASE ?? process.env.PUBLIC_URL ?? "http://localhost:2567";
const idl = JSON.parse(fs.readFileSync(new URL("../target/idl/bb_market.json", import.meta.url), "utf8"));
const program = new Program(idl, provider);
const core = new PublicKey("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");
const pda = (...seeds: (string | PublicKey)[]) => PublicKey.findProgramAddressSync(seeds.map(s => typeof s === "string" ? Buffer.from(s) : s.toBuffer()), program.programId)[0];
const config = pda("config"), seller = Keypair.generate(), a = Keypair.generate(), b = Keypair.generate(), creator = Keypair.generate();
let treasury = process.env.TREASURY_PUBKEY ? new PublicKey(process.env.TREASURY_PUBKEY) : Keypair.generate().publicKey;
if (!isLocal) {
  const file = new URL(`../../../keys/market-test-${randomUUID()}.json`, import.meta.url);
  fs.writeFileSync(file, JSON.stringify({ seller: [...seller.secretKey], buyerA: [...a.secretKey], buyerB: [...b.secretKey], creator: [...creator.secretKey] }), { mode: 0o600 });
}
const report = { rpc: connection.rpcEndpoint, program: program.programId.toBase58(), checks: [] as string[], signatures: [] as string[] };
const checked = (message: string) => { report.checks.push(message); console.log(`PASS ${message}`); };
async function rpc(name: string, args: unknown[], accounts: Record<string, unknown>, signers: Keypair[] = []) {
  let instruction = await program.methods[name](...args).accountsStrict(accounts).instruction();
  if (name === "buyNow") {
    const ours = marketInstruction(program.programId, { kind: "buy_now" }, accounts as Record<string, PublicKey>);
    assert.ok(ours.data.equals(instruction.data)); assert.deepEqual(ours.keys, instruction.keys); instruction = ours;
  }
  const payer = signers[0] ?? authority;
  const tx = new Transaction().add(instruction); tx.feePayer = payer.publicKey;
  const uniqueSigners = [...new Map([payer, ...signers].map(s => [s.publicKey.toBase58(), s])).values()];
  const signature = await sendAndConfirmTransaction(connection, tx, uniqueSigners, { commitment: "confirmed" });
  report.signatures.push(signature); return signature;
}
const base = { config, coreProgram: core, systemProgram: SystemProgram.programId };
const configInfo = await connection.getAccountInfo(config);
if (configInfo) {
  const cfg = await program.account.marketConfig.fetch(config);
  assert.ok(cfg.authority.equals(authority.publicKey)); treasury = cfg.treasury;
  if (!isLocal) assert.equal(treasury.toBase58(), process.env.TREASURY_PUBKEY, "Existing Devnet config must use the project's treasury");
}
await sendAndConfirmTransaction(connection, new Transaction().add(
  ...[[seller.publicKey, 120_000_000], [a.publicKey, 180_000_000], [b.publicKey, 180_000_000], [creator.publicKey, 1_000_000], [treasury, 1_000_000]].map(([to, lamports]) => SystemProgram.transfer({ fromPubkey: authority.publicKey, toPubkey: to as PublicKey, lamports: lamports as number })),
), [authority]);
const programData = PublicKey.findProgramAddressSync([program.programId.toBuffer()], new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111"))[0];
if (!configInfo) {
  await assert.rejects(() => rpc("initConfig", [metadataBase], { config, authority: a.publicKey, treasury, program: program.programId, programData, systemProgram: SystemProgram.programId }, [a]));
  await rpc("initConfig", [metadataBase], { config, authority: authority.publicKey, treasury, program: program.programId, programData, systemProgram: SystemProgram.programId });
}
checked("Config initialization restricted to the actual program upgrade authority");
const cfg = await program.account.marketConfig.fetch(config);
const umi = createUmi(connection.rpcEndpoint, "confirmed").use(mplCore());
umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(authority.secretKey)));
let serial = 0;
async function mint() {
  const asset = generateSigner(umi), instanceId = randomUUID(), itemId = "nft_classic_2";
  await create(umi, { asset, owner: publicKey(seller.publicKey.toBase58()), name: "Bandit Beasts escrow test",
    uri: `${cfg.metadataBase}/meta/loot/${itemId}.json?inst=${instanceId}`,
    plugins: [{ type: "Royalties", basisPoints: 350, creators: [{ address: publicKey(treasury.toBase58()), percentage: 100 }], ruleSet: { type: "None" } }],
  }).sendAndConfirm(umi);
  const assetKey = new PublicKey(asset.publicKey), assetState = pda("asset", assetKey), listing = pda("listing", assetKey);
  const args = { itemId, instanceId, rarity: 0, serialNo: new BN(++serial), maxSupply: 50, seasonId: "S1" };
  const accounts = { config, authority: authority.publicKey, asset: assetKey, assetState, systemProgram: SystemProgram.programId };
  await assert.rejects(() => rpc("registerAsset", [args], { ...accounts, authority: a.publicKey }, [a]));
  await rpc("registerAsset", [args], accounts);
  return { asset: assetKey, assetState, listing };
}
const nftOwner = async (asset: PublicKey) => (await fetchAsset(umi, publicKey(asset.toBase58()))).owner.toString();
async function list(asset: Awaited<ReturnType<typeof mint>>, kind = 0, durationSec = 0) {
  await rpc("listItem", [new BN(20_000_000), kind, durationSec], { ...base, ...asset, seller: seller.publicKey }, [seller]);
  assert.equal(await nftOwner(asset.asset), asset.listing.toBase58());
}
function buyAccounts(asset: Awaited<ReturnType<typeof mint>>, buyer: Keypair, affiliate = treasury, referral: PublicKey | null = null) {
  return { ...base, ...asset, buyer: buyer.publicKey, seller: seller.publicKey, treasury, affiliate, referral: referral ?? pda("referral", buyer.publicKey) };
}
const canceled = await mint();
await assert.rejects(() => rpc("listItem", [new BN(1), 0, 0], { ...base, ...canceled, seller: seller.publicKey }, [seller]));
await list(canceled);
await assert.rejects(() => rpc("cancelListing", [], { ...base, ...canceled, seller: a.publicKey }, [a]));
await rpc("cancelListing", [], { ...base, ...canceled, seller: seller.publicKey }, [seller]);
assert.equal(await nftOwner(canceled.asset), seller.publicKey.toBase58());
checked("Real Core escrow, authenticated registration, floor price, seller-only cancellation and NFT return");
const fixed = await mint(); await list(fixed);
const listingRent = (await connection.getAccountInfo(fixed.listing))!.lamports;
const beforeSeller = await connection.getBalance(seller.publicKey), beforeTreasury = await connection.getBalance(treasury);
await rpc("buyNow", [], buyAccounts(fixed, a), [a]);
assert.equal(await nftOwner(fixed.asset), a.publicKey.toBase58());
assert.equal(await connection.getBalance(seller.publicKey) - beforeSeller, 19_300_000 + listingRent);
assert.equal(await connection.getBalance(treasury) - beforeTreasury, 700_000);
assert.equal(await connection.getAccountInfo(fixed.listing), null);
await assert.rejects(() => rpc("buyNow", [], buyAccounts(fixed, b), [b]));
await assert.rejects(() => rpc("listItem", [new BN(20_000_000), 0, 0], { ...base, ...fixed, seller: a.publicKey }, [a]));
checked("Fixed buy pays exact 96.5/3.5 split, closes escrow, prevents duplicate buy and enforces five-minute resell lock");
const creatorAccount = pda("creator", creator.publicKey), referral = pda("referral", b.publicKey);
await rpc("registerCreator", ["ANCHOR_TEST"], { config, authority: authority.publicKey, creator: creatorAccount, wallet: creator.publicKey, systemProgram: SystemProgram.programId });
await rpc("bindReferral", [], { config, authority: authority.publicKey, creator: creatorAccount, buyer: b.publicKey, referral, systemProgram: SystemProgram.programId });
const referred = await mint(); await list(referred);
const creatorBefore = await connection.getBalance(creator.publicKey), trBefore = await connection.getBalance(treasury);
await assert.rejects(() => rpc("buyNow", [], buyAccounts(referred, b, a.publicKey, referral), [b]));
await rpc("buyNow", [], buyAccounts(referred, b, creator.publicKey, referral), [b]);
assert.equal(await connection.getBalance(creator.publicKey) - creatorBefore, 350_000);
assert.equal(await connection.getBalance(treasury) - trBefore, 350_000);
checked("Verified on-chain referral pays exact 1.75/1.75 split and rejects recipient substitution");
const race = await mint(); await list(race);
const raced = await Promise.allSettled([rpc("buyNow", [], buyAccounts(race, a), [a]), rpc("buyNow", [], buyAccounts(race, b, creator.publicKey, referral), [b])]);
assert.equal(raced.filter(r => r.status === "fulfilled").length, 1);
assert.equal(await nftOwner(race.asset), (raced[0].status === "fulfilled" ? a : b).publicKey.toBase58());
checked("Two concurrent buyers produce exactly one sale and one NFT owner");
const auction = await mint(), emptyAuction = await mint(); await list(auction, 1, 300); await list(emptyAuction, 1, 300);
const bidAccounts = (bidder: Keypair, previousBidder: PublicKey, affiliate = treasury, ref: PublicKey | null = null) => ({ config, listing: auction.listing, asset: auction.asset, bidder: bidder.publicKey, previousBidder, affiliate, referral: ref ?? pda("referral", bidder.publicKey), systemProgram: SystemProgram.programId });
await rpc("placeBid", [new BN(20_000_000)], bidAccounts(a, a.publicKey), [a]);
await assert.rejects(() => rpc("placeBid", [new BN(30_000_000)], bidAccounts(seller, a.publicKey), [seller]));
await assert.rejects(() => rpc("placeBid", [new BN(21_000_000)], bidAccounts(b, a.publicKey, creator.publicKey, referral), [b]));
const refundBefore = await connection.getBalance(a.publicKey);
await assert.rejects(() => rpc("placeBid", [new BN(26_000_000)], bidAccounts(b, creator.publicKey, creator.publicKey, referral), [b]));
await rpc("placeBid", [new BN(26_000_000)], bidAccounts(b, a.publicKey, creator.publicKey, referral), [b]);
assert.equal(await connection.getBalance(a.publicKey) - refundBefore, 20_000_000);
await assert.rejects(() => rpc("cancelListing", [], { ...base, ...auction, seller: seller.publicKey }, [seller]));
checked("Auction holds SOL on-chain, refunds the former bidder atomically, rejects self-bids/low bids/cancellation after a bid");
const offerNft = await mint(), offer = pda("offer", offerNft.asset, b.publicKey);
const now = async () => (await connection.getBlockTime(await connection.getSlot("confirmed")))!;
await rpc("makeOffer", [new BN(20_000_000), new BN(await now() + 3600)], { config, ...offerNft, offer, buyer: b.publicKey, affiliate: creator.publicKey, referral, systemProgram: SystemProgram.programId }, [b]);
const offerCreatorBefore = await connection.getBalance(creator.publicKey), offerTreasuryBefore = await connection.getBalance(treasury);
await rpc("acceptOffer", [], { ...base, ...offerNft, offer, seller: seller.publicKey, buyer: b.publicKey, treasury, affiliate: creator.publicKey }, [seller]);
assert.equal(await nftOwner(offerNft.asset), b.publicKey.toBase58()); assert.equal(await connection.getAccountInfo(offer), null);
assert.equal(await connection.getBalance(creator.publicKey) - offerCreatorBefore, 350_000);
assert.equal(await connection.getBalance(treasury) - offerTreasuryBefore, 350_000);
checked("Direct offer escrows SOL, atomically transfers the real Core asset, pays exact affiliate fees and returns offer rent");
const cancelNft = await mint(), cancelOffer = pda("offer", cancelNft.asset, a.publicKey);
await rpc("makeOffer", [new BN(20_000_000), new BN(await now() + 3600)], { config, ...cancelNft, offer: cancelOffer, buyer: a.publicKey, affiliate: treasury, referral: pda("referral", a.publicKey), systemProgram: SystemProgram.programId }, [a]);
const cancelFunds = (await connection.getAccountInfo(cancelOffer))!.lamports, cancelBefore = await connection.getBalance(a.publicKey);
const cancelSig = await rpc("cancelOffer", [], { offer: cancelOffer, buyer: a.publicKey }, [a]);
const cancelTx = await connection.getTransaction(cancelSig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
assert.equal(await connection.getBalance(a.publicKey) - cancelBefore, cancelFunds - cancelTx!.meta!.fee);
checked("Cancel offer returns all escrowed SOL and rent to the authenticated buyer");
const expiryNft = await mint(), expiredOffer = pda("offer", expiryNft.asset, b.publicKey);
await rpc("makeOffer", [new BN(20_000_000), new BN(await now() + 90)], { config, ...expiryNft, offer: expiredOffer, buyer: b.publicKey, affiliate: creator.publicKey, referral, systemProgram: SystemProgram.programId }, [b]);
const settle = (asset: Awaited<ReturnType<typeof mint>>, buyer: PublicKey, affiliate = treasury) => ({ ...base, ...asset, keeper: authority.publicKey, seller: seller.publicKey, buyer, treasury, affiliate });
await assert.rejects(() => rpc("settleAuction", [], settle(auction, b.publicKey, creator.publicKey)));
let auctionState = await program.account.listing.fetch(auction.listing);
while (await now() < auctionState.endsAt.toNumber() - 45) await new Promise(r => setTimeout(r, 1000));
const oldEnd = auctionState.endsAt.toNumber();
await rpc("placeBid", [new BN(40_000_000)], bidAccounts(a, b.publicKey), [a]);
auctionState = await program.account.listing.fetch(auction.listing); assert.equal(auctionState.endsAt.toNumber(), oldEnd + 60);
checked("A real bid in the last minute extends the auction by exactly 60 seconds");
while (await now() <= auctionState.endsAt.toNumber()) await new Promise(r => setTimeout(r, 1000));
const finalSeller = await connection.getBalance(seller.publicKey), finalTreasury = await connection.getBalance(treasury);
const finalEscrow = (await connection.getAccountInfo(auction.listing))!.lamports;
await rpc("settleAuction", [], settle(auction, a.publicKey));
assert.equal(await nftOwner(auction.asset), a.publicKey.toBase58());
assert.equal(await connection.getBalance(seller.publicKey) - finalSeller, finalEscrow - 1_400_000);
assert.equal(await connection.getBalance(treasury) - finalTreasury, 1_400_000);
await rpc("settleAuction", [], settle(emptyAuction, seller.publicKey));
assert.equal(await nftOwner(emptyAuction.asset), seller.publicKey.toBase58());
assert.equal(await connection.getAccountInfo(auction.listing), null);
checked("Permissionless settlement pays exact proceeds and transfers winner NFT; empty auction returns NFT; escrow accounts close");
await assert.rejects(() => rpc("acceptOffer", [], { ...base, ...expiryNft, offer: expiredOffer, seller: seller.publicKey, buyer: b.publicKey, treasury, affiliate: creator.publicKey }, [seller]));
const expiryFunds = (await connection.getAccountInfo(expiredOffer))!.lamports, expiryBefore = await connection.getBalance(b.publicKey);
await rpc("expireOffer", [], { keeper: authority.publicKey, buyer: b.publicKey, offer: expiredOffer });
assert.equal(await connection.getBalance(b.publicKey) - expiryBefore, expiryFunds);
checked("Expired offers cannot be accepted; permissionless expiry returns all funds to the recorded buyer");
await rpc("listItem", [new BN(20_000_000), 0, 0], { ...base, ...fixed, seller: a.publicKey }, [a]);
checked("Resell succeeds after the full five-minute on-chain cooldown");
const out = process.env.MARKET_REPORT_FILE ?? "../../docs/reviews/track-b/market-anchor-report.json";
fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ checks: report.checks.length, signatures: report.signatures.length, rpc: report.rpc, program: report.program }));
