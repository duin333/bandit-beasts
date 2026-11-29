import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { Keypair, PublicKey } from "@solana/web3.js";
import { BB_MARKET_PROGRAM_ID } from "@bb/shared";
import { MARKET_DISC, marketPda } from "@bb/shared/src/bbmarket.ts";
import { createIsolatedEnv } from "./e2e/harness.ts";

const iso = await createIsolatedEnv();
Object.assign(process.env, iso.env);
delete process.env.LOOTSTORE_FILE;

const { openDb } = await import("../src/storage/kvdb.ts");
const { SCHEMA_VERSION } = await import("../src/storage/schema.ts");
const creatorstore = await import("../src/storage/creatorstore.ts");
const marketstore = await import("../src/storage/marketstore.ts");

const wallet = () => Keypair.generate().publicKey.toBase58();
const borshU8 = (n: number) => Buffer.from([n]);
const borshU64 = (n: bigint) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(n, 0);
  return b;
};
const borshI64 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n), 0);
  return b;
};

try {
  const d = openDb(iso.dbPath);

  // 1. Atomic fixed buy race (ALREADY_SOLD) + 300s resell cooldown (COOLDOWN_ACTIVE)
  const seller = wallet();
  const buyer1 = wallet();
  const buyer2 = wallet();
  const creator = wallet();

  creatorstore.registerCreator(creator, "MKT_AFF");
  assert.equal(creatorstore.bindReferral(`w:${buyer1}`, "MKT_AFF", Date.now()), true);

  const item1 = marketstore.grantLootItem(`w:${seller}`, "sword_katana", "crate", {
    origin: "stream_drop",
    streamerTag: "MILKYWAY",
  });
  const list1 = marketstore.createMarketListing({
    playerId: `w:${seller}`,
    wallet: seller,
    sellerName: "Seller",
    instanceId: item1.instanceId,
    kind: "fixed",
    priceLamports: 100_000_000,
  });
  assert.equal(list1.ok, true);
  if (!list1.ok) throw new Error("expected listing");

  // Self-buy rejected
  const selfBuy = marketstore.completeFixedBuy(`w:${seller}`, list1.listingId, { buyerWallet: seller });
  assert.equal(selfBuy.ok, false);
  assert.equal(selfBuy.code, "SELF_BUY");

  // Concurrent fixed buy race: exactly 1 succeeds, 1 fails with ALREADY_SOLD
  const [raceA, raceB] = await Promise.all([
    Promise.resolve().then(() => marketstore.completeFixedBuy(`w:${buyer1}`, list1.listingId, { buyerWallet: buyer1 })),
    Promise.resolve().then(() => marketstore.completeFixedBuy(`w:${buyer2}`, list1.listingId, { buyerWallet: buyer2 })),
  ]);
  assert.equal([raceA, raceB].filter((r) => r.ok).length, 1);
  const loser = [raceA, raceB].find((r) => !r.ok)!;
  assert.equal(loser.code, "ALREADY_SOLD");

  const winnerWallet = raceA.ok ? buyer1 : buyer2;
  assert.ok(marketstore.getOwnedItem(`w:${winnerWallet}`, item1.instanceId));

  // Verify 1.75% market_affiliate when buyer1 won (or test explicit buyer1 affiliate below)
  if (raceA.ok) {
    const dash = creatorstore.getCreatorData(creator)!;
    assert.equal(dash.totalAffiliateLamports, 1_750_000);
    assert.equal(dash.balanceLamports, 0, "settledOnchain=true must keep balanceLamports=0");
  }

  // 300s resell cooldown blocks immediate relist with COOLDOWN_ACTIVE
  const cooldownBlocked = marketstore.createMarketListing({
    playerId: `w:${winnerWallet}`,
    wallet: winnerWallet,
    sellerName: "Winner",
    instanceId: item1.instanceId,
    kind: "fixed",
    priceLamports: 120_000_000,
  });
  assert.equal(cooldownBlocked.ok, false);
  if (!cooldownBlocked.ok) assert.equal(cooldownBlocked.code, "COOLDOWN_ACTIVE");

  // Backdate acquired_at >= 301s -> relist succeeds
  d.prepare("UPDATE player_nft_items SET acquired_at = ? WHERE instance_id = ?").run(
    Date.now() - 301_000,
    item1.instanceId,
  );
  const relist = marketstore.createMarketListing({
    playerId: `w:${winnerWallet}`,
    wallet: winnerWallet,
    sellerName: "Winner",
    instanceId: item1.instanceId,
    kind: "fixed",
    priceLamports: 120_000_000,
  });
  assert.equal(relist.ok, true);
  if (relist.ok) {
    assert.equal(marketstore.cancelMarketListing(`w:${winnerWallet}`, relist.listingId).ok, true);
  }

  // 2. Bid step max(5%, +5_000_000) & Anti-Snipe (+60s, cap +600s from original_ends_at)
  const aucItem = marketstore.grantLootItem(`w:${seller}`, "wood_log", "admin");
  const auc = marketstore.createMarketListing({
    playerId: `w:${seller}`,
    wallet: seller,
    sellerName: "AucSeller",
    instanceId: aucItem.instanceId,
    kind: "auction",
    priceLamports: 10_000_000,
    durationSec: 300,
  });
  assert.equal(auc.ok, true);
  if (!auc.ok) throw new Error("expected auction");

  // Self-bid rejected
  assert.equal(
    marketstore.placeAuctionBid({
      bidderId: `w:${seller}`,
      bidderWallet: seller,
      bidderName: "Self",
      listingId: auc.listingId,
      bidLamports: 10_000_000,
    }).ok,
    false,
  );

  // First bid at starting price 10_000_000
  assert.equal(
    marketstore.placeAuctionBid({
      bidderId: `w:${buyer1}`,
      bidderWallet: buyer1,
      bidderName: "B1",
      listingId: auc.listingId,
      bidLamports: 10_000_000,
    }).ok,
    true,
  );

  // Next bid must be >= 10_000_000 + max(5%, 5_000_000) = 15_000_000
  assert.equal(
    marketstore.placeAuctionBid({
      bidderId: `w:${buyer2}`,
      bidderWallet: buyer2,
      bidderName: "B2",
      listingId: auc.listingId,
      bidLamports: 14_999_999,
    }).ok,
    false,
    "Bid < +5_000_000 floor step must be rejected",
  );
  assert.equal(
    marketstore.placeAuctionBid({
      bidderId: `w:${buyer2}`,
      bidderWallet: buyer2,
      bidderName: "B2",
      listingId: auc.listingId,
      bidLamports: 200_000_000,
    }).ok,
    true,
  );

  // At 200_000_000, 5% = 10_000_000 > 5_000_000 -> 209_999_999 rejected, 210_000_000 accepted
  assert.equal(
    marketstore.placeAuctionBid({
      bidderId: `w:${buyer1}`,
      bidderWallet: buyer1,
      bidderName: "B1",
      listingId: auc.listingId,
      bidLamports: 209_999_999,
    }).ok,
    false,
    "Bid < +5% step must be rejected",
  );

  // Anti-Snipe: set ends_at = now + 20s, original_ends_at = now + 20s -> bid extends by +60s
  const tNow = Date.now();
  const origEnd = tNow + 20_000;
  d.prepare("UPDATE market_listings SET ends_at = ?, original_ends_at = ? WHERE listing_id = ?").run(
    origEnd,
    origEnd,
    auc.listingId,
  );
  const snipe1 = marketstore.placeAuctionBid({
    bidderId: `w:${buyer1}`,
    bidderWallet: buyer1,
    bidderName: "B1",
    listingId: auc.listingId,
    bidLamports: 210_000_000,
  });
  assert.equal(snipe1.ok, true);
  assert.equal(snipe1.endsAt, origEnd + 60_000);

  // Anti-Snipe cap: set ends_at = origEnd + 580s (within 60s of now if now adjusted -> simulate near cap)
  const nearCapBase = Date.now();
  d.prepare("UPDATE market_listings SET original_ends_at = ?, ends_at = ? WHERE listing_id = ?").run(
    nearCapBase - 570_000,
    nearCapBase + 30_000,
    auc.listingId,
  );
  const snipeCap = marketstore.placeAuctionBid({
    bidderId: `w:${buyer2}`,
    bidderWallet: buyer2,
    bidderName: "B2",
    listingId: auc.listingId,
    bidLamports: 225_000_000,
  });
  assert.equal(snipeCap.ok, true);
  assert.equal(snipeCap.endsAt, nearCapBase - 570_000 + 600_000, "Anti-Snipe must cap at original_ends_at + 600s");

  // 3. Direct Offers: makeOffer, cancelOffer, expireOffers, acceptOffer (with self-offer & non-owner guards)
  const offerItem = marketstore.grantLootItem(`w:${seller}`, "amulet_star", "crate");
  const selfOffer = marketstore.makeOffer({
    buyerWallet: seller,
    instanceId: offerItem.instanceId,
    priceLamports: 100_000_000,
  });
  assert.equal(selfOffer.ok, false);

  const off1 = marketstore.makeOffer({
    buyerWallet: buyer2,
    instanceId: offerItem.instanceId,
    priceLamports: 80_000_000,
    expiresInSec: 3600,
  });
  assert.equal(off1.ok, true);
  if (!off1.ok) throw new Error("expected offer 1");
  assert.equal(off1.offer.amountLamports, 80_000_000);
  assert.equal(off1.offer.priceLamports, 80_000_000);

  // Cancel offer
  assert.equal(marketstore.cancelOffer(buyer2, off1.offer.offerId).ok, true);
  assert.equal(marketstore.listOffersForWallet(seller).some((o) => o.offerId === off1.offer.offerId), false);

  // Expire offer
  const offExp = marketstore.makeOffer({
    buyerWallet: buyer2,
    instanceId: offerItem.instanceId,
    priceLamports: 90_000_000,
    expiresInSec: 60,
  });
  assert.equal(offExp.ok, true);
  if (offExp.ok) {
    d.prepare("UPDATE market_offers SET expires_at = ? WHERE offer_id = ?").run(Date.now() - 1000, offExp.offer.offerId);
    assert.ok(marketstore.expireOffers() >= 1);
    assert.equal(marketstore.acceptOffer(seller, offExp.offer.offerId).ok, false);
  }

  // Non-owner accept rejected, valid owner accept transfers ownership + records trade + 1.75% affiliate
  const off2 = marketstore.makeOffer({
    buyerWallet: buyer1,
    instanceId: offerItem.instanceId,
    priceLamports: 200_000_000,
  });
  assert.equal(off2.ok, true);
  if (!off2.ok) throw new Error("expected offer 2");
  assert.equal(marketstore.acceptOffer(buyer2, off2.offer.offerId).ok, false);
  const acc2 = marketstore.acceptOffer(seller, off2.offer.offerId);
  assert.equal(acc2.ok, true);
  if (acc2.ok) {
    assert.equal(acc2.trade.affiliateFee, 3_500_000);
    assert.ok(marketstore.getOwnedItem(`w:${buyer1}`, offerItem.instanceId));
  }

  // 4. Cursor/recovery indexing + idempotent TradeSettled + forged log rejection + self-referral guard
  assert.deepEqual(marketstore.getIndexerCursor(), { lastSignature: null, lastSlot: 0 });
  marketstore.setIndexerCursor(BB_MARKET_PROGRAM_ID, "sig_init_1", 100);
  assert.deepEqual(marketstore.getIndexerCursor(), { lastSignature: "sig_init_1", lastSlot: 100 });

  const nftMint = Keypair.generate().publicKey;
  const chainSeller = Keypair.generate().publicKey;
  const chainBuyer = Keypair.generate().publicKey;
  const chainCreator = Keypair.generate().publicKey;
  const chainItem = marketstore.grantLootItem(`w:${chainSeller.toBase58()}`, "nft_classic_1", "crate", {
    origin: "stream_drop",
    streamerTag: "CHAIN_HOST",
  });
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    nftMint.toBase58(),
    chainItem.instanceId,
  );
  creatorstore.registerCreator(chainCreator.toBase58(), "CHAIN_REF");

  const tsSec = Math.floor(Date.now() / 1000) - 10;
  const tradePayload = Buffer.concat([
    Buffer.from(MARKET_DISC.TradeSettled),
    nftMint.toBuffer(),
    chainSeller.toBuffer(),
    chainBuyer.toBuffer(),
    borshU64(400_000_000n),
    borshU64(386_000_000n),
    borshU64(7_000_000n),
    borshU64(7_000_000n),
    chainCreator.toBuffer(),
    borshU8(0),
    borshU64(1n),
    borshI64(tsSec),
  ]);

  // Forged logs from another program MUST be rejected (0 indexed)
  const forgedProgram = Keypair.generate().publicKey.toBase58();
  const forgedRes = marketstore.applyMarketEventsFromTx({
    txSig: "sig_forged_1",
    slot: 105,
    logs: [
      `Program ${forgedProgram} invoke [1]`,
      `Program data: ${tradePayload.toString("base64")}`,
      `Program ${forgedProgram} success`,
    ],
  });
  assert.equal(forgedRes.indexed, 0);
  assert.equal(forgedRes.settledTrades.length, 0);

  // Authentic bb-market logs ingested idempotently (calling twice -> 1 trade, 1 affiliate credit)
  const validLogs = [
    `Program ${BB_MARKET_PROGRAM_ID} invoke [1]`,
    `Program data: ${tradePayload.toString("base64")}`,
    `Program ${BB_MARKET_PROGRAM_ID} success`,
  ];
  const idx1 = marketstore.applyMarketEventsFromTx({ txSig: "sig_trade_real_1", slot: 110, logs: validLogs });
  const idx2 = marketstore.applyMarketEventsFromTx({ txSig: "sig_trade_real_1", slot: 110, logs: validLogs });
  assert.equal(idx1.settledTrades.length, 1);
  assert.equal(idx1.settledTrades[0].settledAt, tsSec * 1000, "Unix seconds must convert to ms (* 1000)");
  assert.equal(idx2.settledTrades.length, 0, "Duplicate txSig must be idempotent");
  assert.ok(marketstore.getOwnedItem(`w:${chainBuyer.toBase58()}`, chainItem.instanceId));
  assert.equal(creatorstore.getCreatorData(chainCreator.toBase58())?.totalAffiliateLamports, 7_000_000);
  assert.equal(creatorstore.getCreatorData(chainCreator.toBase58())?.balanceLamports, 0);
  assert.deepEqual(marketstore.getIndexerCursor(), { lastSignature: "sig_trade_real_1", lastSlot: 110 });

  // Self-referral guard: buyer === creator -> affiliateFee = 0 (both local and on-chain)
  const selfRefItem = marketstore.grantLootItem(`w:${seller}`, "wood_log", "crate");
  const selfRefList = marketstore.createMarketListing({
    playerId: `w:${seller}`,
    wallet: seller,
    sellerName: "S",
    instanceId: selfRefItem.instanceId,
    kind: "fixed",
    priceLamports: 50_000_000,
  });
  assert.equal(selfRefList.ok, true);
  if (selfRefList.ok) {
    const beforeBal = creatorstore.getCreatorData(creator)!.totalAffiliateLamports;
    const selfBuyAff = marketstore.completeFixedBuy(`w:${creator}`, selfRefList.listingId, { buyerWallet: creator });
    assert.equal(selfBuyAff.ok, true);
    assert.equal(selfBuyAff.trade?.affiliateFee, 0, "buyer === creator must yield affiliateFee = 0");
    assert.equal(creatorstore.getCreatorData(creator)!.totalAffiliateLamports, beforeBal);
  }

  // On-chain self-referral guard (even if affiliate == buyer in event payload)
  const selfOnchainPayload = Buffer.concat([
    Buffer.from(MARKET_DISC.TradeSettled),
    nftMint.toBuffer(),
    chainSeller.toBuffer(),
    chainCreator.toBuffer(), // buyer === chainCreator
    borshU64(100_000_000n),
    borshU64(96_500_000n),
    borshU64(1_750_000n),
    borshU64(1_750_000n),
    chainCreator.toBuffer(), // affiliate === buyer
    borshU8(0),
    borshU64(2n),
    borshI64(tsSec + 1),
  ]);
  const selfOnchain = marketstore.applyMarketEventsFromTx({
    txSig: "sig_self_aff_guard",
    slot: 111,
    logs: [
      `Program ${BB_MARKET_PROGRAM_ID} invoke [1]`,
      `Program data: ${selfOnchainPayload.toString("base64")}`,
      `Program ${BB_MARKET_PROGRAM_ID} success`,
    ],
  });
  assert.equal(selfOnchain.settledTrades[0]?.affiliateFee, 0);

  // 5. getMarketHistory: floorPrice, lastSale, 20-trade cap newest-first, series7d
  const histNft = marketstore.getMarketHistory("nft_classic_1");
  assert.equal(histNft.history[0]?.origin, "stream_drop");
  assert.equal(histNft.history[0]?.streamerTag, "CHAIN_HOST");
  assert.ok(histNft.series7d.length >= 1);

  const histItem = "bow_long";
  const insTrade = d.prepare(`
    INSERT INTO market_trades (
      trade_id, item_id, instance_id, serial_no, seller_wallet, buyer_wallet,
      price_lamports, platform_fee, affiliate_fee, affiliate_wallet, tx_sig, settled_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const baseT = Date.now() - 50_000;
  for (let i = 0; i < 24; i++) {
    const p = 30_000_000 + i * 1_000_000;
    insTrade.run(`t_${i}`, histItem, `inst_h_${i}`, i + 1, seller, buyer1, p, 1_050_000, 0, null, `tx_h_${i}`, baseT + i * 1000);
  }
  const hBow = marketstore.getMarketHistory(histItem);
  assert.equal(hBow.history.length, 20, "History must cap at 20 trades");
  assert.equal(hBow.lastSale, 53_000_000);
  assert.equal(hBow.history[0].priceLamports, 53_000_000);
  assert.equal(hBow.history[0].sellerNet, 53_000_000 - 1_050_000, "sellerNet fallback when column defaulted to 0");
  assert.equal(hBow.floorPrice, 25_000_000, "Falls back to item floorLamports when no active listing");

  // 6. Existing v4 -> v5 migration check (idempotent PRAGMA table_info + backfill)
  const v4Path = join(tmpdir(), `bb-v4-upgrade-${Date.now()}.sqlite`);
  try {
    const raw = new DatabaseSync(v4Path);
    raw.exec(`
      CREATE TABLE meta (name TEXT PRIMARY KEY, v TEXT NOT NULL);
      INSERT INTO meta (name, v) VALUES ('schema_version', '4');
      CREATE TABLE market_listings (
        listing_id TEXT PRIMARY KEY,
        instance_id TEXT NOT NULL,
        seller_id TEXT NOT NULL,
        seller_wallet TEXT NOT NULL,
        seller_name TEXT NOT NULL DEFAULT 'Player',
        item_id TEXT NOT NULL,
        rarity TEXT NOT NULL,
        mint_address TEXT,
        kind TEXT NOT NULL,
        price_lamports INTEGER NOT NULL,
        min_floor_lamports INTEGER NOT NULL,
        highest_bid_lamports INTEGER NOT NULL DEFAULT 0,
        highest_bidder_id TEXT,
        highest_bidder_wallet TEXT,
        highest_bidder_name TEXT,
        bid_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active',
        ends_at INTEGER,
        created_at INTEGER NOT NULL,
        settled_at INTEGER
      );
      INSERT INTO market_listings (
        listing_id, instance_id, seller_id, seller_wallet, item_id, rarity, kind,
        price_lamports, min_floor_lamports, ends_at, created_at
      ) VALUES ('v4-auc-1', 'v4-inst-1', 'w:S', 'S', 'wood_log', 'common', 'auction', 4000000, 4000000, 1764000000000, 1763999000000);
    `);
    raw.close();

    const upgraded = openDb(v4Path);
    const cols = new Set(
      (upgraded.prepare("PRAGMA table_info(market_listings)").all() as { name: string }[]).map((c) => c.name),
    );
    assert.ok(cols.has("original_ends_at"));
    assert.ok(cols.has("tx_sig"));
    assert.ok(cols.has("settled_tx_sig"));
    assert.ok(cols.has("listing_pda"));
    const offerCols = new Set(
      (upgraded.prepare("PRAGMA table_info(market_offers)").all() as { name: string }[]).map((c) => c.name),
    );
    assert.ok(offerCols.has("settled_tx_sig"));
    const idxTxTable = upgraded.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='market_indexed_txs'").get();
    assert.ok(idxTxTable, "market_indexed_txs must exist after schema upgrade");
    const backfilled = upgraded.prepare("SELECT original_ends_at FROM market_listings WHERE listing_id = 'v4-auc-1'").get() as {
      original_ends_at: number | null;
    };
    assert.equal(backfilled.original_ends_at, 1764000000000);
    const ver = upgraded.prepare("SELECT v FROM meta WHERE name='schema_version'").get() as { v: string };
    assert.equal(ver.v, String(SCHEMA_VERSION));
    upgraded.close();
  } finally {
    for (const s of ["", "-wal", "-shm"]) rmSync(v4Path + s, { force: true });
  }

  // 7. Regression: On-chain escrowed auctions & offers are NOT prematurely settled/expired by local read paths
  const pidPk = new PublicKey(BB_MARKET_PROGRAM_ID);
  const escAsset = Keypair.generate().publicKey;
  const escSeller = Keypair.generate().publicKey;
  const escBuyer = Keypair.generate().publicKey;
  const escListingPda = marketPda(pidPk, "listing", escAsset);
  const escOfferPda = marketPda(pidPk, "offer", escAsset, escBuyer);
  const escItem = marketstore.grantLootItem(`w:${escSeller.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    escAsset.toBase58(),
    escItem.instanceId,
  );

  const mkFrameLogs = (payload: Buffer) => [
    `Program ${BB_MARKET_PROGRAM_ID} invoke [1]`,
    `Program data: ${payload.toString("base64")}`,
    `Program ${BB_MARKET_PROGRAM_ID} success`,
  ];
  const mkListingChanged = (
    listing: PublicKey,
    asset: PublicKey,
    sellerPk: PublicKey,
    kindNum: number,
    priceLamports: bigint,
    endsAtSec: number,
    statusNum: number,
    tsSecArg: number,
  ) =>
    Buffer.concat([
      Buffer.from(MARKET_DISC.ListingChanged),
      listing.toBuffer(),
      asset.toBuffer(),
      sellerPk.toBuffer(),
      borshU8(kindNum),
      borshU64(priceLamports),
      borshI64(endsAtSec),
      borshU8(statusNum),
      borshI64(tsSecArg),
    ]);
  const mkBidPlaced = (
    listing: PublicKey,
    asset: PublicKey,
    bidderPk: PublicKey,
    amountLamports: bigint,
    affiliatePk: PublicKey,
    endsAtSec: number,
    tsSecArg: number,
  ) =>
    Buffer.concat([
      Buffer.from(MARKET_DISC.BidPlaced),
      listing.toBuffer(),
      asset.toBuffer(),
      bidderPk.toBuffer(),
      borshU64(amountLamports),
      affiliatePk.toBuffer(),
      borshI64(endsAtSec),
      borshI64(tsSecArg),
    ]);
  const mkOfferChanged = (
    offer: PublicKey,
    asset: PublicKey,
    buyerPk: PublicKey,
    priceLamports: bigint,
    affiliatePk: PublicKey,
    expiresAtSec: number,
    statusNum: number,
    tsSecArg: number,
  ) =>
    Buffer.concat([
      Buffer.from(MARKET_DISC.OfferChanged),
      offer.toBuffer(),
      asset.toBuffer(),
      buyerPk.toBuffer(),
      borshU64(priceLamports),
      affiliatePk.toBuffer(),
      borshI64(expiresAtSec),
      borshU8(statusNum),
      borshI64(tsSecArg),
    ]);
  const mkTradeSettled = (
    asset: PublicKey,
    sellerPk: PublicKey,
    buyerPk: PublicKey,
    gross: bigint,
    sellerNet: bigint,
    platformFee: bigint,
    affFee: bigint,
    affPk: PublicKey,
    kindNum: number,
    seq: bigint,
    tsSecArg: number,
  ) =>
    Buffer.concat([
      Buffer.from(MARKET_DISC.TradeSettled),
      asset.toBuffer(),
      sellerPk.toBuffer(),
      buyerPk.toBuffer(),
      borshU64(gross),
      borshU64(sellerNet),
      borshU64(platformFee),
      borshU64(affFee),
      affPk.toBuffer(),
      borshU8(kindNum),
      borshU64(seq),
      borshI64(tsSecArg),
    ]);

  const pastSec = Math.floor(Date.now() / 1000) - 120;
  const idxDueAuc = marketstore.applyMarketEventsFromTx({
    txSig: "sig_esc_due_auc_1",
    slot: 200,
    logs: mkFrameLogs(mkListingChanged(escListingPda, escAsset, escSeller, 1, 50_000_000n, pastSec, 0, pastSec - 60)),
  });
  assert.equal(idxDueAuc.indexed, 1);
  assert.equal(marketstore.listDueAuctionsOnchain().some((a) => a.mintAddress === escAsset.toBase58()), true);

  // Calling read paths MUST NOT settle the on-chain escrowed auction locally
  const activeBefore = marketstore.listActiveMarket();
  const dueListingRow = activeBefore.find((l) => l.mintAddress === escAsset.toBase58());
  assert.ok(dueListingRow, "On-chain expired auction must remain active until keeper settles on-chain");
  assert.ok(marketstore.getListing(dueListingRow.listingId));
  marketstore.getMarketHistory("sword_katana");
  assert.equal(marketstore.settleExpiredAuctions(), 0, "settleExpiredAuctions must not settle on-chain escrows");
  assert.equal(
    marketstore.listDueAuctionsOnchain().some((a) => a.mintAddress === escAsset.toBase58()),
    true,
    "listDueAuctionsOnchain must still include expired on-chain auction after read paths",
  );

  // On-chain expired offer must NOT be expired by listOffers() / expireOffers()
  const idxDueOffer = marketstore.applyMarketEventsFromTx({
    txSig: "sig_esc_due_offer_1",
    slot: 201,
    logs: mkFrameLogs(
      mkOfferChanged(escOfferPda, escAsset, escBuyer, 60_000_000n, PublicKey.default, pastSec, 0, pastSec - 60),
    ),
  });
  assert.equal(idxDueOffer.indexed, 1);
  assert.equal(
    marketstore.listDueOffersOnchain().some((o) => o.mintAddress === escAsset.toBase58() && o.buyerWallet === escBuyer.toBase58()),
    true,
  );
  assert.equal(marketstore.listOffers({ instanceId: escItem.instanceId }).length, 1);
  assert.equal(marketstore.expireOffers(), 0, "expireOffers must not expire on-chain escrowed offers");
  assert.equal(
    marketstore.listDueOffersOnchain().some((o) => o.mintAddress === escAsset.toBase58() && o.buyerWallet === escBuyer.toBase58()),
    true,
  );

  // 8. Regression: On-chain PDA reuse on relist after cancel, resell after trade, BidPlaced targeting active row, & tx replay
  const pdaAsset = Keypair.generate().publicKey;
  const pdaSeller1 = Keypair.generate().publicKey;
  const pdaBuyer1 = Keypair.generate().publicKey;
  const pdaBidder1 = Keypair.generate().publicKey;
  const pdaListing = marketPda(pidPk, "listing", pdaAsset);
  const pdaItem = marketstore.grantLootItem(`w:${pdaSeller1.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    pdaAsset.toBase58(),
    pdaItem.instanceId,
  );

  const futureSec = Math.floor(Date.now() / 1000) + 1800;
  // 8a. ListingChanged(0) -> ListingChanged(1) cancel -> ListingChanged(0) relist with SAME listingPda
  const rel1 = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_list_1",
    slot: 300,
    logs: mkFrameLogs(mkListingChanged(pdaListing, pdaAsset, pdaSeller1, 1, 50_000_000n, futureSec, 0, tsSec)),
  });
  assert.equal(rel1.indexed, 1);
  const rel1Cancel = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_cancel_1",
    slot: 301,
    logs: mkFrameLogs(mkListingChanged(pdaListing, pdaAsset, pdaSeller1, 1, 50_000_000n, futureSec, 1, tsSec + 1)),
  });
  assert.equal(rel1Cancel.indexed, 1);

  const rel2 = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_relist_2",
    slot: 302,
    logs: mkFrameLogs(mkListingChanged(pdaListing, pdaAsset, pdaSeller1, 1, 55_000_000n, futureSec + 60, 0, tsSec + 2)),
  });
  assert.equal(rel2.indexed, 1, "Relisting with same listingPda after cancel must succeed");

  // Replay old ListingChanged(0) txSig -> must be idempotent no-op without touching active listing
  const replayList1 = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_list_1",
    slot: 300,
    logs: mkFrameLogs(mkListingChanged(pdaListing, pdaAsset, pdaSeller1, 1, 50_000_000n, futureSec, 0, tsSec)),
  });
  assert.equal(replayList1.indexed, 0);

  // BidPlaced must update ONLY the new active listing and NEVER the historical cancelled row sharing listing_pda
  const bidRes = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_bid_1",
    slot: 303,
    logs: mkFrameLogs(
      mkBidPlaced(pdaListing, pdaAsset, pdaBidder1, 60_000_000n, PublicKey.default, futureSec + 60, tsSec + 3),
    ),
  });
  assert.equal(bidRes.indexed, 1);
  const pdaRowsAfterBid = d.prepare(
    "SELECT status, bid_count, highest_bid_lamports FROM market_listings WHERE listing_pda = ? ORDER BY created_at ASC, rowid ASC",
  ).all(pdaListing.toBase58()) as Array<{ status: string; bid_count: number; highest_bid_lamports: number }>;
  assert.equal(pdaRowsAfterBid.length, 2);
  assert.equal(pdaRowsAfterBid[0].status, "cancelled");
  assert.equal(pdaRowsAfterBid[0].bid_count, 0, "Historical cancelled row must keep bid_count=0");
  assert.equal(pdaRowsAfterBid[0].highest_bid_lamports, 0);
  assert.equal(pdaRowsAfterBid[1].status, "active");
  assert.equal(pdaRowsAfterBid[1].bid_count, 1, "New active listing must receive bid_count=1");
  assert.equal(pdaRowsAfterBid[1].highest_bid_lamports, 60_000_000);

  // 8b. TradeSettled -> +301s -> Resell ListingChanged(0) with SAME listingPda + replay old txSigs
  const settleRes = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_settle_2",
    slot: 304,
    logs: mkFrameLogs(
      mkTradeSettled(
        pdaAsset,
        pdaSeller1,
        pdaBuyer1,
        60_000_000n,
        57_900_000n,
        2_100_000n,
        0n,
        PublicKey.default,
        1,
        10n,
        tsSec + 4,
      ),
    ),
  });
  assert.equal(settleRes.settledTrades.length, 1);

  const resellRes = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_resell_3",
    slot: 305,
    logs: mkFrameLogs(mkListingChanged(pdaListing, pdaAsset, pdaBuyer1, 0, 75_000_000n, 0, 0, tsSec + 305)),
  });
  assert.equal(resellRes.indexed, 1, "Reselling with same listingPda after TradeSettled must succeed");

  // Replay old TradeSettled txSig -> must NOT mutate new owner or mark new active listing sold
  const replaySettle = marketstore.applyMarketEventsFromTx({
    txSig: "sig_pda_settle_2",
    slot: 304,
    logs: mkFrameLogs(
      mkTradeSettled(
        pdaAsset,
        pdaSeller1,
        pdaBuyer1,
        60_000_000n,
        57_900_000n,
        2_100_000n,
        0n,
        PublicKey.default,
        1,
        10n,
        tsSec + 4,
      ),
    ),
  });
  assert.equal(replaySettle.indexed, 0);
  const activeResell = marketstore.listActiveMarket().filter((l) => l.mintAddress === pdaAsset.toBase58());
  assert.equal(activeResell.length, 1);
  assert.equal(activeResell[0].sellerWallet, pdaBuyer1.toBase58());
  assert.equal(activeResell[0].priceLamports, 75_000_000);

  // 9. Regression: On-chain Offer PDA reuse (OfferChanged 0 -> 2 cancel -> 0 re-offer) + replay old txSig
  const reOfferPda = marketPda(pidPk, "offer", pdaAsset, escBuyer);
  const offEv1 = marketstore.applyMarketEventsFromTx({
    txSig: "sig_reoffer_1",
    slot: 400,
    logs: mkFrameLogs(
      mkOfferChanged(reOfferPda, pdaAsset, escBuyer, 50_000_000n, PublicKey.default, futureSec, 0, tsSec),
    ),
  });
  assert.equal(offEv1.indexed, 1);

  const offEvCancel = marketstore.applyMarketEventsFromTx({
    txSig: "sig_reoffer_cancel",
    slot: 401,
    logs: mkFrameLogs(
      mkOfferChanged(reOfferPda, pdaAsset, escBuyer, 50_000_000n, PublicKey.default, futureSec, 2, tsSec + 1),
    ),
  });
  assert.equal(offEvCancel.indexed, 1);

  const offEv2 = marketstore.applyMarketEventsFromTx({
    txSig: "sig_reoffer_2",
    slot: 402,
    logs: mkFrameLogs(
      mkOfferChanged(reOfferPda, pdaAsset, escBuyer, 68_000_000n, PublicKey.default, futureSec + 120, 0, tsSec + 2),
    ),
  });
  assert.equal(offEv2.indexed, 1);

  // Replay old OfferChanged(0) txSig -> must be idempotent no-op
  const offReplay = marketstore.applyMarketEventsFromTx({
    txSig: "sig_reoffer_1",
    slot: 400,
    logs: mkFrameLogs(
      mkOfferChanged(reOfferPda, pdaAsset, escBuyer, 50_000_000n, PublicKey.default, futureSec, 0, tsSec),
    ),
  });
  assert.equal(offReplay.indexed, 0);

  const activeOffersAfterReoffer = marketstore.listOffers({ instanceId: pdaItem.instanceId });
  assert.equal(activeOffersAfterReoffer.length, 1, "listOffers must return 1 active offer after re-offer");
  assert.equal(activeOffersAfterReoffer[0].priceLamports, 68_000_000);
  assert.equal(activeOffersAfterReoffer[0].txSig, "sig_reoffer_2");
  assert.equal(activeOffersAfterReoffer[0].status, "active");
  assert.equal(marketstore.findOfferById(reOfferPda.toBase58())?.status, "active");
  const totalOfferRows = d.prepare("SELECT status, price_lamports FROM market_offers WHERE offer_pda = ? ORDER BY created_at ASC, rowid ASC").all(
    reOfferPda.toBase58(),
  ) as Array<{ status: string; price_lamports: number }>;
  assert.equal(totalOfferRows.length, 2, "Historical cancelled offer row must be preserved");
  assert.equal(totalOfferRows[0].status, "cancelled");
  assert.equal(totalOfferRows[1].status, "active");
  assert.equal(totalOfferRows[1].price_lamports, 68_000_000);

  // 10. Regression (T3, T4, T6, T7): Cross-lifecycle txSig replay & out-of-order stale tsMs < created_at guards
  // T3: ListingChanged(0, sig_l1, t=100) -> ListingChanged(1, sig_c1, t=110) -> ListingChanged(0, sig_l2, t=200) -> replay sig_c1
  const t3Asset = Keypair.generate().publicKey;
  const t3Seller = Keypair.generate().publicKey;
  const t3Pda = marketPda(pidPk, "listing", t3Asset);
  const t3Item = marketstore.grantLootItem(`w:${t3Seller.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    t3Asset.toBase58(),
    t3Item.instanceId,
  );
  const tBase = Math.floor(Date.now() / 1000) - 2000;
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t3_l1",
      slot: 500,
      logs: mkFrameLogs(mkListingChanged(t3Pda, t3Asset, t3Seller, 0, 50_000_000n, 0, 0, tBase + 100)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t3_c1",
      slot: 501,
      logs: mkFrameLogs(mkListingChanged(t3Pda, t3Asset, t3Seller, 0, 50_000_000n, 0, 1, tBase + 110)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t3_l2",
      slot: 502,
      logs: mkFrameLogs(mkListingChanged(t3Pda, t3Asset, t3Seller, 0, 80_000_000n, 0, 0, tBase + 200)),
    }).indexed,
    1,
  );
  const t3Replay = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t3_c1",
    slot: 501,
    logs: mkFrameLogs(mkListingChanged(t3Pda, t3Asset, t3Seller, 0, 50_000_000n, 0, 1, tBase + 110)),
  });
  assert.equal(t3Replay.indexed, 0, "T3: replaying Gen 1 cancel txSig must index 0");
  // Out-of-order stale ListingChanged(1) with unseen txSig & ts < Gen 2 created_at
  const t3StaleTs = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t3_c_stale_unseen",
    slot: 503,
    logs: mkFrameLogs(mkListingChanged(t3Pda, t3Asset, t3Seller, 0, 50_000_000n, 0, 1, tBase + 150)),
  });
  assert.equal(t3StaleTs.indexed, 0, "T3 defense: stale tsMs < created_at cancel with new txSig must index 0");
  const t3Gen2Row = d.prepare("SELECT listing_id, status FROM market_listings WHERE tx_sig = 'sig_t3_l2'").get() as {
    listing_id: string;
    status: string;
  };
  assert.equal(t3Gen2Row.status, "active", "T3: Gen 2 listing must remain active");
  const t3Inv = d.prepare("SELECT listed_id FROM player_nft_items WHERE instance_id = ?").get(t3Item.instanceId) as {
    listed_id: string | null;
  };
  assert.equal(t3Inv.listed_id, t3Gen2Row.listing_id, "T3: player_nft_items.listed_id must remain set");

  // T4: ListingChanged(0, sig_l1, t=100) -> BidPlaced(sig_b1, t=120, oldEnds) -> TradeSettled(sig_s1) -> ListingChanged(0, sig_l2, t=500, newEnds) -> replay sig_b1
  const t4Asset = Keypair.generate().publicKey;
  const t4Seller = Keypair.generate().publicKey;
  const t4Buyer = Keypair.generate().publicKey;
  const t4Bidder = Keypair.generate().publicKey;
  const t4Pda = marketPda(pidPk, "listing", t4Asset);
  const t4Item = marketstore.grantLootItem(`w:${t4Seller.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    t4Asset.toBase58(),
    t4Item.instanceId,
  );
  const oldEnds = tBase + 400;
  const newEnds = tBase + 4000;
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t4_l1",
      slot: 600,
      logs: mkFrameLogs(mkListingChanged(t4Pda, t4Asset, t4Seller, 1, 50_000_000n, oldEnds, 0, tBase + 100)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t4_b1",
      slot: 601,
      logs: mkFrameLogs(mkBidPlaced(t4Pda, t4Asset, t4Bidder, 95_000_000n, PublicKey.default, oldEnds, tBase + 120)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t4_s1",
      slot: 602,
      logs: mkFrameLogs(
        mkTradeSettled(
          t4Asset,
          t4Seller,
          t4Buyer,
          95_000_000n,
          91_675_000n,
          3_325_000n,
          0n,
          PublicKey.default,
          1,
          20n,
          tBase + 150,
        ),
      ),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t4_l2",
      slot: 603,
      logs: mkFrameLogs(mkListingChanged(t4Pda, t4Asset, t4Buyer, 1, 100_000_000n, newEnds, 0, tBase + 500)),
    }).indexed,
    1,
  );
  const t4Replay = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t4_b1",
    slot: 601,
    logs: mkFrameLogs(mkBidPlaced(t4Pda, t4Asset, t4Bidder, 95_000_000n, PublicKey.default, oldEnds, tBase + 120)),
  });
  assert.equal(t4Replay.indexed, 0, "T4: replaying Gen 1 BidPlaced txSig must index 0");
  // Out-of-order stale BidPlaced with unseen txSig & ts < Gen 2 created_at
  const t4StaleTs = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t4_b_stale_unseen",
    slot: 604,
    logs: mkFrameLogs(mkBidPlaced(t4Pda, t4Asset, t4Bidder, 99_000_000n, PublicKey.default, oldEnds, tBase + 250)),
  });
  assert.equal(t4StaleTs.indexed, 0, "T4 defense: stale tsMs < created_at BidPlaced with new txSig must index 0");
  const t4Gen2Row = d.prepare(
    "SELECT bid_count, highest_bid_lamports, ends_at FROM market_listings WHERE tx_sig = 'sig_t4_l2'",
  ).get() as { bid_count: number; highest_bid_lamports: number; ends_at: number | null };
  assert.equal(t4Gen2Row.bid_count, 0, "T4: Gen 2 auction must keep bid_count = 0");
  assert.equal(t4Gen2Row.highest_bid_lamports, 0, "T4: Gen 2 auction must keep highest_bid_lamports = 0");
  assert.equal(t4Gen2Row.ends_at, newEnds * 1000, "T4: Gen 2 auction must keep ends_at = newEnds * 1000");

  // T6: OfferChanged(0, sig_o1, t=100) -> OfferChanged(2, sig_c1, t=110) -> OfferChanged(0, sig_o2, t=200) -> replay sig_c1
  const t6Asset = Keypair.generate().publicKey;
  const t6Seller = Keypair.generate().publicKey;
  const t6Buyer = Keypair.generate().publicKey;
  const t6Pda = marketPda(pidPk, "offer", t6Asset, t6Buyer);
  const t6Item = marketstore.grantLootItem(`w:${t6Seller.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    t6Asset.toBase58(),
    t6Item.instanceId,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t6_o1",
      slot: 700,
      logs: mkFrameLogs(mkOfferChanged(t6Pda, t6Asset, t6Buyer, 50_000_000n, PublicKey.default, futureSec, 0, tBase + 100)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t6_c1",
      slot: 701,
      logs: mkFrameLogs(mkOfferChanged(t6Pda, t6Asset, t6Buyer, 50_000_000n, PublicKey.default, futureSec, 2, tBase + 110)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t6_o2",
      slot: 702,
      logs: mkFrameLogs(mkOfferChanged(t6Pda, t6Asset, t6Buyer, 70_000_000n, PublicKey.default, futureSec + 60, 0, tBase + 200)),
    }).indexed,
    1,
  );
  const t6Replay = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t6_c1",
    slot: 701,
    logs: mkFrameLogs(mkOfferChanged(t6Pda, t6Asset, t6Buyer, 50_000_000n, PublicKey.default, futureSec, 2, tBase + 110)),
  });
  assert.equal(t6Replay.indexed, 0, "T6: replaying Gen 1 OfferChanged(2) txSig must index 0");
  const t6StaleTs = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t6_c_stale_unseen",
    slot: 703,
    logs: mkFrameLogs(mkOfferChanged(t6Pda, t6Asset, t6Buyer, 50_000_000n, PublicKey.default, futureSec, 2, tBase + 150)),
  });
  assert.equal(t6StaleTs.indexed, 0, "T6 defense: stale tsMs < created_at OfferChanged(2) with new txSig must index 0");
  const t6Gen2Row = d.prepare("SELECT status, price_lamports FROM market_offers WHERE tx_sig = 'sig_t6_o2'").get() as {
    status: string;
    price_lamports: number;
  };
  assert.equal(t6Gen2Row.status, "active", "T6: Gen 2 offer must remain active");
  assert.equal(t6Gen2Row.price_lamports, 70_000_000);

  // T7: OfferChanged(0, sig_o1, price=50M, t=100) -> OfferChanged(0, sig_o2, price=85M, t=110) -> replay sig_o1 while active & after OfferChanged(2)
  const t7Asset = Keypair.generate().publicKey;
  const t7Seller = Keypair.generate().publicKey;
  const t7Buyer = Keypair.generate().publicKey;
  const t7Pda = marketPda(pidPk, "offer", t7Asset, t7Buyer);
  const t7Item = marketstore.grantLootItem(`w:${t7Seller.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    t7Asset.toBase58(),
    t7Item.instanceId,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t7_o1",
      slot: 800,
      logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 50_000_000n, PublicKey.default, futureSec, 0, tBase + 100)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t7_o2",
      slot: 801,
      logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 85_000_000n, PublicKey.default, futureSec + 60, 0, tBase + 110)),
    }).indexed,
    1,
  );
  const t7ReplayActive = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t7_o1",
    slot: 800,
    logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 50_000_000n, PublicKey.default, futureSec, 0, tBase + 100)),
  });
  assert.equal(t7ReplayActive.indexed, 0, "T7: replaying superseded sig_t7_o1 while active must index 0");
  const t7StaleActive = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t7_o_stale_active",
    slot: 802,
    logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 50_000_000n, PublicKey.default, futureSec, 0, tBase + 105)),
  });
  assert.equal(t7StaleActive.indexed, 0, "T7 defense: stale tsMs < active created_at must not revert price");
  const t7ActiveRows = d.prepare("SELECT status, price_lamports, tx_sig FROM market_offers WHERE offer_pda = ?").all(
    t7Pda.toBase58(),
  ) as Array<{ status: string; price_lamports: number; tx_sig: string }>;
  assert.equal(t7ActiveRows.length, 1);
  assert.equal(t7ActiveRows[0].price_lamports, 85_000_000);
  assert.equal(t7ActiveRows[0].tx_sig, "sig_t7_o2");

  // Cancel t7 offer, then replay sig_t7_o1 -> must index 0 and insert NO phantom active row
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_t7_c1",
      slot: 803,
      logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 85_000_000n, PublicKey.default, futureSec + 60, 2, tBase + 120)),
    }).indexed,
    1,
  );
  const t7ReplayCancelled = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t7_o1",
    slot: 800,
    logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 50_000_000n, PublicKey.default, futureSec, 0, tBase + 100)),
  });
  assert.equal(t7ReplayCancelled.indexed, 0, "T7: replaying superseded sig_t7_o1 after cancel must index 0");
  const t7StaleResurrect = marketstore.applyMarketEventsFromTx({
    txSig: "sig_t7_o_stale_resurrect",
    slot: 804,
    logs: mkFrameLogs(mkOfferChanged(t7Pda, t7Asset, t7Buyer, 50_000_000n, PublicKey.default, futureSec, 0, tBase + 105)),
  });
  assert.equal(t7StaleResurrect.indexed, 0, "T7 defense: stale OfferChanged(0) after cancel must not resurrect offer");
  const t7FinalRows = d.prepare("SELECT status, price_lamports FROM market_offers WHERE offer_pda = ?").all(
    t7Pda.toBase58(),
  ) as Array<{ status: string; price_lamports: number }>;
  assert.equal(t7FinalRows.length, 1, "T7: no phantom second offer row allowed");
  assert.equal(t7FinalRows[0].status, "cancelled");
  assert.equal(t7FinalRows[0].price_lamports, 85_000_000);

  // 11. Regression (E3B, E3C): Unseen stale TradeSettled & post-TradeSettled stale ListingChanged(0)
  // E3B: Item owned by seller2 with acquired_at = t0 + 150_000, active listing & offer at t0 + 200,
  // then unseen stale TradeSettled at t0 + 100 -> must NOT mutate owner, listed_id, acquired_at, listing, or offer.
  const e3bAsset = Keypair.generate().publicKey;
  const e3bSeller1 = Keypair.generate().publicKey;
  const e3bSeller2 = Keypair.generate().publicKey;
  const e3bOldBuyer = Keypair.generate().publicKey;
  const e3bOfferBuyer = Keypair.generate().publicKey;
  const e3bListingPda = marketPda(pidPk, "listing", e3bAsset);
  const e3bOfferPda = marketPda(pidPk, "offer", e3bAsset, e3bOfferBuyer);
  const e3bItem = marketstore.grantLootItem(`w:${e3bSeller2.toBase58()}`, "sword_katana", "crate");
  const e3bT0Sec = 1_750_000_000;
  const e3bAcquiredAtMs = (e3bT0Sec + 150) * 1000;
  d.prepare("UPDATE player_nft_items SET mint_address = ?, acquired_at = ? WHERE instance_id = ?").run(
    e3bAsset.toBase58(),
    e3bAcquiredAtMs,
    e3bItem.instanceId,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_e3b_list_200",
      slot: 900,
      logs: mkFrameLogs(mkListingChanged(e3bListingPda, e3bAsset, e3bSeller2, 0, 90_000_000n, 0, 0, e3bT0Sec + 200)),
    }).indexed,
    1,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_e3b_offer_200",
      slot: 901,
      logs: mkFrameLogs(
        mkOfferChanged(e3bOfferPda, e3bAsset, e3bOfferBuyer, 80_000_000n, PublicKey.default, futureSec, 0, e3bT0Sec + 200),
      ),
    }).indexed,
    1,
  );
  const e3bInvBefore = d.prepare(
    "SELECT player_id, listed_id, acquired_at FROM player_nft_items WHERE instance_id = ?",
  ).get(e3bItem.instanceId) as { player_id: string; listed_id: string | null; acquired_at: number };
  assert.ok(e3bInvBefore.listed_id);

  const e3bStaleRes = marketstore.applyMarketEventsFromTx({
    txSig: "sig_e3b_stale_trade_100",
    slot: 902,
    logs: mkFrameLogs(
      mkTradeSettled(
        e3bAsset,
        e3bSeller1,
        e3bOldBuyer,
        75_000_000n,
        72_375_000n,
        2_625_000n,
        0n,
        PublicKey.default,
        2,
        1n,
        e3bT0Sec + 100,
      ),
    ),
  });
  assert.equal(e3bStaleRes.indexed, 0, "E3B: stale unseen TradeSettled must index 0");
  const e3bInvAfter = d.prepare(
    "SELECT player_id, listed_id, acquired_at FROM player_nft_items WHERE instance_id = ?",
  ).get(e3bItem.instanceId) as { player_id: string; listed_id: string | null; acquired_at: number };
  assert.equal(e3bInvAfter.player_id, `w:${e3bSeller2.toBase58()}`, "E3B: owner must remain seller2");
  assert.equal(e3bInvAfter.listed_id, e3bInvBefore.listed_id, "E3B: listed_id must remain set to active listing");
  assert.equal(e3bInvAfter.acquired_at, e3bAcquiredAtMs, "E3B: acquired_at must remain t0 + 150_000");
  const e3bListingRow = d.prepare("SELECT status FROM market_listings WHERE tx_sig = 'sig_e3b_list_200'").get() as {
    status: string;
  };
  const e3bOfferRow = d.prepare("SELECT status FROM market_offers WHERE tx_sig = 'sig_e3b_offer_200'").get() as {
    status: string;
  };
  assert.equal(e3bListingRow.status, "active", "E3B: market_listings must remain active");
  assert.equal(e3bOfferRow.status, "active", "E3B: market_offers must remain active");

  // E3C: Item granted to seller, TradeSettled(kind: 0) at t0 + 200 with 0 prior market_listings rows,
  // then unseen stale ListingChanged(0) by seller at t0 + 100 -> must index 0 with no zombie active listing.
  const e3cAsset = Keypair.generate().publicKey;
  const e3cSeller = Keypair.generate().publicKey;
  const e3cBuyer = Keypair.generate().publicKey;
  const e3cListingPda = marketPda(pidPk, "listing", e3cAsset);
  const e3cItem = marketstore.grantLootItem(`w:${e3cSeller.toBase58()}`, "sword_katana", "crate");
  d.prepare("UPDATE player_nft_items SET mint_address = ? WHERE instance_id = ?").run(
    e3cAsset.toBase58(),
    e3cItem.instanceId,
  );
  assert.equal(
    marketstore.applyMarketEventsFromTx({
      txSig: "sig_e3c_trade_200",
      slot: 910,
      logs: mkFrameLogs(
        mkTradeSettled(
          e3cAsset,
          e3cSeller,
          e3cBuyer,
          65_000_000n,
          62_725_000n,
          2_275_000n,
          0n,
          PublicKey.default,
          0,
          1n,
          e3bT0Sec + 200,
        ),
      ),
    }).indexed,
    1,
  );
  const e3cStaleList = marketstore.applyMarketEventsFromTx({
    txSig: "sig_e3c_late_list_100",
    slot: 911,
    logs: mkFrameLogs(mkListingChanged(e3cListingPda, e3cAsset, e3cSeller, 0, 65_000_000n, 0, 0, e3bT0Sec + 100)),
  });
  assert.equal(e3cStaleList.indexed, 0, "E3C: stale ListingChanged(0) after TradeSettled must index 0");
  const e3cActiveListings = d.prepare(
    "SELECT COUNT(*) AS cnt FROM market_listings WHERE instance_id = ? AND status = 'active'",
  ).get(e3cItem.instanceId) as { cnt: number };
  assert.equal(e3cActiveListings.cnt, 0, "E3C: 0 active rows allowed in market_listings");
  const e3cInvAfter = d.prepare("SELECT player_id, listed_id FROM player_nft_items WHERE instance_id = ?").get(
    e3cItem.instanceId,
  ) as { player_id: string; listed_id: string | null };
  assert.equal(e3cInvAfter.player_id, `w:${e3cBuyer.toBase58()}`);
  assert.equal(e3cInvAfter.listed_id, null, "E3C: player_nft_items.listed_id must remain null");

  console.log("✅ Marketstore: indexer cursor/recovery, idempotent TradeSettled, floor/lastSale/20-history/7d, anti-snipe, cooldown, bid step, offers, atomic buy, affiliate 1.75%, self-referral guard, PDA relist/reoffer, cross-lifecycle txSig replay guards (T3/T4/T6/T7), stale TradeSettled/ListingChanged(0) guards (E3B/E3C), on-chain escrow keeper preservation & v4->v5 upgrade verified.");
} finally {
  openDb(iso.dbPath).close();
  await iso.cleanup();
}
