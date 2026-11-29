// K7/K8: donate cho khán giả — kiểm tra giao dịch (memo + chia tiền 2 người nhận), luật chống P2W, hiệu ứng gói, trần sự kiện, thời gian hồi.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.FANSTORE_FILE = join(mkdtempSync(join(tmpdir(), "don-")), "fan.json");
process.env.REPLAY_OFF = "1";
process.env.PAYSTORE_FILE = join(mkdtempSync(join(tmpdir(), "donpay-")), "pay.json");
import { CROWD, DONATE, PROFILES, donateMemo, donateSplit, type S2C } from "@bb/shared";
const { Match } = await import("../src/game/match.ts");
const { checkDonation } = await import("../src/chain/solana.ts");

// 1) chia tiền: tổng luôn đúng giá gói, không host → 100% kho bạc
for (const [k, p] of Object.entries(DONATE.packs)) for (const pct of [0, 30, 70, 100]) {
  const s = donateSplit(p.lamports, pct, true);
  assert.equal(s.host + s.treasury, p.lamports, `${k} ${pct}%`);
}
assert.deepEqual(donateSplit(1000, 70, false), { host: 0, treasury: 1000 });
assert.deepEqual(donateSplit(1001, 70, true), { host: 700, treasury: 301 });

// 2) checkDonation: cần memo đúng, đủ cả hai khoản chuyển, đúng ví gửi, tx không lỗi
const MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
const tr = (src: string, dst: string, lamports: number) => ({ program: "system", programId: "11111111111111111111111111111111", parsed: { type: "transfer", info: { source: src, destination: dst, lamports } } });
const memoIx = (m: string) => ({ programId: MEMO, parsed: m });
const tx = (ixs: unknown[], err: unknown = null) => ({ meta: { err }, blockTime: 1, transaction: { message: { instructions: ixs } } }) as never;
const memo = donateMemo("M1", "call", "n1");
const ok = tx([tr("D", "T", 1_500_000), tr("D", "H", 3_500_000), memoIx(memo)]);
assert.ok(checkDonation(ok, memo, "T", 1_500_000, "H", 3_500_000, "D"));
assert.ok(!checkDonation(ok, donateMemo("M1", "call", "n2"), "T", 1_500_000, "H", 3_500_000, "D"), "memo sai");
assert.ok(!checkDonation(ok, memo, "T", 1_500_000, "H", 3_500_000, "X"), "sai ví gửi");
assert.ok(!checkDonation(tx([tr("D", "T", 1_500_000), memoIx(memo)]), memo, "T", 1_500_000, "H", 3_500_000, "D"), "thiếu phần host");
assert.ok(!checkDonation(tx([tr("D", "T", 1_499_999), tr("D", "H", 3_500_000), memoIx(memo)]), memo, "T", 1_500_000, "H", 3_500_000, "D"), "thiếu 1 lamport kho bạc");
assert.ok(!checkDonation(tx([tr("D", "T", 1_500_000), tr("D", "H", 3_500_000), memoIx(memo)], { InstructionError: 1 }), memo, "T", 1_500_000, "H", 3_500_000, "D"), "tx lỗi");
assert.ok(checkDonation(tx([tr("D", "T", 5_000_000), memoIx(memo)]), memo, "T", 5_000_000, null, 0, "D"), "không host: 100% kho bạc");
assert.ok(checkDonation(tx([tr("D", "H", 5_000_000), memoIx(memo)]), memo, "T", 0, "H", 5_000_000, "D"), "hostPct 100%: 0 lamports kho bạc vẫn hợp lệ");
console.log("✅ donate: chia tiền + kiểm giao dịch");

