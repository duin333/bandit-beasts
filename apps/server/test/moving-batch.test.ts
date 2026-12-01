import assert from 'node:assert/strict';import test from 'node:test';import * as T from 'three';
import {batchMovingActors} from '../../web/src/engine/moving-batch';
function fixture(){
  const parent=new T.Group(),roots:T.Group[]=[],meshes:T.Mesh[]=[],joints:T.Bone[]=[];
  for(let i=0;i<3;i++){
    const root=new T.Group();parent.add(root);roots.push(root);const geometry=new T.BoxGeometry(1,2,1),material=new T.MeshStandardMaterial({color:i===0?0xff0000:0x0000ff});
    let mesh:T.Mesh;
    if(i===0){
      const bone=new T.Bone(),child=new T.Bone();child.position.y=1;bone.add(child);root.add(bone);joints.push(child);
      const count=geometry.attributes.position.count,indices=new Uint16Array(count*4),weights=new Float32Array(count*4);for(let j=0;j<count;j++){indices[j*4]=geometry.attributes.position.getY(j)>0?1:0;weights[j*4]=1;}
      geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      const rig=new T.SkinnedMesh(geometry,material);rig.bind(new T.Skeleton([bone,child]),new T.Matrix4());mesh=rig;
    }else{mesh=new T.Mesh(geometry,material);mesh.position.y=.3;}
    root.add(mesh);meshes.push(mesh);
  }
  return {parent,roots,meshes,joints};
}
test('one moving batch preserves each independently animated/skinned/rigid world vertex',()=>{
  const original=fixture(),batched=fixture();const batches=batchMovingActors(batched.parent,batched.roots);assert.equal(batches.length,1);
  for(let frame=0;frame<20;frame++){
    for(const scene of [original,batched]){
      scene.roots.forEach((root,i)=>{root.position.set(i*4+Math.sin(frame*.2+i),i*.4,Math.cos(frame*.3+i));root.rotation.y=frame*.1+i;root.scale.setScalar(1+i*.25);});scene.joints[0].rotation.z=Math.sin(frame*.3)*.7;scene.parent.updateMatrixWorld(true);
    }
    const expected=original.meshes.flatMap(mesh=>Array.from(mesh.geometry.index!.array,index=>mesh.getVertexPosition(index,new T.Vector3()).applyMatrix4(mesh.matrixWorld)));
    const merged=batches[0];merged.skeleton.update();assert.equal(merged.geometry.attributes.position.count,expected.length);
    for(let i=0;i<expected.length;i++)assert.ok(merged.getVertexPosition(i,new T.Vector3()).applyMatrix4(merged.matrixWorld).distanceTo(expected[i])<1e-5,'frame '+frame+' vertex '+i);
  }
});
test('break-panel roots keep authoritative visibility while their batch collapses hidden geometry',()=>{
  const parent=new T.Group(),roots=[0,3].map(x=>{const mesh=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshToonMaterial({color:0xff0000}));mesh.position.x=x;parent.add(mesh);return mesh;});
  const batches=batchMovingActors(parent,roots);assert.equal(batches.length,1);roots[0].visible=false;batches[0].userData.updateMovingBatch();parent.updateMatrixWorld(true);batches[0].skeleton.update();
  const count=roots[0].geometry.index!.count,point=batches[0].getVertexPosition(0,new T.Vector3());
  for(let i=1;i<count;i++)assert.ok(batches[0].getVertexPosition(i,new T.Vector3()).distanceTo(point)<1e-6);
  roots[0].visible=true;batches[0].userData.updateMovingBatch();parent.updateMatrixWorld(true);assert.ok(batches[0].getVertexPosition(0,new T.Vector3()).distanceTo(batches[0].getVertexPosition(1,new T.Vector3()))>.1);
});

test('rigid nonuniform scales preserve inverse-transpose surface normals',()=>{
  const parent=new T.Group(),roots=[0,4].map(x=>{const group=new T.Group();group.position.x=x;group.scale.set(2,1,3);parent.add(group);group.add(new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial()));return group;});
  parent.updateMatrixWorld(true);const sources=roots.map(root=>root.children[0] as T.Mesh),expected=sources.flatMap(mesh=>{const normal=mesh.geometry.getAttribute('normal'),matrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);return Array.from({length:normal.count},(_,i)=>new T.Vector3().fromBufferAttribute(normal,i).applyNormalMatrix(matrix));});
  const merged=batchMovingActors(parent,roots)[0];parent.updateMatrixWorld(true);merged.skeleton.update();
  const normal=merged.geometry.getAttribute('normal'),indices=merged.geometry.getAttribute('skinIndex');for(let i=0;i<normal.count;i++){const index=indices.getX(i),matrix=new T.Matrix3().setFromMatrix4(merged.skeleton.bones[index].matrixWorld.clone().multiply(merged.skeleton.boneInverses[index])),actual=new T.Vector3().fromBufferAttribute(normal,i).applyMatrix3(matrix).normalize();assert.ok(actual.distanceTo(expected[i])<1e-5);}
});
