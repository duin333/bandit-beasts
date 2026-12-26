import * as THREE from 'three';
import type { LobbyPlayer, WeaponKind } from '@bb/shared';
import { makeAnimal, disposeAnimalView, disposeTree, showMatchWeapon, type AnimalView } from './scene-kit';
import { loadModel, playClip } from './models';
import { loadChaosModel } from './assets';
import { tr } from '../i18n/i18n';
import { Vfx } from './vfx';
import { drawCosmeticFx } from './cosmetic-vfx';
import { isTSLFurEnabled } from './fur-shell';
import { isMobilePlatform } from '../state/settings';
import { WarmupControls } from './warmup-controls';

type Pickup = { kind: WeaponKind; root: THREE.Group };
type Actor = {
  id:string; appearance:string; view:AnimalView; shadow:THREE.Mesh; label:HTMLSpanElement;
  speed:THREE.Vector3; punch:number; hit:number; weapon?:Pickup;
};
const spawns = [[-1.65,.8],[1.65,.8],[0,-2.9],[-4.55,-.85],[4.55,-.85],[-2.65,-3],[2.65,-3],[0,-1]];
const weapons = [['shovel',-5,1.15],['hammer',-2.8,.5],['pan',4.8,1.2],['lollipop',3.5,-1.7]] as const;
const clamp = THREE.MathUtils.clamp;

