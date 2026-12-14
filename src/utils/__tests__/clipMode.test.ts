import { CLIP_SEED, clipActSeed, clipRunRandom, seedClipAct } from '../clipMode';

describe('clipMode', () => {
  test('is off outside the web dev build: nothing is seeded', () => {
    const random = Math.random;
    expect(CLIP_SEED).toBeNull();
    expect(clipRunRandom()).toBeNull();
    expect(clipActSeed(2)).toBeNull();
    seedClipAct(1);
    seedClipAct(3);
    expect(Math.random).toBe(random);
  });
});
