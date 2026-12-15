import { CREW_STORIES, CREW_VOUCHES } from '../../constants/crewStories';
import { crewMembers } from '../../data/crew';
import { CrewMemberId } from '../../types/crew';
import { crewIntroducer, crewStory } from '../crewIntros';

const regulars = crewMembers.filter(m => !m.locationId).map(m => m.id);

function hireOrders(ids: CrewMemberId[]): CrewMemberId[][] {
  if (ids.length === 0) return [[]];
  return ids.flatMap(id => hireOrders(ids.filter(other => other !== id)).map(rest => [id, ...rest]));
}

describe('crewIntroducer', () => {
  test('the Notary introduces whoever is hired first', () => {
    for (const id of regulars) expect(crewIntroducer(id, [id])).toBe('notary');
  });

  test('in every hire order, everyone after the first is introduced by crew hired before them', () => {
    for (const order of hireOrders(regulars)) {
      order.forEach((id, seat) => {
        const introducer = crewIntroducer(id, order);
        if (seat === 0) expect(introducer).toBe('notary');
        else expect(order.slice(0, seat)).toContain(introducer);
      });
    }
  });

  test('hiring more crew never changes an earlier introduction', () => {
    const order: CrewMemberId[] = ['tico', 'magpie', 'jinx', 'bishop', 'fingers'];
    order.forEach((id, seat) => {
      expect(crewIntroducer(id, order)).toBe(crewIntroducer(id, order.slice(0, seat + 1)));
    });
  });

  test('anyone already on the crew can make the introduction', () => {
    const introducers = new Set(
      hireOrders(regulars.filter(id => id !== 'fingers')).map(order => crewIntroducer('fingers', [...order, 'fingers'])),
    );
    expect(introducers.size).toBe(regulars.length - 1);
  });

  test('a specialist with a story can be the Notary\'s introduction', () => {
    expect(crewIntroducer('magpie', ['magpie', 'tico'])).toBe('notary');
    expect(crewIntroducer('tico', ['magpie', 'tico'])).toBe('magpie');
  });

  test('crew without a story leave the Notary to introduce whoever comes next', () => {
    expect(crewIntroducer('tico', ['velvet', 'tico'])).toBe('notary');
  });
});

describe('crewStory', () => {
  test('crew without a story give none', () => {
    expect(crewStory('velvet', ['velvet'])).toBeNull();
  });

  test('opens with the introducer vouching, then the member\'s own story', () => {
    const story = crewStory('bishop', ['bishop'])!;
    expect(story.introducedBy).toBe('The Notary');
    expect(story.paragraphs).toEqual([CREW_VOUCHES.notary, ...CREW_STORIES.bishop!.paragraphs]);
  });

  test('a shared past replaces the usual opening', () => {
    const story = crewStory('jinx', ['bishop', 'jinx'])!;
    expect(story.introducedBy).toBe('Bishop');
    expect(story.lead).toBe('Bishop played her once. He lost.');
    expect(story.paragraphs[0]).toBe(CREW_STORIES.jinx!.histories!.bishop!.paragraph);
  });

  test('a member\'s own story never names other crew or the Notary', () => {
    for (const { id } of crewMembers.filter(m => CREW_STORIES[m.id])) {
      const text = [CREW_STORIES[id]!.lead, ...CREW_STORIES[id]!.paragraphs].join(' ');
      expect(text).not.toContain('Notary');
      for (const other of crewMembers.filter(m => m.id !== id)) expect(text).not.toContain(other.nickname);
    }
  });
});
