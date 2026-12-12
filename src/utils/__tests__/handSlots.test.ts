import { EMPTY_HAND_SLOTS, assignHandSlots, handSlotRows } from '../handSlots';

describe('assignHandSlots', () => {
  test('deals cards into slots in order', () => {
    const s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c'], 5);
    expect(s.slots).toEqual(['a', 'b', 'c']);
  });

  test('pads to the minimum slot count', () => {
    const s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b'], 5, 4);
    expect(s.slots).toEqual(['a', 'b', null, null]);
  });

  test('a played card leaves a gap and the rest stay put', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c', 'd'], 5);
    s = assignHandSlots(s, ['a', 'c', 'd'], 5);
    expect(s.slots).toEqual(['a', null, 'c', 'd']);
  });

  test('a returning card goes back to its own slot', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c', 'd'], 5);
    s = assignHandSlots(s, ['c', 'd'], 5);
    s = assignHandSlots(s, ['c', 'd', 'b'], 5);
    expect(s.slots).toEqual([null, 'b', 'c', 'd']);
  });

  test('a card returns to its slot after the hand was emptied', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c'], 5, 5);
    s = assignHandSlots(s, [], 5, 5);
    s = assignHandSlots(s, ['c'], 5, 5);
    expect(s.slots).toEqual([null, null, 'c', null, null]);
  });

  test('a new card fills the first gap', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c'], 5);
    s = assignHandSlots(s, ['a', 'c'], 5);
    s = assignHandSlots(s, ['a', 'c', 'x'], 5);
    expect(s.slots).toEqual(['a', 'x', 'c']);
  });

  test('new cards past a full row start a new row', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c'], 3);
    s = assignHandSlots(s, ['a', 'b', 'c', 'd'], 3);
    expect(handSlotRows(s.slots, new Map([['a', 1], ['b', 2], ['c', 3], ['d', 4]]), 3)).toEqual([[1, 2, 3], [4, null, null]]);
  });

  test('drops a trailing row only once it is empty', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c', 'd', 'e'], 3);
    s = assignHandSlots(s, ['a', 'b', 'c', 'd'], 3);
    expect(s.slots).toEqual(['a', 'b', 'c', 'd', null]);
    s = assignHandSlots(s, ['a', 'c'], 3);
    expect(s.slots).toEqual(['a', null, 'c']);
  });

  test('a hand of all unseen cards is a new deal', () => {
    let s = assignHandSlots(EMPTY_HAND_SLOTS, ['a', 'b', 'c'], 5);
    s = assignHandSlots(s, ['a', 'c'], 5);
    s = assignHandSlots(s, ['x', 'y'], 5);
    expect(s.slots).toEqual(['x', 'y']);
    expect(s.home.a).toBeUndefined();
  });
});
