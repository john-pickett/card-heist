import { CloudSave, SaveCounters, SaveData, SaveSummary } from '../types/cloud';
import { levelForXp } from './notoriety';

export const SAVE_SCHEMA = 1;

const union = <T>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];

export function saveCounters(data: SaveData): SaveCounters {
  return {
    lifetimeGold: data.history.lifetimeGold,
    spentGold: data.history.spentGold,
    xp: data.notoriety.xp,
    obols: { ...data.obols },
    items: Object.fromEntries(data.inventory.items.map(i => [i.itemId, i.quantity])),
  };
}

export function saveSummary(save: { savedAt: number; data: SaveData }): SaveSummary {
  const { history, notoriety } = save.data;
  return {
    level: levelForXp(notoriety.xp),
    heists: history.records.length,
    gold: history.lifetimeGold - history.spentGold,
    savedAt: save.savedAt,
  };
}

export function isCloudSave(value: unknown): value is CloudSave {
  const save = value as Partial<CloudSave> | null;
  return (
    !!save && typeof save === 'object' && typeof save.schema === 'number' && typeof save.savedAt === 'number'
    && Array.isArray(save.writes) && !!save.data && Array.isArray(save.data.history?.records)
  );
}

function isUntouched(data: SaveData): boolean {
  return data.history.records.length === 0 && data.notoriety.xp === 0 && data.obols.purchasedTotal === 0
    && data.history.spentGold === 0;
}

function holdsAll(a: SaveData, b: SaveData): boolean {
  const ids = new Set(a.history.records.map(r => r.id));
  return b.history.records.every(r => ids.has(r.id));
}

// First sign-in on this phone with a save in the cloud. When one save grew out of the other, the
// longer one wins; two separate games are the player's call
export function pickSaveToKeep(
  phone: { savedAt: number; data: SaveData },
  cloud: { savedAt: number; data: SaveData },
): 'phone' | 'cloud' | 'ask' {
  if (isUntouched(phone.data)) return 'cloud';
  if (isUntouched(cloud.data)) return 'phone';
  const phoneHolds = holdsAll(phone.data, cloud.data);
  const cloudHolds = holdsAll(cloud.data, phone.data);
  if (phoneHolds && cloudHolds) {
    if (phone.data.history.records.length === 0) return 'ask';
    return phone.savedAt >= cloud.savedAt ? 'phone' : 'cloud';
  }
  if (cloud.data.history.records.length > 0 && phoneHolds) return 'phone';
  if (phone.data.history.records.length > 0 && cloudHolds) return 'cloud';
  return 'ask';
}

// When one of two saves is dropped, Obols bought with real money on it move to the one that stays
export function carryPurchases(keep: SaveData, drop: SaveData): SaveData {
  const missing = Object.entries(drop.obols.transactions).filter(([id]) => !(id in keep.obols.transactions));
  if (missing.length === 0) return keep;
  const obols = missing.reduce((total, [, n]) => total + n, 0);
  return {
    ...keep,
    obols: {
      ...keep.obols,
      balance: keep.obols.balance + obols,
      purchasedTotal: keep.obols.purchasedTotal + obols,
      transactions: { ...keep.obols.transactions, ...Object.fromEntries(missing) },
    },
  };
}

