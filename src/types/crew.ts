import { GameVariantId } from './market';
import { ImageSourcePropType } from 'react-native';
import { LocationId } from './location';

export type CrewMemberId =
  | 'knuckles'
  | 'tico'
  | 'bishop'
  | 'deadlock'
  | 'fingers'
  | 'jinx'
  | 'magpie'
  | 'morrow'
  | 'spider'
  | 'velvet'
  | 'whisper'
  | 'wheels'
  | 'lacey'
  | 'professor'
  | 'rat-king';

export interface CrewMember {
  id: CrewMemberId;
  fullName: string;
  nickname: string;
  flavorText: string;
  bio: string;
  effect: string;
  summary: string;
  cost: number;
  // Missing until the portrait is drawn; CrewPortrait shows initials instead
  imageSource?: ImageSourcePropType;
  // Specialists only work at their location and are met once it is scouted
  locationId?: LocationId;
  // Specialists: the one game their ability works in; at the Mint they join only when it is rolled
  variant?: GameVariantId;
  // Notoriety level at which regular crew are met; specialists use their location's level
  notorietyLevel?: number;
}
