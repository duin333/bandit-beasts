import {TICK_HZ,type MechanicSnapshot} from '@bb/shared';
type Boats=Extract<MechanicSnapshot,{kind:'floating_boats'}>;
export class BoatAudioTracker{
  private states=new Map<string,{state:Boats;speeds:number[]}>();
  reset(){this.states.clear();}
  update(states:readonly MechanicSnapshot[]){
    const ids=new Set<string>();
    for(const state of states){
      if(state.kind!=='floating_boats')continue;
      ids.add(state.id);const previous=this.states.get(state.id)?.state;
      if(previous&&(state.round<previous.round||(state.round===previous.round&&state.tick<=previous.tick)))continue;
      const dt=previous&&previous.round===state.round?(state.tick-previous.tick)/TICK_HZ:0;
      const speeds=state.positions.map((point,index)=>{
        const prior=previous?.positions[index];
        return dt>0&&prior?Math.hypot(point[0]-prior[0],point[1]-prior[1],point[2]-prior[2])/dt:0;
      });
      this.states.set(state.id,{state,speeds});
    }
    for(const id of this.states.keys())if(!ids.has(id))this.states.delete(id);
  }
  nearest(listener:{x:number;y:number;z:number}){
    let boatDist=Infinity,boatSpeed=0;
    for(const {state,speeds} of this.states.values())state.positions.forEach((point,index)=>{
      const distance=Math.hypot(point[0]-listener.x,point[1]-listener.y,point[2]-listener.z);
      if(distance<boatDist){boatDist=distance;boatSpeed=speeds[index];}
    });
    return {boatDist,boatSpeed};
  }
}
