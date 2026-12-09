import React, { useEffect } from 'react';
import { View } from 'react-native';
import { LOCATIONS, locationStatus } from '../data/locations';
import { useHistoryStore } from '../store/historyStore';
import { FIXERS_CALL_ID, SCOUT_THE_JOB_ID } from '../data/marketItems';
import { useInventoryStore } from '../store/inventoryStore';
import { useMintStore } from '../store/mintStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { useTipStore } from '../store/tipStore';
import { useHideoutStore } from '../store/hideoutStore';
import { casingReportsOpen } from '../utils/hideoutRules';
import { LocationId } from '../types/location';
import { mintRerollPrice } from '../utils/mintJob';
import { levelForXp } from '../utils/notoriety';
import { LocationCard } from './LocationCard';
import { MintJobPanel } from './MintJobPanel';

interface Props {
  onSelect?: (id: LocationId) => void;
}

export function JobBoardList({ onSelect }: Props) {
  const level = levelForXp(useNotorietyStore(s => s.xp));
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const availableGold = lifetimeGold - spentGold;
  const tip = useTipStore(s => s.tip);
  const upcoming = useTipStore(s => s.upcoming);
  const casing = casingReportsOpen(useHideoutStore(s => s.roomTiers));
  const mintOpen = locationStatus('mint', level) === 'open';
  const mintJob = useMintStore(s => s.job);
  const rerollPrice = mintRerollPrice(useMintStore(s => s.rerolls));
  const rerollJob = useMintStore(s => s.rerollJob);
  const callFixer = useMintStore(s => s.callFixer);
  const scoutAct = useMintStore(s => s.scoutAct);
  const inventory = useInventoryStore(s => s.items);
  const owned = (id: string) => inventory.find(e => e.itemId === id)?.quantity ?? 0;

  // Tonight's job is rolled the first time the Mint's card is shown, then kept until it's played
  useEffect(() => {
    if (mintOpen) useMintStore.getState().ensureJob();
  }, [mintOpen]);

  return (
    <View>
      {LOCATIONS.map(location => (
        <LocationCard
          key={location.id}
          location={location}
          status={locationStatus(location.id, level)}
          canAfford={availableGold >= location.entryFee}
          tip={tip?.locationId === location.id ? tip : null}
          upcomingTip={casing && upcoming?.locationId === location.id ? upcoming : null}
          onPress={onSelect && (() => onSelect(location.id))}
          jobPanel={location.id === 'mint' && mintOpen && mintJob ? (
            <MintJobPanel
              job={mintJob}
              rerollPrice={rerollPrice}
              canAffordReroll={availableGold >= rerollPrice}
              onRework={() => rerollJob()}
              fixerCount={owned(FIXERS_CALL_ID)}
              scoutCount={owned(SCOUT_THE_JOB_ID)}
              onFixer={() => callFixer()}
              onScout={act => scoutAct(act)}
            />
          ) : undefined}
        />
      ))}
    </View>
  );
}
