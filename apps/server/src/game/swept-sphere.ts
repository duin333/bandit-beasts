import type { Vector } from "@dimforge/rapier3d-compat";

// Ericson's slab test against the box expanded by the sphere radius.
// The direction is the displacement for one tick, so the result is in [0, 1].
export function rayVsExpandedAABB(origin: Vector, delta: Vector, center: Vector, half: Vector, radius: number): number | null {
  let enter = 0;
  let exit = 1;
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
    enter = Math.max(enter, Math.min(near, far));
    exit = Math.min(exit, Math.max(near, far));
    if (enter > exit) return null;
  }
  return enter;
}
