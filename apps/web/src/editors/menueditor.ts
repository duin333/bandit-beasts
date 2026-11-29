import { tr } from "../i18n/i18n";
// Trang chỉnh nền menu (mở bằng /?menuedit): kéo thả mọi model GLB vào cảnh, chỉnh vị trí / xoay / scale / lật gương,
// đổi thú đứng trên sân, góc camera, sương mù, ánh sáng. Lưu thẳng vào public/assets/menu.json (chỉ khi chạy `vite` dev).
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { ANIMALS } from "@bb/shared";
import { loadMapModels } from "../engine/assets";
import { clipNames } from "../engine/clips";
import { hydrateIcons } from "../ui/icons";
import { DEFAULT_MENU, PART_KEYS, partPivot, PART_NAME, type HeldDef, type MenuData, type MenuItem, type PartKey, type PartXf, type V3 } from "./menudata";
import { applyMenuXf, makeMenuObject, type GameScene } from "../engine/scene";

type Sel = { t: "item"; i: number } | { t: "actor"; r: Role } | { t: "part"; r: Role; k: PartKey } | { t: "held"; r: Role } | null;
type Role = "thief" | "chaser" | "dazed" | "raider";
const ROLES: Role[] = ["thief", "chaser", "dazed", "raider"];
const ROLE_NAME: Record<Role, string> = { thief: "Thỏ vác rương", chaser: "Gấu ôm két", dazed: "Mèo choáng", raider: "Cáo cướp két" };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const RAD = Math.PI / 180;
const r2 = (n: number) => Math.round(n * 1000) / 1000;

const CSS = `
body.menuedit > *:not(#game):not(#medit):not(#toasts) { display: none !important; }
#medit { position: fixed; inset: 0; pointer-events: none; font: 600 12px "Be Vietnam Pro", system-ui, sans-serif; color: var(--ink, #1b1d33); z-index: 50; }
/* khung = Kenney UI Pack (frame-grey), nút/ô nhập/slider kế thừa style.css, icon = Kenney Game Icons */
#medit .pn { position: absolute; top: 8px; bottom: 8px; width: 276px; display: flex; flex-direction: column; gap: 6px; pointer-events: auto; padding: 4px 6px 8px;
  border-style: solid; border-width: 12px 12px 18px; border-image: url(/assets/ui/frame-grey.png) 24 24 36 fill / 12px 12px 18px stretch; }
#medit .pn.l { left: 8px; } #medit .pn.r { right: 8px; width: 300px; overflow-y: auto; }
#medit h4 { margin: 6px 0 2px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; opacity: .6; display: flex; align-items: center; gap: 6px; }
#medit button { min-height: 34px; padding: 0 10px 3px; font-size: 12px; border-width: 6px 6px 9px; border-image-width: 6px 6px 9px; gap: 5px; }
#medit button.sq { min-width: 38px; width: 38px; padding: 0 0 3px; }
#medit button.on { color: #fff; border-image-source: url(/assets/ui/btn-blue.png); } #medit button.go { color: #fff; border-image-source: url(/assets/ui/btn-green.png); } #medit button.bad { color: #fff; border-image-source: url(/assets/ui/btn-red.png); }
#medit input:not([type=range]):not([type=checkbox]):not([type=color]), #medit select { font: inherit; min-width: 0; padding: 3px 6px; }
#medit input[type=color] { width: 46px; height: 28px; padding: 0; border: 0; background: none; } #medit input[type=range] { accent-color: #4a8fe8; }
#medit .row { display: flex; gap: 5px; align-items: center; flex-wrap: wrap; } #medit .row > * { flex: 1; } #medit .row > .s { flex: 0 0 auto; }
#medit .lst { overflow-y: auto; background: #fff; border: 2px solid #b8b9cb; border-radius: 8px; min-height: 60px; } #medit .lst.f1, #medit .lst.f2 { flex: 1; }
#medit .it { padding: 4px 8px; cursor: pointer; border-bottom: 1px solid #0001; display: flex; gap: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; align-items: center; }
#medit .it:hover { background: #dff0fb; } #medit .it.sel { background: #1e9bd7; color: #fff; } #medit .it small { opacity: .55; margin-left: auto; }
#medit .g3 { display: grid; grid-template-columns: 52px 1fr 1fr 1fr; gap: 4px; align-items: center; margin-bottom: 4px; } #medit .g3 b { font-size: 11px; }
#medit .tip { opacity: .6; font-size: 11px; font-weight: 500; line-height: 1.4; }
#medit .fl { display: flex; align-items: center; gap: 4px; flex: 0 0 auto; }
#mtoast { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); background: #0c1019f0; color: #fff; padding: 8px 16px; border-radius: 999px; opacity: 0; transition: opacity .2s; pointer-events: none; } #mtoast.show { opacity: 1; }
`;

