import { RAW_MAPS as MAPS } from "@bb/shared";
import { writeFileSync } from "node:fs";
const o: any = {};
for (const [id, m] of Object.entries(MAPS)) o[id] = { boxes: m.boxes, props: m.props, movers: m.movers, levers: m.levers.map((l: any) => ({ shut: l.shut, open: l.open })), vaults: m.vaults, spawns: m.spawns, coinSpawns: m.coinSpawns, dropPoints: m.dropPoints };
writeFileSync("/tmp/maps.json", JSON.stringify(o));
console.log(Object.entries(o).map(([k, v]: any) => `${k} boxes=${v.boxes.length} props=${v.props.length} modelBoxes=${v.boxes.filter((b: any) => b.m).length}`).join("\n"));
