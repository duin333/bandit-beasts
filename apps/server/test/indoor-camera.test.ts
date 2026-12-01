import assert from 'node:assert/strict';import {test} from 'node:test';
import {constrainIndoorCamera,indoorRayLimit} from '../../web/src/engine/indoor-camera';
const map={indoorBounds:{min:[-10,0,-10] as [number,number,number],max:[10,16,10] as [number,number,number]},ceilingY:14};
test('indoor camera stays inside walls/roof after camera shake',()=>{
  const p={x:20,y:20,z:-20};constrainIndoorCamera(p,map);
  assert.deepEqual(p,{x:9.65,y:13.65,z:-9.65});
  const open={x:20,y:20,z:-20};constrainIndoorCamera(open,{});assert.deepEqual(open,{x:20,y:20,z:-20});
});
test('camera ray stops at interior bounds and roof before geometry raycast',()=>{
  assert.equal(indoorRayLimit({x:0,y:2,z:0},{x:1,y:0,z:0},30,map),9.65);
  assert.equal(indoorRayLimit({x:0,y:2,z:0},{x:0,y:1,z:0},30,map),11.65);
});
