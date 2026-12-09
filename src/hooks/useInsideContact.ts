import { useContext, useState } from 'react';
import { BuffChip } from '../components/BuffChipBar';
import { BuffInfo } from '../components/BuffInfoModal';
import { useHideoutStore } from '../store/hideoutStore';
import { insideContactOpen } from '../utils/hideoutRules';
import { PracticeContext } from './useHeistInventory';

const ICON = '📞';
const INITIALS = 'IC';

// The Planning Room's Inside Contact, as a chip in Act 1: one redeal before the first move, never at the Practice Table
export function useInsideContact(canRedeal: boolean, redeal: () => boolean): { chip: BuffChip | null; info: BuffInfo | null } {
  const practice = useContext(PracticeContext);
  const open = insideContactOpen(useHideoutStore(s => s.roomTiers));
  const [used, setUsed] = useState(false);
  if (practice || !open || used) return { chip: null, info: null };
  return {
    chip: {
      id: 'inside-contact',
      icon: ICON,
      initials: INITIALS,
      isActive: false,
      isPassive: false,
      isDisabled: !canRedeal,
      onPress: () => {
        if (redeal()) setUsed(true);
      },
    },
    info: {
      icon: ICON,
      initials: INITIALS,
      name: 'Inside Contact',
      effect: 'Once per heist, before your first move: throw back this deal for a fresh one.',
    },
  };
}
