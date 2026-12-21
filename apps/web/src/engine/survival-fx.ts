import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Tileable value noise. The same field drives the gas banks and the wind at the snow line.
function clouds() {
  const size = 256, field = new Float32Array(size * size);
  let seed = 149;
  const ease = (x: number) => x*x*(3-2*x);
  for (let n=4, weight=.52; n<=128; n*=2, weight*=.5) {
    const grid = Float32Array.from({length:n*n}, () => (seed = seed*16807%2147483647)/2147483647);
    const at = (x:number,y:number) => grid[(y%n)*n + x%n];
    for (let i=0; i<field.length; i++) {
      const u = i%size*n/size, v = Math.floor(i/size)*n/size;
      const x = Math.floor(u), y = Math.floor(v), k = ease(u-x);
      field[i] += weight * THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(at(x,y), at(x+1,y), k),
        THREE.MathUtils.lerp(at(x,y+1), at(x+1,y+1), k), ease(v-y));
    }
  }
  return field;
}

function cloudMap(style:'gas'|'mist'|'snow') {
  const snow = style === 'snow';
  const data = new Uint8Array(256*256*4);
  const shade = new THREE.Color();
  const dark = new THREE.Color(snow ? 0x478ad3 : 0x307260);
  const light = new THREE.Color(snow ? 0xe3fcff : 0xd6f55e);
  clouds().forEach((value,i) => {
    const d = THREE.MathUtils.smoothstep(value,.18,.78);
    const h = Math.floor(i/256)/255;
    const radius = Math.hypot((i%256)/127.5-1,2*h-1);
    const alpha = style === 'mist' ? (1-THREE.MathUtils.smoothstep(radius,0,1)) * (.18+.82*d)
      : snow ? Math.pow(1-h,4)*(.23+d) : .08 + .68*d*d;
    shade.lerpColors(dark,light,d);
    data.set([shade.r*255,shade.g*255,shade.b*255,255*Math.min(1,alpha)],i*4);
  });
  const texture = new THREE.DataTexture(data,256,256);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = snow ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function makeGas() {
  const group = new THREE.Group();
  group.name = 'gas-edge';
  group.visible = false;
  const map = cloudMap('gas');
  for (let i=0; i<3; i++) {
    const material = new THREE.MeshBasicMaterial({
      map, transparent:true, opacity:[.56,.64,.92][i], depthWrite:false, side:THREE.DoubleSide,
      color:[0xebff9e,0xbadc69,0x6fbb9e][i]
    });
    if (!i) material.addEventListener('dispose', () => map.dispose());
    const sheet = new THREE.PlaneGeometry(120,120).rotateX(-Math.PI/2);
    const uv = sheet.attributes.uv;
    for(let v=0; v<uv.count; v++) uv.setXY(v,uv.getX(v)*(6-i),uv.getY(v)*(6-i));
    const mesh = new THREE.Mesh(sheet,material);
    mesh.position.y = [0,-.48,-1.6][i];
    group.add(mesh);
  }
  // Soften the intersection with the deck using feathered pockets of vapour.
  const fog = cloudMap('mist');
  const haze = new THREE.MeshBasicMaterial({map:fog, color:0xcfff87, transparent:true, opacity:.38, depthWrite:false, side:THREE.DoubleSide});
  haze.forceSinglePass = true;
  haze.addEventListener('dispose', () => fog.dispose());
  const puffs = Array.from({length:135}, (_,i) => {
    const x = (i*.754877%1-.5)*52, z = (i*.56984%1-.5)*28;
    return new THREE.PlaneGeometry(4+i%6,1.5+(i%9)*.22)
      .rotateY(i*2.4).translate(x,.12+Math.sin(i)*.27,z);
  });
  group.add(new THREE.Mesh(mergeGeometries(puffs),haze));
  puffs.forEach(g=>g.dispose());
  return group;
}

export class Blizzard extends THREE.Group {
  private wind: THREE.InstancedMesh;
  private transform = new THREE.Object3D();
  private mist: THREE.Mesh;
  private lastTime = -1;
  private lastRadius = -1;

  constructor(count:number) {
    super();
    this.name = 'snow-edge';
    this.visible = false;
    const map = cloudMap('snow');
    map.repeat.x = 5;
    const haze = new THREE.MeshBasicMaterial({map,transparent:true,side:THREE.DoubleSide,depthWrite:false});
    haze.addEventListener('dispose',()=>map.dispose());
    this.mist = new THREE.Mesh(new THREE.CylinderGeometry(1.13,1,4,128,1,true).translate(0,1.95,0),haze);
    this.wind = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
      color:0xf1fdff,transparent:true,opacity:.86,depthWrite:false
    }),count);
    this.wind.frustumCulled = false;
    this.wind.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.wind.geometry.addEventListener('dispose',()=>this.wind.dispose());
    // A narrow rim along the safe side keeps the boundary readable against pale stone.
    const rim = new THREE.Mesh(new THREE.RingGeometry(.992,1.006,128).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:0x59c3fc,transparent:true,opacity:.78,depthWrite:false}));
    rim.position.y = .035;
    this.add(this.mist,this.wind,rim);
  }

  move(radius:number,time:number) {
    if (this.lastTime === time && this.lastRadius === radius) return;
    this.lastRadius = radius;
    this.lastTime = time;
    this.scale.set(radius,1,radius);
    this.mist.rotation.y = time*.12;
    // Cancel the parent's changing scale so flakes keep their size near the camera.
    this.wind.scale.set(1/radius,1,1/radius);
    const t = this.transform;
    for (let i=0;i<this.wind.count;i++) {
      const a = i*2.39996 + time*(.27+.04*(i%5));
      const r = radius + .06 + (i*.317%1)**2*6;
      const y = 4.5 - (i*1.173 + time*(1.75+i%6*.24))%4.5;
      const w = .012 + .018*(i*.423%1);
      t.position.set(Math.sin(a)*r,y,Math.cos(a)*r);
      t.rotation.set(0,a,1.08,'YXZ');
      t.scale.set(w,w*(2+i%5),w);
      t.updateMatrix();
      this.wind.setMatrixAt(i,t.matrix);
    }
    this.wind.instanceMatrix.needsUpdate = true;
  }
}