export async function startMenuEditor(gs: GameScene) {
  document.body.classList.add("menuedit");
  const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
  gs.setShowcase(true); gs.setStage(true);
  let data: MenuData = clone(gs.menu);
  gs.menu = data; gs.stageEdit = true;
  gs.setStage(false); gs.setStage(true); // dựng lại cảnh theo bản dữ liệu của editor (vật cầm gắn theo đúng bản này)
  const api0 = gs.stageApi();
  const { camera, dom } = api0;
  const scene = api0.scene;

  // ---- camera + gizmo ----
  const orbit = new OrbitControls(camera, dom);
  orbit.enableDamping = true; orbit.dampingFactor = 0.12;
  orbit.mouseButtons = { LEFT: -1 as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  const setCam = (pos: V3, tgt: V3) => { camera.position.set(...pos); orbit.target.set(...tgt); camera.lookAt(...tgt); orbit.update(); };
  setCam([data.cam.pos[0], data.cam.pos[1] + 3, data.cam.pos[2] + 4], [data.cam.target[0], 1.5, 0]);
  const tc = new TransformControls(camera, dom);
  tc.setSize(0.9); scene.add(tc.getHelper());
  tc.addEventListener("dragging-changed", (e) => { orbit.enabled = !(e as unknown as { value: boolean }).value; });
  const upd = () => {
    orbit.update();
    if (sel?.t === "part" && !tc.dragging) { // proxy bám bộ phận (toạ độ thế giới + hướng của cha × độ lệch xoay)
      const po = partObj(sel.r, sel.k);
      if (po) { po.getWorldPosition(proxy.position); po.parent!.getWorldQuaternion(_pq); const x = data.actors[sel.r].parts?.[sel.k]; proxy.quaternion.copy(_pq).multiply(_q.setFromEuler(_e.set(...(x?.r ?? [0, 0, 0])))); proxy.updateMatrixWorld(); }
    }
    requestAnimationFrame(upd);
  };

  // ---- trạng thái ----
  let sel: Sel = null;
  const undo: string[] = [], redo: string[] = [];
  let dirty = false; const setDirty = (v: boolean) => { dirty = v; document.title = (v ? "● " : "") + document.title.replace(/^● /, ""); };
  addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  const pushUndo = () => { setDirty(true); undo.push(JSON.stringify(data)); if (undo.length > 80) undo.shift(); redo.length = 0; };
  const objs = () => gs.stageApi().items; // object theo chỉ số item (mảng của cảnh, cập nhật tại chỗ)
  const actorObj = (r: Role) => gs.stageApi().actors?.[r];
  const proxy = new THREE.Object3D(); scene.add(proxy); // gizmo của bộ phận: bám vị trí thật của bộ phận, kéo thì ghi độ lệch
  const partObj = (r: Role, k: PartKey) => gs.stageApi().parts(r)[k];
  const heldObj = (r: Role) => gs.stageApi().held[r];
  const partXf = (r: Role, k: PartKey): PartXf => ((data.actors[r].parts ??= {})[k] ??= { p: [0, 0, 0], r: [0, 0, 0] });
  const selObj = (): THREE.Object3D | undefined => (!sel ? undefined : sel.t === "item" ? objs()[sel.i] : sel.t === "actor" ? actorObj(sel.r) : sel.t === "held" ? heldObj(sel.r) : proxy);
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _pq = new THREE.Quaternion(), _v = new THREE.Vector3();
  let baseLocal = new THREE.Vector3();
  requestAnimationFrame(upd);
  const toast = (t: string) => { const e = $("mtoast"); e.textContent = t; e.classList.add("show"); clearTimeout((e as any)._t); (e as any)._t = setTimeout(() => e.classList.remove("show"), 1800); };

  // ---- UI ----
  const root = document.createElement("div"); root.id = "medit";
  root.innerHTML = `
  <div class="pn l">
    <h4 data-icon="plus" data-icon-size="14">${tr("Thêm model (kéo vào cảnh)")}</h4>
    <input id="mq" placeholder="${tr("Tìm model…")}" autocomplete="off" />
    <div class="lst f1" id="mcat"></div>
    <h4 data-icon="list" data-icon-size="14">${tr("Vật trong cảnh")} <span id="mcnt"></span></h4>
    <div class="lst f2" id="mlist"></div>
  </div>
  <div class="pn r">
    <div class="row"><button id="mUndo" class="sq s" data-icon="ed-undo" title="${tr("Hoàn tác (Ctrl+Z)")}"></button><button id="mRedo" class="sq s" data-icon="ed-redo" title="${tr("Làm lại (Ctrl+Y)")}"></button><button id="mSave" class="go" data-icon="ed-save">${tr("Lưu")}</button></div>
    <div class="row"><button id="mReset" data-icon="return">${tr("Mặc định")}</button><button id="mExit" data-icon="exit">${tr("Thoát")}</button></div>
    <h4 data-icon="wrench" data-icon-size="14">${tr("Công cụ (W / E / R)")}</h4>
    <div class="row"><button data-m="translate" class="on" data-icon="ed-move">${tr("Dời")}</button><button data-m="rotate" data-icon="ed-local">${tr("Xoay")}</button><button data-m="scale" data-icon="ed-scale">${tr("Scale")}</button></div>
    <div class="row"><label class="fl"><input type="checkbox" id="mSnap" /> ${tr("Bước 0.25m / 15°")}</label></div>
    <div id="minsp"></div>
    <h4 data-icon="monitor" data-icon-size="14">${tr("Camera menu")}</h4>
    <div class="row"><button id="mCamSet" data-icon="target">${tr("Lấy góc này")}</button><button id="mCamGo" data-icon="eye">${tr("Xem góc lưu")}</button></div>
    <div class="row"><span>${tr("Lắc nhẹ")}</span><input type="range" id="mSway" min="0" max="3" step="0.1" /></div>
    <h4 data-icon="globe" data-icon-size="14">${tr("Sương mù & ánh sáng")}</h4>
    <div class="row"><span>${tr("Màu sương")}</span><input type="color" id="mFogC" /></div>
    <div class="row"><span>${tr("Độ dày")}</span><input type="range" id="mFogD" min="0" max="0.02" step="0.0005" /></div>
    <div class="row"><span>${tr("Ánh sáng")}</span><input type="range" id="mLight" min="0.4" max="2" step="0.05" /></div>
    <div class="tip">${tr("Chuột phải: xoay · giữa: kéo · lăn: zoom · trái: chọn.")}<br />${tr("Ctrl+Z/Y hoàn tác · Ctrl+D nhân đôi · Del xóa · F: nhìn vật đang chọn.")}</div>
  </div>
  <div id="mtoast"></div>`;
  document.body.append(root); hydrateIcons(root);
  const $ = (id: string) => root.querySelector("#" + id) as HTMLElement;
  const inp = (id: string) => $(id) as HTMLInputElement;

  // danh mục model
  let catalog: string[] = [];
  try { catalog = await (await fetch("/__menu/models")).json(); } catch { toast(tr("Không đọc được danh sách model (cần chạy bằng vite dev)")); }
  const paintCat = () => {
    const q = inp("mq").value.trim().toLowerCase();
    $("mcat").replaceChildren(...catalog.filter((k) => !q || k.toLowerCase().includes(q)).slice(0, 400).map((k) => {
      const d = document.createElement("div"); d.className = "it"; d.draggable = true; d.textContent = k; d.title = k;
      d.addEventListener("dragstart", (e) => { e.dataTransfer?.setData("text/plain", k); });
      d.addEventListener("click", () => addItem(k, [data.cam.target[0], 0, 0]));
      return d;
    }));
  };
  inp("mq").addEventListener("input", paintCat); paintCat();

  const defScale = (k: string): V3 => { const s = k.startsWith("nature/") ? (/tree|statue|stone|rock/.test(k) ? 8 : 4) : /^(chest|barrel|crate|vault)/.test(k) ? 1.3 : 1.6; return [s, s, s]; };
  async function addItem(k: string, p: V3, from?: MenuItem) {
    pushUndo();
    await loadMapModels([k]);
    const it: MenuItem = from ? clone(from) : { k, p, r: [0, 0, 0], s: defScale(k) };
    if (from) { it.p = [from.p[0] + 0.6, from.p[1], from.p[2] + 0.6]; }
    const o = makeMenuObject(it); if (!o) { toast("Model không nạp được: " + k); return; }
    const i = data.items.push(it) - 1;
    o.userData.menuIdx = i; objs()[i] = o; gs.stageApi().group?.add(o);
    select({ t: "item", i }); paintList();
  }
  function delItem(i: number) {
    pushUndo();
    const o = objs()[i]; if (o) { o.removeFromParent(); }
    data.items.splice(i, 1); objs().splice(i, 1);
    objs().forEach((x, j) => { if (x) x.userData.menuIdx = j; });
    select(null); paintList();
  }

  function paintList() {
    $("mcnt").textContent = `(${data.items.length})`;
    const rows: HTMLElement[] = [];
    for (const r of ROLES) { const d = document.createElement("div"); d.className = "it" + (sel && sel.t !== "item" && sel.r === r ? " sel" : ""); d.innerHTML = `<i class="ic" style="--i:url(/assets/icons/user.png);width:14px;height:14px"></i>${ROLE_NAME[r]}<small>${data.actors[r].a}</small>`; d.onclick = () => select({ t: "actor", r }); rows.push(d); }
    data.items.forEach((it, i) => { const d = document.createElement("div"); d.className = "it" + (sel?.t === "item" && sel.i === i ? " sel" : ""); d.innerHTML = `${it.k}<small>#${i}</small>`; d.onclick = () => select({ t: "item", i }); rows.push(d); });
    $("mlist").replaceChildren(...rows);
    $("mlist").querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  }

  // ---- inspector ----
  const num = (v: number) => String(r2(v));
  function paintInspector() {
    const box = $("minsp");
    if (!sel) { box.innerHTML = `<div class="tip">${tr("Chọn một vật (bấm trong cảnh hoặc danh sách) để chỉnh.")}</div>`; tc.detach(); return; }
    const cur: NonNullable<Sel> = sel;
    const g3 = (label: string, v: V3, key: string, step: string) => `<div class="g3"><b>${label}</b>${["x", "y", "z"].map((a, n) => `<input type="number" step="${step}" data-f="${key}${n}" value="${num(v[n])}" />`).join("")}</div>`;
    const bindFields = () => box.querySelectorAll<HTMLInputElement>("[data-f]").forEach((el) => el.addEventListener("change", () => { pushUndo(); applyField(el.dataset.f!, Number(el.value)); }));
    // ---- bộ phận của thú ----
    if (cur.t === "part") {
      const x = partXf(cur.r, cur.k);
      box.innerHTML = `<h4>${PART_NAME[cur.k]} · ${ROLE_NAME[cur.r]}</h4>
        <div class="tip">${tr("Độ lệch cộng thêm lên tư thế/animation đang chạy.")}</div>
        ${g3("Dời", x.p, "p", "0.01")}${g3("Xoay°", [x.r[0] / RAD, x.r[1] / RAD, x.r[2] / RAD], "r", "5")}
        <div class="row"><button id="mPReset" data-icon="return">${tr("Đặt lại")}</button><button id="mBack" data-icon="back">${tr("Về thú")}</button></div>`;
      hydrateIcons(box); bindFields();
      box.querySelector("#mPReset")?.addEventListener("click", () => { pushUndo(); delete data.actors[cur.r].parts?.[cur.k]; paintInspector(); });
      box.querySelector("#mBack")?.addEventListener("click", () => select({ t: "actor", r: cur.r }));
      if (mode === "scale") setMode("translate");
      tc.attach(proxy); tc.setSpace(mode === "translate" ? "world" : "local"); return;
    }
    // ---- vật cầm ----
    if (cur.t === "held") {
      const h = data.actors[cur.r].held; const o = heldObj(cur.r);
      if (!h || !o) { box.innerHTML = `<div class="tip">${tr("Vật cầm đang nạp…")}</div>`; tc.detach(); return; }
      box.innerHTML = `<h4>${tr("Vật cầm")} · ${ROLE_NAME[cur.r]}</h4>
        <div class="row"><span>${tr("Model")}</span><select id="mHK">${[...new Set([h.k, ...catalog])].map((k) => `<option ${k === h.k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
        ${g3("Vị trí", h.p, "p", "0.05")}${g3("Xoay°", [h.r[0] / RAD, h.r[1] / RAD, h.r[2] / RAD], "r", "5")}${g3("Scale", h.s, "s", "0.05")}
        <div class="row"><span>${tr("Đều")}</span><input type="number" step="0.05" id="mUni" value="${num(h.s[0])}" /><button id="mUniB" class="s" data-icon="check">${tr("Áp")}</button></div>
        <div class="row"><button id="mHDel" class="bad" data-icon="trash">${tr("Bỏ vật cầm")}</button><button id="mBack" data-icon="back">${tr("Về thú")}</button></div>`;
      hydrateIcons(box); bindFields();
      box.querySelector("#mHK")?.addEventListener("change", (e) => { pushUndo(); h.k = (e.target as HTMLSelectElement).value; gs.rebuildHeld(cur.r); });
      box.querySelector("#mUniB")?.addEventListener("click", () => { pushUndo(); const v = Number(inp("mUni").value) || 1; h.s = [v, v, v]; o.scale.set(v, v, v); paintInspector(); });
      box.querySelector("#mHDel")?.addEventListener("click", () => { pushUndo(); data.actors[cur.r].held = null; gs.rebuildHeld(cur.r); select({ t: "actor", r: cur.r }); });
      box.querySelector("#mBack")?.addEventListener("click", () => select({ t: "actor", r: cur.r }));
      tc.attach(o); tc.setMode(mode); return;
    }
    const obj = selObj();
    if (!obj) { box.innerHTML = `<div class="tip">${tr("Model đang nạp…")}</div>`; tc.detach(); return; }
    const isItem = cur.t === "item";
    const it = cur.t === "item" ? data.items[cur.i] : null;
    const A = cur.t === "actor" ? data.actors[cur.r] : null;
    const pos = (isItem ? it!.p : A!.p) as V3;
    const rot: V3 = isItem ? it!.r : [0, A!.ry, 0];
    box.innerHTML = `
      <h4>${cur.t === "item" ? it!.k + " #" + cur.i : ROLE_NAME[cur.r]}</h4>
      ${!isItem ? `<div class="row"><span>${tr("Loài")}</span><select id="mSp">${Object.keys(ANIMALS).map((a) => `<option ${a === A!.a ? "selected" : ""}>${a}</option>`).join("")}</select></div>
      <div class="row"><span data-icon="play" data-icon-size="14">${tr("Animation")}</span><select id="mAn"><option value="">${tr("Tư thế mặc định")}</option>${clipNames().map((c) => `<option ${c === A!.anim ? "selected" : ""}>${c}</option>`).join("")}</select></div>
      <div class="row"><span>${tr("Tốc độ")}</span><input type="range" id="mAnSp" min="0.2" max="2" step="0.05" value="${A!.speed ?? 1}" /><b id="mAnSpV">${(A!.speed ?? 1).toFixed(2)}×</b></div>` : ""}
      ${g3("Vị trí", pos, "p", "0.05")}
      ${g3("Xoay°", [rot[0] / RAD, rot[1] / RAD, rot[2] / RAD], "r", "5")}
      ${isItem ? `${g3("Scale", it!.s, "s", "0.05")}
      <div class="row"><span>${tr("Đều")}</span><input type="number" step="0.05" id="mUni" value="${num(it!.s[0])}" /><button id="mUniB" class="s" data-icon="check">${tr("Áp")}</button></div>
      <div class="row"><span data-icon="ed-mirror" data-icon-size="14">${tr("Lật")}</span>${["X", "Y", "Z"].map((a, n) => `<label class="fl"><input type="checkbox" data-fl="${n}" ${it!.flip?.[n] ? "checked" : ""} /> ${a}</label>`).join("")}</div>` : ""}
      ${!isItem ? `<h4 data-icon="skin" data-icon-size="14">${tr("Bộ phận (chọn để dời / xoay)")}</h4>
      <div class="row">${PART_KEYS.map((k) => `<button class="s ${data.actors[cur.r as Role].parts?.[k] ? "on" : ""}" data-part="${k}">${PART_NAME[k]}</button>`).join("")}</div>
      <h4 data-icon="chest" data-icon-size="14">${tr("Vật cầm")}</h4>
      ${A!.held ? `<div class="row"><span>${A!.held.k}</span><button id="mHEdit" data-icon="ed-move">${tr("Chỉnh")}</button><button id="mHDel" class="bad" data-icon="trash">${tr("Bỏ")}</button></div>` : `<div class="row"><select id="mHNew">${catalog.map((k) => `<option ${k === "chest" ? "selected" : ""}>${k}</option>`).join("")}</select><button id="mHAdd" class="go" data-icon="plus">${tr("Thêm")}</button></div>`}` : ""}
      <div class="row">${isItem ? `<button id="mDup" data-icon="ed-copy">${tr("Nhân đôi")}</button>` : ""}<button id="mGround" data-icon="ed-under">${tr("Xuống đất")}</button>${isItem ? `<button id="mDel" class="bad" data-icon="trash">${tr("Xóa")}</button>` : ""}</div>`;
    hydrateIcons(box); bindFields();
    box.querySelectorAll<HTMLInputElement>("[data-fl]").forEach((el) => el.addEventListener("change", () => { pushUndo(); const f = (it!.flip ??= [false, false, false]); f[Number(el.dataset.fl)] = el.checked; applyMenuXf(obj, it!); }));
    box.querySelector("#mUniB")?.addEventListener("click", () => { pushUndo(); const v = Number(inp("mUni").value) || 1; it!.s = [v, v, v]; applyMenuXf(obj, it!); paintInspector(); });
    box.querySelector("#mDup")?.addEventListener("click", () => void addItem(it!.k, it!.p, it!));
    box.querySelector("#mDel")?.addEventListener("click", () => delItem((cur as { i: number }).i));
    box.querySelector("#mGround")?.addEventListener("click", () => { pushUndo(); pos[1] = isItem ? 0 : 0.95; obj.position.y = pos[1]; paintInspector(); });
    box.querySelector("#mAn")?.addEventListener("change", (e) => { pushUndo(); A!.anim = (e.target as HTMLSelectElement).value || undefined; });
    box.querySelector("#mAnSp")?.addEventListener("pointerdown", () => pushUndo());
    box.querySelector("#mAnSp")?.addEventListener("input", (e) => { A!.speed = Number((e.target as HTMLInputElement).value); $("mAnSpV").textContent = A!.speed.toFixed(2) + "×"; });
    box.querySelector("#mSp")?.addEventListener("change", (e) => { pushUndo(); A!.a = (e.target as HTMLSelectElement).value; rebuildStage(); });
    box.querySelectorAll<HTMLElement>("[data-part]").forEach((b) => b.addEventListener("click", () => select({ t: "part", r: (cur as { r: Role }).r, k: b.dataset.part as PartKey })));
    box.querySelector("#mHEdit")?.addEventListener("click", () => select({ t: "held", r: (cur as { r: Role }).r }));
    box.querySelector("#mHDel")?.addEventListener("click", () => { pushUndo(); A!.held = null; gs.rebuildHeld((cur as { r: Role }).r); paintInspector(); });
    box.querySelector("#mHAdd")?.addEventListener("click", () => { pushUndo(); const k = (inp("mHNew") as unknown as HTMLSelectElement).value; A!.held = { k, p: [0, 1, 0.3], r: [0, 0, 0], s: [...defScale(k)] as V3 }; gs.rebuildHeld((cur as { r: Role }).r); setTimeout(() => select({ t: "held", r: (cur as { r: Role }).r }), 400); });
    tc.attach(obj); tc.setMode(mode);
    tc.showX = tc.showY = tc.showZ = true;
  }
  function applyField(key: string, v: number) {
    if (!sel) return;
    const n = Number(key[1]); const kind = key[0];
    if (sel.t === "part") { const x = partXf(sel.r, sel.k); if (kind === "p") x.p[n] = v; else x.r[n] = v * RAD; return; }
    const obj = selObj(); if (!obj) return;
    if (sel.t === "held") {
      const h = data.actors[sel.r].held!; if (kind === "p") h.p[n] = v; else if (kind === "r") h.r[n] = v * RAD; else h.s[n] = v;
      applyMenuXf(obj, { k: h.k, p: h.p, r: h.r, s: h.s }); return;
    }
    if (sel.t === "item") {
      const it = data.items[sel.i];
      if (kind === "p") it.p[n] = v; else if (kind === "r") it.r[n] = v * RAD; else it.s[n] = v;
      applyMenuXf(obj, it);
    } else {
      const A = data.actors[sel.r];
      if (kind === "p") { A.p[n] = v; obj.position.set(...A.p); } else if (kind === "r" && n === 1) { A.ry = v * RAD; obj.rotation.y = A.ry; }
    }
  }
  /** Ghi ngược transform từ object (sau khi kéo gizmo) vào dữ liệu */
  function syncFromObj() {
    if (!sel) return;
    if (sel.t === "part") {
      const po = partObj(sel.r, sel.k); if (!po) return; const x = partXf(sel.r, sel.k);
      if (tc.getMode() === "translate") { const l = po.parent!.worldToLocal(_v.copy(proxy.position)); x.p = [r2(l.x - baseLocal.x), r2(l.y - baseLocal.y), r2(l.z - baseLocal.z)]; }
      else { po.parent!.getWorldQuaternion(_pq); _q.copy(_pq).invert().multiply(proxy.quaternion); _e.setFromQuaternion(_q); x.r = [r2(_e.x), r2(_e.y), r2(_e.z)]; }
    } else {
      const o = selObj(); if (!o) return;
      if (sel.t === "item") {
        const it = data.items[sel.i];
        it.p = [r2(o.position.x), r2(o.position.y), r2(o.position.z)]; it.r = [r2(o.rotation.x), r2(o.rotation.y), r2(o.rotation.z)];
        it.s = [r2(Math.abs(o.scale.x)), r2(Math.abs(o.scale.y)), r2(Math.abs(o.scale.z))];
      } else if (sel.t === "held") {
        const h = data.actors[sel.r].held!; h.p = [r2(o.position.x), r2(o.position.y), r2(o.position.z)]; h.r = [r2(o.rotation.x), r2(o.rotation.y), r2(o.rotation.z)]; h.s = [r2(o.scale.x), r2(o.scale.y), r2(o.scale.z)];
      } else { const A = data.actors[sel.r]; A.p = [r2(o.position.x), r2(o.position.y), r2(o.position.z)]; A.ry = r2(o.rotation.y); }
    }
    // cập nhật ô nhập mà không dựng lại cả panel
    const cs = sel;
    $("minsp").querySelectorAll<HTMLInputElement>("[data-f]").forEach((el) => {
      const k = el.dataset.f!, n = Number(k[1]); let v = 0;
      if (cs.t === "part") { const x = partXf(cs.r, cs.k); v = k[0] === "p" ? x.p[n] : x.r[n] / RAD; }
      else if (cs.t === "held") { const h = data.actors[cs.r].held!; v = k[0] === "p" ? h.p[n] : k[0] === "r" ? h.r[n] / RAD : h.s[n]; }
      else if (cs.t === "item") { const it = data.items[cs.i]; v = k[0] === "p" ? it.p[n] : k[0] === "r" ? it.r[n] / RAD : it.s[n]; }
      else { const A = data.actors[cs.r]; v = k[0] === "p" ? A.p[n] : n === 1 ? A.ry / RAD : 0; }
      el.value = num(v);
    });
  }
  let mode: "translate" | "rotate" | "scale" = "translate";
  const setMode = (m: typeof mode) => { if (sel?.t === "part" && m === "scale") m = "translate"; mode = m; tc.setMode(m); tc.setSpace(m === "translate" ? "world" : "local"); root.querySelectorAll<HTMLElement>("[data-m]").forEach((b) => b.classList.toggle("on", b.dataset.m === m)); };
  root.querySelectorAll<HTMLElement>("[data-m]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.m as typeof mode)));
  tc.addEventListener("mouseDown", () => {
    pushUndo();
    if (sel?.t === "part") { const b = gs.partBaseOf(sel.r, sel.k), x = partXf(sel.r, sel.k); if (b) { const P = _v.set(...partPivot(sel.k, [b.p.x, b.p.y, b.p.z])); baseLocal.copy(b.p).sub(P).applyQuaternion(_q.setFromEuler(_e.set(...x.r))).add(P); } }
  });
  tc.addEventListener("objectChange", () => {
    if (inp("mSnap").checked && sel?.t === "item") { /* làm tròn khi thả */ }
    syncFromObj();
  });
  tc.addEventListener("mouseUp", () => {
    if (inp("mSnap").checked && sel && sel.t !== "part") {
      const o = selObj()!; const q = (n: number, s: number) => Math.round(n / s) * s;
      o.position.set(q(o.position.x, 0.25), q(o.position.y, 0.25), q(o.position.z, 0.25));
      o.rotation.set(q(o.rotation.x, 15 * RAD), q(o.rotation.y, 15 * RAD), q(o.rotation.z, 15 * RAD)); syncFromObj();
    }
  });

  function select(s: Sel) { sel = s; paintList(); paintInspector(); }

  // ---- chọn bằng chuột ----
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2();
  let down: { x: number; y: number } | null = null;
  dom.addEventListener("pointerdown", (e) => { if (e.button === 0) down = { x: e.clientX, y: e.clientY }; });
  dom.addEventListener("pointerup", (e) => {
    if (e.button !== 0 || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4 || tc.dragging) { down = null; return; }
    down = null;
    const rc = dom.getBoundingClientRect(); m2.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(m2, camera);
    const cands: THREE.Object3D[] = [...objs().filter(Boolean) as THREE.Object3D[], ...ROLES.map(actorObj).filter(Boolean) as THREE.Object3D[]];
    const helds = ROLES.filter((r) => heldObj(r));
    const hit = ray.intersectObjects(cands, true)[0];
    if (!hit) { select(null); return; }
    let o: THREE.Object3D | null = hit.object;
    while (o && o.userData.menuIdx === undefined && !ROLES.some((r) => actorObj(r) === o) && !helds.some((r) => heldObj(r) === o)) o = o.parent;
    if (!o) return;
    const hr = helds.find((r) => heldObj(r) === o); if (hr) { select({ t: "held", r: hr }); return; }
    const role = ROLES.find((r) => actorObj(r) === o);
    select(role ? { t: "actor", r: role } : { t: "item", i: o.userData.menuIdx as number });
  });

  // ---- kéo thả model từ danh sách vào cảnh ----
  dom.addEventListener("dragover", (e) => { e.preventDefault(); });
  dom.addEventListener("drop", (e) => {
    e.preventDefault(); const k = e.dataTransfer?.getData("text/plain"); if (!k) return;
    const rc = dom.getBoundingClientRect(); m2.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(m2, camera);
    const p = new THREE.Vector3(); const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
    void addItem(k, hit ? [r2(p.x), 0, r2(p.z)] : [data.cam.target[0], 0, 0]);
  });
  // panel che canvas: vẫn nhận thả khi kéo qua panel → bỏ qua

  // ---- cảnh / camera / môi trường ----
  function rebuildStage() { gs.menu = data; gs.stageEdit = true; gs.setStage(false); gs.setStage(true); gs.onStageItems = () => { select(sel); }; select(sel); }
  const syncEnv = () => { inp("mSway").value = String(data.cam.sway); inp("mFogC").value = data.env.fog; inp("mFogD").value = String(data.env.fogD); inp("mLight").value = String(data.env.light); };
  syncEnv();
  inp("mSway").addEventListener("input", () => { data.cam.sway = Number(inp("mSway").value); });
  inp("mFogC").addEventListener("input", () => { data.env.fog = inp("mFogC").value; });
  inp("mFogD").addEventListener("input", () => { data.env.fogD = Number(inp("mFogD").value); });
  inp("mLight").addEventListener("input", () => { data.env.light = Number(inp("mLight").value); });
  for (const id of ["mSway", "mFogC", "mFogD", "mLight"]) inp(id).addEventListener("pointerdown", () => pushUndo());
  $("mCamSet").onclick = () => { pushUndo(); const p = camera.position, t = orbit.target; data.cam.pos = [r2(p.x), r2(p.y), r2(p.z)]; data.cam.target = [r2(t.x), r2(t.y), r2(t.z)]; toast(tr("Đã lấy góc camera hiện tại")); };
  $("mCamGo").onclick = () => setCam(data.cam.pos, data.cam.target);

  // ---- hoàn tác / lưu ----
  const restore = (json: string) => { data = JSON.parse(json); gs.menu = data; syncEnv(); rebuildStage(); };
  const doUndo = () => { const j = undo.pop(); if (!j) return; redo.push(JSON.stringify(data)); restore(j); };
  const doRedo = () => { const j = redo.pop(); if (!j) return; undo.push(JSON.stringify(data)); restore(j); };
  $("mUndo").onclick = doUndo; $("mRedo").onclick = doRedo;
  $("mReset").onclick = () => { if (!confirm(tr("Đặt lại nền menu về mặc định? (chưa ghi file cho tới khi bấm Lưu)"))) return; pushUndo(); data = DEFAULT_MENU(); gs.menu = data; syncEnv(); sel = null; rebuildStage(); };
  $("mSave").onclick = async () => {
    try { const r = await fetch("/__menu/save", { method: "POST", body: JSON.stringify(data) }); if (!r.ok) throw new Error(await r.text()); setDirty(false); toast(tr("Đã lưu apps/web/public/assets/menu.json — build lại (npm run build) để bản chạy thật nhận thay đổi")); } catch (e) { toast("Lưu lỗi: " + (e as Error).message); }
  };
  $("mExit").onclick = () => { location.search = ""; };

  addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "SELECT") return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
    else if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); doRedo(); }
    else if ((e.ctrlKey || e.metaKey) && k === "d") { e.preventDefault(); if (sel?.t === "item") void addItem(data.items[sel.i].k, data.items[sel.i].p, data.items[sel.i]); }
    else if (k === "w") setMode("translate"); else if (k === "e") setMode("rotate"); else if (k === "r") setMode("scale");
    else if (k === "delete" || k === "backspace") { if (sel?.t === "item") delItem(sel.i); }
    else if (k === "escape") select(null);
    else if (k === "f") { const o = selObj(); if (o) { const d = camera.position.clone().sub(orbit.target); orbit.target.copy(o.position); camera.position.copy(o.position).add(d); } }
  });

  gs.onStageItems = () => { paintList(); paintInspector(); };
  paintList(); paintInspector();
  (window as unknown as { __menuEd: unknown }).__menuEd = { get data() { return data; } };
}
