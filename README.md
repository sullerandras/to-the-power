# To the Power

A poker roguelike where each hand scores **chips × mult ^ exp**. Beat an endless line of bosses.

**Play it now: https://sullerandras.github.io/to-the-power/** (GitHub Pages publishes every push to `master` there, usually within a few minutes)

Or open `index.html` in a browser. Nothing to install. To put it on another web host, upload `index.html`, `sw.js`, `manifest.webmanifest`, `js`, `css` and `assets`.

The Deck tab counts the cards of each suit and rank, and can be sorted by either.

On a phone, tap Deck to see which cards are left, and tap a card there to see what its upgrades do. In the hand and when choosing cards to upgrade, long press a card for this. Use Menu > Full screen, or open it from its web address and choose "Add to Home Screen" in the browser to start it like an app.

From an https address it also works offline after the first visit (`sw.js` saves the whole game). A new version is fetched in the background, so it shows up the second time you open the game. The same goes for `localhost`: reload twice to see a change.

Swipe (or drag the mouse) sideways across the cards to select several at once; start on a selected card to deselect. Drag a card upward to move it.

Keys: `1`-`9` select cards, `Enter` play (or skip the scoring), `D` discard.

## Changing the game
- **Rules and balance:** `RULES` at the top of `js/core.js` (e.g. `expEvery: 10`, boss targets, prices of levels).
- **Jokers:** add an entry to `js/jokers.js`; the options are described at the top of that file.
- **Joker sets:** `BX.SETS` in `js/jokers.js`; `setCopy` in `RULES` is what extra copies add.
- **Decks, bosses, card upgrades and permanent upgrades (with their prices):** `js/content.js`.
- **Sounds:** `js/sound.js`. They are made from tones and noise in the browser, so there are no audio files.
- **Pictures:** replace any file in `assets/`. `node tools/make-art.js` draws the missing ones; `--force` redraws all of them, including ones you replaced.
- **Version number:** raise it in `js/version.js` for every push that changes the game. The game shows it at the bottom of the left panel (on phones: in Menu) and says whether it is the latest published one.
- **A new js or css file:** also add it to `CODE` in `sw.js`, or it won't work offline. New jokers and bosses are picked up by themselves.

## Checks
- `node --test tests/core.test.js` tests the rules.
- `node tests/sim.js 200` plays 200 simulated runs and prints how far they get. Try a rule change without editing: `node tests/sim.js 200 '{"reward":8}'`. Add `noperks` at the end to play without permanent upgrades, `noreserve` to play without reserving offers, or a deck's id (e.g. `twotone`) to play with that deck, or `flush` for players that only go for flushes.
- `node tests/planner.js 100` plays runs with players that have a goal: they pick a plan (a hand type, and whether to save discards) and buy only what helps it more than keeping the money. Prints how far they get and what each joker was worth to them, in $. It uses half the CPU cores; add `last=26` to stop runs at boss 26, because a few very long ones take most of the time. The other options are at the top of the file.
- `node tests/hands.js` shows what each hand type scores at level 1 and how often it beats an early boss in one hand. Try other values: `node tests/hands.js 1000 '{"three":{"mult":2}}'`.