// Both this phone and another one changed the same save. Earned things are combined; anything that
// goes up and down is the cloud's number plus what changed here since the two last agreed, so a gold
// piece is never counted or spent twice
export function mergeSaves(
  local: { savedAt: number; data: SaveData },
  remote: { savedAt: number; data: SaveData },
  base: SaveCounters,
): SaveData {
  const l = local.data;
  const r = remote.data;
  const newer = local.savedAt >= remote.savedAt ? l : r;
  const sum = (here: number, there: number, before: number) => Math.max(0, there + here - before);

  const remoteIds = new Set(r.history.records.map(x => x.id));
  const records = [...r.history.records, ...l.history.records.filter(x => !remoteIds.has(x.id))]
    .sort((a, b) => a.date.localeCompare(b.date));
  const lifetimeGold = sum(l.history.lifetimeGold, r.history.lifetimeGold, base.lifetimeGold);

  const localItems = saveCounters(l).items;
  const remoteItems = saveCounters(r).items;
  const items = union(Object.keys(remoteItems), Object.keys(localItems))
    .map(itemId => ({
      itemId,
      quantity: sum(localItems[itemId] ?? 0, remoteItems[itemId] ?? 0, base.items[itemId] ?? 0),
    }))
    .filter(i => i.quantity > 0);

  // A purchase the store reported to both phones was paid on both, but only counts once
  const paidTwice = Object.entries(l.obols.transactions)
    .filter(([id]) => id in r.obols.transactions && !(id in base.obols.transactions))
    .reduce((total, [, obols]) => total + obols, 0);

  const roomTiers = { ...r.hideout.roomTiers };
  for (const id of Object.keys(l.hideout.roomTiers) as (keyof typeof roomTiers)[]) {
    roomTiers[id] = Math.max(roomTiers[id] ?? 0, l.hideout.roomTiers[id] ?? 0);
  }

  return {
    history: {
      records,
      lifetimeGold,
      // Two phones can each spend the same gold; the balance stops at zero rather than going into debt
      spentGold: Math.min(lifetimeGold, sum(l.history.spentGold, r.history.spentGold, base.spentGold)),
      unlockedPremiumTiers: union(r.history.unlockedPremiumTiers, l.history.unlockedPremiumTiers),
    },
    inventory: { items },
    crew: {
      ...newer.crew,
      // Hiring order decides who introduces whom, so the cloud's order stands
      unlockedIds: union(r.crew.unlockedIds, l.crew.unlockedIds),
      introsSeen: union(r.crew.introsSeen, l.crew.introsSeen),
    },
    notoriety: {
      xp: sum(l.notoriety.xp, r.notoriety.xp, base.xp),
      rewardedLevel: Math.max(l.notoriety.rewardedLevel, r.notoriety.rewardedLevel),
      backfilled: l.notoriety.backfilled || r.notoriety.backfilled,
      ladderReworked: l.notoriety.ladderReworked || r.notoriety.ladderReworked,
      returningPlayer: l.notoriety.returningPlayer || r.notoriety.returningPlayer,
      callingCardSeen: l.notoriety.callingCardSeen || r.notoriety.callingCardSeen,
      lastPageSeen: l.notoriety.lastPageSeen || r.notoriety.lastPageSeen,
      locationIntrosSeen: union(r.notoriety.locationIntrosSeen, l.notoriety.locationIntrosSeen),
    },
    obols: {
      balance: sum(l.obols.balance, r.obols.balance, base.obols.balance + paidTwice),
      earnedTotal: sum(l.obols.earnedTotal, r.obols.earnedTotal, base.obols.earnedTotal),
      purchasedTotal: sum(l.obols.purchasedTotal, r.obols.purchasedTotal, base.obols.purchasedTotal + paidTwice),
      spentTotal: sum(l.obols.spentTotal, r.obols.spentTotal, base.obols.spentTotal),
      transactions: { ...r.obols.transactions, ...l.obols.transactions },
    },
    hideout: {
      ...newer.hideout,
      roomTiers,
      ownedGear: union(r.hideout.ownedGear, l.hideout.ownedGear),
      trophies: union(r.hideout.trophies, l.hideout.trophies),
      cardBacks: union(r.hideout.cardBacks, l.hideout.cardBacks),
    },
    tip: newer.tip,
    mint: newer.mint,
    story: {
      blackMarketIntroSeen: l.story.blackMarketIntroSeen || r.story.blackMarketIntroSeen,
      hideoutIntroSeen: l.story.hideoutIntroSeen || r.story.hideoutIntroSeen,
      crewLetterSeen: l.story.crewLetterSeen || r.story.crewLetterSeen,
      hideoutLetterSeen: l.story.hideoutLetterSeen || r.story.hideoutLetterSeen,
    },
  };
}
