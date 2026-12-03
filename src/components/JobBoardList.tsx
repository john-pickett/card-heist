import React from 'react';
import { View } from 'react-native';
import { LOCATIONS, locationStatus } from '../data/locations';
import { useHistoryStore } from '../store/historyStore';
import { useNotorietyStore } from '../store/notorietyStore';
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

  return (
    <View>
      {LOCATIONS.map(location => (
        <LocationCard
          key={location.id}
          location={location}
          status={locationStatus(location.id, level)}
          canAfford={availableGold >= location.entryFee}
          onPress={onSelect && (() => onSelect(location.id))}
        />
      ))}
    </View>
  );
}
