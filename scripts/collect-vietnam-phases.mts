import fs from 'node:fs';import assert from 'node:assert/strict';
import {VIETNAM_MAPS,PROFILES,TICK_HZ,type MechanicSnapshot,type PlayerSnap} from '@bb/shared';
import {Match,type Player} from '../apps/server/src/game/match';import {readRoomMode} from '../apps/server/src/game/modes/room-mode';
process.env.BIGUPDATE_VIETNAM='1';process.env.REPLAY_OFF='1';process.env.NO_START_AUG='1';
const evidence:any[]=[];
for(const {map,mode} of Object.values(VIETNAM_MAPS).flatMap(map=>map.modes!.map(mode=>({map,mode})))){
  const cfg=readRoomMode(mode,undefined,[map.id])!;
  const match=new Match('B5PHASE','duo','host',true,PROFILES.hackathon_full,()=>{},map.id,cfg),driver=match as any;
  try{
    match.addPlayer('host','Phase host','bear',false,()=>{});await driver.startPlaying('host');clearInterval(driver.loop);
    const engine=match.mechanics!,start=structuredClone(engine.snapshot());
    const panel=map.mechanics?.find(def=>def.kind==='break_floor'&&def.trigger==='weight');
    if(panel?.kind==='break_floor'){
      const box=map.boxes[panel.boxIndices[0]];
      for(const player of [...match.players.values()].slice(0,panel.maxPlayers??2))player.body!.setTranslation({x:box.pos[0],y:box.pos[1]+box.size[1]/2+.95*player.colliderScale,z:box.pos[2]},true);
    }
    let warning:MechanicSnapshot[]|undefined,active:MechanicSnapshot[]|undefined;
    const dangerous=new Set(['tide_submerge','wind_gust','break_floor','ice_cycle']);
    const hasHazard=map.mechanics?.some(def=>dangerous.has(def.kind));
    for(let tick=0;tick<90*TICK_HZ&&(!active||(hasHazard&&!warning));tick++){
      engine.advance();const states=engine.snapshot();
      if(!warning&&states.some(state=>state.phase==='warning'&&dangerous.has(state.kind)))warning=structuredClone(states);
      if(!active&&states.some(state=>state.phase==='active'&&(!hasHazard||dangerous.has(state.kind))))active=structuredClone(states);
    }
    assert.ok(active,map.id+' active state');if(hasHazard)assert.ok(warning,map.id+' hazard warning');
    engine.reset(2);const reset=structuredClone(engine.snapshot());assert.ok(reset.every(state=>state.round===2&&state.tick===0));
    evidence.push({map:map.id,mode,warningApplicable:Boolean(hasHazard),start,warning:warning??start,active,reset});console.log('PASS phases',map.id,mode,warning?'warning/active/reset':'no lethal warning: start/active/reset');
  }finally{match.destroy();}
}
fs.writeFileSync('docs/reviews/bigupdate/b5/authoritative-phases.json',JSON.stringify({scope:'Actual MechanicsEngine states on authored maps; timers advanced in isolated server simulation. Warning is N/A for maps without warning hazards.',maps:evidence},null,2)+'\n');
