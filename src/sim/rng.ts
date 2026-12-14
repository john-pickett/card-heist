import { deriveSeed, mulberry32, withSeededRandom } from '../utils/seededRandom';

export { deriveSeed, mulberry32, seedGlobalRandom } from '../utils/seededRandom';

// Bots draw from their own stream so the game's draws (Math.random, read by the stores) are the
// same whatever the bot decides: a clip replays an act in the app from its seed alone.
let botStream: (() => number) | null = null;

export function botRandom(): number {
  return botStream ? botStream() : Math.random();
}

export function withActSeed<T>(seed: number, fn: () => T): T {
  const previous = botStream;
  botStream = mulberry32(deriveSeed(seed, 99));
  try {
    return withSeededRandom(seed, fn);
  } finally {
    botStream = previous;
  }
}

export function jitter(base: number, spread = 0.25): number {
  return base * (1 - spread + botRandom() * spread * 2);
}
