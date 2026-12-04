import { MarketItemDefinition, MarketTierId } from '../types/market';


// Notoriety levels that open the market and its premium stock
export const BLACK_MARKET_LEVEL = 3;
export const MARKET_TIER_LEVELS: Record<MarketTierId, number> = { tier1: 3, tier2: 5 };
export const MARKET_TIER_IDS: MarketTierId[] = ['tier1', 'tier2'];

export const MARKET_ITEMS: MarketItemDefinition[] = [
  {
    id: 'inside-tip',
    act: 'Act One',
    icon: '🕵️',
    title: 'Inside Tip',
    flavor: 'A leak from someone on the inside.',
    effect: 'Reveal one card from an area.',
    cost: 250,
    type: 'tool',
    variants: ['sneak-in']
  },
  {
    id: 'false-alarm',
    act: 'Act One',
    icon: '🚨',
    title: 'False Alarm',
    flavor: 'Authorities ignore the initial report.',
    effect: 'Extend timer by one minute.',
    cost: 300,
    type: 'tool',
    variants: ['sneak-in', 'showroom', 'disguise']
  },
  {
    id: 'inside-switch',
    act: 'Act Two',
    icon: '🧰',
    title: 'Inside Switch',
    flavor: 'Slide the cash to a better lockbox.',
    effect: 'Move card from one vault to another.',
    cost: 350,
    type: 'tool',
    variants: ['crack-the-vaults']
  },
  {
    id: 'burn-evidence',
    act: 'Act Two',
    icon: '🔥',
    title: 'Burn the Evidence',
    flavor: 'Card? What card?',
    effect: 'Discard one card (drawn now or already played). At Tumblers, turn up the next card without a call.',
    cost: 50,
    type: 'tool',
    variants: ['crack-the-vaults', 'tumblers']
  },
  {
    id: 'false-trail',
    act: 'Act Three',
    icon: '🧭',
    title: 'False Trail',
    flavor: 'Can this be right?',
    effect: 'Move police back one step. In The Chase, take back one police trick.',
    cost: 100,
    type: 'tool',
    variants: ['escape', 'rooftop-run', 'the-chase']
  },
  // Premium tier 1
  {
    id: 'time-freeze',
    act: 'Act One',
    icon: '🧊',
    title: 'Time Freeze',
    flavor: 'Time pauses as you focus on the task.',
    effect: 'Pause the timer for 15 seconds.',
    cost: 250,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['sneak-in', 'showroom', 'disguise']
  },
  {
    id: 'peek-blueprint',
    act: 'Act One',
    icon: '🗺️',
    title: 'Peek the Blueprint',
    flavor: 'You get a quick glance at the security layout.',
    effect: 'Reveal both cards from an area.',
    cost: 300,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['sneak-in']
  },
  {
    id: 'double-agent',
    act: 'Act Two',
    icon: '🎭',
    title: 'Double Agent',
    flavor: 'The ace plays both sides.',
    effect: 'Toggle the value of an Ace between 1 and 11.',
    cost: 100,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['crack-the-vaults']
  },
  {
    id: 'fuzzy-math',
    act: 'Act Two',
    icon: '🧮',
    title: 'Fuzzy Math',
    flavor: "The accountant's flexible with the numbers.",
    effect: 'Landing up to 3 over the target still counts as exact (e.g. 18 accepts 18–21).',
    cost: 100,
    premiumTierId: 'tier1',
    type: 'perk',
    variants: ['crack-the-vaults']
  },
  {
    id: 'smoke-bomb',
    act: 'Act Three',
    icon: '💨',
    title: 'Smoke Bomb',
    flavor: "Where'd they go?",
    effect: 'Make police skip their next turn (does not apply to alert level move). In The Chase, the next trick they win does not count.',
    cost: 100,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['escape', 'rooftop-run', 'the-chase']
  },
  // Premium tier 2
  {
    id: 'quick-fingers',
    act: 'Act One',
    icon: '🖐️',
    title: 'Quick Fingers',
    flavor: 'Your skill with the tools feels effortless.',
    effect: 'Instantly lock in one correct area without playing cards.',
    cost: 350,
    premiumTierId: 'tier2',
    type: 'tool',
    variants: ['sneak-in']
  },
  {
    id: 'bonus-cut',
    act: 'Act One',
    icon: '💰',
    title: 'Bonus Cut',
    flavor: 'You negotiated better terms.',
    effect: '2x your reward for Act One.',
    cost: 150,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['sneak-in', 'showroom', 'disguise']
  },
  {
    id: 'offshore-account',
    act: 'Act Two',
    icon: '🏝️',
    title: 'Offshore Account',
    flavor: "Nobody checks the fourth drawer.",
    effect: 'Open a new, fourth vault with a target and value of 42.',
    cost: 150,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['crack-the-vaults']
  },
  {
    id: 'all-in',
    act: 'Act Two',
    icon: '🎰',
    title: 'All In',
    flavor: 'Go big or go home.',
    effect: 'Double the target for all vaults. The Offshore Account vault rises to 63.',
    cost: 200,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['crack-the-vaults']
  },
  {
    id: 'ex-machina',
    act: 'Act Three',
    icon: '🪄',
    title: 'Ex Machina',
    flavor: 'A little extra help.',
    effect: 'Jump forward one step towards the exit. In The Chase, win a free trick.',
    cost: 150,
    premiumTierId: 'tier2',
    type: 'tool',
    variants: ['escape', 'rooftop-run', 'the-chase']
  },
  // Jewelry Store
  {
    id: 'penlight',
    act: 'Act One',
    icon: '🔦',
    title: 'Penlight',
    flavor: 'A quick sweep across the display trays.',
    effect: 'Flash every unmatched Showroom card for a moment.',
    cost: 150,
    type: 'tool',
    variants: ['showroom']
  },
  {
    id: 'loupe',
    act: 'Act Two',
    icon: '🔍',
    title: 'Loupe',
    flavor: 'A jeweler sees what is coming.',
    effect: 'See the next five cards before you draw at the Jewel Cases.',
    cost: 300,
    type: 'tool',
    variants: ['jewel-cases']
  },
  {
    id: 'wild-card',
    act: 'Act Three',
    icon: '🎴',
    title: 'Wild Card',
    flavor: 'Always keep an eight up your sleeve.',
    effect: 'Add a wild 8 to your Rooftop Run hand.',
    cost: 400,
    type: 'tool',
    variants: ['rooftop-run']
  },
  {
    id: 'fire-escape',
    act: 'Act Three',
    icon: '🪜',
    title: 'Fire Escape',
    flavor: 'Duck out of sight for a beat.',
    effect: 'On the Rooftop Run, draw until you can play, without raising the alert.',
    cost: 300,
    type: 'tool',
    variants: ['rooftop-run']
  },
  {
    id: 'soft-gloves',
    act: 'Act One',
    icon: '🧤',
    title: 'Soft Gloves',
    flavor: 'Not a fingerprint, not a sound.',
    effect: 'Your first three Showroom mismatches do not raise the alarm.',
    cost: 200,
    premiumTierId: 'tier1',
    type: 'perk',
    variants: ['showroom']
  },
  {
    id: 'second-draw',
    act: 'Act Two',
    icon: '🔁',
    title: 'Second Draw',
    flavor: 'Swap the paste back before anyone looks.',
    effect: 'Every Jewel Case gets two draws instead of one.',
    cost: 350,
    premiumTierId: 'tier1',
    type: 'perk',
    variants: ['jewel-cases']
  },
  {
    id: 'banana-peel',
    act: 'Act Three',
    icon: '🍌',
    title: 'Banana Peel',
    flavor: 'The oldest trick on any rooftop.',
    effect: 'The police slide back a roof and lose their next turn.',
    cost: 400,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['rooftop-run']
  },
  {
    id: 'paste-swap',
    act: 'Act Two',
    icon: '💎',
    title: 'Paste Swap',
    flavor: 'Nobody can tell the fakes from the real thing.',
    effect: 'Deuces are wild in every Jewel Case.',
    cost: 650,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['jewel-cases']
  },
  {
    id: 'parkour',
    act: 'Act Three',
    icon: '🤸',
    title: 'Parkour',
    flavor: 'Two rooftops in one leap.',
    effect: 'On the Rooftop Run, play a pair of the same rank at once to move two steps.',
    cost: 300,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['rooftop-run']
  },
  // Casino
  {
    id: 'second-look',
    act: 'Act One',
    icon: '🔄',
    title: 'Second Look',
    flavor: 'Wrong face for this badge. Try another.',
    effect: 'In The Disguise, throw back the dealt card and take the next one.',
    cost: 250,
    type: 'tool',
    variants: ['disguise']
  },
  {
    id: 'stethoscope',
    act: 'Act Two',
    icon: '🩺',
    title: 'Stethoscope',
    flavor: 'Listen before you turn the dial.',
    effect: 'At Tumblers, learn whether the next card is high (8–K) or low (A–7).',
    cost: 250,
    type: 'tool',
    variants: ['tumblers']
  },
  {
    id: 'spare-pick',
    act: 'Act Two',
    icon: '🪛',
    title: 'Spare Pick',
    flavor: 'Always bring two.',
    effect: 'Un-jam a Tumblers safe. Its lost bag stays lost; it starts again from the first tumbler.',
    cost: 350,
    type: 'tool',
    variants: ['tumblers']
  },
  {
    id: 'police-scanner',
    act: 'Act Three',
    icon: '📻',
    title: 'Police Scanner',
    flavor: 'Every unit, every channel.',
    effect: 'In The Chase, reveal three cards in the police hand.',
    cost: 300,
    type: 'tool',
    variants: ['the-chase']
  },
  {
    id: 'forged-papers',
    act: 'Act One',
    icon: '📇',
    title: 'Forged Papers',
    flavor: 'A little correction fluid goes a long way.',
    effect: 'In The Disguise, swap two cards already on the grid.',
    cost: 300,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['disguise']
  },
  {
    id: 'rehearsal',
    act: 'Act One',
    icon: '🎬',
    title: 'Rehearsal',
    flavor: 'You have walked this floor before.',
    effect: 'In The Disguise, see the next three cards in the deal.',
    cost: 300,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['disguise']
  },
  {
    id: 'feather-touch',
    act: 'Act Two',
    icon: '🪶',
    title: 'Feather Touch',
    flavor: 'The dial barely notices you.',
    effect: 'At Tumblers, a tie neither clicks nor jams the safe.',
    cost: 400,
    premiumTierId: 'tier1',
    type: 'perk',
    variants: ['tumblers']
  },
  {
    id: 'shortcut',
    act: 'Act Three',
    icon: '🛣️',
    title: 'Shortcut',
    flavor: 'You know a road they do not.',
    effect: 'In The Chase, choose the trump suit for the next stretch of the route.',
    cost: 400,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['the-chase']
  },
  {
    id: 'fake-plates',
    act: 'Act Three',
    icon: '🚗',
    title: 'Fake Plates',
    flavor: 'Wrong car, officer.',
    effect: 'In The Chase, replay a trick you just lost with a different card.',
    cost: 400,
    premiumTierId: 'tier1',
    type: 'tool',
    variants: ['the-chase']
  },
  {
    id: 'vip-lanyard',
    act: 'Act One',
    icon: '🪪',
    title: 'VIP Lanyard',
    flavor: 'Nobody questions the lanyard.',
    effect: 'In The Disguise, pick one row or column before the deal. It scores double.',
    cost: 450,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['disguise']
  },
  {
    id: 'deep-pockets',
    act: 'Act Two',
    icon: '💼',
    title: 'Deep Pockets',
    flavor: 'Room for one more stack.',
    effect: 'At Tumblers, a safe banked at 3 or more tumblers pays one step further up its ladder.',
    cost: 500,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['tumblers']
  },
  {
    id: 'nitro',
    act: 'Act Three',
    icon: '🏎️',
    title: 'Nitro',
    flavor: 'Hold on to something.',
    effect: 'In The Chase, a trick won with a trump counts as two.',
    cost: 500,
    premiumTierId: 'tier2',
    type: 'perk',
    variants: ['the-chase']
  },
];

export const MARKET_ACT_ORDER: MarketItemDefinition['act'][] = ['Act One', 'Act Two', 'Act Three'];
