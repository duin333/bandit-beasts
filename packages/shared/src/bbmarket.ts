// Lazy import only: the main game bundle should not load web3 just to show the shop.
import { PublicKey, TransactionInstruction, type AccountMeta } from "@solana/web3.js";
import { Buffer } from "buffer";

export const BB_MARKET_PROGRAM_ID = new PublicKey("6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6");
export const CORE_PROGRAM_ID = new PublicKey("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");
// sha256("global|account|event:<Rust name>")[0..8], verified against the generated Anchor IDL.
export const MARKET_DISC = {
  init_config: [23,235,115,232,168,96,1,231], register_asset: [21,80,155,149,117,207,235,16],
  register_creator: [85,3,194,210,164,140,160,195], bind_referral: [220,68,227,180,227,82,29,99],
  list_item: [174,245,22,211,228,103,121,13], cancel_listing: [41,183,50,232,230,233,157,70],
  buy_now: [242,42,184,77,133,152,118,204], place_bid: [238,77,148,91,200,151,92,146],
  settle_auction: [246,196,183,98,222,139,46,133], make_offer: [214,98,97,35,59,12,44,178],
  accept_offer: [227,82,234,131,1,18,48,2], cancel_offer: [92,203,223,40,92,89,53,119], expire_offer: [161,133,120,51,0,201,224,248],
  MarketConfig: [119,255,200,88,252,82,128,24], AssetState: [233,229,132,170,169,225,98,171],
  Creator: [237,37,233,153,165,132,54,103], Referral: [30,235,136,224,106,107,49,64],
  Listing: [218,32,50,73,43,134,26,58], Offer: [215,88,60,71,170,162,73,229],
  AssetRegistered: [252,56,47,89,8,180,249,254], ListingChanged: [250,3,123,146,103,105,212,176],
  BidPlaced: [135,53,176,83,193,69,108,61], TradeSettled: [22,119,166,225,175,53,93,216], OfferChanged: [32,88,1,75,123,236,26,154],
} as const;
export function marketPda(programId: PublicKey, seed: "config" | "asset" | "creator" | "referral" | "listing" | "offer", ...keys: PublicKey[]) {
  return PublicKey.findProgramAddressSync([Buffer.from(seed), ...keys.map(k => k.toBuffer())], programId)[0];
}

export type MarketAction =
  | { kind: "init_config"; metadataBase: string }
  | { kind: "register_asset"; itemId: string; instanceId: string; rarity: number; serialNo: bigint; maxSupply: number; seasonId: string }
  | { kind: "register_creator"; code: string }
  | { kind: "list_item"; price: bigint; listingKind: number; durationSec: number }
  | { kind: "place_bid"; amount: bigint }
  | { kind: "make_offer"; price: bigint; expiresAt: number }
  | { kind: "bind_referral" | "cancel_listing" | "buy_now" | "settle_auction" | "accept_offer" | "cancel_offer" | "expire_offer" };
