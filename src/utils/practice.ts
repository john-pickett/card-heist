import { BUILT_VARIANTS, buildRunConfig, getLocation, openLocations, VARIANT_NAMES } from '../data/locations';
import { LocationId, RunConfig } from '../types/location';
import { GameVariantId } from '../types/market';

export type PracticeAct = 1 | 2 | 3;

export interface PracticeGame {
  variant: GameVariantId;
  act: PracticeAct;
  locationId: LocationId;
  name: string;
}

// Every built game at an open location, once each, in act order (the table is in the Hideout, so it's owned). The Mint only reuses other locations' games
export function practiceGames(notorietyLevel: number): PracticeGame[] {
  const games: PracticeGame[] = [];
  const seen = new Set<string>();
  const locations = openLocations(notorietyLevel, true).filter(id => id !== 'mint');
  for (const act of [1, 2, 3] as const) {
    for (const locationId of locations) {
      const pool = getLocation(locationId).variantPool[`act${act}`] as GameVariantId[];
      for (const variant of pool) {
        if (!BUILT_VARIANTS.has(variant) || seen.has(variant)) continue;
        seen.add(variant);
        games.push({ variant, act, locationId, name: VARIANT_NAMES[variant] });
      }
    }
  }
  return games;
}

export function practiceRunConfig(game: PracticeGame): RunConfig {
  return { ...buildRunConfig(game.locationId), [`act${game.act}`]: game.variant };
}
