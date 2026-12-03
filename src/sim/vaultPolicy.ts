import { bustThreshold, exactMultiplier, isInExactZone, VaultModifiers } from '../utils/vaultRules';

export interface VaultRules {
  targets: number[];
  fuzzyMath: boolean;
  deadlock: boolean;
}

export interface Placement {
  vaultIndex: number;
  aceValue?: 1 | 11;
  value: number;
}

const CARD_DISTRIBUTION: { values: number[]; p: number }[] = [
  { values: [1, 11], p: 1 / 13 },
  ...[2, 3, 4, 5, 6, 7, 8, 9].map(v => ({ values: [v], p: 1 / 13 })),
  { values: [10], p: 4 / 13 },
];

const NO_PLACEMENT = -Infinity;

export function cardValues(rank: string): number[] {
  if (rank === 'A') return [1, 11];
  if (rank === 'J' || rank === 'Q' || rank === 'K') return [10];
  return [parseInt(rank, 10)];
}

// Expected-value policy for Act 2. Every flipped card must be placed in an open
// vault, so state is just the open vaults' sums. Deck depletion is ignored.
export class VaultPolicy {
  private readonly bustAbove: number[];
  private readonly closed: number[];
  private readonly radix: number[];
  private readonly size: number;
  private table: Float64Array | null = null;
  private readonly mods: VaultModifiers;

  constructor(private readonly rules: VaultRules) {
    this.mods = { fuzzyMathActive: rules.fuzzyMath, deadlockActive: rules.deadlock };
    this.bustAbove = rules.targets.map(t => bustThreshold(t, rules.fuzzyMath));
    this.closed = this.bustAbove.map(b => b + 1);
    this.radix = [];
    let size = 1;
    for (const c of this.closed) {
      this.radix.push(size);
      size *= c + 1;
    }
    this.size = size;
  }

  isBust(vaultIndex: number, sum: number): boolean {
    return sum > this.bustAbove[vaultIndex];
  }

  isExact(vaultIndex: number, sum: number): boolean {
    return isInExactZone(sum, this.rules.targets[vaultIndex], this.mods);
  }

  standGold(sum: number): number {
    return sum * 10;
  }

  exactGold(sum: number): number {
    return sum * 10 * exactMultiplier(this.rules.deadlock);
  }

  closedMarker(vaultIndex: number): number {
    return this.closed[vaultIndex];
  }

  private index(state: number[]): number {
    let idx = 0;
    for (let i = 0; i < state.length; i++) idx += state[i] * this.radix[i];
    return idx;
  }

  private isOpen(state: number[], i: number): boolean {
    return state[i] !== this.closed[i];
  }

  standAllGold(state: number[]): number {
    let total = 0;
    for (let i = 0; i < state.length; i++) {
      if (this.isOpen(state, i)) total += this.standGold(state[i]);
    }
    return total;
  }

  // Immediate gold plus expected future gold for putting `value` in vault i.
  placementValue(state: number[], i: number, value: number): number {
    const sum = state[i] + value;
    const next = [...state];
    if (this.isBust(i, sum)) {
      next[i] = this.closed[i];
      return this.value(next);
    }
    if (this.isExact(i, sum)) {
      next[i] = this.closed[i];
      return this.exactGold(sum) + this.value(next);
    }
    next[i] = sum;
    return this.value(next);
  }

  bestPlacement(state: number[], values: number[]): { placement: Placement | null; ev: number } {
    let best: Placement | null = null;
    let bestEv = -Infinity;
    for (let i = 0; i < state.length; i++) {
      if (!this.isOpen(state, i)) continue;
      for (const value of values) {
        const ev = this.placementValue(state, i, value);
        if (ev > bestEv) {
          bestEv = ev;
          best = { vaultIndex: i, value, aceValue: values.length > 1 ? (value as 1 | 11) : undefined };
        }
      }
    }
    return { placement: best, ev: bestEv };
  }

  // Standing now vs. later only differs when every placement is worse than
  // banking all open vaults, so the per-card choice is place-best or stand-all.
  decisionValue(state: number[], values: number[]): number {
    const { ev } = this.bestPlacement(state, values);
    return Math.max(ev, this.standAllGold(state));
  }

  value(state: number[]): number {
    let anyOpen = false;
    for (let i = 0; i < state.length; i++) if (this.isOpen(state, i)) anyOpen = true;
    if (!anyOpen) return 0;
    return this.solve()[this.index(state)];
  }

  // Every placement raises the state index (a sum grows or a vault closes),
  // so filling from the top index down sees each successor before its state.
  // No global lookups (Math, Number, Infinity) in the loop: Jest's sandbox makes each one slow.
  private solve(): Float64Array {
    if (this.table) return this.table;
    const n = this.closed.length;
    const { closed, radix, bustAbove } = this;
    const exactGoldAt = bustAbove.map((b, i) => {
      const gold = new Float64Array(b + 1).fill(-1);
      for (let sum = 0; sum <= b; sum++) if (this.isExact(i, sum)) gold[sum] = this.exactGold(sum);
      return gold;
    });
    const table = new Float64Array(this.size);
    const digits = new Array<number>(n).fill(0);

    for (let idx = this.size - 1; idx >= 0; idx--) {
      let rest = idx;
      let anyOpen = false;
      let standAll = 0;
      for (let i = n - 1; i >= 0; i--) {
        digits[i] = (rest / radix[i]) | 0;
        rest -= digits[i] * radix[i];
      }
      for (let i = 0; i < n; i++) {
        if (digits[i] === closed[i]) continue;
        anyOpen = true;
        standAll += this.standGold(digits[i]);
      }
      if (!anyOpen) continue;

      let total = 0;
      for (const { values, p } of CARD_DISTRIBUTION) {
        let best = NO_PLACEMENT;
        for (let i = 0; i < n; i++) {
          const d = digits[i];
          if (d === closed[i]) continue;
          const closedIdx = idx + (closed[i] - d) * radix[i];
          for (const value of values) {
            const sum = d + value;
            let ev: number;
            if (sum > bustAbove[i]) ev = table[closedIdx];
            else if (exactGoldAt[i][sum] >= 0) ev = exactGoldAt[i][sum] + table[closedIdx];
            else ev = table[idx + value * radix[i]];
            if (ev > best) best = ev;
          }
        }
        total += p * (best > standAll ? best : standAll);
      }
      table[idx] = total;
    }
    this.table = table;
    return table;
  }
}

const policyCache = new Map<string, VaultPolicy>();

export function getVaultPolicy(rules: VaultRules): VaultPolicy {
  const key = JSON.stringify(rules);
  let policy = policyCache.get(key);
  if (!policy) {
    policy = new VaultPolicy(rules);
    policyCache.set(key, policy);
  }
  return policy;
}