// The lobby protocol only carries appearance + ready. Sparring is visual, local
// and discarded on vote. No health, loot, or match inputs are changed here.
export class LineupStage {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34,1,.1,80);
  private controls = new WarmupControls();
  private actors = new Map<string,Actor>();
  private pickups:Pickup[]=[];
  private vfx:Vfx;
  private revision=0;
  private disposed=false;
  private me='';
  private size=new THREE.Vector2();
  private point=new THREE.Vector3();
  private labels=document.getElementById('lineupLabels')!;

  constructor() {
    this.scene.background=new THREE.Color(0xd8d4cc);
    const wall=(w:number,h:number,d:number,x:number,y:number,z:number,color:number)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color}));
      mesh.position.set(x,y,z);
      this.scene.add(mesh);
    };
    wall(38,.1,30,0,-.05,0,0xe1dcd3);
    wall(30,10,.1,0,5,-5,0xd8d4cc);
    wall(30,.18,.12,0,.09,-4.98,0xc7bfb1);
    for (const side of [-1,1]) wall(.12,10,18,side*8.8,5,3,0xc7c0b4);
    const key=new THREE.DirectionalLight('#fff6e9',1.7);
    key.position.set(5,9,8);
    this.scene.add(key,new THREE.HemisphereLight('#fffaf4','#bbaea3',1.65));
    this.vfx=new Vfx(this.scene,isMobilePlatform,isTSLFurEnabled());
    for (const [kind,x,z] of weapons) {
      void loadChaosModel(kind).then(template=>{
        if (!template || this.disposed) return;
        const root=new THREE.Group(), prop=template.clone(true);
        prop.rotation.set(.1,0,Math.PI/2);
        const bounds=new THREE.Box3().setFromObject(prop,true);
        const size=bounds.getSize(new THREE.Vector3());
        const scale=1.24/Math.max(.01,size.x,size.y,size.z);
        prop.scale.multiplyScalar(scale);
        prop.position.sub(bounds.getCenter(new THREE.Vector3()).multiplyScalar(scale));
        prop.position.y+=size.y*scale/2;
        const ring=new THREE.Mesh(new THREE.RingGeometry(.62,.64,36),new THREE.MeshBasicMaterial({color:0xf59e0b}));
        ring.rotation.x=-Math.PI/2;
        root.add(ring,prop);
        root.position.set(x,.01,z);
        this.scene.add(root);
        this.pickups.push({kind,root});
      });
    }
  }

  async sync(players:readonly LobbyPlayer[],myId:string,bots:boolean) {
    this.me=myId;
    const visible=players.slice(0,8);
    if (bots && visible.length===1) {
      visible.push({id:'local-dummy',animal:visible[0].animal==='cat'?'bear':'cat',name:tr('Bot'),ready:false,team:1,bot:true});
    }
    const revision=++this.revision;
    await Promise.all(visible.map(p=>loadModel(p.animal)));
    if (this.disposed || revision!==this.revision) return;
    for (const a of this.actors.values()) {
      if (visible.some(p=>p.id===a.id)) continue;
      this.drop(a);
      disposeAnimalView(a.view);
      a.view.root.removeFromParent();
      a.shadow.removeFromParent();
      disposeTree(a.shadow);
      a.label.remove();
      this.actors.delete(a.id);
    }
    visible.forEach((p,index)=>{
      const appearance=JSON.stringify([p.animal,p.team,p.skin,p.frame,p.fx]);
      let a=this.actors.get(p.id);
      if (!a || a.appearance!==appearance) {
        const view=makeAnimal(p.animal,p.team%4,p.name,p.skin,p.frame,p.fx);
        view.label.visible=false;
        view.fish.rotation.z=.98;
        if (a) {
          view.root.position.copy(a.view.root.position);
          view.root.rotation.copy(a.view.root.rotation);
          a.view.root.removeFromParent();
          disposeAnimalView(a.view);
          a.view=view; a.appearance=appearance;
          if (a.weapon) showMatchWeapon(view,a.weapon.kind);
        } else {
          const [x,z]=spawns[index];
          view.root.position.set(x,.95,z);
          view.root.rotation.y=-Math.sign(x)*.54;
          const shadow=new THREE.Mesh(new THREE.CircleGeometry(.55,30),new THREE.MeshBasicMaterial({color:0x524330,transparent:true,opacity:.28}));
          shadow.rotation.x=-Math.PI/2;
          if (p.id===myId) {
            const ring=new THREE.Mesh(new THREE.RingGeometry(.78,.805,48),new THREE.MeshBasicMaterial({color:0x009ceb}));
            shadow.add(ring);
          }
          this.scene.add(shadow);
          const label=document.createElement('span');
          label.dataset.noI18n='';
          this.labels.append(label);
          a={id:p.id,appearance,view,shadow,label,speed:new THREE.Vector3(),hit:0,punch:0};
          this.actors.set(p.id,a);
        }
        this.scene.add(view.root);
        view.fish.visible=!!a.weapon;
      }
      a.view.fxSlots=p.fxSlots;
      a.label.textContent=p.name+(p.id===myId?' · '+tr('Bạn').toUpperCase():'');
      a.label.classList.toggle('mine',p.id===myId);
      a.label.classList.toggle('checked',p.ready);
    });
  }

  private drop(a:Actor) {
    if (!a.weapon) return;
    const {x,z}=a.view.root.position;
    a.weapon.root.position.set(x,.01,z);
    a.weapon.root.visible=true;
    a.view.fish.visible=false;
    a.weapon=undefined;
  }

  private move(a:Actor, dt:number) {
    const c=this.controls, root=a.view.root, p=root.position;
    const length=Math.hypot(c.x,c.z);
    if (length>.08) {
      root.rotation.y=Math.atan2(c.x,c.z);
      const step=dt*4.6/Math.max(length,1);
      p.x+=c.x*step; p.z+=c.z*step;
    }
    if (c.jump && p.y<=.951) a.speed.y=5.8;
    let closest:Pickup|undefined, radius=1.8;
    for (const w of this.pickups) {
      const d=Math.hypot(w.root.position.x-p.x,w.root.position.z-p.z);
      if (w.root.visible && d<radius) { radius=d; closest=w; }
    }
    if (c.grab) {
      if (a.weapon) this.drop(a);
      else if (closest) {
        a.weapon=closest;
        closest.root.visible=false;
        showMatchWeapon(a.view,closest.kind);
        a.view.fish.visible=true;
      }
    }
    if (c.attack && a.punch<=0) {
      a.punch=.36;
      for (const other of this.actors.values()) {
        if (a===other) continue;
        const q=other.view.root.position;
        const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
        if (d>(a.weapon?2.65:1.86) || Math.abs(q.y-p.y)>1.3) continue;
        root.rotation.y=Math.atan2(dx,dz);
        const force=(a.weapon?10:6)/Math.max(.01,d);
        other.speed.set(dx*force,3,dz*force);
        other.hit=.4;
      }
    }
    c.jump=c.grab=c.attack=false;
    return length>.08;
  }

  render(renderer:THREE.WebGLRenderer, dt:number) {
    dt=Math.min(dt,.065);
    const size=renderer.getSize(this.size);
    this.camera.aspect=size.x/Math.max(1,size.y);
    this.camera.position.set(0,4.45,Math.max(11.4,19/this.camera.aspect));
    this.camera.lookAt(0, size.y < 520 ? .74 : .91, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    if (isTSLFurEnabled()) this.vfx.enableTSL();
    this.vfx.beginCosmeticFrame();
    const time=performance.now()/1000;
    for (const a of this.actors.values()) {
      const {view,label,speed}=a;
      const moving=a.id===this.me && this.move(a,dt);
      const p=view.root.position;
      speed.y-=16*dt;
      p.addScaledVector(speed,dt);
      speed.x*=Math.exp(-4*dt); speed.z*=Math.exp(-4*dt);
      p.x=clamp(p.x,-5.3,5.3); p.z=clamp(p.z,-3.6,1.3);
      if (p.y<=.95) { p.y=.95; speed.y=0; }
      a.shadow.position.set(p.x,.006,p.z);
      a.punch-=dt; a.hit-=dt;
      if (view.model) {
        playClip(view.model,a.hit>0?'Hit_Head':a.punch>0?'Punch_Jab':p.y>.96?'Jump_Loop':moving?'Jog_Fwd_Loop':'Idle_Loop');
        view.model.mixer?.update(dt);
      }
      view.root.userData.updateAnimalFur?.();
      drawCosmeticFx(this.vfx,view,dt,time,moving,()=>0,true);
      this.point.set(p.x,p.y+1.23,p.z).project(this.camera);
      label.style.left=(1+this.point.x)*50+'%';
      label.style.top=(1-this.point.y)*50+'%';
    }
    this.vfx.update(dt);
    renderer.setRenderTarget(null);
    renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.disposed=true;
    this.controls.dispose();
    for (const {view,label} of this.actors.values()) {
      view.root.removeFromParent();
      disposeAnimalView(view);
      label.remove();
    }
    this.actors.clear();
    disposeTree(this.scene);
  }
}
