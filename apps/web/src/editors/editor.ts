import { tr } from "../i18n/i18n";
// Trang chỉnh bộ phận thú (editor.html): kéo/xoay/scale/lật từng bộ phận như Blender, lưu vào public/assets/animals/rig.json.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { ANIMALS } from "@bb/shared";
import { MIRROR_OF, PART_LABEL, REST } from "../engine/rigconst";
import { IDENT, isIdent, type PartXf, type RigData } from "../engine/rig";
import { hydrateIcons, icon } from "../ui/icons";
import { initI18n } from "../i18n/i18n";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { DEFAULT_TUNE, chanAt, isDefaultClip, isDefaultTune, restPositions, tuneClips, tuneSkeleton, type AnimTune, type AnimTuneData, type Chan, type ClipTune, type PivotKey , type RotKey } from "../engine/animtune";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const PART_ORDER = ["body", "head", "armR", "armL", "footR", "footL", "tail", "extra"];

interface PartEntry { name: string; node: THREE.Group; wrap: THREE.Group; mesh: THREE.Mesh; ghost: THREE.Mesh; pivot: THREE.Mesh; hidden: boolean; center: THREE.Vector3 }

// ---------- three ----------
const view = $("view");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
view.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
camera.position.set(0.6, 0.5, 5.2);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.set(0, 0.1, 0);
orbit.enableDamping = true; orbit.dampingFactor = 0.12;
orbit.mouseButtons = { LEFT: -1 as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.ROTATE };
scene.add(new THREE.HemisphereLight(0xffffff, 0x556080, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(3, 6, 5); scene.add(sun);
const grid = new THREE.Group();
const gh = new THREE.GridHelper(6, 60, 0x4a5a86, 0x26304c); gh.position.y = -0.9; grid.add(gh);
const axes = new THREE.AxesHelper(0.5); axes.position.set(0, -0.9, 0); grid.add(axes);
scene.add(grid);
const root = new THREE.Group(); scene.add(root);

const tc = new TransformControls(camera, renderer.domElement);
tc.setSize(0.85);
scene.add(tc.getHelper());
tc.addEventListener("dragging-changed", (e) => { orbit.enabled = !(e as unknown as { value: boolean }).value; });

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view); resize();

// ---------- trạng thái ----------
let rig: RigData = {};
let savedStr = "{}";
let cur = "";
let parts = new Map<string, PartEntry>();
let sel: string | null = null;
let undoStack: string[] = [], redoStack: string[] = [];
const opt = { mirror: true, ghost: false, wire: false, pivot: true, grid: true, ref: false, snap: false, local: true };
const texLoader = new THREE.TextureLoader();
const animalIds: string[] = [];

function toast(msg: string, kind: "ok" | "bad" | "" = "") {
  const t = $("toast"); t.textContent = msg; t.className = `show ${kind}`;
  clearTimeout((toast as unknown as { h?: number }).h); (toast as unknown as { h?: number }).h = window.setTimeout(() => (t.className = ""), 2600);
}
const rigNow = (): PartXf | undefined => (sel ? rig[cur]?.[sel] : undefined);
const cleaned = (r: RigData): RigData => {
  const out: RigData = {};
  for (const [a, ps] of Object.entries(r)) { const o: Record<string, PartXf> = {}; for (const [k, t] of Object.entries(ps)) if (!isIdent(t)) o[k] = { p: t.p.map((x) => +x.toFixed(4)) as PartXf["p"], r: t.r.map((x) => +x.toFixed(5)) as PartXf["r"], s: t.s.map((x) => +x.toFixed(4)) as PartXf["s"] }; if (Object.keys(o).length) out[a] = o; }
  return out;
};
const isDirty = () => JSON.stringify(cleaned(rig)) !== savedStr || tuneDirty();
function refreshStatus() {
  const d = isDirty();
  $("chip").classList.toggle("dirty", d); $("chip").title = d ? "Chưa lưu" : "Đã lưu";
  $("save").classList.toggle("dirty", d);
  $<HTMLButtonElement>("undo").disabled = !(animOn ? tuneUndo : undoStack).length; $<HTMLButtonElement>("redo").disabled = !(animOn ? tuneRedo : redoStack).length;
  document.querySelectorAll<HTMLElement>("#animals .an").forEach((el) => el.classList.toggle("mod", Object.values(rig[el.dataset.id!] ?? {}).some((t) => !isIdent(t)) || !isDefaultTune(tune[el.dataset.id!])));
}
const pushHistory = () => { undoStack.push(JSON.stringify(rig)); if (undoStack.length > 200) undoStack.shift(); redoStack = []; };

// ---------- dựng thú ----------
function mkGeo(d: { p: number[]; u: number[]; n: number[]; i: number[] }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(d.p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(d.u, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(d.n, 3));
  g.setIndex(d.i); g.computeBoundingBox();
  return g;
}
function applyXf(e: PartEntry, t: PartXf) {
  e.wrap.position.set(...t.p); e.wrap.rotation.set(t.r[0], t.r[1], t.r[2], "XYZ"); e.wrap.scale.set(...t.s);
}
function readXf(e: PartEntry): PartXf {
  return { p: e.wrap.position.toArray() as PartXf["p"], r: [e.wrap.rotation.x, e.wrap.rotation.y, e.wrap.rotation.z], s: e.wrap.scale.toArray() as PartXf["s"] };
}
async function loadAnimal(id: string) {
  tc.detach(); sel = null;
  root.clear(); parts = new Map();
  cur = id; buildCopyList(); $("h-animal").textContent = ANIMALS[id as keyof typeof ANIMALS]?.name ?? id;
  document.querySelectorAll<HTMLElement>(".an").forEach((el) => el.classList.toggle("sel", el.dataset.id === id));
  const [data, map] = await Promise.all([
    fetch(`/assets/animals/${id}.json`).then((r) => r.json()),
    texLoader.loadAsync(`/assets/animals/${id}.jpg`),
  ]);
  if (cur !== id) return;
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = true;
  rig[id] ??= {};
  for (const name of PART_ORDER) {
    const d = data[name]; if (!d) continue;
    const geo = mkGeo(d);
    const node = new THREE.Group(); node.position.set(...(REST[name] ?? [0, 0, 0])); root.add(node);
    const wrap = new THREE.Group(); node.add(wrap);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, transparent: true });
    const mesh = new THREE.Mesh(geo, mat); mesh.userData.part = name; wrap.add(mesh);
    const ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9aa7c7, wireframe: true, transparent: true, opacity: 0.35 })); ghost.visible = false; node.add(ghost);
    const pivot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, opacity: 0.9 })); pivot.renderOrder = 10; node.add(pivot);
    const c = new THREE.Vector3(); geo.boundingBox!.getCenter(c);
    const e: PartEntry = { name, node, wrap, mesh, ghost, pivot, hidden: false, center: c };
    applyXf(e, rig[id][name] ?? IDENT);
    parts.set(name, e);
  }
  buildPartList(); applyOptions(); select(parts.has("head") ? "head" : [...parts.keys()][0] ?? null);
  refreshStatus();
  if (animOn) void loadAnimModel();
}

