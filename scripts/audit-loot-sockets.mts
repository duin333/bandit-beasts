import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ITEM_BY_ID, itemSocket } from "../packages/shared/src/loot.ts";

/** Drives the actual browser, inventory server and GameScene. Only camera/UI framing is changed for photos. */
export async function auditLootSockets({ cdp, inventory, send, until, output, probe = false }: any) {
  const cases: any[] = [], photos: any[] = [];
  const animals = ["cat", "rabbit", "bear", "elephant"];
  const items = inventory.items;
  assert.equal(items.length, 150);
  const owned = '#invBody > .inv-grid:not(.compact)';
  await until(`document.querySelectorAll('${owned} .inv-thumb img').length===150&&[...document.querySelectorAll('#invBody .inv-thumb img')].every(i=>i.complete&&i.naturalWidth>1)`, 90000);
  const thumbnails = await cdp.evalJs(`({total:document.querySelectorAll('${owned} .inv-thumb img').length,glb:[...document.querySelectorAll('${owned} img[data-glb]')].filter(i=>i.src.startsWith('data:image/png')).length,nft:document.querySelectorAll('${owned} .inv-thumb img:not([data-glb])').length,catalog:document.querySelectorAll('#invBody > .inv-grid.compact .inv-thumb img').length})`);
  assert.equal(thumbnails.glb + thumbnails.nft, 150, "Every GLB thumbnail must finish rendering; a blank 1px SVG is not a model");
  // Positive UI control for every category before the exhaustive network equipment loops.
  for (const category of ["accessory", "armor", "relic", "weapon_skin", "nft"]) {
    const item = items.find((i: any) => ITEM_BY_ID[i.itemId].category === category);
    await cdp.evalJs(`document.querySelector('[data-eq="${item.instanceId}"]').click()`);
    await until(`window.__gs.roomEquipped?.itemId===${JSON.stringify(item.itemId)}`);
  }
  console.log(`PASS thumbnails: ${JSON.stringify(thumbnails)}; five equipment UI categories`);

  const viewExpression = (mode: string) => mode === "shop" ? "window.__gs.room?.view" : "window.__gs.animals.get(window.__gs.myId)";
  async function equip(item: any, mode: string) {
    await send({ t: "equipLoot", instanceId: item.instanceId });
    const expr = viewExpression(mode), nft = ITEM_BY_ID[item.itemId].category === "nft";
    await until(`(()=>{const v=${expr},n=v?.equippedNode;return v?.equippedVisual?.itemId===${JSON.stringify(item.itemId)}&&n?.isGroup${nft ? "&&n.children.some(c=>c.material?.map?.image)" : ""}})()`, 15000);
    const status = await cdp.evalJs(`(()=>{
      const v=${expr},n=v.equippedNode,s=v.sockets[${JSON.stringify(itemSocket(item.itemId))}];
      v.root.updateWorldMatrix(true,true);
      const inverse=v.root.matrixWorld.clone().invert(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let meshes=0;
      const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true};
      n.traverse(m=>{if(!m.isMesh||!visible(m))return;meshes++;m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
          const p=n.position.clone().set(x,y,z).applyMatrix4(m.matrixWorld).applyMatrix4(inverse).toArray();
          for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k])}
        }});
      let headClearance=null;
      if(v.equippedVisual.socket==='head'){
        const inv=s.matrixWorld.clone().invert();let skullTop=-Infinity,itemBottom=Infinity;
        const sample=(obj,equipment)=>obj.traverse(m=>{if(!m.isMesh||!visible(m))return;
          if(!equipment){for(let p=m;p;p=p.parent)if(p===s)return}
          m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;
          for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
            const q=n.position.clone().set(x,y,z).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
            if(equipment)itemBottom=Math.min(itemBottom,q.y);else skullTop=Math.max(skullTop,q.y);
          }});
        sample(v.model?.root??v.head,false);sample(n,true);headClearance=itemBottom-skullTop;
      }
      const nftFaces=n.children.filter(c=>c.material?.map).map(c=>({imageWidth:c.material.map.image?.width,imageHeight:c.material.map.image?.height,naturalWidth:c.material.map.image?.naturalWidth,naturalHeight:c.material.map.image?.naturalHeight,textureVersion:c.material.map.version,gpuUploaded:!!window.__gs.renderer.properties.get(c.material.map).__webglTexture}));
      let gpuColors=null;
      const face=n.children.find(c=>c.material?.map);
      if(face){
        const g=window.__gs,r=g.renderer,prior=r.getRenderTarget(),Target=g.post.composer.renderTarget1.constructor;
        const target=new Target(32,32),scene=new g.scene.constructor(),cam=new g.camera.constructor(34,1,0.1,10),quad=face.clone();
        quad.position.set(0,0,0);quad.rotation.set(0,0,0);quad.scale.set(1,1,1);quad.frustumCulled=false;scene.add(quad);cam.position.set(0,0,1);cam.lookAt(0,0,0);
        try{r.setRenderTarget(target);r.clear();r.render(scene,cam);const pixels=new Uint8Array(4096);r.readRenderTargetPixels(target,0,0,32,32,pixels);gpuColors=new Set(Array.from({length:1024},(_,k)=>[...pixels.slice(k*4,k*4+4)].join(','))).size}finally{r.setRenderTarget(prior);target.dispose()}
      }
      return {itemId:v.equippedVisual.itemId,animal:v.animal,socket:v.equippedVisual.socket,parentMatches:n.parent===s,visible:visible(n),meshes,min,max,size:max.map((x,k)=>x-min[k]),headClearance,nftFaces,gpuColors};
    })()`);
    assert.equal(status.parentMatches, true, `${mode}/${status.animal}/${item.itemId}: actual socket parent`);
    assert.equal(status.visible, true, `${mode}/${status.animal}/${item.itemId}: visible model ancestry`);
    assert.ok(status.meshes > 0 && status.size.every(Number.isFinite), `${item.itemId}: actual finite GLB/NFT geometry`);
    assert.ok(Math.max(...status.size) > 0.02 && Math.max(...status.size) < 2, `${item.itemId}: normalized wearable dimensions`);
    assert.ok([...status.min, ...status.max].every((n: number) => Math.abs(n) < 3), `${item.itemId}: wearable stays near its animal`);
    if(status.headClearance!==null) assert.ok(status.headClearance>=-0.02, `${mode}/${status.animal}/${item.itemId}: accessory penetrates skull (${status.headClearance.toFixed(3)}m clearance)`);
    if(nft) assert.ok(status.gpuColors>16, `${mode}/${status.animal}/${item.itemId}: NFT texture is blank in actual GPU readback (${status.gpuColors} colors)`);
    cases.push({ mode, ...status }); return status;
  }
  async function photo(animal: string, mode: string, category: string, itemId: string) {
    const file = `socket-${mode}-${animal}-${category}.png`;
    if (mode === "match") await cdp.evalJs(`(()=>{const g=window.__gs,v=g.animals.get(g.myId);g.camYaw=v.root.rotation.y+${category === "armor" ? 0 : Math.PI}})()`);
    await cdp.evalJs(`document.documentElement.classList.add('socket-audit-shot')`);
    await new Promise(r => setTimeout(r, 100));
    const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(output, file), Buffer.from(shot.data, "base64"));
    await cdp.evalJs(`document.documentElement.classList.remove('socket-audit-shot')`);
    photos.push({ animal, mode, category, itemId, file });
  }
  await cdp.evalJs(`(()=>{const s=document.createElement('style');s.textContent='.socket-audit-shot .screen,.socket-audit-shot .toast,.socket-audit-shot #creator-open,.socket-audit-shot #clickToPlay{visibility:hidden!important}';document.head.append(s)})()`);
  if (probe) {
    const item = items.find((i: any) => ITEM_BY_ID[i.itemId].category === "nft");
    await cdp.evalJs(`document.querySelector('[data-go="shopScr"]').click();window.__gs.setRoom(true,'cat');window.__gs.viewerHook=(dt,time)=>{const g=window.__gs;g.drawRoom(time,dt);const v=g.room.view,p=v.root.position;v.root.rotation.y=0;v.sockets.orbit.position.set(1,0.25,0);v.sockets.orbit.rotation.set(0,0,0);g.camera.position.set(p.x+1,p.y+0.25,p.z+3.5);g.camera.lookAt(p.x+1,p.y+0.25,p.z)}`);
    await equip(item, "shop");
    await photo("cat", "probe", "nft", item.itemId);
    const info = await cdp.evalJs(`(()=>{const n=window.__gs.room.view.equippedNode;return n.children.map(m=>{const t=m.material?.map,i=t?.image;let colors=null,error=null;if(i){try{const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');g.drawImage(i,0,0,32,32);const d=g.getImageData(0,0,32,32).data;colors=new Set(Array.from({length:1024},(_,k)=>[...d.slice(k*4,k*4+4)].join(','))).size}catch(e){error=String(e)}}return{geometry:m.geometry?.type,z:m.position.z,rotationY:m.rotation.y,hasMap:!!t,width:i?.width,height:i?.height,naturalWidth:i?.naturalWidth,naturalHeight:i?.naturalHeight,colors,error,textureVersion:t?.version,gpuUploaded:t?!!window.__gs.renderer.properties.get(t).__webglTexture:false}})})()`);
    fs.writeFileSync(path.join(output, "nft-probe.json"), JSON.stringify(info, null, 2));
    console.log(JSON.stringify({ nftProbe: info }));
    await cdp.evalJs(`window.__gs.room.view.equippedNode.children[0].visible=false`);
    await photo("cat", "probe-noframe", "nft", item.itemId);
    await cdp.evalJs(`(()=>{const n=window.__gs.room.view.equippedNode;n.children[2].visible=false;const m=n.children[1].material;m.depthTest=false;m.transparent=false;m.side=2;m.needsUpdate=true})()`);
    await photo("cat", "probe-nodepth", "nft", item.itemId);
    await cdp.evalJs(`window.__gs.viewerHook=undefined;document.querySelector('[data-go="invScr"]').click();document.querySelector('[data-itab="items"]').click()`);
    return;
  }
  for (const animal of animals) {
    await cdp.evalJs(`document.querySelector('[data-go="shopScr"]').click();window.__gs.setRoom(true,${JSON.stringify(animal)});window.__gs.viewerHook=(dt,time)=>{const g=window.__gs;g.drawRoom(time,dt);const p=g.room.view.root.position;g.room.view.root.rotation.y=window.__socketAngle??0.4;g.camera.position.set(p.x+2.5,p.y+1.4,p.z+3.6);g.camera.lookAt(p.x,p.y+0.5,p.z)}`);
    const seen = new Set();
    for (const item of items) {
      await equip(item, "shop");
      const category = ITEM_BY_ID[item.itemId].category;
      if (!seen.has(category)) {
        seen.add(category);
        await cdp.evalJs(`window.__socketAngle=${category === "armor" ? Math.PI : 0.4}`);
        await photo(animal, "shop", category, item.itemId);
      }
    }
    await cdp.evalJs(`window.__gs.viewerHook=undefined`);
    console.log(`PASS shop ${animal}: ${items.length} actual models`);
  }
  for (const animal of animals) {
    await send({ t: "create", name: `Socket ${animal}`, animal, bots: true, map: "moon_base" });
    await until(`window.__serialMessages.some(m=>m.t==='lobby'&&m.players.some(p=>p.animal===${JSON.stringify(animal)}&&!p.bot))`);
    await send({ t: "start" });
    await until(`window.__gs.animals.get(window.__gs.myId)?.animal===${JSON.stringify(animal)}&&!window.__gs.orbit`, 30000);
    await cdp.evalJs(`window.__gs.camZoom=0.5;window.__gs.camPitch=0.2`);
    const seen = new Set();
    for (const item of items) {
      await equip(item, "match");
      const category = ITEM_BY_ID[item.itemId].category;
      if (!seen.has(category)) { seen.add(category); await photo(animal, "match", category, item.itemId); }
    }
    await send({ t: "equipLoot", instanceId: null });
    await until(`!window.__gs.animals.get(window.__gs.myId)?.equippedNode`);
    await send({ t: "leaveRoom" });
    await until(`window.__gs.orbit&&!window.__gs.room`, 15000);
    await cdp.evalJs(`window.__serialMessages=window.__serialMessages.filter(m=>m.t!=='lobby')`);
    console.log(`PASS match ${animal}: ${items.length} actual models and unequip`);
  }
  await cdp.evalJs(`document.querySelector('[data-go="invScr"]').click();document.querySelector('[data-itab="items"]').click()`);
  const browserMessages = cdp.events.filter((e: any) => e.method === "Runtime.exceptionThrown" || (e.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(e.params.type)));
  const report = { scope: "actual inventory equipment through isolated server; actual GameScene GLB/NFT meshes; shop camera reframed for audit photos", manualReview: "pending", animals, thumbnails, cases, photos, browserMessages };
  fs.writeFileSync(path.join(output, "socket-report.json"), JSON.stringify(report, null, 2) + "\n");
  const html = `<!doctype html><meta charset="utf-8"><title>B1.2 socket audit</title><style>body{font:15px system-ui;background:#eee}main{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}figure{margin:0}img{width:100%}h2{grid-column:1/-1}</style><h1>B1.2 · 150 items × 4 animals × shop/match</h1><p>Real equipment messages and rendered geometry. Shop camera reframed for inspection.</p><main>${["shop","match"].map(mode=>`<h2>${mode}</h2>${photos.filter(p=>p.mode===mode).map(p=>`<figure><img src="${p.file}"><figcaption>${p.animal} · ${p.category} · ${p.itemId}</figcaption></figure>`).join("")}`).join("")}</main>`;
  fs.writeFileSync(path.join(output, "sockets.html"), html);
  console.log(JSON.stringify({ scope: report.scope, cases: cases.length, thumbnails, photos: photos.length }));
}
