import {SKINS,type EquipSkin,type SkinId} from '@bb/shared';
export async function requestLobbySkin(candidate:unknown,options:{admin:boolean;isCurrent:()=>boolean;verify:(skin:EquipSkin)=>Promise<boolean>;apply:(skin:SkinId|undefined)=>void}){
  if(!options.isCurrent())return 'stale';
  if(candidate===null){options.apply(undefined);return 'applied';}
  if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))return 'invalid';
  const raw=candidate as Record<string,unknown>;
  if(typeof raw.id!=='string'||!Object.hasOwn(SKINS,raw.id)||typeof raw.asset!=='string'||raw.asset.length<1||raw.asset.length>128)return 'invalid';
  const skin:EquipSkin={id:raw.id as SkinId,asset:raw.asset};
  let allowed=options.admin;
  if(!allowed)try{allowed=await options.verify(skin);}catch{return 'denied';}
  if(!options.isCurrent())return 'stale';
  if(!allowed)return 'denied';
  options.apply(skin.id);return 'applied';
}
