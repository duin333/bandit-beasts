// Test-only server bootstrap. Controls use parent IPC; no HTTP/WS debug route ships.
import {Match} from '../../src/game/match';
import {FX,SKINS} from '@bb/shared';
const rooms=new Map<string,Match>();
const prototype=Match.prototype as any,addPlayer=prototype.addPlayer;
prototype.addPlayer=function(...args:any[]){rooms.set(this.code,this);return addPlayer.apply(this,args);};
const sendSnapshot=prototype.sendSnapshot;
prototype.sendSnapshot=function(...args:any[]){
  if(this.b5LoadFixture){
    for(const player of this.players.values())if(player.body&&(!player.body.isEnabled()||this.isDead(player)||player.body.translation().y< -8)){player.deadUntil=0;player.body.setEnabled(true);this.spawn(player);}
    this.modeEngine.knockedOutAt.clear();
  }
  return sendSnapshot.apply(this,args);
};
process.on('message',async(message:any)=>{
  if(message?.scope!=='b5-test')return;
  try{
    const {code,op}=message.command,match=rooms.get(code) as any;
    if(!match)throw new Error('Unknown test room');
    if(op==='begin'){
      if(!match.lineupEndsAt)throw new Error('Native start must enter lineup before clock advance');
      clearTimeout(match.lineupTimer);match.lineupTimer=undefined;await match.startPlaying(match.hostId);
    }else if(op==='load'){
      if(match.state!=='playing')throw new Error('Load fixture requires a playing match');
      const slots=['body_hand','footprint','head'] as const,fxSlots=Object.fromEntries(slots.map(slot=>[slot,Object.values(FX).filter(fx=>fx.slot===slot).sort((a,b)=>b.life/b.every-a.life/a.every)[0].id]));
      const skins=Object.keys(SKINS);for(const [i,player] of [...match.players.values()].entries() as any){player.fxSlots={...fxSlots};player.skin=skins[i%skins.length];}
      // Explicit benchmark fixture: prevent a five-goal game ending before its 60s sample.
      match.modeEngine.target=1000000;Object.defineProperty(match.modeEngine,'roundSeconds',{value:3600});
      match.b5LoadFixture=true;
      match.sendSnapshot();
    }else if(op==='finish'){
      if(match.state!=='playing'||!match.modeEngine)throw new Error('Match is not playing');
      // Drive authoritative objectives and phase timers, never send synthetic S2C end packets.
      for(let i=0;i<12&&match.state==='playing';i++){
        const state=match.modeEngine.snapshot();
        if(state.phase==='round_end')match.tick(3.01);
        else if(state.phase==='match_end')match.tick(1/60);
        else if(state.mode==='team_score'){
          match.onObjectiveEvent({kind:'goal',id:'b5-goal-'+i,round:state.round,team:0,points:state.target});match.tick(1/60);
        }else if(state.mode==='heist_rush'){
          match.onObjectiveEvent({kind:'extract',id:'b5-extract-'+i,round:state.round,team:0,points:10});
          match.modeEngine.step(state.phaseLeft+.01);match.tick(1/60);
        }else{
          for(let slot=0;slot<match.modeSlots.length;slot++)if(match.modeSlots[slot].group!==0)match.onObjectiveEvent({kind:'ring_out',id:'b5-out-'+i+'-'+slot,round:state.round,slot});
          match.tick(1/60);
        }
      }
      if(match.state!=='ended')throw new Error('Authoritative result did not finish: '+match.state);
    }else if(op!=='inspect')throw new Error('Unknown test operation');
    process.send?.({requestId:message.requestId,result:{state:match.state,round:match.roundNumber,map:match.map.id,host:match.hostId,loadout:[...match.players.values()].map((player:any)=>({animal:player.animal,skin:player.skin,fxSlots:player.fxSlots}))}});
  }catch(error){process.send?.({requestId:message.requestId,error:String(error)});}
});
await import('../../src/index');
