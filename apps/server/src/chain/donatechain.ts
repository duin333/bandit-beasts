// K9: donate on-chain. Chương trình bb_vote.donate chia tiền (host / kho bạc) và phát sự kiện `Donated`;
// server nghe log (logsSubscribe) thay vì thăm dò RPC, kiểm sự kiện rồi áp hiệu ứng. Kèm Solana Actions (Blinks) để ký ngay trong feed.
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { DONATE, EVENTS, donateSplit, isDonatePack, type DonatePack, type EventId } from "@bb/shared";
import { DONATE_PACK_ORDER, decodeDonated, donateIx, matchIdBytes, type DonatedEvent } from "@bb/shared/src/bbvote.ts";
import { consume, issueNonce, NONCE_TTL_MS, release } from "../storage/paystore.js";
import { RPC_URL, rpc } from "./solana.js";
import type { Match } from "../game/match.js";

/** Ý định đi kèm giao dịch (tin nhắn + sự kiện chọn + kết nối khán giả): đăng ký theo nonce trước khi ký */
interface Intent { id: string; msg?: string; event?: EventId; wallet: string; matchId: string; pack: DonatePack; exp: number; reserved?: boolean }
const intents = new Map<string, Intent>();
export function registerIntent(nonce: string, i: Omit<Intent, "exp">) {
  const now = Date.now();
  for (const [k, v] of intents) if (v.exp < now) intents.delete(k);
  if (intents.size >= 5000 || intents.has(nonce)) return false;
  intents.set(nonce, { ...i, exp: now + NONCE_TTL_MS });
  return true;
}

export function donationIntent(nonce: string, wallet: string, match: Match, pack: DonatePack) {
  const intent = intents.get(nonce);
  if (intent?.wallet === wallet && intent.matchId === match.id && intent.pack === pack && intent.exp > Date.now()) return intent;
}

export function quoteDonation(match: Match, pack: DonatePack, wallet: string, detail: Pick<Intent, "id" | "msg" | "event">, publicQuote = false) {
  const denied = match.crowd.donateCheck(pack, wallet);
  if (denied) return { denied };
  const nonce = issueNonce(wallet, (n, expiry) => {
    if (!match.crowd.director.reserveDonation(n, expiry, Date.now(), wallet, publicQuote)) return false;
    if (registerIntent(n, { ...detail, wallet, matchId: match.id, pack, reserved: true })) return true;
    match.crowd.director.releaseDonation(n);
    return false;
  });
  if (!nonce) return { denied: "Chưa có chỗ cho giao dịch donate mới" };
  return { nonce };
}

export function forgetDonationIntent(nonce: string) { intents.delete(nonce); }

const programId = () => (process.env.BB_VOTE_PROGRAM_ID ? new PublicKey(process.env.BB_VOTE_PROGRAM_ID) : null);
const sameId = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Runtime invocation frames authenticate the emitter; event bytes alone can be forged by any program. */
export function decodeDonationLogs(logs: readonly string[], expectedProgram: string): DonatedEvent[] {
  const stack: { program: string; events: DonatedEvent[] }[] = [], result: DonatedEvent[] = [];
  for (const line of logs) {
    const invoke = /^Program (\S+) invoke \[(\d+)\]$/.exec(line);
    if (invoke) {
      if (Number(invoke[2]) !== stack.length + 1) { stack.length = 0; continue; }
      stack.push({ program: invoke[1], events: [] }); continue;
    }
    const end = /^Program (\S+) (success|failed:.*)$/.exec(line);
    if (end) {
      const frame = stack.pop();
      if (!frame || frame.program !== end[1]) { stack.length = 0; continue; }
      if (end[2] === "success") (stack.at(-1)?.events ?? result).push(...frame.events);
      continue;
    }
    const data = /^Program data: ([A-Za-z0-9+/=]+)$/.exec(line);
    if (data && stack.at(-1)?.program === expectedProgram) {
      try { const event = decodeDonated(Buffer.from(data[1], "base64")); if (event) stack.at(-1)!.events.push(event); } catch { /* malformed event */ }
    }
  }
  return result;
}