type Meta = readonly [name: string, writable: boolean, signer: boolean];
// Account order/privileges are part of the program ABI, not chosen by a remote request.
export const MARKET_ACCOUNT_LAYOUT: Record<MarketAction["kind"], readonly Meta[]> = {
  init_config: [["config",true,false],["authority",true,true],["treasury",false,false],["program",false,false],["programData",false,false],["systemProgram",false,false]],
  register_asset: [["config",false,false],["authority",true,true],["asset",false,false],["assetState",true,false],["systemProgram",false,false]],
  register_creator: [["config",false,false],["authority",true,true],["creator",true,false],["wallet",false,false],["systemProgram",false,false]],
  bind_referral: [["config",false,false],["authority",true,true],["creator",false,false],["buyer",false,false],["referral",true,false],["systemProgram",false,false]],
  list_item: [["config",false,false],["seller",true,true],["asset",true,false],["assetState",false,false],["listing",true,false],["coreProgram",false,false],["systemProgram",false,false]],
  cancel_listing: [["config",false,false],["seller",true,true],["asset",true,false],["assetState",false,false],["listing",true,false],["coreProgram",false,false],["systemProgram",false,false]],
  buy_now: [["config",false,false],["buyer",true,true],["seller",true,false],["asset",true,false],["assetState",true,false],["listing",true,false],["treasury",true,false],["affiliate",true,false],["referral",false,false],["coreProgram",false,false],["systemProgram",false,false]],
  place_bid: [["config",false,false],["bidder",true,true],["asset",false,false],["listing",true,false],["previousBidder",true,false],["affiliate",false,false],["referral",false,false],["systemProgram",false,false]],
  settle_auction: [["config",false,false],["keeper",true,true],["seller",true,false],["buyer",true,false],["asset",true,false],["assetState",true,false],["listing",true,false],["treasury",true,false],["affiliate",true,false],["coreProgram",false,false],["systemProgram",false,false]],
  make_offer: [["config",false,false],["buyer",true,true],["asset",false,false],["assetState",false,false],["offer",true,false],["affiliate",false,false],["referral",false,false],["systemProgram",false,false]],
  accept_offer: [["config",false,false],["seller",true,true],["buyer",true,false],["asset",true,false],["assetState",true,false],["offer",true,false],["treasury",true,false],["affiliate",true,false],["coreProgram",false,false],["systemProgram",false,false]],
  cancel_offer: [["buyer",true,true],["offer",true,false]],
  expire_offer: [["keeper",false,true],["buyer",true,false],["offer",true,false]],
};
function uint(n: number, bits: 8 | 32) {
  if (!Number.isInteger(n) || n < 0 || n >= 2 ** bits) throw new Error(`Invalid u${bits}`);
  const out = Buffer.alloc(bits / 8); if (bits === 8) out[0] = n; else out.writeUInt32LE(n); return out;
}
function u64(n: bigint) { if (typeof n !== "bigint" || n < 0n || n >= (1n << 64n)) throw new Error("Invalid u64"); const out = Buffer.alloc(8); out.writeBigUInt64LE(n); return out; }
function i64(n: number) { if (!Number.isSafeInteger(n)) throw new Error("Invalid timestamp"); const out = Buffer.alloc(8); out.writeBigInt64LE(BigInt(n)); return out; }
function text(s: string, max: number) { const out = Buffer.from(s, "utf8"); if (out.length > max) throw new Error("String too long"); return Buffer.concat([uint(out.length, 32), out]); }
export function marketInstruction(programId: PublicKey, action: MarketAction, accounts: Record<string, PublicKey>): TransactionInstruction {
  const args: Buffer[] = [];
  switch (action.kind) {
    case "init_config": args.push(text(action.metadataBase, 128)); break;
    case "register_asset": args.push(text(action.itemId, 32), text(action.instanceId, 40), uint(action.rarity, 8), u64(action.serialNo), uint(action.maxSupply, 32), text(action.seasonId, 8)); break;
    case "register_creator": args.push(text(action.code, 16)); break;
    case "list_item": args.push(u64(action.price), uint(action.listingKind, 8), uint(action.durationSec, 32)); break;
    case "place_bid": args.push(u64(action.amount)); break;
    case "make_offer": args.push(u64(action.price), i64(action.expiresAt)); break;
  }
  const keys: AccountMeta[] = MARKET_ACCOUNT_LAYOUT[action.kind].map(([name, isWritable, isSigner]) => {
    const pubkey = accounts[name]; if (!pubkey) throw new Error(`Missing market account: ${name}`);
    return { pubkey, isWritable, isSigner };
  });
  return new TransactionInstruction({ programId, keys, data: Buffer.concat([Buffer.from(MARKET_DISC[action.kind]), ...args]) });
}

