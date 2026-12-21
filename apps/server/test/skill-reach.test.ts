import assert from "node:assert/strict";
import { ANIMAL_SKILLS, PROFILES, type AnimalId } from "@bb/shared";
import { Match, EMPTY_INPUT } from "../src/game/match.ts";

const results = [];
const fixed = (n:number) => +n.toFixed(2);
for (const animal of Object.keys(ANIMAL_SKILLS) as AnimalId[]) {
  const sk=ANIMAL_SKILLS[animal];
  const m=new Match("RANGE","squad","host",false,PROFILES.hackathon_full,()=>{});
  m.practice=true;
  const p=m.addPlayer("host","Tester",animal,false,()=>{},0);
  const enemy=m.addPlayer("foe","Enemy","bear",false,()=>{},1);
  const ally=m.addPlayer("ally","Friend","dog",false,()=>{},0);
  assert.ok(typeof p!=="string" && typeof enemy!=="string" && typeof ally!=="string");
  await m.start("host");
  const sim=m as unknown as {loop:ReturnType<typeof setInterval>;tick(dt:number):void};
  clearInterval(sim.loop);
  const tick=()=>sim.tick(1/60);
  try {
    const place=(actor:typeof p,x:number,z:number)=>{
      actor.body!.setTranslation({x,y:0.96,z},true);
      actor.body!.setLinvel({x:0,y:0,z:0},true);
      Object.assign(actor,{skillRush:undefined,skillCdUntil:0,skillBuffUntil:0,skillSpeedMul:1,dazedUntil:0,
        launchUntil:0,stunImmuneUntil:0,lastHit:null,invisUntil:0,stamina:45,input:{...EMPTY_INPUT}});
    };
    const trial=(moving:boolean,cast:boolean)=>{
      place(p,0,-15);place(enemy,14,0);place(ally,-14,0);
      p.input={...EMPTY_INPUT,mz:moving?1:0,run:moving};
      for(let i=0;i<30;i++)tick();
      const start=m.pos(p);
      p.edge.skill=cast;
      let height=0,burst=0,side=0;
      for(let i=0;i<108;i++){
        tick();
        const pos=m.pos(p);
        height=Math.max(height,pos.y-start.y);
        side=Math.max(side,Math.abs(pos.x-start.x));
        if(p.skillRush)burst=pos.z-start.z;
      }
      if(cast)assert.ok(p.skillCdUntil>m.time,animal);
      return {z:fixed(m.pos(p).z-start.z),side:fixed(side),height:fixed(height),burst:fixed(burst)};
    };
    const idle=trial(false,true),base=trial(true,false),run=trial(true,true);
    if(sk.force && sk.dashSpeed)assert.ok(idle.burst>=4.5,animal);
    if(animal==="zebra")assert.ok(run.side<0.02 && run.z-base.z>3);
    if(["rabbit","monkey"].includes(animal))assert.ok(run.z-base.z>=-0.05,animal);
    const touches=(distance:number,friend=false,angle=0)=>{
      place(p,0,0);place(enemy,15,0);place(ally,-15,0);
      const target=friend?ally:enemy;
      const theta=angle*Math.PI/180;
      place(target,Math.sin(theta)*distance,Math.cos(theta)*distance*(sk.rear?-1:1));
      p.edge.skill=true;
      for(let i=0;i<(sk.dashSpeed?32:1);i++){
        tick();
        if(friend ? ally.stamina>65 || ally.stunImmuneUntil>m.time || ally.skillBuffUntil>m.time : enemy.lastHit?.id===p.id){
          if(!friend)assert.equal(m.isDazed(enemy),!!sk.daze,animal);
          return true;
        }
      }
      return false;
    };
    let reach=0,allyReach=0;
    if(sk.force){
      for(let i=4;i<=40;i++)if(touches(i/4))reach=i/4;
      assert.ok(reach>0,animal);
      assert.equal(!!sk.daze, animal!=="cow" && animal!=="koala", animal);
      if(!sk.dashSpeed){
        const r=sk.radius!;
        assert.ok(touches(r-0.05) && !touches(r+0.05),animal);
        if(sk.inner)assert.ok(!touches(sk.inner-0.05) && touches(sk.inner+0.05));
        if(sk.cone)assert.ok(touches(r-0.1,false,sk.cone/2-2) && !touches(r-0.1,false,sk.cone/2+2),animal);
      }
    }
    if(["panda","teddy","cow","unicorn"].includes(animal)){
      allyReach=sk.radius!;
      assert.ok(touches(allyReach-0.05,true) && !touches(allyReach+0.05,true),animal);
    }
    results.push({animal,idle,base,run,gain:fixed(run.z-base.z),reach,allyReach});
  }finally{m.world.free();}
}
assert.equal(results.length,27);
console.log(JSON.stringify(results));
