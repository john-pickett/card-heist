import theme from '../theme';
import { LocationId } from '../types/location';

type StyleMap = Record<string, object>;

// A game is dealt on its home table everywhere except the Mint, which plays every game on its own felt
export function tableLocation(home: LocationId, runLocation: LocationId | null): LocationId {
  return runLocation === 'mint' ? 'mint' : home;
}

const cache = new WeakMap<object, Map<LocationId, StyleMap>>();

// Swaps the home table's felt and panel colors for another location's; returns the same object when nothing changes
export function retintStyles<T extends StyleMap>(styles: T, home: LocationId, table: LocationId): T {
  if (table === home) return styles;
  let byTable = cache.get(styles);
  const cached = byTable?.get(table);
  if (cached) return cached as T;

  const swaps = new Map<string, string>([
    [theme.locationFelt[home].toLowerCase(), theme.locationFelt[table]],
    [theme.locationPanel[home].toLowerCase(), theme.locationPanel[table]],
  ]);
  const result: StyleMap = {};
  for (const [name, style] of Object.entries(styles)) {
    const next: Record<string, unknown> = {};
    for (const [prop, value] of Object.entries(style)) {
      next[prop] = typeof value === 'string' ? swaps.get(value.toLowerCase()) ?? value : value;
    }
    result[name] = next;
  }

  if (!byTable) {
    byTable = new Map();
    cache.set(styles, byTable);
  }
  byTable.set(table, result);
  return result as T;
}
