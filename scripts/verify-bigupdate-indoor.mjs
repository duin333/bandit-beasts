import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-indoor-b-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(()=>{
    const gs=__gs,map={...__MAPS.cam_ranh_sub,props:[],zones:[],sweepers:[],levers:[],movers:[],
      boxes:[{kind:'floor',pos:[0,0,0],size:[8,1,8]},{kind:'platform',pos:[0,2,5],size:[4,1,3]}],
      indoorBounds:{min:[-10,-4,-10],max:[10,8,10]},ceilingY:8,
      indoorLight:{ambient:'#aabbcc',key:'#ffdd99',intensity:1.7,warmPoints:[[0,6,0],[4,6,0]]},
      mechanics:[{id:'floor',kind:'break_floor',boxIndices:[0],trigger:'weight',warnSec:2},
        {id:'ice',kind:'ice_cycle',periodSec:10,activeSec:5,frictionMul:.2,boxIndices:[1]},
        {id:'gate',kind:'escape_gate',openSec:5,rotateSec:10,gates:[{pos:[0,1,0],radius:2,label:'A'},{pos:[4,1,0],radius:2,label:'B'}]}]};
    gs.buildMap(map);gs.setNight(false);
    const base={round:1,tick:1,phase:'warning',phaseLeft:2};
    const floor={...base,id:'floor',kind:'break_floor',brokenMask:0,warningMask:1};
    const ice={...base,id:'ice',kind:'ice_cycle'};
    const gate={...base,id:'gate',kind:'escape_gate',activeGateIdx:0,open:false};
    gs.setArenaStates([floor,ice,gate]);
    const dynamicFloor=gs.arenaBoxes.has(0),warning=gs.arenaMarkers.get('floor')[0].visible;
    gs.setArenaStates([{...floor,tick:2,phase:'active',brokenMask:1,warningMask:0},{...ice,tick:2,phase:'active'},{...gate,tick:2,phase:'active',open:true,activeGateIdx:1}]);
    const broken=gs.arenaBoxes.get(0)?.visible===false,gateVisibility=gs.arenaMarkers.get('gate').map(marker=>marker.visible);
    gs.setArenaStates([{...floor,round:2,tick:1,phase:'idle',warningMask:0}, {...ice,round:2,tick:1,phase:'idle'}]);
    const restored=gs.arenaBoxes.get(0)?.visible===true,iceHidden=!gs.arenaMarkers.get('ice')[0].visible;
    gs.renderer.compile(gs.scene,gs.camera);
    return {dynamicFloor,warning,broken,restored,iceHidden,gateVisibility,ambient:gs.hemi.color.getHexString(),intensity:gs.hemi.intensity,fixtures:gs.mapGroup.children.filter(object=>object.isPointLight).length};
  })()`);
  assert.deepEqual(result,{dynamicFloor:true,warning:true,broken:true,restored:true,iceHidden:true,gateVisibility:[false,true],ambient:'aabbcc',intensity:1.7,fixtures:2});
  assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  fs.writeFileSync('docs/reviews/bigupdate/b1/indoor-fixture.json',JSON.stringify({scope:'Synthetic fixture; not authored indoor map acceptance',result},null,2)+'\n');
  console.log('dynamic floor warning/broken/reset + ice/gate + authored indoor lighting fixture: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
