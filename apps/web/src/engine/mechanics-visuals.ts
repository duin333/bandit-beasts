import { Blizzard, makeGas } from './survival-fx';
import { settings } from '../state/settings';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {inWindShadow,TEAM_COLORS,type MapDef,type MechanicSnapshot} from '@bb/shared';

interface WindStream {
  id: string;
  dir: [number, number];
  group: THREE.Group;
  particles: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; speed: number; phase: number }[];
  coverBoxes: MapDef['boxes'];
}

/** Rendering only: positions, ownership, gate state, wind streaks and ball respawn come from snapshots. */
export class MechanicsVisuals{
  private balls=new Map<string,{ball:THREE.Group;goals:THREE.Group}>();
  private gates=new Map<string,THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]>();
  private winds:WindStream[]=[];
  private gas?: THREE.Group;
  private storm?: Blizzard;
  constructor(root:THREE.Group,map:MapDef){
    if (map.survival?.hazard === 'gas') root.add(this.gas = makeGas());
    if (map.survival?.hazard === 'snow') root.add(this.storm = new Blizzard(settings.quality === 'low' ? 480 : 960));
    const frame=(x:number,y:number,z:number,width:number,height:number,alongX:boolean,color:string)=>{
      const parts=[-1,1].map(side=>new THREE.BoxGeometry(.14,height,.14).translate(x+(alongX?side*width/2:0),y,z+(alongX?0:side*width/2)));
      parts.push(new THREE.BoxGeometry(alongX?width+.14:.14,.14,alongX?.14:width+.14).translate(x,y+height/2,z));
      const geometry=mergeGeometries(parts,false)!;parts.forEach(part=>part.dispose());
      return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.65}));
    };
    const coverBoxes=map.boxes.filter(b=>b.cover);
    for(const def of map.mechanics??[]){
      if(def.kind==='score_ball'){
        const geometry=new THREE.IcosahedronGeometry(def.radius,2),position=geometry.getAttribute('position');
        const palette={ball:['#f7f5e9','#243142'],candy:['#ff799b','#ffedb3'],coal:['#303744','#637080'],fireball:['#ff7d32','#ffe28a']}[def.variant];
        const colors=new Float32Array(position.count*3);
        for(let vertex=0;vertex<position.count;vertex++){
          const stripe=def.variant==='candy'?Math.floor((position.getY(vertex)/def.radius+1)*4)%2:Math.floor(vertex/3)%7===0?1:0;
          new THREE.Color(palette[stripe]).toArray(colors,vertex*3);
        }
        geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
        const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:def.variant==='coal'?1:.5,emissive:def.variant==='fireball'?'#a52b08':'#000000',emissiveIntensity:.7});
        const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;
        const ball=new THREE.Group();ball.name='bb-score-ball-'+def.id;ball.add(mesh);ball.visible=false;root.add(ball);
        const goals=new THREE.Group();goals.name='bb-score-goals-'+def.id;goals.visible=false;
        for(const goal of def.goals){
          const alongX=goal.size[0]>=goal.size[2];
          goals.add(frame(...goal.pos,alongX?goal.size[0]:goal.size[2],goal.size[1],alongX,TEAM_COLORS[goal.team%TEAM_COLORS.length]));
        }
        root.add(goals);this.balls.set(def.id,{ball,goals});
      }else if(def.kind==='escape_gate'){
        this.gates.set(def.id,def.gates.map((gate,index)=>{
          const mesh=frame(gate.pos[0],gate.pos[1]+1.2,gate.pos[2],gate.radius*2,2.4,true,'#6a7a8d');
          mesh.name=`bb-escape-gate-${def.id}-${index}`;mesh.material.transparent=true;mesh.material.depthWrite=false;mesh.visible=false;root.add(mesh);return mesh;
        }));
      }else if(def.kind==='wind_gust'){
        const len=Math.hypot(def.dir[0],def.dir[1])||1;
        const dir:[number,number]=[def.dir[0]/len,def.dir[1]/len];
        const group=new THREE.Group();
        group.name='bb-wind-gust-'+def.id;
        group.visible=false;
        const streakMat=new THREE.MeshBasicMaterial({color:'#fff7e6',transparent:true,opacity:.45,depthWrite:false});
        const leafMat=new THREE.MeshBasicMaterial({color:'#e3a339',transparent:true,opacity:.85,depthWrite:false});
        const streakGeo=new THREE.BoxGeometry(2.6,.07,.09);
        const leafGeo=new THREE.BoxGeometry(.26,.06,.18);
        const yaw=Math.atan2(dir[1],dir[0]);
        const particles:WindStream['particles']=[];
        for(let i=0;i<24;i++){
          const isLeaf=i%3===0;
          const mesh=new THREE.Mesh(isLeaf?leafGeo:streakGeo,isLeaf?leafMat:streakMat);
          mesh.rotation.y=-yaw;
          const baseX=-18+((i*7.3)%36);
          const baseY=0.7+(i%5)*0.55;
          const baseZ=-5.5+((i*2.9)%11);
          mesh.position.set(baseX,baseY,baseZ);
          group.add(mesh);
          particles.push({mesh,baseX,baseY,baseZ,speed:10+(i%5)*2.5,phase:i*0.41});
        }
        root.add(group);
        this.winds.push({id:def.id,dir,group,particles,coverBoxes});
      }
    }
  }
  sync(previous:readonly MechanicSnapshot[],current:readonly MechanicSnapshot[],alpha=1){
    const fraction=Math.max(0,Math.min(1,alpha));
    const now=performance.now()*0.001;
    const drift = settings.reduceMotion ? 0 : now;
    if (this.gas) {
      const gas = current.find(s => s.kind === 'survival' && s.hazard === 'gas');
      this.gas.visible = !!gas;
      if (gas?.kind === 'survival' && gas.hazard === 'gas') {
        const prior = previous.find(s => s.id === gas.id && s.round === gas.round && s.tick <= gas.tick);
        this.gas.position.y = prior?.kind === 'survival' && prior.hazard === 'gas' ? THREE.MathUtils.lerp(prior.height, gas.height, fraction) : gas.height;
        this.gas.children.forEach((layer, i) => {
          layer.rotation.y = i*2;
          layer.position.x = Math.sin(drift*.12+i)*4;
          layer.position.z = Math.cos(drift*.09+i)*3;
        });
      }
    }
    if (this.storm) {
      const snow = current.find(s => s.kind === 'survival' && s.hazard === 'snow');
      this.storm.visible = !!snow;
      if (snow?.kind === 'survival' && snow.hazard === 'snow') {
        const prior = previous.find(s => s.id === snow.id && s.round === snow.round && s.tick <= snow.tick);
        const r = prior?.kind === 'survival' && prior.hazard === 'snow' ? THREE.MathUtils.lerp(prior.radius, snow.radius, fraction) : snow.radius;
        this.storm.position.set(snow.center[0], 0, snow.center[1]);
        this.storm.move(r,drift);
      }
    }
    for(const [id,{ball,goals}] of this.balls){
      const state=current.find(state=>state.id===id&&state.kind==='score_ball');
      goals.visible=Boolean(state);ball.visible=state?.phase==='active';
      if(state?.kind!=='score_ball')continue;
      const prior=previous.find(prior=>prior.id===id&&prior.kind==='score_ball');
      const interpolate=prior?.kind==='score_ball'&&prior.round===state.round&&prior.carrier===state.carrier&&prior.phase==='active';
      ball.position.set(...state.p);
      if(interpolate&&prior.kind==='score_ball')ball.position.set(
        prior.p[0]+(state.p[0]-prior.p[0])*fraction,prior.p[1]+(state.p[1]-prior.p[1])*fraction,prior.p[2]+(state.p[2]-prior.p[2])*fraction,
      );
      ball.userData.carrier=state.carrier;
    }
    for(const [id,gates] of this.gates){
      const state=current.find(state=>state.id===id&&state.kind==='escape_gate');
      gates.forEach((gate,index)=>{
        gate.visible=Boolean(state);const open=state?.kind==='escape_gate'&&state.open&&state.activeGateIdx===index;
        gate.material.color.set(open?(state.phaseLeft<=2?'#ffd23f':'#62f7aa'):'#6a7a8d');gate.material.opacity=open?1:.4;
      });
    }
    for(const w of this.winds){
      const state=current.find(s=>s.id===w.id&&s.kind==='wind_gust');
      const active=state?.phase==='active', warn=state?.phase==='warning';
      w.group.visible=active||warn;
      if(!w.group.visible)continue;
      const speedMul=active?1.35:0.45;
      for(const pt of w.particles){
        const travel=((now*pt.speed*speedMul+pt.phase*7)%36)-18;
        const x=travel*w.dir[0]+pt.baseZ*(-w.dir[1]);
        const z=travel*w.dir[1]+pt.baseZ*w.dir[0];
        const y=pt.baseY+Math.sin(now*4+pt.phase)*0.22;
        pt.mesh.position.set(x,y,z);
        // Hide streaks inside cover:true wind shadow so players visibly read calm shelter pockets
        pt.mesh.visible=!inWindShadow({x,y,z},w.dir,w.coverBoxes);
      }
    }
  }
}
