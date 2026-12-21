import type { Snapshot } from '@bb/shared';

export function eliminationCameraTarget(snapshot: Pick<Snapshot, 'players' | 'modeState'>, localId: string, previousId: string | null): string | null {
  const local = snapshot.players.find(player => player.id === localId);
  if (!local?.dead) return null;

  const live = snapshot.players.filter(player => player.id !== localId && !player.dead);
  const slots = snapshot.modeState?.slots;
  const localSlot = slots?.find(slot => slot.id === localId);
  const allies = live.filter(player => localSlot
    ? slots?.find(slot => slot.id === player.id)?.group === localSlot.group
    : player.team === local.team);
  const targets = allies.length ? allies : live;
  return targets.find(player => player.id === previousId)?.id ?? targets[0]?.id ?? null;
}
