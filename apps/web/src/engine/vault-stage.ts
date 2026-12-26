import * as THREE from 'three';
import { instantiate, loadModel, playClip, type ModelInstance } from './models';
import { loadChaosModel } from './assets';

// Anchors are screen fractions (feet x, y and projected height).
const lanes = [
  ['panda', .26, .51, .115], ['fox', .615, .53, .135],
  ['bear', .16, .61, .18], ['pig', .81, .62, .18],
  ['rabbit', .695, .69, .22], ['cat', .35, .74, .24],
] as const;

function arena() {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 720;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 720);
  for (const [y, color] of [[0,'#071022'], [.451,'#142957'], [.454,'#1a366f'], [1,'#060c1a']] as const)
    sky.addColorStop(y, color);
  g.fillStyle = sky; g.fillRect(0, 0, 1280, 720);
  const glow = g.createRadialGradient(640, 385, 5, 640, 385, 275);
  glow.addColorStop(0, '#369bcd66'); glow.addColorStop(1, '#369bcd00');
  g.fillStyle = glow; g.fillRect(0, 0, 1280, 720);
  for (let i = 1; i <= 68; i++) {
    g.fillStyle = i % 4 ? '#e1efffc0' : '#ffda4d';
    g.fillRect(i * 509 % 1280, (i * i * 19) % 315, i % 3 + 1, i % 3 + 1);
  }
  const ring = (x:number,y:number,w:number,h:number,color:string) => {
    g.beginPath(); g.ellipse(x,y,w,h,0,0,Math.PI*2); g.strokeStyle=color; g.stroke();
  };
  g.lineWidth=2;
  const horizon=g.createLinearGradient(0,0,1280,0);
  horizon.addColorStop(0,'#5487be66'); horizon.addColorStop(.5,'#ffe455'); horizon.addColorStop(1,'#5487be66');
  g.fillStyle=horizon; g.fillRect(0,326,1280,2);
  g.setLineDash([8,12]);
  ring(640,525,560,150,'#4b93c342'); ring(640,530,380,96,'#4b93c363');
  for (const [,x,y] of lanes) {
    g.beginPath(); g.moveTo(1280*x,720*y); g.lineTo(640,540);
    g.strokeStyle='#ffc45477'; g.stroke();
  }
  g.setLineDash([]);
  g.shadowBlur=30; g.shadowColor='#ffc440'; g.lineWidth=3;
  ring(640,538,173,46,'#ffce1c'); ring(448,532,64,14,'#65c9ff');
  g.fillStyle='#ffe680';
  for (const [x,y] of [[554,365],[608,336],[682,327],[730,369]]) {
    g.beginPath(); g.arc(x,y,3,0,Math.PI*2); g.fill();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Reuse the game context, frame clock and cached models. Only the stage owns the backdrop and shadows. */
export class VaultStage {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-9,9,5,-5,.1,60);
  private background = arena();
  private backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1,10),
    new THREE.MeshBasicMaterial({map:this.background, toneMapped:false}));
  private disk = new THREE.CircleGeometry(1,32);
  private shade = new THREE.MeshBasicMaterial({color:0x030718,transparent:true,opacity:.54});
  private runners: { rig:ModelInstance; group:THREE.Group; shadow:THREE.Mesh; lane:typeof lanes[number] }[] = [];
  private closed = false;
  private time = 0;
  ready = false;

  constructor() {
    this.camera.position.z=20;
    // WebGL2's node renderer projects scene.background on a sphere, clipped by an orthographic camera.
    this.backdrop.position.z=-5;
    this.scene.add(this.backdrop);
    const key = new THREE.DirectionalLight('#fff0da',2.1);
    key.position.set(3,6,5);
    this.scene.add(key,new THREE.HemisphereLight('#ffffff','#adbded',1.9));
  }

  private shadow(width:number) {
    const mesh = new THREE.Mesh(this.disk,this.shade);
    mesh.scale.set(width,width*.16,1);
    this.scene.add(mesh);
    return mesh;
  }

  async prepare() {
    await loadModel('cat');
    if (this.closed) return;
    const [chest] = await Promise.all([loadChaosModel('chest'), ...lanes.map(([id])=>loadModel(id))]);
    if (this.closed || !chest) return;
    const vault=chest.clone(true);
    vault.rotation.set(.18,-.3,0);
    const box=new THREE.Box3().setFromObject(vault);
    const scale=2.52/box.getSize(new THREE.Vector3()).y;
    vault.scale.multiplyScalar(scale);
    vault.position.sub(box.getCenter(new THREE.Vector3()).multiplyScalar(scale));
    vault.position.y-=1.35;
    vault.position.z+=2;
    this.scene.add(vault);
    this.shadow(1.38).position.set(0,-2.61,1);
    for (const lane of lanes) {
      const [id,x,,height] = lane;
      const rig=instantiate(id);
      if (!rig) continue;
      const group=new THREE.Group();
      group.scale.setScalar(height*10/1.9);
      group.rotation.set(.1, x < .5 ? .62 : -.62, 0);
      group.add(rig.root);
      this.scene.add(group);
      playClip(rig,'Jog_Fwd_Loop',1.12);
      this.runners.push({rig,group,shadow:this.shadow(height*2),lane});
    }
    this.ready=this.runners.length===lanes.length;
  }

  render(renderer:THREE.WebGLRenderer, dt:number) {
    if (!this.ready) return;
    const size=renderer.getSize(new THREE.Vector2());
    const width=10*size.x/Math.max(1,size.y);
    this.backdrop.scale.x=width;
    this.camera.left=-width/2; this.camera.right=width/2;
    this.camera.updateProjectionMatrix();
    this.time+=Math.min(dt,.08);
    const approach=Math.exp(-this.time*2.3);
    for (const {rig,group,shadow,lane:[,x,y,h]} of this.runners) {
      const offset=(x-.5)*Math.max(15,width)*(1+approach*.18);
      const feet=5-10*y+approach*.62;
      group.position.set(offset,feet+5*h,y*2-1);
      shadow.position.set(offset,feet,-2);
      rig.mixer?.update(dt);
    }
    renderer.setRenderTarget(null);
    renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.closed=true;
    for (const {rig} of this.runners) {
      rig.mixer?.uncacheRoot(rig.root);
      rig.root.traverse(o=>{ if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
    }
    this.backdrop.geometry.dispose(); this.backdrop.material.dispose();
    this.disk.dispose(); this.shade.dispose(); this.background.dispose();
    this.scene.clear();
  }
}
