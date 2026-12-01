import * as THREE from 'three';
import type {LobbyPlayer} from '@bb/shared';
import {makeAnimal,disposeAnimalView,type AnimalView} from './scene-kit';
import {createLineupDecor,disposeLineupDecor} from './lineup-decor';
import {loadModel,playClip} from './models';
import {tr} from '../i18n/i18n';
let markers:Promise<THREE.Texture[]>|undefined;
const readyMarkers=()=>markers??=Promise.all(['check','check-on'].map(async name=>{
  const map=await new THREE.TextureLoader().loadAsync(`/assets/ui/${name}.png`);map.colorSpace=THREE.SRGBColorSpace;return map;
}));

/** Own scene/camera, shared game renderer. No extra context, RAF or input listeners. */
export class LineupStage{
  private scene=new THREE.Scene();
  private camera=new THREE.PerspectiveCamera(35,1,.1,60);
  private floor=new THREE.Mesh(new THREE.CylinderGeometry(6,6,.18,48),new THREE.MeshStandardMaterial({color:0xdee9f7,roughness:.9}));
  private rows:Array<{view:AnimalView;ready:THREE.Sprite}>=[];
  private decor:THREE.Group|null=null;
  private decorReady:Promise<void>;
  private signature='';
  private revision=0;
  private disposed=false;
  constructor(){
    this.scene.background=new THREE.Color('#b7d6eb');this.scene.add(new THREE.HemisphereLight('#fff5e4','#657d9e',2));
    const light=new THREE.DirectionalLight('#ffffff',2);light.position.set(4,8,6);this.scene.add(light);
    this.floor.position.y=-.09;this.scene.add(this.floor);this.camera.position.set(0,4.5,16);this.camera.lookAt(0,1,0);
    this.decorReady=createLineupDecor().then(decor=>{
      if(this.disposed){disposeLineupDecor(decor);return;}
      this.decor=decor;this.scene.add(decor);this.floor.visible=false;
    }).catch(error=>{console.warn('[lineup] stage props could not load',error);});
  }
  async sync(players:readonly LobbyPlayer[],myId:string){
    const signature=JSON.stringify([players.slice(0,8),myId,tr('Bạn')]);
    if(signature===this.signature||this.disposed)return;this.signature=signature;
    const revision=++this.revision;
    await Promise.all([this.decorReady,...players.slice(0,8).map(player=>loadModel(player.animal))]);
    const maps=await readyMarkers();
    if(this.disposed||revision!==this.revision)return;
    this.clear();
    players.slice(0,8).forEach((player,index)=>{
      const view=makeAnimal(player.animal,player.team%4,`${player.name}${player.id===myId?' · '+tr('Bạn'):''}`,player.skin,player.frame,player.fx);
      view.root.position.set((index-(Math.min(players.length,8)-1)/2)*2,.95,0);
      view.root.rotation.y=.12;view.fxSlots=player.fxSlots;this.scene.add(view.root);
      if(view.model)playClip(view.model,'Idle_Loop');
      const ready=new THREE.Sprite(new THREE.SpriteMaterial({map:maps[player.ready?1:0],depthTest:false}));
      ready.scale.set(.38,.38,1);ready.position.copy(view.root.position).add(new THREE.Vector3(0,2.45,0));this.scene.add(ready);
      this.rows.push({view,ready});
    });
  }
  render(renderer:THREE.WebGLRenderer,dt:number){
    const size=renderer.getSize(new THREE.Vector2());this.camera.aspect=size.x/size.y;this.camera.updateProjectionMatrix();
    this.camera.position.set(0,5,Math.max(18,10/Math.tan(THREE.MathUtils.degToRad(17.5))/this.camera.aspect));this.camera.lookAt(0,1,0);
    for(const row of this.rows){row.view.root.userData.updateAnimalFur?.();row.view.model?.mixer?.update(Math.min(dt,.05));}
    renderer.setRenderTarget(null);renderer.render(this.scene,this.camera);
  }
  private clear(){
    for(const {view,ready} of this.rows){disposeAnimalView(view);view.root.removeFromParent();ready.removeFromParent();(ready.material as THREE.SpriteMaterial).dispose();}
    this.rows=[];
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.revision++;this.clear();if(this.decor)disposeLineupDecor(this.decor);this.floor.geometry.dispose();this.floor.material.dispose();}
}
