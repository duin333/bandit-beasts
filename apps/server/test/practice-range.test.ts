import assert from "node:assert/strict";
import { ANIMAL_SKILLS, PROFILES } from "@bb/shared";
import { Match, EMPTY_INPUT } from "../src/game/match.ts";

const ranges = [];
for (const animal of ["cat","rabbit","pig"] as const) {
  const m = new Match("RANGE","squad","host",false,PROFILES.hackathon_full,()=>{});
  m.practice = true;
  const p = m.addPlayer("host","Tester",animal,false,()=>{});
  assert.ok(typeof p !== "string");
  await m.start("host");
  const sim=m as unknown as {loop:ReturnType<typeof setInterval>;tick(dt:number):void};
  clearInterval(sim.loop);
  try {
    for(let i=0;i<60;i++)sim.tick(1/60);
    const start=p.body!.translation();
    m.setInput(p.id,{...EMPTY_INPUT,seq:1,skill:true,sp:true});
    let peak=0, travel=0;
    for(let i=0;i<90;i++){
      sim.tick(1/60);
      const pos=p.body!.translation();
      peak=Math.max(peak,pos.y-start.y);
      if(p.skillRush)travel=pos.z-start.z;
    }
    const distance=p.body!.translation().z-start.z;
    assert.ok(p.skillCdUntil>m.time);
    const [min, max] = {cat:[7.1,8], rabbit:[4.3,4.95], pig:[6.1,7]}[animal];
    assert.ok(distance>min && distance<max, animal + " travel: " + distance);
    assert.equal(p.skillRush,undefined);
    ranges.push({animal,travel,distance,peak,cd:ANIMAL_SKILLS[animal].cd});
  } finally {m.world.free();}
}
console.log(JSON.stringify(ranges));
