// What each perk is doing tonight, shown in the callout when the act's deal lands
export const PERK_DEAL_LINES: Record<string, string> = {
  'bonus-cut': 'Act One pays double tonight.',
  'quick-fingers': 'The first area is already solved.',
  'fuzzy-math': 'Up to 3 over still counts as exact.',
  'all-in': 'Every vault target is doubled.',
  'false-trail': 'The police start a step further back.',
  'ex-machina': 'You start a step closer to the exit.',
  penlight: 'Watch closely: every card flashes face up.',
  'second-draw': 'Every case gets two draws.',
  'paste-swap': 'Deuces are wild.',
  'fire-escape': 'Ready for the first time you have no play.',
  'wild-card': 'A wild 8 is in your hand.',
  'vip-lanyard': 'Pick a row or column to score double.',
  'spare-pick': 'Your first jammed safe will reopen.',
  'feather-touch': "Ties won't click or jam a safe.",
  'head-start': "You're already a trick up.",
  nitro: 'A trick won with a trump counts as two.',
  'bypass-loop': 'Cards two ranks away also clear.',
  'smudge-powder': 'Three ranks are crossed off every dial.',
  'code-book': 'Wrong slots say higher or lower.',
  'smoke-bomb': "Your first 4 moves don't count for the police.",
  'rat-bait': 'Ready for when the police get close.',
};

// What a perk that fires itself just did
export const PERK_FIRED_LINES: Record<string, string> = {
  'spare-pick': "That jam didn't stick: the safe reopens from its first tumbler. Its bag is gone.",
  'fire-escape': 'You slip down a level and draw a card you can play, without a sound.',
  'rat-bait': 'The police chase the rats down a side tunnel and fall back.',
};

export const PERK_CALLOUT_FIRED_MS = 3_500;
export const PERK_CALLOUT_DEAL_BASE_MS = 2_500;
export const PERK_CALLOUT_DEAL_PER_LINE_MS = 1_200;
// The fired perk's chip pulses for this long once the callout leaves
export const PERK_CHIP_PULSE_MS = 1_600;
