// Bank games keep their original act keys; every other game is keyed by its variant
export type TutorialAct =
  | 'act1'
  | 'act2'
  | 'act3'
  | 'showroom'
  | 'jewel-cases'
  | 'rooftop-run'
  | 'disguise'
  | 'tumblers'
  | 'the-chase'
  | 'tripwires'
  | 'combination'
  | 'sewer-tunnels';
export type TutorialSeen = Record<TutorialAct, boolean>;

export const TUTORIALS_STORAGE_KEY = 'solitaire:tutorials-seen-v1';
export const DEFAULT_TUTORIALS: TutorialSeen = {
  act1: false,
  act2: false,
  act3: false,
  showroom: false,
  'jewel-cases': false,
  'rooftop-run': false,
  disguise: false,
  tumblers: false,
  'the-chase': false,
  tripwires: false,
  combination: false,
  'sewer-tunnels': false,
};
