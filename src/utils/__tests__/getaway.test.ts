import { getawayMood } from '../getaway';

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
    const mood = (policeTricks: number) => getawayMood({ variant: 'the-chase', policeTricks });
    expect([0, 2, 3, 4].map(mood)).toEqual(['clean', 'clean', 'usual', 'whisker']);
  });
});
