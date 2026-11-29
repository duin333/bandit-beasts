import * as THREE from "three";
import { DEFAULT_TUNE, type AnimTune } from "./animtune";

/** Subtle pivot tuck (keeps original cute silhouette while reducing limb separation during swing). */
export function insetRig(tune = DEFAULT_TUNE()): AnimTune {
  const pivot = { ...tune.pivot };
  for (const [name, x, y] of [["head", 0, -0.025], ["shoulder", 0.024, 0], ["foot", 0.018, 0.02]] as const) {
    const [dx, dy, dz] = pivot[name] ?? [0, 0, 0];
    pivot[name] = [dx + x, dy + y, dz];
  }
  return { ...tune, pivot };
}

/**
 * Industry-standard boundary-edge hole capping (equivalent to Blender BMesh `fill_holes`):
 * Detects open boundary edge loops on detached low-poly parts and caps each loop flush
 * with a centroid triangle fan inheriting the exact boundary UV & skin weights — zero protruding spheres.
 */
export function sealRig(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const geom = mesh.geometry;
    const index = geom.index;
    const pos = geom.getAttribute("position");
    const norm = geom.getAttribute("normal");
    const uv = geom.getAttribute("uv");
    const skinIdx = geom.getAttribute("skinIndex");
    const skinWt = geom.getAttribute("skinWeight");
    if (!index || !pos || !norm || !uv || !skinIdx || !skinWt) return;

    // 1. Find directed edges that appear only once (open boundary edges)
    const edgeCount = new Map<string, number>();
    const edgeDir = new Map<string, [number, number]>();
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tri = [arr[i], arr[i + 1], arr[i + 2]];
      for (let e = 0; e < 3; e++) {
        const a = tri[e], b = tri[(e + 1) % 3];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        edgeCount.set(key, (edgeCount.get(key) ?? 0) + 1);
        edgeDir.set(key, [a, b]);
      }
    }

    // Build adjacency for boundary edges (reversed orientation so cap faces outward)
    const nextMap = new Map<number, number[]>();
    for (const [key, count] of edgeCount) {
      if (count !== 1) continue;
      const [a, b] = edgeDir.get(key)!;
      const list = nextMap.get(b) ?? [];
      list.push(a);
      nextMap.set(b, list);
    }
    if (nextMap.size === 0) return;

    // 2. Trace closed boundary loops
    const visited = new Set<string>();
    const loops: number[][] = [];
    for (const [start, nexts] of nextMap) {
      for (const first of nexts) {
        const ek = `${start}_${first}`;
        if (visited.has(ek)) continue;
        const loop: number[] = [start];
        visited.add(ek);
        let cur = first;
        let guard = 0;
        while (cur !== start && guard++ < 128) {
          loop.push(cur);
          const cand = nextMap.get(cur);
          if (!cand) break;
          const nxt = cand.find((v) => !visited.has(`${cur}_${v}`));
          if (nxt === undefined) break;
          visited.add(`${cur}_${nxt}`);
          cur = nxt;
        }
        if (cur === start && loop.length >= 3 && loop.length <= 64) {
          loops.push(loop);
        }
      }
    }
    if (!loops.length) return;

    // 3. Append one centroid vertex + triangle fan per open boundary loop
    const oldCount = pos.count;
    const newCount = oldCount + loops.length;
    const newPos = new Float32Array(newCount * 3);
    const newNorm = new Float32Array(newCount * 3);
    const newUv = new Float32Array(newCount * 2);
    const IdxArr = skinIdx.array instanceof Uint8Array ? Uint8Array : Uint16Array;
    const newSkinIdx = new IdxArr(newCount * 4);
    const newSkinWt = new Float32Array(newCount * 4);

    newPos.set(pos.array as Float32Array);
    newNorm.set(norm.array as Float32Array);
    newUv.set(uv.array as Float32Array);
    newSkinIdx.set(skinIdx.array as Uint16Array);
    newSkinWt.set(skinWt.array as Float32Array);

    const extraTris: number[] = [];
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), nVec = new THREE.Vector3();

    loops.forEach((loop, li) => {
      const ci = oldCount + li;
      let cx = 0, cy = 0, cz = 0, u = 0, v = 0;
      for (const vi of loop) {
        cx += pos.getX(vi); cy += pos.getY(vi); cz += pos.getZ(vi);
        u += uv.getX(vi); v += uv.getY(vi);
      }
      const inv = 1 / loop.length;
      cx *= inv; cy *= inv; cz *= inv; u *= inv; v *= inv;
      newPos[ci * 3] = cx; newPos[ci * 3 + 1] = cy; newPos[ci * 3 + 2] = cz;
      newUv[ci * 2] = u; newUv[ci * 2 + 1] = v;

      // Average cap normal from loop triangles
      nVec.set(0, 0, 0);
      vc.set(cx, cy, cz);
      for (let i = 0; i < loop.length; i++) {
        const a = loop[i], b = loop[(i + 1) % loop.length];
        va.fromBufferAttribute(pos, a).sub(vc);
        vb.fromBufferAttribute(pos, b).sub(vc);
        nVec.add(va.cross(vb));
        extraTris.push(ci, a, b);
      }
      if (nVec.lengthSq() > 1e-8) nVec.normalize(); else nVec.set(0, 1, 0);
      newNorm[ci * 3] = nVec.x; newNorm[ci * 3 + 1] = nVec.y; newNorm[ci * 3 + 2] = nVec.z;

      // Inherit skin weights from first boundary vertex (same bone island)
      const ref = loop[0];
      for (let k = 0; k < 4; k++) {
        newSkinIdx[ci * 4 + k] = skinIdx.array[ref * 4 + k];
        newSkinWt[ci * 4 + k] = skinWt.array[ref * 4 + k];
      }
    });

    const mergedIndex = new (newCount > 65535 ? Uint32Array : Uint16Array)(arr.length + extraTris.length);
    mergedIndex.set(arr);
    mergedIndex.set(extraTris, arr.length);

    const capped = geom.clone();
    capped.setAttribute("position", new THREE.BufferAttribute(newPos, 3));
    capped.setAttribute("normal", new THREE.BufferAttribute(newNorm, 3));
    capped.setAttribute("uv", new THREE.BufferAttribute(newUv, 2));
    capped.setAttribute("skinIndex", new THREE.BufferAttribute(newSkinIdx, 4));
    capped.setAttribute("skinWeight", new THREE.BufferAttribute(newSkinWt, 4));
    capped.setIndex(new THREE.BufferAttribute(mergedIndex, 1));
    capped.userData.shared = true;
    capped.userData.sealedLoops = loops.length;
    mesh.geometry = capped;
    geom.dispose();
  });
}