class Reader {
  private offset = 8;
  private data: Uint8Array;
  constructor(data: Uint8Array) { this.data = data; }
  get remaining() { return this.data.length - this.offset; }
  take(size: number) { if (!Number.isSafeInteger(size) || size < 0 || this.offset + size > this.data.length) throw new Error("Truncated market account"); const out = this.data.subarray(this.offset, this.offset + size); this.offset += size; return out; }
  pk() { return new PublicKey(this.take(32)); }
  u8() { return this.take(1)[0]; }
  u32() { const data = this.take(4); return new DataView(data.buffer, data.byteOffset, 4).getUint32(0, true); }
  u64() { const data = this.take(8); return new DataView(data.buffer, data.byteOffset, 8).getBigUint64(0, true); }
  i64() { const data = this.take(8), value = new DataView(data.buffer, data.byteOffset, 8).getBigInt64(0, true); const n = Number(value); if (!Number.isSafeInteger(n)) throw new Error("Timestamp outside safe range"); return n; }
  string(max: number) { const size = this.u32(); if (size > max) throw new Error("Market string exceeds schema"); return new TextDecoder("utf-8", { fatal: true }).decode(this.take(size)); }
}
export interface MarketAccountMap {
  MarketConfig: { authority: PublicKey; treasury: PublicKey; metadataBase: string };
  AssetState: { asset: PublicKey; itemId: string; instanceId: string; rarity: number; serialNo: bigint; maxSupply: number; seasonId: string; lastSoldAt: number; saleSeq: bigint };
  Creator: { wallet: PublicKey; code: string };
  Referral: { buyer: PublicKey; creator: PublicKey; expiresAt: number };
  Listing: { asset: PublicKey; seller: PublicKey; kind: number; price: bigint; highestBid: bigint; highestBidder: PublicKey; affiliate: PublicKey; endsAt: number; originalEndsAt: number; createdAt: number; bump: number };
  Offer: { asset: PublicKey; buyer: PublicKey; price: bigint; affiliate: PublicKey; expiresAt: number; bump: number };
}
/** Decoding is not proof of program ownership or settlement; callers must verify account.owner / authenticated logs. */
export function decodeMarketAccount<N extends keyof MarketAccountMap>(name: N, data: Uint8Array): MarketAccountMap[N] {
  if (data.length < 8 || !MARKET_DISC[name].every((b, i) => data[i] === b)) throw new Error(`Wrong ${name} discriminator`);
  const r = new Reader(data); let result: unknown;
  switch (name) {
    case "MarketConfig": result = { authority: r.pk(), treasury: r.pk(), metadataBase: r.string(128) }; break;
    case "AssetState": result = { asset: r.pk(), itemId: r.string(32), instanceId: r.string(40), rarity: r.u8(), serialNo: r.u64(), maxSupply: r.u32(), seasonId: r.string(8), lastSoldAt: r.i64(), saleSeq: r.u64() }; break;
    case "Creator": result = { wallet: r.pk(), code: r.string(16) }; break;
    case "Referral": result = { buyer: r.pk(), creator: r.pk(), expiresAt: r.i64() }; break;
    case "Listing": result = { asset: r.pk(), seller: r.pk(), kind: r.u8(), price: r.u64(), highestBid: r.u64(), highestBidder: r.pk(), affiliate: r.pk(), endsAt: r.i64(), originalEndsAt: r.i64(), createdAt: r.i64(), bump: r.u8() }; break;
    case "Offer": result = { asset: r.pk(), buyer: r.pk(), price: r.u64(), affiliate: r.pk(), expiresAt: r.i64(), bump: r.u8() }; break;
  }
  return result as MarketAccountMap[N];
}

export interface AssetRegisteredEvent {
  asset: PublicKey;
  itemId: string;
  instanceId: string;
  rarity: number;
  serialNo: bigint;
  maxSupply: number;
  seasonId: string;
}

export interface ListingChangedEvent {
  listing: PublicKey;
  asset: PublicKey;
  seller: PublicKey;
  kind: number;
  price: bigint;
  endsAt: number;
  status: number;
  timestamp: number;
}

export interface BidPlacedEvent {
  listing: PublicKey;
  asset: PublicKey;
  bidder: PublicKey;
  amount: bigint;
  affiliate: PublicKey;
  endsAt: number;
  timestamp: number;
}

export interface TradeSettledEvent {
  asset: PublicKey;
  seller: PublicKey;
  buyer: PublicKey;
  gross: bigint;
  sellerNet: bigint;
  platformFee: bigint;
  affiliateFee: bigint;
  affiliate: PublicKey;
  kind: number;
  saleSeq: bigint;
  timestamp: number;
}

export interface OfferChangedEvent {
  offer: PublicKey;
  asset: PublicKey;
  buyer: PublicKey;
  price: bigint;
  affiliate: PublicKey;
  expiresAt: number;
  status: number;
  timestamp: number;
}

export type MarketEvent =
  | { name: "AssetRegistered"; data: AssetRegisteredEvent }
  | { name: "ListingChanged"; data: ListingChangedEvent }
  | { name: "BidPlaced"; data: BidPlacedEvent }
  | { name: "TradeSettled"; data: TradeSettledEvent }
  | { name: "OfferChanged"; data: OfferChangedEvent };

const EVENT_NAMES = ["AssetRegistered", "ListingChanged", "BidPlaced", "TradeSettled", "OfferChanged"] as const;
const hasDisc = (data: Uint8Array, disc: readonly number[]) => disc.every((b, i) => data[i] === b);

