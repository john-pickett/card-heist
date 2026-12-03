import { LOCATION_STORIES } from '../locationStories';
import { LOCATIONS } from '../../data/locations';

describe('location stories', () => {
  test('every location past the Bank has an intro, and the Bank has none', () => {
    expect(LOCATION_STORIES.bank).toBeUndefined();
    for (const l of LOCATIONS.filter(loc => loc.id !== 'bank')) {
      const story = LOCATION_STORIES[l.id];
      expect(story).toBeDefined();
      expect(story!.paragraphs.length).toBeGreaterThan(0);
    }
  });
});
