import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { LOCATIONS, locationStatus } from '../data/locations';
import { useHistoryStore } from '../store/historyStore';
import { FIXERS_CALL_PRICE, SCOUT_THE_JOB_PRICE } from '../constants/mintBalance';
import { useMintStore } from '../store/mintStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { useTipStore } from '../store/tipStore';
import { useSettingsStore } from '../store/settingsStore';
import { hideoutOwned } from '../utils/crewRules';
import { useHideoutStore } from '../store/hideoutStore';
import { casingReportsOpen } from '../utils/hideoutRules';
import { HeistLocation, LocationId } from '../types/location';
import { getJobModifier } from '../data/jobModifiers';
import { bankrollModifiers, bankrollStake } from '../utils/bankroll';
import { recentPayouts } from '../utils/tips';
import { mintRerollPrice } from '../utils/mintJob';
import { levelForXp } from '../utils/notoriety';
import { LocationCard } from './LocationCard';
import { MintJobPanel } from './MintJobPanel';
import { featureReleased } from '../constants/release';

interface Props {
  onSelect?: (id: LocationId, bankrolled: boolean) => void;
  onOpenHideout?: () => void;
}

export function JobBoardList({ onSelect, onOpenHideout }: Props) {
  const level = levelForXp(useNotorietyStore(s => s.xp));
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const availableGold = lifetimeGold - spentGold;
  const tip = useTipStore(s => s.tip);
  const upcoming = useTipStore(s => s.upcoming);
  const casing = casingReportsOpen(useHideoutStore(s => s.roomTiers));
  const ownsHideout = useSettingsStore(s => hideoutOwned(s.hideoutIntroSeen));
  const mintOpen = locationStatus('mint', level, ownsHideout) === 'open';
  const mintJob = useMintStore(s => s.job);
  const rerollPrice = mintRerollPrice(useMintStore(s => s.rerolls));
  const rerollJob = useMintStore(s => s.rerollJob);
  const callFixer = useMintStore(s => s.callFixer);
  const scoutAct = useMintStore(s => s.scoutAct);
  const fixerCalled = useMintStore(s => s.fixerCalled);
  const scouted = useMintStore(s => s.scouted);
  const records = useHistoryStore(s => s.records);
  const stake = bankrollStake(recentPayouts(records));
  const [bankrolled, setBankrolled] = useState<LocationId | null>(null);

  // A Mint job's heat follows the games it rolled; elsewhere a location always plays the same three
  function heatFor(location: HeistLocation) {
    const games = location.id === 'mint'
      ? (mintJob ? { ...mintJob, modifiers: [mintJob.modifier] } : null)
      : { act1: location.variantPool.act1[0], act2: location.variantPool.act2[0], act3: location.variantPool.act3[0] };
    return games ? bankrollModifiers(games).map(getJobModifier) : [];
  }

  // Tonight's job is rolled the first time the Mint's card is shown, then kept until it's played
  useEffect(() => {
    if (mintOpen) useMintStore.getState().ensureJob();
  }, [mintOpen]);

  return (
    <View>
      {LOCATIONS.map(location => {
        const on = bankrolled === location.id;
        return (
          <LocationCard
            key={location.id}
            location={location}
            status={locationStatus(location.id, level, ownsHideout)}
            canAfford={availableGold >= location.entryFee + (on ? stake : 0)}
            bankroll={onSelect && featureReleased('bankroll') ? {
              on,
              stake,
              heat: on ? heatFor(location) : [],
              onToggle: () => setBankrolled(on ? null : location.id),
            } : undefined}
            tip={tip?.locationId === location.id ? tip : null}
            upcomingTip={casing && upcoming?.locationId === location.id ? upcoming : null}
            onPress={onSelect && (() => onSelect(location.id, on))}
            onOpenHideout={onOpenHideout}
            jobPanel={location.id === 'mint' && mintOpen && mintJob ? (
              <MintJobPanel
                job={mintJob}
                rerollPrice={rerollPrice}
                canAffordReroll={availableGold >= rerollPrice}
                onRework={() => rerollJob()}
                fixer={{ price: FIXERS_CALL_PRICE, available: !fixerCalled && availableGold >= FIXERS_CALL_PRICE }}
                scout={{ price: SCOUT_THE_JOB_PRICE, available: !scouted && availableGold >= SCOUT_THE_JOB_PRICE }}
                onFixer={() => callFixer()}
                onScout={act => scoutAct(act)}
              />
            ) : undefined}
          />
        );
      })}
    </View>
  );
}
