import { createContext, useContext } from 'react';
import { LocationId } from '../types/location';
import { retintStyles, tableLocation } from '../utils/tableColors';

// The run's location while an act screen is showing; null elsewhere
export const TableLocationContext = createContext<LocationId | null>(null);

export function useTableStyles<T extends Record<string, object>>(styles: T, home: LocationId): T {
  const runLocation = useContext(TableLocationContext);
  return retintStyles(styles, home, tableLocation(home, runLocation));
}
