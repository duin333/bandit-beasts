import type { Vector } from "@dimforge/rapier3d-compat";

export type SweptHit = { t: number; normal: Vector };

// Ericson's slab test against the box expanded by the sphere radius.
// The direction is the displacement for one tick, so the result is in [0, 1].
export function rayVsExpandedAABBHit(origin: Vector, delta: Vector, center: Vector, half: Vector, radius: number): SweptHit | null {
  let enter = 0;
  let exit = 1;
  let hitAxis: "x" | "y" | "z" | null = null;
  let hitSign = 0;
  for (const axis of ["x", "y", "z"] as const) {
    const offset = origin[axis] - center[axis];
    const extent = half[axis] + radius;
    const travel = delta[axis];
    if (Math.abs(travel) < 1e-8) {
      if (Math.abs(offset) > extent) return null;
      continue;
    }
    const near = (-extent - offset) / travel;
    const far = (extent - offset) / travel;
    const t0 = Math.min(near, far);
    const t1 = Math.max(near, far);
    if (t0 > enter) {
      enter = t0;
      hitAxis = axis;
      hitSign = travel > 0 ? -1 : 1;
    }
    exit = Math.min(exit, t1);
    if (enter > exit) return null;
  }
  const normal: Vector = { x: 0, y: 0, z: 0 };
  if (hitAxis) {
    normal[hitAxis] = hitSign;
  } else {
    // Started touching or slightly overlapping the expanded AABB: resolve along minimum-penetration axis
    let minPen = Infinity;
    let bestAxis: "x" | "y" | "z" = "y";
    let bestSign = 1;
    for (const axis of ["x", "y", "z"] as const) {
      const offset = origin[axis] - center[axis];
      const pen = (half[axis] + radius) - Math.abs(offset);
      if (pen < minPen) {
        minPen = pen;
        bestAxis = axis;
        bestSign = offset >= 0 ? 1 : -1;
      }
    }
    normal[bestAxis] = bestSign;
  }
  return { t: enter, normal };
}

export function rayVsExpandedAABB(origin: Vector, delta: Vector, center: Vector, half: Vector, radius: number): number | null {
  return rayVsExpandedAABBHit(origin, delta, center, half, radius)?.t ?? null;
}
