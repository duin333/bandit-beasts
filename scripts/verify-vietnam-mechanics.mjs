import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-seven-mechanics-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(()=>{
    const gs=__gs,variants=['ball','candy','coal','fireball'];
    const map={...__MAPS.cam_ranh_sub,id:'custom_mechanics_fixture',props:[],zones:[],sweepers:[],levers:[],
      boxes:[{kind:'floor',pos:[0,0,0],size:[8,1,8]},{kind:'platform',pos:[0,3,5],size:[4,1,3]}],
      movers:[{size:[3,1,2],from:[4,0,0],to:[8,0,0],period:8,phase:0}],
      mechanics:[{id:'tide',kind:'tide_submerge',baseY:-2,peakY:1,safeY:3,periodSec:12,warnSec:2,riseSec:2,holdSec:2,pushForce:4},
        {id:'wind',kind:'wind_gust',dir:[1,0],force:8,periodSec:12,warnSec:2,activeSec:4},
        {id:'floor',kind:'break_floor',boxIndices:[0],trigger:'weight',warnSec:2},
        {id:'ice',kind:'ice_cycle',periodSec:10,activeSec:5,frictionMul:.2,boxIndices:[1]},
        {id:'boat',kind:'floating_boats',moverIndices:[0],bobAmp:.2},
        {id:'gate',kind:'escape_gate',openSec:5,rotateSec:10,gates:[{pos:[-4,1,-4],radius:2,label:'A'},{pos:[4,1,-4],radius:2,label:'B'}]},
        ...variants.map((variant,index)=>({id:variant,kind:'score_ball',variant,radius:.45,spawn:[0,1,index*2],points:5,goals:[{team:0,pos:[-8,1,index*2],size:[1,2,2]},{team:1,pos:[8,1,index*2],size:[1,2,2]}]}))]};
    gs.buildMap(map,'team_score');
    const base={round:1,tick:10,phase:'warning',phaseLeft:2};
    const states=[{...base,id:'tide',kind:'tide_submerge',waterY:.25},{...base,id:'wind',kind:'wind_gust'},
      {...base,id:'floor',kind:'break_floor',brokenMask:0,warningMask:1},{...base,id:'ice',kind:'ice_cycle'},
      {...base,id:'boat',kind:'floating_boats',positions:[[7,1,2]]},{...base,id:'gate',kind:'escape_gate',activeGateIdx:1,open:true},
      ...variants.map((id,index)=>({...base,id,kind:'score_ball',phase:'active',p:[2,1,index*2],v:[1,0,0],carrier:null}))];
    const previous=states.map(state=>state.kind==='score_ball'?{...state,tick:9,p:[0,1,state.p[2]]}:state);
    gs.setArenaStates(states,false,previous,.5);gs.animateMap(0,1);
    const balls=variants.map(id=>gs.scene.getObjectByName('bb-score-ball-'+id));
    const warning={floor:gs.arenaMarkers.get('floor')[0].visible,ice:gs.arenaMarkers.get('ice')[0].visible,wind:gs.arenaMarkers.get('wind').every(marker=>marker.visible),tide:gs.arenaMarkers.get('tide')[0].visible};
    const boat=gs.moverViews[0].obj.position.toArray(),water=gs.water.position.y;
    const ballPositions=balls.map(ball=>ball?.position.toArray()??[]),ballCount=balls.filter(Boolean).length;
    const newer=states.map(state=>({...state,round:2,tick:1}));gs.setArenaStates(newer,false,previous,.5);
    const noEpochLerp=balls[0]?.position.x;
    gs.setArenaStates(states.map(state=>state.kind==='break_floor'?{...state,tick:11,phase:'active',brokenMask:1,warningMask:0}:state));
    const broken=!gs.arenaBoxes.get(0).visible;
    gs.reset();const cleared=gs.arenaStates.length===0&&balls.every(ball=>ball&&!ball.visible)&&gs.arenaBoxes.get(0).visible;
    gs.renderer.compile(gs.scene,gs.camera);
    return {warning,boat,water,ballCount,ballPositions,noEpochLerp,broken,cleared};
  })()`);
  assert.deepEqual(result.warning,{floor:true,ice:true,wind:true,tide:true});assert.deepEqual(result.boat,[7,1,2]);assert.equal(result.water,.25);
  assert.equal(result.ballCount,4);assert.deepEqual(result.ballPositions,[[1,1,0],[1,1,2],[1,1,4],[1,1,6]]);assert.equal(result.noEpochLerp,2);assert.equal(result.broken,true,JSON.stringify(result));assert.equal(result.cleared,true,JSON.stringify(result));
  assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  fs.writeFileSync('docs/reviews/bigupdate/b1/seven-mechanics.json',JSON.stringify({scope:'Seven-primitive combined render fixture, not Wave 2 playtest',result},null,2)+'\n');
  console.log('seven mechanics / 4 ball variants / interpolation epoch / floor break / reset: PASS');
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
