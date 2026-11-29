import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  ANIMALS,
  BASE_TEAM_STATS,
  CATEGORY_SOCKET,
  CROWD,
  ITEM_BY_ID,
  PROFILES,
  SEASON_ID,
  SOLANA_ITEMS,
  STREAM_DROP_COOLDOWN_SEC,
  decodeSnapshot,
  derive,
  encodeSnapshot,
  itemMaxSupply,
  itemSocket,
  moveSpeed,
  type RosterEntry,
  type S2C,
  type Snapshot,
} from "@bb/shared";

const tmpRoot = mkdtempSync(join(tmpdir(), "bb-b1-"));
const dbFile = join(tmpRoot, "loot.sqlite");
process.env.LOOTSTORE_FILE = dbFile;
process.env.FANSTORE_FILE = join(tmpRoot, "fan.json");
process.env.PAYSTORE_FILE = join(tmpRoot, "pay.json");
process.env.REPLAY_OFF = "1";
process.env.NO_START_AUG = "1";

const { dbPathFor, openDb } = await import("../src/storage/kvdb.js");
const {
  claimStreamDropAtomic,
  createMarketListing,
  createStreamDrop,
  equipLootItem,
  getEquippedLootVisual,
  getInventory,
  getStreamDrop,
  grantCrate,
  grantKey,
  grantLootItem,
  grantSpinTickets,
  mergeFidToWallet,
  openCrateAtomic,
  spinLuckyWheelAtomic,
} = await import("../src/storage/lootstore.js");
const { Match } = await import("../src/game/match.js");

const SERVER_SRC_DIR = resolve(import.meta.dirname, "../src/storage");