## Design decisions
- No small/big blinds: every round is a boss with a twist, forever. The shop shows the next one, and it can be swapped for $10, then $20, $30... (the price resets in the next shop).
- A hand scores the sum of every hand type it contains, levels and exp included, so a flush that is also four of a kind is never worse than a flush. In `BX.HANDS` each type holds only what it adds to the types inside it. At level 1 the standard hands total what they did before this rule. High card counts only on its own.
- A hand level costs $2, plus $1 for every 5 levels the hand type already has. Three levels at once are $1 cheaper.
- Every 10th level of a hand type adds +0.1 exp. Otherwise exp comes only from rare and legendary jokers and the rare Power Rune card upgrade.
- Decks: beating 15 bosses with one (`unlockAt`) unlocks the next, in the order of the list in `js/content.js`. The run then goes on as usual. Bosses that couldn't hurt a deck (The Rust without ♦) don't appear with it. Jokers that come with a deck can't be sold. New run > Reset progress clears the records and unlocks (not the sound and speed settings), for example after a balance change; it also ends the current run, whose next win would bring the old record back.
- Card upgrades stack without limit on the same card, and Duplicate copies all of them, for $5 plus half of what they cost. Going over the top with this is meant to be possible, but takes luck, see the next point.
- A card upgrade is a lucky draw: you pay, then as many random cards as your hand size are dealt, and you choose from those or skip without a refund. This also goes for Duplicate, Shredder, Promotion and the dyes; Duplicate's extra price is paid only when you choose a card. Before, every upgrade went on the same ace, which was then copied into a Flush Five. Bigger Hand and Deep Pockets help here too. The deal is part of the saved run, so reloading doesn't change it.
- Growth multiplies a card's added chips (Chip Stamps included), but only once per boss. Growing with every score would explode with Loops, and more with stalling. Chips are never raised to exp, and targets climb faster than one Growth, so it can't run away by itself.
- Gold cards replace the old Gilding badge, whose money grew with every Loop. Each pays at most once per boss, and takes your strongest unplayed card with it so that stalling hurts. Old $ badges pay once per hand.
- Magnet only orders the draw pile at the start of a boss. Mentor gives its levels after the hand has scored, so the preview stays right.
- A Mentor card gives its levels once per draw: it is discarded after the play, and each Mentor card raises only one random type of the played hand. Before, two of them could give 64 levels per boss, and slow play with junk hands paid best. If it is still too strong: a higher price for each Mentor already on the card.
- A shop has 2 jokers and 2 other offers, each a random hand level or card upgrade. Rerolls change only the jokers, and the unsold ones they replace don't come straight back (a bought one can), so what a shop sells is limited and finding a Duplicate or Shredder is an event. In exchange the targets climb slowly enough that you can skip offers you don't like.
- Jokers you have can come again (`ownedWeight` in `RULES` makes them more likely). Another copy needs no slot, costs its base price times the number of copies you will have, and makes the joker count one more time: added numbers are multiplied, ×2 mult becomes ×4, then ×8. A growing joker grows as before and its total is multiplied, so upgrading an old one pays best. Mirror's copies multiply with those of the joker it copies. Jokers that are only on or off (Shortcut, Group Photo) come once.
- Sets: 2, 3 or 4 different jokers of the same set give a bonus that replaces the smaller one, so weak jokers stay useful. A set has more members than it needs, so that you build around what the shop offers and not towards one exact combination. Extra copies don't fill the set, but each makes its bonus 20% stronger. Only active jokers count: The Hush can break a set, and Mirror doesn't join one. There is no flush set, because flushes are strong enough.
- Targets climb faster since jokers can have copies.
- Duplicate is meant to be rare (about 1 shop in 16), because it is very strong.
- Each shop offers one random permanent upgrade, which rerolls don't change. All of them in every shop was too easy.
- One offer per run can be reserved, for free. The next shop has it once more, at the same price and on top of its normal offers. Then it is gone. You can move or cancel it until you leave the shop, and it isn't used up if you buy the offer right away. Rerolls leave it alone. Crystal Ball can't be reserved.
- Crystal Ball turns up in about 1 in 3 shops and works for one boss. It shows the real score of the selected cards and what a new order changed, so you can learn what order does. There is no "best order" button on purpose. `BX.preview` gets the score by playing the hand on a copy of the run.
- Numbers are never covered by effects, and every scoring step can be found in the score log.
- Dragging cards changes only the current hand; newly drawn cards are sorted in again.
- Dragging is done with pointer events (`js/drag.js`), not the browser's own drag and drop, which hardly works on phones. The others move aside while you drag, so the order you see is the order you get.
- In the hand, sideways selects and upward picks a card up, because selecting 4-5 cards to discard is far more common than reordering. Jokers can't be selected, so they can be dragged in any direction.

## Next steps
Balance: see [IDEAS.md](IDEAS.md). Also proposed:
- Check whether piling upgrades onto one card is too strong.

Later: consumable cards, booster packs.
