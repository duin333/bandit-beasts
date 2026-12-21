import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { SeabedDef } from "@bb/shared";

export interface SeabedSceneProps {
  seabed?: SeabedDef;
}

/**
 * C06 / C07 — Declarative R3F SeabedScene rendering the sloped shallow->deep underwater floor
 * (`SeabedDef`) so WaterTSL reveals coral, limestone shelves, lotus roots and riverbeds cleanly.
 */
export function SeabedScene({ seabed }: SeabedSceneProps) {
  const geo = useMemo(() => {
    if (!seabed) return null;
    const radius = Math.max(115, seabed.shallowRadius * 3.8);
    const segs = 28;
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2, segs, segs);
    g.rotateX(-Math.PI / 2);

    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const shallowCol = new THREE.Color(seabed.shelfColor ?? "#c8b98a");
    const deepCol = new THREE.Color(seabed.deepColor ?? "#1d4e5c");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      const t = Math.min(1, Math.max(0, (dist - seabed.shallowRadius * 0.45) / (seabed.shallowRadius * 1.15)));
      const smooth = t * t * (3 - 2 * t);
      const ripple = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.22;
      const shelfY = Math.min(-3.65, Math.max(seabed.floorY + 1.4, -3.85));
      pos.setY(i, shelfY * (1 - smooth) + seabed.floorY * smooth + ripple);

      tmp.copy(shallowCol).lerp(deepCol, smooth);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [seabed]);

  useEffect(() => () => { geo?.dispose(); }, [geo]);

  if (!seabed || !geo) return null;
  return (
    <mesh geometry={geo} receiveShadow>
      <meshLambertMaterial vertexColors flatShading />
    </mesh>
  );
}
