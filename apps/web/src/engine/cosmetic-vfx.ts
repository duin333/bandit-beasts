import { ANIMAL_ATTACK, FX, type FxId, type FxSlot } from "@bb/shared";
import * as THREE from "three";
import type { AnimalView } from "./scene-kit";
import type { FxShape, Vfx } from "./vfx";

const shapes: Record<FxId, FxShape> = {
  // 18 hiệu ứng gốc
  bubbles: "bubble", leaves: "leaf", stars: "star", hearts: "heart", snow: "snow",
  sakura_petals: "petal", poison_mist: "smoke", flames: "flame", sparks: "bolt", wisps: "wisp",
  frost_nova: "crystal", cyber_matrix: "cyber", lightning: "bolt", blood_moon: "crescent",
  rainbow: "star", aura: "halo", void_rift: "void", solar_flare: "solar",
  // 12 hiệu ứng mới theo bộ chủ đề Skin
  sakura_blossom: "petal", ice_shards: "crystal", galaxy_nebula: "star", gold_glory: "halo",
  magma_steps: "flame", galaxy_trail: "star", gold_steps: "halo", aurora_steps: "wisp",
  sakura_crown: "petal", frost_crown: "snow", cyber_halo: "cyber", aurora_halo: "halo",
};

const anchorPoint = new THREE.Vector3();
const strikePos = new THREE.Vector3();
const fwdDir = new THREE.Vector3();
const rightDir = new THREE.Vector3();
const posOf = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];
const colorAt = (colors: string[], step: number) => colors[Math.floor(Math.abs(step)) % colors.length];

function handWorldPos(view: AnimalView, side: number, out: THREE.Vector3) {
  const rigShoulders = view.model?.rig?.shoulders;
  if (rigShoulders && rigShoulders.length > 0) {
    const bone = rigShoulders[side % rigShoulders.length];
    bone.localToWorld(out.set(side ? 0.1 : -0.1, -0.32, 0.28));
  } else {
    (side ? view.armL : view.armR).localToWorld(out.set(0, -0.32, 0.24));
  }
  return out;
}

