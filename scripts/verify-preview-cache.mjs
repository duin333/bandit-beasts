import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const root=process.cwd(),source=path.resolve('apps/web/src/engine/catalog-preview.ts');
const manifest=path.resolve('apps/web/public/assets/previews/manifest.json'),lockFile=manifest+'.lock';
const original=fs.readFileSync(source),results=[];
const read=()=>JSON.parse(fs.readFileSync(manifest,'utf8')).find(entry=>entry.key.kind==='shop'&&entry.key.id==='fx-bubbles'&&entry.key.quality==='high');
const generate=()=>new Promise(resolve=>{
  const child=spawn(process.execPath,['scripts/gen-previews.mjs','--kind=shop','--ids=fx-bubbles','--url=http://127.0.0.1:5187'],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',chunk=>{output+=chunk;});child.stderr.on('data',chunk=>{output+=chunk;});
  child.on('error',error=>resolve({code:-1,output:String(error)}));child.on('close',code=>resolve({code,output}));
});
let invalidated,sourceChanged=false,lock;
try{
  const initial=read();assert.ok(initial);
  let run=await generate();assert.equal(run.code,0,run.output);assert.match(run.output,/1 cache hits/);results.push({case:'cache-hit',output:run.output.trim()});
  fs.appendFileSync(source,'\n// Preview cache invalidation verification input.\n');sourceChanged=true;
  run=await generate();assert.equal(run.code,0,run.output);assert.match(run.output,/1 written/);invalidated=read();assert.notEqual(invalidated.key.assetHash,initial.key.assetHash);
  results.push({case:'changed-render-input',oldHash:initial.key.assetHash,newHash:invalidated.key.assetHash});
  fs.writeFileSync(source,original);sourceChanged=false;
  run=await generate();assert.equal(run.code,0,run.output);assert.equal(read().key.assetHash,initial.key.assetHash);
  run=await generate();assert.equal(run.code,0,run.output);assert.match(run.output,/1 cache hits/);results.push({case:'restored-input-hit',output:run.output.trim()});
  const bytesBefore=fs.readFileSync(manifest);lock=fs.openSync(lockFile,'wx');
  run=await generate();assert.notEqual(run.code,0);assert.match(run.output,/Another preview generator holds/);assert.deepEqual(fs.readFileSync(manifest),bytesBefore);assert.ok(fs.existsSync(lockFile));
  results.push({case:'concurrent-write-refused',manifestUnchanged:true});
  fs.mkdirSync('docs/reviews/bigupdate/b3-catalog',{recursive:true});fs.writeFileSync('docs/reviews/bigupdate/b3-catalog/cache.json',JSON.stringify(results,null,2)+'\n');
  console.log('cache hit / changed renderer input / restored input / concurrent writer guard: PASS');
}finally{
  if(sourceChanged)fs.writeFileSync(source,original);
  if(lock!==undefined){fs.closeSync(lock);fs.unlinkSync(lockFile);}
  if(invalidated){
    const file=path.resolve('apps/web/public','.'+invalidated.src),directory=path.resolve('apps/web/public/assets/previews');
    if(path.dirname(file)!==directory)throw new Error('Invalidated PNG escaped output directory');
    const used=JSON.parse(fs.readFileSync(manifest,'utf8')).some(entry=>entry.src===invalidated.src);
    if(!used&&fs.existsSync(file))fs.unlinkSync(file);
  }
}
