import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-camera-b-'));let chrome,cdp;
try{
  chrome=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(chrome.debugPort);
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');await cdp.send('Page.navigate',{url:'http://127.0.0.1:5187/map-review.html'});
  for(let i=0;i<300;i++){if(await cdp.evalJs('Boolean(window.__gs)').catch(()=>false))break;await delay(100);}
  const result=await cdp.evalJs(`(async()=>{
    const gs=__gs,vector=(...values)=>gs.camera.position.clone().set(...values);
    const {stairs}=await import('/@fs/'+${JSON.stringify(process.cwd().replaceAll('\\','/')+'/packages/shared/src/index.ts')});
    gs.reset();gs.setRoom(false);gs.setStage(false);gs.orbit=false;
    const map={...__MAPS.cam_ranh_sub,id:'custom_camera_fixture',props:[],vaults:[],zones:[],sweepers:[],levers:[],movers:[{size:[3,.4,3],from:[3,0,3],to:[3,12,3],period:8,phase:0}],mechanics:[],sky:'none',below:'void',
      indoorBounds:{min:[-10,-2,-10],max:[10,16,10]},ceilingY:16,
      indoorLight:{ambient:'#b8c4d8',key:'#ffe3b0',intensity:1.4,warmPoints:[[0,13,0],[5,13,5]]},
      boxes:[{kind:'floor',pos:[0,-.5,0],size:[20,1,20]},{kind:'wall',pos:[0,6,-4],size:[1.4,12,1.4]},
        {kind:'wall',pos:[0,16.3,0],size:[20,.6,20]},{kind:'wall',pos:[-10.3,8,0],size:[.6,16,20]},...stairs(4,-3,'z',1,2,10,.4,.7)]};
    gs.buildMap(map);gs.setNight(false);gs.activeEvents.add('quake');gs.impactTrauma=1;gs.vfx.shake=1;
    const failures=[];let cases=0;
    for(const [label,point] of [['floor',[0,1,0]],['column-edge',[.9,1,-3]],['stairs-foot',[4,1,-3]],['stairs-top',[4,5,3.3]],['elevator-top',[3,13,3]],['corner',[-9,1,-9]]]){
      for(let yaw=0;yaw<Math.PI*2;yaw+=Math.PI/8)for(const pitch of [.1,.8]){
        gs.freeCam=vector(...point);gs.camYaw=yaw;gs.camPitch=pitch;gs.camInit=false;gs.camLen=7.5;gs.impactTrauma=1;gs.vfx.shake=1;
        gs.render(1/60);const p=gs.camera.position,origin=vector(point[0],point[1]+1.4,point[2]);
        const direction=p.clone().sub(origin),distance=direction.length();direction.normalize();
        const allowed=gs.camRayLimit(origin.x,origin.y,origin.z,direction.x,direction.y,direction.z,distance);
        if(allowed<distance-.01||p.x<-9.66||p.x>9.66||p.y>14.81||p.z<-9.66||p.z>9.66)failures.push({label,yaw,pitch,distance,allowed,camera:p.toArray()});cases++;
      }
    }
    const {loadModel}=await import('/src/engine/models.ts'),{makeAnimal,disposeAnimalView}=await import('/src/engine/scene-kit.ts');await loadModel('bear');
    const animal=makeAnimal('bear',0,'Spectator target');animal.root.position.set(5,12.5,5);gs.scene.add(animal.root);gs.animals.set('camera-target',animal);
    gs.myId='spectator';gs.freeCam=null;gs.camInit=false;gs.camYaw=0;gs.camPitch=.8;gs.render(1/60);
    const spectator={model:Boolean(animal.model),followed:gs.camFocus.distanceTo(animal.root.position)<.001,roofClearance:16-gs.camera.position.y};
    gs.animals.delete('camera-target');disposeAnimalView(animal);animal.root.removeFromParent();
    gs.freeCam=vector(0,1,0);gs.camInit=false;gs.camYaw=0;gs.camPitch=.4;gs.animateMap(0,4);gs.render(1/60);
    const mapOnlyCalls=gs.renderer.info.render.calls;
    return {scope:'Authored indoor renderer fixture with real stairs/mover/roof/lamps and spectator GLB; not Wave 2 map acceptance.',cases,failures,mapOnlyCalls,spectator};
  })()`);
  fs.writeFileSync('docs/reviews/bigupdate/b1/camera-sweep.json',JSON.stringify(result,null,2)+'\n');
  assert.equal(result.failures.length,0,JSON.stringify(result.failures.slice(0,3)));assert.ok(result.mapOnlyCalls<=45);
  assert.equal(result.spectator.model,true);assert.equal(result.spectator.followed,true);assert.ok(result.spectator.roofClearance>=1.2-.001);
  const shot=await cdp.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('docs/reviews/bigupdate/b1/camera-lighting-fixture.png',Buffer.from(shot.data,'base64'));
  assert.deepEqual(cdp.events.filter(event=>event.method==='Runtime.exceptionThrown'),[]);
  console.log('Indoor camera sweep / column occlusion / post-shake bounds / map calls: PASS',result.cases,result.mapOnlyCalls);
}finally{cdp?.ws.close();chrome?.proc.kill();await delay(500);await removeDirRobust(profile);}
