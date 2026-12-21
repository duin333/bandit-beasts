import assert from 'node:assert/strict';import test from 'node:test';import * as THREE from 'three';
import {batchPalette} from '../../web/src/engine/palette-batch';
import {createGameGltfLoader} from '../../web/src/engine/gltf-loader';

test('glTF byte indices are widened before reaching the WebGPU backend', async () => {
  const buffer = Buffer.alloc(40);
  new Float32Array(buffer.buffer, buffer.byteOffset, 9).set([0,0,0, 1,0,0, 0,1,0]);
  buffer.set([0,1,2], 36);
  const document = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: buffer.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0,0,0], max: [1,1,0] },
      { bufferView: 1, componentType: 5121, count: 3, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }], scene: 0,
  };
  const json = JSON.stringify(document);
  const jsonChunk = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4));
  const glb = Buffer.alloc(28 + jsonChunk.length + buffer.length);
  glb.write('glTF', 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(jsonChunk.length, 12);
  glb.write('JSON', 16);
  jsonChunk.copy(glb, 20);
  glb.writeUInt32LE(buffer.length, 20 + jsonChunk.length);
  glb.write('BIN\0', 24 + jsonChunk.length);
  buffer.copy(glb, 28 + jsonChunk.length);
  const { scene } = await createGameGltfLoader().parseAsync(Uint8Array.from(glb).buffer, '');
  const index = (scene.children[0] as THREE.Mesh).geometry.getIndex();
  assert.ok(index?.array instanceof Uint16Array);
  assert.deepEqual([...index.array], [0,1,2]);
});
test('palette batching preserves transformed colors and cache-owned sources',()=>{
  const root=new THREE.Group(),geometry=new THREE.BoxGeometry(1,1,1),red=new THREE.MeshStandardMaterial({color:'#ff0000'}),blue=new THREE.MeshStandardMaterial({color:'#0000ff'});root.position.x=10;
  let disposed=0;geometry.addEventListener('dispose',()=>disposed++);red.addEventListener('dispose',()=>disposed++);blue.addEventListener('dispose',()=>disposed++);
  for(const [x,material] of [[-2,red],[2,blue]] as const){const mesh=new THREE.Mesh(geometry,material);mesh.position.x=x;root.add(mesh);}
  batchPalette(root);assert.equal(root.children.length,1);assert.equal(disposed,0);
  const mesh=root.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;assert.equal(mesh.material.color.getHex(),0xffffff);assert.equal(mesh.material.vertexColors,true);
  const colors=mesh.geometry.getAttribute('color'),position=mesh.geometry.getAttribute('position');
  for(let i=0;i<colors.count;i++){assert.equal(colors.getX(i),position.getX(i)<0?1:0);assert.equal(colors.getZ(i),position.getX(i)>0?1:0);}
  assert.equal(red.color.getHex(),0xff0000);assert.equal(blue.color.getHex(),0x0000ff);
});
test('textured, transparent, emissive intensity and custom shaders remain distinct',()=>{
  const root=new THREE.Group(),geometry=new THREE.BoxGeometry(1,1,1);
  const materials=[new THREE.MeshStandardMaterial({map:new THREE.Texture()}),new THREE.MeshStandardMaterial({transparent:true}),new THREE.MeshStandardMaterial({emissive:0xff0000,emissiveIntensity:1}),new THREE.MeshStandardMaterial({emissive:0xff0000,emissiveIntensity:2}),new THREE.MeshStandardMaterial()];
  materials[4].onBeforeCompile=()=>{};for(const material of materials)root.add(new THREE.Mesh(geometry,material));batchPalette(root);assert.equal(root.children.length,5);
});
test('rigged palette merge preserves bone transforms and per-vertex skinning',()=>{
  const root=new THREE.Group(),hip=new THREE.Bone(),leg=new THREE.Bone();leg.position.y=1;hip.add(leg);root.add(hip);
  const skeleton=new THREE.Skeleton([hip,leg]),sources:THREE.SkinnedMesh[]=[];
  for(const color of [0xff0000,0x0000ff]){
    const geometry=new THREE.BoxGeometry(1,2,1),count=geometry.attributes.position.count;
    const indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
    for(let i=0;i<count;i++){indices[i*4]=geometry.attributes.position.getY(i)>0?1:0;weights[i*4]=1;}
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial({color}));root.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());sources.push(mesh);
  }
  leg.rotation.z=.6;root.updateMatrixWorld(true);skeleton.update();
  const expected=sources.flatMap(mesh=>Array.from(mesh.geometry.index!.array,index=>mesh.getVertexPosition(index,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld)));
  batchPalette(root,true);const merged=root.children.find(child=>(child as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh;
  assert.ok(merged);assert.equal(root.children.filter(child=>(child as THREE.SkinnedMesh).isSkinnedMesh).length,1);root.updateMatrixWorld(true);merged.skeleton.update();
  for(let i=0;i<expected.length;i++)assert.ok(merged.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(merged.matrixWorld).distanceTo(expected[i])<1e-6);
  assert.equal(root.getObjectByProperty('uuid',leg.uuid),leg);
});
