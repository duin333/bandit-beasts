import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Bake diffuse colors of compatible stock materials; retain all lighting/material factors. */
export function batchPalette(root:THREE.Object3D, includeRigged=false){
  root.updateMatrixWorld(true);
  const inverseRoot=root.matrixWorld.clone().invert();
  const buckets=new Map<string,{source:THREE.MeshStandardMaterial;shadow:boolean;receive:boolean;parts:{mesh:THREE.Mesh;geometry:THREE.BufferGeometry}[]}>();
  root.traverse(object=>{
    const mesh=object as THREE.Mesh,material=mesh.material as THREE.MeshStandardMaterial;
    const skinned=(mesh as THREE.SkinnedMesh).isSkinnedMesh;
    if(!mesh.isMesh||(skinned&&(!includeRigged||mesh.children.length>0))||(mesh as THREE.InstancedMesh).isInstancedMesh||Array.isArray(material)||!['MeshStandardMaterial','MeshBasicMaterial','MeshToonMaterial'].includes(material.type)||!mesh.visible||Object.keys(mesh.geometry.morphAttributes).length)return;
    if(material.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile||material.transparent||material.opacity!==1||material.alphaTest||Object.entries(material).some(([key,value])=>key!=='gradientMap'&&value instanceof THREE.Texture))return;
    const signature=material.toJSON() as any;delete signature.uuid;delete signature.name;delete signature.color;delete signature.userData;
    signature.vertexColors=true;
    const night=material.name.startsWith('pf-night-');
    if(night){signature.emissive=0xffffff;signature.emissiveIntensity=material.emissiveIntensity===0?0:1;}
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    const localMatrix=inverseRoot.clone().multiply(mesh.matrixWorld);
    if(!skinned)geometry.applyMatrix4(localMatrix);
    const count=geometry.getAttribute('position').count,prior=geometry.getAttribute('color'),colors=new Float32Array(count*4);
    for(let i=0;i<count;i++){
      colors[i*4]=(prior&&material.vertexColors?prior.getX(i):1)*material.color.r;
      colors[i*4+1]=(prior&&material.vertexColors?prior.getY(i):1)*material.color.g;
      colors[i*4+2]=(prior&&material.vertexColors?prior.getZ(i):1)*material.color.b;
      colors[i*4+3]=prior&&material.vertexColors&&prior.itemSize===4?prior.getW(i):1;
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
    if(night){const glow=new Float32Array(count*3),intensity=material.userData.pfNightIntensity??1;for(let i=0;i<count;i++){glow[i*3]=material.emissive.r*intensity;glow[i*3+1]=material.emissive.g*intensity;glow[i*3+2]=material.emissive.b*intensity;}geometry.setAttribute('batchEmissive',new THREE.BufferAttribute(glow,3));}
    // No texture is sampled, so UV/tangent layouts must not split otherwise identical batches.
    const attributes=skinned?['position','normal','color','skinIndex','skinWeight','batchEmissive']:['position','normal','color','batchEmissive'];
    for(const name of Object.keys(geometry.attributes))if(!attributes.includes(name))geometry.deleteAttribute(name);
    if(!skinned&&localMatrix.determinant()<0){
      for(const attribute of Object.values(geometry.attributes))for(let vertex=0;vertex<attribute.count;vertex+=3)for(let component=0;component<attribute.itemSize;component++){
        const a=vertex*attribute.itemSize+component,b=(vertex+2)*attribute.itemSize+component,values=attribute.array;
        const swap=values[a];values[a]=values[b];values[b]=swap;
      }
    }
    geometry.clearGroups();
    const center=new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld),cell=`${Math.floor((center.x+64)/128)},${Math.floor((center.z+64)/128)}`;
    const rig=mesh as THREE.SkinnedMesh;
    const skinKey=skinned?JSON.stringify([rig.skeleton.bones.map(bone=>bone.uuid),rig.skeleton.boneInverses.map(matrix=>matrix.elements),rig.bindMatrix.elements,rig.bindMode,localMatrix.elements]):'static';
    const key=cell+'|'+JSON.stringify(signature)+'|'+mesh.castShadow+'|'+mesh.receiveShadow+'|'+Boolean(geometry.attributes.normal)+'|'+skinKey;
    let bucket=buckets.get(key);if(!bucket){bucket={source:material,shadow:mesh.castShadow,receive:mesh.receiveShadow,parts:[]};buckets.set(key,bucket);}
    bucket.parts.push({mesh,geometry});
  });
  for(const bucket of buckets.values()){
    if(bucket.parts.length<2){bucket.parts[0].geometry.dispose();continue;}
    const geometry=mergeGeometries(bucket.parts.map(part=>part.geometry),false);
    if(!geometry){bucket.parts.forEach(part=>part.geometry.dispose());continue;}
    const material=bucket.source.clone();material.color.set(0xffffff);material.vertexColors=true;material.userData={...bucket.source.userData,shared:false};material.name=bucket.source.name.startsWith('pf-night-')?'pf-night-batch':'bb-palette';
    if(material.name==='pf-night-batch'){
      material.emissive.set(0xffffff);material.emissiveIntensity=bucket.source.emissiveIntensity===0?0:1;material.userData.pfNightIntensity=1;
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 batchEmissive; varying vec3 vBatchEmissive;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBatchEmissive=batchEmissive;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBatchEmissive;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vBatchEmissive;');
      };
      material.customProgramCacheKey=()=> 'bb-palette-emissive-v1';
    }
    const first=bucket.parts[0].mesh as THREE.SkinnedMesh;
    let merged:THREE.Mesh;
    if(first.isSkinnedMesh){
      const rig=new THREE.SkinnedMesh(geometry,material);rig.bind(first.skeleton,first.bindMatrix);rig.bindMode=first.bindMode;
      inverseRoot.clone().multiply(first.matrixWorld).decompose(rig.position,rig.quaternion,rig.scale);merged=rig;
    }else merged=new THREE.Mesh(geometry,material);
    merged.castShadow=bucket.shadow;merged.receiveShadow=bucket.receive;
    bucket.parts.forEach(part=>{part.mesh.removeFromParent();part.geometry.dispose();});root.add(merged);
  }
  return root;
}
