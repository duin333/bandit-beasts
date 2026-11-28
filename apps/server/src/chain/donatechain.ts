// K9: donate on-chain. Chương trình bb_vote.donate chia tiền (host / kho bạc) và phát sự kiện `Donated`;
// server nghe log (logsSubscribe) thay vì thăm dò RPC, kiểm sự kiện rồi áp hiệu ứng. Kèm Solana Actions (Blinks) để ký ngay trong feed.
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { DONATE, EVENTS, donateSplit, isDonatePack, type DonatePack, type EventId } from "@bb/shared";
import { DONATE_PACK_ORDER, decodeDonated, donateIx, matchIdBytes, type DonatedEvent } from "@bb/shared/src/bbvote.ts";
import { consume, issueNonce, release } from "../storage/paystore.js";
import { RPC_URL, rpc } from "./solana.js";
import type { Match } from "../game/match.js";

/** Ý định đi kèm giao dịch (tin nhắn + sự kiện chọn + kết nối khán giả): đăng ký theo nonce trước khi ký */
interface Intent { id: string; msg?: string; event?: EventId; wallet: string; exp: number }
const intents = new Map<string, Intent>();
export function registerIntent(nonce: string, i: Omit<Intent, "exp">) {
  const now = Date.now();
  for (const [k, v] of intents) if (v.exp < now) intents.delete(k);
  if (intents.size > 5000) intents.clear();
  intents.set(nonce, { ...i, exp: now + 15 * 60_000 });
}

const programId = () => (process.env.BB_VOTE_PROGRAM_ID ? new PublicKey(process.env.BB_VOTE_PROGRAM_ID) : null);
const sameId = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Kiểm sự kiện Donated rồi áp hiệu ứng. Trả chuỗi lý do nếu bị từ chối, null nếu đã áp dụng */
export function processDonation(ev: DonatedEvent, sig: string, findMatch: (idBytes: Uint8Array) => Match | undefined): string | null {
  const mm = findMatch(ev.matchId);
  if (!mm) return "không tìm thấy trận";
  const treasury = process.env.TREASURY_PUBKEY;
  if (!treasury || ev.treasury.toBase58() !== treasury) return "sai kho bạc";
  if (!mm.crowd.donateOpen()) return "phòng không nhận donate";
  const donor = ev.donor.toBase58();
  if (mm.crowd.isPlayerWallet(donor)) return "ví đang chơi";
  const total = DONATE.packs[ev.pack].lamports;
  if (ev.hostAmt + ev.treasuryAmt !== total) return "sai tổng tiền";
  const hw = mm.hostWallet();
  const exp = donateSplit(total, mm.donate.pct, !!hw && hw !== donor);
  if (ev.treasuryAmt < exp.treasury) return "kho bạc nhận thiếu";
  if (ev.hostAmt > 0 && ev.host.toBase58() !== hw) return "sai ví host";
  if (!consume(donor, ev.nonce, sig)) return "nonce/chữ ký đã dùng hoặc không hợp lệ";
  const it = intents.get(ev.nonce);
  intents.delete(ev.nonce);
  mm.crowd.applyDonation(it && it.wallet === donor ? it.id : "", donor, ev.pack, it?.msg, it?.event, sig);
  return null;
}

/** Nghe log chương trình; gọi khi đặt BB_VOTE_PROGRAM_ID. Trả hàm dừng. */
export function startDonateWatch(findMatch: (idBytes: Uint8Array) => Match | undefined): (() => void) | null {
  const pid = programId();
  if (!pid) return null;
  const conn = new Connection(RPC_URL, "confirmed");
  const sub = conn.onLogs(pid, ({ signature, err, logs }) => {
    if (err) return;
    for (const l of logs) {
      const m = /^Program data: (.+)$/.exec(l);
      if (!m) continue;
      const ev = decodeDonated(Buffer.from(m[1], "base64"));
      if (!ev) continue;
      const why = processDonation(ev, signature, findMatch);
      console.log(`[donate] ${signature.slice(0, 10)} ${ev.pack} ${why ? "từ chối: " + why : "OK"}`);
    }
  }, "confirmed");
  return () => void conn.removeOnLogsListener(sub).catch(() => {});
}
export const findByIdBytes = (matches: Map<string, Match>) => (b: Uint8Array) => { for (const m of matches.values()) if (sameId(matchIdBytes(m.id), b)) return m; return undefined; };

/** Xác minh dự phòng giao dịch Anchor `bb_vote.donate` qua getTransaction nếu WebSocket onLogs của Devnet bị rớt */
export async function verifyOnchainDonationTx(signature: string, findMatch: (idBytes: Uint8Array) => Match | undefined): Promise<string | null> {
  for (let i = 0; i < 10; i++) {
    try {
      const tx = await rpc<{ meta?: { err: unknown; logMessages?: string[] } | null } | null>("getTransaction", [
        signature,
        { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 },
      ]);
      if (tx) {
        if (tx.meta?.err) return "giao dịch thất bại trên chain";
        for (const l of tx.meta?.logMessages ?? []) {
          const m = /^Program data: (.+)$/.exec(l);
          if (!m) continue;
          const ev = decodeDonated(Buffer.from(m[1], "base64"));
          if (!ev) continue;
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
  if (mm.crowd.isPlayerWallet(w)) return { code: 400, body: { message: "Ví này đang chơi trong phòng nên không donate được" } };
  const ev = event && event in EVENTS ? (event as EventId) : undefined;
  const hw = mm.hostWallet(), hasHost = !!hw && hw !== w;
  const nonce = issueNonce(w);
  registerIntent(nonce, { id: "", msg: msg ? msg.slice(0, DONATE.msgMax) : undefined, event: ev, wallet: w });
  const { blockhash } = (await rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }])).value;
  const tx = new Transaction().add(donateIx(pid, donor, new PublicKey(treasury), hasHost ? new PublicKey(hw!) : null, mm.id, pack, nonce, mm.donate.pct));
  tx.feePayer = donor; tx.recentBlockhash = blockhash;
  return { code: 200, body: { type: "transaction", transaction: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"), message: `Donate ${DONATE.packs[pack].name} cho trận ${mm.code}` } };
}
export { release, DONATE_PACK_ORDER };
