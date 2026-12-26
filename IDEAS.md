# Balance ideas

The goal is that a run ends by itself at some point, without capping how far upgrades can stack. An early run reached boss 38 with a score of 10^8476 against a target of 10^44, mainly because Gilding ($1 when scored) paid again on every Loop replay, and that money bought more Loops and copies.

## Built, and being tried
How these work and why is in the README, under Design decisions. Here is only what is still open about them.

- **Gold cards** (instead of Gilding): felt fine in a real run (boss 13, $31). Simulated, they ended the runaway runs (34% before) without shortening the median run. But one pays only about 1 boss in 4 early on and 1 in 10 later, so they don't fix the tight early money. If they feel too weak: higher payouts ($4-$6), or a higher `weight` in `js/content.js`. To compare without losing your strongest card: `goldDiscards: false` in `RULES`.
- **Duplicate priced by what it copies** (`copyShare`): a price that only doubles would still make it cheap to copy one monster card at the end.
- **Small shop:** Workshop is still $10, although +1 card upgrade is worth more in a small shop.
- **Copies of jokers** (version 7), because jokers feel weak next to card upgrades later on: in a version 6 run that beat 44 bosses, the final hand without any jokers would still have beaten boss 40.
- **Card upgrades as a lucky draw** (version 8) and **joker sets** (version 14): see the playtests and the next section.

## Joker sets: what to adjust
Planning players, 100-150 runs, stopped at boss 40. The game has the second row now; the other changes below are not built.

| | Mean bosses beaten |
|---|---|
| Without sets | 14.0 |
| With sets | 16.2 |
| With sets and steeper targets, `[2.3, 0.09, 0.0035, 0.12, 1.195]` | 14.0 |
| With a weaker Show (×1.5, ×2.5, ×4) and stronger Climbers (×4, ×8, then +0.3 exp) | 15.1 |

- The Show is by far the easiest: 47 of 100 runs ended with 3 or more of it, against 6 for The School and 1 for The Climbers. Four of its six jokers are common, and its bonus has no condition. With the last row's change: 21 for The Show, 4 for The Climbers.
- The players seldom go for straights, so this says little about a person who does.

Ideas for later: Dawn (♥ and ♦ count as the same suit) and Dusk (♠ and ♣), Stepping Stones (straights may skip one rank between cards), a wild card upgrade.

## Next step: lift the hands below a flush
Do this before changing joker prices, because it changes what jokers are worth.
- Three of a Kind +1 mult and Two Pair +1 mult; Full House and Four of a Kind −1 mult, because they contain the smaller hands. This version is not tested yet. Check with `tests/hands.js` and `tests/planner.js` that flushes stay good and runs don't get much longer.
- Why: boss 1 needs 200. Pair (typically 52), Two Pair (96) and Three of a Kind (162, at most 189) can't reach it in one hand, while Straight (at least 200), Flush (236) and Full House (208) always can. Unused plays pay $1 each, so going for a flush is right: it beats boss 1 in one hand 96% of the time.
- By boss 3 (target 330) a flush does it only 19% of the time and the pairs plan 38%, but one flush level ($2) takes a typical flush from about 290 to 540.
- Tried and far too strong: Three of a Kind +10 chips and +1 mult, Two Pair +10 chips and +2 mult, without lowering the others. The pairs plan then beat boss 5 in one hand 64% of the time instead of 7%.
- Keep the $1 for each unused play: aiming to win in one hand is fun.

## Next: joker prices
What a first copy was worth to the planning players in version 7, before lucky draws and sets, median in $ (150 runs, stopped at boss 26). The order means more than the amounts, which rest on an assumed value of a dollar. Rare and legendary jokers were seen only a few times.

| Joker | Price | Bosses 1-4 | 5-12 | 13+ |
|---|---|---|---|---|
| Class Clown | $5 | 21 | 2 | -1 |
| Oddball | $5 | 44 | 16 | 0 |
| Triplets | $5 | 7 | -1 | -3 |
| Hoarder | $5 | 1 | 1 | -2 |
| Snowball | $7 | 11 | -1 | -2 |
| Small Fry | $7 | 2 | 0 | -3 |
| Encore | $7 | 3 | 0 | -4 |
| Grand Finale | $10 | 3 | 4 | 2 |
| Slow Burn | $10 | 56 | 45 | 13 |
| Purist | $10 | 58 | 40 | 15 |

