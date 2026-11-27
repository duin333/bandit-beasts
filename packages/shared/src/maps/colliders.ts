import type { MapId } from "../mapkit";

export interface ColliderPatch {
  ghost: number[];
  add: [number, number, number, number, number, number][];
}

/** Bản vá va chạm theo từng map (để rỗng sau khi thiết kế lại toàn bộ 11 map — mỗi box tự là collider chuẩn xác) */
export const COLLIDERS: Partial<Record<MapId, ColliderPatch>> = {};
