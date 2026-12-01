import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-frame-clock-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  const result=await cdp.evalJs(`new Promise(resolve=>{
    const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;document.body.append(canvas);const context=canvas.getContext('2d');
    const frames=[];let previous;function frame(now){if(previous!==undefined)frames.push(now-previous);previous=now;context.fillStyle=frames.length%2?'white':'black';context.fillRect(0,0,64,64);
      if(frames.length<120)return requestAnimationFrame(frame);const sorted=[...frames].sort((a,b)=>a-b);
      resolve({scope:'Standalone headless Chrome requestAnimationFrame with a changing64×64 canvas; no game/server rendering',fps:1000/(frames.reduce((a,b)=>a+b)/frames.length),medianMs:sorted[60],p95ms:sorted[114],frames:frames.length,visibility:document.visibilityState,userAgent:navigator.userAgent});
    }requestAnimationFrame(frame);
  })`);
  fs.writeFileSync('docs/reviews/bigupdate/b5-benchmark/frame-clock.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
