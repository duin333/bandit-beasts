// Offline review/generator entry. Production consumers import only the generated manifest.
import * as THREE from 'three';
import {FRAMES,FX,EMOTES,EMOTE_EXTRA,emoteFrames,DAILY_POOL,WEEKLY_POOL,type AnimalId,type ChStat,type CosKind,type EmoteId,type FrameId,type FxId} from '@bb/shared';
import {loadModel} from './models';
import type {GameScene} from './scene';
import {settings} from '../state/settings';
export interface ShopPreviewItem{id:string;cosmeticKind:CosKind;cosmeticId:string;files:string[]}
const animalForStat:Record<ChStat,AnimalId>={matches:'bear',wins:'tiger',sold:'pig',passes:'dog',steals:'fox',dazes:'bull',bounty:'lion',climbs:'monkey',pings:'rabbit'};
export const previewCatalog={
  shop:[
    ...Object.keys(FRAMES).map(id=>({id:'frame-'+id,cosmeticKind:'frame' as const,cosmeticId:id,files:['models/bear.glb']})),
    ...Object.keys(FX).map(id=>({id:'fx-'+id,cosmeticKind:'fx' as const,cosmeticId:id,files:['models/bear.glb']})),
    ...[...EMOTES,...EMOTE_EXTRA].map(id=>({id:'emote-'+id,cosmeticKind:'emote' as const,cosmeticId:id,files:['models/bear.glb',...emoteFrames(id).map(frame=>'assets/emotes/'+frame+'.png')]})),
  ] satisfies ShopPreviewItem[],
  achievements:[...DAILY_POOL,...WEEKLY_POOL].map(challenge=>({id:challenge.id,animal:animalForStat[challenge.stat]})),
};

export async function captureShopPreview(gs:GameScene,item:ShopPreviewItem,quality:'high'|'medium'|'low'){
  const valid=item.cosmeticKind==='frame'?Object.hasOwn(FRAMES,item.cosmeticId):item.cosmeticKind==='fx'?Object.hasOwn(FX,item.cosmeticId):item.cosmeticKind==='emote'&&[...EMOTES,...EMOTE_EXTRA].includes(item.cosmeticId as EmoteId);
  if(!valid)throw new Error('Unknown shop preview');
  await loadModel('bear');
  const saved={quality:settings.quality,bloom:settings.bloom,grading:settings.grading,centered:gs.roomCentered,fov:gs.camera.fov,target:gs.renderer.getRenderTarget()};
  const target=new THREE.WebGLRenderTarget(512,512);target.texture.colorSpace=THREE.SRGBColorSpace;
  try{
    settings.quality=quality;settings.bloom=false;settings.grading=false;
    gs.setRoom(false);gs.vfx.update(10);gs.roomCentered=true;gs.camera.fov=42;gs.camera.updateProjectionMatrix();
    gs.setRoom(true,'bear');gs.roomFxSlots=undefined;
    if(item.cosmeticKind==='frame')gs.setRoomFrame(item.cosmeticId as FrameId);
    if(item.cosmeticKind==='fx'){const id=item.cosmeticId as FxId;gs.roomFxSlots={[FX[id].slot]:id};}
    if(item.cosmeticKind==='emote'){
      await Promise.all(emoteFrames(item.cosmeticId as EmoteId).map(async frame=>{const image=new Image();image.src='/assets/emotes/'+frame+'.png';await image.decode();}));
      gs.previewEmote(item.cosmeticId as EmoteId);
    }
    gs.render(.016);await gs.renderer.compileAsync(gs.scene,gs.camera);
    for(let frame=0;frame<18;frame++){
      gs.renderer.setRenderTarget(target);gs.render(1/30);
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    }
    const pixels=new Uint8Array(512*512*4);gs.renderer.readRenderTargetPixels(target,0,0,512,512,pixels);
    const colors=new Set<number>();for(let i=0;i<pixels.length;i+=64)colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
    if(colors.size<16)throw new Error('Blank shop preview');
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const context=canvas.getContext('2d')!,image=context.createImageData(512,512);
    for(let y=0;y<512;y++)image.data.set(pixels.subarray(y*512*4,(y+1)*512*4),(511-y)*512*4);
    context.putImageData(image,0,0);return canvas.toDataURL('image/png');
  }finally{
    gs.setRoom(false);gs.roomFxSlots=undefined;gs.vfx.update(10);gs.roomCentered=saved.centered;gs.camera.fov=saved.fov;gs.camera.updateProjectionMatrix();
    settings.quality=saved.quality;settings.bloom=saved.bloom;settings.grading=saved.grading;
    gs.renderer.setRenderTarget(saved.target);target.dispose();
  }
}
