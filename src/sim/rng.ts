export { mulberry32, seedGlobalRandom } from '../utils/seededRandom';

export function deriveSeed(baseSeed: number, index: number): number {
  return (Math.imul(baseSeed ^ 0x9e3779b9, 2654435761) + Math.imul(index + 1, 40503)) >>> 0;
}

export function jitter(base: number, spread = 0.25): number {
  return base * (1 - spread + Math.random() * spread * 2);
}
