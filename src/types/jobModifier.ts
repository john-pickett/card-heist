import { GameVariantId } from './market';

export type JobModifierId =
  | 'silent-alarm'
  | 'hair-trigger'
  | 'sharp-eyes'
  | 'short-fuse'
  | 'heavy-doors'
  | 'the-appraiser'
  | 'trimmed-deck'
  | 'short-budget'
  | 'double-patrol'
  | 'spotter'
  | 'roadblock'
  | 'flooded-tunnel';

export interface JobModifier {
  id: JobModifierId;
  variant: GameVariantId;
  name: string;
  effect: string;
}
