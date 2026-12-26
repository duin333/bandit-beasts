import * as THREE from "three";
import type { PlayerSnap } from "@bb/shared";
import { makeAnimal, disposeAnimalView, disposeTree, type AnimalView } from "./scene-kit";
import { playClip, loadModel } from "./models";

export type PodiumEntry = { player: PlayerSnap; label: string; color: string; rank?: number };
type Actor = { view: AnimalView; x: number; y: number };
type Caption = { canvas:HTMLCanvasElement; x:number; y:number; height:number };
type Action = "jump" | "cheer" | "five" | "photo";

// The existing game renderer draws this full-screen scene. Fit the stage to the
// free rectangle in the UI, so safe insets, resizing and the score panel agree.
export class PodiumStage {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
  private captions: Caption[] = [];
  private actors: Actor[] = [];
  private action: Action | null = null;
  private elapsed = 0;
  private disposed = false;
  private crop = { x:0, y:0, w:1, h:1 };
  private observer: ResizeObserver;
  private box = document.getElementById("podiumStage")!;
  private backdrop = document.createElement("canvas");
  private photo = false;
  private board = new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({toneMapped:false}));
  get needsBackdrop() { return !this.board.material.map; }

  constructor(entries: PodiumEntry[], private title: string) {
    this.scene.add(this.board);
    const sun = new THREE.DirectionalLight(0xffedce, 2.2);
    sun.position.set(4,7,5);
    const rim = new THREE.DirectionalLight(0x97cdff, 2);
    rim.position.set(-3,4,-4);
    this.scene.add(new THREE.HemisphereLight(0xfffaff,0xb9a6b8,1.85),sun,rim);
    this.camera.position.z = 20;
    this.observer = new ResizeObserver(()=>this.resize());
    this.observer.observe(this.box);
    const teamWin=entries.length>1 && entries.every(entry=>entry.rank===1);
    entries.forEach((entry,i) => {
      const x = entries.length === 1 ? 0 : entries.length === 2 ? [1.35,-1.35][i]
        : entries.length === 3 ? [0,-2.8,2.8][i] : [-1.1,-3.62,1.35,3.65][i];
      const rank = entry.rank ?? 0;
      const height = teamWin ? [1.85,1.4,1.18,.85][i] : [0.42,1.98,1.46,1.1][rank] ?? .27;
      const size = teamWin ? 1.19 : rank === 1 ? 1.29 : rank === 2 ? 1.1 : 1;
      const width = rank === 1 && !teamWin ? 2.5 : 2.13;
      if (rank && rank <= 3) {
        const block = new THREE.Mesh(new THREE.BoxGeometry(width,height,1.4),
          new THREE.MeshStandardMaterial({color:[0,0x203878,0x404d66,0x744020][rank]}));
        block.position.set(x,height/2,0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(width,.13,1.45),
          new THREE.MeshBasicMaterial({color:rank === 1 ? "#ffce28" : entry.color}));
        cap.position.set(x,height,0);
        this.scene.add(block,cap);
        this.label(teamWin ? "★" : "#"+rank,x,height/2,.82,rank===1?"#ffcc18":"#f8faff");
      }
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(.76,32),
        new THREE.MeshBasicMaterial({color:0x040917,transparent:true,opacity:.48}));
      shadow.scale.set(size,.16,1);
      shadow.position.set(x,height+.06,.8);
      this.scene.add(shadow);
      const tagY = height + size*(entry.player.animal==="rabbit"?2.56:2.2) + .25;
      this.label(entry.label,x,tagY,.48,rank===1?"#211b16":"white",rank===1?"#ffca27":"#0c162cef",entry.color);
      const p = entry.player;
      void loadModel(p.animal).catch(()=>undefined).then(()=>{
        if (this.disposed) return;
        const view = makeAnimal(p.animal,p.team%4,p.name,p.skin,p.frame,p.fx);
        view.label.visible=false;
        view.root.scale.setScalar(size);
        this.scene.add(view.root);
        this.actors.push({view,x,y:height+.055+.95*size});
      });
    });
    this.resize();
  }

  // Keep captions sharp even when the mobile renderer lowers its resolution.
  private label(text:string,x:number,y:number,h:number,color:string,fill?:string,stroke?:string) {
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d")!;
    const font=fill?"bold 46px sans-serif":"900 76px sans-serif";
    canvas.height=92;
    ctx.font=font;
    canvas.width=Math.min(416,Math.ceil(ctx.measureText(text).width)+70);
    ctx.font=font;
    if(fill) {
      ctx.fillStyle=fill; ctx.strokeStyle=stroke!; ctx.lineWidth=5;
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(4,4,canvas.width-8,84,42); else ctx.rect(4,4,canvas.width-8,84); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle=color; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(text,canvas.width/2,48,canvas.width-36);
    this.box.appendChild(canvas);
    this.captions.push({canvas,x,y,height:h});
  }

  private resize() {
    const box=this.box.getBoundingClientRect();
    if(!box.width || !box.height) return;
    const w=window.innerWidth,h=window.innerHeight;
    const unit=Math.min(box.width/10,box.height/5.95);
    const cx=box.left+box.width/2, base=box.top+box.height/2+2.75*unit;
    Object.assign(this.camera,{left:-cx/unit,right:(w-cx)/unit,top:base/unit,bottom:(base-h)/unit});
    this.camera.updateProjectionMatrix();
    for (const item of this.captions) {
      const {canvas,x,y,height}=item;
      canvas.style.left=(cx-box.left+x*unit)+"px";
      canvas.style.top=(base-box.top-y*unit)+"px";
      canvas.style.height=(height*unit)+"px";
      canvas.style.width=(height*unit*canvas.width/canvas.height)+"px";
    }
    this.board.scale.set(w/unit,h/unit,1);
    this.board.position.set((w/2-cx)/unit,(base-h/2)/unit,-3);
    this.crop={x:box.left/w,y:box.top/h,w:box.width/w,h:box.height/h};
  }

  trigger(action: Action) {
    if(action==="photo") this.photo=true;
    else { this.action=action; this.elapsed=0; }
  }

  private capture(source: HTMLCanvasElement) {
    const {x,y,w,h}=this.crop;
    const canvas=document.createElement("canvas");
    canvas.width=1280; canvas.height=Math.round(1280*h*source.height/(w*source.width))+100;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle="#101c37"; ctx.fillRect(0,0,1280,100);
    ctx.fillStyle="#fff"; ctx.font="900 48px sans-serif"; ctx.textAlign="center";
    ctx.fillText(this.title,640,68,1210);
    ctx.drawImage(source,x*source.width,y*source.height,w*source.width,h*source.height,0,100,1280,canvas.height-100);
    const area=this.box.getBoundingClientRect();
    const ratio=canvas.width/area.width;
    for(const label of this.captions) {
      const b=label.canvas.getBoundingClientRect();
      ctx.drawImage(label.canvas,(b.left-area.left)*ratio,100+(b.top-area.top)*ratio,b.width*ratio,b.height*ratio);
    }
    const a=document.createElement("a");
    a.download="zooz-days.png"; a.href=canvas.toDataURL("image/png"); a.click();
  }

  render(renderer:THREE.WebGLRenderer,dt:number) {
    if (this.needsBackdrop) {
      const canvas=this.backdrop;
      canvas.width=renderer.domElement.width; canvas.height=renderer.domElement.height;
      const ctx=canvas.getContext("2d")!;
      ctx.filter="blur(3px)";
      ctx.drawImage(renderer.domElement,-6,-6,canvas.width+12,canvas.height+12);
      ctx.filter="none";
      const g=ctx.createLinearGradient(0,0,0,canvas.height);
      g.addColorStop(0,"#071435cc"); g.addColorStop(.55,"#0e214e9c"); g.addColorStop(1,"#071126f0");
      ctx.fillStyle=g; ctx.fillRect(0,0,canvas.width,canvas.height);
      const glow=ctx.createRadialGradient(canvas.width*.25,canvas.height*.6,0,canvas.width*.25,canvas.height*.6,canvas.height*.52);
      glow.addColorStop(0,"#7dbbff55"); glow.addColorStop(1,"#3174ba00");
      ctx.fillStyle=glow; ctx.fillRect(0,0,canvas.width,canvas.height);
      for(let i=0;i<32;i++){
        ctx.save(); ctx.translate((i*.618%1)*canvas.width,(i*.37%1)*canvas.height*.85);
        ctx.rotate(i); ctx.fillStyle=["#ffbd21","#40eccc","#ff645f","#4caaff"][i%4];
        ctx.fillRect(0,0,canvas.height*.014,canvas.height*.007); ctx.restore();
      }
      const map=new THREE.CanvasTexture(canvas);
      map.colorSpace=THREE.SRGBColorSpace;
      this.board.material.map=map;
    }
    this.elapsed+=dt;
    if(this.elapsed>1.2) this.action=null;
    const t=this.elapsed/1.2;
    for(const a of this.actors) {
      const {view,x,y}=a;
      const jump=this.action==="jump"?4*t*(1-t)*.48:0;
      const cheer=this.action==="cheer"?Math.sin(t*Math.PI*6):0;
      const five=this.action==="five"?Math.sin(t*Math.PI):0;
      const dir=this.actors.length===4 && Math.abs(x)<2 ? Math.sign(x) : -Math.sign(x);
      view.root.position.set(x+dir*five*.52,y+jump+Math.abs(cheer)*.12,1);
      view.root.rotation.set(0,-Math.sign(x)*.13+dir*five*1.44,cheer*.22);
      if(view.model) {
        playClip(view.model,jump?"Jump_Loop":five>.6?"Punch_Jab":cheer?"Jog_Fwd_Loop":"Idle_Loop");
        view.model.mixer?.update(dt);
      }
      view.root.userData.updateAnimalFur?.();
    }
    renderer.setRenderTarget(null);
    renderer.render(this.scene,this.camera);
    if(this.photo){this.photo=false;this.capture(renderer.domElement);}
  }

  dispose() {
    this.disposed=true;
    this.observer.disconnect();
    this.actors.forEach(({view})=>{view.root.removeFromParent();disposeAnimalView(view);});
    disposeTree(this.scene);
    this.board.material.map?.dispose();
    this.captions.forEach(label=>label.canvas.remove());
  }
}
