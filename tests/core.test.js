const test = require('node:test'), assert = require('node:assert/strict');
const BX = require('./load.js'), { B } = BX;

let id = 1000;
const C = (s, up = {}) => {
  const r = { J: 11, Q: 12, K: 13, A: 14 }[s.slice(0, -1)] || +s.slice(0, -1);
  return { id: id++, r, s: 'shcd'.indexOf(s.slice(-1)), up };
};
const cs = str => str.split(' ').map(x => C(x));
const type = (str, m) => BX.evaluate(cs(str), m).type;
const run = (jokers = [], boss = 'wall') => {
  const S = BX.newRun(1);
  S.boss.id = boss;
  S.jokers = jokers.map((j, i) => ({ uid: 'j' + i, id: j, v: BX.joker(j).v || 0 }));
  return S;
};
const score = (S, cards, held = []) => B.fmt(BX.scoreHand(S, cards, held).score);

test('hand detection', () => {
  const cases = {
    'As 9h': 'high', '9s 9h 2c': 'pair', '9s 9h 2c 2d': 'twoPair', '9s 9h 9c': 'three', '2s 3h 4c 5d 6s': 'straight',
    'As 2h 3c 4d 5s': 'straight', '10s Jh Qc Kd As': 'straight', 'Qs Kh Ac 2d 3s': 'high', '2s 5s 8s 9s Ks': 'flush',
    '9s 9h 9c 2d 2s': 'fullHouse', '9s 9h 9c 9d 2s': 'four', '2s 3s 4s 5s 6s': 'straightFlush', '9s 9h 9c 9d 9s': 'five',
    '9s 9s 9s 2s 2s': 'flushHouse', '9s 9s 9s 9s 9s': 'flushFive',
  };
  for (const k in cases) assert.equal(type(k), cases[k], k);
  assert.equal(type('2s 3h 4c 5d', { four: true }), 'straight');
  assert.equal(type('2s 3h 4c 5d'), 'high');
});
test('with four-card hands, a straight flush needs a straight within the flush', () => {
  const name = str => BX.handName(BX.evaluate(cs(str), { four: true }));
  assert.equal(name('Ks 7s 6s 5c 4s'), 'Flush + Straight');
  assert.equal(name('Ks 7s 6s 5s 4s'), 'Straight Flush');
  assert.equal(name('8h 7s 6s 5s 4s'), 'Straight Flush');
  assert.equal(name('As 2s 3s 4s'), 'Straight Flush');
  assert.equal(BX.evaluate(cs('Ks 7s 6s 5c 4s'), { four: true }).scoring.length, 5);
});
test('only the right cards score', () => {
  assert.equal(BX.evaluate(cs('9s 9h 2c')).scoring.length, 2);
  assert.equal(BX.evaluate(cs('9s 9h 2c'), { allScore: true }).scoring.length, 3);
});
test('a hand adds up every type it contains', () => {
  const S = run(), total = (str, m) => { const p = BX.handParts(S, BX.evaluate(cs(str), m)); return [p.reduce((n, x) => n + x.chips, 0), p.reduce((n, x) => n + x.mult, 0)].join('/'); };
  const totals = {
    'As 9h': '5/1', '9s 9h': '10/2', '9s 9h 2c 2d': '20/2', '9s 9h 9c': '30/3', '2s 3h 4c 5d 6s': '30/4', '2s 5s 8s 9s Ks': '35/4', '9s 9h 9c 2d 2s': '40/4',
    '9s 9h 9c 9d': '60/7', '2s 3s 4s 5s 6s': '100/8', '9s 9h 9c 9d 9s': '120/12', '9s 9s 9s 2s 2s': '140/14', '9s 9s 9s 9s 9s': '160/16', '9s 9s 9s 9s 2s': '95/11',
  };
  for (const k in totals) assert.equal(total(k), totals[k], k);
  const ev = BX.evaluate(cs('9s 9s 9s 9s 2s'));
  assert.equal(BX.handName(ev), 'Four of a Kind + Flush'); assert.equal(ev.scoring.length, 5);
  assert.deepEqual(ev.parts, ['pair', 'three', 'flush', 'four']);
  assert.equal(BX.handName(BX.evaluate(cs('9s 9h 9c 2d 2s'))), 'Full House');
  S.hands.flush.lv = 15; S.hands.pair.lv = 10;     // exp bonuses add up, jokers get the highest level
  const r = BX.scoreHand(S, cs('9s 9s 9s 9s 2s'), []);
  assert.deepEqual([r.chips, r.mult, r.exp, r.lv], ['478', '48', '1.2', 15]);   // 95 + 14*15 + 9*15 + 38 chips
  assert.equal(r.steps.filter(s => s.add).length, 4);
});
test('The Parrot blocks the same combination, not the types inside it', () => {
  const S = run([], 'parrot'); S.usedTypes = ['pair', 'four+flush'];
  assert.ok(!BX.scoreHand(S, cs('9s 9h 9c'), []).repeated);
  assert.ok(BX.scoreHand(S, cs('9s 9s 9s 9s 2s'), []).repeated);
});
test('hand levels get more expensive', () => {
  const S = run(), cost = (lv, n) => { S.hands.flush.lv = lv; return BX.levelCost(S, 'flush', n); };
  assert.deepEqual([cost(1, 1), cost(1, 3), cost(5, 1), cost(15, 1), cost(15, 3)], [2, 5, 3, 5, 14]);
});
test('score is chips * mult ^ exp', () => {
  const S = run();
  assert.equal(score(S, cs('9s 9h')), '56');            // (10+18) * 2
  S.hands.pair.lv = 10;                                 // 145+18 chips, 11 mult, 1.1 exp
  assert.equal(BX.handStats('pair', 10).exp, 1.1);
  assert.equal(score(S, cs('9s 9h')), B.fmt(Math.floor(163 * 11 ** 1.1)));
});
test('card upgrades all stack on one card', () => {
  const S = run(), c = C('9s');
  ['chips', 'chips', 'mult', 'xmult', 'xmult', 'retrigger', 'exp'].forEach(u => BX.UPGRADES_BY_ID[u].apply(c, S));
  // Each trigger: +69 chips, +4 mult, x1.96, +0.03 exp. Twice. Then 9h: +9 chips.
  const r = BX.scoreHand(S, [c, C('9h')], []);
  assert.equal(r.chips, String(10 + 69 * 2 + 9));
  assert.equal(r.exp, '1.06');
  assert.equal(r.mult, B.fmt(((2 + 4) * 1.96 + 4) * 1.96));
});
test('magnets are drawn first, also on copies, and more magnets come earlier', () => {
  const S = BX.newRun(11), up = (id, c) => BX.UPGRADES_BY_ID[id].apply(c, S), [a, b] = S.deck;
  up('magnet', a); for (let i = 0; i < 9; i++) up('copy', a);
  up('magnet', b); up('magnet', b);
  S.next = { n: 2, id: 'wall' }; BX.startBoss(S);
  assert.equal(S.hand.length, 8);
  assert.ok(S.hand.includes(b.id));
  assert.ok(BX.cards(S, S.hand).every(c => c.up.magnet));
  assert.ok(BX.cards(S, S.draw.slice(-3)).every(c => c.up.magnet));   // the other three come next
  assert.equal(new Set([...S.hand, ...S.draw]).size, S.deck.length);
});
test('mentors left in hand level up one random played type after it scores', () => {
  const S = run(), m = C('2c', { mentor: 2 }), pair = cs('9s 9h');
  BX.scoreHand(S, pair, [m], true);
  assert.equal(S.hands.pair.lv, 1);
  assert.equal(score(S, pair, [m]), '56');
  assert.equal(S.hands.pair.lv, 3);
  BX.scoreHand(S, [...pair, m], []);                    // played, not held: nothing
  assert.equal(S.hands.pair.lv, 3);
  const hit = new Set();
  for (let i = 0; i < 40; i++) {                        // four of a kind + flush: all levels go to one of them
    const b = [S.hands.four.lv, S.hands.flush.lv];
    BX.scoreHand(S, cs('9s 9s 9s 9s 2s'), [m]);
    const up = [S.hands.four.lv - b[0], S.hands.flush.lv - b[1]];
    assert.deepEqual(up.slice().sort(), [0, 2]); hit.add(up.join());
  }
  assert.equal(hit.size, 2); assert.equal(S.hands.pair.lv, 3);
  S.boss.id = 'frost'; BX.scoreHand(S, pair, [m]);      // disabled by the boss
  assert.equal(S.hands.pair.lv, 3);
});
const gold = n => ({ id: id++, r: 0, s: 4, gold: n, up: {} });
const deal = (S, hand, draw = []) => { S.deck = [...hand, ...draw]; S.hand = hand.map(c => c.id); S.draw = draw.map(c => c.id); S.money = 0; S.target = B.of(1e9); return S; };
test('gold cards pay once when left in hand, and take the strongest other card along', () => {
  const [a, b, k, m, g1, g2] = [...cs('9s 9h Kc'), C('2c', { xmult: 1.4 ** 2 }), gold(3), gold(2)];
  const S = deal(run(), [a, b, k, m, g1], [C('5d'), g2]);
  const res = BX.play(S, [a.id, b.id]);
  assert.equal(S.money, 3);
  assert.equal(B.fmt(res.score), '56');
  assert.ok(!S.hand.includes(g1.id) && !S.hand.includes(m.id) && S.hand.includes(k.id));
  assert.deepEqual(res.steps.slice(-2).map(s => [s.id, s.a]), [[g1.id, '+$3'], [m.id, 'discarded']]);
  BX.discard(S, [g2.id]);
  assert.equal(S.money, 3);                             // discarded by hand: nothing
  const T = deal(run(), [a, b, k, g1]); T.target = B.of(1);
  BX.play(T, [a.id, b.id]);
  assert.equal(T.phase, 'won'); assert.equal(T.money, 3 + T.reward.reduce((n, l) => n + l.money, 0));
  assert.ok(T.hand.includes(k.id));                     // the winning hand loses nothing
});
test('mentors are discarded after giving their levels, and do not shield strong cards from gold', () => {
  const [a, b, m, k, x, g] = [...cs('9s 9h'), C('2c', { mentor: 9 }), C('Kc', { mult: 4 }), C('3d'), gold(2)];
  const S = deal(run(), [a, b, m, k, x, g]);
  BX.play(S, [a.id, b.id]);
  assert.equal(S.hands.pair.lv, 10); assert.deepEqual(S.hand, [x.id]);
  const T = deal(run([], 'frost'), [a, b, m, x]);       // disabled by the boss: stays
  BX.play(T, [a.id, b.id]);
  assert.equal(T.hands.pair.lv, 1); assert.ok(T.hand.includes(m.id));
});
test('The Tollkeeper can put you in debt, which earns no interest and comes off the reward', () => {
  const [a, b, k] = cs('9s 9h Kc'), S = deal(run([], 'toll'), [a, b, k]); S.target = B.of(1);
  BX.play(S, [a.id, b.id]);
  assert.equal(S.phase, 'won'); assert.ok(S.reward.every(l => l.money > 0));
  assert.equal(S.money, S.reward.reduce((n, l) => n + l.money, 0) - 2);
  BX.enterShop(S); S.money = -3;
  assert.equal(BX.reroll(S), false);
  S.perks = { reroll: 9 }; assert.ok(BX.reroll(S)); assert.equal(S.money, -3);   // free
});
test('gold cards cannot be played, upgraded or copied, and cost more each time', () => {
  const [a, g] = [C('9s'), gold(2)], S = deal(run([], 'judge'), [a, g]);
  assert.match(BX.playProblem(S, [a.id, g.id]), /Gold/);
  assert.equal(BX.playProblem(S, [a.id]), null);        // The Judge counts only cards that can be played
  const T = shopWith(100); T.deck.push(g);
  T.shop = [{ t: 'up', id: 'copy', cost: 5 }, { t: 'up', id: 'gold', gold: 4, cost: BX.goldCost(T, 4) }];
  assert.ok(BX.buy(T, 1)); assert.equal(T.deck.at(-1).gold, 4);
  assert.deepEqual([T.money, BX.goldCost(T, 4)], [96, 5]);
  T.perks.hand = 99; assert.ok(BX.buy(T, 0));           // deals the whole deck, but no gold cards
  assert.ok(T.dealt.cards.length === 52 && !T.dealt.cards.includes(g.id));
  assert.equal(BX.choose(T, [g.id]), false);
});
test('Duplicate costs more for a card with more upgrades', () => {
  const T = shopWith(30), king = C('Kh', { chips: 105, grow: 1.4, mult: 12, xmult: 1.4 ** 4, retrigger: 2, magnet: 1 }), plain = C('2c');
  T.deck.push(king, plain);
  const offer = () => { T.shop = [{ t: 'up', id: 'copy', cost: 5 }]; assert.ok(BX.buy(T, 0)); T.dealt.cards = [king.id, plain.id]; };
  offer(); assert.equal(BX.upgradeValue(king), 52);     // 3 × 1.5 + 2 + 3 × 1.5 + 4 × 6 + 2 × 6 + 5
  assert.equal(BX.extraCost(T, [king.id]), 26);
  assert.equal(BX.choose(T, [king.id]), false); assert.equal(T.money, 25);   // the $5 are paid, the extra $26 are not there
  assert.ok(BX.choose(T, [plain.id])); assert.equal(T.money, 25);
  T.money = 31; offer(); assert.ok(BX.choose(T, [king.id])); assert.equal(T.money, 0);
  assert.deepEqual(T.deck.at(-1).up, king.up);
});
test('a card upgrade is paid first, then deals as many random cards as the hand size', () => {
  const T = shopWith(50), offer = () => { T.shop = [{ t: 'up', id: 'mult', cost: 3 }, { t: 'level', id: 'pair', levels: 1, cost: 2 }]; };
  offer(); assert.ok(BX.buy(T, 0));
  assert.deepEqual([T.money, T.dealt.cards.length, new Set(T.dealt.cards).size], [47, 8, 8]);
  assert.equal(BX.buy(T, 1), false); BX.nextBoss(T); assert.equal(T.phase, 'shop');   // choose or skip first
  const [a, b, c] = T.dealt.cards, other = T.deck.find(x => !T.dealt.cards.includes(x.id)).id;
  for (const ids of [[], [a, b, c], [a, other]]) assert.equal(BX.choose(T, ids), false);
  assert.ok(BX.choose(T, [a, b]));
  assert.deepEqual([T.deck.filter(x => x.up.mult).map(x => x.id).sort(), T.dealt, T.money], [[a, b].sort(), null, 47]);
  offer(); T.perks = { hand: 2 }; assert.ok(BX.buy(T, 0)); assert.equal(T.dealt.cards.length, 10);
  BX.skipDeal(T); assert.deepEqual([T.money, T.dealt, T.shop[0].sold], [44, null, true]);   // no refund
});
test('a hand of only gold cards and no discards ends the run instead of getting stuck', () => {
  const S = deal(run(), [C('9s'), gold(2)], [gold(2), gold(3)]);
  S.discards = 1; BX.discard(S, [S.hand[0]]);
  assert.equal(S.phase, 'over'); assert.equal(S.log.at(-1).state, 'lost');
});
test('Tip Jar rolls once per card, whatever the retriggers', () => {
  let total = 0;
  for (let i = 0; i < 400; i++) {
    const S = run(['tips']); S.rng = i * 7919;
    const { money } = BX.scoreHand(S, [C('Ks', { retrigger: 9 }), C('Kh', { retrigger: 9 })], []);
    assert.ok(money <= 2); total += money;
  }
  assert.ok(total > 300 && total < 500, `${total}`);    // 2 cards at 1 in 2: about $1 per hand
});
test('old $ badges pay once, whatever the retriggers', () => {
  assert.equal(BX.scoreHand(run(), [C('9s', { money: 2, retrigger: 5 })], []).money, 2);
});
test('Growth: added chips grow once per boss for good, dry scoring changes nothing', () => {
  const S = run(['snowball']), c = C('9s', { chips: 30, retrigger: 2 });
  BX.UPGRADES_BY_ID.grow.apply(c, S);
  BX.scoreHand(S, [c], [], true);
  assert.deepEqual([BX.addedChips(c), S.jokers[0].v], [50, 0]);
  assert.equal(BX.scoreHand(S, [c], []).chips, String(5 + 3 * (9 + 70)));   // High Card, then three times
  assert.deepEqual([BX.addedChips(c), c.up.chips, S.jokers[0].v], [70, 30, 1]);
  BX.scoreHand(S, [c], []); assert.equal(BX.addedChips(c), 70);                  // same boss
  S.boss.n++; BX.scoreHand(S, [c], []); assert.equal(BX.addedChips(c), 98);
  BX.UPGRADES_BY_ID.grow.apply(c, S); assert.equal(+c.up.grow.toFixed(4), 1.96); // a second one: +20, and ×1.4 again
  assert.equal(BX.addedChips(c), 118);
  S.boss.n++; S.boss.id = 'eclipse'; BX.scoreHand(S, [c], []); assert.equal(BX.addedChips(c), 118);   // disabled by the boss
});
test('grown chips count for the price of a copy, but slowly', () => {
  const c = C('9s'); BX.UPGRADES_BY_ID.grow.apply(c);
  assert.equal(BX.upgradeCount(c), 1); assert.equal(BX.upgradeValue(c), 2);
  c.up.grown = 20 * 1.4 ** 15; assert.equal(BX.upgradeCount(c), 16); assert.equal(BX.upgradeValue(c), 32);
});
test('Growth from older saved runs becomes the new one, once', () => {
  const S = run(); S.deck[0].up = { grow: 10, chips: 45 };
  BX.updateRun(S); BX.updateRun(S);
  assert.deepEqual([S.deck[0].up.chips, S.deck[0].up.grown, +S.deck[0].up.grow.toFixed(4)], [45, 40, 1.96]);
});
test('jokers: order matters, mirror copies, exp jokers', () => {
  assert.equal(score(run(['clown', 'bond']), cs('9s 9h')), String(28 * 14));
  assert.equal(score(run(['bond', 'clown']), cs('9s 9h')), String(28 * 9));
  assert.equal(score(run(['mirror', 'clown']), cs('9s 9h')), String(28 * 12));
  assert.equal(BX.scoreHand(run(['mirror']), cs('9s'), []).mult, '1');
  assert.equal(BX.scoreHand(run(['theorem', 'intern']), cs('9s'), []).exp, '1.5');   // 0.3 + 0.1, and 0.1 from their set
});
test('bosses change scoring', () => {
  assert.equal(score(run([], 'eclipse'), cs('9s 9h')), '38');       // spade gives nothing
  assert.equal(score(run(['clown'], 'hush'), cs('9s 9h')), '56');   // joker muted
  assert.equal(score(run([], 'axe'), cs('9s 9h')), '23');           // (5+18) * 1
  const S = run([], 'parrot'); S.usedTypes = ['pair'];
  assert.equal(score(S, cs('9s 9h')), '0');
});
test('numbers go past 1e308', () => {
  const x = B.pow(B.of(1e200), 3);
  assert.equal(x.e, 600);
  assert.equal(B.cmp(x, 1e300), 1);
  assert.equal(B.cmp(B.add(x, 1), x), 0);
  assert.equal(B.fmt(1234567), '1,234,567');
  assert.equal(B.fmt(B.of(1.5e15)), '1.500e15');
  assert.ok(Number.isFinite(BX.target(500, 'thorn').m));
});
test('every joker works in every trigger without breaking the run', () => {
  for (const j of BX.JOKERS) {
    const S = run([j.id]);
    BX.fire(S, 'discard', { count: 3 }); BX.fire(S, 'boss', { retriggers: 2 });
    const r = BX.scoreHand(S, cs('As Ks Qs Js 10s'), cs('Qh 2c'));
    assert.ok(r.score.m > 0 && Number.isFinite(r.score.m), j.id);
    assert.ok(!BX.jokerText(j).includes('{'), j.id);
  }
});
test('growing jokers: shop text has no current value, owned text does', () => {
  const grow = BX.JOKERS.filter(j => j.v !== undefined);
  assert.equal(grow.length, 6);
  for (const j of grow) {
    assert.ok(!BX.jokerText(j).includes('now'), j.id);
    assert.ok(BX.jokerText(j, 0.5).endsWith('(now +0.5)'), j.id);
    if (j.v) assert.ok(BX.jokerText(j).startsWith(`+${j.v} exp`), j.id);
  }
});
test('new cards are sorted in, even after moving cards by hand', () => {
  const S = BX.newRun(5);
  BX.sortHand(S, 'suit');
  S.hand = BX.move(S.hand, 0, 6);
  BX.discard(S, S.hand.slice(0, 3));
  const got = S.hand.slice();
  BX.sortHand(S, 'suit');
  assert.deepEqual(got, S.hand);
});
test('changing the next boss: new boss each time, $10 more each time, reset in the next shop', () => {
  const S = BX.newRun(3);
  S.phase = 'won'; S.money = 65; BX.enterShop(S);
  const seen = [S.next.id];
  for (const left of [55, 35, 5]) { assert.ok(BX.rerollBoss(S)); assert.equal(S.money, left); seen.push(S.next.id); }
  assert.equal(new Set(seen).size, 4);
  assert.equal(S.next.n, 2);
  assert.equal(BX.rerollBoss(S), false);
  BX.nextBoss(S);
  assert.equal(S.boss.id, seen[3]);
  S.phase = 'won'; BX.enterShop(S);
  assert.equal(BX.bossRerollCost(S), 10);
});
test('a saved run reloads and continues identically', () => {
  const S = BX.newRun(7), T = JSON.parse(JSON.stringify(S));
  for (const x of [S, T]) { BX.discard(x, x.hand.slice(0, 3)); BX.play(x, x.hand.slice(0, 5)); }
  assert.deepEqual(JSON.parse(JSON.stringify(S)), T);
});
const shopWith = (money, jokers = []) => { const S = BX.newRun(4); S.phase = 'won'; BX.enterShop(S); S.money = money; S.jokers = jokers.map((id, i) => ({ uid: 'j' + i, id, v: 0 })); return S; };
const buyPerk = (S, id) => { S.special = { id, sold: false }; return BX.buyPerk(S); };
const fight = S => { S.next.id = 'thorn'; BX.nextBoss(S); return S; };
test('each shop has one permanent upgrade: sold once, kept by rerolls, different in the next shop, max respected', () => {
  const S = shopWith(1e6), id = S.special.id;
  BX.reroll(S); assert.equal(S.special.id, id);
  assert.ok(BX.buyPerk(S)); assert.equal(BX.buyPerk(S), false); assert.equal(S.perks[id], 1);
  for (let i = 0, last = id; i < 200; i++, last = S.special.id) { BX.offerPerk(S); assert.notEqual(S.special.id, last); S.money = 1e6; assert.ok(BX.buyPerk(S)); }
  for (const p of BX.PERKS) assert.ok(p.max ? S.perks[p.id] === p.max : S.perks[p.id] > 1, p.id);
});
test('permanent upgrades do what they say', () => {
  const { cost, rise } = BX.PERKS_BY_ID.hand, S = shopWith(1000), before = BX.rerollCost(S);
  assert.ok(buyPerk(S, 'hand')); assert.ok(buyPerk(S, 'hand'));
  assert.equal(S.money, 1000 - 2 * cost - rise);
  for (const id of ['discard', 'play', 'slow', 'cards', 'jokers', 'reroll']) assert.ok(buyPerk(S, id), id);
  assert.equal(BX.rerollCost(S), before - 2);
  S.phase = 'won'; BX.enterShop(S);
  const jokers = S.shop.filter(o => o.t === 'joker').length;
  assert.deepEqual([jokers, S.shop.length - jokers], [3, 3]);
  assert.deepEqual([BX.maxDiscards(S), BX.maxPlays(S)], [4, 5]);   // shown in the shop
  S.next.n = 9; fight(S);
  assert.deepEqual([S.hand.length, S.discards, S.plays], [10, 4, 5]);
  assert.deepEqual(S.target, BX.target(8, 'thorn'));
  const T = shopWith(100); buyPerk(T, 'discard'); T.next.id = 'desert'; BX.nextBoss(T); assert.equal(T.discards, 0);
});
test('an extra slot makes room for one more joker', () => {
  const S = shopWith(500, ['clown', 'pebble', 'twins', 'ladder', 'echo']);
  const joker = id => { S.shop[0] = { t: 'joker', id, cost: 5 }; return BX.buy(S, 0); };
  assert.equal(joker('bond'), false);
  assert.ok(buyPerk(S, 'slot')); assert.ok(joker('bond')); assert.equal(joker('mirror'), false);
});
test('a shop has 2 jokers and 2 different other offers, and rerolls change only the jokers', () => {
  const kinds = new Set();
  for (let seed = 1; seed < 200; seed++) {
    const S = BX.newRun(seed); S.phase = 'won'; BX.enterShop(S); S.money = 1000;
    const jokers = () => S.shop.filter(o => o.t === 'joker'), rest = () => S.shop.filter(o => o.t !== 'joker');
    assert.equal(jokers().length, 2); assert.equal(rest().length, 2);
    assert.equal(new Set(rest().map(o => o.t + o.id)).size, 2);
    kinds.add(rest().map(o => o.t).join());
    rest()[0].sold = true;
    const before = structuredClone(rest()), had = jokers();
    assert.ok(BX.reroll(S)); assert.deepEqual(rest(), before); assert.equal(jokers().length, 2); assert.notEqual(jokers()[0], had[0]);
  }
  assert.deepEqual([...kinds].sort(), ['level,level', 'level,up', 'up,up']);
});
test('a reroll never brings back the unsold jokers it replaces, but a bought one can come again', () => {
  const S = shopWith(1e9), jokers = () => S.shop.filter(o => o.t === 'joker').map(o => o.id);
  let again = 0;
  for (let i = 0; i < 3000; i++) {
    const [bought, unsold] = jokers();
    S.shop.find(o => o.id === bought).sold = true;
    S.rerolls = 0; assert.ok(BX.reroll(S));
    assert.equal(jokers().length, 2); assert.ok(!jokers().includes(unsold));
    if (jokers().includes(bought)) again++;
  }
  assert.ok(again > 0);
});
test('Specialist: every shop also offers levels for the most played hand, without repeats', () => {
  for (let seed = 1; seed < 200; seed++) {
    const S = BX.newRun(seed);
    S.hands.pair.played = 3; S.hands.fullHouse.played = 4; S.perks.favourite = 1; S.phase = 'won'; BX.enterShop(S);
    const rest = S.shop.filter(o => o.t !== 'joker');
    assert.equal(rest.length, 3); assert.equal(rest[0].id, 'fullHouse'); assert.equal(new Set(rest.map(o => o.t + o.id)).size, 3);
  }
});
test('reserving: one offer per run, survives rerolls, comes once more at the same price next to the normal offers', () => {
  for (let seed = 1; seed < 200; seed++) {
    const S = BX.newRun(seed), next = () => { S.phase = 'won'; BX.enterShop(S); S.money = 1000; }, has = o => S.shop.filter(x => x.t === o.t && x.id === o.id).length;
    next();
    const i = seed % 4, o = { ...S.shop[i] }, price = BX.offerCost(S, o);
    assert.ok(BX.reserve(S, 'special')); assert.ok(BX.reserve(S, i));   // moves it
    assert.ok(!S.special.reserved); assert.equal(S.shop.filter(x => x.reserved).length, 1);
    for (let k = 0; k < 5; k++) { BX.reroll(S); assert.equal(has(o), 1); assert.equal(S.shop.length, o.t === 'joker' ? 5 : 4); }
    BX.nextBoss(S); next();
    assert.equal(S.shop.length, 5); assert.equal(has(o), 1); assert.equal(S.keptPerk, null);
    const at = S.shop.findIndex(x => x.kept);
    assert.equal(S.shop[at].id, o.id); assert.equal(BX.offerCost(S, S.shop[at]), price);
    for (const which of [at, at ? 0 : 1, 'special']) assert.equal(BX.reserve(S, which), false);   // once per run
    BX.reroll(S); assert.equal(S.shop.filter(x => x.kept).length, 1);
    if (seed % 2) { assert.ok(BX.buy(S, S.shop.findIndex(x => x.kept))); S.dealt = null; }
    next(); assert.equal(S.shop.length, 4); assert.ok(!S.shop.some(x => x.kept || x.reserved)); assert.equal(BX.reserve(S, 0), false);
  }
});
test('reserving a permanent upgrade, cancelling, and buying what is reserved', () => {
  const S = shopWith(1000), next = () => { S.phase = 'won'; BX.enterShop(S); S.money = 1000; };
  // Neither cancelling nor buying at once uses it up.
  BX.reserve(S, 'special'); BX.reserve(S, 'special'); next(); assert.equal(S.keptPerk, null);
  BX.reserve(S, 'special'); assert.ok(BX.buyPerk(S)); assert.equal(BX.reserve(S, 'special'), false); next(); assert.equal(S.keptPerk, null);
  S.shop[0] = { t: 'joker', id: 'clown' }; BX.reserve(S, 0); assert.ok(BX.buy(S, 0)); next(); assert.ok(!S.shop.some(o => o.kept));
  S.perks = {}; const { id } = S.special;
  assert.ok(BX.reserve(S, 'special')); next();
  assert.deepEqual(S.keptPerk, { id, sold: false }); assert.notEqual(S.special.id, id);
  assert.ok(BX.buyPerk(S, 'keptPerk')); assert.equal(BX.buyPerk(S, 'keptPerk'), false); assert.ok(BX.buyPerk(S)); assert.equal(S.perks[id], 1);
  next(); assert.equal(S.keptPerk, null); assert.equal(BX.buyPerk(S, 'keptPerk'), false);
  assert.equal(BX.reserve(S, 'special'), false);   // used up
});
test('runs saved before permanent upgrades existed still work', () => {
  const S = shopWith(100, ['clown']); delete S.perks;
  assert.equal(BX.freeSlots(S), 4);
  assert.ok(buyPerk(S, 'slot')); assert.equal(BX.freeSlots(S), 5);
  delete S.perks; BX.nextBoss(S); assert.ok(S.hand.length >= 7);
});
const deckRun = (id, seed = 1) => BX.newRun(seed, id);
test('decks: what each one starts with', () => {
  for (const d of BX.DECKS) for (let seed = 1; seed < 20; seed++) {
    const S = deckRun(d.id, seed);
    assert.equal(S.deck.length, d.ranks ? d.ranks.length * 4 : 52, d.id);
    assert.equal(new Set([...S.deck, ...S.jokers].map(x => x.id)).size, S.deck.length + S.jokers.length);
    if (d.suits) assert.ok(d.suits.every(s => S.deck.filter(c => c.s === s).length === 52 / d.suits.length));
    if (d.ranks) assert.ok(S.deck.every(c => d.ranks.includes(c.r)));
    assert.ok(S.deck.every(c => c.r >= 2 && c.r <= 14 && c.s >= 0 && c.s <= 3));
  }
  const kinds = S => S.deck.map(c => `${c.r}.${c.s}`).join();
  assert.equal(kinds(deckRun('chaos', 5)), kinds(deckRun('chaos', 5)));
  assert.notEqual(kinds(deckRun('chaos', 5)), kinds(deckRun('chaos', 6)));
  const H = deckRun('hermit'); H.boss.id = 'thorn'; H.next = H.boss; BX.startBoss(H);
  assert.deepEqual([H.hand.length, H.discards, BX.freeSlots(H)], [10, 4, 3]);
});
test("a deck's joker can't be sold, others can", () => {
  const S = deckRun('friend'), [old] = S.jokers;
  S.jokers.push({ uid: 'x', id: 'clown', v: 0 });
  BX.sell(S, old.uid); BX.sell(S, 'x');
  assert.deepEqual(S.jokers, [old]); assert.equal(BX.freeSlots(S), 4);
});
test('Power Deck reaches exp every 5 levels, Merchant earns no interest', () => {
  const S = deckRun('power'); S.boss.id = 'wall'; S.hands.pair.lv = 5;
  assert.equal(BX.scoreHand(S, cs('9s 9h'), []).exp, '1.1');
  assert.equal(BX.handStats('pair', 5).exp, 1);
  for (const [id, interest] of [['basic', true], ['merchant', false]]) {
    const T = deckRun(id); T.money = 50; T.target = B.of(1); BX.play(T, T.hand.slice(0, 5));
    assert.equal(T.reward.some(l => l.name.startsWith('Interest')), interest, id);
  }
});
test('bosses that could not hurt a deck never come up with it', () => {
  for (const [id, never] of [['twotone', ['rust', 'frost']], ['commoners', ['mask']]]) {
    const seen = new Set(), S = deckRun(id);
    for (let i = 0; i < 400; i++) { S.phase = 'won'; S.boss.n = 10; BX.enterShop(S); seen.add(S.next.id); }
    assert.equal(seen.size, BX.BOSSES.length - never.length); never.forEach(b => assert.ok(!seen.has(b), b));
  }
});
test('each deck unlocks the next one', () => {
  const at = BX.RULES.unlockAt, open = beaten => BX.DECKS.filter(d => BX.deckUnlocked(beaten, d.id)).length;
  assert.deepEqual([open({}), open({ basic: at - 1 }), open({ basic: at }), open({ basic: at, twotone: at })], [1, 1, 2, 3]);
  assert.equal(BX.nextDeck('power'), null);
});
test('runs saved before decks existed count as the basic deck', () => {
  const S = shopWith(100); delete S.deckId;
  assert.equal(BX.deckOf(S).id, 'basic'); BX.nextBoss(S); assert.equal(BX.freeSlots(S), 5);
});
test('every sound the screens ask for exists, and nothing breaks without audio', () => {
  require('../js/sound.js');
  const ui = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/ui.js'), 'utf8');
  const used = [...ui.matchAll(/\bsound\(([^;]*?)\);/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1])).filter(x => !['level', 'mult'].includes(x));
  assert.ok(used.length > 15);
  for (const name of [...used, 'chips', 'mult', 'exp', 'money', 'grow', 'note']) assert.equal(typeof BX.SOUNDS[name], 'function', name);
  BX.sound('won');
});
test('offline play saves every file the game uses', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const { CODE, PICTURES } = new Function('importScripts', 'self', 'BX', `${src}; return { CODE, PICTURES };`)(() => {}, { addEventListener() {} }, BX);
  const files = [...CODE, ...PICTURES], page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const [, f] of page.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(files.includes(f), f);
  for (const f of files) assert.ok(fs.existsSync(path.join(root, f)), f);
  for (const dir of ['js', 'css', 'assets/cards', 'assets/bosses', 'assets/jokers']) for (const f of fs.readdirSync(path.join(root, dir))) assert.ok(files.includes(`${dir}/${f}`), `${dir}/${f}`);
});

