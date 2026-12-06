import { LocationId } from '../types/location';

export interface LocationStory {
  chapter: string;
  lead: string;
  paragraphs: string[];
}

// The Bank's chapter is the Calling Card, shown after the first escape
export const LOCATION_STORIES: Partial<Record<LocationId, LocationStory>> = {
  jewelry: {
    chapter: 'Chapter Two',
    lead: 'The Notary sends a contract.',
    paragraphs: [
      'A courier hands you an envelope and leaves before you can tip him. Inside: a floor plan of Ashgrove Fine Jewelers, a back-room safe circled in red, and one line in clean black ink.',
      '"Ashgrove fences for people who think they can sit at our table. Take the stones. Leave the glass. — N."',
      'Old money, older alarms. The cases are wired, the safe is real, and the street outside is all rooftops.',
    ],
  },
  casino: {
    chapter: 'Chapter Three',
    lead: 'Vivian Crane wants a seat.',
    paragraphs: [
      "The Golden Meridian never closes, and its owner never loses. Vivian Crane has spent ten years buying her way toward the Exchange, and she keeps the Notary's debts in her cage vault as leverage.",
      'The Exchange wants those debts gone. You need a face that belongs on the floor, a steady hand at the cage, and a getaway that counts every card.',
      "In this house, the dealer is watching. Watch back.",
    ],
  },
  museum: {
    chapter: 'Chapter Four',
    lead: 'A painting that hides a door.',
    paragraphs: [
      'In a back gallery of the Halloway hangs a forgotten oil, The Ferryman at Dusk. The Notary wants it. So does everyone who knows what is painted under the varnish.',
      'Lacey Voss built the museum\'s laser grids. She says she remembers where the gaps are. She also says the code vault under the east wing was never on her plans, but an old professor who takes his tea in the museum café has been studying it for years.',
      'The way out is the old storm drains. The Rat King knows every tunnel down there. Bring a light.',
    ],
  },
  mint: {
    chapter: 'Chapter Five',
    lead: 'Nobody sent you.',
    paragraphs: [
      'The painting showed you the way in. The Mint is where the Exchange strikes its Obols: iron, gold leaf, and every favor ever owed in this city.',
      'There is no contract this time. No courier. Just a door that should not exist and a crew that has stopped asking permission.',
      'Every job here is different. Every way out is guarded. Make the Ledger remember your name.',
    ],
  },
};