// ---------- chọn / gizmo ----------
function select(name: string | null) {
  sel = name; tc.detach();
  const e = name ? parts.get(name) : undefined;
  if (e && !e.hidden) tc.attach(e.wrap);
  $("h-part").textContent = name ? PART_LABEL[name] ?? name : "—";
  document.querySelectorAll<HTMLElement>(".part").forEach((el) => el.classList.toggle("sel", el.dataset.part === name));
  applyOptions(); fillInspector();
}
function buildPartList() {
  const box = $("parts"); box.innerHTML = "";
  for (const [name, e] of parts) {
    const el = document.createElement("div"); el.className = "part" + (e.hidden ? " hid" : ""); el.dataset.part = name;
    el.innerHTML = `<span>${PART_LABEL[name] ?? name}</span><span class="eye" title="${tr("Ẩn / hiện · H")}">${icon(e.hidden ? "unlock" : "eye", 18)}</span>`;
    el.onclick = (ev) => { if ((ev.target as HTMLElement).closest(".eye")) { toggleHide(name); return; } select(name); };
    box.appendChild(el);
  }
  markMods();
}
function markMods() {
  document.querySelectorAll<HTMLElement>(".part").forEach((el) => el.classList.toggle("mod", !isIdent(rig[cur]?.[el.dataset.part!])));
}
function toggleHide(name: string) {
  const e = parts.get(name); if (!e) return;
  e.hidden = !e.hidden; e.node.visible = !e.hidden;
  if (e.hidden && sel === name) tc.detach(); else if (!e.hidden && sel === name) tc.attach(e.wrap);
  buildPartList(); select(sel);
}
function applyOptions() {
  for (const [name, e] of parts) {
    const m = e.mesh.material as THREE.MeshStandardMaterial;
    m.wireframe = opt.wire; m.opacity = opt.ghost && name !== sel ? 0.22 : 1; m.depthWrite = !(opt.ghost && name !== sel);
    e.pivot.visible = opt.pivot; e.ghost.visible = opt.ref;
  }
  grid.visible = opt.grid;
  tc.setSpace(opt.local ? "local" : "world");
  const rot = tc.mode === "rotate";
  tc.setTranslationSnap(opt.snap ? 0.01 : null); tc.setRotationSnap(opt.snap ? THREE.MathUtils.degToRad(5) : null); tc.setScaleSnap(opt.snap ? 0.05 : null);
  void rot;
}

