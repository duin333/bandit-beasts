import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  BB_MARKET_PROGRAM_ID,
  MARKET_DISC,
  MARKET_ACCOUNT_LAYOUT,
  marketInstruction,
  decodeMarketAccount,
  decodeMarketEvent,
  decodeMarketEventsFromLogs,
  marketPda,
} from "../../../packages/shared/src/bbmarket.ts";
import { BB_MARKET_PROGRAM_ID as LOOT_MARKET_PROGRAM_ID } from "../../../packages/shared/src/loot.ts";
import { decodeSnapshot, encodeSnapshot, type RosterEntry } from "../../../packages/shared/src/codec.ts";
import type { Snapshot } from "../../../packages/shared/src/protocol.ts";
const { Program, AnchorProvider, Wallet, BN } = anchor;
const idl = JSON.parse(fs.readFileSync(new URL("../../../packages/shared/src/bb-market-idl.json", import.meta.url), "utf8"));
const wallet = new Wallet(Keypair.generate()), provider = new AnchorProvider(new Connection("http://127.0.0.1:8899"), wallet, {});
const program = new Program(idl, provider);
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
for (const [name, disc] of Object.entries(MARKET_DISC)) {
  const scope = name[0] === name[0].toLowerCase() ? "global" : ["AssetRegistered", "ListingChanged", "BidPlaced", "TradeSettled", "OfferChanged"].includes(name) ? "event" : "account";
  assert.deepEqual([...disc], [...createHash("sha256").update(`${scope}:${name}`).digest().subarray(0, 8)]);
}
const names = new Set(Object.values(MARKET_ACCOUNT_LAYOUT).flat().map(([name]) => name));
const accounts = Object.fromEntries([...names].map(name => [name, Keypair.generate().publicKey]));
const actions = [
  [{ kind: "init_config", metadataBase: "http://localhost:2567" }, ["http://localhost:2567"]],
  [{ kind: "register_asset", itemId: "nft_classic_2", instanceId: "instance_123", rarity: 0, serialNo: 7n, maxSupply: 50, seasonId: "S1" }, [{ itemId: "nft_classic_2", instanceId: "instance_123", rarity: 0, serialNo: new BN(7), maxSupply: 50, seasonId: "S1" }]],
  [{ kind: "register_creator", code: "STREAMER" }, ["STREAMER"]],
  [{ kind: "bind_referral" }, []],
  [{ kind: "list_item", price: 20_000_000n, listingKind: 1, durationSec: 300 }, [new BN(20_000_000), 1, 300]],
  [{ kind: "cancel_listing" }, []], [{ kind: "buy_now" }, []],
  [{ kind: "place_bid", amount: 26_000_000n }, [new BN(26_000_000)]], [{ kind: "settle_auction" }, []],
  [{ kind: "make_offer", price: 20_000_000n, expiresAt: 1_900_000_000 }, [new BN(20_000_000), new BN(1_900_000_000)]],
  [{ kind: "accept_offer" }, []], [{ kind: "cancel_offer" }, []], [{ kind: "expire_offer" }, []],
] as const;
for (const [action, args] of actions) {
  const ours = marketInstruction(program.programId, action, accounts);
  const generated = await program.methods[camel(action.kind)](...args).accountsStrict(accounts).instruction();
  assert.ok(ours.data.equals(generated.data), `${action.kind}: Borsh instruction must match the generated Anchor IDL`);
  assert.deepEqual(ours.keys, generated.keys, `${action.kind}: account order and privileges must match Anchor`);
}
const listing = { asset: accounts.asset, seller: accounts.seller, kind: 1, price: new BN("9007199254740993"), highestBid: new BN("9007199254741993"), highestBidder: accounts.buyer, affiliate: accounts.affiliate, endsAt: new BN(1900000000), originalEndsAt: new BN(1899999400), createdAt: new BN(1899999100), bump: 254 };
const encoded = await program.coder.accounts.encode("listing", listing);
const decoded = decodeMarketAccount("Listing", encoded);
assert.equal(decoded.price, 9007199254740993n); assert.equal(decoded.highestBid, 9007199254741993n);
assert.ok(decoded.asset.equals(accounts.asset)); assert.equal(decoded.endsAt, 1900000000); assert.equal(decoded.bump, 254);
assert.throws(() => decodeMarketAccount("Offer", encoded));
assert.throws(() => decodeMarketAccount("Listing", encoded.subarray(0, encoded.length - 1)));
assert.throws(() => marketInstruction(program.programId, { kind: "place_bid", amount: -1n }, accounts));
assert.throws(() => marketInstruction(program.programId, { kind: "place_bid", amount: 1n << 64n }, accounts));
assert.throws(() => marketInstruction(program.programId, { kind: "buy_now" }, {}));
assert.equal(marketPda(program.programId, "listing", accounts.asset).toBase58(), anchor.web3.PublicKey.findProgramAddressSync([Buffer.from("listing"), accounts.asset.toBuffer()], program.programId)[0].toBase58());

