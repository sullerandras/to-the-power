/* All jokers, as data. To add one, add an entry (and optionally assets/jokers/<id>.svg).

   fx: list of { on, if, do }
     on:  play         before cards score
          card         for each scoring card (each retrigger too)
          held         for each card left in hand
          hand         after all cards
          retrigger    asks "how many extra times?"  do: { times }
          discard      cards were discarded
          boss         boss beaten; x.retriggers is how many times cards were retriggered in the winning play
     if:  see CONDITIONS in core.js; use test: x => ... for anything unusual
     do:  chips, mult, xmult, exp, money, grow (adds to the joker's own stored value v)
          Each can be a number, 'v' (the stored value) or a function of x.
   v:     starting stored value. Once owned, the current one is added to the text as "(now +…)".
   Copies: a joker with n copies counts n times. Added numbers are multiplied by n, xmult is applied n times,
          and v grows as with one copy but counts n times. Jokers whose mods are only on or off (true) are sold once.
   now:   S => what it adds at the moment, for jokers that depend on the run; shown the same way.
   shopText: wording before it is bought, if different (use it when v starts above 0).
   mods:  passive rules: handSize, plays, discards, reroll, four, allScore, interestMax      */
(function (BX) {
  'use strict';
  const [SPADE, HEART, CLUB, DIAMOND] = [0, 1, 2, 3];
  const FACES = [11, 12, 13];
  const kinds = c => Object.keys(c.up).filter(k => c.up[k] && k !== 'grown').length;

  BX.RARITIES = {
    common: { name: 'Common', cost: 5, weight: 62 },
    uncommon: { name: 'Uncommon', cost: 7, weight: 27 },
    rare: { name: 'Rare', cost: 10, weight: 9.5 },
    legendary: { name: 'Legendary', cost: 18, weight: 1.5 },
  };

  const suitJoker = (id, name, suit) => ({
    id, name, text: `Each scoring ${BX.SUITS[suit]} gives +3 mult`, fx: [{ on: 'card', if: { suit }, do: { mult: 3 } }],
  });

  // What these jokers add at the moment, per copy; used for scoring and for the text.
  const crowd = S => 3 * S.jokers.reduce((n, j) => n + BX.copies(j), 0);
  const hoard = S => 30 * (S.phase === 'play' ? S.discards : BX.maxDiscards(S));
  const loan = S => 2 * Math.max(0, Math.floor(S.money / 5));

  const common = [
    { id: 'clown', name: 'Class Clown', text: '+5 mult', fx: [{ on: 'hand', do: { mult: 5 } }] },
    { id: 'pebble', name: 'Pet Rock', text: '+45 chips', fx: [{ on: 'hand', do: { chips: 45 } }] },
    suitJoker('gravedigger', 'Gravedigger', SPADE),
    suitJoker('heartthrob', 'Heartthrob', HEART),
    suitJoker('gardener', 'Gardener', CLUB),
    suitJoker('jeweller', 'Jeweller', DIAMOND),
    { id: 'twins', name: 'Twin Act', text: '+8 mult if the hand contains a pair', fx: [{ on: 'hand', if: { has: 'pair' }, do: { mult: 8 } }] },
    { id: 'triplets', name: 'Triplets', text: '+14 mult if the hand contains three of a kind', fx: [{ on: 'hand', if: { has: 'three' }, do: { mult: 14 } }] },
    { id: 'ladder', name: 'Ladder', text: '+110 chips if the hand contains a straight', fx: [{ on: 'hand', if: { has: 'straight' }, do: { chips: 110 } }] },
    { id: 'painter', name: 'House Painter', text: '+12 mult if the hand contains a flush', fx: [{ on: 'hand', if: { has: 'flush' }, do: { mult: 12 } }] },
    { id: 'paparazzo', name: 'Paparazzo', text: 'Each scoring face card gives +30 chips', fx: [{ on: 'card', if: { rank: FACES }, do: { chips: 30 } }] },
    { id: 'level', name: 'Level-Headed', text: 'Each scoring 2, 4, 6, 8 or 10 gives +4 mult', fx: [{ on: 'card', if: { rank: [2, 4, 6, 8, 10] }, do: { mult: 4 } }] },
    { id: 'oddball', name: 'Oddball', text: 'Each scoring A, 3, 5, 7 or 9 gives +30 chips', fx: [{ on: 'card', if: { rank: [14, 3, 5, 7, 9] }, do: { chips: 30 } }] },
    { id: 'minimalist', name: 'Minimalist', text: '+18 mult if you play 3 cards or fewer', fx: [{ on: 'hand', if: { maxCards: 3 }, do: { mult: 18 } }] },
    { id: 'hoarder', name: 'Hoarder', text: '+30 chips for each discard left', now: hoard, fx: [{ on: 'hand', do: { chips: x => hoard(x.S) } }] },
    { id: 'breath', name: 'Last Breath', text: '+15 mult when no discards are left', fx: [{ on: 'hand', if: { noDiscards: true }, do: { mult: 15 } }] },
    { id: 'piggy', name: 'Piggy Bank', text: 'Earn $4 for each boss beaten', fx: [{ on: 'boss', do: { money: 4 } }] },
    { id: 'tips', name: 'Tip Jar', text: 'Each scoring face card has a 1 in 2 chance to give $1, once per hand', fx: [{ on: 'card', if: { rank: FACES, once: true, chance: 0.5 }, do: { money: 1 } }] },
    { id: 'recycler', name: 'Recycler', text: '+1 discard', mods: { discards: 1 } },
    { id: 'crowd', name: 'Crowd Pleaser', text: '+3 mult for each joker you have, copies included', now: crowd, fx: [{ on: 'hand', do: { mult: x => crowd(x.S) } }] },
  ];

  const uncommon = [
    { id: 'echo', name: 'Echo', text: 'Retrigger the first scoring card 2 times', fx: [{ on: 'retrigger', if: { first: true }, do: { times: 2 } }] },
    { id: 'smallfry', name: 'Small Fry', text: 'Retrigger each scoring 2, 3, 4 or 5', fx: [{ on: 'retrigger', if: { rank: [2, 3, 4, 5] }, do: { times: 1 } }] },
    { id: 'encore', name: 'Encore', text: 'Retrigger every scoring card on your last play', fx: [{ on: 'retrigger', if: { lastPlay: true }, do: { times: 1 } }] },
    { id: 'pockets', name: 'Deep Pockets', text: '+1 hand size', mods: { handSize: 1 } },
    { id: 'workhorse', name: 'Workhorse', text: '+1 play', mods: { plays: 1 } },
    { id: 'snowball', name: 'Snowball', text: 'Gains +1 mult for each hand you play while you have it', v: 0, fx: [{ on: 'play', do: { grow: 1 } }, { on: 'hand', do: { mult: 'v' } }] },
    { id: 'mason', name: 'Stonemason', text: 'Gains +5 chips for each card scored while you have it', v: 0, fx: [{ on: 'card', do: { grow: 5 } }, { on: 'hand', do: { chips: 'v' } }] },
    { id: 'shark', name: 'Loan Shark', text: '+2 mult for every $5 you have', now: loan, fx: [{ on: 'hand', do: { mult: x => loan(x.S) } }] },
    { id: 'blacktie', name: 'Black Tie', text: '×2 mult if every played card is ♠ or ♣', fx: [{ on: 'hand', if: { allSuits: [SPADE, CLUB] }, do: { xmult: 2 } }] },
    { id: 'redcarpet', name: 'Red Carpet', text: '×2 mult if every played card is ♥ or ♦', fx: [{ on: 'hand', if: { allSuits: [HEART, DIAMOND] }, do: { xmult: 2 } }] },
    { id: 'shortcut', name: 'Shortcut', text: 'Straights and flushes need only 4 cards', mods: { four: true } },
    { id: 'everyone', name: 'Group Photo', text: 'Every played card scores', mods: { allScore: true } },
    { id: 'student', name: 'Star Student', text: '+2 mult for each level of the played hand type with the highest level', fx: [{ on: 'hand', do: { mult: x => 2 * x.lv } }] },
    { id: 'coupon', name: 'Coupon Clipper', text: 'Joker rerolls cost $2 less', mods: { reroll: -2 } },
    { id: 'spring', name: 'Spring Cleaner', text: 'Gains +1 mult for every 2 cards you discard while you have it', v: 0, fx: [{ on: 'discard', do: { grow: x => x.count / 2 } }, { on: 'hand', do: { mult: 'v' } }] },
  ];

  const rare = [
    { id: 'bond', name: 'Pair Bond', text: '×2 mult if the hand contains a pair', fx: [{ on: 'hand', if: { has: 'pair' }, do: { xmult: 2 } }] },
    { id: 'throttle', name: 'Full Throttle', text: '×3 mult if the hand contains a straight', fx: [{ on: 'hand', if: { has: 'straight' }, do: { xmult: 3 } }] },
    { id: 'monochrome', name: 'Monochrome', text: '×2.5 mult if the hand contains a flush', fx: [{ on: 'hand', if: { has: 'flush' }, do: { xmult: 2.5 } }] },
    { id: 'mirror', name: 'Mirror', text: 'Copies the scoring effects of the joker to its right', copyRight: true },
    { id: 'guard', name: "Queen's Guard", text: 'Each Queen left in your hand gives ×1.5 mult', fx: [{ on: 'held', if: { rank: [12] }, do: { xmult: 1.5 } }] },
    { id: 'kaleidoscope', name: 'Kaleidoscope', text: 'Each scoring card gives ×1.2 mult per different kind of upgrade on it', fx: [{ on: 'card', do: { xmult: x => 1.2 ** kinds(x.card) } }] },
    { id: 'intern', name: 'Power Intern', text: '+0.1 exp', fx: [{ on: 'hand', do: { exp: 0.1 } }] },
    { id: 'pilot', name: 'Ace Pilot', text: 'Each scoring Ace gives +0.04 exp', fx: [{ on: 'card', if: { rank: [14] }, do: { exp: 0.04 } }] },
    { id: 'slowburn', name: 'Slow Burn', text: 'Gains +0.02 exp for each boss you beat while you have it', shopText: '+0.04 exp. Gains +0.02 more for each boss you beat while you have it', v: 0.04, fx: [{ on: 'boss', do: { grow: 0.02 } }, { on: 'hand', do: { exp: 'v' } }] },
    { id: 'finale', name: 'Grand Finale', text: '+0.25 exp on your last play', fx: [{ on: 'hand', if: { lastPlay: true }, do: { exp: 0.25 } }] },
    { id: 'purist', name: 'Purist', text: '+0.15 exp if 5 cards score', fx: [{ on: 'hand', if: { minScoring: 5 }, do: { exp: 0.15 } }] },
  ];

  const legendary = [
    { id: 'theorem', name: 'The Theorem', text: '+0.3 exp', fx: [{ on: 'hand', do: { exp: 0.3 } }] },
    { id: 'ouroboros', name: 'Ouroboros', text: 'When you beat a boss, gains +0.01 exp for each time a card was retriggered in the winning play', shopText: '+0.1 exp. When you beat a boss, gains +0.01 more for each time a card was retriggered in the winning play', v: 0.1, fx: [{ on: 'boss', do: { grow: x => 0.01 * x.retriggers } }, { on: 'hand', do: { exp: 'v' } }] },
    { id: 'infinity', name: 'Infinity', text: 'Gains +0.05 exp each time you beat a boss in one play while you have it', shopText: '+0.1 exp. Gains +0.05 more each time you beat a boss in one play while you have it', v: 0.1, fx: [{ on: 'boss', if: { test: x => x.S.playsUsed === 1 }, do: { grow: 0.05 } }, { on: 'hand', do: { exp: 'v' } }] },
    { id: 'professor', name: 'The Professor', text: '+0.1 exp, and +0.02 more for each level of the played hand type with the highest level', fx: [{ on: 'hand', do: { exp: x => 0.1 + 0.02 * x.lv } }] },
    { id: 'polymath', name: 'Polymath', text: 'Each scoring card with 2 or more kinds of upgrade gives +0.08 exp', fx: [{ on: 'card', if: { test: x => kinds(x.card) >= 2 }, do: { exp: 0.08 } }] },
  ];

  /* Sets: having several different jokers of one set gives a bonus, once per hand, after all jokers.
     tiers: the bonus by number of jokers; the highest one reached counts, not their sum. if, when: a condition, and its wording.
     Every extra copy of a member makes the bonus stronger, by RULES.setCopy. */
  BX.SETS = [
    { id: 'show', name: 'The Show', members: ['clown', 'crowd', 'twins', 'triplets', 'encore', 'finale'],
      tiers: { 2: { xmult: 2 }, 3: { xmult: 4 }, 4: { xmult: 4, exp: 0.2 } } },
    { id: 'climbers', name: 'The Climbers', members: ['ladder', 'shortcut', 'throttle', 'pilot', 'workhorse'], if: { has: 'straight' }, when: ' on straights',
      tiers: { 2: { xmult: 3 }, 3: { xmult: 6 }, 4: { xmult: 6, exp: 0.2 } } },
    { id: 'school', name: 'The School', members: ['level', 'student', 'intern', 'professor', 'polymath', 'theorem'],
      tiers: { 2: { exp: 0.1 }, 3: { exp: 0.25 }, 4: { exp: 0.5 } } },
  ];
  BX.setOf = id => BX.SETS.find(s => s.members.includes(id));

  BX.JOKERS = Object.entries({ common, uncommon, rare, legendary })
    .flatMap(([rarity, list]) => list.map(j => ({ ...j, rarity, single: Object.values(j.mods || {}).includes(true), cost: j.cost || BX.RARITIES[rarity].cost })));
  BX.JOKERS_BY_ID = Object.fromEntries(BX.JOKERS.map(j => [j.id, j]));
  const bonusText = (set, bonus) => [bonus.xmult && `×${BX.num(bonus.xmult)} mult`, bonus.exp && `+${BX.num(bonus.exp)} exp`].filter(Boolean).join(' and ') + (set.when || '');
  // For a joker you have: how far its set is, what it gives now and what the next joker of it would bring.
  BX.setProgress = (S, id) => {
    const set = BX.setOf(id); if (!set) return '';
    const { count, bonus, boost } = BX.setState(S, set), sizes = Object.keys(set.tiers).map(Number), max = Math.max(...sizes), next = sizes.find(n => n > count);
    return `${set.name} ${Math.min(count, max)}/${max}` + (bonus ? `: ${bonusText(set, bonus)}` : '') + (next ? `. With ${next}: ${bonusText(set, BX.boosted(set.tiers[next], boost))}` : '');
  };
  // The whole set, for the shop and the list of all jokers.
  BX.setText = (S, id) => {
    const set = BX.setOf(id); if (!set) return '';
    const have = S.jokers.filter(j => set.members.includes(j.id)).length;
    return `${set.name} (you have ${have}). ${Object.entries(set.tiers).map(([n, b]) => `${n} different jokers: ${bonusText(set, b)}`).join('; ').replace(/(; \d) different jokers/g, '$1')}. +${BX.RULES.setCopy * 100}% for each extra copy`;
  };
  // Pass the stored value (and copies, and the run) for an owned joker; leave them out in the shop.
  BX.jokerText = (def, v, n = 1, S) => {
    if (v === undefined) return def.shopText || def.text;
    const now = def.now && S ? def.now(S) : def.v === undefined ? null : v;
    return (n > 1 ? `Counts ${n} times: ` : '') + def.text + (now === null ? '' : ` (now +${BX.num(now * n)}${n > 1 ? ' in total' : ''})`);
  };
})(globalThis.BX = globalThis.BX || {});