// ---------- inspector ----------
const NUMS = [...document.querySelectorAll<HTMLInputElement>(".num")];
function fillInspector() {
  const e = sel ? parts.get(sel) : undefined;
  for (const inp of NUMS) {
    inp.disabled = !e;
    if (!e) { inp.value = ""; continue; }
    const t = readXf(e); const k = inp.dataset.k!; const i = +k[1];
    inp.value = k[0] === "p" ? t.p[i].toFixed(3) : k[0] === "r" ? THREE.MathUtils.radToDeg(t.r[i]).toFixed(1) : t.s[i].toFixed(3);
  }
}
for (const inp of NUMS) inp.addEventListener("change", () => {
  const e = sel ? parts.get(sel) : undefined; if (!e) return;
  const v = parseFloat(inp.value.replace(",", ".")); if (!isFinite(v)) { fillInspector(); return; }
  pushHistory();
  const t = readXf(e); const k = inp.dataset.k!; const i = +k[1];
  if (k[0] === "p") t.p[i] = v; else if (k[0] === "r") t.r[i] = THREE.MathUtils.degToRad(v); else t.s[i] = Math.abs(v) < 1e-3 ? 1e-3 * Math.sign(v || 1) : v;
  commit(sel!, t);
});
inpKeys();
function inpKeys() { NUMS.forEach((inp) => inp.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter") inp.blur(); if (ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); const step = (inp.dataset.k![0] === "r" ? 1 : 0.01) * (ev.shiftKey ? 10 : 1) * (ev.key === "ArrowUp" ? 1 : -1); inp.value = (parseFloat(inp.value) + step).toFixed(3); inp.dispatchEvent(new Event("change")); } })); }

/** Ghi phép biến đổi mới của bộ phận (và bộ phận đối xứng nếu bật) */
function commit(name: string, t: PartXf) {
  rig[cur] ??= {}; rig[cur][name] = clone(t);
  const e = parts.get(name); if (e) applyXf(e, t);
  const mo = MIRROR_OF[name];
  if (opt.mirror && mo && parts.has(mo)) { const mt = mirrorXf(t); rig[cur][mo] = mt; applyXf(parts.get(mo)!, mt); }
  fillInspector(); markMods(); refreshStatus();
}
/** Đối xứng qua mặt phẳng x=0: x đảo dấu; xoay quanh y,z đảo dấu */
const mirrorXf = (t: PartXf): PartXf => ({ p: [-t.p[0], t.p[1], t.p[2]], r: [t.r[0], -t.r[1], -t.r[2]], s: [...t.s] as PartXf["s"] });

tc.addEventListener("mouseDown", () => pushHistory());
tc.addEventListener("objectChange", () => { const e = sel ? parts.get(sel) : undefined; if (e) commit(sel!, readXf(e)); });

// ---------- thanh công cụ ----------
function setMode(m: "translate" | "rotate" | "scale") {
  tc.setMode(m);
  for (const k of ["translate", "rotate", "scale"]) $(`m-${k}`).classList.toggle("on", k === m);
  applyOptions();
}
$("m-translate").onclick = () => setMode("translate"); $("m-rotate").onclick = () => setMode("rotate"); $("m-scale").onclick = () => setMode("scale");
const tSpace = $("t-space"); tSpace.onclick = () => toggleSpace();
function toggleSpace() { opt.local = !opt.local; tSpace.querySelector<HTMLElement>("i.ic")!.style.setProperty("--i", `url(/assets/icons/${opt.local ? "ed-local" : "target"}.png)`); tSpace.classList.toggle("on", !opt.local); applyOptions(); }
const bind = (id: string, key: keyof typeof opt, cls = true) => { const el = $(id); el.onclick = () => { (opt[key] as boolean) = !opt[key]; if (cls) el.classList.toggle("on", opt[key] as boolean); applyOptions(); }; };
bind("t-snap", "snap"); bind("t-mirror", "mirror");
for (const [id, key] of [["o-ghost", "ghost"], ["o-wire", "wire"], ["o-pivot", "pivot"], ["o-grid", "grid"], ["o-ref", "ref"]] as const) bind(id, key);

function flip(axis: 0 | 1 | 2) {
  const e = sel ? parts.get(sel) : undefined; if (!e) return;
  pushHistory();
  const before = readXf(e);
  // lật quanh tâm bộ phận (không đổi chỗ): scale_axis *= -1 rồi bù vị trí để tâm lưới đứng yên
  const c = e.center.clone();
  const m0 = new THREE.Matrix4().compose(e.wrap.position, e.wrap.quaternion, e.wrap.scale);
  const wc0 = c.clone().applyMatrix4(m0);
  const s = [...before.s] as PartXf["s"]; s[axis] = -s[axis];
  const m1 = new THREE.Matrix4().compose(e.wrap.position, e.wrap.quaternion, new THREE.Vector3(...s));
  const wc1 = c.clone().applyMatrix4(m1);
  const p = new THREE.Vector3(...before.p).add(wc0.sub(wc1));
  commit(sel!, { p: p.toArray() as PartXf["p"], r: before.r, s });
  toast(`Đã lật ${PART_LABEL[sel!] ?? sel} theo trục ${"XYZ"[axis]}`, "ok");
}
$("f-x").onclick = () => flip(0); $("f-y").onclick = () => flip(1); $("f-z").onclick = () => flip(2);

function setRig(str: string) { rig = JSON.parse(str); if (cur) { for (const [n, e] of parts) applyXf(e, rig[cur]?.[n] ?? IDENT); fillInspector(); markMods(); refreshStatus(); } }
function undo() { if (animOn) { tuneHist(tuneUndo, tuneRedo); return; } if (!undoStack.length) return; redoStack.push(JSON.stringify(rig)); setRig(undoStack.pop()!); }
function redo() { if (animOn) { tuneHist(tuneRedo, tuneUndo); return; } if (!redoStack.length) return; undoStack.push(JSON.stringify(rig)); setRig(redoStack.pop()!); }
$("undo").onclick = undo; $("redo").onclick = redo;
$("reset-part").onclick = () => { if (!sel) return; pushHistory(); commit(sel, clone(IDENT)); if (opt.mirror && MIRROR_OF[sel]) commit(MIRROR_OF[sel], clone(IDENT)); toast(tr("Đã đặt lại bộ phận")); };
$("reset-all").onclick = () => { pushHistory(); rig[cur] = {}; for (const e of parts.values()) applyXf(e, IDENT); fillInspector(); markMods(); refreshStatus(); toast(tr("Đã đặt lại cả thú")); };
$("copy-lr").onclick = () => { const mo = sel ? MIRROR_OF[sel] : undefined; const e = sel ? parts.get(sel) : undefined; if (!sel || !mo || !e) { toast(tr("Bộ phận này không có bên đối diện"), "bad"); return; } pushHistory(); const t = mirrorXf(readXf(e)); rig[cur][mo] = t; applyXf(parts.get(mo)!, t); markMods(); refreshStatus(); toast(`Đã sao ${PART_LABEL[sel]} → ${PART_LABEL[mo]} (đối xứng)`, "ok"); };

async function save() {
  const out = cleaned(rig); const body = JSON.stringify(out, null, 1) + "\n";
  try {
    const r = await fetch("/__rig/save", { method: "POST", headers: { "content-type": "application/json" }, body });
    if (!r.ok) throw new Error(await r.text());
    savedStr = JSON.stringify(out);
    if (tuneDirty()) {
      const ct = cleanTune(tune);
      const r2 = await fetch("/__anim/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ct, null, 1) + "\n" });
      if (!r2.ok) throw new Error(await r2.text());
      savedTuneStr = JSON.stringify(ct);
    }
    refreshStatus(); toast(tr("Đã lưu (rig.json + anim.json) — tải lại game để thấy"), "ok");
  } catch (e) { toast(tr("Không ghi được file (không chạy dev server?) → đã tải về rig.json, hãy chép vào public/assets/animals/"), "bad"); download(); console.warn(e); }
}
function download() {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(cleaned(rig), null, 1) + "\n"], { type: "application/json" })); a.download = "rig.json"; a.click(); URL.revokeObjectURL(a.href);
}
$("save").onclick = save; $("dl").onclick = download;

