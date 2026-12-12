import { useMemo, useRef } from 'react';
import { EMPTY_HAND_SLOTS, HandSlots, assignHandSlots, handSlotRows } from '../utils/handSlots';

export function useHandSlots<T extends { instanceId: string }>(hand: T[], rowSize: number, minSlots = 0): (T | null)[][] {
  const slotsRef = useRef<HandSlots>(EMPTY_HAND_SLOTS);
  return useMemo(() => {
    slotsRef.current = assignHandSlots(slotsRef.current, hand.map(c => c.instanceId), rowSize, minSlots);
    return handSlotRows(slotsRef.current.slots, new Map(hand.map(c => [c.instanceId, c])), rowSize);
  }, [hand, rowSize, minSlots]);
}
