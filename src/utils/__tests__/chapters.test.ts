import { seenChapters, StoriesSeen } from '../chapters';

const NONE: StoriesSeen = {
  callingCardSeen: false,
  hideoutIntroSeen: false,
  blackMarketIntroSeen: false,
  locationIntrosSeen: [],
  lastPageSeen: false,
  crewLetterSeen: false,
  hideoutLetterSeen: false,
  crewIntrosSeen: [],
  hiredIds: [],
};

describe('seenChapters', () => {
  test('a new player has no chapters', () => {
    expect(seenChapters(NONE)).toEqual([]);
  });

  test('lists only stories already seen', () => {
    const chapters = seenChapters({ ...NONE, callingCardSeen: true, crewIntrosSeen: ['tico'], hiredIds: ['tico'] });
    expect(chapters.map(c => c.key)).toEqual(['calling-card', 'crew:tico']);
  });

  test('orders chapters by the level the ladder reaches them, whatever order they were seen in', () => {
    const chapters = seenChapters({
      callingCardSeen: true,
      hideoutIntroSeen: true,
      blackMarketIntroSeen: true,
      locationIntrosSeen: ['casino', 'jewelry'],
      lastPageSeen: false,
      crewLetterSeen: true,
      hideoutLetterSeen: true,
      crewIntrosSeen: ['tico', 'bishop'],
      hiredIds: ['bishop', 'tico'],
    });
    expect(chapters.map(c => c.key)).toEqual([
      'calling-card',
      'hideout',
      'black-market',
      'location:jewelry',
      'crew-letter',
      'crew:tico',
      'crew:bishop',
      'hideout-letter',
      'location:casino',
    ]);
  });

  test('titles come from the stories themselves', () => {
    const [jewelry, bishop] = seenChapters({ ...NONE, locationIntrosSeen: ['jewelry'], crewIntrosSeen: ['bishop'], hiredIds: ['bishop'] });
    expect(jewelry).toMatchObject({ title: 'Ashgrove Fine Jewelers', subtitle: 'Chapter Two', ref: { kind: 'location', id: 'jewelry' } });
    expect(bishop).toMatchObject({ title: 'The Bishop', subtitle: 'Introduced by The Notary', ref: { kind: 'crew', id: 'bishop' } });
  });

  test('The Last Page follows the Mint\'s own chapter', () => {
    const chapters = seenChapters({ ...NONE, lastPageSeen: true, locationIntrosSeen: ['mint', 'museum'] });
    expect(chapters.map(c => c.key)).toEqual(['location:museum', 'location:mint', 'last-page']);
    expect(chapters[2]).toMatchObject({ title: 'The Last Page', subtitle: 'Chapter Six', ref: { kind: 'last-page' } });
  });

  test('a crew story names the crew member who made the introduction', () => {
    const chapters = seenChapters({ ...NONE, crewIntrosSeen: ['tico', 'bishop'], hiredIds: ['bishop', 'tico'] });
    expect(chapters.find(c => c.key === 'crew:tico')!.subtitle).toBe('Introduced by Bishop');
  });

  test('a crew story seen before hiring on an older save waits for the hire', () => {
    expect(seenChapters({ ...NONE, crewIntrosSeen: ['tico'] })).toEqual([]);
  });

  test('a location without a story is skipped', () => {
    expect(seenChapters({ ...NONE, locationIntrosSeen: ['bank'] })).toEqual([]);
  });
});
