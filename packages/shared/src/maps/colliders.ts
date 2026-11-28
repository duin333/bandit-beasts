import type { MapId } from "../mapkit";

export interface ColliderPatch {
  ghost: number[];
  add: [number, number, number, number, number, number][];
}

/** Legacy audit compatibility only. Runtime colliders come directly from measured map data. */
export const COLLIDERS: Readonly<Partial<Record<MapId, ColliderPatch>>> = Object.freeze({});