// ---------- camera ----------
function viewDir(v: string) {
  const d = camera.position.distanceTo(orbit.target); const dirs: Record<string, [number, number, number]> = { front: [0, 0, 1], back: [0, 0, -1], right: [-1, 0, 0], left: [1, 0, 0], top: [0, 1, 0.001], persp: [0.35, 0.3, 1] };
  const v3 = new THREE.Vector3(...dirs[v]).normalize().multiplyScalar(d); camera.position.copy(orbit.target).add(v3); orbit.update();
}
document.querySelectorAll<HTMLElement>("#views button").forEach((b) => (b.onclick = () => viewDir(b.dataset.v!)));
function focusSel() { const e = sel ? parts.get(sel) : undefined; if (!e) return; const w = e.center.clone().applyMatrix4(e.wrap.matrixWorld); const off = camera.position.clone().sub(orbit.target); orbit.target.copy(w); camera.position.copy(w).add(off.setLength(2.2)); orbit.update(); }

$("focus").onclick = () => focusSel();

// ---------- sao chép thông số sang thú khác ----------
const dlg = $("copyDlg"); let scope: "part" | "all" = "part"; const picked = new Set<string>();
function buildCopyList() {
  const box = $("copyList"); box.innerHTML = "";
  for (const id of animalIds) {
    if (id === cur) continue;
    const el = document.createElement("div"); el.className = "an" + (picked.has(id) ? " pick" : ""); el.textContent = ANIMALS[id as keyof typeof ANIMALS]?.name ?? id; el.title = id;
    el.onclick = () => { picked.has(id) ? picked.delete(id) : picked.add(id); el.classList.toggle("pick", picked.has(id)); };
    box.appendChild(el);
  }
}
function openCopy() {
  picked.clear(); buildCopyList(); dlg.classList.add("show");
  const t = animOn ? ["Chép clip đang chọn", "Chép toàn bộ animation của thú (mọi clip + tâm xoay)"] : ["Bộ phận đang chọn", "Toàn bộ thú"];
  document.querySelectorAll<HTMLElement>("#scope button").forEach((b, i) => (b.title = t[i]));
}
const closeCopy = () => dlg.classList.remove("show");
$("copy").onclick = openCopy; $("cp-cancel").onclick = closeCopy;
dlg.addEventListener("pointerdown", (e) => { if (e.target === dlg) closeCopy(); });
$("cp-all").onclick = () => { animalIds.forEach((i) => i !== cur && picked.add(i)); buildCopyList(); };
$("cp-none").onclick = () => { picked.clear(); buildCopyList(); };
document.querySelectorAll<HTMLElement>("#scope button").forEach((b) => (b.onclick = () => { scope = b.dataset.s as "part" | "all"; document.querySelectorAll("#scope button").forEach((x) => x.classList.toggle("on", x === b)); }));
$("cp-ok").onclick = () => {
  if (!picked.size) { toast(tr("Chưa chọn thú nào"), "bad"); return; }
  if (animOn) { // sao chép thông số animation (anim.json) sang thú khác
    const src = tune[cur];
    if (scope === "part") {
      const nm = clipName(), ct = src?.clip?.[nm];
      if (!nm) { toast(tr("Chưa chọn clip"), "bad"); return; }
      if (isDefaultClip(ct)) { closeCopy(); toast(tr("Clip này chưa chỉnh gì nên không có gì để sao chép"), "bad"); return; }
      pushTune();
    for (const id of picked) { const t = (tune[id] ??= DEFAULT_TUNE()); (t.clip ??= {})[nm] = clone(ct!); }
      closeCopy(); refreshStatus(); toast(`Đã chép clip ${nm.replace(/_/g, " ")} sang ${picked.size} thú — bấm Lưu`, "ok");
    } else {
      if (isDefaultTune(src)) { closeCopy(); toast(tr("Thú này chưa chỉnh animation nên không có gì để sao chép"), "bad"); return; }
      pushTune();
    for (const id of picked) tune[id] = clone(src!);
      closeCopy(); refreshStatus(); toast(`Đã chép toàn bộ animation sang ${picked.size} thú — bấm Lưu`, "ok");
    }
    return;
  }
  const names = scope === "all" ? [...parts.keys()] : sel ? [sel, ...(opt.mirror && MIRROR_OF[sel] && parts.has(MIRROR_OF[sel]) ? [MIRROR_OF[sel]] : [])] : [];
  if (!names.length) { toast(tr("Chưa chọn bộ phận"), "bad"); return; }
  const diff = names.filter((n) => !isIdent(rig[cur]?.[n]));
  if (!diff.length) { closeCopy(); toast(tr("Bộ phận này chưa chỉnh gì (đang mặc định) nên không có gì để sao chép"), "bad"); return; }
  pushHistory();
  for (const id of picked) { rig[id] ??= {}; for (const n of names) { const t = rig[cur]?.[n]; if (t && !isIdent(t)) rig[id][n] = clone(t); else delete rig[id][n]; } }
  const n = picked.size, first = [...picked][0];
  closeCopy(); markMods(); refreshStatus();
  toast(`Đã chép ${diff.map((d) => PART_LABEL[d] ?? d).join(" + ")} sang ${n} thú — bấm Lưu để áp dụng`, "ok");
  if (n === 1) void loadAnimal(first);
};

