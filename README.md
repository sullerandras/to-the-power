# To the Power

A poker roguelike where each hand scores **chips × mult ^ exp**. Beat an endless line of bosses.

Open `index.html` in a browser. Nothing to install. To put it online, upload `index.html`, `manifest.webmanifest`, `js`, `css` and `assets` to any web host.

On a phone, use Menu > Full screen, or open it from its web address and choose "Add to Home Screen" in the browser to start it like an app.

Keys: `1`-`9` select cards, `Enter` play (or skip the scoring), `D` discard.

## Changing the game
- **Rules and balance:** `RULES` at the top of `js/core.js` (e.g. `expEvery: 10`, boss targets, prices of levels).
- **Jokers:** add an entry to `js/jokers.js`; the options are described at the top of that file.
- **Bosses, card upgrades and permanent upgrades (with their prices):** `js/content.js`.
- **Pictures:** replace any file in `assets/`. `node tools/make-art.js` draws the missing ones; `--force` redraws all of them, including ones you replaced.

## Checks
- `node --test tests/core.test.js` tests the rules.
- `node tests/sim.js 200` plays 200 simulated runs and prints how far they get. Try a rule change without editing: `node tests/sim.js 200 '{"reward":8}'`. Add `noperks` at the end to play without permanent upgrades.

## Design decisions
- No small/big blinds: every round is a boss with a twist, forever. The shop shows the next one, and it can be swapped for $10, then $20, $30... (the price resets in the next shop).
- Every 10th level of a hand type adds +0.1 exp. Otherwise exp comes only from rare and legendary jokers and the rare Power Rune card upgrade.
- Card upgrades stack without limit on the same card.
- Permanent upgrades (hand size, joker slot) are in every shop with no limit on how many you buy, so spare money always has a use; the rising price is the limit.
- Every shop and reroll offers levels for your most played hand.
- Numbers are never covered by effects, and every scoring step can be found in the score log.
- Dragging cards changes only the current hand; newly drawn cards are sorted in again.

## Next steps
Balance, from the first real playthrough (flush at level 13, boss 16 reached, felt too easy). Proposed, not decided:
- Hand level prices that rise with the level: $2, plus $1 for every 5 levels the hand already has. The 3-level pack for $5 is too cheap.
- Targets that climb faster from around boss 5, tuned with a simulated player that sticks to flushes.
- Check whether piling upgrades onto one card is too strong.

Later: sound, consumable cards, booster packs, unlocks.