/** Decode an Anchor `bb_market` event payload (8-byte discriminator + Borsh fields). Returns null on invalid/unknown data. */
export function decodeMarketEvent(data: Uint8Array): MarketEvent | null {
  if (data.length < 8) return null;
  const name = EVENT_NAMES.find((n) => hasDisc(data, MARKET_DISC[n]));
  if (!name) return null;
  try {
    const r = new Reader(data);
    let event: MarketEvent;
    switch (name) {
      case "AssetRegistered":
        event = {
          name,
          data: {
            asset: r.pk(),
            itemId: r.string(32),
            instanceId: r.string(40),
            rarity: r.u8(),
            serialNo: r.u64(),
            maxSupply: r.u32(),
            seasonId: r.string(8),
          },
        };
        break;
      case "ListingChanged":
        event = {
          name,
          data: {
            listing: r.pk(),
            asset: r.pk(),
            seller: r.pk(),
            kind: r.u8(),
            price: r.u64(),
            endsAt: r.i64(),
            status: r.u8(),
            timestamp: r.i64(),
          },
        };
        break;
      case "BidPlaced":
        event = {
          name,
          data: {
            listing: r.pk(),
            asset: r.pk(),
            bidder: r.pk(),
            amount: r.u64(),
            affiliate: r.pk(),
            endsAt: r.i64(),
            timestamp: r.i64(),
          },
        };
        break;
      case "TradeSettled":
        event = {
          name,
          data: {
            asset: r.pk(),
            seller: r.pk(),
            buyer: r.pk(),
            gross: r.u64(),
            sellerNet: r.u64(),
            platformFee: r.u64(),
            affiliateFee: r.u64(),
            affiliate: r.pk(),
            kind: r.u8(),
            saleSeq: r.u64(),
            timestamp: r.i64(),
          },
        };
        break;
      case "OfferChanged":
        event = {
          name,
          data: {
            offer: r.pk(),
            asset: r.pk(),
            buyer: r.pk(),
            price: r.u64(),
            affiliate: r.pk(),
            expiresAt: r.i64(),
            status: r.u8(),
            timestamp: r.i64(),
          },
        };
        break;
    }
    if (r.remaining !== 0) return null;
    return event;
  } catch {
    return null;
  }
}

/**
 * Decode `bb_market` events from transaction log lines.
 * By default (`expectedProgram = BB_MARKET_PROGRAM_ID`), enforces runtime invocation-frame authentication
 * so forged `Program data:` lines from other programs or failed instructions are rejected.
 * Pass `expectedProgram = null` only when explicitly decoding unframed `Program data:` lines.
 */
export function decodeMarketEventsFromLogs(
  logs: readonly string[],
  expectedProgram: PublicKey | string | null = BB_MARKET_PROGRAM_ID,
): MarketEvent[] {
  if (expectedProgram === null) {
    const out: MarketEvent[] = [];
    for (const line of logs) {
      const m = /^Program data: ([A-Za-z0-9+/=]+)$/.exec(line);
      if (!m) continue;
      try {
        const event = decodeMarketEvent(Buffer.from(m[1], "base64"));
        if (event) out.push(event);
      } catch { /* malformed event */ }
    }
    return out;
  }
  const expected = typeof expectedProgram === "string" ? expectedProgram : expectedProgram.toBase58();
  const stack: { program: string; events: MarketEvent[] }[] = [], result: MarketEvent[] = [];
  for (const line of logs) {
    const invoke = /^Program (\S+) invoke \[(\d+)\]$/.exec(line);
    if (invoke) {
      if (Number(invoke[2]) !== stack.length + 1) { stack.length = 0; continue; }
      stack.push({ program: invoke[1], events: [] });
      continue;
    }
    const end = /^Program (\S+) (success|failed:.*)$/.exec(line);
    if (end) {
      const frame = stack.pop();
      if (!frame || frame.program !== end[1]) { stack.length = 0; continue; }
      if (end[2] === "success") (stack.at(-1)?.events ?? result).push(...frame.events);
      continue;
    }
    const data = /^Program data: ([A-Za-z0-9+/=]+)$/.exec(line);
    if (data && stack.at(-1)?.program === expected) {
      try {
        const event = decodeMarketEvent(Buffer.from(data[1], "base64"));
        if (event) stack.at(-1)!.events.push(event);
      } catch { /* malformed event */ }
    }
  }
  return result;
}
