import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AUGMENT_CARDS_PER_ROUND, ITEM_BY_ID, ITEMS_BY_CRATE, LUCKY_WHEEL_SLOTS, RARITY_ORDER, SOLANA_CRATES, SOLANA_ITEMS, SOLANA_KEYS } from "@bb/shared";

const dbFile = join(tmpdir(), `bb-loot-test-${Date.now()}.sqlite`);
process.env.LOOTSTORE_FILE = dbFile;

const {
  cancelMarketListing,
  claimQuestKeyOnce,
  completeFixedBuy,
  createMarketListing,
  dropWinCrate,
  getInventory,
  grantCrate,
  grantKey,
  grantSpinTickets,
  listActiveMarket,
  openCrateAtomic,
  placeAuctionBid,
  settleExpiredAuctions,
  spinLuckyWheelAtomic,
} = await import("../src/storage/lootstore.js");

try {
  // 1. Kiểm tra giảm lõi vote từ 5 → 3 và catalog 10 rương / 5 chìa / 15 vật phẩm
  assert.equal(AUGMENT_CARDS_PER_ROUND, 3, "AUGMENT_CARDS_PER_ROUND phải là 3");
  assert.equal(SOLANA_CRATES.length, 10, "Phải có đúng 10 loại rương");
  assert.equal(RARITY_ORDER.length, 5, "Phải có đúng 5 bậc độ hiếm");
  assert.equal(Object.keys(SOLANA_KEYS).length, 5, "Phải có đúng 5 bậc chìa khóa");
  assert.equal(SOLANA_ITEMS.length, 150, "Phải có đúng 10 × 15 = 150 vật phẩm độc quyền Solana");
  assert.equal(new Set(SOLANA_ITEMS.map((i) => i.id)).size, 150, "150 vật phẩm phải có ID duy nhất, không trùng");
  for (const c of SOLANA_CRATES) {
    assert.equal(ITEMS_BY_CRATE[c.id]?.length, 15, `Rương ${c.id} phải có đúng 15 món riêng`);
  }
  assert.equal(LUCKY_WHEEL_SLOTS.length, 10, "Vòng quay may mắn có 10 ô");

  const seller = "w:SellerWallet11111111111111111111111111111";
  const buyer = "w:BuyerWallet222222222222222222222222222222";

  // 2. Rớt rương sau trận thắng + nhận chìa từ nhiệm vụ
  const dropped = dropWinCrate(seller);
  assert.ok(SOLANA_CRATES.some((c) => c.id === dropped.id));
  assert.equal(claimQuestKeyOnce(seller, dropped.rarity, "day:2026-11-28:q1"), true);
  assert.equal(claimQuestKeyOnce(seller, dropped.rarity, "day:2026-11-28:q1"), false, "Không được nhận trùng chìa nhiệm vụ");

  // 3. Mở rương CS:GO trừ đúng 1 rương + 1 chìa → nhận 1 vật phẩm trong 15 món
  const opened = openCrateAtomic(seller, dropped.id);
  assert.ok(opened.ok, "Mở rương phải thành công");
  assert.equal(ITEM_BY_ID[opened.instance.itemId].crateId, dropped.id, "Vật phẩm mở ra phải thuộc đúng rương vừa mở");
  const invAfterOpen = getInventory(seller);
  assert.equal(invAfterOpen.crates[dropped.id] ?? 0, 0);
  assert.equal(invAfterOpen.keys[dropped.rarity], 0);
  assert.equal(invAfterOpen.items.length, 1);

  // 4. Vòng quay may mắn
  const beforeSpins = getInventory(seller).spinTickets;
  grantSpinTickets(seller, 1);
  const spun = spinLuckyWheelAtomic(seller);
  assert.ok(spun.ok, "Quay vòng quay may mắn phải thành công");
  assert.equal(getInventory(seller).spinTickets, beforeSpins);

  // 5. Chợ Reselling: bắt buộc giá >= Base Min Floor Price
  const inst = opened.instance;
  const floor = ITEM_BY_ID[inst.itemId].floorLamports;
  const badList = createMarketListing({
    playerId: seller, wallet: "SellerWallet11111111111111111111111111111", sellerName: "Seller",
    instanceId: inst.instanceId, kind: "fixed", priceLamports: floor - 1,
  });
  assert.equal(badList.ok, false, "Phải từ chối khi giá thấp hơn giá sàn (Base Min)");

  // Đăng bán cố định hợp lệ & người mua mua thành công
  const goodList = createMarketListing({
    playerId: seller, wallet: "SellerWallet11111111111111111111111111111", sellerName: "Seller",
    instanceId: inst.instanceId, kind: "fixed", priceLamports: floor + 1_000_000,
  });
  assert.ok(goodList.ok);
  assert.equal(listActiveMarket().length, 1);
  const bought = completeFixedBuy(buyer, goodList.listingId);
  assert.equal(bought.ok, true);
  assert.equal(getInventory(buyer).items.length, 1);
  assert.equal(getInventory(seller).items.filter((x) => x.instanceId === inst.instanceId).length, 0);

  // 6. Đấu giá P2P: đặt giá >= giá khởi điểm, tăng tối thiểu +5%, không hủy được khi đã có bid
  grantCrate(buyer, "void", 1);
  grantKey(buyer, "legendary", 1);
  const aucList = createMarketListing({
    playerId: buyer, wallet: "BuyerWallet222222222222222222222222222222", sellerName: "Buyer",
    instanceId: inst.instanceId, kind: "auction", priceLamports: floor, durationSec: 300,
  });
  assert.ok(aucList.ok);
  const bid1 = placeAuctionBid({
    bidderId: seller, bidderWallet: "SellerWallet11111111111111111111111111111", bidderName: "Seller",
    listingId: aucList.listingId, bidLamports: floor,
  });
  assert.equal(bid1.ok, true);
  const cancelBlocked = cancelMarketListing(buyer, aucList.listingId);
  assert.equal(cancelBlocked.ok, false, "Đã có người đặt giá thì không được hủy đấu giá");
  assert.equal(settleExpiredAuctions(), 0);

  console.log("PASS: 3-card augments, 10 crates, 5 keys, 15 items, CS:GO unbox, Lucky Wheel & P2P Market verified.");
} finally {
  for (const suffix of ["", "-wal", "-shm"]) {
    try { rmSync(dbFile + suffix, { force: true }); } catch { /* ignore */ }
  }
}