// ---------- chọn bằng chuột ----------
const ray = new THREE.Raycaster(); let down: { x: number; y: number } | null = null;
renderer.domElement.addEventListener("pointerdown", (e) => { if (e.button === 0) down = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener("pointerup", (e) => {
  if (e.button !== 0 || !down || animOn) { down = null; return; } const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
  if (moved > 4 || tc.dragging || (tc as unknown as { axis: string | null }).axis) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObjects([...parts.values()].filter((p) => !p.hidden).map((p) => p.mesh), false)[0];
  select(hit ? (hit.object.userData.part as string) : sel);
});

// ---------- phím tắt ----------
let axisLock: string | null = null;
function setAxis(a: string | null) { axisLock = a; tc.showX = !a || a === "x"; tc.showY = !a || a === "y"; tc.showZ = !a || a === "z"; if (a) toast(`Khoá trục ${a.toUpperCase()}`); }
addEventListener("keydown", (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (animOn && (e.ctrlKey || e.metaKey) && (tag === "INPUT" && (e.target as HTMLInputElement).type !== "text" || (e.target as HTMLElement).classList.contains("num"))) { const kk = e.key.toLowerCase(); if (kk === "z" || kk === "y") { e.preventDefault(); (e.target as HTMLElement).blur(); kk === "y" || e.shiftKey ? redo() : undo(); return; } }
  if (tag === "INPUT" || tag === "SELECT") return;
  if (dlg.classList.contains("show")) { if (e.key === "Escape") closeCopy(); return; }
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (c && k === "y") { e.preventDefault(); redo(); return; }
  if (c && k === "s") { e.preventDefault(); void save(); return; }
  if (c) { tc.setTranslationSnap(0.01); tc.setRotationSnap(THREE.MathUtils.degToRad(5)); tc.setScaleSnap(0.05); return; }
  if (k === "g") setMode("translate"); else if (k === "r") setMode("rotate"); else if (k === "s") setMode("scale");
  else if (k === "q") toggleSpace();
  else if (k === "x" || k === "y" || k === "z") setAxis(axisLock === k ? null : k);
  else if (k === "t") setAnimMode(!animOn);
  else if (k === " " && animOn) { e.preventDefault(); $("a-play").click(); }
  else if (k === "escape") { setAxis(null); closeCopy(); }
  else if (k === "h") { if (e.altKey) parts.forEach((p, n) => { if (p.hidden) toggleHide(n); }); else if (sel) toggleHide(sel); }
  else if (k === "f") focusSel();
  else if (e.code === "Numpad1") viewDir(e.ctrlKey ? "back" : "front"); else if (e.code === "Numpad3") viewDir("right"); else if (e.code === "Numpad7") viewDir("top");
});
addEventListener("keyup", (e) => { if (!e.ctrlKey && !e.metaKey) applyOptions(); });
addEventListener("beforeunload", (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ""; } });

// ---------- danh sách thú ----------
function buildAnimalList(filter = "") {
  const box = $("animals"); box.innerHTML = "";
  const f = filter.trim().toLowerCase();
  for (const id of animalIds) {
    const nm = ANIMALS[id as keyof typeof ANIMALS]?.name ?? id;
    if (f && !(nm.toLowerCase().includes(f) || id.includes(f))) continue;
    const el = document.createElement("div"); el.className = "an" + (id === cur ? " sel" : ""); el.dataset.id = id; el.title = id; el.textContent = nm;
    el.onclick = () => { if (id !== cur) void loadAnimal(id); };
    box.appendChild(el);
  }
  refreshStatus();
}
$<HTMLInputElement>("search").addEventListener("input", (e) => buildAnimalList((e.target as HTMLInputElement).value));
$<HTMLInputElement>("search").addEventListener("keydown", (e) => e.stopPropagation());


// ---------- khởi động ----------
// ---------- test animation: phát từng clip UAL trên bản thú có xương (public/models/<id>.glb) ----------
interface AnimState { obj: THREE.Object3D; mixer: THREE.AnimationMixer; clips: THREE.AnimationClip[]; act?: THREE.AnimationAction; helper: THREE.SkeletonHelper | null; mats: THREE.Material[] }
let anim: AnimState | null = null, animOn = false, playing = true, speed = 1, wireA = false;
const SPEEDS = [1, 0.5, 0.25, 2];
const gltf = new GLTFLoader();
function disposeAnim() {
  if (!anim) return;
  scene.remove(anim.obj); if (anim.helper) scene.remove(anim.helper); anim.mixer.stopAllAction(); anim = null;
}
let animG: GLTF | null = null, tune: AnimTuneData = {}, savedTuneStr = "{}", pivKey: PivotKey = "shoulder";
let tuneUndo: string[] = [], tuneRedo: string[] = [];
const pushTune = () => { tuneUndo.push(JSON.stringify(tune)); if (tuneUndo.length > 200) tuneUndo.shift(); tuneRedo = []; refreshStatus(); };
function tuneHist(from: string[], to: string[]) {
  if (!from.length) { toast(tr("Không còn bước nào"), "bad"); return; }
  to.push(JSON.stringify(tune)); tune = JSON.parse(from.pop()!) as AnimTuneData;
  buildTunePanel(); retune(); toast(tr("Đã hoàn tác/làm lại chỉnh animation"));
}
const tuneNow = (): AnimTune => (tune[cur] ??= DEFAULT_TUNE());
const cleanTune = (d: AnimTuneData): AnimTuneData => { const o: AnimTuneData = {}; for (const [k, t] of Object.entries(d)) if (!isDefaultTune(t)) o[k] = t; return o; };
const tuneDirty = () => JSON.stringify(cleanTune(tune)) !== savedTuneStr;
function buildAnimObj(keepClip?: string, keepTime = 0) {
  if (!animG) return;
  disposeAnim();
  const obj = SkeletonUtils.clone(animG.scene);
  const t = tune[cur];
  tuneSkeleton(obj, t); scene.add(obj);
  const mats: THREE.Material[] = [];
  obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const mt = m.material as THREE.MeshStandardMaterial; mt.wireframe = wireA; mats.push(mt); m.frustumCulled = false; } });
  const helper = new THREE.SkeletonHelper(obj); helper.visible = $("a-bones").classList.contains("on"); scene.add(helper);
  anim = { obj, mixer: new THREE.AnimationMixer(obj), clips: tuneClips(animG.animations, t, restPositions(animG.scene)), helper, mats };
  playClipEd(keepClip ?? anim.clips.find((c) => c.name === "Idle_Loop")?.name ?? anim.clips[0]?.name);
  if (anim.act && keepTime) { anim.act.time = keepTime; anim.mixer.update(0); }
}
async function loadAnimModel() {
  disposeAnim(); $("clips").innerHTML = ""; animG = null;
  const id = cur;
  let g: GLTF;
  try { g = await gltf.loadAsync(`/models/${id}.glb?t=${Date.now()}`); } catch { toast(tr("Thú này chưa có bản gắn xương"), "bad"); return; }
  if (!animOn || cur !== id) return;
  animG = g;
  const box = $("clips");
  for (const c of g.animations) {
    const el = document.createElement("div"); el.className = "part"; el.dataset.clip = c.name; el.innerHTML = `<span>${c.name.replace(/_Loop$/, "").replace(/_/g, " ")}</span><i>${c.duration.toFixed(1)}s</i>`;
    el.onclick = () => playClipEd(c.name); box.appendChild(el);
  }
  buildAnimObj(); buildTunePanel();
}
let rebuildQ = 0;
function retune() {  // dựng lại thú theo chỉnh sửa, giữ nguyên clip + thời điểm đang xem
  cancelAnimationFrame(rebuildQ);
  rebuildQ = requestAnimationFrame(() => { const n = anim?.act?.getClip().name, tm = anim?.act?.time ?? 0; buildAnimObj(n, tm); markClips(); refreshStatus(); });
}
let tuneScope: "all" | "clip" = "clip", offKey: Chan = "arm";
const clipName = () => anim?.act?.getClip().name ?? "";
const clipTune = (): ClipTune => { const t = tuneNow(); t.clip ??= {}; return (t.clip[clipName()] ??= {}); };
type TRow = [string, "rot" | "foot" | "root", "hips" | "spine" | "head" | "arm" | null];
const TROWS: TRow[] = [["Hông", "rot", "hips"], ["Lưng", "rot", "spine"], ["Đầu", "rot", "head"], ["Tay", "rot", "arm"], ["Chân", "foot", null], ["Nhún", "root", null]];
const effVal = ([, kind, k]: TRow): number => {
  const g = tuneNow(), c = tuneScope === "clip" ? tune[cur]?.clip?.[clipName()] : undefined;
  return kind === "rot" ? c?.rot?.[k!] ?? g.rot[k!] : kind === "foot" ? c?.foot ?? g.foot : c?.root ?? g.root;
};
const setVal = ([, kind, k]: TRow, v: number) => {
  if (tuneScope === "clip") { const c = clipTune(); if (kind === "rot") (c.rot ??= {})[k!] = v; else c[kind] = v; }
  else { const g = tuneNow(); if (kind === "rot") g.rot[k!] = v; else g[kind] = v; }
};
const PIV: [PivotKey, string][] = [["hips", "Hông"], ["spine", "Lưng"], ["head", "Đầu"], ["shoulder", "Vai"]];
const OFFS: [Chan, string][] = [["hips", "Hông"], ["spine", "Lưng"], ["head", "Đầu"], ["arm", "Tay"], ["body", "Thân"], ["foot", "Chân"]];
const curU = () => { const a = anim?.act; if (!a) return 0; const d = a.getClip().duration; return (((a.time % d) + d) % d) / d; };
const isPos = (c: Chan) => c === "body" || c === "foot";
function upsertKey(c: ClipTune, ch: Chan, u: number, v: [number, number, number]) {
  const ks = ((c.keys ??= {})[ch] ??= []); const k = ks.find((x) => Math.abs(x.t - u) < 0.02);
  if (k) k.v = v; else { ks.push({ t: +u.toFixed(4), v }); ks.sort((a, b) => a.t - b.t); }
}
function showPlayback() {
  const button = $("a-play");
  button.innerHTML = icon(playing ? "x" : "play", 18);
  button.setAttribute("aria-pressed", String(playing));
}
function pauseAnim() { playing = false; showPlayback(); if (anim?.act) anim.act.paused = true; }
function markClips() {
  document.querySelectorAll<HTMLElement>("#clips .part").forEach((el) => el.classList.toggle("mod", !isDefaultClip(tune[cur]?.clip?.[el.dataset.clip!])));
}
let panelClip = "";
function buildTunePanel() {
  const box = $("tune"); box.innerHTML = ""; panelClip = clipName();
  const mk = (cls: string, text: string, on: boolean, fn: () => void) => { const c = document.createElement("div"); c.className = `${cls}${on ? " sel" : ""}`; c.textContent = text; c.onclick = fn; return c; };
  const sc = document.createElement("div"); sc.className = "chips"; sc.style.marginTop = "0";
  sc.append(mk("an", "Clip này", tuneScope === "clip", () => { tuneScope = "clip"; buildTunePanel(); }), mk("an", "Cả thú", tuneScope === "all", () => { tuneScope = "all"; buildTunePanel(); }));
  sc.title = tr("Chỉnh riêng clip đang chọn / chỉnh chung mọi clip của thú");
  box.appendChild(sc);
  for (const row of TROWS) {
    const r = document.createElement("div"); r.className = "tr";
    const v0 = effVal(row);
    r.innerHTML = `<b>${row[0]}</b><input type="range" min="0" max="1.5" step="0.05" value="${v0}" /><span class="v">${v0.toFixed(2)}</span>`;
    const inp = r.querySelector("input")!, out = r.querySelector(".v")!;
    let fresh = true; inp.addEventListener("change", () => { fresh = true; });
    inp.addEventListener("input", () => { if (fresh) { pushTune(); fresh = false; } setVal(row, +inp.value); out.textContent = (+inp.value).toFixed(2); retune(); });
    box.appendChild(r);
  }
  const numbers = (get: () => [number, number, number], set: (i: number, v: number) => void, step: number, digits: number) => {
    const pv = document.createElement("div"); pv.className = "pv"; const cur3 = get();
    for (let i = 0; i < 3; i++) {
      const n = document.createElement("input"); n.className = "num"; n.value = cur3[i].toFixed(digits); n.title = "xyz"[i];
      const apply = () => { const v = parseFloat(n.value); if (!Number.isNaN(v)) { pushTune(); set(i, v); retune(); } };
      n.addEventListener("change", apply);
      n.addEventListener("keydown", (ev) => { if (ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); n.value = (parseFloat(n.value) + (ev.key === "ArrowUp" ? step : -step) * (ev.shiftKey ? 5 : 1)).toFixed(digits); apply(); } });
      pv.appendChild(n);
    }
    return pv;
  };
  const chips = document.createElement("div"); chips.className = "chips";
  if (tuneScope === "all") {
    for (const [k, label] of PIV) chips.appendChild(mk("an", label, k === pivKey, () => { pivKey = k; buildTunePanel(); }));
    box.appendChild(chips);
    box.appendChild(numbers(() => tuneNow().pivot[pivKey] ?? [0, 0, 0], (i, v) => { const p = [...(tuneNow().pivot[pivKey] ?? [0, 0, 0])] as [number, number, number]; p[i] = v; tuneNow().pivot[pivKey] = p; }, 0.01, 3));
  } else {
    chips.style.flexWrap = "wrap";
    for (const [k, label] of OFFS) { const c = mk("an", label, k === offKey, () => { offKey = k; buildTunePanel(); }); c.style.flex = "1 0 30%"; if (tune[cur]?.clip?.[clipName()]?.keys?.[k]?.length) c.textContent = `${label} ◆`; chips.appendChild(c); }
    box.appendChild(chips);
    const ct = () => clipTune();
    box.appendChild(numbers(() => chanAt(tune[cur]?.clip?.[clipName()], offKey, curU()), (i, v) => {
      if (ct().keys?.[offKey]?.length) pauseAnim(); const c = ct(); const val = chanAt(c, offKey, curU()); val[i] = v;
      if (c.keys?.[offKey]?.length) upsertKey(c, offKey, curU(), val); else if (isPos(offKey)) (c.pos ??= {})[offKey as "body" | "foot"] = val; else (c.off ??= {})[offKey as "hips"] = val;
    }, isPos(offKey) ? 0.01 : 1, isPos(offKey) ? 3 : 1));
    const kr = document.createElement("div"); kr.className = "keys";
    const add = document.createElement("button"); add.className = "ib sm txt on"; add.textContent = "◆"; add.title = tr("Thêm key tại thời điểm đang xem (giữ giá trị hiện tại)");
    add.onclick = () => { pauseAnim(); pushTune(); const c = ct(); upsertKey(c, offKey, curU(), chanAt(c, offKey, curU())); buildTunePanel(); retune(); };
    const del = document.createElement("button"); del.className = "ib sm txt"; del.textContent = "◇"; del.title = tr("Xoá key gần thời điểm đang xem");
    del.onclick = () => { const c = ct(), ks = c.keys?.[offKey]; if (!ks?.length) return; pushTune(); const u = curU(); let bi = 0; ks.forEach((k, i) => { if (Math.abs(k.t - u) < Math.abs(ks[bi].t - u)) bi = i; }); ks.splice(bi, 1); buildTunePanel(); retune(); };
    kr.append(add, del);
    const dur = anim?.act?.getClip().duration ?? 1;
    for (const k of tune[cur]?.clip?.[clipName()]?.keys?.[offKey] ?? []) {
      const kc = document.createElement("div"); kc.className = "an kc"; kc.textContent = `${(k.t * dur).toFixed(2)}s`;
      kc.onclick = () => { if (!anim?.act) return; pauseAnim(); anim.act.time = k.t * dur; anim.mixer.update(0); ($("a-t") as HTMLInputElement).value = String(Math.round(k.t * 1000)); buildTunePanel(); };
      kr.appendChild(kc);
    }
    box.appendChild(kr);
  }
  const row = document.createElement("div"); row.className = "row";
  row.innerHTML = `<button class="ib sm bad" id="tune-reset" data-icon="trash" data-icon-size="22" title="${tuneScope === "clip" ? "Đặt lại clip này" : "Đặt lại cả thú"}"></button>`;
  box.appendChild(row); hydrateIcons(box);
  $("tune-reset").onclick = () => { pushTune(); if (tuneScope === "clip") { const t = tune[cur]; if (t?.clip) delete t.clip[clipName()]; } else delete tune[cur]; buildTunePanel(); retune(); };
  markClips();
}
function playClipEd(name?: string) {
  if (!anim || !name) return;
  const clip = anim.clips.find((c) => c.name === name); if (!clip) return;
  anim.mixer.stopAllAction();
  const a = anim.mixer.clipAction(clip); a.reset(); a.setLoop(name.endsWith("_Loop") ? THREE.LoopRepeat : THREE.LoopRepeat, Infinity); a.play(); a.paused = !playing; anim.act = a;
  document.querySelectorAll<HTMLElement>("#clips .part").forEach((el) => el.classList.toggle("sel", el.dataset.clip === name));
  $("h-part").textContent = name;
  if (animOn && tuneScope === "clip" && $("tune").childElementCount && name !== panelClip) buildTunePanel();
}
function setAnimMode(on: boolean) {
  animOn = on; refreshStatus(); document.body.classList.toggle("anim", on); $("m-anim").classList.toggle("on", on);
  tc.detach(); root.visible = !on;
  if (on) { void loadAnimModel(); } else { disposeAnim(); select(sel ?? (parts.has("head") ? "head" : null)); }
}
$("m-anim").onclick = () => setAnimMode(!animOn);
$("a-play").onclick = () => { playing = !playing; showPlayback(); if (anim?.act) anim.act.paused = !playing; };
$("a-speed").onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $("a-speed").textContent = `${speed}×`; };
$("a-t").addEventListener("input", () => {
  if (!anim?.act) return;
  pauseAnim();
  anim.act.time = (+($("a-t") as HTMLInputElement).value / 1000) * anim.act.getClip().duration; anim.mixer.update(0);
  if (tuneScope === "clip" && document.activeElement?.id === "a-t") buildTunePanel();
});
$("a-under").onclick = () => { const d = camera.position.distanceTo(orbit.target); camera.position.set(orbit.target.x + 0.6, orbit.target.y - d * 0.55, orbit.target.z + d * 0.75); orbit.update(); };
$("a-wire").onclick = () => { wireA = !wireA; $("a-wire").classList.toggle("on", wireA); anim?.mats.forEach((m) => ((m as THREE.MeshStandardMaterial).wireframe = wireA)); };
$("a-bones").onclick = () => { const on = $("a-bones").classList.toggle("on"); if (anim?.helper) anim.helper.visible = on; };

