import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-catalog-b-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:512,height:512,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const {previewCatalog,captureShopPreview}=await import('/src/engine/catalog-preview.ts');
    const result=[];
    for(const kind of ['frame','fx','emote']){
      const item=previewCatalog.shop.find(item=>item.cosmeticKind===kind);
      const image=await captureShopPreview(__gs,item,'high');
      result.push({kind,id:item.id,image});
    }
    let invalidRejected=false;try{await captureShopPreview(__gs,{id:'forged',cosmeticKind:'frame',cosmeticId:'__proto__'},'high');}catch{invalidRejected=true;}
    return {captures:result,achievements:previewCatalog.achievements.length,invalidRejected};
  })()`);
  assert.equal(result.invalidRejected,true);assert.equal(result.achievements,17); // 9 daily + 8 weekly definitions.
  fs.mkdirSync('docs/reviews/bigupdate/b3-catalog',{recursive:true});
  for(const item of result.captures){const bytes=Buffer.from(item.image.split(',')[1],'base64');assert.ok(bytes.length>1000);assert.equal(bytes.readUInt32BE(0),0x89504e47);fs.writeFileSync(`docs/reviews/bigupdate/b3-catalog/${item.kind}.png`,bytes);delete item.image;}
  assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  fs.writeFileSync('docs/reviews/bigupdate/b3-catalog/smoke.json',JSON.stringify(result,null,2)+'\n');
  console.log('shop frame/FX/emote GLB captures + canonical achievement catalogue + invalid rejection: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
