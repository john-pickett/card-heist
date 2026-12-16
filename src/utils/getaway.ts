import { CHASE_TRICKS_TO_CATCH } from '../constants/casinoBalance';
import { GetawayMood } from '../types/celebration';
import { ChaseRecord, EscapeRecord, RooftopRecord, SewerTunnelsRecord } from '../types/history';
import { isCleanEscape } from './notoriety';

export type GetawayResult =
  | (Pick<EscapeRecord, 'variant' | 'alertMoves'> & { escapeGap: number | null })
  | (Pick<RooftopRecord, 'variant' | 'alertMoves'> & { escapeGap: number | null })
  | Pick<ChaseRecord, 'variant' | 'policeTricks' | 'playerTricks'>
  | Pick<SewerTunnelsRecord, 'variant' | 'closestGap'>;

function oneMoveAway(result: GetawayResult): boolean {
  switch (result.variant) {
    case 'the-chase':
      return result.policeTricks === CHASE_TRICKS_TO_CATCH - 1;
    case 'sewer-tunnels':
      return result.closestGap <= 1;
    default:
      return result.escapeGap === 1;
  }
}

// A close call beats a clean one: it means one more police move would have ended the run
export function getawayMood(result: GetawayResult): GetawayMood {
  if (oneMoveAway(result)) return 'whisker';
  return isCleanEscape(result) ? 'clean' : 'usual';
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

// The margin in the game's own terms
export function getawayGapText(result: GetawayResult): string {
  switch (result.variant) {
    case 'the-chase':
      return `You ${result.playerTricks} · Police ${result.policeTricks}`;
    case 'sewer-tunnels':
      return `Police got within ${count(result.closestGap, 'section')}`;
    default:
      return `Police ${count(result.escapeGap ?? 0, result.variant === 'escape' ? 'step' : 'roof')} behind`;
  }
}
