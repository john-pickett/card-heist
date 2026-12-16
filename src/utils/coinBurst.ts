import { CoinOrigin, CoinParticle } from '../types/celebration';

// Coins fanned out from each origin: up, out, then a short fall
export function buildCoinBurst(
  origins: readonly CoinOrigin[],
  coins: number,
  random: () => number = Math.random,
): CoinParticle[] {
  if (origins.length === 0) return [];
  const perOrigin = Math.ceil(coins / origins.length);
  return Array.from({ length: coins }, (_, id) => {
    const origin = origins[id % origins.length];
    const spot = perOrigin > 1 ? Math.floor(id / origins.length) / (perOrigin - 1) : 0.5;
    const angle = (-100 + spot * 200) * (Math.PI / 180);
    const peakY = -(90 + random() * 114);
    return {
      id,
      x: origin.x,
      y: origin.y,
      dx: Math.sin(angle) * (60 + random() * 85),
      peakY,
      endY: peakY + 28 + random() * 54,
      rotateDeg: `${Math.round(-35 + random() * 70)}deg`,
      size: 14 + Math.round(random() * 6),
    };
  });
}