/** Kiểm sự kiện Donated rồi áp hiệu ứng. Trả chuỗi lý do nếu bị từ chối, null nếu đã áp dụng */
export function processDonation(ev: DonatedEvent, sig: string, findMatch: (idBytes: Uint8Array) => Match | undefined): string | null {
  const mm = findMatch(ev.matchId);
  if (!mm) return "không tìm thấy trận";
  const treasury = process.env.TREASURY_PUBKEY;
  if (!treasury || ev.treasury.toBase58() !== treasury) return "sai kho bạc";
  const donor = ev.donor.toBase58();
  const intent = donationIntent(ev.nonce, donor, mm, ev.pack);
  if (!intent?.reserved && !mm.crowd.donateOpen()) return "phòng không nhận donate";
  if (mm.crowd.isPlayerWallet(donor)) return "ví đang chơi";
  const total = DONATE.packs[ev.pack].lamports;
  if (ev.hostAmt + ev.treasuryAmt !== total) return "sai tổng tiền";
  const hw = mm.hostWallet();
  const exp = donateSplit(total, mm.donate.pct, !!hw && hw !== donor);
  if (ev.treasuryAmt < exp.treasury) return "kho bạc nhận thiếu";
  if (ev.hostAmt > 0 && ev.host.toBase58() !== hw) return "sai ví host";
  if (!consume(donor, ev.nonce, sig)) return "nonce/chữ ký đã dùng hoặc không hợp lệ";
  forgetDonationIntent(ev.nonce);
  mm.crowd.applyDonation(intent?.id ?? "", donor, ev.pack, intent?.msg, intent?.event, sig, intent?.reserved ? ev.nonce : undefined);
  return null;
}

/** Nghe log chương trình; gọi khi đặt BB_VOTE_PROGRAM_ID. Trả hàm dừng. */
export function startDonateWatch(findMatch: (idBytes: Uint8Array) => Match | undefined): (() => void) | null {
  const pid = programId();
  if (!pid) return null;
  const conn = new Connection(RPC_URL, "confirmed");
  const sub = conn.onLogs(pid, ({ signature, err, logs }) => {
    if (err) return;
    for (const ev of decodeDonationLogs(logs, pid.toBase58())) {
      const why = processDonation(ev, signature, findMatch);
      console.log(`[donate] ${signature.slice(0, 10)} ${ev.pack} ${why ? "từ chối: " + why : "OK"}`);
    }
  }, "confirmed");
  return () => void conn.removeOnLogsListener(sub).catch(() => {});
}
export const findByIdBytes = (matches: Map<string, Match>) => (b: Uint8Array) => { for (const m of matches.values()) if (sameId(matchIdBytes(m.id), b)) return m; return undefined; };

