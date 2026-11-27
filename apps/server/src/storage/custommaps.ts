// Thư viện bản đồ cộng đồng (V4 §3.10): lưu map đã được dùng trong trận, ai chơi cũng bấm 👍; map nhiều 👍 lên đầu danh sách công khai.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { customMapId, validateCustomSpec, type CustomMapSpec } from "@bb/shared";

const FILE = process.env.CUSTOMMAP_FILE ?? resolve(import.meta.dirname, "../data/custommaps.json");
interface Entry { id: string; spec: CustomMapSpec; author: string; at: number; likes: string[] }
const data: Record<string, Entry> = {};
try { if (existsSync(FILE)) for (const e of JSON.parse(readFileSync(FILE, "utf8")) as Entry[]) { const v = validateCustomSpec(e.spec); if (v.ok) data[customMapId(v.spec)] = { ...e, id: customMapId(v.spec), spec: v.spec }; } } catch (e) { console.warn("[custommaps] không đọc được", (e as Error).message); }
const MAX = 200;
let timer: ReturnType<typeof setTimeout> | null = null;
const saveSoon = () => {
  if (timer) return;
  timer = setTimeout(() => { timer = null; try { mkdirSync(dirname(FILE), { recursive: true }); const tmp = FILE + ".tmp"; writeFileSync(tmp, JSON.stringify(Object.values(data))); renameSync(tmp, FILE); } catch (e) { console.warn("[custommaps] ghi lỗi:", (e as Error).message); } }, 500);
  timer.unref?.();
};
/** Lưu map vừa được dùng (đã kiểm hợp lệ). Trùng nội dung thì giữ bản cũ (và 👍 đã có). */
export function saveCommunityMap(spec: CustomMapSpec, author: string) {
  const id = customMapId(spec);
  if (data[id]) return id;
  const all = Object.values(data);
  if (all.length >= MAX) { // đầy: bỏ map ít 👍 nhất, cũ nhất
    all.sort((a, b) => a.likes.length - b.likes.length || a.at - b.at);
    delete data[all[0].id];
  }
  data[id] = { id, spec, author: author.slice(0, 16), at: Date.now(), likes: [] };
  saveSoon();
  return id;
}
/** 👍 một map; mỗi người (ví hoặc IP) một lần. Trả số 👍 mới hoặc -1 nếu không có map / đã bấm. */
export function likeCommunityMap(id: string, voter: string): number {
  const e = data[id];
  if (!e || !voter || e.likes.includes(voter)) return -1;
  e.likes.push(voter); saveSoon();
  return e.likes.length;
}
export const topCommunityMaps = (n = 20) => Object.values(data).sort((a, b) => b.likes.length - a.likes.length || b.at - a.at).slice(0, n).map((e) => ({ id: e.id, name: e.spec.name, author: e.author, likes: e.likes.length, spec: e.spec }));
export const getCommunityMap = (id: string) => data[id]?.spec;
export function flushCommunityMaps() { if (timer) { clearTimeout(timer); timer = null; try { mkdirSync(dirname(FILE), { recursive: true }); writeFileSync(FILE, JSON.stringify(Object.values(data))); } catch { /* bỏ qua */ } } }
