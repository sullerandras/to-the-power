// Numbers, randomness, poker hands and the scoring engine. No display code here.
(function (BX) {
  'use strict';

  /* ---------- Tunable rules ---------- */
  const RULES = BX.RULES = {
    handSize: 8, plays: 4, discards: 3, jokerSlots: 5, maxSelect: 5,
    startMoney: 4, expEvery: 10, expStep: 0.1, minExp: 0.1,
    levelCost: 2, levelRise: 5, packDiscount: 1, packLevels: 3, packChance: 0.35,   // a level costs $1 more for every levelRise levels the hand has
    rewardEvery: 4, reward: 6, interestPer: 5, interestMax: 5, reroll: 4, bossReroll: 10, minDeck: 10,
    goldPrice: { 2: 2, 3: 3, 4: 4 }, goldRise: 1, goldDiscards: true, copyShare: 0.5,   // copyShare: part of the value of a card's upgrades that Duplicate costs on top of its price. goldPrice: price by what the gold card pays, and how much more after each one bought
    ownedWeight: 4,   // a joker you have is this many times as likely in the shop as another of its rarity
    setCopy: 0.2,     // each extra copy of a joker makes the bonus of its set this much stronger
    shopJokers: 2, shopOffers: 2,   // a shop has this many jokers, and this many other offers: each a hand level or a card upgrade, at random
    crystalChance: 1 / 3, crystalCost: 10, crystalRise: 2,   // Crystal Ball: how often a shop has it, and its price, which rises with each one bought
    unlockAt: 15,   // bosses to beat with a deck to unlock the next one
    // log10 of the boss target: start, slope, curve, then a late term (size, growth) that catches runaway builds.
    target: [2.3, 0.08, 0.002, 0.12, 1.195],
  };

  /* ---------- Big numbers: value = m * 10^e. Exact (e = 0) below 1e15. ---------- */
  const norm = (m, e) => {
    if (!m) return { m: 0, e: 0 };
    if (e === 0 && Math.abs(m) < 1e15) return { m, e };
    const l = Math.floor(Math.log10(Math.abs(m)));
    m /= 10 ** l; e += l;
    return e < 15 ? { m: m * 10 ** e, e: 0 } : { m, e };
  };
  const B = BX.B = {
    of: x => (typeof x === 'object' ? x : norm(x, 0)),
    log: a => (a.m <= 0 ? -Infinity : Math.log10(a.m) + a.e),
    fromLog: l => (l < 15 ? norm(10 ** l, 0) : norm(10 ** (l - Math.floor(l)), Math.floor(l))),
    add(a, b) {
      a = B.of(a); b = B.of(b);
      if (a.e < b.e) [a, b] = [b, a];
      return a.e - b.e > 40 ? a : norm(a.m + b.m * 10 ** (b.e - a.e), a.e);
    },
    mul(a, b) { a = B.of(a); b = B.of(b); return norm(a.m * b.m, a.e + b.e); },
    pow(a, p) {
      a = B.of(a);
      if (a.m <= 0) return { m: 0, e: 0 };
      const l = B.log(a) * p;
      return l < 15 && a.e === 0 ? norm(a.m ** p, 0) : B.fromLog(l);
    },
    cmp(a, b) {
      a = B.of(a); b = B.of(b);
      return a.e !== b.e && a.m > 0 && b.m > 0 ? Math.sign(B.log(a) - B.log(b)) : Math.sign(a.m - b.m);
    },
    floor: a => (a.e === 0 ? { m: Math.floor(a.m + 1e-9), e: 0 } : a),
    fmt(a) {
      a = B.of(a);
      if (a.e === 0 && Math.abs(a.m) < 1e9) {
        return a.m.toLocaleString('en-US', { maximumFractionDigits: Math.abs(a.m) < 1000 ? 2 : 0 });
      }
      let e = a.e, m = a.m;
      if (e === 0) { e = Math.floor(Math.log10(m)); m /= 10 ** e; }
      return `${(Math.floor(m * 1000) / 1000).toFixed(3)}e${e.toLocaleString('en-US')}`;
    },
  };
  const round4 = x => Math.round(x * 1e4) / 1e4;
  const num = BX.num = x => round4(x).toLocaleString('en-US', { maximumFractionDigits: 3 });

  /* ---------- Seeded randomness, stored in the run so reloads change nothing ---------- */
  const rnd = BX.rnd = S => {
    S.rng = (S.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  BX.pick = (S, list) => list[Math.floor(rnd(S) * list.length)];
  BX.pickWeighted = (S, list, weight) => {
    let r = rnd(S) * list.reduce((n, x) => n + weight(x), 0);
    return list.find(x => (r -= weight(x)) < 0) || list[list.length - 1];
  };
  BX.shuffle = (S, a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd(S) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ---------- Cards. Suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds. Ranks 2-14. ---------- */
  BX.SUITS = ['♠', '♥', '♣', '♦'];
  BX.SUIT_NAMES = ['Spades', 'Hearts', 'Clubs', 'Diamonds'];
  BX.rankName = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r] || String(r));
  BX.cardName = c => (c.gold ? `$${c.gold} gold card` : BX.rankName(c.r) + BX.SUITS[c.s]);
  BX.rankChips = r => (r === 14 ? 11 : Math.min(r, 10));
  BX.addedChips = c => (c.up.chips || 0) + (c.up.grown || 0);   // from Chip Stamps, and from Growth

  /* ---------- Hand types: chips/mult, gain per level, and the types always inside it ----------
     A hand scores the sum of every type it contains, so each type holds only what it adds to those. */
  const H = (name, chips, mult, dc, dm, inside = []) => ({ name, chips, mult, dc, dm, inside });
  BX.HANDS = {
    flushFive: H('Flush Five', 5, 0, 50, 3, ['five', 'four', 'three', 'pair', 'flush']),
    flushHouse: H('Flush House', 65, 6, 40, 4, ['fullHouse', 'three', 'twoPair', 'pair', 'flush']),
    five: H('Five of a Kind', 60, 5, 35, 3, ['four', 'three', 'pair']),
    straightFlush: H('Straight Flush', 35, 0, 40, 4, ['straight', 'flush']),
    four: H('Four of a Kind', 30, 4, 30, 3, ['three', 'pair']),
    fullHouse: H('Full House', 0, 1, 25, 2, ['three', 'twoPair', 'pair']),
    flush: H('Flush', 35, 4, 15, 2),
    straight: H('Straight', 30, 4, 30, 3),
    three: H('Three of a Kind', 20, 1, 20, 2, ['pair']),
    twoPair: H('Two Pair', 10, 0, 20, 1, ['pair']),
    pair: H('Pair', 10, 2, 15, 1),
    high: H('High Card', 5, 1, 10, 1),   // counts only when nothing else does
  };
  // Some decks reach the exp levels sooner. Without a run, the normal rule counts.
  BX.expEvery = S => (S && BX.deckOf(S).expEvery) || RULES.expEvery;
  BX.handStats = (type, lv, S) => {
    const h = BX.HANDS[type];
    return {
      chips: h.chips + (lv - 1) * h.dc,
      mult: h.mult + (lv - 1) * h.dm,
      exp: round4(1 + Math.floor(lv / BX.expEvery(S)) * RULES.expStep),
    };
  };

  // The full name of a played hand. Hands logged before types added up have only one type.
  BX.handName = h => (h.names || [h.type]).map(t => BX.HANDS[t].name).join(' + ');
  BX.handKey = h => (h.names || [h.type]).join('+');
  /* What each type in the hand adds. The exp of a type is its bonus over 1. */
  BX.handParts = (S, ev) => ev.parts.map(type => {
    const lv = S.hands[type].lv, { chips, mult, exp } = BX.handStats(type, lv, S);
    return { type, lv, chips, mult, exp: round4(exp - 1) };
  });

  /* Finds every hand type in the cards, and which cards score. */
  BX.evaluate = (cards, m = {}) => {
    const need = m.four ? 4 : 5;
    const groups = {};
    cards.forEach(c => (groups[c.r] = groups[c.r] || []).push(c));
    const g = Object.values(groups).sort((a, b) => b.length - a.length || b[0].r - a[0].r);
    const n1 = g[0] ? g[0].length : 0, n2 = g[1] ? g[1].length : 0;

    const flushCards = [0, 1, 2, 3].map(s => cards.filter(c => c.s === s)).find(x => x.length >= need) || null;
    const straightIn = list => {
      const have = new Set(list.map(c => c.r));
      if (have.has(14)) have.add(1);
      let run = [], best = [];
      for (let r = 1; r <= 14; r++) {
        run = have.has(r) ? [...run, r] : [];
        if (run.length >= best.length) best = run;
      }
      return best.length >= need ? list.filter(c => best.includes(c.r) || (c.r === 14 && best.includes(1))) : null;
    };
    const straightCards = straightIn(cards);

    const has = { high: true };
    if (n1 >= 2) has.pair = true;
    if (n1 >= 2 && n2 >= 2) has.twoPair = true;
    if (n1 >= 3) has.three = true;
    if (straightCards) has.straight = true;
    if (flushCards) has.flush = true;
    if (n1 >= 3 && n2 >= 2) has.fullHouse = true;
    if (n1 >= 4) has.four = true;
    if (flushCards && straightIn(flushCards)) has.straightFlush = true;   // with Shortcut, a straight and a flush can be different cards
    if (n1 >= 5) has.five = true;
    if (has.fullHouse && flushCards) has.flushHouse = true;
    if (n1 >= 5 && flushCards) has.flushFive = true;

    // names: the types that aren't inside another one, strongest first. parts: every type that adds its score, weakest first.
    const all = Object.keys(BX.HANDS).filter(t => has[t] && (t !== 'high' || Object.keys(has).length === 1));
    const names = all.filter(t => !all.some(u => BX.HANDS[u].inside.includes(t)));
    const scoring = all[0] === 'high' ? (g.length ? [g[0][0]] : [])
      : [...(n1 >= 2 ? g[0] : []), ...(n2 >= 2 ? g[1] : []), ...(straightCards || []), ...(flushCards || [])];
    // Score in the order the cards were played.
    return { type: all[0], names, parts: all.slice().reverse(), has, scoring: m.allScore ? cards.slice() : cards.filter(c => scoring.includes(c)) };
  };

  /* ---------- Jokers ---------- */
  BX.joker = id => BX.JOKERS_BY_ID[id];
  BX.boss = S => BX.BOSSES_BY_ID[S.boss.id];
  // How many copies of a joker were bought. Jokers from before copies existed have no n.
  BX.copies = inst => (inst && inst.n) || 1;
  // Copying jokers borrow the abilities of the next non-copying joker to the right.
  // times: how often the effects count, which is the copies of the joker times those of every Mirror in between.
  BX.activeJokers = S => {
    const muted = S.phase === 'play' && BX.boss(S).muteFirst ? S.jokers[0] : null;
    return S.jokers.map((inst, i) => {
      if (inst === muted) return null;
      let k = i, times = 1;
      while (S.jokers[k] && BX.joker(S.jokers[k].id).copyRight) times *= BX.copies(S.jokers[k++]);
      const src = S.jokers[k];
      if (!src || src === muted) return null;
      return { inst, src, def: BX.joker(src.id), copy: k !== i, times: times * BX.copies(src) };
    }).filter(Boolean);
  };
  // How far a set is, and its bonus or null. Only active jokers count, and what a Mirror copies doesn't.
  // count: different jokers. boost: how much stronger extra copies make the bonus.
  BX.boosted = (bonus, boost) => Object.fromEntries(Object.entries(bonus).map(([k, v]) => [k, round4(v * boost)]));
  BX.setState = (S, set, active = BX.activeJokers(S)) => {
    const mine = active.filter(a => !a.copy && set.members.includes(a.def.id)), count = mine.length;
    const boost = 1 + RULES.setCopy * mine.reduce((n, a) => n + BX.copies(a.inst) - 1, 0);
    const tier = Object.keys(set.tiers).map(Number).filter(n => n <= count).pop();
    return { count, boost, bonus: tier ? BX.boosted(set.tiers[tier], boost) : null };
  };
  // Passive rule changes from the deck, jokers and the boss, added together.
  BX.mods = S => {
    const out = {};
    const merge = (m, n = 1) => { for (const k in m || {}) out[k] = m[k] === true ? true : (out[k] || 0) + m[k] * n; };
    merge(BX.deckOf(S).mods);
    BX.activeJokers(S).forEach(a => { if (!a.copy) merge(a.def.mods, a.times); });
    if (S.phase === 'play') merge(BX.boss(S).mods);
    return out;
  };
  BX.isDebuffed = (S, c) => {
    const d = S.phase === 'play' && BX.boss(S).debuff;
    return !!d && ((d.suit !== undefined && d.suit === c.s) || (!!d.ranks && d.ranks.includes(c.r)));
  };

  /* Every condition a joker can use in `if`. All listed conditions must hold. */
  const CONDITIONS = BX.CONDITIONS = {
    suit: (v, x) => x.card.s === v,
    rank: (v, x) => v.includes(x.card.r),
    has: (v, x) => !!x.ev.has[v],
    first: (v, x) => x.index === 0,
    once: (v, x) => x.trigger === 0,   // not again when the card is retriggered
    lastPlay: (v, x) => x.S.plays === 0,
    maxCards: (v, x) => x.played.length <= v,
    minScoring: (v, x) => x.ev.scoring.length >= v,
    noDiscards: (v, x) => x.S.discards === 0,
    allSuits: (v, x) => x.played.every(c => v.includes(c.s)),
    chance: (v, x) => !x.dry && rnd(x.S) < v,
    test: (v, x) => v(x),
  };
  const passes = (cond, x) => Object.keys(cond || {}).every(k => CONDITIONS[k](cond[k], x));
  const value = (v, x) => (v === 'v' ? x.src.v : typeof v === 'function' ? v(x) : v);

  /* Runs joker effects outside of scoring (boss beaten, discards...). */
  BX.fire = (S, on, extra = {}) => {
    const out = [];
    BX.activeJokers(S).forEach(({ inst, src, def, copy, times }) => (def.fx || []).forEach(fx => {
      const x = { S, src, ...extra };
      if (fx.on !== on || !passes(fx.if, x)) return;
      if (fx.do.money) { const n = value(fx.do.money, x) * times; S.money += n; out.push({ name: BX.joker(inst.id).name, money: n }); }
      if (fx.do.grow && !copy) src.v = round4(src.v + value(fx.do.grow, x));
    }));
    return out;
  };

  // The held cards that will give levels: Mentors the boss doesn't disable.
  BX.mentors = (S, held) => held.filter(c => c.up.mentor && !BX.isDebuffed(S, c));

  /* ---------- Scoring. Returns the result plus every step, for animation and log. ----------
     dry = true changes nothing in the run, but leaves out what grows while the hand scores (used by simulated players).
     For the exact score of a hand use BX.preview. */
  BX.scoreHand = (S, played, held, dry = false) => {
    const m = BX.mods(S), boss = BX.boss(S), ev = BX.evaluate(played, m);
    const parts = BX.handParts(S, ev), lv = Math.max(...parts.map(p => p.lv));   // jokers use the highest level
    const steps = [];
    let chips = B.of(0), mult = B.of(0), exp = 1, money = 0, retriggers = 0;

    // b and t are the values before and after; they are formatted only when steps are kept.
    const text = v => (typeof v === 'object' ? B.fmt(v) : typeof v === 'number' ? num(v) : v);
    const step = (who, k, a, b, t) => { if (!dry) steps.push({ id: who.id, s: who.name, k, a: text(a), b: text(b), t: text(t) }); };
    const sign = n => (dry ? '' : `${n < 0 ? '−' : '+'}${num(Math.abs(n))}`);
    const by = n => (dry ? '' : `×${num(n)}`);
    const ops = {
      chips(n, who) { const b = chips; chips = B.add(chips, n); step(who, 'chips', sign(n), b, chips); },
      mult(n, who) { const b = mult; mult = B.add(mult, n); step(who, 'mult', sign(n), b, mult); },
      xmult(n, who) { const b = mult; mult = B.mul(mult, n); step(who, 'mult', by(n), b, mult); },
      exp(n, who) { const b = exp; exp = round4(Math.max(RULES.minExp, exp + n)); step(who, 'exp', sign(n), b, exp); },
      money(n, who) { money += n; step(who, 'money', `+$${n}`, '', ''); },
    };
    const apply = (effects, x, who, times = 1) => {
      for (const k of ['chips', 'mult', 'xmult', 'exp', 'money']) {
        if (effects[k] === undefined) continue;
        const v = value(effects[k], x), n = k === 'xmult' ? v ** times : v * times;
        if (n && !(k === 'xmult' && n === 1)) ops[k](n, who);
      }
    };
    const jokers = BX.activeJokers(S);
    const fire = (on, extra) => jokers.forEach(({ inst, src, def, copy, times }) => (def.fx || []).forEach(fx => {
      if (fx.on !== on) return;
      const x = { S, src, ev, played, held, lv, dry, ...extra };
      if (!passes(fx.if, x)) return;
      const who = { id: inst.uid, name: BX.joker(inst.id).name + (times > 1 ? ` (counts ${times} times)` : '') };
      if (fx.do.grow && !copy && !dry) {
        const b = src.v;
        src.v = round4(src.v + value(fx.do.grow, x));
        step(who, 'grow', 'grows', b, src.v);
      }
      apply(fx.do, x, who, times);
    }));

    // add: what this type adds. now: chips, mult and exp so far.
    parts.forEach(p => {
      chips = B.add(chips, p.chips); mult = B.add(mult, p.mult); exp = round4(exp + p.exp);
      if (!dry) steps.push({ id: 'hand', s: `${BX.HANDS[p.type].name}, level ${p.lv}`, k: 'base', add: [p.chips, p.mult, p.exp], now: [B.fmt(chips), B.fmt(mult), num(exp)] });
    });
    const bossWho = { id: 'boss', name: boss.name };
    if (boss.halve) { ops.xmult(0.5, bossWho); const b = chips; chips = B.mul(chips, 0.5); step(bossWho, 'chips', '×0.5', b, chips); }
    if (boss.exp) ops.exp(boss.exp, bossWho);

    fire('play', {});
    ev.scoring.forEach((card, index) => {
      const who = { id: card.id, name: BX.cardName(card) }, up = card.up;
      if (BX.isDebuffed(S, card)) return step(who, 'note', 'disabled by boss', '', '');
      let times = 1 + (up.retrigger || 0);
      jokers.forEach(({ src, def, times: n }) => (def.fx || []).forEach(fx => {
        const x = { S, src, ev, played, held, card, index, dry };
        if (fx.on === 'retrigger' && passes(fx.if, x)) times += value(fx.do.times, x) * n;
      }));
      if (up.grow && !dry && card.grew !== S.boss.n) {   // Growth: once per boss, so retriggers and extra hands don't speed it up
        const b = BX.addedChips(card), t = Math.round(b * up.grow);
        up.grown = (up.grown || 0) + t - b; card.grew = S.boss.n;
        step(who, 'grow', 'chips grow', b, t);
      }
      for (let t = 0; t < times; t++) {   // $ badges (no longer sold, but in older runs) pay only the first time
        if (t) { retriggers++; step(who, 'note', `retrigger ${t}`, '', ''); }
        apply({ chips: BX.rankChips(card.r) + BX.addedChips(card), mult: up.mult, xmult: up.xmult, exp: up.exp, money: t ? 0 : up.money }, {}, who);
        fire('card', { card, index, trigger: t });
      }
    });
    held.forEach(card => {
      if (BX.isDebuffed(S, card)) return;
      if (card.up.held) ops.xmult(card.up.held, { id: card.id, name: `${BX.cardName(card)} (in hand)` });
      fire('held', { card });
    });
    fire('hand', {});
    BX.SETS.forEach(set => {
      const { count, bonus } = BX.setState(S, set, jokers);
      if (bonus && passes(set.if, { S, ev, played, held })) apply(bonus, {}, { id: 'set-' + set.id, name: `${set.name} (${count} jokers)` });
    });

    let score = B.floor(B.mul(chips, B.pow(mult, exp)));
    const repeated = boss.noRepeat && S.usedTypes.includes(BX.handKey(ev));
    if (repeated) { score = B.of(0); step(bossWho, 'note', 'repeated hand type scores 0', '', ''); }
    // Each Mentor card left in hand raises one random type of the played hand, for the next hand. BX.play then discards it.
    if (!dry) BX.mentors(S, held).forEach(c => {
      const t = ev.names[Math.floor(BX.rnd(S) * ev.names.length)], n = c.up.mentor, h = S.hands[t], b = h.lv;
      h.lv += n;
      step({ id: c.id, name: `${BX.cardName(c)} (in hand), ${BX.HANDS[t].name}` }, 'grow', `+${n} level${n > 1 ? 's' : ''}`, b, h.lv);
    });
    return { type: ev.type, names: ev.names, lv, ev, steps, score, repeated, money, retriggers, chips: dry ? '' : B.fmt(chips), mult: dry ? '' : B.fmt(mult), exp: dry ? '' : num(exp) };
  };
})(globalThis.BX = globalThis.BX || {});