// Cut-glass core with a beveled crown and a fan of smaller crystals around the paws.
export function makeFrost() {
  const core = new THREE.LatheGeometry([
    new THREE.Vector2(.58,-1),new THREE.Vector2(.93,-.8),new THREE.Vector2(1,.53),
    new THREE.Vector2(.79,.88),new THREE.Vector2(.32,1),new THREE.Vector2(0,1.02)
  ],8,Math.PI/8).toNonIndexed();
  core.computeVertexNormals();
  const p = core.attributes.position;
  const colors = new Float32Array(p.count*3);
  const tint = new THREE.Color();
  for(let i=0;i<p.count;i++) {
    const h = p.getY(i);
    tint.set(h>.7 ? 0xc8ffff : h<-.75 ? 0x2589ed : 0x61dafe).toArray(colors,3*i);
  }
  core.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const shell = new THREE.Mesh(core,new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, opacity:.32,depthWrite:false
  }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(core,20),
    new THREE.LineBasicMaterial({color:0xeaffff, transparent:true, opacity:.67,depthWrite:false}));
  const parts = Array.from({length:14},(_,i)=>{
    const h=.38+(i*7%11)*.067;
    const spike = new THREE.CylinderGeometry(.045,.19,h,5).toNonIndexed();
    const pos = spike.attributes.position, colors = new Float32Array(pos.count*3);
    for(let j=0;j<pos.count;j++){
      tint.set(pos.getY(j)>0 ? 0xeaffff : j%2 ? 0x1983da : 0x48caff).toArray(colors,j*3);
    }
    spike.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return spike.rotateZ(-.24-.12*(i%3)).translate(.86,h*.39-.9,0).rotateY(i*Math.PI/7);
  });
  const crystals = new THREE.Mesh(mergeGeometries(parts),new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,opacity:.8,depthWrite:false
  }));
  parts.forEach(g=>g.dispose());
  shell.add(edges,crystals);
  return shell;
}
