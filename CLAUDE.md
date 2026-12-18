# Card Heist — Project Guide

## Overview

Card Heist is a React Native + Expo card game where players execute a 3-act heist:
- **Act 1 (Sneak In):** Place cards from a hand into 4 areas to match target sums before a timer expires
- **Act 2 (Crack the Vaults):** Flip cards one at a time and assign them to 4 vaults, trying to hit exact targets (blackjack-style)
- **Act 3 (Escape):** Meld sets/runs to race up an escape path before police catch you

Players earn gold and spend it on perks (single-use, passive: each goes to work on its own in one game) and crew members (passive bonuses). There is no Market tab: before each heist the Notary offers a couple of perks in Gear Up. Notoriety, earned every heist, opens new locations, the Notary's offers, the Hideout and, at level 8, crew hiring.

## Tech Stack

- React Native 0.83 + Expo 55
- TypeScript 5.9
- Zustand 5 (state management, persisted via AsyncStorage)
- React Native Paper 5 (UI components)
- Jest 29 + ts-jest (testing)

## Directory Structure

```
src/
├── types/          # TypeScript interfaces for game state (card, vault, sneakin, escape)
├── store/          # Zustand stores + __tests__/
├── screens/        # One file per screen
├── components/     # Reusable components, organized in subdirectories (vault/, etc.)
├── data/           # Static data: deck, crew, marketItems, balances
├── utils/          # Pure utility functions (subsetSum, escapeSimulation, heistPayout)
├── sim/            # Playthrough bot: per-act bots, skill profiles, run modes (see Playthrough Bot)
├── hooks/          # Custom hooks (useCardSound)
├── constants/      # Game balance constants (escapeBalance, tutorials)
└── theme.ts        # Design tokens (colors, spacing, font sizes, radii)
```

## Architecture

### State Management (Zustand)

Each game act has its own store. All stores follow the same pattern:

```typescript
// 1. Define state interface
interface StoreState {
  phase: SomePhase;
  // ...
}

// 2. Create store (with persistence where needed)
export const useMyStore = create<StoreState>()(
  persist(
    (set, get) => ({
      // initial state + actions
      initGame: () => set({ phase: 'idle', ... }),
      doAction: () => {
        const { phase } = get();
        // validate, then set
        set({ phase: 'next' });
      },
    }),
    { name: 'solitaire:key-v1', storage: createJSONStorage(() => AsyncStorage) }
  )
);
```