/** Xác minh dự phòng giao dịch Anchor `bb_vote.donate` qua getTransaction nếu WebSocket onLogs của Devnet bị rớt */
export async function verifyOnchainDonationTx(signature: string, findMatch: (idBytes: Uint8Array) => Match | undefined): Promise<string | null> {
  const pid = programId(); if (!pid) return "Donate on-chain chưa bật";
  for (let i = 0; i < 10; i++) {
    try {
      const tx = await rpc<{ meta?: { err: unknown; logMessages?: string[] } | null } | null>("getTransaction", [
        signature,
        { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
      ]);
      if (tx) {
        if (tx.meta?.err) return "giao dịch thất bại trên chain";
        for (const ev of decodeDonationLogs(tx.meta?.logMessages ?? [], pid.toBase58())) {
          return processDonation(ev, signature, findMatch);
        }
        return "không thấy sự kiện Donated trong giao dịch";
      }
    } catch (e) {
      console.warn("[donate] fallback rpc error", e);
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  return "chờ xác nhận giao dịch quá lâu";
}

// ---------- Solana Actions / Blinks ----------
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding", "x-action-version": "2.1.3" };
export const actionsCors = CORS;
type Reply = { code: number; body: unknown };

/** GET /api/actions/donate?code=ABC: mô tả hành động + danh sách nút (mỗi gói; sự kiện chọn được gắn vào link) */
export function blinkGet(origin: string, code: string, find: (c: string) => Match | undefined): Reply {
  const mm = find(code.toUpperCase());
  if (!mm) return { code: 404, body: { message: "Không tìm thấy phòng" } };
  if (!programId()) return { code: 501, body: { message: "Donate on-chain chưa bật trên server này" } };
  const base = `${origin}/api/actions/donate?code=${mm.code}`;
  const actions: { type: string; label: string; href: string; parameters?: unknown[] }[] = [];
  const msgParam = [{ name: "msg", label: "Tin nhắn (tối đa 40 ký tự)", required: false }];
  for (const pack of Object.keys(DONATE.packs) as DonatePack[]) {
    const def = DONATE.packs[pack], price = `${def.lamports / 1e9} SOL`;
    if (pack === "fireworks" || pack === "bounty") actions.push({ type: "transaction", label: `${def.name} ${price}`, href: `${base}&pack=${pack}&msg={msg}`, parameters: msgParam });
    else for (const e of (pack === "call" ? mm.eventOptions() : mm.map.allowedEvents).slice(0, 4)) actions.push({ type: "transaction", label: `${def.name}: ${EVENTS[e].name} ${price}`, href: `${base}&pack=${pack}&event=${e}&msg={msg}`, parameters: msgParam });
  }
  return { code: 200, body: { type: "action", icon: `${origin}/icon.svg`, title: `Bandit Beasts — trận ${mm.code}`, description: "Donate để làm trận vui hơn: pháo hoa, gọi sự kiện, treo thưởng. Không mua được lợi thế cho đội nào (devnet).", label: "Donate", links: { actions } } };
}

/** POST /api/actions/donate?code=&pack=&event=&msg= body {account}: trả giao dịch chưa ký cho ví ký */
export async function blinkPost(code: string, pack: string, event: string | null, msg: string | null, account: string, find: (c: string) => Match | undefined): Promise<Reply> {
  const mm = find(code.toUpperCase()), pid = programId(), treasury = process.env.TREASURY_PUBKEY;
  if (!mm || !pid || !treasury) return { code: 400, body: { message: "Phòng hoặc cấu hình donate không hợp lệ" } };
  if (!isDonatePack(pack)) return { code: 400, body: { message: "Gói không hợp lệ" } };
  if (!mm.crowd.donateOpen()) return { code: 400, body: { message: "Phòng đang không nhận donate" } };
  let donor: PublicKey;
  try { donor = new PublicKey(account); } catch { return { code: 400, body: { message: "Ví không hợp lệ" } }; }
  const w = donor.toBase58();
  const denied = mm.crowd.donateCheck(pack, w);
  if (denied) return { code: 400, body: { message: denied } };
  const ev = event && Object.hasOwn(EVENTS, event) ? (event as EventId) : undefined;
  const hw = mm.hostWallet(), hasHost = !!hw && hw !== w;
  const { blockhash } = (await rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }])).value;
  if (find(mm.code) !== mm) return { code: 400, body: { message: "Trận đã thay đổi" } };
  const quote = quoteDonation(mm, pack, w, { id: "", msg: msg?.slice(0, DONATE.msgMax), event: ev }, true);
  if (!quote.nonce) return { code: 400, body: { message: quote.denied } };
  try {
    const tx = new Transaction().add(donateIx(pid, donor, new PublicKey(treasury), hasHost ? new PublicKey(hw!) : null, mm.id, pack, quote.nonce, mm.donate.pct));
    tx.feePayer = donor; tx.recentBlockhash = blockhash;
    return { code: 200, body: { type: "transaction", transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"), message: `Donate ${DONATE.packs[pack].name} cho trận ${mm.code}` } };
  } catch (error) {
    forgetDonationIntent(quote.nonce); mm.crowd.director.releaseDonation(quote.nonce);
    throw error;
  }
}
export { release, DONATE_PACK_ORDER };
