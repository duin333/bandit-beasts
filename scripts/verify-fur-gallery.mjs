import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { findChrome, launchChrome, connectCdp, removeDirRobust } from './render-map-thumbs.mjs';

const out = path.resolve('docs/reviews/bigupdate/b2/gallery'); fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-fur-b2-'));
assert.ok(profile.startsWith(path.join(os.tmpdir(), 'bb-fur-b2-')));
let chrome, cdp;
const results = [];
try {
  chrome = await launchChrome(findChrome(), profile, {hardware: true}); cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
  const mobile = process.argv.includes('--mobile');
  await cdp.send('Emulation.setDeviceMetricsOverride', {width: mobile?844:1280, height: mobile?390:720, deviceScaleFactor: 1, mobile});
  await cdp.send('Emulation.setTouchEmulationEnabled', {enabled:mobile});
  await cdp.send('Page.navigate', {url: 'http://127.0.0.1:5187/preview.html'});
  for(let i=0;i<300;i++) {if(await cdp.evalJs('Boolean(window.__b0?.ready)').catch(()=>false)) break; await delay(100);}
  const assets = await cdp.evalJs('({animals:__b0.animals,skins:__b0.skins})');
  for (const animal of process.argv.includes('--production-only') ? [] : assets.animals) {
    for (const skin of assets.skins) for (const shells of [0,3,5]) {
      const stats = await cdp.evalJs(`(async()=>{
        await __b0.setAsset(${JSON.stringify(animal)},${JSON.stringify(skin)});
        __b0.setShells(${shells});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return __b0.stats();
      })()`);
      assert.deepEqual(stats.errors, [], `${animal}/${skin}/${shells}`);
      assert.ok(stats.animationTime > 0); assert.ok(stats.calls > 0); assert.equal(stats.skeletonsShared, true);
      results.push(stats);
      if(skin === assets.skins[0] && shells === 5) {
        const image = await cdp.send('Page.captureScreenshot', {format:'png'});
        fs.writeFileSync(path.join(out,animal+'.png'),Buffer.from(image.data,'base64'));
      }
    }
    console.log(`${animal}: ${assets.skins.length} skins × 0/3/5 PASS`);
  }
  const production = await cdp.evalJs(`(async()=>{
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const {makeAnimal,disposeAnimalView} = await import('/src/engine/scene-kit.ts');
    const {settings,isMobilePlatform} = await import('/src/state/settings.ts');
    const {loadModel} = await import('/src/engine/models.ts');
    const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({canvas, preserveDrawingBuffer:true});
    renderer.setSize(320,240); const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff,0x556677,2));
    const camera = new THREE.PerspectiveCamera(35,4/3,0.1,30); camera.position.set(0,1,5);camera.lookAt(0,0,0);
    const quality = settings.quality, cycles=[];
    let sharedDisposed=0;
    const peer=makeAnimal('bear',0,'Peer','sakura');
    let cachedGeometry;peer.model.root.traverse(o=>{if(o.isMesh&&!cachedGeometry)cachedGeometry=o.geometry;});
    cachedGeometry.addEventListener('dispose',()=>sharedDisposed++);
    const shellCount = root => {let n=0;root.traverse(o=>{if(o.name.startsWith('fur-shell-'))n++;});return n;};
    for(let i=0;i<20;i++){
      const beast=makeAnimal('bear',0,'B2','sakura');scene.add(beast.root);
      const accessory = new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.1), new THREE.MeshToonMaterial({color:0xff0000}));
      beast.sockets.head.add(accessory);
      const counts=[];
      for(const q of ['high','medium','low']){settings.quality=q;beast.root.userData.updateAnimalFur();renderer.render(scene,camera);counts.push(shellCount(beast.model.root));}
      if(accessory.children.length)throw new Error('Fur attached to cosmetic accessory');
      if(isMobilePlatform ? counts.some(n=>n!==0) : !(counts[0]>counts[1]&&counts[1]>counts[2]&&counts[2]===0))throw new Error('Incorrect production quality switch');
      disposeAnimalView(beast);disposeAnimalView(beast);beast.root.removeFromParent();renderer.render(scene,camera);
      cycles.push({...renderer.info.memory,programs:renderer.info.programs.length});
    }
    scene.add(peer.root);renderer.render(scene,camera); const peerCalls=renderer.info.render.calls;
    disposeAnimalView(peer);peer.root.removeFromParent();
    const lineup=[];
    for(const animal of __b0.animals.slice(0,8)){
      await loadModel(animal);const beast=makeAnimal(animal,0,animal,'sakura');
      if(!beast.model)throw new Error('Missing production GLB: '+animal);
      const i=lineup.length;beast.root.position.set((i%4-1.5)*1.6,0,Math.floor(i/4)*2-1);
      scene.add(beast.root);lineup.push(beast);
    }
    camera.position.set(0,3,12);camera.lookAt(0,0,0);renderer.setSize(960,540);
    camera.aspect=960/540;camera.updateProjectionMatrix();
    const eight=[];
    for(const q of ['high','medium','low']){
      settings.quality=q;
      for(const beast of lineup){beast.root.userData.updateAnimalFur();beast.model.mixer.update(.2);}
      renderer.render(scene,camera);eight.push({quality:q,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
    }
    const image=renderer.domElement.toDataURL('image/png').split(',')[1];
    lineup.forEach(disposeAnimalView);renderer.dispose();renderer.forceContextLoss(); settings.quality=quality;
    return {cycles,sharedDisposed,peerCalls,eight,image,mobile:isMobilePlatform};
  })()`);
  assert.equal(production.sharedDisposed,0);
  assert.ok(production.peerCalls>0);
  assert.deepEqual(production.cycles.at(-1),production.cycles[2]);
  assert.equal(production.eight.length,3);
  assert.equal(production.mobile,process.argv.includes('--mobile'));
  assert.ok(production.mobile ? production.eight.every(p=>p.calls===production.eight[0].calls) : production.eight[0].calls>production.eight[1].calls&&production.eight[1].calls>production.eight[2].calls);
  fs.writeFileSync(path.join(out,production.mobile?'eight-beasts-mobile.png':'eight-beasts.png'),Buffer.from(production.image,'base64'));delete production.image;
  results.push({production}); console.log('production lifecycle/quality/cosmetic isolation: 20 cycles PASS');
  assert.deepEqual(cdp.events.filter(e=>e.method==='Runtime.exceptionThrown'),[]);
} finally {
  fs.writeFileSync(path.join(out,process.argv.includes('--mobile')?'mobile-verification.json':process.argv.includes('--production-only')?'production-verification.json':'verification.json'),JSON.stringify({date:new Date().toISOString(), combinations:results.filter(row=>typeof row.shells==='number').length, results},null,2));
  cdp?.ws.close(); chrome?.proc.kill(); await delay(500); await removeDirRobust(profile);
}
