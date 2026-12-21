import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {MapDef} from '@bb/shared';

/** Authored fixtures share one emissive draw; only eight local lights need shader slots. */
export function addIndoorFixtures(group:THREE.Group,map:MapDef){
  const config=map.indoorLight;if(!config)return;
  const fixtures:THREE.BufferGeometry[]=[];
  for(const [index,point] of (config.warmPoints??[]).entries()){
    fixtures.push(new THREE.CylinderGeometry(.32,.48,.16,12).translate(...point));
    if(map.ceilingY!==undefined&&map.ceilingY>point[1]){
      const length=map.ceilingY-point[1];
      fixtures.push(new THREE.CylinderGeometry(.025,.025,length,6).translate(point[0],point[1]+length/2,point[2]));
    }
    if(index<8){const light=new THREE.PointLight(config.key,38,15,2);light.position.set(...point);group.add(light);}
  }
  if(fixtures.length){
    const geometry=mergeGeometries(fixtures,false);fixtures.forEach(geometry=>geometry.dispose());
    if(geometry)group.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:config.key})));
  }
}
