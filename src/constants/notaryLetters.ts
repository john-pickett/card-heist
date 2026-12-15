export interface NotaryLetter {
  title: string;
  subtitle: string;
  lead: string;
  paragraphs: string[];
}

// The Notary's letter at CREW_HIRE_LEVEL: crew can be hired from the Crew tab
export const CREW_LETTER: NotaryLetter = {
  title: 'THE CREW',
  subtitle: 'A Letter from the Notary',
  lead: 'A courier finds you at the bar.',
  paragraphs: [
    'The envelope is heavy cream paper, sealed in black wax. Inside is a list of names, each with a price written beside it in clean black ink, and a short note folded around it.',
    '"You\'ve worked alone long enough for people to notice. Some of them want in: a safecracker who never guesses, a runner who knows every alley, hands that make the cards behave. They don\'t work for free, and they don\'t work for nobodies. You\'re not a nobody any more."',
    '"Pay what they ask and they\'re yours. Two to a job, and let them rest between. Others will come looking once you work bigger rooms. — N."',
  ],
};

// The first target that needs the Hideout is scouted, and the player doesn't own one
export const HIDEOUT_LETTER: NotaryLetter = {
  title: 'A BIGGER ROOM',
  subtitle: 'A Letter from the Notary',
  lead: 'No courier this time. The envelope is already in your coat.',
  paragraphs: [
    'Inside is a matchbook from the Golden Meridian, the casino with the lights you can see from the bridge. Someone has drawn the floor on the inside of the cover, very small, in clean black ink.',
    '"You are ready for this one. Your parked car is not. A job this size has plans to pin up, people to hide and money to count twice, and I do not send anyone into a room like that without a room of their own."',
    '"The key to the print shop is still on my desk. Buy it, and the Meridian is yours to try. — N."',
  ],
};
