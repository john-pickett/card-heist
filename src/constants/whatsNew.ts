import { getLocation } from '../data/locations';
import { BLACK_MARKET_LEVEL } from '../data/marketItems';
import { CREW_HIRE_LEVEL, HIDEOUT_LEVEL, hideoutPrice } from '../utils/crewRules';
import { BUYOUT_OBOL_COST, RETRY_OBOL_COST } from '../utils/secondChance';

const jewelers = getLocation('jewelry');
const casino = getLocation('casino');

export interface WhatsNewItem {
  heading: string;
  text: string;
}

// Shown once to every player with heists from before this release; a fresh install skips it
export const WHATS_NEW: { version: string; title: string; subtitle: string; items: WhatsNewItem[] } = {
  version: '1.3',
  title: "WHAT'S NEW",
  subtitle: 'Card Heist 1.3',
  items: [
    {
      heading: casino.name,
      text: `Vivian Crane's casino is open to you from Notoriety Level ${casino.notorietyLevel}, with three new games: build poker hands in The Disguise, call high or low at the Tumblers and outplay the police in The Chase. The Notary only sends crews with a Hideout (${hideoutPrice().toLocaleString()} gold), so get yours first.`,
    },
    {
      heading: 'New Crew',
      text: 'Velvet, Whisper and Wheels work the casino. Hire them on the Crew tab once the casino is open to you.',
    },
    {
      heading: 'Hideout Rooms',
      text: 'Build out the Workshop, the Planning Room, the Bunk Room and the Armory. They bring free perks, a look at the job ahead, better rested crew and gear made for each of them.',
    },
    {
      heading: 'The Trophy Room',
      text: 'A shelf for your best scores, a keepsake from each target and new card backs. Find it in the Hideout.',
    },
  ],
};

// The 1.1 release, for players who come straight from before it
export const WHATS_NEW_1_1: WhatsNewItem[] = [
  {
    heading: jewelers.name,
    text: `A new target opens at Notoriety Level ${jewelers.notorietyLevel}, with three new games: a memory match in the Showroom, video poker at the Jewel Cases and a Crazy Eights race across the rooftops. The fee is steeper, and so is the haul.`,
  },
  {
    heading: 'The Notoriety Ladder',
    text: `Every heist now earns Notoriety. New levels open the Hideout (L${HIDEOUT_LEVEL}), the Notary's offers (L${BLACK_MARKET_LEVEL}), the Jewelers (L${jewelers.notorietyLevel}) and crew hiring (L${CREW_HIRE_LEVEL}). The jobs you've already pulled start you at Level ${HIDEOUT_LEVEL}.`,
  },
  {
    heading: 'Obols',
    text: `Rare coins paid out for every Notoriety level. When the police catch you in the escape, spend ${RETRY_OBOL_COST} to slip the cuffs and run it again, or ${BUYOUT_OBOL_COST} to pay the ferryman and keep the whole haul.`,
  },
  {
    heading: 'The Market Is Gone',
    text: "Before each heist the Notary offers two perks picked for tonight's games. Every perk now works on its own, with no buttons to press, and the old tools have been retired.",
  },
  {
    heading: 'New Crew',
    text: `Crew are hired on their own Crew tab from Level ${CREW_HIRE_LEVEL}, after a letter from the Notary. Magpie, Morrow and Spider join from the Jewelers, and crew prices have been rebalanced. Anyone you've already hired stays with you.`,
  },
];

const CLOUD_SAVES: WhatsNewItem = {
  heading: 'Back Up Your Progress',
  text: 'Sign in from Settings (the gear at the top of the screen) and your gold, crew, Obols and Hideout follow you to a new phone.',
};

const OBOL_STORE: WhatsNewItem = {
  heading: 'More Obols',
  text: 'Running short when the cuffs go on? Buy more in the new Store tab. You still earn them with every Notoriety level.',
};

// Cloud saves and the Obol store are news only in a build that has their keys
export function whatsNewItems(missedLastRelease: boolean, has: { cloudSaves: boolean; obolStore: boolean }): WhatsNewItem[] {
  return [
    ...WHATS_NEW.items,
    ...(has.cloudSaves ? [CLOUD_SAVES] : []),
    ...(has.obolStore ? [OBOL_STORE] : []),
    ...(missedLastRelease ? WHATS_NEW_1_1 : []),
  ];
}
