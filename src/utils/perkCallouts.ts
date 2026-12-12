import {
  PERK_CALLOUT_DEAL_BASE_MS,
  PERK_CALLOUT_DEAL_PER_LINE_MS,
  PERK_CALLOUT_FIRED_MS,
  PERK_DEAL_LINES,
  PERK_FIRED_LINES,
} from '../constants/perkCallouts';
import { MARKET_ITEMS } from '../data/marketItems';

export interface PerkCalloutLine {
  id: string;
  icon: string;
  title: string;
  text: string;
}

export interface PerkCalloutContent {
  heading: string;
  lines: PerkCalloutLine[];
  durationMs: number;
  // The perk that just fired, so its chip can pulse
  firedId: string | null;
}

// A perk that fires itself: ready until the moment it goes to work
export interface FiredPerk {
  id: string;
  ready: boolean;
}

function line(id: string, text: string | undefined): PerkCalloutLine[] {
  const item = MARKET_ITEMS.find(i => i.id === id);
  return item && text ? [{ id, icon: item.icon, title: item.title, text }] : [];
}

export function dealCallout(perkIds: string[]): PerkCalloutContent | null {
  const lines = perkIds.flatMap(id => line(id, PERK_DEAL_LINES[id]));
  if (lines.length === 0) return null;
  return {
    heading: 'Working tonight',
    lines,
    durationMs: PERK_CALLOUT_DEAL_BASE_MS + PERK_CALLOUT_DEAL_PER_LINE_MS * lines.length,
    firedId: null,
  };
}

export function firedCallout(id: string): PerkCalloutContent | null {
  const lines = line(id, PERK_FIRED_LINES[id]);
  if (lines.length === 0) return null;
  return { heading: 'Perk fired', lines, durationMs: PERK_CALLOUT_FIRED_MS, firedId: id };
}

// Perks that were ready last time and are spent now
export function newlyFired(wasReady: Record<string, boolean>, perks: FiredPerk[]): string[] {
  return perks.filter(p => wasReady[p.id] && !p.ready).map(p => p.id);
}
