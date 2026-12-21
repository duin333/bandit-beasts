import type {Snapshot} from '@bb/shared';
export function resultWon(result:{winner:number;winnerId?:string},id:string,team:number,spectator=false){
  return !spectator&&result.winner>=0&&(result.winnerId?result.winnerId===id:result.winner===team);
}
export function resultSlotName(snapshot:Pick<Snapshot,'players'|'modeState'>|null,group:number){
  const id=snapshot?.modeState?.slots?.find(slot=>slot.group===group)?.id;
  return snapshot?.players.find(player=>player.id===id)?.name??id??String(group+1);
}
