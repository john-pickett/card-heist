import { SaveData } from '../types/cloud';
import { useCloudStore } from './cloudStore';
import { useCrewStore } from './crewStore';
import { useHideoutStore } from './hideoutStore';
import { useHistoryStore } from './historyStore';
import { keepPerks, useInventoryStore } from './inventoryStore';
import { useMintStore } from './mintStore';
import { useNotorietyStore } from './notorietyStore';
import { useObolStore } from './obolStore';
import { useSettingsStore } from './settingsStore';
import { useTipStore } from './tipStore';

const SAVED_STORES = [
  useHistoryStore,
  useInventoryStore,
  useCrewStore,
  useNotorietyStore,
  useObolStore,
  useHideoutStore,
  useTipStore,
  useMintStore,
  useSettingsStore,
];

export function readSave(): SaveData {
  const history = useHistoryStore.getState();
  const crew = useCrewStore.getState();
  const notoriety = useNotorietyStore.getState();
  const obols = useObolStore.getState();
  const hideout = useHideoutStore.getState();
  const tip = useTipStore.getState();
  const mint = useMintStore.getState();
  const settings = useSettingsStore.getState();
  return {
    history: {
      records: history.records,
      lifetimeGold: history.lifetimeGold,
      spentGold: history.spentGold,
      unlockedPremiumTiers: history.unlockedPremiumTiers,
    },
    inventory: { items: useInventoryStore.getState().items },
    crew: {
      unlockedIds: crew.unlockedIds,
      consecutiveHeists: crew.consecutiveHeists,
      restHeistsRemaining: crew.restHeistsRemaining,
      lastHeistCrew: crew.lastHeistCrew,
      introsSeen: crew.introsSeen,
    },
    notoriety: {
      xp: notoriety.xp,
      rewardedLevel: notoriety.rewardedLevel,
      backfilled: notoriety.backfilled,
      ladderReworked: notoriety.ladderReworked,
      returningPlayer: notoriety.returningPlayer,
      callingCardSeen: notoriety.callingCardSeen,
      lastPageSeen: notoriety.lastPageSeen,
      locationIntrosSeen: notoriety.locationIntrosSeen,
    },
    obols: {
      balance: obols.balance,
      earnedTotal: obols.earnedTotal,
      purchasedTotal: obols.purchasedTotal,
      spentTotal: obols.spentTotal,
      transactions: obols.transactions,
    },
    hideout: {
      roomTiers: hideout.roomTiers,
      ownedGear: hideout.ownedGear,
      lastDrop: hideout.lastDrop,
      trophies: hideout.trophies,
      cardBacks: hideout.cardBacks,
      cardBack: hideout.cardBack,
    },
    tip: { tip: tip.tip, upcoming: tip.upcoming, heistsSinceTip: tip.heistsSinceTip },
    mint: {
      job: mint.job,
      rerolls: mint.rerolls,
      rerollGold: mint.rerollGold,
      fixerCalled: mint.fixerCalled,
      scouted: mint.scouted,
    },
    story: {
      blackMarketIntroSeen: settings.blackMarketIntroSeen,
      hideoutIntroSeen: settings.hideoutIntroSeen,
      crewLetterSeen: settings.crewLetterSeen,
      hideoutLetterSeen: settings.hideoutLetterSeen,
    },
  };
}

let applying = false;

export function applySave(data: SaveData, savedAt: number) {
  applying = true;
  try {
    useHistoryStore.setState(data.history);
    useInventoryStore.setState({ items: keepPerks(data.inventory.items) });
    useCrewStore.setState({ ...data.crew, activeHeistCrew: [] });
    useNotorietyStore.setState(data.notoriety);
    useObolStore.setState(data.obols);
    useHideoutStore.setState(data.hideout);
    useTipStore.setState({ ...data.tip, upcoming: data.tip.upcoming });
    useMintStore.setState(data.mint);
    useSettingsStore.setState(data.story);
  } finally {
    applying = false;
  }
  useCloudStore.getState().setSavedAt(savedAt);
}

export function savesHydrated(): boolean {
  return [...SAVED_STORES, useCloudStore].every(store => store.persist.hasHydrated());
}

export function onSavesHydrated(run: () => void): () => void {
  if (savesHydrated()) {
    run();
    return () => {};
  }
  let done = false;
  const unsubscribes = [...SAVED_STORES, useCloudStore].map(store =>
    store.persist.onFinishHydration(() => {
      if (done || !savesHydrated()) return;
      done = true;
      run();
    }),
  );
  return () => unsubscribes.forEach(unsubscribe => unsubscribe());
}

// Runs after any progress made on this phone, never after progress copied from the cloud
export function onSaveChange(run: () => void): () => void {
  const unsubscribes = SAVED_STORES.map(store =>
    (store.subscribe as (listener: () => void) => () => void)(() => {
      if (applying) return;
      useCloudStore.getState().touch();
      run();
    }),
  );
  return () => unsubscribes.forEach(unsubscribe => unsubscribe());
}
