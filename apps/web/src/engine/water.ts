import * as THREE from "three";

const VERTEX = /* glsl */ `
uniform float uTime, uAmplitude;
varying vec3 worldPosition, viewPosition;
varying vec4 clipPosition;
#include <fog_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec2 p = world.xz;
  float wave = sin(dot(p, vec2(0.41, 0.17)) - uTime * 1.32) * 0.64
             + sin(dot(p, vec2(-0.18, 0.52)) + uTime * 1.68) * 0.36;
  world.y += uAmplitude * wave;
  worldPosition = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  viewPosition = mvPosition.xyz;
  clipPosition = projectionMatrix * mvPosition;
  gl_Position = clipPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime, uNight, uRain, uNear, uFar, uSceneReady;
uniform vec3 uBase, uSky, uSun, uSunDir;
uniform int uTier;
uniform sampler2D uOpaque, uDepth;
uniform mat4 uProjection;
varying vec3 worldPosition, viewPosition;
varying vec4 clipPosition;
#include <packing>
#include <fog_pars_fragment>
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}
float depthAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(uDepth, uv).r, uNear, uFar); }
vec3 reflectionColor(vec3 ray, vec3 base) {
  for (int i = 0; i < 8; i++) {
    vec3 point = viewPosition + ray * (0.7 + 0.85 * float(i));
    if (point.z > -uNear) break;
    vec4 clip = uProjection * vec4(point, 1.0);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    if (min(min(uv.x, uv.y), min(1.0-uv.x, 1.0-uv.y)) < 0.01) break;
    float difference = -point.z - depthAt(uv);
    if (difference > 0.0 && difference < 1.05 && -point.z < uFar * 0.98) {
      float edge = smoothstep(0.02, 0.18, min(min(uv.x, uv.y), min(1.0-uv.x, 1.0-uv.y)));
      return mix(base, texture2D(uOpaque, uv).rgb, edge * 0.72);
    }
  }
  return base;
}
float waterHeight(vec2 p, float t, int octaves) {
  float h = 0.0, amp = 0.52;
  vec2 d1 = vec2(t * 0.28, -t * 0.19);
  vec2 d2 = vec2(-t * 0.21, t * 0.31);
  vec2 q = p * 0.38;
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    float n = noise2(q + (i == 0 || i == 2 ? d1 : d2) * (1.0 + float(i) * 0.35));
    h += n * amp;
    q = mat2(1.62, 1.18, -1.18, 1.62) * q + vec2(13.7, 7.1);
    amp *= 0.48;
  }
  return h;
}
void main() {
  vec2 p = worldPosition.xz;
  float dist = length(viewPosition);
  int oct = uTier >= 3 ? 4 : uTier >= 2 ? 3 : 2;
  // Organic rotated FBM micro-ripples (no repeating sine polka-dot grid)
  float eps = mix(0.16, 0.45, smoothstep(10.0, 90.0, dist));
  float h0 = waterHeight(p, uTime, oct);
  float hx = waterHeight(p + vec2(eps, 0.0), uTime, oct);
  float hz = waterHeight(p + vec2(0.0, eps), uTime, oct);
  float rippleStrength = (uTier >= 2 ? 0.52 : 0.36) + uRain * 0.24;
  vec2 slope = vec2(hx - h0, hz - h0) / eps * rippleStrength;
  slope *= 1.0 - smoothstep(45.0, 185.0, dist);
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 V = normalize(cameraPosition - worldPosition);
  float NdotV = clamp(dot(N, V), 0.0, 1.0);
  // Physical Schlick Fresnel for water (F0 = 0.02)
  float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);

  // Deep-to-shallow rich teal-blue body color
  vec3 deepCol = uBase * (uNight > 0.5 ? vec3(0.32, 0.42, 0.58) : vec3(0.38, 0.56, 0.68));
  vec3 shallowCol = mix(uBase, vec3(0.28, 0.66, 0.72), 0.38);
  vec3 water = mix(deepCol, shallowCol, clamp(0.18 + h0 * 0.14, 0.0, 0.45));

  // Silky reflected sky gradient + warm sun-side atmospheric glow
  vec3 R = reflect(-V, N);
  float reflElev = clamp(R.y, 0.0, 1.0);
  vec3 skyZen = uNight > 0.5 ? vec3(0.06, 0.10, 0.22) : vec3(0.24, 0.48, 0.76);
  vec3 reflected = mix(uSky, skyZen, pow(reflElev, 0.65));
  float reflSun = max(dot(R, uSunDir), 0.0);
  reflected += uSun * pow(reflSun, 8.0) * (uNight > 0.5 ? 0.12 : 0.32);

  float foam = 0.0;
  if (uSceneReady > 0.5) {
    vec2 uv = clipPosition.xy / clipPosition.w * 0.5 + 0.5;
    float atWater = -viewPosition.z;
    float depth = depthAt(uv);
    float thickness = max(0.0, depth - atWater);
    if (depth < uFar * 0.98 && thickness > 0.003) {
      vec2 source = clamp(uv + slope * min(0.022, thickness * 0.009), 0.002, 0.998);
      if (depthAt(source) < atWater + 0.015) source = uv;
      vec3 transmit = exp(-thickness * vec3(0.58, 0.30, 0.22));
      water = mix(water, texture2D(uOpaque, source).rgb, transmit * 0.85);
      // Organic shoreline foam ONLY right against geometry/shores
      float shore = 1.0 - smoothstep(0.04, 0.58, thickness);
      foam = shore * smoothstep(0.28, 0.72, h0) * 0.68;
    }
    if (uTier == 3) reflected = reflectionColor(mat3(viewMatrix) * R, reflected);
  }

  // Crisp Bliss-style shimmering sun glitter path across the water
  vec3 H = normalize(V + uSunDir);
  float NdotH = max(dot(N, H), 0.0);
  float glitterTight = pow(NdotH, uTier >= 2 ? 320.0 : 120.0) * 1.45;
  float glitterBroad = pow(NdotH, 32.0) * 0.22;
  vec3 sunSpec = uSun * (glitterTight + glitterBroad) * (1.0 - uRain * 0.45) * (uNight > 0.5 ? 0.32 : 1.0);

  vec3 color = mix(water, reflected, clamp(fresnel * 0.88 + 0.08, 0.0, 0.94)) + sunSpec;
  color = mix(color, vec3(0.92, 0.96, 0.98) * (1.0 - uNight * 0.55), foam);

  // Seamless atmospheric horizon mist (dissolves distant ocean edge into sky)
  float horizonMist = smoothstep(55.0, 225.0, dist);
  vec3 mistCol = uSky + uSun * pow(max(dot(-V, uSunDir), 0.0), 6.0) * (uNight > 0.5 ? 0.06 : 0.24);
  color = mix(color, mistCol, horizonMist * 0.92);

  gl_FragColor = vec4(color, mix(0.96, 1.0, horizonMist));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export class ArenaWater {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private target?: THREE.WebGLRenderTarget;
  private checked = false;
  private available = true;
  private readonly screenSize = new THREE.Vector2();
  private readonly excluded: THREE.Object3D[] = [];
  private readonly uniforms;

  constructor(color: string, private readonly tier: number) {
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uAmplitude: { value: 0 }, uTier: { value: tier },
      uBase: { value: new THREE.Color(color) }, uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3() }, uNear: { value: 0.1 }, uFar: { value: 400 }, uNight: { value: 0 }, uRain: { value: 0 },
      uSceneReady: { value: 0 }, uOpaque: { value: null }, uDepth: { value: null }, uProjection: { value: new THREE.Matrix4() },
    }]);
    const material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true, transparent: true });
    const segments = tier === 3 ? 96 : tier === 2 ? 72 : 2;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(500, 500, segments, segments), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = -3;
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
  }

  update(time: number, sky: THREE.Color, light: THREE.Color, sun: THREE.Vector3, night: boolean, rain: number, authoritative: boolean) {
    const u = this.uniforms;
    u.uTime.value = time;
    u.uSky.value.copy(sky);
    u.uSun.value.copy(light);
    u.uSunDir.value.copy(sun).normalize();
    u.uNight.value = Number(night);
    u.uRain.value = rain;
    // Keep the silhouette close to the server surface on maps with tidal mechanics.
    u.uAmplitude.value = this.tier < 2 ? 0 : authoritative ? 0.055 : this.tier === 3 ? 0.22 : 0.14;
  }

  capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const u = this.uniforms;
    u.uSceneReady.value = 0;
    if (this.tier < 2 || !this.available || !renderer.capabilities.isWebGL2 || !this.mesh.visible) return;
    renderer.getDrawingBufferSize(this.screenSize);
    const width = Math.max(2, Math.min(this.tier === 3 ? 960 : 640, Math.round(this.screenSize.x * (this.tier === 3 ? 0.66 : 0.5))));
    const height = Math.max(2, Math.round(width * this.screenSize.y / this.screenSize.x));
    this.target ??= new THREE.WebGLRenderTarget(width, height, { depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType) });
    if (this.target.width !== width || this.target.height !== height) {
      this.target.setSize(width, height);
      this.checked = false;
    }
    const previous = renderer.getRenderTarget();
    const autoShadow = renderer.shadowMap.autoUpdate;
    const updateShadow = renderer.shadowMap.needsUpdate;
    try {
      renderer.setRenderTarget(this.target);
      if (!this.checked) {
        const gl = renderer.getContext();
        this.available = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        this.checked = true;
      }
      if (!this.available) return;
      scene.traverseVisible(object => {
        const mat = (object as THREE.Mesh).material;
        if (mat && (Array.isArray(mat) ? mat.some(m => m.transparent || !m.depthWrite) : mat.transparent || !mat.depthWrite)) {
          this.excluded.push(object);
        }
      });
      for (const object of this.excluded) object.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.render(scene, camera);
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uProjection.value.copy(camera.projectionMatrix);
      u.uOpaque.value = this.target.texture;
      u.uDepth.value = this.target.depthTexture;
      u.uSceneReady.value = 1;
    } finally {
      for (const object of this.excluded) object.visible = true;
      this.excluded.length = 0;
      renderer.shadowMap.autoUpdate = autoShadow;
      renderer.shadowMap.needsUpdate = updateShadow;
      renderer.setRenderTarget(previous);
    }
  }

  invalidate() { this.checked = false; this.available = true; }
  dispose() { this.target?.dispose(); }
  get bufferBytes() { return this.target && this.available ? this.target.width * this.target.height * 8 : 0; }
}
