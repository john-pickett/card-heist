import { useInventoryStore } from '../store/inventoryStore';
import { useReckoningStore } from '../store/vaultStore';
import { Vault } from '../types/vault';
import { bustThreshold, isInExactZone } from '../utils/vaultRules';
import { Act2Profile } from './profiles';
import { cardValues, getVaultPolicy, Placement, VaultPolicy } from './vaultPolicy';

export interface Act2BotResult {
  cardsPlaced: number;
  manualStands: number;
  forcedBusts: number;
  toolsUsed: string[];
}

type VaultId = 0 | 1 | 2 | 3;

const MAX_STEPS = 500;
const BURN_MIN_GAIN = 150;
const DOUBLE_AGENT_MIN_GAIN = 100;

const store = () => useReckoningStore.getState();

function owns(itemId: string): boolean {
  return useInventoryStore.getState().items.some(e => e.itemId === itemId && e.quantity > 0);
}

const isOpen = (v: Vault) => !v.isBusted && !v.isStood;

function toPolicyState(policy: VaultPolicy, vaults: Vault[]): number[] {
  return vaults.map((v, i) => (isOpen(v) ? v.sum : policy.closedMarker(i)));
}

function standAllOpen(): number {
  let stood = 0;
  for (const v of store().vaults) {
    if (isOpen(v)) {
      store().standVault(v.id);
      stood++;
    }
  }
  return stood;
}

function place(placement: Placement): void {
  store().assignCard(placement.vaultIndex as VaultId);
  if (store().phase === 'ace') store().chooseAceValue(placement.aceValue ?? 11);
}

interface AceToggle {
  vaultId: VaultId;
  instanceId: string;
  newSum: number;
}

function aceToggles(vaults: Vault[]): AceToggle[] {
  const toggles: AceToggle[] = [];
  for (const v of vaults) {
    if (!isOpen(v)) continue;
    for (const vc of v.cards) {
      if (vc.card.rank !== 'A') continue;
      const current = vc.aceValue ?? 11;
      toggles.push({ vaultId: v.id, instanceId: vc.instanceId, newSum: v.sum + (current === 11 ? -10 : 10) });
    }
  }
  return toggles;
}

function useDoubleAgent(toggle: AceToggle, consume: (id: string) => void): void {
  store().activateDoubleAgent();
  store().completeDoubleAgent(toggle.vaultId, toggle.instanceId);
  consume('double-agent');
}

function useBurn(consume: (id: string) => void): void {
  store().activateBurnEvidence();
  store().burnCurrentCard();
  consume('burn-evidence');
}

function optimalTurn(policy: VaultPolicy, result: Act2BotResult, consume: (id: string) => void): void {
  const s = store();
  const values = cardValues(s.currentCard!.rank);
  const state = toPolicyState(policy, s.vaults);
  const { placement, ev } = policy.bestPlacement(state, values);
  const standAll = policy.standAllGold(state);
  const current = Math.max(ev, standAll);

  if (owns('double-agent')) {
    for (const toggle of aceToggles(s.vaults)) {
      const i = toggle.vaultId;
      if (policy.isBust(i, toggle.newSum)) continue;
      const next = [...state];
      let banked = 0;
      if (policy.isExact(i, toggle.newSum)) {
        next[i] = policy.closedMarker(i);
        banked = policy.exactGold(toggle.newSum);
      } else {
        next[i] = toggle.newSum;
      }
      if (banked + policy.decisionValue(next, values) - current >= DOUBLE_AGENT_MIN_GAIN) {
        useDoubleAgent(toggle, consume);
        return;
      }
    }
  }

  if (owns('burn-evidence') && policy.value(state) - current >= BURN_MIN_GAIN) {
    useBurn(consume);
    return;
  }

  if (!placement || standAll > ev) {
    result.manualStands += standAllOpen();
    return;
  }
  if (policy.isBust(placement.vaultIndex, state[placement.vaultIndex] + placement.value)) {
    result.forcedBusts++;
  }
  place(placement);
  result.cardsPlaced++;
}

function heuristicTurn(profile: Act2Profile, result: Act2BotResult, consume: (id: string) => void): void {
  const s = store();
  const mods = { fuzzyMathActive: s.fuzzyMathActive, deadlockActive: s.deadlockActive };
  const inExact = (v: Vault, sum: number) => isInExactZone(sum, v.target, mods);
  const busts = (v: Vault, sum: number) => sum > bustThreshold(v.target, mods.fuzzyMathActive);

  if (owns('double-agent')) {
    const toggle = aceToggles(s.vaults).find(t => {
      const v = s.vaults[t.vaultId];
      return !busts(v, t.newSum) && inExact(v, t.newSum);
    });
    if (toggle) {
      useDoubleAgent(toggle, consume);
      return;
    }
  }

  const values = cardValues(s.currentCard!.rank);
  const options: { placement: Placement; score: number; bust: boolean }[] = [];
  for (const v of s.vaults) {
    if (!isOpen(v)) continue;
    let choices = values;
    if (values.length > 1 && profile.aceAlwaysHigh) {
      choices = busts(v, v.sum + 11) ? [1] : [11];
    }
    for (const value of choices) {
      const sum = v.sum + value;
      const bust = busts(v, sum);
      const score = bust ? -10_000 - v.sum : inExact(v, sum) ? 10_000 + sum : -Math.abs(v.target - sum);
      options.push({
        placement: { vaultIndex: v.id, value, aceValue: values.length > 1 ? (value as 1 | 11) : undefined },
        score,
        bust,
      });
    }
  }
  if (options.length === 0) {
    result.manualStands += standAllOpen();
    return;
  }

  const safe = options.filter(o => !o.bust);
  if (safe.length === 0 && owns('burn-evidence')) {
    useBurn(consume);
    return;
  }

  let chosen = options.reduce((a, b) => (b.score > a.score ? b : a));
  if (safe.length > 0 && Math.random() < profile.randomMoveChance) {
    chosen = safe[Math.floor(Math.random() * safe.length)];
  }
  if (chosen.bust) result.forcedBusts++;
  place(chosen.placement);
  result.cardsPlaced++;
}

function heuristicStands(profile: Act2Profile, result: Act2BotResult): void {
  for (const v of store().vaults) {
    if (isOpen(v) && v.sum > 0 && v.target - v.sum <= profile.standGap) {
      store().standVault(v.id);
      result.manualStands++;
    }
  }
}

export function playAct2(profile: Act2Profile): Act2BotResult {
  const result: Act2BotResult = { cardsPlaced: 0, manualStands: 0, forcedBusts: 0, toolsUsed: [] };
  const consume = (itemId: string) => {
    useInventoryStore.getState().removeItem(itemId);
    result.toolsUsed.push(itemId);
  };

  const init = store();
  const policy =
    profile.policy === 'optimal'
      ? getVaultPolicy({
          targets: init.vaults.map(v => v.target),
          fuzzyMath: init.fuzzyMathActive,
          deadlock: init.deadlockActive,
        })
      : null;

  for (let step = 0; step < MAX_STEPS; step++) {
    const s = store();
    if (s.phase === 'done') break;

    if (s.phase === 'dealing') {
      if (policy === null) {
        heuristicStands(profile, result);
        if (store().phase === 'done') break;
      }
      if (store().deck.length === 0) {
        standAllOpen();
        break;
      }
      store().flipCard();
      continue;
    }

    if (s.phase === 'assigning') {
      if (policy) optimalTurn(policy, result, consume);
      else heuristicTurn(profile, result, consume);
      continue;
    }

    throw new Error(`Act 2 bot stuck in phase ${s.phase}`);
  }

  return result;
}
