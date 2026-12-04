import { BuffChip } from '../components/BuffChipBar';
import { BuffInfo } from '../components/BuffInfoModal';
import { crewMembers } from '../data/crew';
import { MARKET_ITEMS } from '../data/marketItems';

// The info sheet's rows for the chips on show: items first, then crew
export function buffInfoFor(chips: BuffChip[]): BuffInfo[] {
  const items = chips.flatMap(chip => {
    const item = !chip.isCrew ? MARKET_ITEMS.find(i => i.id === chip.id) : undefined;
    return item
      ? [{ icon: item.icon, initials: chip.initials, name: item.title, effect: item.effect, label: item.type === 'perk' ? ('perk' as const) : undefined }]
      : [];
  });
  const crew = chips.flatMap(chip => {
    const member = chip.isCrew ? crewMembers.find(m => m.id === chip.id) : undefined;
    return member ? [{ icon: chip.icon, initials: chip.initials, name: member.nickname, effect: member.summary, label: 'crew' as const }] : [];
  });
  return [...items, ...crew];
}
