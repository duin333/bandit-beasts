// Mỹ phẩm đang trang bị (khung tên, hiệu ứng, bộ emote nhanh) — lưu localStorage, dùng chung giữa Cửa hàng, phòng chờ và trận.
import { EMOTES, EMOTE_EXTRA, FRAMES, FX, emoteFrames, STAT_LABEL, cosUnlock, isFrame, isFx, type CosKind, type EmoteId, type FrameId, type FxId, type FxSlot, resolveFxSlots, type StatId, type Unlock } from "@bb/shared";

const K = { frame: "bb.frame", fx: "bb.fx", fxSlots: "bb.fxSlots", emotes: "bb.emotes" };
const read = <T>(k: string, ok: (v: unknown) => boolean): T | undefined => { try { const v = localStorage.getItem(k); return v && ok(v) ? (v as T) : undefined; } catch { return undefined; } };
// ---- tiến trình nhiệm vụ + vật phẩm đã mua (lưu trên máy; vật phẩm trả phí chỉ được ghi sau khi server xác minh giao dịch) ----
const jr = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
export const stats: Record<StatId, number> = { matches: 0, wins: 0, sold: 0, emotes: 0, challenges: 0, level: 1, animals: 5, ...jr<Partial<Record<StatId, number>>>("bb.stats", {}) };
const owned = new Set<string>(jr<string[]>("bb.cosOwned", []));
/** Ví đã liên kết: lấy số liệu server ghi (bền, đổi máy vẫn có) hợp nhất với số cục bộ theo max */
export function mergeServerStats(s: Partial<Record<StatId, number>>) { for (const k of Object.keys(stats) as StatId[]) stats[k] = Math.max(stats[k], s[k] ?? 0); try { localStorage.setItem("bb.stats", JSON.stringify(stats)); } catch { /* riêng tư */ } dispatchEvent(new CustomEvent("bb:loadout")); }
export function addStat(k: StatId, n = 1) { stats[k] = (stats[k] ?? 0) + n; try { localStorage.setItem("bb.stats", JSON.stringify(stats)); } catch { /* riêng tư */ } dispatchEvent(new CustomEvent("bb:loadout")); }
export function setStat(k: StatId, v: number) { stats[k] = v; try { localStorage.setItem("bb.stats", JSON.stringify(stats)); } catch { /* riêng tư */ } dispatchEvent(new CustomEvent("bb:loadout")); }
export function grantOwned(kind: CosKind, id: string) { owned.add(`${kind}:${id}`); try { localStorage.setItem("bb.cosOwned", JSON.stringify([...owned])); } catch { /* riêng tư */ } dispatchEvent(new CustomEvent("bb:loadout")); }
/** Chế độ ?admin test: mở khóa toàn bộ Khung, Hiệu ứng, Emote & chỉ số nhiệm vụ */
export function grantAdminCosmetics() {
  for (const id of Object.keys(FRAMES)) owned.add(`frame:${id}`);
  for (const id of Object.keys(FX)) owned.add(`fx:${id}`);
  for (const id of EMOTE_EXTRA) owned.add(`emote:${id}`);
  for (const k of ["matches", "wins", "sold", "emotes", "challenges"] as const) stats[k] = Math.max(stats[k], 500);
  try {
    localStorage.setItem("bb.cosOwned", JSON.stringify([...owned]));
    localStorage.setItem("bb.stats", JSON.stringify(stats));
  } catch { /* riêng tư */ }
  dispatchEvent(new CustomEvent("bb:loadout"));
}
export function isUnlocked(kind: CosKind, id: string): boolean {
  const u = cosUnlock(kind, id); if (!u) return kind === "emote" && (EMOTES as readonly string[]).includes(id);
  return u.kind === "free" || (u.kind === "quest" ? stats[u.stat] >= u.n : owned.has(`${kind}:${id}`));
}
/** Chữ mô tả điều kiện + tiến độ ("Thắng 3 trận (1/3)" hoặc "0.05 SOL") */
export function unlockText(kind: CosKind, id: string): string {
  const u: Unlock | undefined = cosUnlock(kind, id); if (!u || u.kind === "free") return "Có sẵn";
  if (isUnlocked(kind, id)) return u.kind === "sol" ? "Đã mua" : "Đã mở";
  return u.kind === "quest" ? `${STAT_LABEL[u.stat].replace("{n}", String(u.n))} · ${Math.min(stats[u.stat], u.n)}/${u.n}` : `${u.lamports / 1e9} SOL`;
}
export const loadout = {
  frame: read<FrameId>(K.frame, isFrame),
  fxSlots: (() => {
    const resolved = resolveFxSlots(jr(K.fxSlots, undefined), read<FxId>(K.fx, isFx), id => isUnlocked("fx", id));
    const first = (Object.entries(resolved) as [FxSlot, FxId][])[0];
    return first ? ({ [first[0]]: first[1] } as Partial<Record<FxSlot, FxId>>) : ({} as Partial<Record<FxSlot, FxId>>);
  })(),
  emotes: (() => { try { const a = JSON.parse(localStorage.getItem(K.emotes) ?? "null"); if (Array.isArray(a)) return (a as string[]).filter((x) => (EMOTES as readonly string[]).includes(x) || (EMOTE_EXTRA as readonly string[]).includes(x)).slice(0, 10) as EmoteId[]; } catch { /* mặc định */ } return [...EMOTES] as EmoteId[]; })(),
};
if (loadout.frame && !isUnlocked("frame", loadout.frame)) loadout.frame = undefined;
const emit = () => dispatchEvent(new CustomEvent("bb:loadout"));
export function setFrame(f: FrameId | undefined) { if (f && !isUnlocked("frame", f)) return; loadout.frame = f; try { f ? localStorage.setItem(K.frame, f) : localStorage.removeItem(K.frame); } catch { /* riêng tư */ } emit(); }
export function setFx(slot: FxSlot, id?: FxId) {
  if (id && (FX[id].slot !== slot || !isUnlocked("fx", id))) return;
  // Chỉ cho phép trang bị 1 hiệu ứng duy nhất trong 3 nhóm (Tay & thân / Dấu chân / Đầu)
  for (const k of Object.keys(loadout.fxSlots) as FxSlot[]) delete loadout.fxSlots[k];
  if (id) loadout.fxSlots[slot] = id;
  try {
    localStorage.setItem(K.fxSlots, JSON.stringify(loadout.fxSlots));
    localStorage.removeItem(K.fx);
  } catch { /* riêng tư */ }
  emit();
}
export function toggleEmote(id: EmoteId): boolean {
  const i = loadout.emotes.indexOf(id);
  if (i >= 0) { if (loadout.emotes.length <= 1) return false; loadout.emotes.splice(i, 1); }
  else { if (loadout.emotes.length >= 10 || !isUnlocked("emote", id)) return false; loadout.emotes.push(id); }
  try { localStorage.setItem(K.emotes, JSON.stringify(loadout.emotes)); } catch { /* riêng tư */ }
  emit(); return true;
}
/** Emote nào có file PNG thật (10 gốc luôn có; emote mở rộng chỉ mở khi file tồn tại) */
export const emoteAvail = new Set<string>(EMOTES);
export function probeEmotes(): Promise<void> {
  return Promise.all(EMOTE_EXTRA.map((id) => new Promise<void>((res) => { const im = new Image(); im.onload = () => { emoteAvail.add(id); res(); }; im.onerror = () => res(); im.src = `/assets/emotes/${emoteFrames(id)[0]}.png`; }))).then(() => { emit(); });
}
