import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

// Source geometry/materials belong to this bounded cache; stage instances own instance buffers.
let assets:Promise<THREE.Group[]>|undefined;
function load(){
  return assets??=Promise.all(['stage-deck','locker-bank'].map(async name=>{
    const {scene}=await new GLTFLoader().loadAsync(`/assets/polyfork/lineup/${name}.glb`);
    scene.updateMatrixWorld(true);
    scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.userData.shared=true;for(const material of Array.isArray(object.material)?object.material:[object.material])material.userData.shared=true;}});
    return scene;
  })).catch(error=>{assets=undefined;throw error;});
}
export async function createLineupDecor(){
  const [deck,lockers]=await load(),group=new THREE.Group();group.name='Polyfork locker room';
  const placements=[
    Array.from({length:45},(_,index)=>new THREE.Vector3((index%9-4)*2,-.6,Math.floor(index/9)-2)),
    Array.from({length:17},(_,index)=>new THREE.Vector3(index-8,0,-2)),
  ];
  [deck,lockers].forEach((source,index)=>source.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const mesh=new THREE.InstancedMesh(object.geometry,object.material,placements[index].length);
    const transform=new THREE.Matrix4();
    placements[index].forEach((position,slot)=>mesh.setMatrixAt(slot,transform.makeTranslation(...position.toArray()).multiply(object.matrixWorld)));
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
  }));
  return group;
}
export function disposeLineupDecor(group:THREE.Object3D){
  group.traverse(object=>{if(object instanceof THREE.InstancedMesh)object.dispose();});
  group.removeFromParent();
}