- Most jokers that add a fixed amount are useless after about boss 5, even for free. Sets have since helped their members: a first Class Clown in bosses 5-12 went from $0 to $26, Encore from -$3 to $26. Lower prices help early; only stronger effects can fix them later.
- Class Clown makes weak hands win. Someone who goes for flushes doesn't need that, so it looks useless to them.
- Proposed prices (a `cost` on the joker in `js/jokers.js`): $3 for Class Clown, Heartthrob, Gardener, Jeweller, Triplets, Ladder, Hoarder and Recycler; $4 for Snowball, Small Fry, Encore and Group Photo; $6 for Grand Finale and Full Throttle.
- Random prices: $1 up or down, and sometimes an offer at half price. A cheap Monochrome may make you change your build. The price should not depend on your build: that would make good finds expensive and give away what is good for you. Selling must then pay half of what was really paid.
- Make growing jokers keep up. Snowball reaches about +30 mult by boss 15, which is nothing next to a few monster cards. For example, let it gain more with each boss beaten.

## Idea to think about: deck jokers
From Cardmare, where each character has its own card that can't be sold or destroyed and is upgraded in the shops. Here: each deck comes with its own fixed joker, with a fixed number of upgrades (3-4) per run, each dearer than the last. The upgrade is always on offer, so you can plan for it. Even a common joker can become strong if you know what its upgrades will cost.

What exists already: Old Flame Deck starts with a Slow Burn that can't be sold, and another copy of a joker makes it count once more at a rising price. But copies come up by chance.

Suggested so far, nothing decided:
- Don't just sell copies. A fixed bonus is worth nothing after about boss 5 (see the joker table above): Class Clown with 4 more copies is only +25 mult, for $70. Design each level, with ×mult or exp in the later ones.
- Its own place, outside the joker slots. Otherwise it hurts Hermit's and Power Deck most.
- At most one level per shop, so late money can't buy everything at once.
- Prices of about $6, $12, $20 and $30.
- Try it with Basic and Old Flame first, before designing all eight.

Examples (first guesses, not simulated):

| Deck | Start | Level 1 | Level 2 | Level 3 | Level 4 |
|---|---|---|---|---|---|
| Basic | +5 mult | +12 mult | also ×1.5 mult | ×2 mult | also +0.15 exp |
| Commoners' | 2-10 give +5 chips | +15 chips | also +2 mult | +4 mult | also +0.01 exp each |
| Merchant's | +1 mult per $5 | +2 mult | also $2 per boss | +4 mult | also +0.01 exp per $5, up to +0.2 |

Open questions:
- Do runs with the same deck start to feel alike? Perhaps the last level is a choice between two effects.
- How much steeper do the targets have to be, now that every run gets stronger?
- Does it count as a joker for Crowd Pleaser, Mirror and The Hush?
- What happens to Old Flame's Slow Burn: does it move out of the joker slots, and can it still get copies?

## Other ideas, not built
- The reroll price never resets, it keeps going up through the whole run. Alone it cut runaway runs (a hand over 10^2000 before boss 60) from 31% to 21%, before gold cards.
- Loop, or all card upgrades, cost more with each one bought. +30% each time worked in the same simulations (5% runaway runs), doubling was too harsh.
- Five of a kind is always the best plan, which gets boring: a boss (from around boss 10) where only the first card of each rank scores.
- Make jokers scale better. Removing them is not the plan: simulated runs without jokers ended at boss 7 instead of 12.
- A fixed end (e.g. 15 bosses, highest profit wins): the least liked option. Maybe a separate mode.

## Keep in mind
- Money is tight at the start of a run. Changes against late money must not make that worse.
- What to keep: broken, stacked builds are wanted, but a run should end at some point. Prices that make you save up for a good purchase are good. Benefits with a visible risk, like gold cards, work well.

## How far to trust the planning players
They typically beat 14 bosses (the players in `tests/sim.js` 12), a few reach 40. Most never build monster cards, so trust them most for bosses 1-12. The worth of Piggy Bank, Tip Jar and Coupon Clipper is a formula in `tests/planner.js`, not a measurement, and Kaleidoscope and Polymath are flattered by the upgraded cards the players imagine having later. Skipping the first shop to save money made no clear difference (13.7 against 14.4 bosses, 60 runs each).

## Playtests so far
- Version 5, small shop, Basic Deck: beat 32 bosses, with Flush at level 102 thanks to two Mentor queens and slow play. That led to the Mentor change.
- Version 6, Two-Tone Deck: beat 44, lost to The Wall with $83 left. No hand level above 19; the power came from five aces of spades with 4-7 Loops each, plus exp jokers. Bosses 34-44 were each beaten in one hand.
- Version 7 (copies of jokers, steeper targets) is aimed at about boss 40 for this kind of play. Still to find out: do jokers feel worth it now, how far does a run get, and does money still pile up?
- Version 8 (card upgrades are a lucky draw: pay, then choose from random cards): quite hard, runs end around boss 16 or 17, but other hands than flushes get used too. Kept as it is for now.
