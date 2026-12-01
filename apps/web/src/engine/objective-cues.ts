import type {ModeSnapshot} from '@bb/shared';
export class ObjectiveCueTracker{
  private previous:{mode:ModeSnapshot['mode'];round:number;time:number;scores:number[]}|undefined;
  reset(){this.previous=undefined;}
  update(mode:ModeSnapshot|undefined,time:number){
    if(!mode){this.reset();return false;}
    const previous=this.previous;
    if(previous&&previous.mode===mode.mode&&(mode.round<previous.round||(mode.round===previous.round&&time<=previous.time)))return false;
    const score=Boolean(previous&&previous.mode===mode.mode&&previous.round===mode.round&&mode.scores.some((value,index)=>value>(previous.scores[index]??value)));
    this.previous={mode:mode.mode,round:mode.round,time,scores:[...mode.scores]};return score;
  }
}
