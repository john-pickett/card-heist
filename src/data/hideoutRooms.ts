import { HideoutRoom, HideoutRoomId } from '../types/hideout';

export const HIDEOUT_ROOMS: HideoutRoom[] = [
  {
    id: 'workshop',
    name: 'The Workshop',
    flavor: 'A bench, a vise and a fence who knows your order before you do.',
    notorietyLevel: 3,
    tiers: [
      { name: 'Bench', effect: 'Buy any perk the Notary offers in a 5-pack for the price of 4.', cost: __DEV__ ? 1 : 5_000 },
      { name: 'Supplier', effect: 'After every heist, one free perk that works in a game you can play.', cost: __DEV__ ? 1 : 15_000 },
      { name: 'Salvage', effect: 'Each perk used in a won heist has a 1 in 4 chance to come back.', cost: __DEV__ ? 1 : 50_000 },
    ],
  },
  {
    id: 'bunk-room',
    name: 'The Bunk Room',
    flavor: 'Real beds. A crew that sleeps is a crew that shows up.',
    notorietyLevel: 8,
    tiers: [
      { name: 'Cots', effect: 'Crew rest 1 heist after a streak instead of 2.', cost: __DEV__ ? 1 : 6_000 },
      { name: 'Rotation', effect: 'Crew can work 3 heists in a row before resting.', cost: __DEV__ ? 1 : 20_000 },
      { name: 'Third Bunk', effect: 'Take 3 crew on a job instead of 2.', cost: __DEV__ ? 1 : 150_000 },
    ],
  },
  {
    id: 'planning-room',
    name: 'The Planning Room',
    flavor: 'Maps on the wall, string between the pins, and a phone that rings at odd hours.',
    notorietyLevel: 4,
    tiers: [
      { name: 'Casing Reports', effect: "Hear about a tip one heist before it goes live.", cost: __DEV__ ? 1 : 5_000 },
      { name: 'Blueprints', effect: "See Act 2's setup before you gear up.", cost: __DEV__ ? 1 : 20_000 },
      { name: 'Inside Contact', effect: "Once per heist, throw back Act 1's opening deal for a fresh one.", cost: __DEV__ ? 1 : 50_000 },
    ],
  },
  {
    id: 'armory',
    name: 'The Armory',
    flavor: 'A locked cage of tools nobody signs out, made for the hands that use them.',
    notorietyLevel: 8,
    tiers: [
      { name: 'The Cage', effect: 'Buy gear for the crew you have hired.', cost: __DEV__ ? 1 : 10_000 },
    ],
  },
];

export const HIDEOUT_ROOM_IDS: HideoutRoomId[] = HIDEOUT_ROOMS.map(r => r.id);

export function getHideoutRoom(id: HideoutRoomId): HideoutRoom {
  return HIDEOUT_ROOMS.find(r => r.id === id)!;
}