**Stores:**
- `vaultStore` (`useReckoningStore`) — Act 2 state, vaults, cards
- `sneakInStore` (`useSneakInStore`) — Act 1 state, hand, areas, timer
- `escapeStore` (`useEscapeStore`) — Act 3 state, positions, turns, melds
- `showroomStore`, `jewelCasesStore`, `rooftopStore` — the Jewelry Store's three games (not persisted)
- `disguiseStore`, `tumblersStore`, `chaseStore` — the Casino's three games (not persisted)
- `inventoryStore` — Packed perks (itemId + quantity), persisted. Version 1 migrates old saves through `keepPerks`: legacy tools and job items are dropped without a refund
- `historyStore` — Heist records, lifetime and spent gold, legacy gold-bought tier unlocks (`unlockedPremiumTiers`, read-only now), persisted
- `crewStore` — Unlocked crew, streak tracking, active heist crew, persisted
- `settingsStore` — Sound and story flags (the Notary's first-offer intro `blackMarketIntroSeen`, `hideoutIntroSeen`, the letters `crewLetterSeen` and `hideoutLetterSeen`, `whatsNewSeenVersion`), persisted
- `notorietyStore` — Notoriety XP, rewarded level, calling-card and Last Page flags, the one-time `ladderReworked` catch-up, persisted
- `obolStore` — Obol balance plus earned/purchased/spent totals, persisted
- `tipStore` — The active tonight-only tip and heists since the last one, persisted
- `jobStore` — Tonight's job modifiers (not persisted); App and the sim set it from the run, act stores read it in `initGame`
- `mintStore` — Tonight's Mint job (games + modifier), its reroll count and reroll gold, persisted
- `hideoutStore` — Hideout room tiers and the Workshop's last drop, persisted
- `cloudStore` — When progress last changed, the cloud link and sync state, persisted (see Cloud Saves)

### Navigation

Navigation lives in `App.tsx` as a state machine with a `screen` prop. No React Navigation library — just conditional rendering with `useState`. Game flow:

```
home → [job-board] → [location-intro] → [gear-up] → act1 → act1bridge → act2 → act2bridge → act3 → [second-chance] → gameover → home
                         ↗
             (crew tab from L8, hideout, store tabs; settings from the gear in the top bar; history lives in the Hideout's Ledger)
```

### Locations & RunConfig

Heists run at a location (`src/data/locations.ts`): Bank, Jewelry, Casino, Museum, Mint. Each location maps every act to a game variant. The Mint (the endgame, Notoriety L25) rolls one game per act from all 12, plus one job modifier.

- `buildRunConfig(locationId)` picks the run's variants. App.tsx holds it in `runConfigRef` and routes act starts (`startAct1/2/3`) and act screens by variant
- `BUILT_VARIANTS` lists variants with a store, screen and bot; a location is playable only when every act has one
- `HeistRecord` carries `locationId` + `variants`, and act records are tagged unions on `variant` — add a member per new variant in `src/types/history.ts`
- A new variant needs: a case in App's `startActN`, end handler and render switch, a record member in `src/types/history.ts`, a notoriety case in `computeHeistNotoriety`, bridge/GameOver copy (`src/constants/actCopy.ts`), a tutorial key, a sim bot case in `src/sim/heist.ts`, and an entry in `BUILT_VARIANTS`
- Perks list the games they work in (`variants`); one is on offer once one of its games is playable (`src/utils/marketRules.ts`). Every perk is passive: App packs every owned perk for the act's game (`packedPerkIds(act)`) and the act store's `initGame(crew, perkIds)` turns on and uses up each one it owns. Feather Touch is skipped when Deadlock is on the job. Bonus Cut is used up by App and the sim after the payout
- Specialist crew carry a `locationId` and the one game their ability works in (`variant`): for hire once the location is scouted and crew hiring is open (`crewMeetLevel`), offered for heists there, and at the Mint only when tonight's job rolls their game (`crewWorksIn(member, run)` in `src/utils/crewRules.ts`; App's crew picker and the sim's `pickCrew` use it). Crew without art use `CrewPortrait`'s initial placeholder
- Act screens for a location use `theme.locationFelt` / `theme.locationPanel` (the Bank's are `bgPrimary` / `bgPanel`) and pass their stylesheet through `useTableStyles(baseStyles, home)`, which swaps in the Mint's felt and panel at the Mint (`TableLocationContext`, set by App only on act screens; `src/utils/tableColors.ts`). New act screens and table components must do the same
- `locationStatus(id, level, hideoutOwned)`: `locked` below its Notoriety level, `coming-soon` until every game it can roll is built and the location is released (see Release Gate), `needs-hideout` while a location with `needsHideout` (Casino, Museum, Mint) waits for the Hideout, else `open`. `openLocations`, the tip rules and `crewMet` take `hideoutOwned` too, so Casino crew and tips also wait. The Job Board card leads to the Hideout, the ladder and level-up say it's needed, and `HIDEOUT_LETTER` plays once on Home. Held-back locations' specialists are never met (`crewMet`), and the ladder, level-up, Trophy Room and Job Board say coming soon (the Job Board card shows only the name, payout and fee)
- Start Heist goes through the Job Board once any location past the Bank is scouted (level 5+); before that it starts the Bank directly
- The entry fee ("the Notary's fee") is paid when the heist starts and refunded only if the player cancels in Act 1
- Payouts use `locationHaul(runScore(act1, act2, run), locationId)` (score × the location's multiplier) before the win/loss rate — in App and the sim. At the Mint, `runScore` scales each game's score by its factor in `src/constants/mintBalance.ts` so every game pays at Museum level
- First visit to a location shows its story (`src/constants/locationStories.ts`); seen intros live in `notorietyStore.locationIntrosSeen`

### Cloud Saves
- Optional Sign in with Apple / Google in Settings (`AccountCard`) backs the whole save up to fiveam-api (`PUT /v1/saves`, one versioned blob). Without the keys in `.env.example`, and on web, the card is hidden and nothing syncs. `*.web.ts` files stand in for the native modules
- `src/store/saveData.ts` reads and applies the save across every progress store. A new persisted progress field or store must be added to `SaveData` (`src/types/cloud.ts`), `readSave`, `applySave` and `mergeSaves`, with a default for saves that lack it. Sound, What's New and tutorials stay on the device
- `src/lib/cloudSync.ts` is the engine (dependencies passed in, so tests run two phones against a fake server); `cloud.ts` wires it up. It only syncs on Home between jobs (`useCloudSync(ready)`), so a save never changes mid-heist
- `mergeSaves` (`src/utils/cloudSave.ts`): unlocks and records are combined; gold, Notoriety, Obols and perks are the cloud's number plus this phone's change since they last agreed (`CloudLink.base`). Write IDs (`CloudSave.writes`, `CloudLink.pending`) stop a write whose reply was lost from counting twice
- First sign-in with two separate games asks the player which to keep; a longer copy of the same game wins without asking (`pickSaveToKeep`)
- Bump `SAVE_SCHEMA` only when older apps could no longer read the save; they then stop syncing and ask for an update

### Release Gate
- `src/constants/release.ts` says what ships: `RELEASED_LOCATIONS` (Bank, Jewelry, Casino) and `RELEASE_FEATURES` (Hideout Rooms with crew gear, the Trophy Room, the Practice Table and the Ledger). Read them through `isLocationReleased` / `featureReleased`, never the constants
- Dev builds open every location from the start, held-back ones included, with no entry fee (`devUnlocksLocations`; the save's level is untouched). Crew hiring is open too, with every crew member for hire (`devUnlocksCrew`). Set `DEV_UNLOCK_LOCATIONS` / `DEV_UNLOCK_CREW` to false to test the real unlocks. `?clip=` replays keep the real rules
- Held back: the Museum and the Mint, Bankrolled jobs (no Job Board toggle), location perk prices (`perkPrice` = base cost)
- The Hideout costs `HIDEOUT_PRICE` (20,000) once L2 is reached (`hideoutPrice`, `hideoutOwned`); the Notary's intro shows the offer and paying sets `hideoutIntroSeen`. Inside: the crew roster, Rooms, the Trophy Room, the Practice Table and the Ledger (Settings has no Ledger button)
- Hideout tiles and the Settings Ledger button follow their feature. Jest runs the full game (`src/__mocks__/fullGameRelease.ts`); release tests call `restoreRelease()`. The sim plays the release unless `--unreleased` (or a held-back `--location`) calls `releaseFullGame()`

### Job Modifiers ("heat")

- One per game in `src/data/jobModifiers.ts`, numbers in `src/constants/modifierBalance.ts`. The Mint's `buildRunConfig` rolls one onto `RunConfig.modifiers`; Bankrolled jobs turn on every game's
- App's `setRun` and the sim's `runHeist` copy the run's modifiers into `jobStore`. Each act store reads `modifierActive(id)` in `initGame` and copies the changed number into its own state (e.g. `passScore`, `poolSize`, `appraiserActive`); screens and bots read that state, never the modifier
- Prefer modifiers that only move starting numbers. The Disguise pass mark and The Appraiser also reach the payout (`computeDisguisePayout`'s `passScore`, `jewelHandGold`)
- Recorded on `HeistRecord.modifiers`; named on the bridges (`HeatNotice`) and Game Over
- A new game needs at least one modifier, wired into its store's `initGame`, with a case in `src/store/__tests__/jobModifiers.test.ts`

### Bankrolled Jobs (paid risk)
- A **Bankroll it** toggle on each open Job Board card (`LocationCard`'s `bankroll` option, state in `JobBoardList`); App's `beginHeistAt(id, bankrolled)` charges the fee plus the stake
- Rules in `src/utils/bankroll.ts`, numbers in `src/constants/bankrollBalance.ts`. `bankrollStake` = half the median of `recentPayouts` (floor 250, rounded to 250). `bankrollRun` adds every game's heat (`bankrollModifiers`; a Mint job keeps its rolled one) and sets `RunConfig.bankroll` to the stake
- A win pays the haul ×1.5 (`computeHeistPayout`'s `bankrolled`) and +50% Notoriety (`NotorietyBreakdown.bankroll`); a loss pays the usual rate and the stake is gone. Tip gold is never multiplied. Cancelling in Act 1 refunds the stake with the fee. Second Chance works as usual
- Recorded as `HeistRecord.bankroll`. `recentPayouts` counts a won Bankrolled job at its usual cut, so stakes and tips never feed on the bonus
- Sim: `runHeist`'s `bankroll` stake; campaigns bankroll with `ShopPolicy.bankrollWinRate` (0.8 of the last 10 won, fee + stake within `maxFeeShare`). `scripts/sim/bankroll.ts` compares paired plain and Bankrolled heists per location (`--crew`, `--stake-rate`)

### Tonight's Mint Job
- `mintStore` holds a `MintJob` (`rollMintJob` in `locations.ts`) from the moment it's shown until a Mint heist starts with it (`takeJob`); leaving never rerolls it for free
- `rerollJob` charges `mintRerollPrice(rerolls)` (500 → 1,000 → 2,000, then 2,000; `MINT_REROLL_PRICES`) through `historyStore.spendGold`. The price resets when the job is taken. Reroll gold is never refunded
- The Mint's Job Board card shows the job and Rework the job (`MintJobPanel`, rows from `mintJobRows`); `JobBoardList` rolls it on first show. Reworking asks once before charging. Game Over shows the reroll gold
- Paid services on the Mint card, once a night each: Call the Fixer (`callFixer`, `FIXERS_CALL_PRICE` 300: a full rework that leaves the reroll price alone) and Scout the Job (`scoutAct`, `SCOUT_THE_JOB_PRICE` 600: swaps one act for a different game via `scoutMintJob`; heat on that act rerolls). `fixerCalled` / `scouted` reset when the job is taken; their gold counts as `rerollGold`
- `buildRunConfig('mint', random, job)` plays the given job. App's `beginHeistAt` takes the job, and the record carries `rerollGold`
- Sim campaigns rework poor jobs with `ShopPolicy.mintRerolls`: each bot values games and modifiers from its own fresh Mint heists (`src/sim/mintJobs.ts`); `takeMintJob` calls the Fixer, then scouts the weakest act, then pays for rerolls (`MintRerollPolicy.fixer` / `scout` turn a service off). `scripts/sim/mintRerolls.ts` compares the same jobs as rolled, reworked, and with each service

### Notoriety & Obols

- Every recorded heist awards Notoriety XP via `computeHeistNotoriety(record)` in `src/utils/notoriety.ts` (shared with the sim). Style bonuses switch on act variant
- Levels follow `100 × (L−1)^1.75`; each level pays 1 Obol, and levels that unlock a location (`notorietyLevel` in `locations.ts`: Jewelry 5, Casino 12, Museum 18, Mint 25) or crew hiring (`CREW_HIRE_LEVEL`, 8) pay 2. Ranks: Small-Timer 5, Known Face 8, Made 12, Legend 18 (numbered past it)
- `awardXp` pays Obols only for levels above `rewardedLevel`, so a level is never paid twice
- Existing saves are backfilled once after the history, notoriety and Obol stores hydrate (App.tsx): any save with heists goes to `RETURNING_PLAYER_LEVEL` (L2), never higher, and is flagged `returningPlayer`. Returning players see their own Calling Card (`CallingCardScreen returning`) on Home at once; new players get the usual one after their first escape
- The ladder was reworked in 2026-12 (locations moved up, crew no longer met one by one). `applyLadderRework` runs once after the backfill and lifts a save that had a released location open under the old levels (`reworkCatchUpLevel`) to that location's new level, paying its Obols
- Obols are never bought with gold. Grant through `grantObols(amount, source)` and spend through `spendObols` (returns false if short)

### Obol Store (real money)
- The Store tab (`ObolStoreScreen`, shown when `purchasesAvailable()`) sells Obols; the Obols in the top bar open it too, never mid-job. Second Chance opens the same store over the screen as `ObolStoreModal`. Packs in `src/data/obolPacks.ts`; the stores set prices
- Only `PACKS_ON_SALE` are shown and fetched (1.3 sells just the small pack). The rest stay in `OBOL_PACKS` so old purchases still pay out
- `src/lib/purchases.ts` wraps RevenueCat. It needs a RevenueCat key and sign-in (`providers()`), or the store is hidden. Dev builds (`__DEV__`) skip it unless `EXPO_PUBLIC_DEV_PURCHASES=1`, for sandbox purchases in a development build. `purchases.web.ts` is a pretend store: open the web dev build with `?obols`
- Bought Obols are paid only in `payOut`, from RevenueCat's customer record, through `obolStore.payPurchase(transactionId, obols)`. `obolStore.transactions` makes each pay once; `unpaidPurchases` skips purchases older than this install (`purchasesFrom`, device only), which come back with the cloud save. Never use `grantObols` for purchases
- Cloud merges count a transaction paid on both phones once; dropping a save moves its bought Obols to the one kept (`carryPurchases`)
- `whatsNewItems` only announces cloud saves and the Obol store in builds that have them

### Tonight-Only Tips

- A tip puts extra gold at an older open location (below the best open one, never the Mint) for the next heist only
- Tips roll a heist ahead into `upcoming` and go live after the next heist (`advanceTips`); only the Planning Room's Casing Reports shows the upcoming one
- Rules live in `src/utils/tips.ts`, numbers in `src/constants/tipBalance.ts`, copy in `src/constants/tipStories.ts`; App and the sim both use them
- After each recorded heist `tipStore.afterHeist` expires the active tip, or rolls one once the gap has passed
- Bonus = median payout of the last 10 heists (tip gold excluded), never below the best open location's floor, rounded to 250
- Paid only when the heist is won (a buyout counts), added on top of the haul with no multipliers; stored as `HeistRecord.tipBonus`
- Shown on the location's Job Board card and on Game Over. Sim bots take tips when `ShopPolicy.followTips` is set

### Second Chance (Act 3)

- When the escape is lost and the player can afford an option, App shows `SecondChanceScreen` (`act3-second-chance` flow) before Game Over
- Slip the cuffs (2 Obols, once per heist) replays Act 3 from a fresh deal with the Act 3 perks the first try used handed back and on again (`retryPerkIds`; App and the sim diff the inventory around the first deal), so each is still spent once, and keeps the Act 1 and 2 loot. Pay the ferryman (5 Obols) counts as escaped and pays 100%
- Rules live in `src/utils/secondChance.ts`, shared by App and the sim. The heist's `won` = escaped or bought out; `act3.won` is the escape game itself
- A bought escape earns full base Notoriety but never the clean-escape bonus
- Players with too few Obols skip straight to Game Over, unless the Obol store has prices and the haul beats the median of their recent wins (`worthRescuing`, from the third win on; `shouldOfferSecondChance`'s `canPitch`). Then the ferryman himself sells `RESCUE_PACK` (the smallest pack, which must cover his fare) in place; paying him is still a second tap. Get Obols opens the full store

### Screens

- `HomeScreen` — Start heist, access hideout
- `SneakInScreen` — Act 1 gameplay
- `Act1BridgeScreen` — Score/timing bonus display between acts
- `VaultScreen` — Act 2 gameplay
- `Act2BridgeScreen` — Vault breakdown, gold calculation
- `EscapeScreen` — Act 3 gameplay
- `GameOverScreen` — Final summary, heist record
- `HideoutScreen` — Hub: Crew, Rooms, The Practice Table, The Ledger (opens at Notoriety L2)
- `HideoutRoomsScreen` — Build Hideout room tiers (see Hideout Rooms)
- `PracticeTableScreen` / `PracticeResultScreen` — Replay any built game from an open location with no stakes (see Practice Table)
- `LedgerScreen` — Notoriety bar, lifetime stats (Mint escapes as "Marks in the Ledger", `mintEscapes`), Heist History and replay of every story chapter seen (`src/utils/chapters.ts`)
- `LastPageScreen` — Chapter Six (`src/constants/lastPage.ts`), shown once on Home after the first Mint escape (`notorietyStore.lastPageSeen`). Points toward Retirement; it is not the ending
- `WhatsNewScreen` — What's new in this release (`src/constants/whatsNew.ts`), shown once on Home, before the Calling Card, until `whatsNewSeenVersion` matches `WHATS_NEW.version`. A fresh install (no heists when the stores hydrate) is marked as having seen it. Pre-1.1 players (`returningPlayer`, none seen) also get `WHATS_NEW_1_1`. A new release bumps the version and rewrites the items
- `CrewIntroScreen` — A crew member's story, shown on the Crew tab right after they're hired (opening a card before that shows the dossier)
- `NotaryLetterScreen` — The Notary's letters (`src/constants/notaryLetters.ts`), each shown once on Home and replayable in the Ledger: `CREW_LETTER` at `CREW_HIRE_LEVEL` opens the Crew tab; `HIDEOUT_LETTER` opens the Hideout tab when a target needs it
- `GearUpScreen` — The Notary's offer before each heist: "The Notary's Picks" (`notaryOffer` in `marketRules.ts`: up to `NOTARY_OFFER_SLOTS` (2) perks for tonight's games, one per act while another act has one, never one already packed; App rolls it in `offerGearOrLaunch`) and "Already Packed" (owned perks that work tonight). Shown when the offer is non-empty or a packed perk works tonight; the first offer shows the Notary's `BlackMarketIntroScreen` first. Tier 2 perks join the offer at L5
- `CrewScreen` — `mode="hire"` is the Crew tab (shown from L8): every crew member, hired or for hire, with empty chairs for specialists not met yet. `mode="roster"` is the Hideout's Crew tile: hired crew only, with who's ready and who's resting
- `HistoryScreen` — Past heist records and lifetime stats (opened from the Ledger)
- `DevelopmentScreen` — Dev tools to launch individual acts, reset data

### Celebrations
- Numbers in `src/constants/celebrationBalance.ts`, copy in `celebrationCopy.ts`. Keep the big ones rare
- `CelebrationOverlay` is a big moment over an act screen (title, coins, fanfare, buzz; Continue or a tap anywhere moves on): the Bank's Perfect Crack uses it. `CoinBurst` plays once on mount and shows nothing with Reduce Motion (`useReduceMotion`); `useCelebrationCue` is the fanfare and haptic
- Game Over counts the payout as a ledger under the big number (`PayoutReveal`, `PayoutLedgerRow`, `payoutSteps` / `countAt` in `src/utils/payoutCelebration.ts`): the three acts, then adjustments, then gold paid up front, which never moves the big number (that is the gold paid out) and closes on Taking home. Each line lands with a buzz; losses are red and Left behind is highlighted. A big loss gets a stamped `commiseration` (`LOSS_TIERS`, `LOSS_COPY`). A tap skips the count, the rest of the summary waits for it, and a level-up shows after it
- `haulCelebration(heist, previousRecords)`: only wins. The tier (Nice Take 1.4×, Big Score 2×, Legendary Haul 3×) compares the haul, without tip gold or the Bankrolled cut, to the median of the last 10 wins, from the fourth win on. The record (best at the location, or ever) uses total gold and needs an earlier win there
- The house style is the stamp (`Stamp`: slams its children onto the page, once) on Game Over. No separate animated scenes
- `GetawayBanner` tops Game Over when the escape game itself was won (not when bought out): a stamp for how close it was and the margin. `getawayMood` / `getawayGapText` (`src/utils/getaway.ts`): By a Whisker when one more police move would have caught you (`escapeGap === 1`, set by the store on the winning move; one trick short in The Chase; within a section in the Sewers), else Never Saw You when `isCleanEscape` (the Clean Escape bonus rule), else Getaway!. It plays the win fanfare (`useGetawayCue`), so act screens don't
- `HonorStamps` follow the payout: one per act played perfectly (`heistHonors` in `src/utils/honors.ts`, copy in `HONOR_COPY`), kept on a loss, and The Perfect Heist when both are perfect and the escape was won. A new Act 1 or 2 game needs a case and copy
- Development has Game Over: Legendary + Perfect Heist and Game Over: Caught buttons; its plain Game Over rolls a random getaway

### Practice Table
- App plays one act through the normal act routing with `practice` set: `practiceRunConfig` puts the game in its act, crew are cleared, no perks are selected
- Each act end handler checks `practiceRef` first and goes to `practice-result`: no record, gold, Notoriety, Obols or crew streaks
- Perks reach the act through `initGame`'s perk ids, which App leaves empty at the Practice Table. `PracticeContext` (`src/hooks/practiceContext.ts`) tells components they're at the table (e.g. `useInsideContact` hides the redeal chip)
- A new act variant shows up on the table once it's in `BUILT_VARIANTS` at an open location (`src/utils/practice.ts`); its end handler needs the practice branch

## Key Game Mechanics

### Act 1 — Sneak In
- Player has 10 cards in hand; 4 areas with numeric targets (4–20)
- Drag cards to areas; solved when cards in area sum to target
- 2 failed combos allowed per area before soft lock
- Timer starts at 2 minutes; Quick Fingers starts the first area solved
- Score: time remaining bonus (0–500) × crew multipliers

### Act 2 — Crack the Vaults
- Deck flips one card at a time; player assigns to one of 4 vaults
- Vaults bust if sum exceeds target; stand to lock a vault
- Aces can be 1 or 11 (prompt appears in `ace` phase)
- `fuzzy-math` perk: bust line moves to target+3, and landing up to 3 over still counts as exact
- `all-in` perk: doubles the vault targets (no score multiplier)
- Old records may carry `offshoreAccountActive` (the Offshore Account perk is gone)
- Score: vault sum × 10, exact hits = 2× (3× with Deadlock, whose exact zone also extends to target−3)
- Bishop: the largest exact vault pays 6× its sum
- Multipliers never stack: an exact vault pays its single largest multiplier (exact ×2, Deadlock ×3, Bishop ×6)
- Exact-zone and vault gold rules live in `src/utils/vaultRules.ts` — store, UI, payout and sim all use it

### Act 3 — Escape
- Player and police start on a 7-step path (`pathLength`); player at 6, police at 7, exit at 1. Ex Machina starts the player at 5; False Trail makes the path 8 with the police at 8
- Player melts cards (sets of same rank, or runs of consecutive ranks) to advance
- Police auto-advance; alert level rises on discards and triggers extra police moves
- `fingers` crew: guarantees a valid meld exists when drawing
- `jinx` crew: 80% gold payout on loss (default: 33%)

### Player luck
- Good deals and timely rescues keep players winning more often without touching payouts. Constants are marked "Player luck" in each balance file; the sim plays with them on
- Deals use `shuffleUntil` (`src/data/deck.ts`): real shuffles, repeated until the hand is good enough
- The Bank: 15% of vault flips after the third bring up a card that finishes an open vault (`vaultBalance.ts`); 25% of Escape draws that would leave no match find one. Sneak In has none
- Act 2 luck at the Bank is rolled with the deal (`luckyFlips`), never during play, so Blueprints and `?clip=` replays still match
- The Showroom: 15% of blind second flips find the match, only between cards nobody has seen (`seen`). Rooftop Run: the opening hand holds at least 3 cards that play on the starter

### The Jewelry Store (balance in `src/constants/jewelryBalance.ts`)
- **The Showroom (Act 1):** memory match, 8 pairs, 105s clock. Each mismatch raises the alarm; 10 trips it (pays like a timeout). Timing tiers differ from Sneak In. Knuckles shows 6 cards; Magpie previews every card for 3s; Penlight flashes every card for 2s at the deal
- **Jewel Cases (Act 2):** three video-poker hands, hold then draw once. `dealCase` reshuffles until the hand has something to build on: three of a kind (35%), one card short of a straight or flush (15%), or at least a pair. The last draw is the best of `JEWEL_DRAW_TRIES` (3). Paytable in `src/utils/pokerHands.ts`. Bishop pays the best case 2.5×, Morrow pays pair-or-better 1.5× (never stacked); Deadlock pays a one-short straight/flush as Two Pair. Second Draw gives every case two draws; Paste Swap makes deuces wild
- **Rooftop Run (Act 3):** Crazy Eights race against the police on a shared pile. Each play moves one roof (player 9 → exit 1, police start at 11). Drawing raises the alert; 2 draws move the police. If you draw with no play and still have none next turn, the second draw is always playable and your turn stays (`stuckDraw`); the alert still rises. Spider: off-suit rank matches move two roofs. Fingers: draws a playable card. Wild Card adds a wild 8 to the opening hand; Fire Escape fires the first time you draw with no play: draws until playable, no alert, your turn stays (`perkNotice`)

### The Casino (balance in `src/constants/casinoBalance.ts`)
- **Player luck** ("Player luck" constants): every Disguise shoe holds at least 6 ranks three or four times over in the 25 cards that get placed, the opening Chase hand holds at least 4 jacks or better (both `shuffleUntil` in `src/data/deck.ts`), and 40% of Tumblers calls about to jam find a right card instead (`luckyDeck`). Keeps the Casino paying more than the Jewelry Store
- **The Disguise (Act 1):** place dealt cards one at a time on a 5×5 grid; every row and column scores as a poker hand (`src/utils/disguiseRules.ts`). 90s clock from the first placement; a score under the pass mark means you're spotted (pays nothing). The deck is the whole shoe, so the act ends when the grid fills. VIP Lanyard doubles one line picked before the deal. Knuckles shows the first 5 cards; Velvet always shows the next
- **Tumblers (Act 2):** call higher or lower against the face-up card to click a safe's tumblers; bank a safe or crack it at the top of its ladder; a wrong call jams it. Feather Touch and Deadlock make ties push; Whisper forgives the first failed call; Spare Pick catches the first jam (the safe reopens at 0 clicks, `TumblerFlip.picked`); Bishop pays the richest cracked safe ×2.5
- **The Chase (Act 3):** trick-taking against the police; trumps follow a 4-suit route that changes every 3 tricks. Win 6 tricks to escape, lose 5 to be caught. Nitro makes a trump win count twice; Head Start opens with one trick won; Fingers swaps in a trump at each route change; Wheels shows the next route and which suits the police can follow

### Perk Patterns
Every perk is passive and goes to work on its own, in one of three ways:
1. **Starts on**: changes the deal in `initGame` (Quick Fingers, Ex Machina, False Trail, Wild Card, Head Start, Smudge Powder, Smoke Bomb, Penlight)
2. **Always on**: a rule for the whole act (Fuzzy Math, All In, Second Draw, Paste Swap, Feather Touch, Nitro, Bypass Loop, Code Book, VIP Lanyard)
3. **Fires itself**: waits for its moment, fires once, shows a notice, then its chip dims (`perkChip(id, spent)` in `src/utils/buffInfo.ts`): Spare Pick, Fire Escape, Rat Bait

The store removes the inventory item in `initGame` when it turns the perk on. There are no activated tools and no buff phases.

Players are told when perks work (`usePerkCallout` in `src/hooks/usePerkCallout.ts`, `PerkCallout` banner, copy in `src/constants/perkCallouts.ts`): a "Working tonight" callout lists the act's perks once when the deal lands (`holdDeal` keeps it back during the Showroom preview), and a "Perk fired" callout shows when a fires-itself perk's ready flag goes from true to false (`newlyFired`); its chip then pulses (`BuffChipBar pulseId`). Every act screen calls the hook and renders `<PerkCallout>` last in its root view. A new perk needs a line in `PERK_DEAL_LINES` (and `PERK_FIRED_LINES` if it fires itself); stores carry no notice text

### Gold Economy
- Earn gold completing heists (varies by act scores)
- Spend on perks (single-use, bought from the Notary's offer in Gear Up) and crew (permanent unlocks)
- The Notary's offers start at Notoriety L3 (Tier 1 with them) and Tier 2 perks join at L5 (`BLACK_MARKET_LEVEL`, `MARKET_TIER_LEVELS` in `marketItems.ts`). Saves that paid the old entry fee or unlocked a tier with gold keep it (`src/utils/marketRules.ts`)
- Crew are hired with gold on the Crew tab once the Notary's letter arrives at `CREW_HIRE_LEVEL` (8); specialists also wait for their location. `crewMet` / `crewHiringOpen` in `src/utils/crewRules.ts`. Crew have no levels of their own, and the ladder shows hiring as one milestone. Crew hired on old saves keep their seat
- The Hideout opens at Notoriety L2 (`hideoutOpen` in `crewRules.ts`): 20,000 gold (`HIDEOUT_PRICE`), in every release. The Notary's key intro shows once (`settingsStore.hideoutIntroSeen`, which old saves get from `hideoutPurchased`)
- Each regular crew member and Jewelers and Casino specialist has a story (`src/constants/crewStories.ts`; the Museum's need one before their location is released), shown by `CrewScreen` on hire; seen stories live in `crewStore.introsSeen`. Build it with `crewStory(id, hiredIds)` (`src/utils/crewIntros.ts`): the Notary introduces the first one hired, then a semi-random member already on the crew does, worked out from the order of `crewStore.unlockedIds` (never reorder it). The opening is the introducer's line in `CREW_VOUCHES`, or a `histories` entry when the two share a past. A new crew member needs a `CREW_VOUCHES` line
- `__DEV__` mode: all prices set to 1 gold

### Crew Streak System
- Crew can work 2 heists in a row, then rest 2 heists; up to 2 crew per job
- The Bunk Room changes these numbers: `crewShift(roomTiers)` in `src/utils/hideoutRules.ts` gives `maxCrew`, `maxStreak`, `restHeists`. `crewStore.recordHeistEnd`, `isCrewAvailable`, the crew picker and the sim's `pickCrew` all use it
- Tracked in `consecutiveHeists` / `restHeistsRemaining` in crewStore

### Hideout Rooms (gold sinks)
- Rooms in `src/data/hideoutRooms.ts`: three tiers each, bought in order once the room's Notoriety level is reached; rules in `src/utils/hideoutRules.ts`; tiers in `hideoutStore` (`buyRoomTier` charges `historyStore.spendGold`)
- **Workshop (L3):** Bench sells any offered perk in a 5-pack for the price of 4 (Gear Up); Supplier drops one free perk after each heist; Salvage gives each perk used in a won heist a 1 in 4 chance to come back. App rolls the drop (`workshopReturns`) when Game Over opens, shows it there, and applies it with `hideoutStore.applyDrop` when the heist is recorded; the sim calls `hideoutStore.afterHeist` (roll + apply). Both pass the items used (`itemsUsed` of the inventory at launch vs now)
- **Bunk Room (L8):** Cots (rest 1 heist), Rotation (3 in a row), Third Bunk (3 crew)
- **Planning Room (L4):** Casing Reports shows `tipStore.upcoming` on the Job Board; Blueprints shows part of tonight's Act 2 in Gear Up (`act2Blueprint` in `src/utils/blueprints.ts`); Inside Contact adds a redeal chip to Act 1 (`useInsideContact`, each Act 1 store's `redeal()`, only before the first move, never at the Practice Table)
- App deals Act 2 from a per-heist seed (`act2SeedRef`, `withSeededRandom` in `src/utils/seededRandom.ts`) so the Blueprint matches the real deal. A new Act 2 game needs a case in `act2Blueprint`, and no perk or crew may draw from `Math.random` before its shuffle; a new Act 1 game needs a `redeal()` and the chip
- **Armory (L8):** one tier (The Cage, 10k) opens crew gear (`src/data/crewGear.ts`): one permanent piece per crew member, bought in the Armory's card once that member is hired (`hideoutStore.buyGear`, `canBuyGear`). Gear works only when its crew member is on the job: act stores read `gearActive(id, crew)` in `initGame`, payouts take a flag (`goldWatchActive`, `signetActive`) that App and the sim pass. Numbers in `src/constants/gearBalance.ts`. `CrewPortrait showGear` badges geared crew. Built: Signet Ring (Bishop, vaults), Gold Watch (Tico, Sneak In/Showroom), Field Notebook (Knuckles, Sneak In/Showroom/Disguise), Pocket Mirror (Magpie), Velvet Tray (Morrow, Jewel Cases redraw), Grappling Line (Spider, Rooftop), Sleight Glove (Velvet, Disguise), Lucky Coin (Jinx: `HeistRecord.luckyCoinApplied` pays full base Notoriety on a loss), Tension Wrench (Deadlock, vaults: `Vault.wrench` keeps the pull through Ace flips), Second Ear (Whisper, Tumblers), Scanner Radio (Wheels, Chase: `routeDelay`; read the route through `routeTrick` / `currentTrump`, never `trickNumber` alone), Marked Deck (Fingers: Escape's `marked_return` and Rooftop's `marked_pick` phases). Gear chips and info rows use `gearChipInitials` / `gearInfo` (`src/utils/buffInfo.ts`). `roi` mode measures each piece against its crew member alone
- **Trophy Room** (free, a Hideout tile; `TrophyRoomScreen`): cosmetics only, all bought with gold (paid cosmetics will be a separate premium set). Data in `src/data/cosmetics.ts`, rules in `src/utils/trophyRules.ts`. Each location's shelf spot shows wins and best haul from history once it has a win, and then sells that location's display piece (`hideoutStore.trophies`, `buyTrophy`). Card backs (`cardBacks`, `cardBack`, `buyCardBack`, `selectCardBack`; House Red is free) are drawn in code by `CardBack` (`src/components/CardBack.tsx`, colors in `theme.cardBacks`); every face-down card must render `CardBack`, never `theme.colors.cardBack`. Owned pieces show on Home (`TrophyShelfRow`, `shelfRow`). Filling the shelf (every released location's piece, `shelfComplete`) gives and deals the Collector's Mark back (`shelfReward`, never sold or in `cosmeticsForSale`): `claimShelfReward` runs on the last `buyTrophy` and when the Trophy Room opens, and it is kept when a later release adds a location
- Sim campaigns build rooms in `ShopPolicy.roomPriority` order whenever a tier's price fits banked gold, and count the Bench as its discount only (buying packs changes how the bot stocks up, not what the room is worth). With `ShopPolicy.buyCosmetics`, once no room tier or gear piece is left to buy, they buy Trophy Room cosmetics cheapest first (`cosmeticsForSale`), counted as `spend.cosmetics`

## Coding Conventions

### TypeScript
- Strict mode enabled; no `any` except in legacy areas
- Types defined in `src/types/` — import from there, not inline
- Phase unions as string literals: `type MyPhase = 'idle' | 'active' | 'done'`
- Card instances tracked by `instanceId` (uuid) to distinguish identical cards

### Component Structure
```tsx
// Props interface at top
interface Props {
  onComplete: (result: Result) => void;
}

export default function MyScreen({ onComplete }: Props) {
  // Zustand selectors inline — one selector per value to minimize re-renders
  const phase = useMyStore(s => s.phase);
  const doAction = useMyStore(s => s.doAction);

  // Local state (animations, UI flags) with useState
  // Side effects with useEffect
  // Render
}
```

### Store Actions
- Action names: verb + noun (`activateInsideSwitch`, `completeSwitchMove`, `burnVaultCard`)
- Always validate preconditions at the start of an action before `set()`
- Use `get()` to read current state within an action
- `initGame()` fully resets all state — call before starting an act

### Styling
- Always use `theme.ts` tokens — never hardcode colors, spacing, or font sizes
- `StyleSheet.create()` for static styles
- Inline styles only for dynamic values (e.g., `{ opacity: animated }`)
- Color palette: green primary (`#2d6a4f`), gold accent (`#f4d03f`), white text

### Naming
- Types/interfaces: PascalCase (`VaultCard`, `ReckoningPhase`)
- Functions/variables: camelCase (`cardValue`, `computeSum`)
- Constants: UPPER_SNAKE_CASE (`TOTAL_TIME_MS`, `ESCAPE_PATH_LENGTH`)
- Files: camelCase for stores/utils, PascalCase for components/screens

## Playthrough Bot

`npm run sim -- --help`. A headless bot drives the real stores to measure difficulty and the gold economy (entry: `scripts/sim/run.ts`; engine: `src/sim/`).

- Modes: `fresh` (no perks/crew), `roi` (paired same-seed runs per item/crew), `progression` (fresh account + shopping policy), `all`
- Skill levels live in `src/sim/profiles.ts`; Act 1 timings are estimates — calibrate before trusting Act 1 gold
- Gold math is shared with the app via `src/utils/heistPayout.ts` — change payouts there, never inline in `App.tsx`
- Each act is reseeded independently per heist so ROI comparisons stay paired
- `--location <id>` runs heists at a location; unbuilt locations are refused. Campaigns climb only released locations unless `--unreleased` is set or a held-back location is pinned
- `scripts/sim/modifiers.ts` measures each job modifier: paired same-seed heists at the game's home location, with and without it (`runHeist`'s `modifiers` override)
- Progression campaigns climb to the best open location whose fee is at most 25% of banked gold (`pickLocation`); `--location` pins one instead
- **Idle gold** (`src/sim/idleGold.ts`): after shopping each heist, gold is idle when banked gold is over 3× the cheapest permanent purchase on offer (crew met but not hired, open room tiers, buyable gear, cosmetics; perks never count). With nothing on offer it is idle only once no Notoriety gate is left (`LAST_PURCHASE_LEVEL`). Progression reports it per phase and for the first 100 heists, both for all sinks and for the core sinks (crew, rooms, gear). Purchases the bot's policy never makes (crew outside `crewPriority`) still count as on offer
- Obol spending follows an `ObolPolicy`: none in `fresh`, retry + buy out hauls of 2,000+ in `progression`; `roi` reports gold per Obol for each option
- A new act variant needs a bot driving its store, a profile entry in `profiles.ts`, and a case in `playActNVariant` in `src/sim/heist.ts`
- Campaigns buy from the Notary's offer each heist (`buyNotaryOffer` in `modes.ts`, its own RNG stream): the bot takes offered perks in its `itemPriority` order (default `DEFAULT_ITEM_PRIORITY`) within `consumableBudgetFraction` of banked gold, counted as `spend.consumables` and `campaign.offers`. `perkUseRate` reports packed perks per heist
- `--location` pins fresh and roi runs (default `bank`); progression campaigns pick locations themselves unless it is given
- Output JSON goes to `sim-results/` (gitignored)
- Bots draw from `botRandom()` (`src/sim/rng.ts`), never `Math.random`: `withActSeed` gives each act a game stream (Math.random, read by the stores) and a separate bot stream, so a deal and every store draw depend on the seed alone

### Video clips
- `npm run highlights` (`scripts/sim/highlights.ts`) tags Bank heists that tell a story and logs every bot move (`src/sim/actionLog.ts`, cards named by `cardLabel`). Clips are made in `~/code/marketing/card-heist-videos/`
- The web dev build opened with `?clip=<seed>` deals what the sim dealt (`src/utils/clipMode.ts`: the run from `deriveSeed(seed, 0)`, act N from `deriveSeed(seed, N)`) and exposes the act stores on `window.__clip`
- The recorder finds the Bank's cards, areas, vaults, Stand and Ace buttons by `testID` (the card's `cardLabel`, `area-<id>`, `vault-<id>`, `stand-<id>`, `ace-1`/`ace-11`); keep them when changing those screens. `src/sim/__tests__/actionLog.test.ts` checks each act replays from its seed alone

## Persistence

AsyncStorage keys (all stores use `createJSONStorage(() => AsyncStorage)`):
- `solitaire:inventory-v1` — inventory items
- `solitaire:history-v1` — heist records + gold stats
- `solitaire:crew-v1` — crew unlocks & streaks
- `solitaire:settings-v1` — settings flags
- `card-heist:notoriety-v1` — Notoriety XP and level rewards
- `card-heist:obols-v1` — Obol balance and totals
- `card-heist:tip-v1` — Active tip and tip gap
- `card-heist:mint-v1` — Tonight's Mint job and its rerolls
- `card-heist:hideout-v1` — Hideout room tiers
- `card-heist:cloud-v1` — Cloud link and when progress last changed
- `card-heist:tutorials` — tutorial seen flags

Never read/write AsyncStorage directly — go through stores.

## Testing Requirements

When writing new code, always write unit tests before marking the task complete:
- Store actions → `src/store/__tests__/*.test.ts`
- Utilities → `src/utils/__tests__/*.test.ts`
- Components → `src/components/__tests__/*.test.tsx`

### Test Pattern

```typescript
import { useReckoningStore } from '../vaultStore';

function resetStore(overrides = {}) {
  useReckoningStore.setState({
    phase: 'dealing',
    vaults: [...],
    // full default state
    ...overrides,
  });
}

describe('vaultStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetStore();
  });

  test('assigns card to vault', () => {
    resetStore({ currentCard: mockCard, phase: 'assigning' });
    useReckoningStore.getState().assignCard('vault-1');
    expect(useReckoningStore.getState().vaults[0].cards).toHaveLength(1);
  });
});
```

Use `resetStore()` to fully initialize state before each test — never rely on previous test state.

### Test Commands

- `npx jest --no-coverage` — run all tests
- `npx jest <name> --no-coverage` — run a specific test file

Run tests after writing code and fix any failures before finishing.

## Best Practices

1. **Perk consumption:** The act store removes a perk in `initGame` when it turns it on (Bonus Cut: after the payout). Perks never wait on a button.
2. **New perks:** One per act per location at most a couple; prefer "starts on" or "fires itself" over anything the player must trigger.
3. **Auto-draw timing:** `setTimeout(flipCard, 300)` after assigning a card or choosing an Ace triggers the next flip (`prevPhaseRef` in VaultScreen).
4. **`checkGameEnd`** fires after every state-changing action: all vaults terminal OR deck empty → `phase = 'done'`.
5. **PanResponder + stale closures:** Use `useRef` to hold store selectors or callbacks passed into PanResponder handlers to avoid stale closure bugs.
6. **`instanceId`** on every card: required for switch/burn operations to target specific card instances (not just rank/suit).
7. **No direct AsyncStorage calls** in components or screens — route through stores.
8. **`__DEV__` guards:** Perk/crew prices are set to 1 in dev mode — don't remove or the store data won't be real.
9. **Solution guarantee:** Act 1 `initGame()` algorithmically ensures at least one valid solution exists for the generated puzzle.
