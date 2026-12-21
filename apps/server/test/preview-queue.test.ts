import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PreviewQueue} from '../../web/src/engine/preview-queue';

test('preview queue replaces duplicate targets and bounds work per frame',()=>{
  const queue=new PreviewQueue<object,number>(2),a={},b={},c={};
  queue.add(a,1);queue.add(a,2);queue.add(b,3);queue.add(c,4);
  const seen:number[]=[];
  queue.drain(()=>true,(_,value)=>seen.push(value),1);
  assert.deepEqual(seen,[3]);assert.equal(queue.size,1);
  queue.drain(()=>true,(_,value)=>seen.push(value),1);assert.deepEqual(seen,[3,4]);
});

test('closed views never render and clearing cancels every pending job',()=>{
  const queue=new PreviewQueue<{visible:boolean},number>(4),seen:number[]=[];
  queue.add({visible:false},1);queue.add({visible:true},2);
  queue.drain(target=>target.visible,(_,value)=>seen.push(value),1);
  assert.deepEqual(seen,[2]);assert.equal(queue.size,0);
  queue.add({visible:true},3);queue.clear();
  queue.drain(()=>true,(_,value)=>seen.push(value),1);assert.deepEqual(seen,[2]);
});