// ---- Program ID parity across bbmarket.ts, loot.ts, and IDL ----
assert.equal(BB_MARKET_PROGRAM_ID.toBase58(), LOOT_MARKET_PROGRAM_ID);
assert.equal(LOOT_MARKET_PROGRAM_ID, idl.address);

// ---- Event encoders & decodeMarketEvent round-trips ----
const borshStr = (s: string) => {
  const bytes = Buffer.from(s, "utf8");
  const len = Buffer.alloc(4);
  len.writeUInt32LE(bytes.length, 0);
  return Buffer.concat([len, bytes]);
};
const borshU8 = (n: number) => Buffer.from([n]);
const borshU32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n, 0); return b; };
const borshU64 = (n: bigint) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(n, 0); return b; };
const borshI64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(n), 0); return b; };

const kAsset = Keypair.generate().publicKey;
const kListing = Keypair.generate().publicKey;
const kOffer = Keypair.generate().publicKey;
const kSeller = Keypair.generate().publicKey;
const kBuyer = Keypair.generate().publicKey;
const kBidder = Keypair.generate().publicKey;
const kAffiliate = Keypair.generate().publicKey;

// 1. AssetRegistered (max string lengths 32 / 40 / 8 + > MAX_SAFE_INTEGER u64)
const assetRegPayload = Buffer.concat([
  Buffer.from(MARKET_DISC.AssetRegistered),
  kAsset.toBuffer(),
  borshStr("a".repeat(32)),
  borshStr("inst_" + "b".repeat(35)),
  borshU8(4),
  borshU64(9_007_199_254_740_993n),
  borshU32(50),
  borshStr("S1_2026!"),
]);
const assetRegDecoded = decodeMarketEvent(assetRegPayload);
assert.ok(assetRegDecoded && assetRegDecoded.name === "AssetRegistered");
assert.ok(assetRegDecoded.data.asset.equals(kAsset));
assert.equal(assetRegDecoded.data.itemId, "a".repeat(32));
assert.equal(assetRegDecoded.data.instanceId, "inst_" + "b".repeat(35));
assert.equal(assetRegDecoded.data.rarity, 4);
assert.equal(assetRegDecoded.data.serialNo, 9_007_199_254_740_993n);
assert.equal(assetRegDecoded.data.maxSupply, 50);
assert.equal(assetRegDecoded.data.seasonId, "S1_2026!");

const anchorAssetReg = program.coder.events.decode(assetRegPayload.toString("base64"));
assert.ok(anchorAssetReg && anchorAssetReg.name.toLowerCase() === "assetregistered");
assert.equal((anchorAssetReg.data as { itemId: string }).itemId, assetRegDecoded.data.itemId);
assert.equal((anchorAssetReg.data as { instanceId: string }).instanceId, assetRegDecoded.data.instanceId);
assert.equal((anchorAssetReg.data as { seasonId: string }).seasonId, assetRegDecoded.data.seasonId);

// UTF-8 AssetRegistered
const utf8AssetReg = decodeMarketEvent(Buffer.concat([
  Buffer.from(MARKET_DISC.AssetRegistered),
  kAsset.toBuffer(),
  borshStr("cổ_vật_1"),
  borshStr("inst_★_1"),
  borshU8(2),
  borshU64(42n),
  borshU32(250),
  borshStr("Mùa1"),
]));
assert.ok(utf8AssetReg && utf8AssetReg.name === "AssetRegistered");
assert.equal(utf8AssetReg.data.itemId, "cổ_vật_1");
assert.equal(utf8AssetReg.data.instanceId, "inst_★_1");
assert.equal(utf8AssetReg.data.seasonId, "Mùa1");