export function drawCosmeticFx(
  vfx: Vfx, view: AnimalView, dt: number, time: number, attacking: boolean,
  floorAt: (x: number, z: number, nearY: number) => number | null,
  preview = false,
) {
  const legacy = view.fx && FX[view.fx];
  const equipped = (slot: FxSlot) => view.fxSlots ? view.fxSlots[slot] : legacy && legacy.slot === slot ? legacy.id : undefined;
  const trail = equipped("body_hand"), foot = equipped("footprint"), crown = equipped("head");
  if (!trail && !foot && !crown) return;
  const state = (view.cosmetic ??= { bodyAt: 0, headAt: 0, step: -1, wasAttacking: false, handIdx: 0 });

  if (trail) {
    const fx = FX[trail];
    const shape = shapes[trail];
    const punchStart = attacking && !state.wasAttacking;
    state.wasAttacking = attacking;

    fwdDir.set(0, 0, 1).applyQuaternion(view.root.quaternion).normalize();
    rightDir.set(1, 0, 0).applyQuaternion(view.root.quaternion).normalize();

    const style = ANIMAL_ATTACK[view.animal];
    const headStrike = attacking && (style === "headbutt" || style === "bite_lunge");
    const kick = attacking && style === "wing_kick";
    const side = view.clip.punchAlt ? 1 : 0;

    // 1) Bùng nổ hiệu ứng vung tay rõ nét ngay khoảnh khắc ra đòn (cạnh lên của đấm/đánh)
    if (punchStart) {
      state.bodyAt = 0;
      if (headStrike) view.sockets.head.localToWorld(anchorPoint.set(0, -0.1, 0.55));
      else if (kick) (view.model?.rig?.feet[side] ?? view.feet[side]).localToWorld(anchorPoint.set(0, 0.1, 0.35));
      else handWorldPos(view, side, anchorPoint);

      const swingDir = side ? -1 : 1;
      for (let i = 0; i < 5; i++) {
        const t = i / 4; // 0..1 dọc theo cung đấm phía trước
        const arcLateral = (t - 0.5) * 0.95 * swingDir;
        const arcForward = 0.28 + Math.sin(t * Math.PI) * 0.72;
        const arcUp = (t - 0.35) * 0.28;
        strikePos.copy(anchorPoint)
          .addScaledVector(fwdDir, arcForward)
          .addScaledVector(rightDir, arcLateral);
        strikePos.y += arcUp;
        vfx.cosmeticSprite(posOf(strikePos), shape, colorAt(fx.colors, i + time * 8), {
          life: 0.42 + t * 0.12,
          size: 0.68 + Math.sin(t * Math.PI) * 0.34,
          up: 0.45,
          rot: swingDir * (t - 0.5) * 1.4,
        });
      }
      // Tia nổ 3D nhẹ ở mũi nắm đấm để nhìn cực rõ kể cả góc camera sau lưng trong trận
      strikePos.copy(anchorPoint).addScaledVector(fwdDir, 0.72);
      vfx.burst(posOf(strikePos), fx.colors[0], preview ? 5 : 8, 3.8, {
        up: 1.4, grav: -4.5, life: 0.34, size: 1.05,
      });
    }

    // 2) Vệt tay liên tục khi đang vung đòn + ánh sáng 2 tay & thân khi di chuyển/đứng yên
    state.bodyAt -= dt;
    if (state.bodyAt <= 0) {
      if (attacking) {
        if (headStrike) view.sockets.head.localToWorld(anchorPoint.set(0, -0.12, 0.52));
        else if (kick) (view.model?.rig?.feet[side] ?? view.feet[side]).localToWorld(anchorPoint.set(0, 0.08, 0.32));
        else handWorldPos(view, side, anchorPoint);
        anchorPoint.addScaledVector(fwdDir, 0.38);
        vfx.cosmeticSprite(posOf(anchorPoint), shape, colorAt(fx.colors, time * 10), {
          life: 0.4, size: 0.82, up: 0.45,
        });
        state.bodyAt = 0.028;
      } else {
        const idx = (state.handIdx = ((state.handIdx ?? 0) + 1) % 3);
        if (idx < 2) {
          // Luân phiên tỏa hiệu ứng trực tiếp trên tay phải & tay trái
          handWorldPos(view, idx, anchorPoint);
          anchorPoint.addScaledVector(fwdDir, 0.12);
          vfx.cosmeticSprite(posOf(anchorPoint), shape, colorAt(fx.colors, time * 6 + idx), {
            life: 0.62, size: 0.58, up: 0.75,
          });
        } else {
          // Hào quang nhẹ quanh thân
          view.sockets.back.localToWorld(anchorPoint.set(Math.sin(time * 4.5) * 0.46, Math.sin(time * 3.8) * 0.24, 0.14));
          vfx.cosmeticSprite(posOf(anchorPoint), shape, colorAt(fx.colors, time * 6 + 2), {
            life: 0.78, size: 0.64, up: 0.9,
          });
        }
        state.bodyAt = Math.max(fx.every * 0.7, 0.07);
      }
    }
  } else {
    state.wasAttacking = false;
  }

  if (foot) {
    const clip = view.model?.current;
    const gait = clip && /^(Walk|Jog|Sprint)/.test(clip) ? view.model?.actions[clip] : undefined;
    const phase = preview
      ? Math.floor(time * 2.4) % 2
      : gait ? Math.floor(2 * gait.time / gait.getClip().duration) % 2
      : view.model ? -1 : Math.floor(view.phase / Math.PI);
    if (phase !== state.step && phase >= 0 && state.step >= 0) {
      const side = phase % 2;
      const joint = view.model?.rig?.feet[side] ?? view.feet[side];
      joint.getWorldPosition(anchorPoint);
      const surface = floorAt(anchorPoint.x, anchorPoint.z, anchorPoint.y);
      if (surface !== null && (preview || Math.abs(anchorPoint.y - surface) < 0.35)) {
        anchorPoint.y = surface + 0.035;
        if (preview) anchorPoint.z += (side ? -0.18 : 0.18);
        const fx = FX[foot], color = colorAt(fx.colors, phase), color2 = colorAt(fx.colors, phase + 1);
        vfx.cosmeticSprite(posOf(anchorPoint), "paw", color, { life: 1.55, size: 0.52, up: 0, flat: true, rot: -view.root.rotation.y });
        vfx.cosmeticSprite(posOf(anchorPoint), shapes[foot], color, { life: 0.58, size: 0.52, up: 0.85 });
        anchorPoint.y += 0.12;
        vfx.cosmeticSprite(posOf(anchorPoint), shapes[foot], color2, { life: 0.46, size: 0.42, up: 1.15 });
      }
    }
    state.step = phase;
  } else state.step = -1;

  if (crown) {
    const fx = FX[crown];
    state.headAt -= dt;
    if (state.headAt <= 0) {
      const theta = time * 4.2;
      const shape = shapes[crown];
      for (let k = 0; k < 2; k++) {
        const a = theta + k * Math.PI;
        view.sockets.head.localToWorld(anchorPoint.set(Math.cos(a) * 0.42, 0.56 + Math.sin(time * 3 + k) * 0.05, Math.sin(a) * 0.42));
        vfx.cosmeticSprite(posOf(anchorPoint), shape, colorAt(fx.colors, time * 5 + k), { life: 0.6, size: 0.68, up: 0.42 });
      }
      state.headAt = Math.max(fx.every * 0.85, 0.09);
    }
  }
}
