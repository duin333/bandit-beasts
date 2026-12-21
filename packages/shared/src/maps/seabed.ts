import type { BoxDef, BoxKind, V3, VietnamMapId } from "../mapkit";

export type SceneryLayerKind = "foreground" | "midground" | "background" | "seabed";

export type ProceduralPrimitiveKind =
  | "box"
  | "cylinder"
  | "cone"
  | "dome"
  | "coral"
  | "rock"
  | "lilypad"
  | "mountain"
  | "karst"
  | "cloud"
  | "hull"
  | "arch"
  | "pyramid"
  | "golden_hand"
  | "golden_ribbon"
  | "forest_slope"
  | "lobster_raft"
  | "river_terrain"
  | "lantern_glow"
  | "window_glow";

/**
 * Single-source scenery & landmark entry shared between Rapier3D (`apps/server`) and 3D rendering (`apps/web`).
 * When `solid: true`, `sceneryBoxes()` generates an authoritative `BoxDef` matching `pos/size` (<= 0.08m parity).
 */
export interface SceneryLayerDef {
  layer: SceneryLayerKind;
  /** Polyfork GLB key (`pf/...`) or procedural key (`proc/...`). */
  asset: string;
  pos: V3;
  size: V3;
  ry?: number;
  solid: boolean;
  /** Optional procedural shape & palette when `asset` starts with `proc/`. */
  primitive?: ProceduralPrimitiveKind;
  color?: string;
  /** Optional accent color (e.g. emerald crown on karst/mountain or gold trim). */
  accent?: string;
  /** BoxKind + cover flag used when `solid: true`. */
  kind?: BoxKind;
  cover?: boolean;
}

/**
 * Underwater seabed terrain + ecosystem props rendered beneath transparent stylized water.
 */
export interface SeabedDef {
  /** Deepest seabed elevation in meters (e.g. -5.5). */
  floorY: number;
  /** Shallow coastal/river shelf radius in meters for shallow->deep ramp. */
  shallowRadius: number;
  /** Optional shallow shelf tint (default warm sand). */
  shelfColor?: string;
  /** Optional deep basin tint (default deep teal-slate). */
  deepColor?: string;
  /** Coral clusters, seabed rocks, sunken logs, duckweed/bèo, anchor chains. */
  props: readonly SceneryLayerDef[];
}

export interface OsmFeature {
  id: string;
  role: string;
  kind: "polygon" | "line" | "point";
  /** Projected game-space [x, z] meter coordinates relative to (lat0, lon0). */
  coords: [number, number][];
}

export interface OsmFootprintFile {
  mapId: VietnamMapId;
  anchorName: string;
  lat0: number;
  lon0: number;
  scale: number;
  bbox: [number, number, number, number];
  attribution: string;
  extractedAt: string;
  zones: {
    playableRadius: number;
    midgroundRadius: number;
    backgroundRadius: number;
  };
  features: OsmFeature[];
}

export interface OsmMapMeta {
  attribution: string;
  anchorName: string;
  lat0: number;
  lon0: number;
  scale: number;
  playableRadius: number;
}

/**
 * Convert every `solid: true` scenery entry into an authoritative `BoxDef` so Rapier3D
 * and client rendering derive colliders from identical `pos/size` bounds.
 */
export function sceneryBoxes(layers: readonly SceneryLayerDef[]): BoxDef[] {
  const out: BoxDef[] = [];
  for (const entry of layers) {
    if (!entry.solid) continue;
    out.push({
      pos: entry.pos,
      size: entry.size,
      kind: entry.kind ?? "block",
      ...(entry.ry !== undefined ? { ry: entry.ry } : {}),
      ...(entry.cover ? { cover: true } : {}),
      ...(entry.color ? { c: entry.color } : {}),
      ...(entry.asset.startsWith("pf/") ? { m: entry.asset } : { hidden: true }),
    });
  }
  return out;
}

/** Deterministic equirectangular projection from WGS84 lat/lon to game-space XZ meters. */
export function projectOsmLatLon(
  lat: number,
  lon: number,
  lat0: number,
  lon0: number,
  scale: number,
): [number, number] {
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const x = Number(((lon - lon0) * 111320 * cosLat * scale).toFixed(2));
  const z = Number((-(lat - lat0) * 110540 * scale).toFixed(2));
  return [x, z];
}
