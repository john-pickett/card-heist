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
}

export interface TumblersActions {
  initGame: () => void;
  callSafe: (safeId: number, call: TumblerCall) => void;
  bankSafe: (safeId: number) => void;
}
