import { Act1VariantId, Act2VariantId, Act3VariantId } from '../types/location';

type BuiltCopy<T extends string> = Partial<Record<T, string>>;

// "What comes next" lines on the bridge screens
export const ACT2_PREVIEW: BuiltCopy<Act2VariantId> = {
  'crack-the-vaults': 'Act 2: Draw and assign cards across three vaults. Match each target exactly to maximize your payout.',
  'jewel-cases': 'Act 2: Work three display cases like a poker hand. Hold what shines, draw once, and pocket the best sets.',
  tumblers: 'Act 2: Crack three safes by calling the next card higher or lower. Bank a bag before a wrong call jams the dial.',
};

export const ACT3_PREVIEW: BuiltCopy<Act3VariantId> = {
  escape: 'Act 3: Escape with your combined gold. Pick your route and survive the fallout to keep the haul.',
  'rooftop-run': 'Act 3: Race the police across the rooftops. Match the pile to move, and use your eights wisely.',
  'the-chase': 'Act 3: Outdrive the police one trick at a time. The route changes every three tricks, so count what they have left.',
};

export const ACT1_ARRIVAL: BuiltCopy<Act1VariantId> = {
  'sneak-in': 'You are inside the bank.',
  showroom: 'The showroom is yours.',
  disguise: 'The guard waves you onto the floor.',
};

export const ACT2_DEPARTURE: BuiltCopy<Act2VariantId> = {
  'crack-the-vaults': 'The vaults are open.',
  'jewel-cases': 'The cases are empty.',
  tumblers: 'The cage is open.',
};
