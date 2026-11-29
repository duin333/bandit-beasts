import { PublicKey } from "@solana/web3.js";
import { normalizeStreamerPolicy, type StreamerPolicy } from "@bb/shared";
import { defaultDb, openDb, tx } from "./kvdb.js";

export const REFERRAL_TTL_MS = 30 * 86_400_000;
export const MIN_WITHDRAW_LAMPORTS = 10_000_000;
type RevenueSource = "donate" | "market_affiliate" | "key_affiliate";
interface CreatorRow { wallet: string; code: string; policy_json: string }
export interface CreatorProfile { wallet: string; code: string; policy: StreamerPolicy }
export interface Withdrawal {
  id: string; wallet: string; amount_lamports: number;
  status: "reserved" | "prepared" | "submitted" | "confirmed" | "failed";
  signature: string | null; signed_tx: string | null; last_valid_block_height: number | null;
  error: string | null; created_at: number; updated_at: number;
}
const db = () => openDb(defaultDb());
const profile = (r: CreatorRow): CreatorProfile => ({ wallet: r.wallet, code: r.code, policy: normalizeStreamerPolicy(JSON.parse(r.policy_json)) });
function checkedAmount(n: number) { if (!Number.isSafeInteger(n) || n <= 0) throw new Error("Số tiền không hợp lệ"); return n; }
function checkedWallet(wallet: string) { try { if (new PublicKey(wallet).toBase58() === wallet) return; } catch { /* invalid */ } throw new Error("Ví không hợp lệ"); }
const validUserKey = (key: string) => /^f:[\w-]{8,64}$/.test(key) || /^w:[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(key);

export function getCreator(wallet: string): CreatorProfile | undefined {
  const row = db().prepare("SELECT wallet,code,policy_json FROM creator_profiles WHERE wallet=?").get(wallet) as unknown as CreatorRow | undefined;
  return row ? profile(row) : undefined;
}
export function registerCreator(wallet: string, input: string): CreatorProfile {
  checkedWallet(wallet); const code = String(input).trim().toUpperCase();
  if (!/^[A-Z0-9_]{3,16}$/.test(code)) throw new Error("Mã Creator cần 3–16 ký tự A-Z, 0-9 hoặc _");
  return tx(db(), () => {
    const existing = getCreator(wallet);
    if (existing) { if (existing.code !== code) throw new Error("Không thể đổi mã Creator đã đăng ký"); return existing; }
    if (db().prepare("SELECT 1 FROM creator_profiles WHERE code=?").get(code)) throw new Error("Mã Creator đã được dùng");
    db().prepare("INSERT INTO creator_profiles(wallet,code,policy_json,created_at) VALUES (?,?,?,?)").run(wallet, code, JSON.stringify(normalizeStreamerPolicy({})), Date.now());
    return getCreator(wallet)!;
  });
}
export function updateCreatorPolicy(wallet: string, patch: Partial<StreamerPolicy>): StreamerPolicy {
  return tx(db(), () => {
    const current = getCreator(wallet); if (!current) throw new Error("Chưa đăng ký Creator");
    const policy = normalizeStreamerPolicy({ ...current.policy, ...patch });
    db().prepare("UPDATE creator_profiles SET policy_json=? WHERE wallet=?").run(JSON.stringify(policy), wallet);
    return policy;
  });
}
export function bindReferral(userKey: string, inputCode: string, now = Date.now(), renew = true): boolean {
  if (!validUserKey(userKey)) return false;
  const code = String(inputCode).trim().toUpperCase();
  const creator = db().prepare("SELECT wallet FROM creator_profiles WHERE code=?").get(code) as { wallet: string } | undefined;
  if (!creator || userKey === `w:${creator.wallet}`) return false;
  if (!renew && db().prepare("SELECT 1 FROM referral_bindings WHERE user_key=? AND creator_code=? AND expires_at>?").get(userKey, code, now)) return true;
  db().prepare(`INSERT INTO referral_bindings(user_key,creator_code,bound_at,expires_at) VALUES (?,?,?,?)
    ON CONFLICT(user_key) DO UPDATE SET creator_code=excluded.creator_code,bound_at=excluded.bound_at,expires_at=excluded.expires_at`).run(userKey, code, now, now + REFERRAL_TTL_MS);
  return true;
}
export function getAffiliate(userKey: string, buyerWallet: string, now = Date.now()): { wallet: string; code: string } | undefined {
  const row = db().prepare(`SELECT p.wallet,p.code FROM referral_bindings r JOIN creator_profiles p ON p.code=r.creator_code
    WHERE r.user_key=? AND r.expires_at>? AND p.wallet<>?`).get(userKey, now, buyerWallet) as { wallet: string; code: string } | undefined;
  return row;
}
export function mergeReferral(fid: string, wallet: string, now = Date.now()) {
  const oldKey = `f:${fid}`, newKey = `w:${wallet}`;
  if (!validUserKey(oldKey)) return; checkedWallet(wallet);
  tx(db(), () => {
    const old = db().prepare("SELECT creator_code,bound_at,expires_at FROM referral_bindings WHERE user_key=? AND expires_at>?").get(oldKey, now) as { creator_code: string; bound_at: number; expires_at: number } | undefined;
    const current = db().prepare("SELECT bound_at FROM referral_bindings WHERE user_key=? AND expires_at>?").get(newKey, now) as { bound_at: number } | undefined;
    if (old && (!current || old.bound_at > current.bound_at) && getAffiliate(oldKey, wallet, now)) {
      db().prepare(`INSERT INTO referral_bindings(user_key,creator_code,bound_at,expires_at) VALUES (?,?,?,?)
        ON CONFLICT(user_key) DO UPDATE SET creator_code=excluded.creator_code,bound_at=excluded.bound_at,expires_at=excluded.expires_at`).run(newKey, old.creator_code, old.bound_at, old.expires_at);
    }
    db().prepare("DELETE FROM referral_bindings WHERE user_key=?").run(oldKey);
  });
}
export function creditRevenue(input: { creatorWallet: string; source: RevenueSource; amountLamports: number; refId: string; settledOnchain: boolean }): boolean {
  checkedAmount(input.amountLamports);
  if (!input.refId || input.refId.length > 200 || !["donate", "market_affiliate", "key_affiliate"].includes(input.source)) throw new Error("Tham chiếu doanh thu không hợp lệ");
  return tx(db(), () => {
    const existing = db().prepare("SELECT creator_wallet,source,amount_lamports,settled_onchain FROM creator_ledger WHERE ref_id=?").get(input.refId) as { creator_wallet: string; source: string; amount_lamports: number; settled_onchain: number } | undefined;
    if (existing) {
      if (existing.creator_wallet !== input.creatorWallet || existing.source !== input.source || existing.amount_lamports !== input.amountLamports || existing.settled_onchain !== Number(input.settledOnchain)) throw new Error("Tham chiếu doanh thu trùng nhưng nội dung khác");
      return false;
    }
    db().prepare("INSERT INTO creator_ledger(creator_wallet,source,amount_lamports,ref_id,settled_onchain,created_at) VALUES (?,?,?,?,?,?)").run(input.creatorWallet, input.source, input.amountLamports, input.refId, Number(input.settledOnchain), Date.now());
    return true;
  });
}
export function getCreatorData(wallet: string, now = Date.now()) {
  const p = getCreator(wallet); if (!p) return;
  const sums = db().prepare(`SELECT COALESCE(SUM(CASE WHEN settled_onchain=0 THEN amount_lamports ELSE 0 END),0) AS balanceLamports,
    COALESCE(SUM(CASE WHEN source='donate' THEN amount_lamports ELSE 0 END),0) AS totalDonateLamports,
    COALESCE(SUM(CASE WHEN source IN ('market_affiliate','key_affiliate') THEN amount_lamports ELSE 0 END),0) AS totalAffiliateLamports
    FROM creator_ledger WHERE creator_wallet=?`).get(wallet) as { balanceLamports: number; totalDonateLamports: number; totalAffiliateLamports: number };
  for (const n of Object.values(sums)) if (!Number.isSafeInteger(n)) throw new Error("Tổng số tiền vượt giới hạn an toàn");
  const refs = db().prepare("SELECT COUNT(*) AS n FROM referral_bindings WHERE creator_code=? AND expires_at>?").get(p.code, now) as { n: number };
  return { ...p, ...sums, activeReferrals: refs.n };
}
export function getWithdrawal(id: string) { return db().prepare("SELECT * FROM creator_withdrawals WHERE id=?").get(id) as unknown as Withdrawal | undefined; }
export function reserveWithdrawal(wallet: string, amount: number, id: string): Withdrawal {
  checkedAmount(amount); if (amount < MIN_WITHDRAW_LAMPORTS) throw new Error("Số tiền rút tối thiểu 0.01 SOL");
  if (!id || id.length > 160) throw new Error("Mã rút tiền không hợp lệ");
  return tx(db(), () => {
    const existing = getWithdrawal(id);
    if (existing) { if (existing.wallet !== wallet || existing.amount_lamports !== amount) throw new Error("Mã rút tiền trùng"); return existing; }
    const data = getCreatorData(wallet); if (!data || data.balanceLamports < amount) throw new Error("Số dư không đủ");
    const now = Date.now();
    db().prepare("INSERT INTO creator_withdrawals(id,wallet,amount_lamports,status,created_at,updated_at) VALUES (?,?,?,'reserved',?,?)").run(id, wallet, amount, now, now);
    db().prepare("INSERT INTO creator_ledger(creator_wallet,source,amount_lamports,ref_id,settled_onchain,created_at) VALUES (?,'withdraw',?,?,0,?)").run(wallet, -amount, `withdraw:${id}`, now);
    return getWithdrawal(id)!;
  });
}
export function prepareWithdrawal(id: string, signature: string, signedTx: string, lastValidBlockHeight: number) {
  tx(db(), () => {
    const row = getWithdrawal(id); if (!row) throw new Error("Không tìm thấy khoản rút");
    if (row.status !== "reserved") {
      if (row.signature === signature && row.signed_tx === signedTx && row.last_valid_block_height === lastValidBlockHeight) return;
      throw new Error("Khoản rút đã được chuẩn bị");
    }
    if (!signature || !signedTx || !Number.isSafeInteger(lastValidBlockHeight) || lastValidBlockHeight <= 0) throw new Error("Giao dịch rút không hợp lệ");
    db().prepare("UPDATE creator_withdrawals SET status='prepared',signature=?,signed_tx=?,last_valid_block_height=?,updated_at=? WHERE id=?").run(signature, signedTx, lastValidBlockHeight, Date.now(), id);
  });
}
export function markWithdrawalSubmitted(id: string) { db().prepare("UPDATE creator_withdrawals SET status='submitted',updated_at=? WHERE id=? AND status='prepared'").run(Date.now(), id); }
export function confirmWithdrawal(id: string) { db().prepare("UPDATE creator_withdrawals SET status='confirmed',error=NULL,updated_at=? WHERE id=? AND status IN ('prepared','submitted')").run(Date.now(), id); }
/** Only a pre-send failure, or a verified failed/expired transaction, can release the reserve. */
export function failWithdrawal(id: string, reason: string, verifiedFailure = false) {
  tx(db(), () => {
    const row = getWithdrawal(id); if (!row || row.status === "failed") return;
    if (row.status === "confirmed" || (row.status !== "reserved" && !verifiedFailure)) throw new Error("Cần xác minh giao dịch trước khi hoàn số dư");
    db().prepare("UPDATE creator_withdrawals SET status='failed',error=?,updated_at=? WHERE id=?").run(reason.slice(0, 200), Date.now(), id);
    db().prepare("INSERT INTO creator_ledger(creator_wallet,source,amount_lamports,ref_id,settled_onchain,created_at) VALUES (?,'withdraw_refund',?,?,0,?)").run(row.wallet, row.amount_lamports, `withdraw-refund:${id}`, Date.now());
  });
}
