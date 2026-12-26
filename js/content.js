// Decks, bosses, card upgrades and permanent upgrades, as data.
(function (BX) {
  'use strict';

  /* Decks: what a run starts with. Beating RULES.unlockAt bosses with one unlocks the next in this list.
     suits, ranks   the only ones in the deck (always 4 cards of each rank); random: every card is random
     money, perks, jokers   what you start with; these jokers can't be sold
     mods           passive rules, as jokers have, plus slots (joker slots)
     expEvery       replaces RULES.expEvery */
  BX.DECKS = [
    { id: 'basic', icon: '52', kind: 'note', name: 'Basic Deck', text: 'The normal 52 cards. Nothing extra' },
    { id: 'twotone', icon: '♠♥', kind: 'suit1', name: 'Two-Tone Deck', text: '26 ♠ and 26 ♥, no ♣ or ♦', suits: [0, 1] },
    { id: 'merchant', icon: '$', kind: 'money', name: "Merchant's Deck", text: 'Start with $15 and the upgrades Talent Scout, Workshop and Regular Customer, but earn no interest', money: 15, perks: { jokers: 1, cards: 1, reroll: 1 }, mods: { interestMax: -99 } },
    { id: 'commoners', icon: '2–A', kind: 'chips', name: "Commoners' Deck", text: '40 cards: no Jacks, Queens or Kings', ranks: [2, 3, 4, 5, 6, 7, 8, 9, 10, 14] },
    { id: 'friend', icon: '🔥', kind: 'mult', name: 'Old Flame Deck', text: "Start with the joker Slow Burn. It can't be sold, and fills one of your joker slots", jokers: ['slowburn'] },
    { id: 'hermit', icon: '✋+2', kind: 'held', name: "Hermit's Deck", text: '+2 hand size and +1 discard, but −2 joker slots', mods: { handSize: 2, discards: 1, slots: -2 } },
    { id: 'chaos', icon: '?', kind: 'suit3', name: 'Chaos Deck', text: '52 cards with random ranks and suits, different in every run', random: true },
    { id: 'power', icon: '^5', kind: 'exp', name: 'Power Deck', text: 'Every 5th hand level adds +0.1 exp instead of every 10th, but −1 joker slot', expEvery: 5, mods: { slots: -1 } },
  ];
  BX.DECKS_BY_ID = Object.fromEntries(BX.DECKS.map(d => [d.id, d]));
  BX.deckOf = S => BX.DECKS_BY_ID[S.deckId] || BX.DECKS[0];   // runs saved before decks existed have no deckId
  // beaten: most bosses beaten with each deck, by id.
  BX.deckUnlocked = (beaten, id) => { const i = BX.DECKS.findIndex(d => d.id === id); return i === 0 || (i > 0 && (beaten[BX.DECKS[i - 1].id] || 0) >= BX.RULES.unlockAt); };
  BX.nextDeck = id => BX.DECKS[BX.DECKS.findIndex(d => d.id === id) + 1] || null;

  /* Bosses. from: earliest boss number it can appear at.
     debuff {suit|ranks}, mods (as jokers), halve, exp, muteFirst, noRepeat, needFive, toll, drop, target (multiplier) */
  BX.BOSSES = [
    { id: 'thorn', name: 'The Thorn', text: '♥ cards are disabled', debuff: { suit: 1 } },
    { id: 'rust', name: 'The Rust', text: '♦ cards are disabled', debuff: { suit: 3 } },
    { id: 'frost', name: 'The Frost', text: '♣ cards are disabled', debuff: { suit: 2 } },
    { id: 'eclipse', name: 'The Eclipse', text: '♠ cards are disabled', debuff: { suit: 0 } },
    { id: 'toll', name: 'The Tollkeeper', text: 'Lose $1 for each card played, even below $0', toll: 1 },
    { id: 'thief', name: 'The Pickpocket', text: 'Discards 2 random cards from your hand after each play', drop: 2 },
    { id: 'wall', name: 'The Wall', text: 'Target is 1.6 times higher', target: 1.6 },
    { id: 'mask', name: 'The Mask', text: 'Face cards are disabled', debuff: { ranks: [11, 12, 13] }, from: 2 },
    { id: 'giant', name: 'The Giant', text: '2, 3, 4 and 5 are disabled', debuff: { ranks: [2, 3, 4, 5] }, from: 2 },
    { id: 'vise', name: 'The Vise', text: '−1 hand size', mods: { handSize: -1 }, from: 3 },
    { id: 'desert', name: 'The Desert', text: 'No discards', mods: { discards: -99 }, from: 3 },
    { id: 'clock', name: 'The Clock', text: '−1 play', mods: { plays: -1 }, from: 3 },
    { id: 'judge', name: 'The Judge', text: 'You must play 5 cards', needFive: true, from: 3 },
    { id: 'parrot', name: 'The Parrot', text: 'Repeating a hand type scores 0', noRepeat: true, from: 5 },
    { id: 'axe', name: 'The Axe', text: 'Base chips and mult are halved', halve: true, from: 4 },
    { id: 'hush', name: 'The Hush', text: 'Your leftmost joker is disabled', muteFirst: true, from: 5 },
    { id: 'leveller', name: 'The Leveller', text: '−0.1 exp', exp: -0.1, from: 6 },
  ];
  BX.BOSSES_BY_ID = Object.fromEntries(BX.BOSSES.map(b => [b.id, b]));

  // A steady climb whose slope keeps growing, because exp compounds. See RULES.target.
  BX.target = (n, bossId) => {
    const [start, slope, curve, late, growth] = BX.RULES.target, k = n - 1;
    const l = start + slope * k + curve * k * k + late * (growth ** k - 1);
    const t = BX.B.mul(BX.B.fromLog(l), BX.BOSSES_BY_ID[bossId].target || 1);
    if (t.e) return t;
    const unit = 10 ** Math.max(1, Math.floor(Math.log10(t.m)) - 1);
    return { m: Math.round(t.m / unit) * unit, e: 0 };
  };

  // Gold cards: { gold: dollars, r: 0, s: 4, up: {} }. They sort last and can't be played or upgraded.
  BX.goldText = what => `If left in hand when you play, ${what} pays and is discarded${BX.RULES.goldDiscards ? ', together with your strongest card left in hand' : ''}`;
  // Used by gold cards: the most upgrades, then the highest rank. What Growth has added counts too: about one upgrade for each time it grew.
  const UNIT = { chips: 30, mult: 4, money: 1, retrigger: 1, magnet: 1, mentor: 1, exp: 0.03 }, FACTOR = { xmult: 1.4, held: 1.3, grow: 1.4, grown: 1.4 }, GROWTH = 20;
  const counts = c => Object.entries(c.up).map(([k, v]) => [k, v ? Math.floor((FACTOR[k] ? Math.log(k === 'grown' ? v / GROWTH : v) / Math.log(FACTOR[k]) : v / UNIT[k]) + 1e-6) : 0]);
  BX.upgradeCount = c => counts(c).reduce((n, [, x]) => n + x, 0);
  // What the upgrades on a card cost in the shop, per card. $2 for each time Growth grew, and for the old $ badge, which is no longer sold.
  BX.upgradeValue = c => counts(c).reduce((n, [k, x]) => { const u = BX.UPGRADES_BY_ID[k]; return n + x * (u ? u.cost / u.pick : 2); }, 0);
  BX.byStrength = (a, b) => BX.upgradeCount(b) - BX.upgradeCount(a) || b.r - a.r;

  /* Card upgrades. All of them stack, on any card, any number of times.
     pick: how many of the dealt cards you may choose (see BX.buy).  apply(card, S) changes one card. */
  const add = (k, n) => c => { c.up[k] = Math.round(((c.up[k] || 0) + n) * 1e4) / 1e4; };
  const times = (k, n) => c => { c.up[k] = (c.up[k] || 1) * n; };
  BX.UPGRADES = [
    { id: 'chips', icon: '+30', kind: 'chips', name: 'Chip Stamp', text: '+30 chips when scored', pick: 2, cost: 3, weight: 10, apply: add('chips', 30) },
    { id: 'mult', icon: '+4', kind: 'mult', name: 'Mult Stamp', text: '+4 mult when scored', pick: 2, cost: 3, weight: 10, apply: add('mult', 4) },
    { id: 'grow', icon: '×1.4↑', kind: 'chips', name: 'Growth', text: `+${GROWTH} chips when scored. The first time the card scores in each boss, its added chips grow ×1.4 for good`, pick: 2, cost: 4, weight: 6,
      apply: c => { add('grown', GROWTH)(c); times('grow', FACTOR.grow)(c); } },
    // pick 0: nothing to choose. Its value and price are set when the shop is stocked, see BX.goldCost.
    { id: 'gold', icon: '$', kind: 'money', name: 'Gold Card', text: BX.goldText('it'), pick: 0, weight: 6 },
    { id: 'xmult', icon: '×1.4', kind: 'mult', name: 'Crystal', text: '×1.4 mult when scored', pick: 1, cost: 6, weight: 6, apply: times('xmult', 1.4) },
    { id: 'held', icon: '×1.3', kind: 'held', name: 'Anchor', text: '×1.3 mult while left in hand', pick: 1, cost: 5, weight: 5, apply: times('held', 1.3) },
    { id: 'retrigger', icon: '↻', kind: 'note', name: 'Loop', text: 'Scores 1 extra time', pick: 1, cost: 6, weight: 5, apply: add('retrigger', 1) },
    { id: 'magnet', icon: '🧲', kind: 'money', name: 'Magnet', text: 'Drawn before other cards. The more magnets on a card, the earlier', pick: 1, cost: 5, weight: 5, apply: add('magnet', 1) },
    { id: 'mentor', icon: '✋Lv', kind: 'held', name: 'Mentor', text: 'If left in hand when you play, one random hand type in the played hand gains 1 level, then this card is discarded', pick: 1, cost: 6, weight: 4, apply: add('mentor', 1) },
    { id: 'exp', icon: '^.03', kind: 'exp', name: 'Power Rune', text: '+0.03 exp when scored', pick: 1, cost: 9, weight: 2, apply: add('exp', 0.03) },
    { id: 'copy', icon: '⧉', kind: 'note', name: 'Duplicate', text: `Add an exact copy to your deck. A card with upgrades costs extra: ${Math.round(BX.RULES.copyShare * 100)}% of what they cost`, pick: 1, cost: 5, weight: 5,
      apply: (c, S) => S.deck.push({ ...c, id: S.nextId++, up: { ...c.up } }) },
    { id: 'remove', icon: '✕', kind: 'note', name: 'Shredder', text: 'Remove from your deck', pick: 3, cost: 3, weight: 5,
      apply: (c, S) => { if (S.deck.length > BX.RULES.minDeck) S.deck = S.deck.filter(d => d.id !== c.id); } },
    { id: 'rank', icon: 'A↑', kind: 'note', name: 'Promotion', text: 'Raise rank by 1 (Ace becomes 2)', pick: 2, cost: 3, weight: 5, apply: c => { c.r = c.r === 14 ? 2 : c.r + 1; } },
    ...BX.SUITS.map((s, i) => ({ id: 'suit' + i, icon: s, kind: 'suit' + i, name: `${BX.SUIT_NAMES[i]} Dye`, text: `Change suit to ${s}`, pick: 3, cost: 3, weight: 2, apply: c => { c.s = i; } })),
  ];
  // Growth in runs saved before version 19 was +5 chips per score (up.grow: 5, 10...). Each one becomes a new Growth.
  BX.updateRun = S => S.deck.forEach(c => {
    if (!Number.isInteger(c.up.grow)) return;
    const n = c.up.grow / 5; delete c.up.grow;
    for (let i = 0; i < n; i++) BX.UPGRADES_BY_ID.grow.apply(c);
  });
  BX.UPGRADES_BY_ID = Object.fromEntries(BX.UPGRADES.map(u => [u.id, u]));

  /* Permanent upgrades: each shop offers one at random, and it lasts for the rest of the run. S.perks counts them.
     The price rises by `rise` with each one bought. max: how many you can buy (no limit if left out).
     What they do is in game.js; look for perkCount. */
  BX.PERKS = [
    { id: 'hand', icon: '✋+1', kind: 'chips', name: 'Bigger Hand', text: '+1 hand size, also when cards are dealt for a card upgrade', cost: 12, rise: 6 },
    { id: 'slot', icon: '▢+1', kind: 'exp', name: 'Extra Slot', text: '+1 joker slot', cost: 15, rise: 10 },
    { id: 'discard', icon: '🗑️+1', kind: 'mult', name: 'Second Thoughts', text: '+1 discard', cost: 10, rise: 6 },
    { id: 'play', icon: '▶+1', kind: 'chips', name: 'Overtime', text: '+1 play', cost: 14, rise: 10 },
    { id: 'slow', icon: '−1', kind: 'held', name: 'Head Start', text: 'Targets grow later: each boss has the target of the boss before it', cost: 12, rise: 8 },
    { id: 'favourite', icon: '★', kind: 'exp', name: 'Specialist', text: 'Every shop also offers levels for your most played hand', cost: 10, rise: 0, max: 1 },
    { id: 'cards', icon: '+1', kind: 'note', name: 'Workshop', text: 'Every shop offers 1 more card upgrade', cost: 10, rise: 0, max: 1 },
    { id: 'jokers', icon: '+1', kind: 'note', name: 'Talent Scout', text: 'Every shop offers 1 more joker', cost: 10, rise: 0, max: 1 },
    { id: 'reroll', icon: '−$2', kind: 'money', name: 'Regular Customer', text: 'Joker rerolls cost $2 less', cost: 10, rise: 0, max: 1 },
  ];
  BX.PERKS_BY_ID = Object.fromEntries(BX.PERKS.map(p => [p.id, p]));

  // Short badges shown under a card, and their full wording.
  BX.badges = c => {
    if (c.gold) return [{ kind: 'money', short: `$${c.gold}`, long: `${BX.goldText('it')}. Can't be played` }];
    const u = c.up, n = BX.num, out = [];
    const added = BX.addedChips(c);
    if (added) out.push({ kind: 'chips', short: `+${n(added)}`, long: `+${n(added)} chips when scored` });
    if (u.grow) out.push({ kind: 'chips', short: `×${+u.grow.toFixed(2)}↑`, long: `The first time it scores in each boss, its added chips grow ×${n(u.grow)} for good` });
    if (u.mult) out.push({ kind: 'mult', short: `+${n(u.mult)}`, long: `+${n(u.mult)} mult when scored` });
    if (u.xmult) out.push({ kind: 'mult', short: `×${+u.xmult.toFixed(2)}`, long: `×${n(u.xmult)} mult when scored` });
    if (u.exp) out.push({ kind: 'exp', short: `^+${n(u.exp)}`, long: `+${n(u.exp)} exp when scored` });
    if (u.held) out.push({ kind: 'held', short: `✋×${+u.held.toFixed(2)}`, long: `×${n(u.held)} mult while left in hand` });
    if (u.retrigger) out.push({ kind: 'note', short: `↻${u.retrigger}`, long: `Scores ${u.retrigger} extra time${u.retrigger > 1 ? 's' : ''}` });
    if (u.magnet) out.push({ kind: 'money', short: `🧲${u.magnet > 1 ? u.magnet : ''}`, long: `Drawn before other cards (${u.magnet} magnet${u.magnet > 1 ? 's' : ''})` });
    if (u.mentor) out.push({ kind: 'held', short: `✋Lv+${u.mentor}`, long: `If left in hand, one random hand type you play gains ${u.mentor} level${u.mentor > 1 ? 's' : ''}, then this card is discarded` });
    if (u.money) out.push({ kind: 'money', short: `$${u.money}`, long: `$${u.money} when scored` });
    return out;
  };
})(globalThis.BX = globalThis.BX || {});
