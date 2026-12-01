import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const evidence=JSON.parse(fs.readFileSync('docs/reviews/bigupdate/b5/authoritative-phases.json','utf8')),profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-final-scenes-'));let chrome,cdp;const results=[];
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html?quality=low'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  for(const record of evidence.maps){
    const result=await cdp.evalJs(`(async()=>{
      const record=${JSON.stringify(record)},gs=__gs,map=__MAPS[record.map];gs.reset();gs.setRoom(false);gs.setStage(false);gs.buildMap(map,record.mode);await gs.mapAssetsReady;
      gs.orbit=false;gs.myId='camera-only';gs.activeEvents.add('quake');
      const points=[...map.spawns,...map.dropPoints.slice(0,2),...map.movers.slice(0,1).flatMap(mover=>[mover.from,mover.to].map(p=>[p[0],p[1]+1.5,p[2]]))];
      if(map.id==='landmark_81')points.push([0,7,0]);
      const failures=[];let cases=0,minRoofClearance=Infinity;
      for(const point of points)for(let angle=0;angle<8;angle++)for(const pitch of [.1,.8]){
        gs.freeCam=gs.camera.position.clone().set(...point);gs.camYaw=angle*Math.PI/4;gs.camPitch=pitch;gs.camInit=false;gs.camLen=7.5;gs.impactTrauma=1;gs.vfx.shake=1;gs.render(1/60);
        const p=gs.camera.position,origin=gs.camera.position.clone().set(point[0],point[1]+1.4,point[2]),dir=p.clone().sub(origin),distance=dir.length();dir.normalize();
        const allowed=gs.camRayLimit(origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,distance);
        if(allowed<distance-.015)failures.push({kind:'occlusion',point,angle,pitch,distance,allowed});
        if(map.ceilingY!==undefined){minRoofClearance=Math.min(minRoofClearance,map.ceilingY-p.y);if(map.ceilingY-p.y<1.199)failures.push({kind:'roof',point,camera:p.toArray()});}
        if(map.indoorBounds&&['x','z'].some((axis,i)=>{const slot=i*2;return p[axis]<map.indoorBounds.min[slot]+.349||p[axis]>map.indoorBounds.max[slot]-.349;}))failures.push({kind:'bounds',point,camera:p.toArray()});
        cases++;
      }
      gs.activeEvents.clear();gs.impactTrauma=0;gs.vfx.shake=0;gs.freeCam=null;gs.orbit=true;window.__cam={p:[map.half*.35,map.half*.85,map.half*1.25],l:[0,0,0]};
      return {map:map.id,mode:record.mode,cases,failures,minRoofClearance:Number.isFinite(minRoofClearance)?minRoofClearance:null,warningApplicable:record.warningApplicable};
    })()`);
    for(const phase of ['warning','active','reset']){
      const check=await cdp.evalJs(`(()=>{
        const gs=__gs,states=${JSON.stringify(record[phase])};gs.setArenaStates(states);gs.animateMap(performance.now()/1000,(states[0]?.tick??0)/60);gs.render(.016);
        const failures=[];
        for(const state of states){const def=gs.mapDef.mechanics.find(def=>def.id===state.id);
          if(state.kind==='break_floor')def.boxIndices.forEach((index,slot)=>{const floor=gs.arenaBoxes.get(index);if(!floor||floor.visible===Boolean((state.brokenMask>>>slot)&1))failures.push('floor visibility '+index);if(gs.mapDef.boxes[index].m&&floor.userData.model!==gs.mapDef.boxes[index].m)failures.push('floor must control actual GLB '+index);});
          if(state.kind==='score_ball'&&Boolean(gs.scene.getObjectByName('bb-score-ball-'+state.id)?.visible)!==(state.phase==='active'))failures.push('ball visibility');
          if(state.kind==='floating_boats')def.moverIndices.forEach((index,slot)=>{if(gs.moverViews[index].obj.position.distanceTo({x:state.positions[slot][0],y:state.positions[slot][1],z:state.positions[slot][2]})>.001)failures.push('boat position');});
        }
        return failures;
      })()`);assert.deepEqual(check,[],record.map+' '+phase);const folder='docs/reviews/bigupdate/b5/scenes/'+record.map+'/'+record.mode;fs.mkdirSync(folder,{recursive:true});const shot=await cdp.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(folder+'/'+phase+'.png',Buffer.from(shot.data,'base64'));
    }
    results.push(result);console.log(record.map,result.cases,'camera cases',result.failures.length,'failures');
  }
  const errors=cdp.events.filter(event=>event.method==='Runtime.exceptionThrown');fs.writeFileSync('docs/reviews/bigupdate/b5/final-scenes.json',JSON.stringify({scope:'Real authored maps + authoritative server phase captures. Camera collision sweep with impact/quake, 3 screenshots per map. No physical device performance assertion.',results,runtimeErrors:errors},null,2)+'\n');
  assert.deepEqual(errors,[]);assert.ok(results.every(result=>result.failures.length===0),JSON.stringify(results.filter(result=>result.failures.length)));
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