// 2. ListingChanged (negative & positive i64, u64 > MAX_SAFE_INTEGER)
const listingChangedPayload = Buffer.concat([
  Buffer.from(MARKET_DISC.ListingChanged),
  kListing.toBuffer(),
  kAsset.toBuffer(),
  kSeller.toBuffer(),
  borshU8(1),
  borshU64(9_007_199_254_740_999n),
  borshI64(-1_700_000_000),
  borshU8(2),
  borshI64(1_764_384_000),
]);
const listingChangedDecoded = decodeMarketEvent(listingChangedPayload);
assert.ok(listingChangedDecoded && listingChangedDecoded.name === "ListingChanged");
assert.ok(listingChangedDecoded.data.listing.equals(kListing));
assert.ok(listingChangedDecoded.data.asset.equals(kAsset));
assert.ok(listingChangedDecoded.data.seller.equals(kSeller));
assert.equal(listingChangedDecoded.data.kind, 1);
assert.equal(listingChangedDecoded.data.price, 9_007_199_254_740_999n);
assert.equal(listingChangedDecoded.data.endsAt, -1_700_000_000);
assert.equal(listingChangedDecoded.data.status, 2);
assert.equal(listingChangedDecoded.data.timestamp, 1_764_384_000);
const anchorListingChanged = program.coder.events.decode(listingChangedPayload.toString("base64"));
assert.ok(anchorListingChanged && anchorListingChanged.name.toLowerCase() === "listingchanged");

// 3. BidPlaced
const bidPlacedPayload = Buffer.concat([
  Buffer.from(MARKET_DISC.BidPlaced),
  kListing.toBuffer(),
  kAsset.toBuffer(),
  kBidder.toBuffer(),
  borshU64(9_007_199_254_741_111n),
  kAffiliate.toBuffer(),
  borshI64(1_764_384_600),
  borshI64(1_764_384_010),
]);
const bidPlacedDecoded = decodeMarketEvent(bidPlacedPayload);
assert.ok(bidPlacedDecoded && bidPlacedDecoded.name === "BidPlaced");
assert.ok(bidPlacedDecoded.data.listing.equals(kListing));
assert.ok(bidPlacedDecoded.data.asset.equals(kAsset));
assert.ok(bidPlacedDecoded.data.bidder.equals(kBidder));
assert.equal(bidPlacedDecoded.data.amount, 9_007_199_254_741_111n);
assert.ok(bidPlacedDecoded.data.affiliate.equals(kAffiliate));
assert.equal(bidPlacedDecoded.data.endsAt, 1_764_384_600);
assert.equal(bidPlacedDecoded.data.timestamp, 1_764_384_010);
const anchorBidPlaced = program.coder.events.decode(bidPlacedPayload.toString("base64"));
assert.ok(anchorBidPlaced && anchorBidPlaced.name.toLowerCase() === "bidplaced");

// 4. TradeSettled (cross-check with Anchor types.encode + events.decode)
const tradeSettledBody = await program.coder.types.encode("tradeSettled", {
  asset: kAsset,
  seller: kSeller,
  buyer: kBuyer,
  gross: new BN("9007199254740993"),
  sellerNet: new BN("8691947260825059"),
  platformFee: new BN("157625986957967"),
  affiliateFee: new BN("157625986957967"),
  affiliate: kAffiliate,
  kind: 2,
  saleSeq: new BN("9007199254740995"),
  timestamp: new BN(1_764_384_999),
});
const tradeSettledPayload = Buffer.concat([Buffer.from(MARKET_DISC.TradeSettled), tradeSettledBody]);
const tradeSettledDecoded = decodeMarketEvent(tradeSettledPayload);
assert.ok(tradeSettledDecoded && tradeSettledDecoded.name === "TradeSettled");
assert.ok(tradeSettledDecoded.data.asset.equals(kAsset));
assert.ok(tradeSettledDecoded.data.seller.equals(kSeller));
assert.ok(tradeSettledDecoded.data.buyer.equals(kBuyer));
assert.equal(tradeSettledDecoded.data.gross, 9_007_199_254_740_993n);
assert.equal(tradeSettledDecoded.data.sellerNet, 8_691_947_260_825_059n);
assert.equal(tradeSettledDecoded.data.platformFee, 157_625_986_957_967n);
assert.equal(tradeSettledDecoded.data.affiliateFee, 157_625_986_957_967n);
assert.ok(tradeSettledDecoded.data.affiliate.equals(kAffiliate));
assert.equal(tradeSettledDecoded.data.kind, 2);
assert.equal(tradeSettledDecoded.data.saleSeq, 9_007_199_254_740_995n);
assert.equal(tradeSettledDecoded.data.timestamp, 1_764_384_999);

