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
}

export type StethoscopeHint = 'high' | 'low';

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
  // A card turned up by Burn the Evidence, until the next call
  burned: TumblerCard | null;
  calls: number;
  rightCalls: number;
  // Feather Touch or Deadlock: ties neither click nor jam
  tiesPush: boolean;
  featherTouchActive: boolean;
  deepPocketsActive: boolean;
  deadlockActive: boolean;
  // Whisper forgives the first failed call
  whisperLeft: boolean;
  // Whisper's Second Ear: forgiveness comes back after each cracked safe
  secondEarActive: boolean;
  // Stethoscope: whether the next card is high or low, until it is called
  hint: StethoscopeHint | null;
}

export interface TumblersActions {
  initGame: (activeCrewIds?: string[], selectedPerkIds?: string[]) => void;
  callSafe: (safeId: number, call: TumblerCall) => void;
  bankSafe: (safeId: number) => void;
  activateStethoscope: () => boolean;
  unjamSafe: (safeId: number) => boolean;
  burnCard: () => boolean;
}
