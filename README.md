# To the Power

A poker roguelike where each hand scores **chips × mult ^ exp**. Beat an endless line of bosses.

Open `index.html` in a browser. Nothing to install. To put it online, upload `index.html`, `js`, `css` and `assets` to any web host.

Keys: `1`-`9` select cards, `Enter` play (or skip the scoring), `D` discard.

## Changing the game
- **Rules and balance:** `RULES` at the top of `js/core.js` (e.g. `expEvery: 10`, boss targets, prices of levels).
- **Jokers:** add an entry to `js/jokers.js`; the options are described at the top of that file.
- **Bosses and card upgrades:** `js/content.js`.
- **Pictures:** replace any file in `assets/`. `node tools/make-art.js` draws the missing ones; `--force` redraws all of them, including ones you replaced.

## Checks
- `node --test tests/core.test.js` tests the rules.
- `node tests/sim.js 200` plays 200 simulated runs and prints how far they get. Try a rule change without editing: `node tests/sim.js 200 '{"reward":8}'`
