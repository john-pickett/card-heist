import { deriveSeed, mulberry32 } from './seededRandom';
import { useSneakInStore } from '../store/sneakInStore';
import { useReckoningStore } from '../store/vaultStore';
import { useEscapeStore } from '../store/escapeStore';

// Video clips: the web dev build opened with ?clip=<seed> deals the heist the sim dealt for that seed
// (scripts/sim/highlights.ts), and the recorder replays the bot's moves by touch.
// The run is rolled from deriveSeed(seed, 0) and act N is dealt from deriveSeed(seed, N), as in runHeist.
function readClipSeed(): number | null {
  // only the web build has a document; native and Jest never turn clip mode on
  if (!__DEV__ || typeof document === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('clip');
  const seed = value === null ? NaN : Number(value);
  return Number.isInteger(seed) && seed > 0 ? seed : null;
}

export const CLIP_SEED = readClipSeed();

export const clipRunRandom = (): (() => number) | null =>
  CLIP_SEED === null ? null : mulberry32(deriveSeed(CLIP_SEED, 0));

export const clipActSeed = (act: 1 | 2 | 3): number | null =>
  CLIP_SEED === null ? null : deriveSeed(CLIP_SEED, act);

// Escape draws during play (reshuffles, police moves), so the act's stream stays in place until the next act
export function seedClipAct(act: 1 | 3): void {
  const seed = clipActSeed(act);
  if (seed !== null) Math.random = mulberry32(seed);
}

if (CLIP_SEED !== null) {
  (window as unknown as { __clip: unknown }).__clip = {
    seed: CLIP_SEED,
    stores: { sneakIn: useSneakInStore, vault: useReckoningStore, escape: useEscapeStore },
  };
}
