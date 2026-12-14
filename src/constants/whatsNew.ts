import { getLocation } from '../data/locations';
import { BLACK_MARKET_LEVEL } from '../data/marketItems';
import { CREW_HIRE_LEVEL, HIDEOUT_LEVEL } from '../utils/crewRules';
import { BUYOUT_OBOL_COST, RETRY_OBOL_COST } from '../utils/secondChance';

const jewelers = getLocation('jewelry');

// Shown once to players who had heists recorded before this release
export const WHATS_NEW = {
  version: '1.1',
  title: "WHAT'S NEW",
  subtitle: 'Card Heist 1.1',
  items: [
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
  ],
};
