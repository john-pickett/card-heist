// Act 1 reads Date.now() for its timer; the sim drives time explicitly so
// modeled human think/drag time (not CPU time) decides the timing bonus.
export interface SimClock {
  now: () => number;
  advance: (ms: number) => void;
  restore: () => void;
}

export function installSimClock(startMs = 1_700_000_000_000): SimClock {
  const originalNow = Date.now;
  let current = startMs;
  Date.now = () => current;
  return {
    now: () => current,
    advance: (ms: number) => {
      current += Math.max(0, Math.round(ms));
    },
    restore: () => {
      Date.now = originalNow;
    },
  };
}
