// Bảng "Bản đồ tự tạo" trong phòng chờ (V4 §3.10): mẫu / nhập-xuất JSON / xem trước từ trên xuống / thư viện cộng đồng.
import { icon } from "../icons";
import { tr } from "../../i18n/i18n";
import { buildCustomMap, customTemplate, sym4, validateCustomSpec, type CustomMapSpec, type MapDef } from "@bb/shared";

type Send = (m: { t: "setRoom"; patch: { customMap: CustomMapSpec | null } }) => void;
const COLORS: Record<string, string> = { platform: "#7fb2ff", wall: "#9a7b5a", block: "#c98f6b", crate: "#d9a441", stair: "#a0a8b8", dock: "#3a4358", island: "#4e6b3a", floor: "#3a4358" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function preview(cv: HTMLCanvasElement, def: MapDef, sel?: { x: number; z: number; w: number; d: number } | null) {
  const g = cv.getContext("2d")!, S = cv.width, k = S / (def.half * 2);
  g.clearRect(0, 0, S, S); g.fillStyle = "#0e1424"; g.fillRect(0, 0, S, S);
  const X = (x: number) => S / 2 + x * k, Z = (z: number) => S / 2 + z * k;
  for (const b of [...def.boxes].sort((a, c) => a.pos[1] + a.size[1] / 2 - (c.pos[1] + c.size[1] / 2))) {
    if (b.kind === "wall" && b.size[1] > 4 && (Math.abs(b.pos[0]) > def.half - 2 || Math.abs(b.pos[2]) > def.half - 2)) continue; // viền rào ngoài
    g.fillStyle = b.c ?? COLORS[b.kind] ?? "#888"; g.globalAlpha = b.kind === "dock" || b.kind === "island" || b.kind === "floor" ? 0.9 : 0.95;
    g.fillRect(X(b.pos[0] - b.size[0] / 2), Z(b.pos[2] - b.size[2] / 2), b.size[0] * k, b.size[2] * k);
  }
  g.globalAlpha = 1;
  const team = ["#ff5a5f", "#4cc3ff", "#ffd23f", "#3ddc84"];
  def.vaults.forEach((p, i) => { g.fillStyle = team[i]; g.beginPath(); g.arc(X(p[0]), Z(p[2]), 5, 0, 7); g.fill(); });
  g.fillStyle = "#fff"; for (const p of def.coinSpawns) g.fillRect(X(p[0]) - 1, Z(p[2]) - 1, 3, 3);
  if (sel) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeRect(X(sel.x - sel.w / 2), Z(sel.z - sel.d / 2), sel.w * k, sel.d * k); g.setLineDash([]); }
}

