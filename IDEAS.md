# Balance ideas

Why: a run reached boss 38 with a score of 10^8476 against a target of 10^44, using a five of a kind of duplicated magnet cards with 9+ replays each. The goal is that a run ends by itself at some point, without capping how far upgrades can stack.

The main cause was a money loop: Gilding ($1 when scored) paid again on every Loop replay, and that money bought more Loops and copies.

## Being tried
- **Gold cards instead of the Gilding badge.** A separate $2, $3 or $4 card. It can't be played, upgraded or duplicated. When you play a hand, each gold card left in your hand pays and is discarded, so it pays at most once per boss. Discarding it yourself pays nothing.
- **Each gold card that pays also discards your strongest card left in hand** (most upgrades, then highest rank), against stalling. Switch it off with `goldDiscards: false` in `RULES` to compare.
- A gold card costs what it pays, plus $1 for each one already bought.
- **Duplicate priced by what it copies:** $5 + half the price of the card's upgrades (`copyShare` in `RULES`). A price that only doubles ($10, $20, $40...) would still make it cheap to copy one monster card at the end. Chips gained from Growth count too.
- Tip Jar rolls once per card in a hand, not again on every Loop replay. It was a small version of the Gilding problem.

Gold cards felt fine in a real run (boss 13, $31): shredding most other cards gives about one in hand every round.

Simulated with gold cards: no runaway runs (34% before), and the median run ends at about the same boss. But a gold card pays only about 1 boss in 4 early on, and 1 in 10 later, because it has to be in hand while you play. So it doesn't fix the tight early money. If it feels too weak when playing: higher payouts ($4-$6), or show it in the shop more often (`weight` in `js/content.js`).

- **A small shop:** 2 jokers and 2 other offers (hand levels and card upgrades mixed) instead of 3 + 3 + 3, and rerolls change only the jokers. Targets climb more slowly to make up for it. `shopJokers`, `shopOffers` and `target` in `RULES`. Workshop stays at $10 for now, although +1 card upgrade is worth more in a small shop.

## Not built yet
Prices and shop:
- The reroll price never resets, it keeps going up through the whole run.
- Loop, or all card upgrades, cost more with each one bought. +30% each time worked in simulations, doubling was too harsh.

Five of a kind is always the best plan, which gets boring:
- A boss (from around boss 10) where only the first card of each rank scores.

Jokers feel weak next to card upgrades later on:
- Being tried since version 7: buying a joker again makes it count one more time, with steeper targets. In a version 6 run that beat 44 bosses, the final hand without any jokers would still have beaten boss 40.
- Make them scale better. Removing them is not the plan: simulated runs without jokers ended at boss 7 instead of 12.

A fixed end (e.g. 15 bosses, highest profit wins): the least liked option. Maybe a separate mode.

## Keep in mind
- Money is tight at the start of a run. Changes against late money must not make that worse.
- Simulated results (150 runs each, a player copying the build above). "Runaway" is a hand over 10^2000 before boss 60:

| Change | Runaway runs |
|---|---|
| None | 31% |
| Reroll price never resets | 21% |
| Duplicate at $10, doubling | 14% |
| Duplicate at $5 + half the value of the upgrades | 19% |
| Gilding pays once per hand | 8% |
| All upgrades +30% per purchase | 5% |
| Reroll + Duplicate by value + Gilding once per hand | 0% |
