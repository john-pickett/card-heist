import { CrewMemberId } from '../types/crew';

export type CrewIntroducer = 'notary' | CrewMemberId;

export interface CrewStoryOpening {
  lead: string;
  paragraph: string;
}

export interface CrewStorySource {
  lead: string;
  // Follows the opening, so it must never say who made the introduction
  paragraphs: string[];
  // Openings for introducers who share a past with this member; everyone else uses CREW_VOUCHES
  histories?: Partial<Record<CrewIntroducer, CrewStoryOpening>>;
}

// How each introducer brings someone new in. Any new member can follow, so these never describe who it is
export const CREW_VOUCHES: Record<CrewIntroducer, string> = {
  notary: 'The envelope from N. is thinner than usual. One name, and one line in clean black ink: "Start with this one. Be polite."',
  knuckles: 'Knuckles does not recommend people. So when he puts down his spoon and says, "There is somebody you should meet," you get your coat.',
  tico: 'Tico hands you a folded note on her way past. "Not a delivery," she says. "A favor. Somebody good is looking for work."',
  bishop: 'Bishop moves a pawn on an empty board. "You are a piece short," he says. "I have taken the liberty of finding one."',
  deadlock: 'Danny has done the math on your crew, twice, on the back of a laundry ticket. "You are one person short," he says. "I know who."',
  fingers: 'Fingers cuts the deck, looks at the card and grins. "Today is the day you meet a friend of mine," he says. He will not show you the card.',
  jinx: '"I met somebody," Jinx says. "Never mind where. There were bars on the windows. The point is, you two should talk."',
  magpie: 'Magpie looks over your crew the way she looks over a tray of stones. "There is a gap in the setting," she says. "I know what goes there."',
  morrow: 'Morrow never gives anything away, so you ask him what the name will cost you. "Nothing," he says. "I like a matched set."',
  spider: 'Spider taps on the window. It is the fourth floor. "I found you somebody," he says through the glass. "Took the long way to tell you."',
  velvet: 'Velvet slides a name across the table, face down. "I never tell a player what is coming," she says. "Call this one a courtesy."',
  whisper: 'Whisper holds up a hand until the room is quiet. "I have been hearing one name a lot lately," she says. "All of it good."',
  wheels: '"Get in," Wheels says, and does not say where you are going until you are there. "Somebody I want you to meet. I will keep the engine running."',
  lacey: 'Lacey unrolls a drawing of your last job and circles an empty spot in red. "That is where you needed another person," she says. "I made a call."',
  professor: 'The Professor sends a postcard in cipher. It takes you an hour. It says: "You need help, as this hour has shown. I know just the person."',
  'rat-king': 'A knock comes from under the floor. The Rat King lifts the drain cover an inch. "Somebody wants to meet you," he says. "I said you were decent."',
};

