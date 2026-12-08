import { CHASE_POLICE_HAND_SIZE, DISGUISE_PASS_SCORE } from '../../constants/casinoBalance';
import { ROOFTOP_HAND_SIZE } from '../../constants/jewelryBalance';
import {
  DOUBLE_PATROL_ALERT_START,
  FLOODED_TUNNEL_POLICE_MOVES,
  HAIR_TRIGGER_ALARM_START,
  HEAVY_DOORS_EXTRA_RANKS,
  HEAVY_DOORS_REMOVED_RANKS,
  ROADBLOCK_EXTRA_POLICE_CARDS,
  SHARP_EYES_PASS_RAISE,
  SHORT_BUDGET_POOL_CUT,
  SHORT_FUSE_DRAW_CUT,
  SILENT_ALARM_TIME_MS,
  SPOTTER_HAND_CUT,
  TRIMMED_DECK_REMOVED_RANKS,
} from '../../constants/modifierBalance';
import { COMBINATION_GUESS_POOL } from '../../constants/museumBalance';
import { JobModifierId } from '../../types/jobModifier';
import { useChaseStore } from '../chaseStore';
import { useCombinationStore } from '../combinationStore';
import { useCrewStore } from '../crewStore';
import { useDisguiseStore } from '../disguiseStore';
import { useEscapeStore } from '../escapeStore';
import { useInventoryStore } from '../inventoryStore';
import { useJewelCasesStore } from '../jewelCasesStore';
import { modifierActive, useJobStore } from '../jobStore';
import { useRooftopStore } from '../rooftopStore';
import { useSewerTunnelsStore } from '../sewerTunnelsStore';
import { useShowroomStore } from '../showroomStore';
import { useSneakInStore } from '../sneakInStore';
import { useTripwiresStore } from '../tripwiresStore';
import { useTumblersStore } from '../tumblersStore';
import { useReckoningStore } from '../vaultStore';

// Runs initGame with and without the modifier and returns what each produced
function withAndWithout<T>(id: JobModifierId, init: () => T): { off: T; on: T } {
  useJobStore.getState().setModifiers([]);
  const off = init();
  useJobStore.getState().setModifiers([id]);
  const on = init();
  useJobStore.getState().setModifiers([]);
  return { off, on };
}

