import { BuffChip } from '../components/BuffChipBar';
import { BuffInfo } from '../components/BuffInfoModal';
import { crewMembers } from '../data/crew';
import { getGear } from '../data/crewGear';
import { GearId } from '../types/hideout';
import { MARKET_ITEMS } from '../data/marketItems';

// The info sheet's rows for the chips on show: items first, then crew
export function buffInfoFor(chips: BuffChip[]): BuffInfo[] {
  const items = chips.flatMap(chip => {
    const item = !chip.isCrew ? MARKET_ITEMS.find(i => i.id === chip.id) : undefined;
    return item
      ? [{ icon: item.icon, initials: chip.initials, name: item.title, effect: item.effect, label: 'perk' as const }]
      : [];
  });
  const crew = chips.flatMap(chip => {
    const member = chip.isCrew ? crewMembers.find(m => m.id === chip.id) : undefined;
    return member ? [{ icon: chip.icon, initials: chip.initials, name: member.nickname, effect: member.summary, label: 'crew' as const }] : [];
  });
  return [...items, ...crew];
}

function getPerk(id: string) {
  const item = MARKET_ITEMS.find(i => i.id === id);
  if (!item) throw new Error(`Unknown perk: ${id}`);
  return item;
}

export function perkChipInitials(id: string): string {
  return getPerk(id).title.split(' ').map(w => w[0].toUpperCase()).join('').slice(0, 2);
}

// A perk on tonight's job. A perk that fires once shows dimmed after it has fired
export function perkChip(id: string, spent = false): BuffChip {
  return { id, icon: getPerk(id).icon, initials: perkChipInitials(id), isActive: !spent, isPassive: true, isDisabled: spent };
}

// The info sheet's row for a perk with a chip on show
export function perkInfo(id: string): BuffInfo {
  const item = getPerk(id);
  return { icon: item.icon, initials: perkChipInitials(id), name: item.title, effect: item.effect, label: 'perk' };
}

export function gearChipInitials(id: GearId): string {
  return getGear(id).name.split(' ').map(w => w[0]).join('');
}

// The info sheet's row for a gear piece with a chip on show
export function gearInfo(id: GearId): BuffInfo {
  const gear = getGear(id);
  return { icon: gear.icon, initials: gearChipInitials(id), name: gear.name, effect: gear.effect, label: 'gear' };
}
