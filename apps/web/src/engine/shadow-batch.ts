import * as THREE from 'three';import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/** Opaque static casters share a depth submission; the color pass remains unchanged. */
export function batchStaticShadows(root:THREE.Object3D){
  root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),groups=new Map<string,{source:THREE.Material;meshes:THREE.Mesh[];parts:THREE.BufferGeometry[]}>();
  root.traverse(object=>{
    const mesh=object as THREE.Mesh,material=mesh.material as THREE.MeshStandardMaterial;
    if(!mesh.isMesh||!mesh.castShadow||!mesh.visible||(mesh as THREE.SkinnedMesh).isSkinnedMesh||(mesh as THREE.InstancedMesh).isInstancedMesh||Array.isArray(material)||!material.visible||material.transparent||material.alphaTest||material.alphaMap||material.displacementMap||mesh.customDepthMaterial||Object.keys(mesh.geometry.morphAttributes).length)return;
    const key=material.side+'|'+material.shadowSide;let group=groups.get(key);if(!group){group={source:material,meshes:[],parts:[]};groups.set(key,group);}
    const part=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();part.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));for(const name of Object.keys(part.attributes))if(name!=='position')part.deleteAttribute(name);part.clearGroups();group.parts.push(part);group.meshes.push(mesh);
  });
  for(const group of groups.values()){
    if(group.parts.length<2){group.parts.forEach(part=>part.dispose());continue;}
    const geometry=mergeGeometries(group.parts,false);group.parts.forEach(part=>part.dispose());if(!geometry)continue;
    const material=new THREE.ShaderMaterial({vertexShader:'void main(){gl_Position=vec4(2.0,2.0,2.0,1.0);}',fragmentShader:'void main(){gl_FragColor=vec4(0.0);}',colorWrite:false,depthWrite:false,side:group.source.side});material.shadowSide=group.source.shadowSide;
    const proxy=new THREE.InstancedMesh(geometry,material,1);proxy.setMatrixAt(0,new THREE.Matrix4());proxy.name='bb-static-shadow-batch';proxy.castShadow=true;
    // Shadow rendering uses one instance. Color rendering uses zero instances, so no extra submission.
    proxy.onBeforeRender=()=>{proxy.count=0;};proxy.onAfterRender=()=>{proxy.count=1;};proxy.userData.disposeShadowBatch=()=>proxy.dispose();
    group.meshes.forEach(mesh=>{mesh.castShadow=false;});root.add(proxy);
  }
}