describe('job modifiers in the act stores', () => {
  beforeEach(() => {
    useJobStore.getState().setModifiers([]);
    useInventoryStore.setState({ items: [] });
    useCrewStore.setState({ activeHeistCrew: [] });
  });

  test('the job store tracks tonight\'s modifiers', () => {
    expect(modifierActive('spotter')).toBe(false);
    useJobStore.getState().setModifiers(['spotter']);
    expect(modifierActive('spotter')).toBe(true);
    expect(modifierActive('roadblock')).toBe(false);
  });

  test('Silent Alarm takes time off the Sneak In clock', () => {
    const { off, on } = withAndWithout('silent-alarm', () => {
      useSneakInStore.getState().initGame();
      return useSneakInStore.getState().timeBonusMs;
    });
    expect(off).toBe(0);
    expect(on).toBe(SILENT_ALARM_TIME_MS);
  });

  test('Hair Trigger starts the Showroom alarm partway up, without counting misses', () => {
    const { off, on } = withAndWithout('hair-trigger', () => {
      useShowroomStore.getState().initGame();
      const s = useShowroomStore.getState();
      return { alarm: s.alarm, mismatches: s.mismatches };
    });
    expect(off.alarm).toBe(0);
    expect(on).toEqual({ alarm: HAIR_TRIGGER_ALARM_START, mismatches: 0 });
  });

  test('Sharp Eyes raises the Disguise pass mark', () => {
    const { off, on } = withAndWithout('sharp-eyes', () => {
      useDisguiseStore.getState().initGame();
      return useDisguiseStore.getState().passScore;
    });
    expect(off).toBe(DISGUISE_PASS_SCORE);
    expect(on).toBe(DISGUISE_PASS_SCORE + SHARP_EYES_PASS_RAISE);
  });

  test('Short Fuse shortens the Tripwires draw pile', () => {
    const { off, on } = withAndWithout('short-fuse', () => {
      useTripwiresStore.getState().initGame();
      return useTripwiresStore.getState().stock.length;
    });
    expect(on).toBe(off - SHORT_FUSE_DRAW_CUT);
  });

  test('Heavy Doors takes out the small cards and adds a second set of face cards', () => {
    const { off, on } = withAndWithout('heavy-doors', () => {
      useReckoningStore.getState().initGame();
      return useReckoningStore.getState().deck;
    });
    expect(off).toHaveLength(52);
    expect(on.some(c => HEAVY_DOORS_REMOVED_RANKS.includes(c.rank))).toBe(false);
    expect(on).toHaveLength(52 - HEAVY_DOORS_REMOVED_RANKS.length * 4 + HEAVY_DOORS_EXTRA_RANKS.length * 4);
    expect(on.filter(c => c.rank === 'K')).toHaveLength(8);
  });

  test('The Appraiser is switched on in Jewel Cases', () => {
    const { off, on } = withAndWithout('the-appraiser', () => {
      useJewelCasesStore.getState().initGame();
      return useJewelCasesStore.getState().appraiserActive;
    });
    expect(off).toBe(false);
    expect(on).toBe(true);
  });

  test('Trimmed Deck takes the easy calls out of Tumblers', () => {
    const { on } = withAndWithout('trimmed-deck', () => {
      useTumblersStore.getState().initGame();
      const s = useTumblersStore.getState();
      return [s.current!, ...s.deck].map(c => c.card.rank);
    });
    expect(on).toHaveLength(52 - TRIMMED_DECK_REMOVED_RANKS.length * 4);
    expect(on.some(r => TRIMMED_DECK_REMOVED_RANKS.includes(r))).toBe(false);
  });

  test('Short Budget cuts The Combination\'s guess pool', () => {
    const { off, on } = withAndWithout('short-budget', () => {
      useCombinationStore.getState().initGame();
      const s = useCombinationStore.getState();
      return { left: s.poolLeft, size: s.poolSize };
    });
    expect(off).toEqual({ left: COMBINATION_GUESS_POOL, size: COMBINATION_GUESS_POOL });
    const cut = COMBINATION_GUESS_POOL - SHORT_BUDGET_POOL_CUT;
    expect(on).toEqual({ left: cut, size: cut });
  });

  test('Double Patrol starts the Escape alert partway up', () => {
    const { off, on } = withAndWithout('double-patrol', () => {
      useEscapeStore.getState().initGame();
      return useEscapeStore.getState().policeAlertLevel;
    });
    expect(off).toBe(0);
    expect(on).toBe(DOUBLE_PATROL_ALERT_START);
  });

  test('Spotter deals a smaller Rooftop hand, and the police keep a full one', () => {
    const { off, on } = withAndWithout('spotter', () => {
      useRooftopStore.getState().initGame();
      const s = useRooftopStore.getState();
      return { player: s.playerHand.length, police: s.policeHand.length };
    });
    expect(off).toEqual({ player: ROOFTOP_HAND_SIZE, police: ROOFTOP_HAND_SIZE });
    expect(on).toEqual({ player: ROOFTOP_HAND_SIZE - SPOTTER_HAND_CUT, police: ROOFTOP_HAND_SIZE });
  });

  test('Roadblock gives the police extra cards in The Chase', () => {
    const { off, on } = withAndWithout('roadblock', () => {
      useChaseStore.getState().initGame();
      return useChaseStore.getState().policeHand.length;
    });
    expect(off).toBe(CHASE_POLICE_HAND_SIZE);
    expect(on).toBe(CHASE_POLICE_HAND_SIZE + ROADBLOCK_EXTRA_POLICE_CARDS);
  });

  test('Flooded Tunnel gives the Sewer police a head start', () => {
    const { off, on } = withAndWithout('flooded-tunnel', () => {
      useSewerTunnelsStore.getState().initGame();
      return useSewerTunnelsStore.getState().policeSteps;
    });
    expect(off).toBe(0);
    expect(on).toBe(FLOODED_TUNNEL_POLICE_MOVES);
  });

  test('a modifier for another game changes nothing', () => {
    const { off, on } = withAndWithout('roadblock', () => {
      useSneakInStore.getState().initGame();
      return useSneakInStore.getState().timeBonusMs;
    });
    expect(on).toBe(off);
  });
});