// Everyone hireable in this release; the Museum's specialists have none yet
export const CREW_STORIES: Partial<Record<CrewMemberId, CrewStorySource>> = {
  bishop: {
    lead: 'A chess piece on the kitchen table.',
    paragraphs: [
      'Nobody let him in. The door was locked when you left and locked when you came back, and a man in a grey coat is sitting at your table with a single ivory bishop standing in front of him.',
      '"You leave money in the vaults," he says. "Sloppy. One clean crack is worth more than four greedy ones. I can show you which one."',
      'He leaves a number on the back of a Vienna tram ticket. The bishop stays on the table.',
    ],
    histories: {
      jinx: {
        lead: 'Jinx beat him at chess once. He still talks about it.',
        paragraph: 'A holding cell in Vienna, a borrowed chessboard, and a woman who swore she had never played before. "He was very polite about losing," Jinx says. "So I told him where you live."',
      },
    },
  },
  tico: {
    lead: 'A courier who never knocks twice.',
    paragraphs: [
      'Tico is leaning on your doorframe, helmet under one arm, already checking her watch.',
      '"I deliver when the job matters," she says. "Lately your jobs matter. You spend too long getting in. I can fix that, and I can make the getting-in pay."',
      'She is gone before you can ask her last name. Nobody asks twice.',
    ],
    histories: {
      notary: {
        lead: 'A courier who never knocks twice.',
        paragraph: 'The envelope from N. arrives the usual way, except this time it is empty, and the courier stays.',
      },
    },
  },
  knuckles: {
    lead: 'A man who knows his doors.',
    paragraphs: [
      'Knuckles is sixty, has hands like cinder blocks, and is eating soup in the back of a hardware store that has not sold a hammer in years.',
      '"Twenty years I put vault doors into banks," he says. "Then the bank stopped paying me and started paying a machine. So now I take them back out."',
      '"I read a lock before you touch it. Bring me in early and you will know what you are looking at before the clock starts."',
    ],
    histories: {
      tico: {
        lead: '"I know a guy."',
        paragraph: 'That is all Tico says. She gives you an address, no explanation, and is gone before you finish reading it.',
      },
      deadlock: {
        lead: 'Danny opened his door on paper.',
        paragraph: '"My whole thesis was about one vault," Danny says. "I finally met the man who installed it. He is still angry. You will like him."',
      },
    },
  },
  jinx: {
    lead: 'Very comfortable in handcuffs.',
    paragraphs: [
      'Jinx has been arrested eleven times and convicted none. She listens to your last escape without a word, then laughs. "You panic at the end. Everybody panics at the end. The trick is to make sure the end still pays."',
      '"Take me along," she says. "If they catch you, you will not walk out empty-handed. I never do."',
    ],
    histories: {
      bishop: {
        lead: 'Bishop played her once. He lost.',
        paragraph: 'A holding cell in Vienna, a borrowed chessboard, and a woman who swore she had never played before. Bishop still talks about it.',
      },
      fingers: {
        lead: 'Fingers owes her one. Or she owes him. Nobody remembers.',
        paragraph: '"Only person I know who gets caught on purpose," Fingers says. "Buy her a drink. Do not play her for it."',
      },
    },
  },
  deadlock: {
    lead: 'The man who wrote the book on locks. Someone else published it.',
    paragraphs: [
      'Deadlock Danny lives above a laundromat and keeps a stolen patent framed on the wall. "They took my research," Danny says. "Fine. I still have the math. Locks give more than they should, if you know where to stand."',
      'With Danny on the crew, close counts. And clean counts triple.',
    ],
    histories: {
      knuckles: {
        lead: 'The man who wrote the book on locks. Someone else published it.',
        paragraph: 'Knuckles installed the vault Danny broke for a thesis. "Kid opened it on paper," he says. "On paper. I put that door in myself."',
      },
    },
  },
  fingers: {
    lead: 'Some people are just lucky. It is suspicious.',
    paragraphs: [
      'Fingers McGee is banned from three casinos and grinning about all of them. He shuffles a deck while you explain your problem: the escape is where you lose.',
      '"Never been caught," Fingers says. "Not once. Do not ask me how. I do not know how."',
      'He deals you one card, face down, and leaves. It is the one you were thinking of.',
    ],
    histories: {
      jinx: {
        lead: 'Jinx owes him one. Or he owes her. Nobody remembers.',
        paragraph: '"He is going to tell you about his luck," Jinx says at the door, rolling her eyes. "He is not lying. That is the annoying part."',
      },
    },
  },
  magpie: {
    lead: 'She has already priced your watch.',
    paragraphs: [
      'Ines Varga is standing at the window of Ashgrove Fine Jewelers with her hands in her pockets, like anyone else on the street. She looks at the display for three seconds. Then she turns her back on it.',
      '"Second tray, left side, the sapphire is glass," she says. "The one beside it is not. Ask me about any of the others."',
      'You ask about eleven. She gets eleven. "Magpie," she says, and shakes your hand. You check for your watch afterwards. It is still there. She tells you not to be flattered.',
    ],
    histories: {
      morrow: {
        lead: 'Morrow has one appraiser he never argues with.',
        paragraph: '"I have bought from her for nine years," Morrow says. "She has never been wrong about a stone. It has cost me a fortune."',
      },
    },
  },
  morrow: {
    lead: 'The buyer is already waiting.',
    paragraphs: [
      'Fence Morrow takes his meetings in a tailor\'s fitting room, standing very straight while somebody pins his cuffs. There is a velvet tray on the chair beside him. He does not touch it. He has never touched one.',
      '"One earring is a problem," he says. "Two earrings are a gift. People pay for the gift."',
      '"Bring me things that match and I will pay you half again what they are worth. Bring me one of everything and I will still be polite about it."',
    ],
    histories: {
      magpie: {
        lead: 'Magpie finds the stones. Somebody has to sell them.',
        paragraph: '"He will tell you he never touches the merchandise," Magpie says. "It is true. I once watched him sign for a necklace with his elbow."',
      },
    },
  },
  spider: {
    lead: 'The meeting is on the roof. There are no stairs.',
    paragraphs: [
      'Spider Okafor is sitting on the edge of a water tower, eating an apple, with nine floors of nothing under his boots. He used to fall off buildings for the movies. The movies paid by the fall.',
      '"You run like the street is the only way home," he says. "Up here everything lines up, if you know what to look for. Find two ledges that match and you can skip the one between."',
      'He throws the apple core to the next roof and gets there before it lands. Then he waits, politely, to see how you plan to get down.',
    ],
    histories: {
      whisper: {
        lead: 'Whisper has a little brother.',
        paragraph: '"He learned to climb so he could keep watch for me," Whisper says. "He was supposed to stay on the first roof. He has never once stayed on the first roof."',
      },
    },
  },
  velvet: {
    lead: 'She deals you a card you did not ask for.',
    paragraphs: [
      'It is four in the morning and the bar across from the Golden Meridian is full of people who just lost. The only one smiling is Velvet, still in her dealer\'s waistcoat, laying out cards in front of an empty chair. Yours, apparently.',
      '"Nine years on that floor," she says. "They watch your hands. They watch your eyes. Nobody ever watches the shoe." She turns one over. "Queen next." It is. "Then something small and red." It is.',
      '"You want to walk in there looking like you belong," she says, and squares the deck without looking at it. "Good. I can tell you what is coming. You only have to keep a straight face."',
    ],
    histories: {
      fingers: {
        lead: 'The Meridian threw Fingers out. She was the one dealing.',
        paragraph: '"Best night of my life," Fingers says. "She knew every card before I got it and she still let me win four hands. Then she called security. Lovely woman."',
      },
    },
  },
  whisper: {
    lead: 'She asks you to stop breathing for a moment.',
    paragraphs: [
      'Whisper Okafor is lying on the floor of a bank that closed eleven years ago, one ear against a safe nobody ever managed to empty. She holds up a finger. You wait. Something inside the door goes tick.',
      '"There," she says. "Everybody thinks they are stubborn. They are not stubborn. They are shy." She turns the dial the width of a hair and the door swings open. There is a sandwich in it. It is hers.',
      '"You will hear one wrong. Everyone does, the first time," she says. "When it happens, do not move. I will talk it round."',
    ],
    histories: {
      spider: {
        lead: 'Spider has an older sister.',
        paragraph: '"I do the outside," Spider says. "She does the inside. I learned to climb because somebody had to keep watch, and she said I talked too much to stay in the room."',
      },
    },
  },
  wheels: {
    lead: 'He parks in a spot that was not there before.',
    paragraphs: [
      'Wheels Delgado drove a patrol car for six years. He tells you this while taking an alley you would not have walked down, at a speed you would rather not know, with a coffee balanced on the dashboard.',
      '"They all drive the same way," he says. "Same corners, same shortcuts, same mistakes. I know, because I taught half of them." He turns left without looking. Behind you, a siren goes right.',
      'He pulls up at your door. The coffee has not spilled. "I will tell you where the road goes next and what they have left to follow you with," he says. "You just play the cards."',
    ],
    histories: {
      tico: {
        lead: 'Tico has only ever lost one race.',
        paragraph: '"It was a tie," Tico says, checking her watch. "He had a car. I had a bicycle and a parcel. Ask him who delivered on time." It is the most you have ever heard her say about anyone.',
      },
    },
  },
};
