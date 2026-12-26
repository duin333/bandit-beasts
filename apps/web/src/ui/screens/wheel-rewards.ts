import { RARITY_ORDER, type WheelSlot } from "@bb/shared";

/** Display the same weights as rollLuckyWheel, independently of crate drop rates. */
export function wheelRewards(slots: readonly WheelSlot[]) {
  const total = slots.reduce((sum, s) => sum + s.weight, 0);
  if (!total) return [];
  const groups = [...RARITY_ORDER].reverse().map(rarity => {
    const prizes = slots.filter(s => s.rarity === rarity);
    const weight = prizes.reduce((sum, s) => sum + s.weight, 0);
    const exact = 10000 * weight / total;
    // Put the tangible prize first in the legend without changing the wheel's slot order.
    const priority = { crate: 0, key: 1, item: 2, coins: 3 };
    prizes.sort((a, b) => priority[a.kind] - priority[b.kind]);
    return { rarity, prizes, units: Math.floor(exact), remainder: exact % 1 };
  }).filter(g => g.prizes.length);
  // Apportion leftover hundredths so the five displayed percentages add up to 100.
  const leftover = 10000 - groups.reduce((sum, g) => sum + g.units, 0);
  for (const group of [...groups].sort((a, b) => b.remainder - a.remainder).slice(0, leftover)) group.units++;
  return groups.map(({ rarity, prizes, units }) => ({ rarity, prizes, percent: units / 100 }));
}