// ---------- gizmo kéo/xoay khớp ngay trên thú (chế độ animation) ----------
const tcA = new TransformControls(camera, renderer.domElement);
tcA.setSize(0.7); scene.add(tcA.getHelper());
const proxy = new THREE.Object3D(); scene.add(proxy);
tcA.addEventListener("dragging-changed", (e) => { orbit.enabled = !(e as unknown as { value: boolean }).value; });
const GB_ALL: Record<string, string> = { hips: "hips", spine: "spine", head: "head", shoulder: "shoulderR" };
const GB_CLIP: Record<string, string> = { hips: "hips", spine: "spine", head: "head", arm: "shoulderR", body: "hips", foot: "footR" };
const gizBoneName = () => (tuneScope === "all" ? GB_ALL[pivKey] : GB_CLIP[offKey]);
const gizRot = () => tuneScope === "clip" && !isPos(offKey);
const gizVal = (): [number, number, number] => (tuneScope === "all" ? [...(tuneNow().pivot[pivKey] ?? [0, 0, 0])] as [number, number, number] : chanAt(tune[cur]?.clip?.[clipName()], offKey, curU()));
const parentQ = (b: THREE.Object3D) => b.parent!.getWorldQuaternion(new THREE.Quaternion());
let gdrag: { p0: THREE.Vector3; v0: [number, number, number]; inv: THREE.Quaternion } | null = null;
function syncGizmo() {
  const b = anim?.obj.getObjectByName(gizBoneName());
  if (!b || !b.parent) { if (tcA.object) tcA.detach(); return; }
  if (tcA.dragging || gdrag) return;
  anim!.obj.updateMatrixWorld(true);
  const rot = gizRot();
  tcA.setMode(rot ? "rotate" : "translate"); tcA.setSpace(rot ? "local" : "world");
  b.getWorldPosition(proxy.position);
  if (rot) { const v = gizVal(), e = new THREE.Euler(THREE.MathUtils.degToRad(v[0]), THREE.MathUtils.degToRad(v[1]), THREE.MathUtils.degToRad(v[2]), "XYZ"); proxy.quaternion.copy(parentQ(b)).multiply(new THREE.Quaternion().setFromEuler(e)); }
  else proxy.quaternion.identity();
  if (tcA.object !== proxy) tcA.attach(proxy);
}
function writeVal(v: [number, number, number]) {
  if (tuneScope === "all") tuneNow().pivot[pivKey] = v;
  else { const c = clipTune(); if (c.keys?.[offKey]?.length) upsertKey(c, offKey, curU(), v); else if (isPos(offKey)) (c.pos ??= {})[offKey as "body" | "foot"] = v; else (c.off ??= {})[offKey as RotKey] = v; }
  retune();
}
tcA.addEventListener("mouseDown", () => {
  const b = anim?.obj.getObjectByName(gizBoneName()); if (!b?.parent) return;
  pauseAnim(); pushTune();
  gdrag = { p0: proxy.position.clone(), v0: gizVal(), inv: parentQ(b).invert() };
});
tcA.addEventListener("objectChange", () => {
  if (!gdrag) return;
  if (gizRot()) {
    const e = new THREE.Euler().setFromQuaternion(gdrag.inv.clone().multiply(proxy.quaternion), "XYZ");
    writeVal([THREE.MathUtils.radToDeg(e.x), THREE.MathUtils.radToDeg(e.y), THREE.MathUtils.radToDeg(e.z)]);
  } else {
    const d = proxy.position.clone().sub(gdrag.p0).applyQuaternion(gdrag.inv);
    writeVal([gdrag.v0[0] + d.x, gdrag.v0[1] + d.y, gdrag.v0[2] + d.z]);
  }
});
tcA.addEventListener("mouseUp", () => { gdrag = null; buildTunePanel(); });
const animClock = new THREE.Clock();
function tickAnim() {
  const dt = animClock.getDelta();
  if (!animOn || !anim?.act) { if (tcA.object) tcA.detach(); return; }
  if (playing) anim.mixer.update(dt * speed);
  const d = anim.act.getClip().duration, t = ((anim.act.time % d) + d) % d;
  if (playing) ($("a-t") as HTMLInputElement).value = String(Math.round((t / d) * 1000));
  $("a-tm").textContent = `${t.toFixed(2)} / ${d.toFixed(2)}s`;
  syncGizmo();
}

