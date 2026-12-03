import { createContext, useContext } from 'react';
import { InventoryEntry, useInventoryStore } from '../store/inventoryStore';

// True while an act is played at the Practice Table: no tools are offered and none are spent
export const PracticeContext = createContext(false);

const NO_ITEMS: InventoryEntry[] = [];
const noop = () => {};

export function useHeistInventory(): { items: InventoryEntry[]; removeItem: (itemId: string, quantity?: number) => void } {
  const practice = useContext(PracticeContext);
  const items = useInventoryStore(s => s.items);
  const removeItem = useInventoryStore(s => s.removeItem);
  return practice ? { items: NO_ITEMS, removeItem: noop } : { items, removeItem };
}
