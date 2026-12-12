export interface HandSlots {
  slots: (string | null)[];
  home: Record<string, number>;
}

export const EMPTY_HAND_SLOTS: HandSlots = { slots: [], home: {} };

// Cards keep their slot while in hand; a card that leaves leaves a gap. A card
// coming back takes its old slot if free, a new card takes the first gap. A hand
// with no card seen before is a new deal and starts over. Trailing rows that empty
// out are dropped, so the hand only shrinks a whole row at a time.
export function assignHandSlots(prev: HandSlots, ids: string[], rowSize: number, minSlots = 0): HandSlots {
  const isNewDeal = ids.length > 0 && ids.every(id => prev.home[id] === undefined);
  const base = isNewDeal ? EMPTY_HAND_SLOTS : prev;
  const present = new Set(ids);
  const slots = base.slots.map(id => (id !== null && present.has(id) ? id : null));
  const home = { ...base.home };
  const placed = new Set(slots.filter((id): id is string => id !== null));

  const incoming = ids.filter(id => !placed.has(id));
  const unplaced: string[] = [];
  for (const id of incoming) {
    const slot = home[id];
    if (slot !== undefined && slot < slots.length && slots[slot] === null) slots[slot] = id;
    else unplaced.push(id);
  }
  for (const id of unplaced) {
    const gap = slots.indexOf(null);
    const slot = gap === -1 ? slots.length : gap;
    slots[slot] = id;
    home[id] = slot;
  }

  while (slots.length > minSlots) {
    const lastRowStart = Math.floor((slots.length - 1) / rowSize) * rowSize;
    if (slots.slice(lastRowStart).some(id => id !== null)) break;
    slots.length = lastRowStart;
  }
  while (slots.length < minSlots) slots.push(null);
  return { slots, home };
}

export function handSlotRows<T>(slots: HandSlots['slots'], byId: Map<string, T>, rowSize: number): (T | null)[][] {
  const rows: (T | null)[][] = [];
  for (let i = 0; i < slots.length; i += rowSize) {
    const row = slots.slice(i, i + rowSize).map(id => (id === null ? null : byId.get(id) ?? null));
    while (row.length < rowSize) row.push(null);
    rows.push(row);
  }
  return rows;
}
