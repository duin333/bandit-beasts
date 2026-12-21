import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** One skeleton palette can draw independently moving opaque actors together. */
export function batchMovingActors(parent:THREE.Group,roots:THREE.Object3D[]){
  parent.updateMatrixWorld(true);
  const buckets=new Map<string,{material:THREE.MeshStandardMaterial;meshes:THREE.Mesh[]}>();
  for(const root of roots)root.traverse(object=>{
    const mesh=object as THREE.Mesh,material=mesh.material as THREE.MeshStandardMaterial;
    if(!mesh.isMesh||Array.isArray(material)||!['MeshStandardMaterial','MeshBasicMaterial','MeshToonMaterial'].includes(material.type)||material.transparent||material.opacity!==1||material.alphaTest||Object.keys(mesh.geometry.morphAttributes).length||Object.entries(material).some(([key,value])=>key!=='gradientMap'&&value instanceof THREE.Texture)||material.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile)return;
    if(!(mesh as THREE.SkinnedMesh).isSkinnedMesh&&mesh.matrixWorld.determinant()<0)return;
    const signature=material.toJSON() as any;delete signature.uuid;delete signature.name;delete signature.color;delete signature.userData;signature.vertexColors=true;
    const key=JSON.stringify(signature)+'|'+mesh.castShadow+'|'+mesh.receiveShadow;
    let bucket=buckets.get(key);if(!bucket){bucket={material,meshes:[]};buckets.set(key,bucket);}bucket.meshes.push(mesh);
  });
  const owned:THREE.SkinnedMesh[]=[];
  for(const {material,meshes} of buckets.values()){
    if(meshes.length<2)continue;
    const bones:THREE.Bone[]=[],inverses:THREE.Matrix4[]=[],parts:THREE.BufferGeometry[]=[],rigidBones:THREE.Bone[]=[];
    const visibility:{bone:THREE.Bone;scale:THREE.Vector3;chain:THREE.Object3D[];material:THREE.Material}[]=[];
    for(const mesh of meshes){
      const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone(),offset=bones.length,rig=mesh as THREE.SkinnedMesh;
      const count=geometry.attributes.position.count,indices=new Uint16Array(count*4),weights=new Float32Array(count*4),colors=new Float32Array(count*4),prior=geometry.getAttribute('color'),mat=mesh.material as THREE.MeshStandardMaterial;
      if(rig.isSkinnedMesh){
        bones.push(...rig.skeleton.bones);inverses.push(...rig.skeleton.boneInverses);
        geometry.applyMatrix4(rig.bindMatrix);
        const sourceIndices=geometry.getAttribute('skinIndex'),sourceWeights=geometry.getAttribute('skinWeight');
        for(let i=0;i<count;i++)for(let j=0;j<4;j++){indices[i*4+j]=sourceIndices.getComponent(i,j)+offset;weights[i*4+j]=sourceWeights.getComponent(i,j);}
      }else{
        // Skin matrices transform normals directly; pre-correct a rigid actor's nonuniform scale.
        const basis=new THREE.Matrix3().setFromMatrix4(mesh.matrixWorld),correction=basis.clone().invert().multiply(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld));
        geometry.getAttribute('normal')?.applyNormalMatrix(correction);
        const bone=new THREE.Bone();
        if(roots.includes(mesh))mesh.add(bone);else{bone.position.copy(mesh.position);bone.quaternion.copy(mesh.quaternion);bone.scale.copy(mesh.scale);mesh.parent!.add(bone);}
        const chain:THREE.Object3D[]=[];for(let node:THREE.Object3D|null=mesh;node&&node!==parent;node=node.parent)chain.push(node);
        visibility.push({bone,scale:bone.scale.clone(),chain,material:mat});rigidBones.push(bone);bones.push(bone);inverses.push(new THREE.Matrix4());
        for(let i=0;i<count;i++){indices[i*4]=offset;weights[i*4]=1;}
      }
      for(let i=0;i<count;i++){
        colors[i*4]=(prior&&mat.vertexColors?prior.getX(i):1)*mat.color.r;colors[i*4+1]=(prior&&mat.vertexColors?prior.getY(i):1)*mat.color.g;colors[i*4+2]=(prior&&mat.vertexColors?prior.getZ(i):1)*mat.color.b;colors[i*4+3]=prior&&mat.vertexColors&&prior.itemSize===4?prior.getW(i):1;
      }
      geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
      for(const name of Object.keys(geometry.attributes))if(!['position','normal','color','skinIndex','skinWeight'].includes(name))geometry.deleteAttribute(name);
      geometry.clearGroups();parts.push(geometry);
    }
    const geometry=mergeGeometries(parts,false);parts.forEach(part=>part.dispose());
    if(!geometry){rigidBones.forEach(bone=>bone.removeFromParent());continue;}
    const palette=material.clone();palette.color.set(0xffffff);palette.vertexColors=true;palette.userData={...material.userData,shared:false};
    const merged=new THREE.SkinnedMesh(geometry,palette);merged.bind(new THREE.Skeleton(bones,inverses),new THREE.Matrix4());merged.castShadow=meshes[0].castShadow;merged.receiveShadow=meshes[0].receiveShadow;merged.raycast=()=>{};
    // Routes span the whole arena. Keep a conservative bound as bones move each frame.
    merged.boundingSphere=new THREE.Sphere(new THREE.Vector3(),180);
    meshes.forEach(mesh=>{
      if(roots.includes(mesh)){mesh.material=new THREE.MeshBasicMaterial({visible:false});return;}
      if(mesh.children.length){const transform=new THREE.Group();transform.position.copy(mesh.position);transform.quaternion.copy(mesh.quaternion);transform.scale.copy(mesh.scale);mesh.parent!.add(transform);for(const child of [...mesh.children])transform.add(child);}
      mesh.removeFromParent();
    });
    merged.userData.updateMovingBatch=()=>{for(const binding of visibility)binding.bone.scale.copy(binding.scale).multiplyScalar(binding.material.visible&&binding.chain.every(node=>node.visible)?1:0);};
    merged.userData.disposeMovingBatch=()=>merged.skeleton.dispose();parent.add(merged);owned.push(merged);
  }
  return owned;
}
