// Offline first-to-last-survivor rounds. Never modifies a live room or the bot policy file.
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { ANIMAL_SKILLS, PROFILES, rng, TICK_HZ, type AnimalId } from "@bb/shared";
import { useFlatArena } from "./fixtures/arena.ts";
import { Match } from "../src/game/match.ts";
import { readRoomMode } from "../src/game/modes/room-mode.ts";

process.env.REPLAY_OFF = "1";
const [label = "league", count = "27", start = "0"] = process.argv.slice(2);
assert.match(label,/^[\w-]+$/);
const animals = Object.keys(ANIMAL_SKILLS) as AnimalId[];
const path = "docs/review/SH17";
mkdirSync(path,{recursive:true});
const log = path + "/" + label + ".jsonl";
writeFileSync(log,"");
const arena = process.argv.includes("--arena");
const maps = ["cam_ranh_sub","fansipan_peak","golden_bridge"] as const;
for (let index = +start; index < +start + +count; index++) {
  const batch = Math.floor(index/27);
  const seed = 7919 + index * 619;
  const map = maps[batch % maps.length];
  const room = readRoomMode("last_stand","1x4",[map])!;
  const m = new Match("BOTS", "duo", "0", false, PROFILES.hackathon_full, ()=>{}, map, room);
  if (arena) {
    m.map = {...m.map,half:5,mechanics:[],survival:undefined};
    useFlatArena(m);
  }
  const order = [...animals], random = rng(193 + batch);
  for (let j=26; j>0; j--) {
    const k = Math.floor(random()*(j+1));
    [order[j],order[k]]=[order[k],order[j]];
  }
  Object.assign(m, {seed, sweeperSeed:seed, rand:rng(seed),botRand:rng(seed ^ 0x5bd1e995)});
  const actors = [0,1,5,12].map((offset,slot)=>{
    const animal = order[(index + offset)%27];
    const p = m.addPlayer(String(slot),animal,animal,true,()=>{},slot);
    assert.ok(typeof p !== "string");
    return p;
  });
  try {
    await m["startPlaying"]("0");
    clearInterval(m["loop"]);
    assert.equal(m.state,"playing");
    if (arena) actors.forEach((p,i)=>{
      const a = i * Math.PI/2 + (batch%4)*Math.PI/8;
      p.body!.setTranslation({x:3.6*Math.sin(a),y:1.1,z:3.6*Math.cos(a)},true);
    });
    const engine = m["modeEngine"]!;
    const rows = actors.map(p=>({id:p.animal,casts:0,hits:0,alive:0,win:false,stun:0,taken:0,landed:0}));
    const hit = m["hit"].bind(m);
    m["hit"] = (...args)=>{
      const result = hit(...args);
      if (result) {rows[Number(args[0].id)].landed++;rows[Number(args[1].id)].taken++}
      if (result && args[7]) rows[Number(args[0].id)].hits++;
      return result;
    };
    const cast = m["castAnimalSkill"].bind(m);
    m["castAnimalSkill"] = (...args)=>{
      rows[Number(args[0].id)].casts++;
      cast(...args);
    };
    if (process.argv.includes("--off")) for (const p of actors) p.skillCdUntil=Infinity;
    for (let t=0;t<(arena ? 18 : 190)*TICK_HZ && engine.currentPhase!=="round_end";t++) {
      m["tick"](1/TICK_HZ);
      for (let i=0;i<4;i++) if (!engine["knockedOutAt"].has(i)) { rows[i].alive++; if (m.isDazed(actors[i])) rows[i].stun++; }
    }
    if (!arena) assert.equal(engine.currentPhase,"round_end");
    rows.forEach((r,i)=>{r.win=engine.snapshot().scores[i]>0; r.alive=Math.round(r.alive/TICK_HZ)});
    appendFileSync(log,JSON.stringify({index,map:arena?"10m":map,seed,seconds:Math.round(m.time),rows})+"\n");
  } finally {m.destroy()}
}