test('the preview is exactly the score you get, and changes nothing', () => {
  const ups = () => ({ grow: 1.4, grown: 20, retrigger: 2, xmult: 1.4, mult: 4, exp: 0.03, mentor: 1, held: 1.3 });
  for (const b of BX.BOSSES) for (const j of [...BX.JOKERS.map(x => x.id), null]) for (const plays of [4, 1]) {
    const S = run(j ? ['mirror', j, 'tips'] : [], b.id); S.plays = plays; S.money = 23; S.target = B.fromLog(500);
    S.hand.forEach((id, i) => { if (i % 2) Object.assign(BX.card(S, id).up, ups()); });
    const ids = S.hand.slice(0, 5), before = JSON.stringify(S), seen = BX.preview(S, ids);
    assert.equal(JSON.stringify(S), before);
    const real = BX.play(S, ids);
    assert.deepEqual([seen.score, seen.chips, seen.mult, seen.exp], [real.score, real.chips, real.mult, real.exp], `${b.id} ${j}`);
  }
  assert.equal(BX.preview(run(), []), null);
});
test('Crystal Ball: in some shops, kept by rerolls, for one boss, dearer each time', () => {
  const S = run(); let seen = 0;
  const shop = () => { S.phase = 'won'; BX.enterShop(S); S.money = 1000; };
  for (let i = 0; i < 600; i++) { shop(); if (S.crystal) seen++; }
  assert.ok(seen > 150 && seen < 250, `${seen} of 600`);
  const find = () => { do shop(); while (!S.crystal); };
  find(); BX.reroll(S); assert.ok(S.crystal);
  S.money = 9; assert.ok(!BX.buyCrystal(S));
  S.money = 10; assert.ok(BX.buyCrystal(S)); assert.equal(S.money, 0);
  S.money = 100; assert.ok(!BX.buyCrystal(S));
  BX.nextBoss(S); assert.ok(S.crystalOn);
  find(); assert.equal(BX.crystalCost(S), 12);
  BX.nextBoss(S); assert.ok(!S.crystalOn);   // not bought this time
});
test('the version number is raised when the game differs from the published one', t => {
  const git = (...a) => require('node:child_process').execFileSync('git', a, { cwd: `${__dirname}/..`, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const number = s => +s.match(/VERSION = (\d+)/)[1];
  let published;
  try { published = number(git('show', 'origin/master:js/version.js')); } catch { return t.skip('no published version to compare with'); }
  if (git('diff', '--name-only', 'origin/master', '--', 'js', 'css', 'assets', 'index.html', 'sw.js', 'manifest.webmanifest')) assert.ok(number(require('node:fs').readFileSync(`${__dirname}/../js/version.js`, 'utf8')) > published);
});
test('copies of a joker: rising price, no extra slot, half of the total back', () => {
  const S = shopWith(1000, ['clown', 'pebble', 'twins', 'ladder', 'intern']), at = S.jokers[4];
  const buy = id => { S.shop[0] = { t: 'joker', id }; const before = S.money; return BX.buy(S, 0) && before - S.money; };
  assert.equal(buy('bond'), false);
  assert.deepEqual([buy('intern'), buy('intern'), at.n, S.jokers.length], [20, 30, 3, 5]);
  assert.equal(BX.sellPrice(at), 30); assert.equal(BX.sellPrice(S.jokers[0]), 2);
});
test('a joker with copies counts that many times', () => {
  const copies = (jokers, ...n) => { const S = run(jokers); S.jokers.forEach((j, i) => { j.n = n[i]; }); return S; };
  const get = (S, k, cards = cs('9s 9h')) => BX.scoreHand(S, cards, [])[k];
  assert.equal(get(copies(['intern'], 3), 'exp'), '1.3');
  assert.equal(get(copies(['clown'], 3), 'mult'), '17');          // 2 + 3 × 5
  assert.equal(get(copies(['bond'], 3), 'mult'), '16');           // 2 × 2 × 2 × 2
  assert.equal(get(copies(['echo'], 2), 'chips'), '64');          // 10 + 5 × 9 + 9
  assert.equal(get(copies(['mirror', 'intern'], 2, 3), 'exp'), '1.9');
  assert.equal(get(copies(['crowd', 'recycler'], 1, 2), 'mult'), '11');
  assert.equal(BX.maxDiscards(copies(['recycler'], 2)), 5);
  const S = copies(['slowburn'], 2), [j] = S.jokers;
  assert.equal(get(S, 'exp'), '1.08'); BX.fire(S, 'boss'); assert.equal(j.v, 0.06); assert.equal(get(S, 'exp'), '1.12');
  const T = copies(['piggy'], 3); T.money = 0; BX.fire(T, 'boss'); assert.equal(T.money, 12);
});
test('jokers you have come up again more often, except those that are only on or off', () => {
  const count = { clown: 0, pebble: 0, shortcut: 0 }, S = shopWith(1e9, ['clown', 'shortcut']);
  for (let i = 0; i < 4000; i++) { S.rerolls = 0; BX.reroll(S); const ids = S.shop.filter(o => o.t === 'joker').map(o => o.id); assert.notEqual(ids[0], ids[1]); ids.forEach(id => { if (id in count) count[id]++; }); }
  assert.equal(count.shortcut, 0); assert.ok(count.clown > 2.5 * count.pebble, JSON.stringify(count));
});
test('sets: a bonus for different jokers of one set, stronger with extra copies', () => {
  const get = (jokers, k, cards = '9s 9h', n = [], boss) => { const S = run(jokers, boss); S.jokers.forEach((j, i) => { j.n = n[i] || 1; }); return BX.scoreHand(S, cs(cards), [])[k]; };
  assert.equal(get(['clown'], 'mult'), '7');
  assert.equal(get(['clown', 'twins'], 'mult'), '30');                          // (2 + 5 + 8) × 2
  assert.equal(get(['clown', 'twins', 'triplets'], 'mult'), '60');
  assert.equal(get(['clown', 'twins', 'triplets', 'finale'], 'exp'), '1.2');
  assert.equal(get(['clown', 'twins'], 'mult', '9s 9h', [2]), '48');             // (2 + 10 + 8) × 2.4
  assert.equal(get(['clown', 'twins'], 'mult', '9s 9h', [], 'hush'), '10');      // the disabled joker doesn't count
  assert.equal(get(['mirror', 'clown'], 'mult'), '12');                         // nor does a copied one
  assert.equal(get(['ladder', 'workhorse'], 'mult', '2s 3h 4c 5d 6s'), '12'); assert.equal(get(['ladder', 'workhorse'], 'mult'), '2');
  assert.equal(get(['level', 'intern'], 'exp', '9s 9h', [1, 2]), '1.32');       // 0.2 + 0.1 × 1.2
  const all = BX.SETS.flatMap(s => s.members); assert.equal(new Set(all).size, all.length); all.forEach(id => assert.ok(BX.joker(id), id));
  const S = run(['clown', 'twins']); S.jokers[0].n = 2;
  assert.equal(BX.setProgress(S, 'clown'), 'The Show 2/4: ×2.4 mult. With 3: ×4.8 mult');
  assert.match(BX.setText(S, 'encore'), /^The Show \(you have 2\)\. 2 different jokers: ×2 mult; 3: ×4 mult; 4: ×4 mult and \+0\.2 exp\. \+20% for each extra copy$/);
  assert.equal(BX.setProgress(S, 'pebble'), '');
});
test('Ouroboros grows only by the retriggers of the play that beats the boss', () => {
  const S = deal(run(['echo', 'ouroboros']), cs('9s 9h 8s 8h 2c 3d 4s 6h')), [, j] = S.jokers; j.v = 0.1;
  const ids = n => S.hand.slice(0, n);
  assert.equal(BX.play(S, ids(2)).exp, '1.1'); assert.equal(S.phase, 'play'); assert.equal(j.v, 0.1);   // no win: no growth
  S.target = B.of(1);
  const res = BX.play(S, ids(2));
  assert.equal(S.phase, 'won'); assert.equal(res.retriggers, 2);
  assert.equal(res.exp, '1.1'); assert.equal(j.v, 0.12);   // grows after the winning play has scored
});
test('jokers that depend on the run say what they add now, and add exactly that', () => {
  for (const [id, k, base] of [['crowd', 'mult', 2], ['shark', 'mult', 2], ['hoarder', 'chips', 28]]) {
    const S = run([id, 'recycler']), [j] = S.jokers; S.money = 23; j.n = 2;
    const now = +BX.jokerText(BX.joker(id), j.v, 2, S).match(/now \+(\d+) in total/)[1];
    assert.ok(now > 0); assert.equal(+BX.scoreHand(S, cs('9s 9h'), [])[k], base + now, id);
    assert.doesNotMatch(BX.jokerText(BX.joker(id)), /now/);
  }
});
