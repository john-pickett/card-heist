import { Card } from './card';

export interface TumblerCard {
  instanceId: string;
  card: Card;
}

export type TumblerCall = 'higher' | 'lower';

export type TumblerCallResult = 'right' | 'wrong' | 'tie';

export type SafeStatus = 'open' | 'banked' | 'cracked' | 'jammed';

export interface TumblerSafe {
  id: number;
  name: string;
  ladder: number[];
  clicks: number;
  status: SafeStatus;
}

export interface TumblerFlip {
  safeId: number;
  call: TumblerCall;
  card: TumblerCard;
  result: TumblerCallResult;
  // Whisper took the blame: a wrong call or tie that left the safe as it was
  saved: boolean;
  // Spare Pick caught the jam: the safe reopened from its first tumbler
  picked: boolean;
}

export type TumblersPhase = 'calling' | 'done';

export interface TumblersState {
  phase: TumblersPhase;
  deck: TumblerCard[];
  // The one face-up card every call is made against
  current: TumblerCard | null;
  safes: TumblerSafe[];
  // Every card turned face up so far, the first one included
  seen: TumblerCard[];
  lastFlip: TumblerFlip | null;
  calls: number;
  rightCalls: number;
  // Feather Touch or Deadlock: ties neither click nor jam
  tiesPush: boolean;
  featherTouchActive: boolean;
  sparePickActive: boolean;
  // Spare Pick hasn't caught a jam yet
  sparePickReady: boolean;
  deadlockActive: boolean;
  // Whisper forgives the first failed call
  whisperLeft: boolean;
  // Whisper's Second Ear: forgiveness comes back after each cracked safe
  secondEarActive: boolean;
}

export interface TumblersActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  callSafe: (safeId: number, call: TumblerCall) => void;
  bankSafe: (safeId: number) => void;
}
