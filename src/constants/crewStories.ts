import { CrewMemberId } from '../types/crew';

export interface CrewStory {
  introducedBy: string;
  lead: string;
  paragraphs: string[];
}

// Specialists are met in their location's story, so only regular crew have one
export const CREW_STORIES: Partial<Record<CrewMemberId, CrewStory>> = {
  bishop: {
    introducedBy: 'The Notary',
    lead: 'A chess piece on the kitchen table.',
    paragraphs: [
      'Nobody let him in. The door was locked when you left and locked when you came back, and a man in a grey coat is sitting at your table with a single ivory bishop standing in front of him.',
      '"The Notary says you leave money in the vaults," he says. "Sloppy. One clean crack is worth more than four greedy ones. I can show you which one."',
      'He leaves a number on the back of a Vienna tram ticket. The bishop stays on the table.',
    ],
  },
  tico: {
    introducedBy: 'The Notary',
    lead: 'A courier who never knocks twice.',
    paragraphs: [
      'The envelope from N. arrives the usual way, except this time the courier stays. She is leaning on the doorframe, helmet under one arm, already checking her watch.',
      '"I deliver for the Notary when the job matters," Tico says. "Lately your jobs matter. You spend too long getting in. I can fix that, and I can make the getting-in pay."',
      'She is gone before you can ask her last name. Nobody asks twice.',
    ],
  },
  knuckles: {
    introducedBy: 'Tico',
    lead: '"Tico knows a guy."',
    paragraphs: [
      'The guy is sixty, has hands like cinder blocks, and is eating soup in the back of a hardware store that has not sold a hammer in years.',
      '"Twenty years I put vault doors into banks," Knuckles says. "Then the bank stopped paying me and started paying a machine. So now I take them back out."',
      '"I read a lock before you touch it. Bring me in early and you will know what you are looking at before the clock starts."',
    ],
  },
  jinx: {
    introducedBy: 'Bishop',
    lead: 'Bishop played her once. He lost.',
    paragraphs: [
      'A holding cell in Vienna, a borrowed chessboard, and a woman who swore she had never played before. Bishop still talks about it.',
      'Jinx has been arrested eleven times and convicted none. She listens to your last escape without a word, then laughs. "You panic at the end. Everybody panics at the end. The trick is to make sure the end still pays."',
      '"Take me along," she says. "If they catch you, you will not walk out empty-handed. I never do."',
    ],
  },
  deadlock: {
    introducedBy: 'Knuckles',
    lead: 'The man who wrote the book on locks. Someone else published it.',
    paragraphs: [
      'Knuckles installed the vault Danny broke for a thesis. "Kid opened it on paper," he says. "On paper. I put that door in myself."',
      'Deadlock Danny lives above a laundromat and keeps a stolen patent framed on the wall. "They took my research," Danny says. "Fine. I still have the math. Locks give more than they should, if you know where to stand."',
      'With Danny on the crew, close counts. And clean counts triple.',
    ],
  },
  fingers: {
    introducedBy: 'Jinx',
    lead: 'Jinx owes him one. Or he owes her. Nobody remembers.',
    paragraphs: [
      'Fingers McGee is banned from three casinos and grinning about all of them. He shuffles a deck while Jinx explains your problem: the escape is where you lose.',
      '"Never been caught," Fingers says. "Not once. Do not ask me how. I do not know how."',
      'Jinx rolls her eyes. "He is not lying. That is the annoying part."',
    ],
  },
};
