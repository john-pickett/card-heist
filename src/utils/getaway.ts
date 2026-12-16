import { CHASE_TRICKS_TO_CATCH } from '../constants/casinoBalance';
import { GetawayMood } from '../types/celebration';
import { ChaseRecord, EscapeRecord, RooftopRecord } from '../types/history';
import { isCleanEscape } from './notoriety';

export type GetawayResult =
  | (Pick<EscapeRecord, 'variant' | 'alertMoves'> & { escapeGap: number | null })
  | (Pick<RooftopRecord, 'variant' | 'alertMoves'> & { escapeGap: number | null })
  | Pick<ChaseRecord, 'variant' | 'policeTricks'>;

// A close call beats a clean one: it means one more police move would have ended the run
export function getawayMood(result: GetawayResult): GetawayMood {
  const oneMoveAway = result.variant === 'the-chase'
    ? result.policeTricks === CHASE_TRICKS_TO_CATCH - 1
    : result.escapeGap === 1;
  if (oneMoveAway) return 'whisker';
  return isCleanEscape(result) ? 'clean' : 'usual';
}
