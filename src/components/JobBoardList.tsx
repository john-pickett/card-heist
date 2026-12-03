import React from 'react';
import { View } from 'react-native';
import { LOCATIONS, locationStatus } from '../data/locations';
import { useHistoryStore } from '../store/historyStore';
import { useNotorietyStore } from '../store/notorietyStore';
import { useTipStore } from '../store/tipStore';
import { LocationId } from '../types/location';
import { levelForXp } from '../utils/notoriety';
import { LocationCard } from './LocationCard';

interface Props {
  onSelect?: (id: LocationId) => void;
}

export function JobBoardList({ onSelect }: Props) {
  const level = levelForXp(useNotorietyStore(s => s.xp));
  const lifetimeGold = useHistoryStore(s => s.lifetimeGold);
  const spentGold = useHistoryStore(s => s.spentGold);
  const availableGold = lifetimeGold - spentGold;
  const tip = useTipStore(s => s.tip);

  return (
    <View>
      {LOCATIONS.map(location => (
        <LocationCard
          key={location.id}
          location={location}
          status={locationStatus(location.id, level)}
          canAfford={availableGold >= location.entryFee}
          tip={tip?.locationId === location.id ? tip : null}
          onPress={onSelect && (() => onSelect(location.id))}
        />
      ))}
    </View>
  );
}
