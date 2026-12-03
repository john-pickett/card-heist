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
  | 'spider';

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
  // Specialists only work at their location and are hired once it is scouted
  locationId?: LocationId;
}
