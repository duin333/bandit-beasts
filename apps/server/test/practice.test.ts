import assert from "node:assert/strict";
import { PRACTICE_MAP, PRACTICE_RACK, PROFILES, WEAPON_KINDS } from "@bb/shared";
import { Match } from "../src/game/match.ts";

const m = new Match("TEST", "squad", "host", true, PROFILES.hackathon_full, () => {});
const p = m.addPlayer("host", "Tester", "bear", false, () => {});
assert.ok(typeof p !== "string");
m.practiceLook("host", "cat", "gold");
assert.equal(p.animal, "bear");
m.practice = true;
await m.start("host");
const sim = m as unknown as { loop: ReturnType<typeof setInterval>; tick(dt:number):void; holders: Map<string,{ammo:number}> };
clearInterval(sim.loop);
const tick = (count=1) => {for (let i=0; i<count; i++) sim.tick(1/60);};
try {
  assert.equal(m.map.id, PRACTICE_MAP.id);
  assert.equal(m.map.sweepers.length,0);
  assert.equal(m.map.boxes.length,1);
  const bots = [...m.players.values()].filter(a=>a.bot);
  assert.ok(bots.length >= 2 && bots.every(a=>a.team!==p.team));
  const start = bots.map(a=>a.body!.translation());
  tick(240);
  bots.forEach((a,i)=>{
    const pos=a.body!.translation();
    assert.ok(Math.hypot(pos.x-start[i].x,pos.z-start[i].z)<0.1);
  });
  assert.equal(PRACTICE_RACK.length,12);
  for(const {x,z,weapon} of PRACTICE_RACK) {
    const visit = (z:number) => {
      p.body!.setTranslation({x,y:1,z},true);
      p.body!.setLinvel({x:0,y:0,z:0},true);
      tick();
    };
    for(let i=0;i<2;i++){
      visit(z);
      if(weapon==="foam") assert.ok(sim.holders.get(p.id)!.ammo>0);
      else if(weapon==="pan") assert.ok(p.panUntil>m.time);
      else if(weapon==="rocket" || weapon==="blower" || weapon==="hot_potato") assert.equal(m.chaos.weapon(p)?.kind,weapon);
      else {
        assert.ok(WEAPON_KINDS.includes(weapon));
        assert.equal(p.weaponKind,weapon);
        assert.ok(p.weaponHits>0);
      }
      if (weapon === "fish") {
        const count: number = p.weaponHits;
        for(let hit=0;hit<count;hit++) {
          p.edge.punch=true;
          tick(36);
          assert.equal(p.weaponHits,count-hit-1);
        }
      }
      p.weaponHits=0; p.panUntil=0; sim.holders.clear(); m.chaos.disarm(p);
      tick();
      assert.equal(p.weaponHits,0);
      visit(z-2);
    }
  }
  m.practiceLook("host","cat","gold");
  assert.equal(p.animal,"cat");
  assert.equal(p.skin,"gold");
  tick(12);
  m.practiceLook("host","koala",undefined,true);
  assert.equal(p.animal,"koala");
  assert.equal(p.skin,undefined);
  assert.equal(p.body!.translation().z,PRACTICE_MAP.spawns[0][2]);
  assert.equal(m.state,"playing");
  console.log("Practice passed",bots.length,"targets, 12 weapons twice, preview and reset");
} finally { m.world.free(); }
