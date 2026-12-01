import * as THREE from 'three';
import type {LobbyPlayer} from '@bb/shared';
import {makeAnimal,disposeAnimalView,type AnimalView} from './scene-kit';
import {loadModel,playClip} from './models';
import {tr} from '../i18n/i18n';

/** Own scene/camera, shared game renderer. No extra context, RAF or input listeners. */
export class LineupStage{
  private scene=new THREE.Scene();
  private camera=new THREE.PerspectiveCamera(35,1,.1,60);
  private floor=new THREE.Mesh(new THREE.CylinderGeometry(6,6,.18,48),new THREE.MeshStandardMaterial({color:0xdee9f7,roughness:.9}));
  private rows:Array<{view:AnimalView;ready:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>}>=[];
  private revision=0;
  private disposed=false;
  constructor(){
    this.scene.background=new THREE.Color('#b7d6eb');this.scene.add(new THREE.HemisphereLight('#fff5e4','#657d9e',2));
    const light=new THREE.DirectionalLight('#ffffff',2);light.position.set(4,8,6);this.scene.add(light);
    this.floor.position.y=-.09;this.scene.add(this.floor);this.camera.position.set(0,4.5,16);this.camera.lookAt(0,1,0);
  }
  async sync(players:readonly LobbyPlayer[],myId:string){
    const revision=++this.revision;
    await Promise.all(players.slice(0,8).map(player=>loadModel(player.animal)));
    if(this.disposed||revision!==this.revision)return;
    this.clear();
    players.slice(0,8).forEach((player,index)=>{
      const view=makeAnimal(player.animal,player.team%4,`${player.name}${player.id===myId?' · '+tr('Bạn'):''}`,player.skin,player.frame,player.fx);
      view.root.position.set((index%4-1.5)*2.35,.95,Math.floor(index/4)*2.6-1.3);
      view.root.rotation.y=.12;view.fxSlots=player.fxSlots;this.scene.add(view.root);
      if(view.model)playClip(view.model,'Idle_Loop');
      const ready=new THREE.Mesh(new THREE.SphereGeometry(.10,12,8),new THREE.MeshBasicMaterial({color:player.ready?0x59c359:0xadb6c4}));
      ready.position.copy(view.root.position).add(new THREE.Vector3(0,1.8,0));this.scene.add(ready);
      this.rows.push({view,ready});
    });
  }
  render(renderer:THREE.WebGLRenderer,dt:number){
    const size=renderer.getSize(new THREE.Vector2());this.camera.aspect=size.x/size.y;this.camera.updateProjectionMatrix();
    for(const row of this.rows){row.view.root.userData.updateAnimalFur?.();row.view.model?.mixer?.update(Math.min(dt,.05));}
    renderer.setRenderTarget(null);renderer.render(this.scene,this.camera);
  }
  private clear(){
    for(const {view,ready} of this.rows){disposeAnimalView(view);view.root.removeFromParent();ready.removeFromParent();ready.geometry.dispose();ready.material.dispose();}
    this.rows=[];
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.revision++;this.clear();this.floor.geometry.dispose();this.floor.material.dispose();}
}
