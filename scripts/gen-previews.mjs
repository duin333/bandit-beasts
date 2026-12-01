import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {findChrome,launchChrome,connectCdp,removeDirRobust} from './render-map-thumbs.mjs';

const root=process.cwd(), publicDir=path.join(root,'apps/web/public/assets/previews');
const manifestFile=path.join(publicDir,'manifest.json');
const generatedFile=path.join(root,'apps/web/src/engine/preview-generated.ts');
const args=process.argv.slice(2);
const get=(name,fallback)=>args.find(x=>x.startsWith(name+'='))?.slice(name.length+1)??fallback;
const kind=get('--kind','all'), skinOption=get('--skins','all');
if(!['all','beast','map','mode'].includes(kind))throw new Error('--kind must be all, beast, map or mode');
const quality=get('--quality','high');
if(!['high','medium','low'].includes(quality))throw new Error('Invalid quality');
fs.mkdirSync(publicDir,{recursive:true});
const prior=fs.existsSync(manifestFile)?JSON.parse(fs.readFileSync(manifestFile,'utf8')):[];
const entries=new Map(prior.map(entry=>[JSON.stringify([entry.key.kind,entry.key.id,entry.key.skin,entry.key.quality]),entry]));
const identity=key=>JSON.stringify([key.kind,key.id,key.skin,key.quality]);
const digest=(files,extra)=>{
  const hash=crypto.createHash('sha256').update(JSON.stringify(extra));
  for(const file of [...new Set(files)].sort()){if(!fs.existsSync(file))throw new Error('Missing preview input: '+file);hash.update(file).update(fs.readFileSync(file));}
  return hash.digest('hex').slice(0,20);
};
const sharedSources=['scene-kit.ts','models.ts','skin-shader.ts','fur-shell.ts','preview-harness.ts','animtune.ts'].map(f=>path.join(root,'apps/web/src/engine',f));
sharedSources.push(path.join(root,'packages/shared/src/skins.ts'),path.join(root,'apps/web/public/assets/animals/anim.json'));
let browser,cdp,vite;
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bb-previews-'));
assert.ok(profile.startsWith(path.join(os.tmpdir(),'bb-previews-')));
let base=get('--url','');let hits=0,written=0;
async function navigate(page,condition){
  await cdp.send('Page.navigate',{url:base+page});
  for(let i=0;i<400;i++){if(await cdp.evalJs(condition).catch(()=>false))return;await delay(100);}
  throw new Error('Preview page did not become ready: '+page);
}
function cached(key){
  const entry=entries.get(identity(key));
  if(!entry||entry.key.assetHash!==key.assetHash)return false;
  const file=path.join(root,'apps/web/public',entry.src);
  if(!fs.existsSync(file))return false;
  const bytes=fs.readFileSync(file);
  if(bytes.length<1000||bytes.readUInt32BE(0)!==0x89504e47)return false;
  hits++;return true;
}
function write(key,aspect,bytes){
  assert.ok(bytes.length>1000);assert.equal(bytes.readUInt32BE(0),0x89504e47);
  const file=`${key.kind}-${key.id}-${key.skin}-${key.quality}-${key.assetHash}.png`;
  fs.writeFileSync(path.join(publicDir,file),bytes);
  entries.set(identity(key),{key,aspect,src:'/assets/previews/'+file});written++;
}
try{
  if(!base){
    base='http://127.0.0.1:5191';
    vite=spawn(process.execPath,[path.join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','5191','--strictPort'],{cwd:path.join(root,'apps/web'),windowsHide:true,stdio:'ignore'});
    for(let i=0;i<300;i++){if(vite.exitCode!==null)throw new Error('Vite failed to start; use --url=http://127.0.0.1:5173');try{if((await fetch(base+'/preview.html')).ok)break;}catch{}await delay(100);}
  }
  browser=await launchChrome(findChrome(),profile,{hardware:true});cdp=await connectCdp(browser.debugPort);
  await cdp.send('Page.enable');await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:960,height:720,deviceScaleFactor:1,mobile:false});
  if(kind==='all'||kind==='beast'){
    await navigate('/preview.html','Boolean(window.__b0?.ready)');
    const assets=await cdp.evalJs('({animals:__b0.animals,skins:__b0.skins})');
    const skins=skinOption==='all'?['default',...assets.skins]:skinOption.split(',');
    for(const skin of skins)if(skin!=='default'&&!assets.skins.includes(skin))throw new Error('Unknown skin '+skin);
    for(const animal of assets.animals){
      for(const skin of skins){
        const key={kind:'beast',id:animal,skin,quality,assetHash:digest([...sharedSources,path.join(root,'apps/web/public/models',animal+'.glb')],{animal,skin,quality})};
        if(cached(key))continue;
        const url=await cdp.evalJs(`(async()=>{await __b0.setAsset(${JSON.stringify(animal)},${JSON.stringify(skin)});__b0.setShells(${quality==='high'?5:quality==='medium'?3:0});return await __b0.capture(512,512);})()`);
        write(key,'1:1',Buffer.from(url.split(',')[1],'base64'));
      }
      console.log('beast '+animal+': ready');
    }
  }
  if(kind==='all'||kind==='map'){
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:512,height:288,deviceScaleFactor:1,mobile:false});
    await navigate('/map-review.html','Boolean(window.__gs && window.__MAPS)');
    await cdp.evalJs(`window.__pendingPreviews=0;const originalFetch=fetch;window.fetch=(...args)=>{window.__pendingPreviews++;return originalFetch(...args).finally(()=>window.__pendingPreviews--);};`);
    const maps=await cdp.evalJs('Object.getOwnPropertyNames(__MAPS).map(id=>__MAPS[id]).filter(map=>map.modes?.length)');
    for(const map of maps){
      const assetFiles=map.props?.filter(p=>p.k).map(p=>path.join(root,'apps/web/public/assets/props',p.k+'.glb'))??[];
      const sources=fs.readdirSync(path.join(root,'packages/shared/src/maps')).filter(f=>f.endsWith('.ts')).map(f=>path.join(root,'packages/shared/src/maps',f));
      const key={kind:'map',id:map.id,skin:'default',quality,assetHash:digest([...sources,...assetFiles,path.join(root,'apps/web/src/engine/scene.ts')],{map,quality})};
      if(cached(key))continue;
      await cdp.evalJs(`(async()=>{
        const gs=__gs,def=__MAPS[${JSON.stringify(map.id)}];
        gs.buildMap(def);gs.orbit=true;window.__cam={p:[def.half*.35,def.half*.85,def.half*1.25],l:[0,0,0]};
        let idle=0;for(let i=0;i<400&&idle<4;i++){await new Promise(r=>setTimeout(r,75));idle=window.__pendingPreviews===0?idle+1:0;}
        if(window.__pendingPreviews)throw new Error('Assets did not settle');
        if(__getMissingMapModels().length)throw new Error('Missing map model: '+__getMissingMapModels().join(','));
        await gs.renderer.compileAsync(gs.scene,gs.camera);gs.render(.016);
        const gl=gs.renderer.getContext(), pixels=new Uint8Array(512*288*4);gl.readPixels(0,0,512,288,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const colors=new Set();for(let i=0;i<pixels.length;i+=64)colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
        if(colors.size<8)throw new Error('Blank map preview');
      })()`);
      const shot=await cdp.send('Page.captureScreenshot',{format:'png'});write(key,'16:9',Buffer.from(shot.data,'base64'));console.log('map '+map.id+': ready');
    }
  }
  if(kind==='all'||kind==='mode'){
    await navigate('/map-review.html','Boolean(window.__gs)');
    for(const mode of ['last_stand','team_score','heist_rush','chaos_lab']){
      const models=['bear','cat','dog','rabbit','panda','fox','tiger','pig'].map(animal=>path.join(root,'apps/web/public/models',animal+'.glb'));
      const key={kind:'mode',id:mode,skin:'default',quality,assetHash:digest([...sharedSources,...models,path.join(root,'apps/web/src/engine/mode-preview.ts')],{mode,quality})};
      if(cached(key))continue;
      const data=await cdp.evalJs(`import('/src/engine/mode-preview.ts').then(module=>module.captureModePreview(__gs.renderer,${JSON.stringify(mode)},${JSON.stringify(quality)}))`);
      write(key,'16:9',Buffer.from(data.split(',')[1],'base64'));console.log('mode '+mode+': ready');
    }
  }
  const errors=cdp.events.filter(e=>e.method==='Runtime.exceptionThrown');if(errors.length)throw new Error(JSON.stringify(errors));
  const manifest=[...entries.values()].sort((a,b)=>identity(a.key).localeCompare(identity(b.key)));
  fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n');
  fs.writeFileSync(generatedFile,'// Generated by node scripts/gen-previews.mjs; do not edit.\nexport const generatedPreviews = '+JSON.stringify(manifest,null,2)+' as const;\n');
  console.log(`previews: ${written} written, ${hits} cache hits, ${manifest.length} entries`);
}finally{cdp?.ws.close();browser?.proc.kill();vite?.kill();await delay(500);await removeDirRobust(profile);}
