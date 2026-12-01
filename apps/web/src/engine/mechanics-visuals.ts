import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {TEAM_COLORS,type MapDef,type MechanicSnapshot} from '@bb/shared';

/** Rendering only: positions, ownership, gate state and ball respawn come from snapshots. */
export class MechanicsVisuals{
  private balls=new Map<string,{ball:THREE.Group;goals:THREE.Group}>();
  private gates=new Map<string,THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]>();
  constructor(root:THREE.Group,map:MapDef){
    const frame=(x:number,y:number,z:number,width:number,height:number,alongX:boolean,color:string)=>{
      const parts=[-1,1].map(side=>new THREE.BoxGeometry(.14,height,.14).translate(x+(alongX?side*width/2:0),y,z+(alongX?0:side*width/2)));
      parts.push(new THREE.BoxGeometry(alongX?width+.14:.14,.14,alongX?.14:width+.14).translate(x,y+height/2,z));
      const geometry=mergeGeometries(parts,false)!;parts.forEach(part=>part.dispose());
      return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.65}));
    };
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
      }
    }
  }
  sync(previous:readonly MechanicSnapshot[],current:readonly MechanicSnapshot[],alpha=1){
    const fraction=Math.max(0,Math.min(1,alpha));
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
  }
}
