// Imported by the offline generator through the review page; never imported by the game.
import * as THREE from 'three';
import {GAME_MODES,MAPS,TEAM_COLORS,type GameModeId,type AnimalId,type MapId} from '@bb/shared';
import {staticPreview} from './preview-manifest';
import {makeAnimal,disposeAnimalView,type AnimalView} from './scene-kit';
import {loadModel} from './models';
import {settings} from '../state/settings';
const animals:AnimalId[]=['bear','cat','dog','rabbit','panda','fox','tiger','pig'];
export function modeBackdrop(mode:GameModeId){
  const maps=Object.getOwnPropertyNames(MAPS).map(id=>MAPS[id as MapId]).filter(map=>map.modes?.includes(mode));
  return maps[mode==='chaos_lab'?Math.min(2,maps.length-1):0]?.id;
}

/** Illustrative mode art composed from real animated GLBs, independent of map availability. */
export async function captureModePreview(renderer:THREE.WebGLRenderer,mode:GameModeId,quality:'high'|'medium'|'low'){
  if(!Object.hasOwn(GAME_MODES,mode))throw new Error('Unknown mode');
  await Promise.all(animals.map(loadModel));
  const scene=new THREE.Scene(),views:AnimalView[]=[],previousQuality=settings.quality;
  const colors={last_stand:0xe4edc7,team_score:0xc5e5f1,heist_rush:0xf6dfb1,chaos_lab:0xe4d2ef};
  scene.background=new THREE.Color(colors[mode]);
  let backdrop:THREE.CanvasTexture|undefined;
  const map=modeBackdrop(mode),imagePath=map?staticPreview('map',map):undefined;
  if(imagePath){
    const image=new Image();image.src=imagePath;await image.decode();
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=432;
    const context=canvas.getContext('2d')!;context.filter='blur(8px)';context.drawImage(image,-16,-16,800,464);
    context.filter='none';context.fillStyle='rgba(244,248,255,.28)';context.fillRect(0,0,768,432);
    backdrop=new THREE.CanvasTexture(canvas);backdrop.colorSpace=THREE.SRGBColorSpace;scene.background=backdrop;
  }
  scene.add(new THREE.HemisphereLight('#fff5e4','#657d9e',2));
  const sun=new THREE.DirectionalLight('#fff2dc',2);sun.position.set(5,10,6);scene.add(sun);
  const floor=new THREE.Mesh(new THREE.CylinderGeometry(6,6,.2,48),new THREE.MeshStandardMaterial({color:colors[mode],roughness:.9}));floor.position.y=-.1;scene.add(floor);
  const camera=new THREE.PerspectiveCamera(38,16/9,.1,60);camera.position.set(0,7,17);camera.lookAt(0,.7,0);
  const target=new THREE.WebGLRenderTarget(768,432);target.texture.colorSpace=THREE.SRGBColorSpace;
  const previousTarget=renderer.getRenderTarget();
  try{
    settings.quality=quality;
    animals.forEach((animal,index)=>{
      const team=mode==='last_stand'?index%4:mode==='team_score'?Math.floor(index/4):Math.floor(index/2);
      const view=makeAnimal(animal,team,'');views.push(view);
      view.label.visible=view.ring.visible=view.stars.visible=view.bag.visible=view.fish.visible=false;
      if(mode==='last_stand'){
        const angle=index*Math.PI/4;view.root.position.set(Math.sin(angle)*3.5,.95,Math.cos(angle)*2.6);view.root.rotation.y=angle+Math.PI;
      }else{
        view.root.position.set((index%4-1.5)*2.4,.95,Math.floor(index/4)*2.7-1.35);
        view.root.rotation.y=mode==='chaos_lab'?(index%2?-.45:.45):.1;
      }
      view.model?.mixer?.setTime(0);scene.add(view.root);
      const base=new THREE.Mesh(new THREE.CylinderGeometry(.75,.85,.08,24),new THREE.MeshBasicMaterial({color:TEAM_COLORS[team]}));
      base.position.set(view.root.position.x,.04,view.root.position.z);scene.add(base);
    });
    await renderer.compileAsync(scene,camera);renderer.setRenderTarget(target);renderer.render(scene,camera);
    const pixels=new Uint8Array(768*432*4);renderer.readRenderTargetPixels(target,0,0,768,432,pixels);
    const colorsSeen=new Set<number>();for(let i=0;i<pixels.length;i+=64)colorsSeen.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
    if(colorsSeen.size<16)throw new Error('Blank mode preview');
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=432;
    const context=canvas.getContext('2d')!,frame=context.createImageData(768,432);
    for(let y=0;y<432;y++)frame.data.set(pixels.subarray(y*768*4,(y+1)*768*4),(431-y)*768*4);
    context.putImageData(frame,0,0);return canvas.toDataURL('image/png');
  }finally{
    renderer.setRenderTarget(previousTarget);settings.quality=previousQuality;target.dispose();backdrop?.dispose();
    views.forEach(view=>{disposeAnimalView(view);view.root.removeFromParent();});
    scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();for(const material of Array.isArray(object.material)?object.material:[object.material])material.dispose();}});
  }
}
