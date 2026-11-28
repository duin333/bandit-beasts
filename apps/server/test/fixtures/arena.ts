import { slab } from "@bb/shared";
import type { Match } from "../../src/game/match.ts";

/** Keep real Rapier/player/objective logic, without production-map cover or hazards. */
export function useFlatArena(match: Match) {
  match.map = {
    ...match.map,
    boxes: [slab("floor", 0, 0, match.map.half * 2, match.map.half * 2, 0, 2)],
    props: [], zones: [], movers: [], levers: [], sweepers: [],
  };
}