// 3) hiệu ứng gói trên Match thật
async function setup() {
  const m = new Match("DON1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  for (let i = 0; i < 4; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
  m.players.get("h0")!.wallet = "HOSTWALLET1111111111111111111111111111111111";
  const log: S2C[] = [];
  m.spectators.set("s1", (x) => log.push(x)); m.crowd.join("s1", "w:DONOR", (x) => log.push(x));
  await m.start("h0"); clearInterval((m as any).loop);
  const tick = (sec: number) => { for (let i = 0; i < Math.round(sec * 60); i++) (m as any).tick(1 / 60); };
  return { m, log, tick };
}
{
  const { m, log, tick } = await setup();
  tick(1);
  assert.ok(m.crowd.donateOpen());
  const cfg = log.filter((x) => x.t === "donateCfg").at(-1) as Extract<S2C, { t: "donateCfg" }>;
  assert.ok(cfg && cfg.hasHost && cfg.hostPct === 70, "khán giả nhận cấu hình donate");
  assert.ok(m.crowd.isPlayerWallet("HOSTWALLET1111111111111111111111111111111111"), "ví người chơi bị chặn");
  assert.ok(!m.crowd.isPlayerWallet("DONOR"));
  // Pháo hoa: +5 hype, broadcast donated với tin nhắn đã lọc
  const h0 = m.crowd.hype;
  m.crowd.applyDonation("s1", "DONORWALLET", "fireworks", "xin chào <b>cả nhà</b>\n" + "x".repeat(80), undefined, "sig1");
  assert.equal(m.crowd.hype, h0 + DONATE.packs.fireworks.hype);
  const d = log.filter((x) => x.t === "donated").at(-1) as Extract<S2C, { t: "donated" }>;
  assert.ok(d && d.msg && d.msg.length <= DONATE.msgMax && !/[<>]/.test(d.msg), "tin nhắn ≤40 ký tự, bỏ thẻ");
  const alert = log.find(x => x.t === "streamAlert" && x.event.eventId === "sig1");
  assert.ok(alert?.t === "streamAlert" && alert.event.platform === "solana" && alert.event.message === d.msg, "SOL receipt feeds the sanitized OBS alert pipeline");
  // Tắt hiển thị tên/tin: ẩn danh, không tin nhắn
  m.donate.showName = false; m.donate.showMsg = false;
  m.crowd.applyDonation("s1", "DONORWALLET", "fireworks", "bí mật", undefined, "sig2");
  const d2 = log.filter((x) => x.t === "donated").at(-1) as Extract<S2C, { t: "donated" }>;
  assert.equal(d2.who, "Ẩn danh"); assert.equal(d2.msg, undefined);
  const anonymousAlert = log.find(x => x.t === "streamAlert" && x.event.eventId === "sig2");
  assert.ok(anonymousAlert?.t === "streamAlert" && anonymousAlert.event.senderName === "Ẩn danh" && anonymousAlert.event.message === undefined);
  m.donate.showName = true; m.donate.showMsg = true;
  // The verified receipt arrives immediately and the Director schedules the selected effect.
  m.crowd.hype = 0;
  const pick = "ice_floor" as const;
  assert.equal(m.crowd.donateCheck("call", "DONORWALLET"), null, "sẵn sàng gọi sự kiện");
  m.crowd.applyDonation("s1", "DONORWALLET", "call", undefined, pick, "sig3");
  assert.ok(!m.activeEvents.has(pick));
  const directorNow = Date.now();
  m.crowd.director.tick({ now: directorNow, playing: true, remainingSec: 25, activeEvents: [] });
  assert.ok(!m.activeEvents.has(pick), "Verified SOL follows the same Safe Mode as other providers");
  m.crowd.director.tick({ now: directorNow, playing: true, remainingSec: 300, activeEvents: [] });
  assert.ok(m.activeEvents.has(pick), "call: Director activates the donor-selected effect");
  // Trong thời gian hồi chiêu: donateCheck từ chối trước khi người dùng ký giao dịch
  assert.ok(m.crowd.donateCheck("now", "DONORWALLET"), "đang hồi chiêu: chặn trước khi ký");
  // Hết hồi chiêu → Vòng Quay Combo (now): kích hoạt ngay 2 sự kiện cùng lúc
  m.time += DONATE.eventCdSec + 1;
  assert.equal(m.crowd.donateCheck("now", "DONORWALLET"), null, "hết hồi chiêu: sẵn sàng quay combo");
  const evBefore = m.activeEvents.size;
  m.crowd.applyDonation("s1", "DONORWALLET", "now", "combo!", undefined, "sig4");
  m.crowd.director.tick({ now: directorNow + 17_999, playing: true, remainingSec: 300, activeEvents: [...m.activeEvents.keys()] });
  assert.equal(m.activeEvents.size, evBefore, "SOL combo observes the shared cooldown");
  m.crowd.director.tick({ now: directorNow + 18_000, playing: true, remainingSec: 300, activeEvents: [...m.activeEvents.keys()] });
  assert.equal(log.filter(x => x.t === "donated" && x.sig === "sig4").length, 1, "Executing the queued effect must not resend the payment receipt");
  assert.ok(m.activeEvents.size >= evBefore + 2, "2 sự kiện mới đã được kích hoạt");
  // pause của host: donateOpen=false
  m.donate.paused = true; assert.ok(!m.crowd.donateOpen());
  console.log("✅ donate: xác nhận ngay, ẩn danh, hiệu ứng qua Director, Safe Mode, combo, hồi chiêu, tạm dừng");
}
// 4) Treo thưởng: đánh dấu đội dẫn, hạ gục nhận vương miện (chỉ thông báo, không xu)
{
  const { m, log, tick } = await setup(); tick(1);
  m.vaults[1].bank = 5;
  m.crowd.applyDonation("s1", "DONORWALLET", "bounty", undefined, undefined, "sig6");
  m.crowd.tickStream();
  const target = m.decorBounty?.pid;
  assert.ok(target && m.players.get(target)!.team === 1, "nhắm người của đội dẫn");
  const coins0 = m.vaults.map((v) => v.bank).join();
  const killer = [...m.players.values()].find((p) => p.team !== 1)!;
  m.daze(m.players.get(target!)!, killer);
  assert.equal(m.decorBounty, null, "đã nhận vương miện");
  assert.equal(m.vaults.map((v) => v.bank).join(), coins0, "không có xu thưởng");
  assert.ok(log.some((x) => x.t === "toast" && /vương miện/.test((x as { msg: string }).msg)));
  console.log("✅ donate: treo thưởng chỉ trang trí");
}
// 5) K9: sự kiện Donated on-chain → giải mã, kiểm, áp hiệu ứng; replay bị chặn; Blinks mô tả hành động
{
  const { Keypair, PublicKey, Transaction } = await import("@solana/web3.js");
  const { DISC, DONATE_PACK_ORDER, bytesToNonce, decodeDonated, donateIx, nonceToBytes } = await import("@bb/shared/src/bbvote.ts");
  const { matchIdBytes } = await import("@bb/shared/src/bbvote.ts");
  const { processDonation, blinkGet, blinkPost, findByIdBytes, decodeDonationLogs } = await import("../src/chain/donatechain.ts");
  const { issueNonce } = await import("../src/storage/paystore.ts");
  const { createHash } = await import("node:crypto");
  assert.deepEqual([...DISC.donate], [...createHash("sha256").update("global:donate").digest().subarray(0, 8)], "discriminator lệnh donate");
  assert.deepEqual([...DISC.Donated], [...createHash("sha256").update("event:Donated").digest().subarray(0, 8)], "discriminator sự kiện Donated");
  const treasury = Keypair.generate().publicKey, hostKp = Keypair.generate().publicKey, donor = Keypair.generate().publicKey;
  process.env.TREASURY_PUBKEY = treasury.toBase58();
  const { m, log, tick } = await setup(); tick(1);
  m.players.get("h0")!.wallet = hostKp.toBase58();
  m.spectators.set("s9", (x) => log.push(x));
  const matches = new Map([[m.code, m]]);
  const find = findByIdBytes(matches as never);
  const u64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
  const encode = (o: { pack: number; nonce: string; host: InstanceType<typeof PublicKey>; hostAmt: number; trAmt: number; tr?: InstanceType<typeof PublicKey> }) =>
    Buffer.concat([Buffer.from(DISC.Donated), Buffer.from(matchIdBytes(m.id)), donor.toBuffer(), Buffer.from([o.pack]), Buffer.from(nonceToBytes(o.nonce)), o.host.toBuffer(), (o.tr ?? treasury).toBuffer(), u64(o.hostAmt), u64(o.trAmt)]);
  const total = DONATE.packs.fireworks.lamports, sp = donateSplit(total, m.donate.pct, true);
  const n1 = issueNonce(donor.toBase58());
  const ev = decodeDonated(encode({ pack: 0, nonce: n1, host: hostKp, hostAmt: sp.host, trAmt: sp.treasury }))!;
  assert.ok(ev && ev.pack === "fireworks" && ev.nonce === n1 && ev.hostAmt === sp.host, "giải mã Donated");
  const h0 = m.crowd.hype;
  assert.equal(processDonation(ev, "sigA", find), null, "hợp lệ → áp dụng");
  assert.equal(m.crowd.hype, h0 + DONATE.packs.fireworks.hype);
  assert.ok(processDonation(ev, "sigA", find), "phát lại cùng nonce/chữ ký bị chặn");
  const n2 = issueNonce(donor.toBase58());
  const bad = (o: Parameters<typeof encode>[0], why: string) => assert.ok(processDonation(decodeDonated(encode(o))!, "sigB" + why, find), why);
  bad({ pack: 0, nonce: n2, host: hostKp, hostAmt: sp.host, trAmt: sp.treasury - 1 }, "tổng tiền thiếu");
  bad({ pack: 0, nonce: n2, host: Keypair.generate().publicKey, hostAmt: sp.host, trAmt: sp.treasury }, "sai ví host");
  bad({ pack: 0, nonce: n2, host: hostKp, hostAmt: sp.host, trAmt: sp.treasury, tr: Keypair.generate().publicKey }, "sai kho bạc");
  console.log("✅ donate on-chain: giải mã, kiểm tra, chống phát lại");
  process.env.BB_VOTE_PROGRAM_ID = "HEGTerpvuc4cmGgatfbHTjYFnrCPm9BQFGMEpCaxYLL1";
  const program = process.env.BB_VOTE_PROGRAM_ID, otherProgram = Keypair.generate().publicKey.toBase58();
  const dataLog = `Program data: ${encode({ pack: 0, nonce: n2, host: hostKp, hostAmt: sp.host, trAmt: sp.treasury }).toString("base64")}`;
  assert.equal(decodeDonationLogs([dataLog], program).length, 0, "A matching event discriminator alone is not proof of payment");
  assert.equal(decodeDonationLogs([`Program ${otherProgram} invoke [1]`, dataLog, `Program ${otherProgram} success`], program).length, 0, "Another program cannot forge a bb_vote receipt");
  assert.equal(decodeDonationLogs([`Program ${otherProgram} invoke [1]`, `Program ${program} invoke [2]`, dataLog, `Program ${program} success`, `Program ${otherProgram} success`], program).length, 1);
  assert.equal(decodeDonationLogs([`Program ${otherProgram} invoke [1]`, `Program ${program} invoke [2]`, dataLog, `Program ${program} failed: custom error`, `Program ${otherProgram} success`], program).length, 0, "A caught failed CPI must not be credited");
  assert.equal(decodeDonationLogs([`Program ${program} invoke [1]`, `Program ${otherProgram} invoke [2]`, dataLog, `Program ${otherProgram} success`, `Program ${program} success`], program).length, 0, "Nested untrusted CPI logs are not bb_vote events");
  const r = blinkGet("http://x", m.code, (c) => matches.get(c));
  assert.equal(r.code, 200);
  const acts = (r.body as { links: { actions: { href: string }[] } }).links.actions;
  assert.ok(acts.some((a) => a.href.includes("pack=fireworks")) && acts.some((a) => a.href.includes("pack=now&event=")), "Blinks có nút từng gói");
  assert.equal(blinkGet("http://x", "ZZZZZZ", (c) => matches.get(c)).code, 404);
  void DONATE_PACK_ORDER; void donateIx;
  console.log("✅ Blinks: mô tả hành động");
  m.crowd.applyDonation("s9", donor.toBase58(), "call", undefined, "ice_floor", "preflight-call");
  const originalFetch = globalThis.fetch;
  let rpcCalls = 0;
  globalThis.fetch = async () => { rpcCalls++; throw new Error("Preflight denial must occur before RPC or wallet transaction creation"); };
  try {
    const denied = await blinkPost(m.code, "now", null, null, donor.toBase58(), c => matches.get(c));
    assert.equal(denied.code, 400); assert.match(JSON.stringify(denied.body), /hồi chiêu/);
    m.time += DONATE.eventCdSec + 1; m.durationSec = m.time + 5;
    const ending = await blinkPost(m.code, "call", null, null, donor.toBase58(), c => matches.get(c));
    assert.equal(ending.code, 400); assert.match(JSON.stringify(ending.body), /sắp kết thúc/);
    assert.equal(rpcCalls, 0);
  } finally { globalThis.fetch = originalFetch; }

  const quoted = (await setup()).m;
  quoted.players.get("h0")!.wallet = "";
  const quotedMatches = new Map([[quoted.code, quoted]]);
  const findQuoted = (code: string) => quotedMatches.get(code);
  const queuedGift = (i: number) => ({ platform: "twitch", eventId: `burst-${i}`, senderName: "Fan", action: "bounty_leader", rawLabel: "Bits", valueUsdEst: 1 } as const);
  for (let i = 0; i < 10; i++) assert.ok(quoted.crowd.director.enqueue(queuedGift(i)));
  globalThis.fetch = async () => Response.json({ result: { value: { blockhash: PublicKey.default.toBase58() } } });
  try {
    const reply = await blinkPost(quoted.code, "call", "ice_floor", "paid", donor.toBase58(), findQuoted);
    assert.equal(reply.code, 200);
    const payment = Transaction.from(Buffer.from((reply.body as { transaction: string }).transaction, "base64"));
    const nonce = bytesToNonce(payment.instructions[0].data.subarray(25, 33));
    assert.ok(quoted.crowd.director.enqueue(queuedGift(10)), "Unreserved capacity remains available");
    assert.equal(quoted.crowd.director.enqueue(queuedGift(11)), false);
    quoted.donate.paused = true;
    const matched = findByIdBytes(quotedMatches);
    assert.equal(processDonation({ donor, nonce, pack: "call", matchId: matchIdBytes(quoted.id), host: PublicKey.default,
      treasury, hostAmt: 0, treasuryAmt: DONATE.packs.call.lamports }, "quoted-receipt", matched), null);
    const queue = quoted.crowd.director.snapshot().items;
    assert.equal(queue.length, 12);
    assert.equal(queue.at(-1)?.eventId, "quoted-receipt");
    assert.equal(queue.at(-1)?.message, "paid");
  } finally { globalThis.fetch = originalFetch; }
  console.log("✅ Blinks: verified receipt keeps its slot when streaming gifts fill the remaining queue");
}
process.exit(0);
