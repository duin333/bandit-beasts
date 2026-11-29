import { tr } from "../i18n/i18n";
// Trang xem thú: /?viewer=animals — chọn thú/skin/đội, phát từng clip UAL, mô phỏng trạng thái (đi/đấm/tóm/choáng), thử ragdoll, xoay camera bằng chuột.
import * as THREE from "three";
import { ANIMALS, SKINS, type AnimalId, type SkinId, type PlayerSnap } from "@bb/shared";
import type { GameScene } from "../engine/scene";
import { makeAnimal } from "../engine/scene";
import { animalParts } from "../engine/assets";
import { clipsReady, type ClipName } from "../engine/clips";
import { Ragdoll, ragdollReady, stepRagdolls } from "../engine/ragdoll";

const CLIPS: ClipName[] = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Jump_Start", "Jump_Loop", "Jump_Land", "Punch_Jab", "Punch_Cross", "Hit_Head", "Hit_Chest", "Roll", "Interact", "Dance_Loop", "PickUp_Table", "Death01", "Push_Loop", "Swim_Idle_Loop", "Crouch_Idle_Loop"];
const TEAMS = ["Đỏ", "Xanh", "Vàng", "Lục"];

export function startAnimalViewer(gs: GameScene) {
  const g: any = gs;
  if (g.show) g.show.visible = false;
  if (g.mapGroup) g.mapGroup.visible = false; // sân khấu riêng, không bị map che
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.3, 40), new THREE.MeshToonMaterial({ color: "#3a4a68" }));
  stage.position.y = -0.15; stage.receiveShadow = true; gs.scene.add(stage);
  const st = { animal: "bear" as AnimalId, skin: "" as SkinId | "", team: 0, clip: "" as ClipName | "", speed: 1, move: 0, dazed: false, punching: false, grabbing: false, yaw: 0.6, pitch: 0.22, dist: 4.6, spin: true };
  (window as any).__viewer = st;
  let view = null as ReturnType<typeof makeAnimal> | null;
  let rag: Ragdoll | null = null, ragEnd = 0, punchT = 0, dir = 1, z = 0;
  const base = new THREE.Vector3(0, 0, 0);
  const ground = () => 0;

  const rebuild = () => {
    if (rag) { rag.dead = true; rag.dispose(); rag = null; }
    if (view) { gs.scene.remove(view.root); }
    view = makeAnimal(st.animal, st.team, "", st.skin || undefined);
    (window as any).__view = view;
    view.label.visible = false;
    gs.scene.add(view.root);
    z = 0; info();
  };

  // ---- panel ----
  const css = document.createElement("style");
  css.textContent = `body.viewer > *:not(canvas):not(#viewerPanel){display:none!important}
#viewerPanel{position:fixed;left:0;top:0;bottom:0;width:250px;overflow:auto;background:#0d1522ee;color:#e8f0ff;font:13px Segoe UI,sans-serif;padding:10px;z-index:99}
#viewerPanel h4{margin:10px 0 4px;font-size:12px;color:#8fb3ff;text-transform:uppercase;letter-spacing:.06em}
#viewerPanel button{margin:2px;padding:4px 7px;border:1px solid #34507c;background:#16243a;color:#e8f0ff;border-radius:6px;cursor:pointer;font-size:12px}
#viewerPanel button.on{background:#2f6fe0;border-color:#7fb0ff}
#viewerPanel label{display:block;margin:3px 0}#viewerPanel pre{white-space:pre-wrap;color:#9fe0b0;margin:4px 0}`;
  document.head.append(css);
  document.body.classList.add("viewer");
  const panel = document.createElement("div"); panel.id = "viewerPanel"; document.body.append(panel);
  const btns = new Map<string, HTMLButtonElement[]>();
  const section = (title: string, items: [string, string][], cur: () => string, set: (v: string) => void, key: string) => {
    const h = document.createElement("h4"); h.textContent = title; panel.append(h);
    const arr: HTMLButtonElement[] = []; btns.set(key, arr);
    for (const [val, label] of items) {
      const b = document.createElement("button"); b.textContent = label; b.dataset.v = val;
      b.onclick = () => { set(val); arr.forEach((x) => x.classList.toggle("on", x.dataset.v === cur())); };
      b.classList.toggle("on", val === cur()); arr.push(b); panel.append(b);
    }
  };
  const title = document.createElement("div"); title.innerHTML = `<b>${tr("Xem thú")}</b> · ${tr("kéo chuột xoay, lăn chuột zoom")}`; panel.append(title);
  section("Thú", (Object.keys(ANIMALS) as AnimalId[]).map((a) => [a, ANIMALS[a].name ?? a]), () => st.animal, (v) => { st.animal = v as AnimalId; rebuild(); }, "animal");
  section("Skin", [["", "Gốc"], ...(Object.keys(SKINS) as SkinId[]).map((k): [string, string] => [k, SKINS[k].name])], () => st.skin, (v) => { st.skin = v as SkinId | ""; rebuild(); }, "skin");
  section("Đội", TEAMS.map((n, i): [string, string] => [String(i), n]), () => String(st.team), (v) => { st.team = +v; rebuild(); }, "team");
  section("Clip", [["", "Tự động (theo trạng thái)"], ...CLIPS.map((c): [string, string] => [c, c.replace(/_Loop$/, "").replace("_", " ")])], () => st.clip, (v) => { st.clip = v as ClipName | ""; }, "clip");
  const h = document.createElement("h4"); h.textContent = tr("Trạng thái mô phỏng (khi Tự động)"); panel.append(h);
  const mk = (label: string, init: boolean, on: (v: boolean) => void) => { const l = document.createElement("label"); const c = document.createElement("input"); c.type = "checkbox"; c.checked = init; c.onchange = () => on(c.checked); l.append(c, " " + label); panel.append(l); };
  mk("Đang đấm (lặp)", false, (v) => (st.punching = v));
  mk("Đang tóm", false, (v) => (st.grabbing = v));
  mk("Choáng", false, (v) => (st.dazed = v));
  mk("Tự quay camera", true, (v) => (st.spin = v));
  const rng = (label: string, min: number, max: number, step: number, init: number, on: (v: number) => void) => {
    const l = document.createElement("label"); l.textContent = label + " "; const r = document.createElement("input"); r.type = "range"; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(init); r.oninput = () => on(+r.value); l.append(r); panel.append(l);
  };
  rng("Tốc độ đi (m/s)", 0, 9, 0.1, 0, (v) => (st.move = v));
  rng("Tốc độ clip", 0.25, 2, 0.05, 1, (v) => (st.speed = v));
  const rb = document.createElement("button"); rb.textContent = tr("Thử ragdoll (2.5s)");
  rb.onclick = () => {
    if (!view || rag || !ragdollReady()) return;
    const v = view;
    rag = new Ragdoll(v.root, { torso: v.torso, head: v.head, armR: v.armR, armL: v.armL, footR: v.feet[0], footL: v.feet[1] }, new THREE.Vector3(3, 4, -2)); ragEnd = performance.now() + 2500;
  };
  panel.append(document.createElement("hr"), rb);
  const infoEl = document.createElement("pre"); panel.append(infoEl);
  const info = () => {
    const P = animalParts.get(st.animal); let tris = 0;
    if (P) for (const k of ["body", "belly", "armR", "armL", "footR", "footL", "tail", "extra"] as const) { const m = (P as any)[k]; if (m) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }
    infoEl.textContent = `GLB: ${P ? "có" : "KHÔNG (dựng khối)"}\nTam giác thân: ${Math.round(tris)}\nClip tải: ${clipsReady() ? "có" : "chưa"} · Rapier: ${ragdollReady() ? "có" : "chưa"}`;
  };

  // ---- camera ----
  const cvs = gs.renderer.domElement; let drag = false, lx = 0, ly = 0;
  cvs.addEventListener("pointerdown", (e) => { drag = true; lx = e.clientX; ly = e.clientY; st.spin = false; });
  addEventListener("pointerup", () => (drag = false));
  addEventListener("pointermove", (e) => { if (!drag) return; st.yaw -= (e.clientX - lx) * 0.008; st.pitch = Math.max(-0.2, Math.min(1.2, st.pitch + (e.clientY - ly) * 0.006)); lx = e.clientX; ly = e.clientY; });
  cvs.addEventListener("wheel", (e) => { e.preventDefault(); st.dist = Math.max(2.2, Math.min(14, st.dist * (1 + Math.sign(e.deltaY) * 0.08))); }, { passive: false });

  rebuild();
  const snap = (): PlayerSnap => ({ id: "v", name: "", team: st.team, animal: st.animal, p: [0, 0, 0], q: [0, 0, 0, 1], carry: 0, dazed: st.dazed, dead: false, grabbing: st.grabbing ? "x" : null, punching: false, stealing: 0, marked: false, scale: 1, bot: false } as PlayerSnap);
  gs.viewerHook = (dt, time) => {
    if (!view) return;
    const gy = ground() + 1.0;
    if (st.spin) st.yaw += dt * 0.35;
    // di chuyển qua lại để clip tự động thấy được vận tốc
    if (st.move > 0 && !st.clip) { z += dir * st.move * dt; if (Math.abs(z) > 3) dir = -dir; } else z = 0;
    view.root.position.set(0, gy, z);
    view.root.rotation.y = st.move > 0 && !st.clip ? (dir > 0 ? 0 : Math.PI) : 0;
    punchT += dt; const s = snap();
    if (st.punching) s.punching = punchT % 0.9 < 0.2;
    view.clip.force = st.clip || undefined;
    g.animateBody(view, s, time, Math.min(dt, 0.05) * st.speed);
    if (rag) {
      stepRagdolls(dt, [rag]); rag.apply();
      if (!rag.ending && performance.now() > ragEnd) rag.ending = true;
      if (rag.dead) { rag.dispose(); rag = null; }
    }
    const tgt = new THREE.Vector3(0, gy + 0.2, 0);
    gs.camera.position.set(tgt.x + Math.sin(st.yaw) * Math.cos(st.pitch) * st.dist, tgt.y + Math.sin(st.pitch) * st.dist, tgt.z + Math.cos(st.yaw) * Math.cos(st.pitch) * st.dist);
    gs.camera.lookAt(tgt);
    void base;
  };
}