// 5. OfferChanged
const offerChangedPayload = Buffer.concat([
  Buffer.from(MARKET_DISC.OfferChanged),
  kOffer.toBuffer(),
  kAsset.toBuffer(),
  kBuyer.toBuffer(),
  borshU64(9_007_199_254_742_000n),
  kAffiliate.toBuffer(),
  borshI64(1_764_470_400),
  borshU8(0),
  borshI64(1_764_384_100),
]);
const offerChangedDecoded = decodeMarketEvent(offerChangedPayload);
assert.ok(offerChangedDecoded && offerChangedDecoded.name === "OfferChanged");
assert.ok(offerChangedDecoded.data.offer.equals(kOffer));
assert.ok(offerChangedDecoded.data.asset.equals(kAsset));
assert.ok(offerChangedDecoded.data.buyer.equals(kBuyer));
assert.equal(offerChangedDecoded.data.price, 9_007_199_254_742_000n);
assert.ok(offerChangedDecoded.data.affiliate.equals(kAffiliate));
assert.equal(offerChangedDecoded.data.expiresAt, 1_764_470_400);
assert.equal(offerChangedDecoded.data.status, 0);
assert.equal(offerChangedDecoded.data.timestamp, 1_764_384_100);
const anchorOfferChanged = program.coder.events.decode(offerChangedPayload.toString("base64"));
assert.ok(anchorOfferChanged && anchorOfferChanged.name.toLowerCase() === "offerchanged");

// ---- Malformed / Unknown / Bounds / Trailing-byte guards ----
assert.equal(decodeMarketEvent(new Uint8Array(0)), null);
assert.equal(decodeMarketEvent(new Uint8Array(7)), null);
assert.equal(decodeMarketEvent(Buffer.concat([Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]), Buffer.alloc(64)])), null);
assert.equal(decodeMarketEvent(tradeSettledPayload.subarray(0, tradeSettledPayload.length - 1)), null);
assert.equal(decodeMarketEvent(Buffer.concat([tradeSettledPayload, Buffer.from([0])])), null);
assert.equal(decodeMarketEvent(Buffer.concat([listingChangedPayload, Buffer.from([1, 2])])), null);
// Oversized strings in AssetRegistered (itemId > 32, instanceId > 40, seasonId > 8)
assert.equal(decodeMarketEvent(Buffer.concat([
  Buffer.from(MARKET_DISC.AssetRegistered), kAsset.toBuffer(), borshStr("a".repeat(33)), borshStr("ok"), borshU8(1), borshU64(1n), borshU32(10), borshStr("S1"),
])), null);
assert.equal(decodeMarketEvent(Buffer.concat([
  Buffer.from(MARKET_DISC.AssetRegistered), kAsset.toBuffer(), borshStr("ok"), borshStr("b".repeat(41)), borshU8(1), borshU64(1n), borshU32(10), borshStr("S1"),
])), null);
assert.equal(decodeMarketEvent(Buffer.concat([
  Buffer.from(MARKET_DISC.AssetRegistered), kAsset.toBuffer(), borshStr("ok"), borshStr("ok"), borshU8(1), borshU64(1n), borshU32(10), borshStr("c".repeat(9)),
])), null);
// Invalid UTF-8 in AssetRegistered
const invalidUtf8 = Buffer.from([0xff, 0xfe, 0xfd]);
assert.equal(decodeMarketEvent(Buffer.concat([
  Buffer.from(MARKET_DISC.AssetRegistered), kAsset.toBuffer(), borshU32(3), invalidUtf8, borshStr("ok"), borshU8(1), borshU64(1n), borshU32(10), borshStr("S1"),
])), null);

// ---- decodeMarketEventsFromLogs (invocation-frame authentication & unframed mode) ----
const marketIdStr = BB_MARKET_PROGRAM_ID.toBase58();
const forgedIdStr = PublicKey.default.toBase58();
const outerIdStr = Keypair.generate().publicKey.toBase58();
const all5Payloads = [assetRegPayload, listingChangedPayload, bidPlacedPayload, tradeSettledPayload, offerChangedPayload];

