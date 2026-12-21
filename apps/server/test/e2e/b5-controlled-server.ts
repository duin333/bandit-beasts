// Test-only server bootstrap. Controls use parent IPC; no HTTP/WS debug route ships.
import {Match} from '../../src/game/match';
import {LAST_STAND_RULES,TICK_HZ,FX,PHYS,SKINS,PRACTICE_RACK} from '@bb/shared';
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
    }else if(op==='peak-water'){
      clearInterval(match.loop);
      if (!message.command.peak) {
        match.mechanics.reset(1);
        match.mechanics.tick = LAST_STAND_RULES.survivalSec * TICK_HZ - 2;
        for (const p of match.players.values()) {
          const host = p.id === match.hostId;
          p.body.setTranslation({x:host?0:p.team*2,y:match.map.survival.levels[2] - 0.6*p.colliderScale + (host?0:1),z:0},true);
          p.body.setLinvel({x:0,y:0,z:0},true);
        }
      }
      match.mechanics.advance();
      match.mechanics.afterPhysics();
      match.loop=setInterval(()=>{match.time+=.05;match.sendSnapshot();},50);
    }else if(op==='hold-exposure'){
      clearInterval(match.loop);
      const player = match.players.get(match.hostId);
      match.mechanics.reset(1);
      match.mechanics.tick = 90*60;
      player.body.setTranslation({x:14,y:1,z:0},true);
      for(let n=0;n<105;n++){ match.mechanics.advance(); match.mechanics.afterPhysics(); }
      match.loop = setInterval(()=>{ match.time += .05; match.sendSnapshot(); },50);
    }else if(op==='round-transition'){
      clearInterval(match.loop);
      const players = [...match.players.values()] as any[];
      for (const [i, player] of players.entries()) {
        player.body.setTranslation({ x: (i - 1.5) * 1.3, y: 3.35, z: 0 }, true);
        player.body.setLinvel({x:0,y:0,z:0},true);
      }
      match.mechanics.tick = 150 * 60 - 1;
      match.modeEngine.elapsed = 150 - 1/60;
      match.tick(1/60);
      match.sendSnapshot();
    }else if(op==='next-round'){
      for (const player of match.players.values()) {
        if (player.id !== match.hostId) match.handleDrown(player);
      }
      match.tick(1/60);
      match.tick(3.01);
      match.sendSnapshot();
    }else if(op==='koala-setup'||op==='koala-cast'){
      clearInterval(match.loop);
      const host = match.players.get(match.hostId);
      const bot = [...match.players.values()].find((p:any)=>p.name==='Flow peer') as any;
      if (bot?.animal !== 'koala') throw Error('Koala peer missing');
      if (op==='koala-setup') {
        const pos = match.pos(host);
        bot.body.setTranslation({x:pos.x+2.85,y:pos.y,z:pos.z},true);
        bot.body.setLinvel({x:0,y:0,z:0},true);
        bot.bot = true;
        bot.botMem = {tick:8};
        bot.skillCdUntil = 0;
        match.time += 0.25;
        match.sendSnapshot();
      } else {
        match.tick(1/60);
        if (bot.skillCdUntil <= match.time || host.body.linvel().x <= 0) throw Error('Bot did not pull the host');
        for(let i=0;i<7;i++) match.tick(1/60);
        match.sendSnapshot();
      }
    }else if(op==='practice-foam'){
      if(!match.practice) throw Error('Not in practice');
      const pad=PRACTICE_RACK.find(s=>s.weapon==='foam')!;
      const host=match.players.get(match.hostId);
      host.body.setTranslation({x:pad.x,y:1,z:pad.z},true);
      host.body.setLinvel({x:0,y:0,z:0},true);
    }else if(op==='combat-loadout'){
      const host = match.players.get(match.hostId);
      const {animal,weapon,yaw} = message.command;
      host.animal = animal;
      host.weaponHits = weapon ? 1 : 0;
      host.weaponKind = weapon ?? 'fish';
      host.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
      match.time += 0.25;
      match.sendSnapshot();
    }else if(op==='golden'){
      clearInterval(match.loop);
      match.modeEngine.scores.fill(1); // tied fixture, independent of early bot goals
      match.modeEngine.step(180);
      const ball = match.mechanics.snapshot().find((s:any)=>s.kind==='score_ball');
      for (const [i,p] of [...match.players.values()].entries() as any) {
        p.body.setTranslation({x:ball.p[0]+(i%2?1:-1)*(1.5+i*.5),y:ball.p[1],z:ball.p[2]},true);
      }
      match.time += .25;
      match.sendSnapshot();
    }else if(op==='heist-route'){
      clearInterval(match.loop);
      const seconds = message.command.seconds;
      if (!seconds) match.mechanics.reset(1);
      while (match.mechanics.tick < seconds*60) match.mechanics.advance();
      match.modeEngine.elapsed = seconds;
      const host = match.players.get(match.hostId);
      const gate = match.mechanics.snapshot().find((s:any)=>s.kind==='escape_gate');
      const id = 700 + seconds;
      const x = gate.activeGateIdx ? 13 : -13;
      host.body.setTranslation({ x, y:2.35, z:17.4 },true);
      match.tr.list.push({id, kind:'heavy', state:'carried', p:[x,2.35,17.4], vel:null, carrier:host.id,
        sellProgress:0,sellTeam:-1,stolenFrom:-1,landAt:0,groundSince:0,lockId:null,lockUntil:0,
        announcedAt:0,firstPickTeam:host.team});
      host.treasure = id;
      match.time += .2;
      match.sendSnapshot();
    }else if(op==='extract'){
      match.mechanics.afterPhysics();
      if (match.players.get(match.hostId).treasure != null) throw new Error('Gate failed');
    }else if(op==='timeline'){
      if (match.state !== 'playing' || !match.map.survival) throw new Error('Expected profiled map');
      clearInterval(match.loop);
      const seconds = message.command.seconds;
      if (seconds === 0) match.mechanics.reset(1);
      if (match.gameMode === 'chaos_lab' && seconds === 0)
        Object.defineProperty(match.modeEngine, 'mutators', { value: ['slippery_floor','low_gravity'] });
      while (match.mechanics.tick < seconds * 60) match.mechanics.advance();
      match.modeEngine.phase = seconds >= 150 ? 'overtime' : 'play';
      match.modeEngine.elapsed = seconds >= 150 ? seconds - 150 : seconds;
      match.time += 0.2;
      if (seconds >= 90 && match.map.survival.hazard === 'water') {
        const player = match.players.get(match.hostId);
        const platform = match.map.boxes.find((b:any) => b.kind === 'platform' && !b.ghost);
        if (platform) player.body.setTranslation({ x: -2, y: platform.pos[1] + platform.size[1]/2 + 0.95, z: platform.pos[2] }, true);
      }
      match.sendSnapshot();
    }else if(op==='exposure-test'){
      if(!match.map.survival)throw new Error('Expected profiled arena');
      const hazard = message.command.hazard ?? 'water';
      if (match.gameMode === 'heist_rush') match.mechanics.tick = 5*60;
      if (hazard === 'gas') match.mechanics.tick = 8 * 60; // calm interval
      match.map = { ...match.map, survival: { hazard, center: [0,0], levels: hazard === 'gas' ? [2.56,2.56,2.56] : [2, 2, 2] } };

      for (const player of match.players.values()) {
        const host = player.id === match.hostId;
        player.body.setTranslation({ x: host ? 15 : player.team - 2, y: host ? (hazard === 'gas' ? 1.8 : 1) : 3.5, z: 0 }, true);
        if(host && match.gameMode === 'heist_rush') player.body.setTranslation({x:0,y:.51,z:22},true);
        player.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
    }else if(op==='rescue'){
      const player = match.players.get(match.hostId);
      player.body.setTranslation({ x:0, y:1, z:0 }, true);
      player.body.setLinvel({ x:0, y:0, z:0 }, true);
    }else if(op==='ring-out'){
      if(match.state!=='playing'||match.gameMode!=='last_stand')throw new Error('Ring-out fixture requires Last Stand');
      const player=match.players.get(match.hostId);
      const allies=[...match.players.values()].filter((candidate:any)=>candidate.team===player.team&&candidate!==player);
      for(const target of message.command.team?allies:[player]){
        if(target.body&&!match.isDead(target)){
          const {x,z}=target.body.translation();
          target.body.setTranslation({x,y:PHYS.ringOutY-5,z},true);
        }
      }
    }else if(op==='finish'){
      if(match.state!=='playing')throw new Error('Match is not playing');
      if(match.gameMode==='classic'){
        const team=match.players.get(match.hostId).team;
        match.vaults[team].bank=1;
        match.durationSec=match.time;
        match.tick(1/60);
      }else if(!match.modeEngine)throw new Error('Expected round engine');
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
