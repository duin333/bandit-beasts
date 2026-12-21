export * from "./modes";
export * from "./mechanics";
export * from "./mechanics-codec";
export * from "./constants";
export * from "./animals";
export * from "./passives";
export * from "./skills";
export * from "./augments";
export * from "./events";
export * from "./map";
export { POLYFORK_BOUNDS, type PolyforkBound, type PolyforkNightZone } from "./polyfork-bounds";
export * from "./profiles";
export * from "./protocol";
export * from "./sim";
export * from "./codec";
export * from "./skins";
export * from "./drops";
export * from "./chaos";
export * from "./emotes";
export * from "./cosmetics";
export * from "./hitzones";
export * from "./social";

/** RNG có seed (mulberry32) — dùng cho roll lõi/sự kiện để commit-reveal kiểm chứng được */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export * from "./challenges";
export * from "./progression";
export * from "./loot";
export * from "./maps/custom";
export * from "./region";
export * from "./stream";
export * from "./contacts";

export { bridgeHeight } from "./maps/golden_bridge";

export * from "./practice";
