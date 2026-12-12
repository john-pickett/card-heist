import { useCallback, useEffect, useRef, useState } from 'react';
import { PERK_CHIP_PULSE_MS } from '../constants/perkCallouts';
import { dealCallout, FiredPerk, firedCallout, newlyFired, PerkCalloutContent } from '../utils/perkCallouts';

export interface ShownPerkCallout extends PerkCalloutContent {
  key: number;
}

interface Options {
  // Perks that fire themselves, with whether each is still waiting
  fired?: FiredPerk[];
  // Keeps the deal callout back while the table must stay clear (e.g. the Showroom's preview)
  holdDeal?: boolean;
}

// Shows tonight's perks once when the deal lands, then each perk that fires itself as it fires.
// When a fired callout leaves, that perk's chip pulses so the player sees where it went
export function usePerkCallout(dealIds: string[], { fired = [], holdDeal = false }: Options = {}) {
  const [callout, setCallout] = useState<ShownPerkCallout | null>(null);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const keyRef = useRef(0);
  const dealShownRef = useRef(false);
  const wasReadyRef = useRef<Record<string, boolean>>({});

  const show = useCallback((content: PerkCalloutContent | null) => {
    if (!content) return;
    keyRef.current += 1;
    setCallout({ ...content, key: keyRef.current });
  }, []);

  const dealKey = dealIds.join(',');
  useEffect(() => {
    if (dealShownRef.current || holdDeal || dealIds.length === 0) return;
    dealShownRef.current = true;
    show(dealCallout(dealIds));
  }, [dealKey, holdDeal]); // eslint-disable-line react-hooks/exhaustive-deps

  const firedKey = fired.map(p => `${p.id}:${p.ready}`).join(',');
  useEffect(() => {
    const ids = newlyFired(wasReadyRef.current, fired);
    wasReadyRef.current = Object.fromEntries(fired.map(p => [p.id, p.ready]));
    if (ids.length > 0) show(firedCallout(ids[ids.length - 1]));
  }, [firedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pulseId) return;
    const timer = setTimeout(() => setPulseId(null), PERK_CHIP_PULSE_MS);
    return () => clearTimeout(timer);
  }, [pulseId]);

  const dismiss = useCallback(() => {
    setCallout(current => {
      if (current?.firedId) setPulseId(current.firedId);
      return null;
    });
  }, []);

  return { callout, dismiss, pulseId };
}