// Valid single frame with all 5 events + unrelated logs + malformed base64
const validLogs = [
  `Program ${marketIdStr} invoke [1]`,
  "Program log: Instruction: TestAllEvents",
  "Program data: !!!not-valid-base64!!!",
  "Program data: YWJj",
  ...all5Payloads.map((p) => `Program data: ${p.toString("base64")}`),
  `Program ${marketIdStr} success`,
];
const decodedAll5 = decodeMarketEventsFromLogs(validLogs);
assert.deepEqual(decodedAll5.map((e) => e.name), ["AssetRegistered", "ListingChanged", "BidPlaced", "TradeSettled", "OfferChanged"]);

// Forged Program data from another program is rejected
assert.deepEqual(decodeMarketEventsFromLogs([
  `Program ${forgedIdStr} invoke [1]`,
  `Program data: ${tradeSettledPayload.toString("base64")}`,
  `Program ${forgedIdStr} success`,
]), []);

// Failed frame is rejected
assert.deepEqual(decodeMarketEventsFromLogs([
  `Program ${marketIdStr} invoke [1]`,
  `Program data: ${tradeSettledPayload.toString("base64")}`,
  `Program ${marketIdStr} failed: custom program error: 0x1770`,
]), []);

// Nested CPI: inner bb_market succeeds inside succeeding outer program -> accepted;
// inner bb_market succeeds inside failing outer program -> rejected
const cpiSuccess = decodeMarketEventsFromLogs([
  `Program ${outerIdStr} invoke [1]`,
  `Program ${marketIdStr} invoke [2]`,
  `Program data: ${bidPlacedPayload.toString("base64")}`,
  `Program ${marketIdStr} success`,
  `Program ${forgedIdStr} invoke [2]`,
  `Program data: ${tradeSettledPayload.toString("base64")}`,
  `Program ${forgedIdStr} success`,
  `Program ${outerIdStr} success`,
]);
assert.deepEqual(cpiSuccess.map((e) => e.name), ["BidPlaced"]);

const cpiOuterFailed = decodeMarketEventsFromLogs([
  `Program ${outerIdStr} invoke [1]`,
  `Program ${marketIdStr} invoke [2]`,
  `Program data: ${bidPlacedPayload.toString("base64")}`,
  `Program ${marketIdStr} success`,
  `Program ${outerIdStr} failed: custom program error: 0x1`,
]);
assert.deepEqual(cpiOuterFailed, []);

// Unframed mode (expectedProgram = null)
const unframed = decodeMarketEventsFromLogs([
  "Program log: unframed",
  `Program data: ${tradeSettledPayload.toString("base64")}`,
  `Program data: ${offerChangedPayload.toString("base64")}`,
], null);
assert.deepEqual(unframed.map((e) => e.name), ["TradeSettled", "OfferChanged"]);

// ---- codec.ts vipRank propagation without changing 29-byte binary stride ----
const roster: RosterEntry[] = [
  { id: "p1", name: "Alice", team: 0, animal: "cat", bot: false, vipRank: 1 },
  { id: "p2", name: "Bob", team: 1, animal: "dog", bot: false },
];
const snapIn: Snapshot = {
  t: "snap",
  time: 10,
  players: [
    { id: "p1", name: "Alice", team: 0, animal: "cat", vipRank: 1, p: [1, 2, 3], q: [0, 0, 0, 1], carry: 0, dazed: false, dead: false, grabbing: null, punching: false, stealing: 0, marked: false, scale: 1, bot: false },
    { id: "p2", name: "Bob", team: 1, animal: "dog", p: [-1, 2, 0], q: [0, 0, 0, 1], carry: 0, dazed: false, dead: false, grabbing: null, punching: false, stealing: 0, marked: false, scale: 1, bot: false },
  ],
  coins: [],
  vaults: [{ team: 0, bank: 100, cracked: false }, { team: 1, bank: 50, cracked: false }],
  fx: [],
  hazards: [],
  treasures: [],
  zone: null,
  collapsed: false,
  ackSeq: 7,
};
const bin = encodeSnapshot(snapIn, roster);
const snapOut = decodeSnapshot(bin.buffer as ArrayBuffer, roster);
assert.equal(snapOut.players[0].vipRank, 1);
assert.equal("vipRank" in snapOut.players[1], false);

console.log("✅ Market codec: every instruction/account privilege matches generated Anchor IDL, exact u64 decoding, all 5 Borsh events & framed log parser, discriminator/bounds/amount guards, canonical PDA derivation");