(async function init() {
  initI18n(false);
  hydrateIcons(document);
  document.querySelectorAll<HTMLElement>("i[data-i]").forEach((el) => { el.style.setProperty("--i", `url(/assets/icons/${el.dataset.i}.png)`); el.style.width = el.style.height = "20px"; el.style.color = "#6c6f8c"; });
  try { rig = (await fetch(`/assets/animals/rig.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {}))) as RigData; } catch { rig = {}; }
  savedStr = JSON.stringify(cleaned(rig));
  try { tune = (await fetch(`/assets/animals/anim.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {}))) as AnimTuneData; } catch { tune = {}; }
  savedTuneStr = JSON.stringify(cleanTune(tune));
  const meta = (await fetch("/assets/animals/meta.json").then((r) => r.json())) as Record<string, unknown>;
  animalIds.push(...Object.keys(meta));
  buildAnimalList();
  const q = new URLSearchParams(location.search).get("animal");
  await loadAnimal(q && animalIds.includes(q) ? q : animalIds[0]);
  (function loop() { requestAnimationFrame(loop); tickAnim(); orbit.update(); renderer.render(scene, camera); })();
  (window as unknown as { __editor: unknown }).__editor = { get parts() { return parts; }, select, commit, get rig() { return rig; }, get tune() { return tune; }, get cam() { return camera.position.toArray(); } };
})();
