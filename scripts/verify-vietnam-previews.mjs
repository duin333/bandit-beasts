import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-static-preview-'));
assert.ok(profile.startsWith(path.join(os.tmpdir(),'bb-static-preview-')));
let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/preview.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__b0?.ready)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const {animalCard,wireSpin}=await import('/src/ui/components/BeastCard.ts');
    const host=document.createElement('div');host.innerHTML=animalCard('bear',false);document.body.append(host);wireSpin(host);
    const img=host.querySelector('img');await img.decode();const src=img.src;
    const original=HTMLCanvasElement.prototype.getContext;let contexts=0;
    HTMLCanvasElement.prototype.getContext=function(type,...args){if(type.startsWith('webgl'))contexts++;return original.call(this,type,...args);};
    host.querySelector('button').dispatchEvent(new MouseEvent('mouseenter'));
    await new Promise(r=>setTimeout(r,250));const hoverSrc=img.src;
    img.src='/missing-preview-test.png';
    for(let i=0;i<100&&!img.src.endsWith('/icon.svg');i++)await new Promise(r=>setTimeout(r,20));
    await img.decode(); const fallback=img.src.endsWith('/icon.svg');
    HTMLCanvasElement.prototype.getContext=original;host.remove();return {src,hoverSrc,contexts,fallback};
  })()`);
  assert.ok(result.src.includes('/assets/previews/beast-bear-default-high-'));assert.equal(result.src,result.hoverSrc);
  assert.equal(result.contexts,0);assert.equal(result.fallback,true);
  assert.deepEqual(cdp.events.filter(e=>e.method==='Runtime.exceptionThrown'),[]);
  fs.writeFileSync('docs/reviews/bigupdate/b3-consumers.json',JSON.stringify(result,null,2));
  console.log('static card / no hover WebGL / missing image fallback: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
