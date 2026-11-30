import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from "./render-map-thumbs.mjs";

// node --import tsx scripts/verify-chaos-c5.mts <checkout> <C4 build> <C5 build> <output>
const [, , checkout, before, after, output] = process.argv;
if (!checkout || !before || !after || !output) throw new Error("Provide the checkout, C4/C5 web builds and output directory");
const { spawnIsolatedServer } = await import(pathToFileURL(path.resolve(checkout, "apps/server/test/e2e/harness.ts")).href);
const { SKINS } = await import(pathToFileURL(path.resolve(checkout, "packages/shared/src/skins.ts")).href);
const species = Object.keys(JSON.parse(fs.readFileSync(path.join(checkout, "apps/web/public/models/manifest.json"), "utf8")));
const skins = Object.keys(SKINS);
fs.mkdirSync(output, { recursive: true });
const server = await spawnIsolatedServer({ NO_START_AUG: "1", SPECTATOR_DELAY_SEC: "0", REPLAY_OFF: "1" });
const slots = { body_hand: "bubbles", footprint: "leaves", head: "stars" };

function renderGallery(ids: string[], phase: string) {
  const gs = (window as any).__gs;
  const renderer = gs.renderer;
  gs.render = () => {};
  for (const el of Array.from(document.body.children)) {
    if (el.id !== "game") (el as HTMLElement).style.display = "none";
  }
  const scene = new gs.scene.constructor(), camera = new gs.camera.constructor(40, innerWidth / innerHeight, 0.1, 100);
  scene.background = gs.scene.background?.isColor ? gs.scene.background.clone().set("#344257") : null;
  const light = gs.sun.clone(); light.castShadow = false; light.position.set(-5, 8, 9);
  scene.add(light, gs.hemi.clone());
  camera.position.set(0, 1.8, 19);
  camera.lookAt(0, 0.2, 0);
  const statuses = [];
  for (let i = 0; i < ids.length; i++) {
    const name = ids[i], id = phase === "skins" ? "bear" : name;
    const area = (i % 9 - (Math.min(9, ids.length) - 1) / 2) * 2.37;
    const row = (1 - Math.floor(i / 9)) * 2.25;
    const view = (window as any).__makeAnimal(id, 0, name, phase === "skins" ? name : undefined);
    if (!view.model) throw new Error("Missing real GLB " + id);
    view.label.position.y = 1.33;
    view.label.scale.set(2.05, 0.45, 1);
    view.root.position.set(area, row, 0);
    view.root.rotation.y = phase === "skins" ? 0.40 : i % 3 === 0 ? 0.73 : i % 3 === 1 ? -0.73 : 0.15;
    scene.add(view.root);
    let sealed = 0, meshes = 0, addedVertices = 0;
    view.model.root.traverse((item: any) => {
      if (!item.isSkinnedMesh) return;
      meshes++;
      sealed += item.geometry.userData.sealedSockets ?? 0;
      addedVertices += item.geometry.userData.sealedVertices ?? 0;
    });
    const init = gs.fakeSnap(id, 0);
    for (let frame = 0; frame < 13; frame++) gs.animateBody(view, init, 1 + frame / 60, 1 / 60);
    const transitions = new Set<string>();
    if (phase === "run") {
      transitions.add(view.model.current);
      for (let frame = 0; frame < 58; frame++) {
        view.root.position.y += frame < 16 ? 0.09 : frame < 32 ? -0.09 : 0;
        gs.animateBody(view, init, 2 + frame / 60, 1 / 60);
        transitions.add(view.model.current);
      }
    }
    const sample = gs.fakeSnap(id, 0, { punching: phase === "attack", dazed: phase === "daze" });
    for (let frame = 0; frame < (phase === "run" || phase === "daze" ? 24 : 7); frame++) {
      if (phase === "run") view.root.position.z = frame * 0.075;
      gs.animateBody(view, sample, 2 + frame / 60, 1 / 60);
    }
    view.root.position.z = 0;
    statuses.push({ name, sealed, meshes, addedVertices, action: view.model.current, strike: view.model.attack?.getClip().name ?? null,
      ...(phase === "run" ? { transitions: [...transitions, view.model.current] } : {}) });
  }
  renderer.info.reset();
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  const errors: number[] = [];
  let err: number;
  while ((err = gl.getError()) !== gl.NO_ERROR) errors.push(err);
  return { phase, drawCalls: renderer.info.render.calls, statuses, glErrors: errors };
}

