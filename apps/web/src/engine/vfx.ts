// Particle GPU-instanced: 1 draw call cho hạt hình khối va chạm + 1 draw call billboard sprite 16 hình thù riêng cho 18 Hiệu ứng mỹ phẩm.
import * as THREE from "three";
import { createFxSpriteTSLMaterial } from "../r3f/VfxSpriteTSL";

const MAX = 600;
const SMAX = 420;

export type FxShape =
  | "heart" | "bubble" | "leaf" | "star"
  | "snow" | "petal" | "smoke" | "flame"
  | "bolt" | "wisp" | "crystal" | "cyber"
  | "crescent" | "halo" | "void" | "solar" | "paw";

const SHAPE_IDX: Record<FxShape, number> = {
  heart: 0, bubble: 1, leaf: 2, star: 3,
  snow: 4, petal: 5, smoke: 6, flame: 7,
  bolt: 8, wisp: 9, crystal: 10, cyber: 11,
  crescent: 12, halo: 13, void: 14, solar: 15, paw: 16,
};

let _atlasTex: THREE.CanvasTexture | null = null;
/** Vẽ sprite-sheet 4×4 (512×512, mỗi ô 128×128) sắc nét cho toàn bộ 16 hình thù hiệu ứng */
function getFxAtlas(): THREE.CanvasTexture {
  if (_atlasTex) return _atlasTex;
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = S * 4; cv.height = S * 5;
  const g = cv.getContext("2d")!;
  const cell = (idx: number, fn: (cx: number, cy: number, r: number) => void) => {
    const col = idx % 4, row = Math.floor(idx / 4);
    g.save();
    g.translate(col * S, row * S);
    g.beginPath(); g.rect(0, 0, S, S); g.clip();
    fn(S / 2, S / 2, S * 0.39);
    g.restore();
  };

  // 0: Trái tim căng bóng
  cell(0, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 12;
    g.beginPath();
    g.moveTo(cx, cy + r * 0.85);
    g.bezierCurveTo(cx - r * 1.15, cy + r * 0.15, cx - r * 1.1, cy - r * 0.85, cx, cy - r * 0.25);
    g.bezierCurveTo(cx + r * 1.1, cy - r * 0.85, cx + r * 1.15, cy + r * 0.15, cx, cy + r * 0.85);
    g.closePath();
    const gr = g.createRadialGradient(cx - r * 0.28, cy - r * 0.25, r * 0.08, cx, cy, r * 1.1);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, "#dcdcdc"); gr.addColorStop(1, "#9a9a9a");
    g.fillStyle = gr; g.fill();
    g.shadowBlur = 0;
    // Điểm sáng bóng trên má tim
    g.beginPath(); g.ellipse(cx - r * 0.34, cy - r * 0.26, r * 0.17, r * 0.1, -0.5, 0, Math.PI * 2);
    g.fillStyle = "rgba(255,255,255,0.92)"; g.fill();
  });

  // 1: Bong bóng xà phòng trong suốt có viền sáng & ánh phản chiếu
  cell(1, (cx, cy, r) => {
    const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.05, cx, cy, r);
    gr.addColorStop(0, "rgba(255,255,255,0.22)");
    gr.addColorStop(0.7, "rgba(210,210,210,0.16)");
    gr.addColorStop(0.9, "rgba(240,240,240,0.82)");
    gr.addColorStop(1, "rgba(255,255,255,0.98)");
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = gr; g.fill();
    g.lineWidth = 3.5; g.strokeStyle = "rgba(255,255,255,0.95)"; g.stroke();
    g.beginPath(); g.ellipse(cx - r * 0.36, cy - r * 0.36, r * 0.22, r * 0.12, -0.65, 0, Math.PI * 2);
    g.fillStyle = "rgba(255,255,255,0.96)"; g.fill();
    g.beginPath(); g.arc(cx + r * 0.38, cy + r * 0.34, r * 0.09, 0, Math.PI * 2);
    g.fillStyle = "rgba(255,255,255,0.75)"; g.fill();
  });

  // 2: Lá cây có gân lá
  cell(2, (cx, cy, r) => {
    g.beginPath();
    g.moveTo(cx, cy - r * 1.02);
    g.quadraticCurveTo(cx + r * 0.85, cy - r * 0.2, cx, cy + r * 0.92);
    g.quadraticCurveTo(cx - r * 0.85, cy - r * 0.2, cx, cy - r * 1.02);
    g.closePath();
    const gr = g.createLinearGradient(cx - r * 0.6, cy - r, cx + r * 0.6, cy + r);
    gr.addColorStop(0, "#ededed"); gr.addColorStop(1, "#a8a8a8");
    g.fillStyle = gr; g.fill();
    g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(cx, cy - r * 0.82); g.lineTo(cx, cy + r * 1.05); g.stroke();
    for (const dy of [-0.3, 0.08, 0.42]) {
      g.beginPath();
      g.moveTo(cx, cy + r * dy); g.lineTo(cx + r * 0.34, cy + r * (dy - 0.22));
      g.moveTo(cx, cy + r * dy); g.lineTo(cx - r * 0.34, cy + r * (dy - 0.22));
      g.lineWidth = 1.8; g.stroke();
    }
  });

  // 3: Ngôi sao 4 cánh lấp lánh rực rỡ
  cell(3, (cx, cy, r) => {
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    glow.addColorStop(0, "rgba(255,255,255,1)"); glow.addColorStop(0.35, "rgba(235,235,235,0.65)"); glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r * 1.05 : r * 0.26;
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fillStyle = "#ffffff"; g.fill();
  });

  // 4: Bông tuyết 6 nhánh tinh thể
  cell(4, (cx, cy, r) => {
    g.strokeStyle = "#ffffff"; g.lineCap = "round";
    g.shadowColor = "#ffffff"; g.shadowBlur = 8;
    for (let i = 0; i < 6; i++) {
      g.save(); g.translate(cx, cy); g.rotate((i * Math.PI) / 3);
      g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.96); g.stroke();
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, -r * 0.45); g.lineTo(-r * 0.22, -r * 0.65);
      g.moveTo(0, -r * 0.45); g.lineTo(r * 0.22, -r * 0.65);
      g.moveTo(0, -r * 0.72); g.lineTo(-r * 0.16, -r * 0.88);
      g.moveTo(0, -r * 0.72); g.lineTo(r * 0.16, -r * 0.88);
      g.stroke();
      g.restore();
    }
    g.beginPath(); g.arc(cx, cy, r * 0.16, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill();
  });

  // 5: Cánh hoa anh đào (có khía chữ V trên đỉnh)
  cell(5, (cx, cy, r) => {
    g.beginPath();
    g.moveTo(cx, cy + r * 0.88);
    g.bezierCurveTo(cx - r * 0.82, cy + r * 0.35, cx - r * 0.72, cy - r * 0.72, cx - r * 0.14, cy - r * 0.88);
    g.lineTo(cx, cy - r * 0.56);
    g.lineTo(cx + r * 0.14, cy - r * 0.88);
    g.bezierCurveTo(cx + r * 0.72, cy - r * 0.72, cx + r * 0.82, cy + r * 0.35, cx, cy + r * 0.88);
    g.closePath();
    const gr = g.createLinearGradient(cx, cy - r, cx, cy + r);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.6, "#e8e8e8"); gr.addColorStop(1, "#bdbdbd");
    g.fillStyle = gr; g.fill();
  });

  // 6: Đám khói mềm bồng bềnh (volumetric puff)
  cell(6, (cx, cy, r) => {
    for (const [ox, oy, sr] of [[0, 0, 0.92], [-0.28, 0.1, 0.65], [0.28, 0.08, 0.65], [0, -0.24, 0.65]] as const) {
      const gr = g.createRadialGradient(cx + ox * r, cy + oy * r, 0, cx + ox * r, cy + oy * r, sr * r);
      gr.addColorStop(0, "rgba(235,235,235,0.62)");
      gr.addColorStop(0.55, "rgba(200,200,200,0.32)");
      gr.addColorStop(1, "rgba(180,180,180,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(cx + ox * r, cy + oy * r, sr * r, 0, Math.PI * 2); g.fill();
    }
  });

  // 7: Ngọn lửa hình giọt nước uốn lượn + lõi trắng sáng
  cell(7, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 12;
    g.beginPath();
    g.moveTo(cx, cy - r * 1.04);
    g.bezierCurveTo(cx + r * 0.72, cy - r * 0.2, cx + r * 0.84, cy + r * 0.78, cx, cy + r * 0.92);
    g.bezierCurveTo(cx - r * 0.84, cy + r * 0.78, cx - r * 0.72, cy - r * 0.2, cx, cy - r * 1.04);
    g.closePath();
    const gr = g.createRadialGradient(cx, cy + r * 0.25, r * 0.1, cx, cy, r * 1.05);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.45, "#dcdcdc"); gr.addColorStop(1, "#a0a0a0");
    g.fillStyle = gr; g.fill();
    g.shadowBlur = 0;
    // Lõi lửa sáng trắng
    g.beginPath();
    g.moveTo(cx, cy - r * 0.22);
    g.bezierCurveTo(cx + r * 0.34, cy + r * 0.2, cx + r * 0.36, cy + r * 0.74, cx, cy + r * 0.82);
    g.bezierCurveTo(cx - r * 0.36, cy + r * 0.74, cx - r * 0.34, cy + r * 0.2, cx, cy - r * 0.22);
    g.closePath(); g.fillStyle = "#ffffff"; g.fill();
  });

  // 8: Tia sét ziczac sắc bén
  cell(8, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(cx + r * 0.22, cy - r * 1.02);
    g.lineTo(cx - r * 0.48, cy + r * 0.04);
    g.lineTo(cx - r * 0.02, cy + r * 0.04);
    g.lineTo(cx - r * 0.26, cy + r * 1.02);
    g.lineTo(cx + r * 0.5, cy - r * 0.08);
    g.lineTo(cx + r * 0.04, cy - r * 0.08);
    g.closePath();
    g.fillStyle = "#ffffff"; g.fill();
  });

  // 9: Bóng ma / Linh hồn bay lơ lửng
  cell(9, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 14;
    g.beginPath();
    g.arc(cx, cy - r * 0.18, r * 0.62, Math.PI, 0, false);
    g.lineTo(cx + r * 0.62, cy + r * 0.68);
    g.quadraticCurveTo(cx + r * 0.36, cy + r * 0.42, cx + r * 0.18, cy + r * 0.78);
    g.quadraticCurveTo(cx, cy + r * 0.46, cx - r * 0.18, cy + r * 0.78);
    g.quadraticCurveTo(cx - r * 0.36, cy + r * 0.42, cx - r * 0.62, cy + r * 0.68);
    g.closePath();
    const gr = g.createRadialGradient(cx, cy - r * 0.15, r * 0.08, cx, cy, r * 0.9);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.65, "#d8d8d8"); gr.addColorStop(1, "rgba(180,180,180,0.4)");
    g.fillStyle = gr; g.fill();
    g.shadowBlur = 0;
    // Hai mắt nhỏ đáng yêu
    g.fillStyle = "#222233";
    g.beginPath(); g.arc(cx - r * 0.2, cy - r * 0.18, r * 0.11, 0, Math.PI * 2);
    g.arc(cx + r * 0.2, cy - r * 0.18, r * 0.11, 0, Math.PI * 2); g.fill();
  });

  // 10: Tinh thể băng sắc nhọn đa diện
  cell(10, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(cx, cy - r * 1.05);
    g.lineTo(cx + r * 0.56, cy);
    g.lineTo(cx, cy + r * 1.05);
    g.lineTo(cx - r * 0.56, cy);
    g.closePath();
    const gr = g.createLinearGradient(cx - r * 0.5, cy - r, cx + r * 0.5, cy + r);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#d4d4d4"); gr.addColorStop(1, "#9a9a9a");
    g.fillStyle = gr; g.fill();
    g.strokeStyle = "#ffffff"; g.lineWidth = 2.5; g.stroke();
    g.beginPath(); g.moveTo(cx, cy - r * 0.95); g.lineTo(cx, cy + r * 0.95); g.lineWidth = 2; g.stroke();
  });

  // 11: Ký tự Cyber Matrix phát sáng
  cell(11, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 10;
    g.strokeStyle = "#ffffff"; g.lineWidth = 4;
    g.strokeRect(cx - r * 0.65, cy - r * 0.65, r * 1.3, r * 1.3);
    g.fillStyle = "#ffffff";
    g.font = "900 34px monospace";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("01", cx, cy + 2);
  });

  // 12: Trăng lưỡi liềm (Huyết Nguyệt)
  cell(12, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 12;
    g.beginPath();
    g.arc(cx, cy, r * 0.9, 0.35 * Math.PI, 1.65 * Math.PI, false);
    g.arc(cx + r * 0.36, cy, r * 0.72, 1.52 * Math.PI, 0.48 * Math.PI, true);
    g.closePath();
    const gr = g.createLinearGradient(cx - r, cy - r, cx + r * 0.5, cy + r);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.6, "#dfdfdf"); gr.addColorStop(1, "#a6a6a6");
    g.fillStyle = gr; g.fill();
  });

  // 13: Hào quang Thánh (tia sáng chói 8 hướng + vòng sáng)
  cell(13, (cx, cy, r) => {
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    glow.addColorStop(0, "#ffffff"); glow.addColorStop(0.4, "rgba(255,255,255,0.6)"); glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ffffff"; g.lineWidth = 3.5;
    g.beginPath(); g.arc(cx, cy, r * 0.55, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const rad = i % 2 === 0 ? r * 1.02 : r * 0.35;
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fillStyle = "#ffffff"; g.fill();
  });

  // 14: Vòng xoáy Hư Không
  cell(14, (cx, cy, r) => {
    g.shadowColor = "#ffffff"; g.shadowBlur = 12;
    g.strokeStyle = "#ffffff"; g.lineCap = "round";
    for (let arm = 0; arm < 3; arm++) {
      g.beginPath();
      for (let t = 0; t <= 24; t++) {
        const k = t / 24;
        const a = arm * ((Math.PI * 2) / 3) + k * 3.6;
        const rad = k * r * 0.94;
        const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
        if (t === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.lineWidth = 5; g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, r * 0.2, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill();
  });

  // 15: Vòng Nhật Thực rực lửa
  cell(15, (cx, cy, r) => {
    const glow = g.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
    glow.addColorStop(0, "rgba(255,255,255,0)");
    glow.addColorStop(0.48, "rgba(255,255,255,0.98)");
    glow.addColorStop(0.68, "rgba(235,235,235,0.75)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx, cy, r * 0.44, 0, Math.PI * 2); g.fillStyle = "#141020"; g.fill();
    g.lineWidth = 4; g.strokeStyle = "#ffffff"; g.stroke();
  });

  cell(16, (cx, cy, r) => {
    g.fillStyle = "#dedede";
    g.beginPath(); g.ellipse(cx, cy + r * 0.3, r * 0.50, r * 0.39, 0, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 4; i++) {
      const x = (-0.63 + i * 0.42) * r;
      g.beginPath(); g.ellipse(cx + x, cy - r * 0.47 + Math.abs(x) * 0.28, r * 0.15, r * 0.23, x / r * 0.53, 0, Math.PI * 2); g.fill();
    }
  });
  _atlasTex = new THREE.CanvasTexture(cv);
  _atlasTex.colorSpace = THREE.SRGBColorSpace;
  _atlasTex.needsUpdate = true;
  return _atlasTex;
}

interface P { alive: boolean; pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; color: THREE.Color; grav: number }
interface SP {
  pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number;
  size: number; color: THREE.Color; grav: number; rot: number; spin: number; sway: number; ph: number; cell: number;
}

export class Vfx {
  private mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private alive = 0;
  private over = 0;

  // Hệ thống hạt billboard sprite 16 hình thù riêng (trái tim, tuyết, hoa anh đào, sét, lửa...)
  private sMesh: THREE.InstancedMesh;
  private sps: SP[] = [];
  private sAlive = 0;
  private sOver = 0;
  private aPos: THREE.InstancedBufferAttribute;
  private aColor: THREE.InstancedBufferAttribute;
  private aMeta: THREE.InstancedBufferAttribute;

  shake = 0;
  private scale = 1;
  private cosmeticBudget = 0;
  setScale(k: number) { this.scale = k; }
  beginCosmeticFrame() { this.cosmeticBudget = this.lowQuality ? 22 : 52; }
  cosmeticSprite(at: [number, number, number], shape: FxShape, color: string, opts: { life: number; size: number; up: number; rot?: number; flat?: boolean }) {
    if (this.cosmeticBudget <= 0 || this.sAlive >= (this.lowQuality ? 150 : 320)) return;
    this.cosmeticBudget--;
    this.emitSprite(at, shape, color, 1, opts.flat ? 0 : 0.2, { ...opts, grav: 0 });
  }

  private tslEnabled = false;
  enableTSL() {
    if (this.tslEnabled) return;
    this.tslEnabled = true;
    const prev = this.sMesh.material as THREE.Material;
    this.sMesh.material = createFxSpriteTSLMaterial(getFxAtlas()) as unknown as THREE.Material;
    prev.dispose();
  }

  constructor(scene: THREE.Scene, private lowQuality = false, useTSL = false) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX; i++) {
      this.ps.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1, size: 1, color: new THREE.Color(), grav: 0 });
      this.mesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.mesh.count = 0;
    scene.add(this.mesh);

    const sGeo = new THREE.PlaneGeometry(1, 1);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(SMAX * 3), 3);
    this.aColor = new THREE.InstancedBufferAttribute(new Float32Array(SMAX * 3), 3);
    this.aMeta = new THREE.InstancedBufferAttribute(new Float32Array(SMAX * 4), 4);
    this.aPos.setUsage(THREE.DynamicDrawUsage);
    this.aColor.setUsage(THREE.DynamicDrawUsage);
    this.aMeta.setUsage(THREE.DynamicDrawUsage);
    sGeo.setAttribute("aPos", this.aPos);
    sGeo.setAttribute("aColor", this.aColor);
    sGeo.setAttribute("aMeta", this.aMeta);
    const sMat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: getFxAtlas() } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aPos;
        attribute vec3 aColor;
        attribute vec4 aMeta;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(aMeta.y), s = sin(aMeta.y);
          vec2 rp = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aMeta.x;
          bool onFloor = aMeta.w >= 32.0;
          vec3 wp = aPos + (onFloor ? vec3(rp.x, 0.0, -rp.y) : camRight * rp.x + camUp * rp.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          float idx = mod(floor(aMeta.w + 0.5), 32.0);
          float col = mod(idx, 4.0);
          float row = 4.0 - floor(idx / 4.0);
          vUv = (uv + vec2(col, row)) * vec2(0.25, 0.20);
          vColor = aColor;
          vAlpha = aMeta.z;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uAtlas, vUv);
          if (tex.a < 0.04) discard;
          float hi = smoothstep(0.86, 1.0, min(tex.r, min(tex.g, tex.b)));
          vec3 col = mix(tex.rgb * vColor, vec3(1.0), hi * 0.55);
          gl_FragColor = vec4(col, tex.a * vAlpha);
        }
      `,
    });
    this.sMesh = new THREE.InstancedMesh(sGeo, useTSL ? (createFxSpriteTSLMaterial(getFxAtlas()) as unknown as THREE.Material) : sMat, SMAX);
    if (useTSL) {
      this.tslEnabled = true;
      sMat.dispose();
    }
    this.sMesh.frustumCulled = false;
    this.sMesh.renderOrder = 12;
    this.sMesh.count = 0;
    for (let i = 0; i < SMAX; i++) {
      this.sps.push({
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1,
        size: 0.4, color: new THREE.Color(), grav: 0, rot: 0, spin: 0, sway: 0, ph: 0, cell: 0,
      });
    }
    scene.add(this.sMesh);
  }

  burst(at: [number, number, number], color: string | number, n: number, speed = 4, opts: { up?: number; grav?: number; life?: number; size?: number } = {}) {
    if (this.lowQuality) n = Math.ceil(n / 2);
    n = Math.max(1, Math.ceil(n * this.scale));
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const p = this.ps[this.alive < MAX ? this.alive++ : (this.over = (this.over + 1) % MAX)];
      p.alive = true;
      p.pos.set(at[0], at[1], at[2]);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random();
      p.vel.set(Math.cos(a) * speed * r, (opts.up ?? 3) * (0.5 + Math.random()), Math.sin(a) * speed * r);
      p.life = 0;
      p.max = (opts.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      p.size = (opts.size ?? 1) * (0.6 + Math.random() * 0.8);
      p.grav = opts.grav ?? -12;
      p.color.copy(c);
    }
  }

  /** Bắn hạt sprite đúng hình thù (trái tim, tuyết, cánh hoa, tia sét, lửa, bóng ma...) */
  emitSprite(
    at: [number, number, number],
    shape: FxShape,
    color: string | number,
    n: number,
    speed = 1,
    opts: { up?: number; grav?: number; life?: number; size?: number; spin?: number; sway?: number; rot?: number; vx?: number; vz?: number; flat?: boolean } = {},
  ) {
    if (this.lowQuality) n = Math.ceil(n / 2);
    n = Math.max(1, Math.ceil(n * this.scale));
    const c = new THREE.Color(color);
    const cell = SHAPE_IDX[shape] ?? 0;
    for (let i = 0; i < n; i++) {
      const p = this.sps[this.sAlive < SMAX ? this.sAlive++ : (this.sOver = (this.sOver + 1) % SMAX)];
      p.pos.set(at[0], at[1], at[2]);
      const a = Math.random() * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.75;
      p.vel.set((opts.vx ?? 0) + Math.cos(a) * speed * r, (opts.up ?? 1.8) * (0.6 + Math.random() * 0.7), (opts.vz ?? 0) + Math.sin(a) * speed * r);
      p.life = 0;
      p.max = (opts.life ?? 0.9) * (0.75 + Math.random() * 0.5);
      p.size = (opts.size ?? 0.42) * (0.78 + Math.random() * 0.45);
      p.grav = opts.grav ?? -1.2;
      p.rot = opts.rot !== undefined ? opts.rot : (Math.random() - 0.5) * 0.6;
      p.spin = opts.spin ?? 0;
      p.sway = opts.sway ?? 0;
      p.ph = Math.random() * Math.PI * 2;
      p.cell = cell + (opts.flat ? 32 : 0);
      p.color.copy(c);
    }
  }

  update(dt: number) {
    // 1. Hạt hình khối gameplay
    const arr = this.mesh.instanceMatrix.array as Float32Array;
    const col = this.mesh.instanceColor?.array as Float32Array | undefined;
    for (let i = 0; i < this.alive; ) {
      const p = this.ps[i];
      p.life += dt;
      if (p.life >= p.max) {
        const last = --this.alive;
        this.ps[i] = this.ps[last]; this.ps[last] = p; p.alive = false;
        continue;
      }
      p.vel.y += p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * (1 - p.life / p.max), o = i * 16;
      arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
      arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0;
      arr[o + 12] = p.pos.x; arr[o + 13] = p.pos.y; arr[o + 14] = p.pos.z; arr[o + 15] = 1;
      if (col) { col[i * 3] = p.color.r; col[i * 3 + 1] = p.color.g; col[i * 3 + 2] = p.color.b; }
      i++;
    }
    this.mesh.count = this.alive;
    if (this.alive) { this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }

    // 2. Hạt billboard sprite 16 hình thù mỹ phẩm
    const pa = this.aPos.array as Float32Array;
    const ca = this.aColor.array as Float32Array;
    const ma = this.aMeta.array as Float32Array;
    for (let i = 0; i < this.sAlive; ) {
      const p = this.sps[i];
      p.life += dt;
      if (p.life >= p.max) {
        const last = --this.sAlive;
        this.sps[i] = this.sps[last]; this.sps[last] = p;
        continue;
      }
      p.vel.y += p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.sway > 0) {
        p.pos.x += Math.sin(p.life * 4.5 + p.ph) * p.sway * dt;
        p.pos.z += Math.cos(p.life * 3.8 + p.ph) * p.sway * dt;
      }
      p.rot += p.spin * dt;
      const k = p.life / p.max;
      const fadeIn = Math.min(1, k * 5.5);
      const fadeOut = 1 - Math.max(0, (k - 0.55) / 0.45);
      const alpha = fadeIn * fadeOut;
      const sz = p.size * (0.72 + 0.35 * fadeIn) * (1 - k * 0.25);
      const i3 = i * 3, i4 = i * 4;
      pa[i3] = p.pos.x; pa[i3 + 1] = p.pos.y; pa[i3 + 2] = p.pos.z;
      ca[i3] = p.color.r; ca[i3 + 1] = p.color.g; ca[i3 + 2] = p.color.b;
      ma[i4] = sz; ma[i4 + 1] = p.rot; ma[i4 + 2] = alpha; ma[i4 + 3] = p.cell;
      i++;
    }
    this.sMesh.count = this.sAlive;
    if (this.sAlive) {
      this.aPos.needsUpdate = true;
      this.aColor.needsUpdate = true;
      this.aMeta.needsUpdate = true;
    }

    this.shake = Math.max(0, this.shake - dt * 3);
  }
}
