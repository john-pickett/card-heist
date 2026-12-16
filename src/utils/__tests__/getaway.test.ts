import { getawayGapText, getawayMood } from '../getaway';

describe('getawayMood', () => {
  test.each(['escape', 'rooftop-run'] as const)('%s: one step ahead is a close call, even with no alerts', variant => {
    expect(getawayMood({ variant, alertMoves: 2, escapeGap: 1 })).toBe('whisker');
    expect(getawayMood({ variant, alertMoves: 0, escapeGap: 1 })).toBe('whisker');
  });

  test.each(['escape', 'rooftop-run'] as const)('%s: clean when the alert never moved the police', variant => {
    expect(getawayMood({ variant, alertMoves: 0, escapeGap: 2 })).toBe('clean');
    expect(getawayMood({ variant, alertMoves: 1, escapeGap: 3 })).toBe('usual');
  });

  test('the chase goes by the tricks the police took', () => {
    const mood = (policeTricks: number) => getawayMood({ variant: 'the-chase', playerTricks: 6, policeTricks });
    expect([0, 2, 3, 4].map(mood)).toEqual(['clean', 'clean', 'usual', 'whisker']);
  });

  test('the sewers go by how near the police ever got', () => {
    const mood = (closestGap: number) => getawayMood({ variant: 'sewer-tunnels', closestGap });
    expect([1, 2].map(mood)).toEqual(['whisker', 'clean']);
  });
});

test('getawayGapText names the margin in the game\'s own terms', () => {
  expect(getawayGapText({ variant: 'escape', alertMoves: 0, escapeGap: 1 })).toBe('Police 1 step behind');
  expect(getawayGapText({ variant: 'rooftop-run', alertMoves: 0, escapeGap: 3 })).toBe('Police 3 roofs behind');
  expect(getawayGapText({ variant: 'the-chase', playerTricks: 6, policeTricks: 4 })).toBe('You 6 · Police 4');
  expect(getawayGapText({ variant: 'sewer-tunnels', closestGap: 2 })).toBe('Police got within 2 sections');
});