const q0 = (h: HTMLElement, a: string) => h.querySelector<HTMLButtonElement>(`[data-a="${a}"]`)!;
export function mountCustomMapPanel(host: HTMLElement, opts: { send: Send; isHost: () => boolean; fetchTop: () => Promise<{ id: string; name: string; author: string; likes: number; spec: CustomMapSpec }[]> }) {
  host.innerHTML = `<button data-a="open" class="cmopen">${icon("map", 18)}<span>${tr("Bản đồ tự tạo")}</span></button>
    <div class="modal cmodal hidden"><div class="modal-box cmbox">
      <header class="cmhead"><h3>${tr("Bản đồ tự tạo")}</h3><button data-a="close" class="sq" aria-label="${tr("Đóng")}">${icon("x", 16)}</button></header>
      <p class="small">${tr("Vẽ một phần tư bản đồ, game tự nhân thành bốn góc đối xứng cho bốn đội. Chỉ dùng khối màu, không dùng model ngoài.")}</p>
      <div class="cmcols">
        <div class="cmleft">
          <textarea spellcheck="false" rows="12"></textarea>
          <div class="cmrow"><button data-a="tpl">${tr("Mẫu")}</button><button data-a="check">${tr("Kiểm tra")}</button><button data-a="exp">${tr("Xuất .json")}</button><label class="filebtn">${tr("Nhập file")}<input type="file" accept=".json,application/json" hidden></label><button data-a="comm">${tr("Cộng đồng")}</button></div>
          <div class="cmmsg small"></div><div class="cmlist"></div>
        </div>
        <div class="cmright">
          <canvas width="300" height="300" style="touch-action:none;cursor:crosshair"></canvas>
          <div class="cmrow cmedit cmkinds" data-a="kindbar">${([["platform", "Bục"], ["wall", "Tường"], ["block", "Khối"], ["crate", "Thùng"], ["stair", "Cầu thang"]] as const).map(([v, l], i) => `<button type="button" data-kind="${v}" class="${i === 0 ? "on" : ""}">${l}</button>`).join("")}</div>
          <div class="cmrow cmedit"><button data-a="add" class="primary">${tr("+ Thêm")}</button><button data-a="del" class="danger">${tr("Xoá")}</button></div>
          <div class="cmrow cmedit small">${tr("Rộng")} <input data-a="w" type="number" min="1" max="40" style="width:3.4em"> ${tr("Sâu")} <input data-a="d" type="number" min="1" max="40" style="width:3.4em"> ${tr("Cao")} <input data-a="h" type="number" min="0.5" max="30" step="0.5" style="width:3.4em"></div>
          <div class="small">${tr("Bấm hộp để chọn, kéo để di chuyển, bấm chỗ trống để đặt hộp mới. Chỉ vẽ 1/4, tự nhân 4.")}</div>
        </div>
      </div>
      <footer class="cmfoot"><button data-a="off">${tr("Về map gốc")}</button><button data-a="use" class="primary">${tr("Dùng cho phòng")}</button></footer>
    </div></div>`;
  const modal = host.querySelector<HTMLElement>(".cmodal")!;
  q0(host, "open").onclick = () => modal.classList.remove("hidden");
  q0(host, "close").onclick = () => modal.classList.add("hidden");
  modal.addEventListener("pointerdown", (e) => { if (e.target === modal) modal.classList.add("hidden"); });
  const ta = host.querySelector("textarea")!, cv = host.querySelector("canvas")!, msg = host.querySelector<HTMLElement>(".cmmsg")!, list = host.querySelector<HTMLElement>(".cmlist")!;
  const q = (a: string) => host.querySelector<HTMLButtonElement>(`[data-a="${a}"]`)!;
  const parse = (): CustomMapSpec | null => {
    let raw: unknown; try { raw = JSON.parse(ta.value); } catch (e) { msg.textContent = "JSON sai cú pháp: " + (e as Error).message; return null; }
    const v = validateCustomSpec(raw);
    if (!v.ok) { msg.innerHTML = v.errors.map((e) => `• ${esc(e)}`).join("<br>"); return null; }
    msg.innerHTML = `${icon("check", 14)} ${tr("Hợp lệ")}`; cur = JSON.parse(JSON.stringify(v.spec)); redraw(); syncInputs(); return v.spec;
  };
  // ---- Trình sửa trực quan: thao tác trực tiếp trên bản xem trước, ghi ngược vào JSON ----
  let cur: CustomMapSpec | null = null, selIdx = -1;
  const redraw = () => { if (!cur) return; const sp = cur.boxes[selIdx]; preview(cv, buildCustomMap(cur), sp ? { x: sp.x, z: sp.z, w: sp.w, d: sp.d } : null); };
  let vTimer: ReturnType<typeof setTimeout> | undefined;
  const validateNow = () => { if (!cur) return; const v = validateCustomSpec(cur); msg.innerHTML = v.ok ? `${icon("check", 14)} ${tr("Hợp lệ")}` : v.errors.map((e) => `• ${esc(e)}`).join("<br>"); };
  /** fast = đang kéo chuột: chỉ vẽ lại, hoãn kiểm tra liên thông (BFS) tới khi thả chuột/200 ms */
  const commit = (fast = false) => { if (!cur) return; ta.value = JSON.stringify(cur, null, 1); redraw(); syncInputs(); clearTimeout(vTimer); if (fast) vTimer = setTimeout(validateNow, 200); else validateNow(); };
  const inp = (a: string) => host.querySelector<HTMLInputElement>(`input[data-a="${a}"]`)!;
  const syncInputs = () => { const b = cur?.boxes[selIdx]; for (const k of ["w", "d", "h"] as const) inp(k).value = b ? String(b[k]) : ""; };
  for (const k of ["w", "d", "h"] as const) inp(k).onchange = () => { const b = cur?.boxes[selIdx]; if (b) { b[k] = Number(inp(k).value) || b[k]; commit(); } };
  const toWorld = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(), half = cur!.half; return [((e.clientX - r.left) / r.width - 0.5) * half * 2, ((e.clientY - r.top) / r.height - 0.5) * half * 2]; };
  let drag: { dx: number; dz: number; k: number } | null = null;
  /** Đưa điểm bấm về góc phần tư gốc: thử cả 4 bản sao đối xứng (cùng phép xoay với sym4) */
  const fold = (x: number, z: number, k: number): [number, number] => { const p = sym4({ kind: "block", pos: [x, 0, z], size: [1, 1, 1] } as never)[(4 - k) % 4].pos; return [p[0], p[2]]; };
  const hitBox = (x: number, z: number): { i: number; k: number } | null => {
    for (let i = cur!.boxes.length - 1; i >= 0; i--) {
      const b = cur!.boxes[i];
      for (let k = 0; k < 4; k++) { const [fx, fz] = fold(x, z, k); if (Math.abs(fx - b.x) <= b.w / 2 && Math.abs(fz - b.z) <= b.d / 2) return { i, k }; }
    }
    return null;
  };
  let curKind: CustomMapSpec["boxes"][number]["kind"] = "platform";
  host.querySelectorAll<HTMLButtonElement>("[data-kind]").forEach((b) => b.onclick = () => {
    curKind = b.dataset.kind as CustomMapSpec["boxes"][number]["kind"];
    host.querySelectorAll("[data-kind]").forEach((x) => x.classList.toggle("on", x === b));
  });
  cv.onpointerdown = (e) => {
    if (!cur) return; const [x0, z0] = toWorld(e);
    const h = hitBox(x0, z0); let hit = h?.i ?? -1; const k = h?.k ?? 0;
    const [x, z] = fold(x0, z0, k);
    if (hit < 0) { cur.boxes.push({ kind: curKind, x: Math.round(x), z: Math.round(z), w: 6, d: 6, h: 2 }); hit = cur.boxes.length - 1; }
    selIdx = hit; const b = cur.boxes[hit]; drag = { dx: b.x - x, dz: b.z - z, k }; cv.setPointerCapture(e.pointerId); commit();
  };
  cv.onpointermove = (e) => { if (!drag || !cur) return; const b = cur.boxes[selIdx]; const [x1, z1] = toWorld(e); const [x, z] = fold(x1, z1, drag.k); b.x = Math.round(Math.max(-cur.half + 1, Math.min(cur.half - 1, x + drag.dx))); b.z = Math.round(Math.max(-cur.half + 1, Math.min(cur.half - 1, z + drag.dz))); commit(true); };
  cv.onpointerup = () => { drag = null; clearTimeout(vTimer); validateNow(); };
  q("add").onclick = () => { if (!cur) return; cur.boxes.push({ kind: curKind, x: 10, z: 10, w: 6, d: 6, h: 2 }); selIdx = cur.boxes.length - 1; commit(); };
  q("del").onclick = () => { if (cur && selIdx >= 0) { cur.boxes.splice(selIdx, 1); selIdx = -1; commit(); } };
  const setSpec = (s: CustomMapSpec) => { ta.value = JSON.stringify(s, null, 1); cur = JSON.parse(JSON.stringify(s)); selIdx = -1; parse(); };
  q("tpl").onclick = () => setSpec(customTemplate());
  q("check").onclick = () => { parse(); };
  q("use").onclick = () => { setTimeout(() => modal.classList.add("hidden"), 0); if (!opts.isHost()) { msg.textContent = tr("Chỉ chủ phòng mới đổi được map"); return; } const s = parse(); if (s) { opts.send({ t: "setRoom", patch: { customMap: s } }); msg.textContent = tr("Đã gửi lên phòng…"); } };
  q("off").onclick = () => { if (opts.isHost()) opts.send({ t: "setRoom", patch: { customMap: null } }); };
  q("exp").onclick = () => { const s = parse(); if (!s) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 1)], { type: "application/json" })); a.download = `${s.name.replace(/\W+/g, "_")}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  host.querySelector<HTMLInputElement>("input[type=file]")!.onchange = async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
    if (f.size > 64 * 1024) { msg.textContent = tr("File quá lớn (tối đa 64 KB)"); return; }
    ta.value = await f.text(); parse();
  };
  q("comm").onclick = async () => {
    list.textContent = "…";
    try {
      const top = await opts.fetchTop();
      list.innerHTML = top.length ? top.map((m, i) => `<button data-i="${i}" class="cmitem"><b>${esc(m.name)}</b> <small>${esc(m.author)} · ${icon("star", 12)} ${m.likes}</small></button>`).join("") : `<span class="small">${tr("Chưa có bản đồ cộng đồng nào.")}</span>`;
      list.querySelectorAll<HTMLElement>(".cmitem").forEach((b) => b.onclick = () => setSpec(top[Number(b.dataset.i)].spec));
    } catch { list.textContent = tr("Không tải được danh sách"); }
  };
  return { show: (s: CustomMapSpec) => { if (document.activeElement !== ta) setSpec(s); } };
}