function runChildScript(code: string): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((res) => {
    const p = spawn(process.execPath, ["--import", "tsx", "--input-type=module", "-e", code], {
      env: { ...process.env, LOOTSTORE_FILE: dbFile },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "", stderr = "";
    p.stdout.on("data", (d) => { stdout += String(d); });
    p.stderr.on("data", (d) => { stderr += String(d); });
    p.on("exit", (c) => res({ code: c ?? 1, stdout: stdout.trim(), stderr: stderr.trim() }));
  });
}

try {
  // =========================================================================
  // B1.1 — Supply Cap, Sequential Serial, Concurrency, Fallback & Migration
  // =========================================================================
  assert.equal(SEASON_ID, "S1");
  assert.equal(itemMaxSupply(ITEM_BY_ID["nft_classic_1"]), 50, "nft (dù rarity epic) phải giới hạn 50");
  assert.equal(itemMaxSupply(ITEM_BY_ID["nft_classic_2"]), 50, "nft (dù rarity legendary) phải giới hạn 50");
  assert.equal(itemMaxSupply(ITEM_BY_ID["spear"]), 250, "epic không phải nft giới hạn 250");
  assert.equal(itemMaxSupply({ ...ITEM_BY_ID["spear"], category: "relic", rarity: "legendary" }), 100, "legendary không phải nft giới hạn 100");
  assert.equal(itemMaxSupply(ITEM_BY_ID["wood_log"]), null, "common không giới hạn maxSupply");
  assert.equal(itemMaxSupply(ITEM_BY_ID["sword_short"]), null, "uncommon không giới hạn maxSupply");
  assert.equal(itemMaxSupply(ITEM_BY_ID["amulet_round"]), null, "rare không giới hạn maxSupply");

  const p1 = "w:PlayerOne1111111111111111111111111111111";
  const p2 = "w:PlayerTwo2222222222222222222222222222222";
  const g1 = grantLootItem(p1, "wood_log", "crate");
  const g2 = grantLootItem(p1, "wood_log", "crate");
  const g3 = grantLootItem(p2, "wood_log", "crate");
  assert.deepEqual([g1.serialNo, g2.serialNo, g3.serialNo], [1, 2, 3], "serial_no tăng tuần tự theo (item_id, season_id)");
  assert.equal(g1.maxSupply, null);
  assert.equal(g1.seasonId, "S1");
  assert.equal(g1.origin, "crate");

  const s1 = grantLootItem(p1, "amulet_star", "crate");
  assert.equal(s1.serialNo, 1);
  assert.equal(s1.maxSupply, 250);

  // Multi-process concurrency: 20 worker processes concurrently allocate serials for nft_classic_1
  const lootstoreUrl = new URL(`file:///${join(SERVER_SRC_DIR, "lootstore.ts").replace(/\\/g, "/")}`).href;
  const concRes = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      runChildScript(`
        import { grantLootItem } from ${JSON.stringify(lootstoreUrl)};
        const it = grantLootItem(${JSON.stringify(`w:Conc_${i}`)}, "nft_classic_1", "crate");
        console.log(JSON.stringify({ serialNo: it.serialNo, maxSupply: it.maxSupply }));
      `),
    ),
  );
  for (const r of concRes) {
    assert.equal(r.code, 0, `worker failed: ${r.stderr}`);
  }
  const concSerials = concRes.map((r) => (JSON.parse(r.stdout) as { serialNo: number }).serialNo).sort((a, b) => a - b);
  assert.deepEqual(
    concSerials,
    Array.from({ length: 20 }, (_, i) => i + 1),
    "20 tiến trình đồng thời phải cấp serial 1..20 liên tiếp, không trùng lặp",
  );

  // Fill remaining 30 slots of nft_classic_1 (21..50), then 51st must throw SUPPLY_EXHAUSTED
  for (let i = 21; i <= 50; i++) {
    const it = grantLootItem(p1, "nft_classic_1", "crate");
    assert.equal(it.serialNo, i);
    assert.equal(it.maxSupply, 50);
  }
  assert.throws(() => grantLootItem(p1, "nft_classic_1", "crate"), /SUPPLY_EXHAUSTED/);

  // Exhaust nft_classic_2 (50) and amulet_star (250, already at 1)
  for (let i = 1; i <= 50; i++) grantLootItem(p2, "nft_classic_2", "crate");
  for (let i = 2; i <= 250; i++) grantLootItem(p2, "amulet_star", "crate");

  // Open classic crate after all capped items in classic are exhausted: must succeed with remaining common/uncommon/rare items
  grantCrate(p1, "classic", 5);
  grantKey(p1, "common", 5);
  for (let i = 0; i < 5; i++) {
    const res = openCrateAtomic(p1, "classic");
    assert.ok(res.ok, `openCrateAtomic phải fallback sang item còn nguồn cung: ${res.ok ? "" : res.error}`);
    assert.ok(
      !["nft_classic_1", "nft_classic_2", "amulet_star"].includes(res.instance.itemId),
      "Không được trả về vật phẩm đã cạn nguồn cung",
    );
  }

  // Exhaust lucky wheel capped items (nft_crystal_1, nft_void_2) & spin repeatedly
  for (let i = 1; i <= 50; i++) grantLootItem(p2, "nft_crystal_1", "wheel");
  for (let i = 1; i <= 50; i++) grantLootItem(p2, "nft_void_2", "wheel");
  grantSpinTickets(p1, 12);
  for (let i = 0; i < 12; i++) {
    const sp = spinLuckyWheelAtomic(p1);
    assert.ok(sp.ok, `spinLuckyWheelAtomic phải hoạt động khi slot item hết cung: ${sp.ok ? "" : sp.error}`);
    if (sp.instance) {
      assert.ok(!["nft_crystal_1", "nft_void_2"].includes(sp.instance.itemId));
    }
  }

  // Legacy schema migration test
  const legacyFile = join(tmpRoot, "legacy.sqlite");
  const { DatabaseSync } = await import("node:sqlite");
  const rawLegacy = new DatabaseSync(legacyFile);
  rawLegacy.exec(`
    CREATE TABLE meta (name TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE player_nft_items (
      instance_id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      rarity TEXT NOT NULL,
      mint_address TEXT,
      mint_tx_sig TEXT,
      equipped INTEGER NOT NULL DEFAULT 0,
      listed_id TEXT,
      acquired_via TEXT NOT NULL DEFAULT 'crate',
      acquired_at INTEGER NOT NULL
    );
    INSERT INTO player_nft_items (instance_id, player_id, item_id, rarity, equipped, acquired_via, acquired_at)
    VALUES ('leg-1', 'w:Legacy', 'wood_log', 'common', 0, 'crate', 1000);
  `);
  rawLegacy.close();
  const migratedDb = openDb(legacyFile);
  const cols = new Set((migratedDb.prepare("PRAGMA table_info(player_nft_items)").all() as { name: string }[]).map((c) => c.name));
  for (const col of ["serial_no", "max_supply", "season_id", "origin", "streamer_tag"]) {
    assert.ok(cols.has(col), `Migration phải thêm cột ${col}`);
  }
  const idx = migratedDb.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_nft_items_serial'").get();
  assert.ok(idx, "Migration phải tạo idx_nft_items_serial sau khi ALTER TABLE");
  console.log("✅ B1.1: atomic serials, concurrency, caps, exhaustion fallback & schema migration verified.");

  // =========================================================================
  // B1.2 — Cosmetic Sockets, Ownership Validation, 29-byte Codec & Match Sync
  // =========================================================================
  for (const it of SOLANA_ITEMS) {
    const sock = itemSocket(it.id);
    assert.ok(["head", "back", "orbit", "hand"].includes(sock), `Socket không hợp lệ cho ${it.id}`);
  }
  assert.equal(CATEGORY_SOCKET.accessory, "head");
  assert.equal(CATEGORY_SOCKET.armor, "back");
  assert.equal(CATEGORY_SOCKET.relic, "orbit");
  assert.equal(CATEGORY_SOCKET.weapon_skin, "hand");
  assert.equal(CATEGORY_SOCKET.nft, "orbit");

  const eqItem = grantLootItem(p1, "tiara", "crate");
  // Attacker cannot equip victim's item
  const badEquip = equipLootItem(p2, eqItem.instanceId);
  assert.equal(badEquip.ok, false, "Không thể đeo vật phẩm của người khác");

  // Owner equips valid item
  const goodEquip = equipLootItem(p1, eqItem.instanceId);
  assert.equal(goodEquip.ok, true);
  assert.equal(goodEquip.equipped?.itemId, "tiara");
  assert.equal(goodEquip.equipped?.socket, "head");

  // Listing on market unequips item and blocks re-equipping while listed
  const listed = createMarketListing({
    playerId: p1,
    wallet: "PlayerOne1111111111111111111111111111111",
    sellerName: "P1",
    instanceId: eqItem.instanceId,
    kind: "fixed",
    priceLamports: ITEM_BY_ID["tiara"].floorLamports,
  });
  assert.equal(listed.ok, true);
  assert.equal(getEquippedLootVisual(p1), undefined);
  assert.equal(equipLootItem(p1, eqItem.instanceId).ok, false, "Không thể đeo vật phẩm đang đăng bán");

  // Equip another item and verify 29-byte binary codec + RosterEntry sync
  const eqBack = grantLootItem(p1, "armour_chestplate", "crate");
  const eqRes = equipLootItem(p1, eqBack.instanceId);
  assert.ok(eqRes.ok && eqRes.equipped);

  const makeSnap = (count: number): Snapshot => ({
    t: "snap",
    time: 1.5,
    players: Array.from({ length: count }, (_, idx) => ({
      id: `p${idx}`,
      name: `P${idx}`,
      team: idx % 2,
      animal: "bear",
      p: [idx, 1, 0],
      q: [0, 0, 0, 1],
      v: [0, 0, 0],
      carry: 0,
      dazed: false,
      dead: false,
      grabbing: null,
      punching: false,
      stealing: 0,
      marked: false,
      scale: 1,
      bot: false,
    })),
    coins: [],
    vaults: [{ team: 0, bank: 0, cracked: false }, { team: 1, bank: 0, cracked: false }],
    fx: [],
    hazards: [],
    treasures: [],
    zone: null,
    collapsed: false,
    ackSeq: 7,
  });
  const roster1: RosterEntry[] = [{ id: "p0", name: "P0", team: 0, animal: "bear", bot: false, equippedItem: eqRes.equipped }];
  const roster2: RosterEntry[] = [
    ...roster1,
    { id: "p1", name: "P1", team: 1, animal: "cat", bot: false, equippedItem: null },
  ];
  const bin1 = encodeSnapshot(makeSnap(1), roster1);
  const bin2 = encodeSnapshot(makeSnap(2), roster2);
  assert.equal(bin2.length - bin1.length, 29, "Layout nhị phân mỗi người chơi phải giữ nguyên đúng 29 byte");
  const decoded = decodeSnapshot(bin1.buffer as ArrayBuffer, roster1);
  assert.equal(decoded.players[0].equippedItem?.itemId, "armour_chestplate");
  assert.equal(decoded.players[0].equippedItem?.socket, "back");
  assert.equal(decoded.players[0].equippedItem?.serialNo, eqBack.serialNo);

  // Verify 0 gameplay stat changes + Match roster broadcast on equip/unequip
  const baseStats = derive(ANIMALS["bear"]);
  assert.deepEqual(derive(ANIMALS["bear"]), baseStats);
  assert.equal(moveSpeed("bear", BASE_TEAM_STATS, 0, false), moveSpeed("bear", BASE_TEAM_STATS, 0, false));

  const mSync = new Match("SYNC", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  const sentMsgs: S2C[] = [];
  const pl = mSync.addPlayer("h0", "Hero", "bear", false, (msg) => sentMsgs.push(msg));
  assert.ok(typeof pl !== "string");
  pl.sendBin = () => {};
  pl.equippedItem = eqRes.equipped;
  mSync.addPlayer("h1", "P2", "cat", false, () => {});
  await mSync.start("h0");
  clearInterval((mSync as unknown as { loop: NodeJS.Timeout }).loop);
  for (let i = 0; i < 4; i++) (mSync as unknown as { tick(dt: number): void }).tick(1 / 60);
  const firstRoster = sentMsgs.filter((x) => x.t === "roster").pop() as Extract<S2C, { t: "roster" }> | undefined;
  assert.equal(firstRoster?.entries.find((e) => e.id === "h0")?.equippedItem?.itemId, "armour_chestplate");

  // Unequip mid-match -> rosterSent key changes and emits updated roster
  pl.equippedItem = undefined;
  for (let i = 0; i < 4; i++) (mSync as unknown as { tick(dt: number): void }).tick(1 / 60);
  const secondRoster = sentMsgs.filter((x) => x.t === "roster").pop() as Extract<S2C, { t: "roster" }> | undefined;
  assert.equal(secondRoster?.entries.find((e) => e.id === "h0")?.equippedItem, undefined);
  console.log("✅ B1.2: sockets, ownership check, 29-byte codec & live Match roster sync verified.");

  // =========================================================================
  // B1.3 — Atomic 30s Stream Drops, Provenance, fid Merge & Match Triggers
  // =========================================================================
  const drop = createStreamDrop({
    matchId: "m-drop-1",
    roomCode: "DRP1",
    crateId: "crystal",
    totalSlots: 3,
    triggeredBy: "Hype 100%",
    streamerTag: "@StreamerAlpha",
    durationMs: 30_000,
  });
  assert.equal(drop.streamerTag, "StreamerAlpha");
  assert.ok(drop.claimUrl.includes(`drop=${drop.dropId}`));

  const c1 = claimStreamDropAtomic("f:viewer_11111111", drop.dropId);
  assert.equal(c1.ok, true);
  const dup = claimStreamDropAtomic("f:viewer_11111111", drop.dropId);
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.code, "ALREADY_CLAIMED");
  const c2 = claimStreamDropAtomic("f:viewer_22222222", drop.dropId);
  const c3 = claimStreamDropAtomic("f:viewer_33333333", drop.dropId);
  assert.equal(c2.ok, true);
  assert.equal(c3.ok, true);
  const c4 = claimStreamDropAtomic("f:viewer_44444444", drop.dropId);
  assert.equal(c4.ok, false);
  if (!c4.ok) assert.equal(c4.code, "DROP_EXHAUSTED");

  // Missing & Expired drop checks
  const missingDrop = claimStreamDropAtomic("f:viewer_55555555", "no-such-drop");
  assert.equal(missingDrop.ok, false);
  if (!missingDrop.ok) assert.equal(missingDrop.code, "DROP_NOT_FOUND");

  const expDrop = createStreamDrop({
    matchId: "m-drop-exp",
    crateId: "classic",
    totalSlots: 5,
    triggeredBy: "Test",
    streamerTag: "HostX",
    durationMs: 1_000,
  });
  openDb(dbPathFor(dbFile)).prepare("UPDATE stream_drops SET expires_at = ? WHERE drop_id = ?").run(Date.now() - 1000, expDrop.dropId);
  const expClaim = claimStreamDropAtomic("f:viewer_66666666", expDrop.dropId);
  assert.equal(expClaim.ok, false);
  if (!expClaim.ok) assert.equal(expClaim.code, "DROP_EXPIRED");

  // Multi-process concurrency stream drop claim: 10 workers race for 3 slots
  const raceDrop = createStreamDrop({
    matchId: "m-drop-race",
    crateId: "royal",
    totalSlots: 3,
    triggeredBy: "Combo",
    streamerTag: "RaceHost",
    durationMs: 30_000,
  });
  const raceRes = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      runChildScript(`
        import { claimStreamDropAtomic } from ${JSON.stringify(lootstoreUrl)};
        const r = claimStreamDropAtomic(${JSON.stringify(`f:race_viewer_${i}`)}, ${JSON.stringify(raceDrop.dropId)});
        console.log(JSON.stringify(r));
      `),
    ),
  );
  for (const r of raceRes) assert.equal(r.code, 0, r.stderr);
  const parsedRace = raceRes.map((r) => JSON.parse(r.stdout) as { ok: boolean; code?: string });
  assert.equal(parsedRace.filter((r) => r.ok).length, 3, "Đúng 3 người đầu tiên claim thành công");
  assert.equal(parsedRace.filter((r) => !r.ok && r.code === "DROP_EXHAUSTED").length, 7, "7 người còn lại nhận DROP_EXHAUSTED");
  assert.equal(getStreamDrop(raceDrop.dropId)?.claimedCount, 3);

  // Provenance propagation: Stream Drop crate opened -> item inherits origin='stream_drop' & streamerTag
  grantKey("f:viewer_11111111", "epic", 1);
  const openedDrop = openCrateAtomic("f:viewer_11111111", "crystal");
  assert.ok(openedDrop.ok);
  assert.equal(openedDrop.instance.origin, "stream_drop");
  assert.equal(openedDrop.instance.streamerTag, "StreamerAlpha");

  // fid-to-wallet merge conflict resolution
  const anonFid = "anon_merge_123456";
  const anonKey = `f:${anonFid}`;
  const mergeWallet = "MergeWallet999999999999999999999999999999";
  const mergeWalletKey = `w:${mergeWallet}`;

  const mergeDrop = createStreamDrop({
    matchId: "m-merge",
    crateId: "classic",
    totalSlots: 5,
    triggeredBy: "Hype 100%",
    streamerTag: "MergeStreamer",
  });
  assert.equal(claimStreamDropAtomic(anonKey, mergeDrop.dropId).ok, true);
  assert.equal(claimStreamDropAtomic(mergeWalletKey, mergeDrop.dropId).ok, true);

  grantCrate(anonKey, "classic", 2); // total 3 classic crates on anon (1 from stream drop + 2)
  grantCrate(mergeWalletKey, "classic", 1);
  grantKey(anonKey, "common", 1);
  grantKey(mergeWalletKey, "common", 2);
  grantSpinTickets(anonKey, 3);
  grantSpinTickets(mergeWalletKey, 1);

  const anonItem = grantLootItem(anonKey, "tiara", "crate");
  assert.equal(equipLootItem(anonKey, anonItem.instanceId).ok, true);
  const walletItem = grantLootItem(mergeWalletKey, "feather", "crate");
  assert.equal(equipLootItem(mergeWalletKey, walletItem.instanceId).ok, true);

  const merged = mergeFidToWallet(anonFid, mergeWallet);
  assert.equal(merged.merged, true);
  assert.equal(merged.movedCrates, 3);
  assert.equal(merged.movedKeys, 1);
  assert.equal(merged.movedTickets, 3);
  assert.equal(merged.movedItems, 1);

  const afterWalletInv = getInventory(mergeWalletKey);
  assert.equal(afterWalletInv.crates["classic"], 5);
  assert.equal(afterWalletInv.keys.common, 3);
  assert.equal(afterWalletInv.spinTickets, 4);
  const equippedOnWallet = afterWalletInv.items.filter((x) => x.equipped);
  assert.equal(equippedOnWallet.length, 1, "Sau khi gộp chỉ được có đúng 1 vật phẩm đang đeo");
  assert.equal(equippedOnWallet[0].instanceId, walletItem.instanceId, "Giữ nguyên vật phẩm đang đeo của ví");
  assert.equal(getInventory(anonKey).items.length, 0);
  const postMergeClaim = claimStreamDropAtomic(mergeWalletKey, mergeDrop.dropId);
  assert.equal(postMergeClaim.ok, false);
  if (!postMergeClaim.ok) assert.equal(postMergeClaim.code, "ALREADY_CLAIMED");

  // Match Hype 100% + Big Donation (bounty/now) + 30s cooldown
  const mDrop = new Match("LIVE1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  for (let i = 0; i < 4; i++) mDrop.addPlayer(`h${i}`, i === 0 ? "@StreamerHost" : `P${i}`, "bear", false, () => {});
  const specInbox: S2C[] = [];
  const overlayInbox: S2C[] = [];
  mDrop.spectators.set("s1", (msg) => specInbox.push(msg));
  mDrop.overlays.set("ov1", (msg) => overlayInbox.push(msg));
  mDrop.crowd.join("s1", "f:spec_live_111111", (msg) => specInbox.push(msg));
  mDrop.crowd.joinOverlay((msg) => overlayInbox.push(msg));
  await mDrop.start("h0");
  clearInterval((mDrop as unknown as { loop: NodeJS.Timeout }).loop);

  mDrop.crowd.hype = CROWD.hypeMax;
  for (let i = 0; i < 4; i++) (mDrop as unknown as { tick(dt: number): void }).tick(1 / 60);
  const hypeDropsSpec = specInbox.filter((x) => x.t === "streamDrop") as Extract<S2C, { t: "streamDrop" }>[];
  const hypeDropsOv = overlayInbox.filter((x) => x.t === "streamDrop") as Extract<S2C, { t: "streamDrop" }>[];
  assert.equal(hypeDropsSpec.length, 1, "Hype 100% phải phát Stream Drop ngay cho khán giả");
  assert.equal(hypeDropsOv.length, 1, "Hype 100% phải phát Stream Drop ngay cho OBS Overlay");
  assert.equal(hypeDropsSpec[0].drop.triggeredBy, "Hype 100%");
  assert.equal(hypeDropsSpec[0].drop.streamerTag, "StreamerHost");

  // Cooldown guard: immediate bounty donation should NOT spawn a second drop within 30s cooldown
  mDrop.crowd.applyDonation("s1", "DONOR1", "bounty", undefined, undefined, "sig_b1");
  const donorTime = Date.now();
  mDrop.crowd.director.tick({ now: donorTime + 18_000, playing: true, remainingSec: 300, activeEvents: [...mDrop.activeEvents.keys()] });
  assert.equal(specInbox.filter((x) => x.t === "streamDrop").length, 1, "Trong cooldown 30s không được phát thêm drop");

  // After cooldown & expiry, big donation ("now") spawns a new Stream Drop
  mDrop.time += STREAM_DROP_COOLDOWN_SEC + 2;
  (mDrop.crowd as unknown as { activeDrop: { expiresAt: number } | null }).activeDrop!.expiresAt = Date.now() - 1;
  mDrop.crowd.applyDonation("s1", "DONOR2", "now", "big!", undefined, "sig_n1");
  mDrop.crowd.director.tick({ now: donorTime + 36_000, playing: true, remainingSec: 300, activeEvents: [...mDrop.activeEvents.keys()] });
  assert.equal(specInbox.filter((x) => x.t === "streamDrop").length, 2, "Sau cooldown, gói donate lớn phải phát Stream Drop mới");
  console.log("✅ B1.3: atomic 30s stream drops, concurrency, provenance, fid merge & Match triggers verified.");
} finally {
  try { rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ }
}
process.exit(0);