async function run(build: string, profile: "baseline" | "gallery" | "mobile") {
  const local = await startStaticServer(path.resolve(build));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-c5-"));
  let chrome, cdp;
  try {
    chrome = await launchChrome(findChrome(), temp, { hardware: true });
    cdp = await connectCdp(chrome.debugPort);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    const mobile = profile !== "gallery";
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: mobile ? 844 : 1440, height: mobile ? 390 : 820, deviceScaleFactor: 1, mobile,
    });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    const beforeLoad = [
      'localStorage.setItem("bb.lang", "en");',
      'performance.setResourceTimingBufferSize(1000);',
      'localStorage.setItem("bb.pwa.dismissed", "1");',
      'localStorage.setItem("bb.stats", \'{"matches":2}\');',
      'localStorage.setItem("bb.settings", JSON.stringify({quality:"low",dynamicRes:false,renderScale:0.85,motionBlur:false,fpsCap:0}));',
      'window.WebSocket = class extends WebSocket { constructor() { super(' + JSON.stringify(server.wsUrl) + '); window.__auditSocket = this; } };',
    ].join("\n");
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: beforeLoad });
    await cdp.send("Page.navigate", { url: "http://127.0.0.1:" + local.port + "/" });
    const until = async (expr: string, ms = 18000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await cdp!.evalJs(expr).catch(() => false)) return;
        await delay(75);
      }
      throw new Error("Timed out " + expr);
    };
    await until('document.body.classList.contains("ready") && window.__auditSocket?.readyState === 1', 60000);
    await cdp.evalJs('window.__shaderErrors=[]; window.__gs.renderer.debug.onShaderError=(gl,p,vs,fs)=>window.__shaderErrors.push([gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)])');
    const screenshot = async (name: string) => {
      const shot = await cdp!.send("Page.captureScreenshot", { format: "jpeg", quality: 84 });
      fs.writeFileSync(path.join(output, name + ".jpg"), Buffer.from(shot.data, "base64"));
    };
    if (!mobile) {
      const ids = JSON.stringify(species);
      await until('(' + ids + ').every(id=>performance.getEntriesByType("resource").some(r=>r.name.endsWith("/models/"+id+".glb")))', 60000);
      await delay(900);
      const samples = [];
      for (const phase of ["run", "attack", "daze", "skins"]) {
        const args = JSON.stringify([phase === "skins" ? skins : species, phase]);
        const sample = await cdp.evalJs('(()=>{ const __name=value=>value; return (' + renderGallery.toString() + ')(...' + args + ') })()');
        assert.equal(sample.statuses.length, phase === "skins" ? 24 : 27);
        assert.ok(sample.statuses.every((v: any) => v.meshes === 1 && v.sealed === 5));
        if (phase === "run") for (const status of sample.statuses) {
          assert.deepEqual(status.transitions, ["Idle_Loop", "Jump_Start", "Jump_Loop", "Jump_Land", "Jog_Fwd_Loop"], status.name);
        }
        if (phase === "daze") assert.ok(sample.statuses.every((v: any) => v.action === "Hit_Head"));
        if (phase === "attack") assert.ok(sample.statuses.every((v: any) => v.strike), "every species reaches its attack overlay");
        assert.deepEqual(sample.glErrors, []);
        samples.push(sample);
        await screenshot(phase);
      }
      const errors = await cdp.evalJs("window.__shaderErrors");
      assert.deepEqual(errors, [], JSON.stringify(errors));
      return { samples, shaderErrors: errors };
    }

    if (profile === "mobile") {
      await cdp.evalJs('document.querySelector("#title [data-go=shopScr]").click();document.querySelector("#shopTabs [data-tab=skin]").click()');
      await until('!!document.querySelector("#skins [data-skin=lava]")');
      await cdp.evalJs('document.querySelector("#skins [data-skin=lava]").click()');
      await until('window.__gs.room?.view?.skin === "lava" && !!window.__gs.room.view.model', 60000);
      assert.equal(await cdp.evalJs('getComputedStyle(document.querySelector(".shop-beast-info .sbi-stats")).display'), "none");
      await cdp.evalJs('document.querySelector("#skins [data-skin=lava]").scrollIntoView({block:"nearest"})');
      await delay(400);
      await screenshot("shop-skin");
      await cdp.evalJs('document.querySelector("#shopTabs [data-tab=trail]").click()');
      for (const [slot, fx] of Object.entries(slots)) {
        await cdp.evalJs('document.querySelector(' + JSON.stringify('[data-fxslot="' + slot + '"]') + ').click()');
        const use = JSON.stringify('[data-use="fx:' + fx + '"]');
        await until('!!document.querySelector(' + use + ')');
        await cdp.evalJs('document.querySelector(' + use + ').click()');
      }
      const equipped = JSON.parse(await cdp.evalJs('localStorage.getItem("bb.fxSlots")'));
      assert.deepEqual(equipped, slots);
      await screenshot("shop-effects");
      await cdp.evalJs('document.querySelector("#shopScr [data-back]").click();document.querySelector("#title [data-go=invScr]").click();document.querySelector("#invTabs [data-itab=fx]").click()');
      await until('document.querySelectorAll("#invBody .inv-card").length === 3');
      await screenshot("inventory-effects");
    }
    await cdp.evalJs('window.__auditSocket.send(JSON.stringify(' + JSON.stringify({
      t: "create", name: "C5 verification", map: "foam_range", animal: "bear", mode: "duo", bots: true,
      fx: "bubbles", fxSlots: slots,
    }) + '))');
    await until('!document.querySelector("#lobby").classList.contains("hidden")');
    await cdp.evalJs('window.__auditSocket.send(JSON.stringify({t:"start"}))');
    await until("window.__gs.latest?.players?.length === 8 && window.__gs.animals.size >= 8", 60000);
    await until('Array.from(window.__gs.animals.values()).every(v=>!!v.model)', 60000);
    if (profile === "mobile") {
      const received = await cdp.evalJs('window.__gs.latest.players.find(p=>p.id===window.__gs.myId)?.fxSlots');
      assert.deepEqual(received, slots, "actual binary roster carries all equipped slots");
      // Exercise all skin families and the three effect layers with eight active players.
      await cdp.evalJs('(()=>{const g=window.__gs, push=g.pushSnapshot;g.pushSnapshot=function(s){for(const [i,p] of s.players.entries()){p.skin=["lava","ice","gold","neon","candy","cyber","ghost","mint"][i%8];p.fxSlots=' + JSON.stringify(slots) + ';} return push.call(this,s);};})()');
      await cdp.evalJs('(()=>{const fx=window.__gs.vfx,emit=fx.cosmeticSprite;window.__cosmeticSamples={};fx.cosmeticSprite=function(at,shape,color,opts){const label=opts.flat?"flat:"+shape:shape;window.__cosmeticSamples[label]=(window.__cosmeticSamples[label]??0)+1;return emit.call(this,at,shape,color,opts);};})()');
    }
    await delay(2800);
    const metrics = await cdp.evalJs(
      'new Promise(resolve=>{const g=window.__gs, old=g.render, times=[], start=performance.now();let peak=0,sprites=0,last=start;' +
      ' g.render=function(dt){const now=performance.now();old.call(this,dt);times.push(now-last);last=now;peak=Math.max(peak,this.renderer.info.render.calls);' +
      ' sprites=Math.max(sprites,this.vfx.sAlive);if(now-start<6800)return;g.render=old;times.shift();times.sort((a,b)=>a-b);' +
      ' const gl=this.renderer.getContext(),ext=gl.getExtension("WEBGL_debug_renderer_info");resolve({fps:1000/(times.reduce((s,t)=>s+t,0)/times.length),p95:times[Math.floor(times.length*.95)],peakDrawCalls:peak,peakSprites:sprites,players:this.latest.players.length,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,shaderErrors:window.__shaderErrors,effects:window.__cosmeticSamples});};})',
    );
    assert.deepEqual(metrics.shaderErrors, [], JSON.stringify(metrics.shaderErrors));
    if (profile === "mobile") {
      assert.ok(metrics.effects.bubble && metrics.effects["flat:paw"] && metrics.effects.star, JSON.stringify(metrics.effects));
      await screenshot("match-mobile");
    }
    return metrics;
  } finally {
    cdp?.ws.close();
    chrome?.proc.kill();
    await new Promise<void>(resolve => local.server.close(() => resolve()));
    if (path.dirname(path.resolve(temp)) === path.resolve(os.tmpdir())) await removeDirRobust(temp);
  }
}

try {
  assert.equal(species.length, 27);
  const report = { baseline: null, gallery: null, mobile: null } as Record<string, unknown>;
  const save = () => fs.writeFileSync(path.join(output, "report.json"), JSON.stringify(report, null, 2) + "\n");
  report.gallery = await run(after, "gallery"); save();
  report.baseline = await run(before, "baseline"); save();
  report.mobile = await run(after, "mobile"); save();
  console.log(JSON.stringify({ baseline: report.baseline, mobile: report.mobile, gallery: "27 rigs, 24 shader skins" }));
} finally {
  await server.close();
}
