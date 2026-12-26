// Simulated players with a goal.  node tests/planner.js [runs] ['{"reward":6}' rule overrides] [deck id] [thrift=0.4] [blind] [nohope] [json]
// A player commits to a plan (a hand type, and whether to dig with discards or save them), and buys what helps that plan
// more than keeping the money would. Prints how far they get, and what each joker was worth to them.
// nohope: doesn't count on finding more jokers of a set. future: weight of the late game when judging a purchase (0-1). depth: how strong the imagined late cards are.
// save: buys nothing in this many first shops. thrift: how highly money is valued. blind: ignores the late game when judging a purchase.
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const BX = require('./load.js'), { B, RULES } = BX;
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? +a.split('=')[1] : d; };
const RUNS = +process.argv[2] || 100, THRIFT = arg('thrift', 0.4), LAST = arg('last', 60), FUTURE = arg('future', 0.5), DEPTH = arg('depth', 1), SAVE = arg('save', 0), BLIND = process.argv.includes('blind');
Object.assign(RULES, JSON.parse(process.argv.find(a => a.startsWith('{')) || '{}'));
const DECK = process.argv.find(a => BX.DECKS_BY_ID[a]);
if (!isMainThread) { B.fmt = () => ''; Number.prototype.toLocaleString = () => ''; }   // only for display, and slow

const PLANS = ['flush', 'kind', 'straight'].flatMap(hand => ['dig', 'save'].map(discards => ({ hand, discards })));
const HIT = { flush: ['flush'], kind: ['three', 'twoPair'], straight: ['straight'] };
const LEVELS = { flush: 'flush', kind: 'pair', straight: 'straight' };
const size = c => BX.upgradeCount(c);
const strong = (a, b) => size(b) - size(a) || b.r - a.r;
const top = (list, f) => list.reduce((a, b) => (f(b) > f(a) ? b : a));

/* ---------- Playing a hand ---------- */
function groupsOf(cards) { const g = {}; cards.forEach(c => (g[c.r] = g[c.r] || []).push(c)); return Object.values(g); }
function runs(cards, need) {   // the strongest card of each rank, for every straight in the hand
  const by = {}; cards.slice().sort(strong).reverse().forEach(c => { by[c.r] = c; if (c.r === 14) by[1] = c; });
  const out = [];
  for (let lo = 1; lo + need - 1 <= 14; lo++) { const s = []; for (let r = lo; r < lo + need; r++) if (by[r]) s.push(by[r]); out.push(s); }
  return out;
}
function candidates(S, cards, m) {
  const need = m.four ? 4 : 5, out = [], add = l => { if (l.length) out.push(l.slice(0, 5)); };
  const g = groupsOf(cards).map(x => x.sort(strong)).sort((a, b) => b.length - a.length || strong(a[0], b[0]));
  add([cards.slice().sort(strong)[0]]);
  g.filter(x => x.length > 1).forEach((x, i, all) => { add(x); if (x.length > 3) add(x.slice(0, 3)); all.forEach((y, k) => { if (k !== i) add([...x.slice(0, 3), ...y.slice(0, 2)]); }); });
  for (let s = 0; s < 4; s++) {
    const suited = cards.filter(c => c.s === s).sort(strong);
    if (suited.length < need) continue;
    add(suited);
    groupsOf(suited).filter(x => x.length > 1).forEach(x => add([...x, ...suited.filter(c => !x.includes(c))]));
  }
  runs(cards, need).filter(r => r.length === need).forEach(add);
  const pad = BX.boss(S).needFive || m.allScore;
  const rest = pad && cards.slice().sort(strong);
  return pad ? out.map(l => [...l, ...rest.filter(c => !l.includes(c))].slice(0, 5)) : out;
}
function bestPlay(S) {
  const hand = BX.cards(S, S.hand), cards = hand.filter(c => !c.gold), m = BX.mods(S), act = BX.activeJokers(S);
  const mods = BX.mods, active = BX.activeJokers; let best = null;
  BX.mods = () => m; BX.activeJokers = () => act;   // the same for every candidate
  // Multipliers score last.
  for (const l of candidates(S, cards, m)) {
    l.sort((a, b) => (a.up.xmult || 1) - (b.up.xmult || 1));
    const res = BX.scoreHand(S, l, hand.filter(c => !l.includes(c)), true);
    if (!best || B.cmp(res.score, best.score) > 0) best = { cards: l, score: res.score, has: res.ev.has };
  }
  BX.mods = mods; BX.activeJokers = active;
  return best;
}
function junk(S, plan) {
  const cards = BX.cards(S, S.hand).filter(c => !c.gold); let keep;
  if (plan.hand === 'flush') { const s = top([0, 1, 2, 3], x => cards.filter(c => c.s === x).reduce((n, c) => n + 1 + 0.3 * size(c), 0)); keep = cards.filter(c => c.s === s); }
  else if (plan.hand === 'straight') keep = top(runs(cards, 5), r => r.length + 0.1 * r.reduce((n, c) => n + size(c), 0));
  else keep = groupsOf(cards).filter(g => g.length > 1).flat().concat(cards.filter(c => size(c) > 1));
  return cards.filter(c => !keep.includes(c)).sort(strong).reverse().slice(0, 5).map(c => c.id);
}
function step(S, plan) {
  const b = bestPlay(S);
  if (!b) return BX.discard(S, S.hand.slice(0, 5));
  const enough = B.cmp(B.add(S.score, B.mul(b.score, S.plays)), S.target) >= 0;
  if (!enough && S.discards && (plan.discards === 'dig' || !HIT[plan.hand].some(t => b.has[t]))) {
    const j = junk(S, plan); if (j.length) return BX.discard(S, j);
  }
  const ids = b.cards.map(c => c.id);
  S.hand = [...ids, ...S.hand.filter(id => !ids.includes(id))];
  return BX.play(S, ids);
}

/* ---------- Judging a build ---------- */
const clone = S => ({ ...S, log: [], recent: [], perks: { ...S.perks }, hands: Object.fromEntries(Object.entries(S.hands).map(([t, h]) => [t, { ...h }])), jokers: S.jokers.map(j => ({ ...j })), deck: S.deck.map(c => ({ ...c, up: { ...c.up } })) });
const offPlan = (S, plan) => {
  const cards = S.deck.filter(c => !c.gold);
  if (plan.hand === 'flush') { const s = top([0, 1, 2, 3], x => cards.filter(c => c.s === x).reduce((n, c) => n + 1 + size(c), 0)); return c => c.s !== s; }
  if (plan.hand === 'kind') { const r = top(cards.map(c => c.r), x => cards.filter(c => c.r === x).reduce((n, c) => n + 1 + size(c), 0) + x / 100); return c => c.r !== r; }
  return c => c.r < 6;
};
const deckFor = (S, plan) => { const off = offPlan(S, plan); return S.deck.filter(c => !c.gold).sort((a, b) => off(a) - off(b) || strong(a, b)); };   // best for the plan first
function arrange(S) {   // additions, then multipliers; copying jokers in front of the last one
  const rank = j => { const d = BX.joker(j.id); return d.copyRight ? 2.5 : (d.fx || []).some(f => f.do.exp) ? 3 : (d.fx || []).some(f => f.do.xmult) ? 2 : 1; };
  S.jokers.sort((a, b) => rank(a) - rank(b));
}
// The goal: the same build some bosses later, with a thinner deck, higher levels and two strong cards.
function later(S, plan) {
  const L = { ...clone(S), hopeful: !process.argv.includes('nohope') }, deck = deckFor(L, plan), keep = Math.max(20, deck.length - 18);
  deck.slice(0, 2).forEach(c => { c.up.magnet = (c.up.magnet || 0) + 1; c.up.retrigger = (c.up.retrigger || 0) + 2 * DEPTH; c.up.mult = (c.up.mult || 0) + 8 * DEPTH; c.up.xmult = (c.up.xmult || 1) * 1.96 ** DEPTH; });
  const gone = new Set(deck.slice(keep)); L.deck = L.deck.filter(c => !gone.has(c));
  L.hands[LEVELS[plan.hand]].lv += 6;
  L.deck.forEach(c => { if (c.up.grow) c.up.grown = Math.round(BX.addedChips(c) * c.up.grow ** 6) - (c.up.chips || 0); });
  L.jokers.forEach(j => (BX.joker(j.id).fx || []).forEach(f => { if (f.on === 'boss' && typeof f.do.grow === 'number') j.v += f.do.grow * 6; if (f.on === 'play' && f.do.grow) j.v += 12 * f.do.grow; if (f.on === 'discard' && f.do.grow) j.v += 25; if (f.on === 'card' && f.do.grow) j.v += 60 * f.do.grow; }));
  return L;
}
// Later on, one more joker of the furthest set will have turned up. Without this, a player never starts a set.
const setState = BX.setState;
BX.setState = (S, set, active) => {
  const st = setState(S, set, active);
  if (!S.hopeful || !st.count || BX.SETS.some(o => o !== set && setState(S, o, active).count > st.count)) return st;
  const tier = Object.keys(set.tiers).map(Number).filter(n => n <= st.count + 1).pop();
  return { ...st, bonus: BX.boosted(set.tiers[tier], st.boost) };
};
// Mean log10 of the total score in a boss without effects.
function power(S, plan, n) {
  let sum = 0;
  for (let k = 0; k < n; k++) {
    const T = clone(S); arrange(T);
    T.rng = (S.seed + S.boss.n * 1009 + k * 7577) | 0; T.next = { n: S.boss.n + 1, id: 'wall' }; T.crystal = null;
    BX.startBoss(T); T.target = { m: 1, e: 1e12 };
    while (T.phase === 'play') step(T, plan);
    sum += Math.max(0, B.log(T.score));
  }
  return sum / n;
}
const NOW = 8, LATER = 5;
const judge = (S, plan) => ({ now: power(S, plan, NOW), later: BLIND ? 0 : power(later(S, plan), plan, LATER) });

/* ---------- Shopping ---------- */
const targetLog = (S, ahead) => B.log(BX.target(Math.max(1, S.boss.n + ahead - BX.perkCount(S, 'slow')), 'thorn'));
function targets(S, u, plan, dealt) {   // the dealt cards an upgrade goes on
  const good = deckFor(S, plan).filter(c => dealt.includes(c.id)), off = good.slice().reverse();
  if (u.id === 'remove') return off.slice(0, 3);
  if (u.id === 'held' || u.id === 'mentor') return off.sort((a, b) => size(b) - size(a)).slice(0, 1);
  if (u.id === 'rank') return good.filter(c => c.r < 14).slice(0, 2);
  if (/^suit/.test(u.id)) { const s = +u.id[4]; return good.filter(c => c.s !== s).slice(0, 3); }
  if (u.id === 'magnet') return good.slice(0, 6).sort((a, b) => (a.up.magnet || 0) - (b.up.magnet || 0) || strong(a, b)).slice(0, 1);
  return good.slice(0, u.pick);
}
const income = (S, id) => ({ piggy: 4, tips: 1, coupon: 1 }[id] || 0);   // rough $ per boss
function shop(S, me, notes) {
  if (S.boss.n <= SAVE) return;
  let base, plan;
  const rethink = () => {   // change plans only for a clear gain
    let best = null;
    for (const p of PLANS) { const j = judge(S, p), v = j.now + (BLIND ? 0 : j.later * 0.5) + (me.plan === p ? 0.1 : 0); if (!best || v > best.v) best = { v, p, j }; }
    me.plan = plan = best.p; base = best.j;
  };
  rethink();
  for (let turn = 0, rerolls = 0; turn < 25; turn++) {
    const climb = targetLog(S, 2) - targetLog(S, 1), margin = base.now - targetLog(S, 1);
    const danger = margin < 0.25;
    // Income of about $10 has to buy one boss of climb; that is what a dollar is worth.
    const dollar = THRIFT * climb / 10, gain = j => (1 - (danger ? 0.4 : 1) * FUTURE) * (j.now - base.now) + (BLIND ? 0 : (danger ? 0.4 : 1) * FUTURE * (j.later - base.later));
    const price = c => dollar * (danger ? 0.5 : 1) * c * (S.money <= 30 ? 1.25 : 1);   // below $30, spending also loses interest
    let best = null; const offer = (net, act) => { if (net > 0 && (!best || net > best.net)) best = { net, act }; };
    let weakest = null;
    const tested = f => { const T = clone(S); f(T); return gain(judge(T, plan)); };
    for (let i = 0; i < S.shop.length; i++) {
      const o = S.shop[i]; if (o.sold || (o.t !== 'joker' && BX.offerCost(S, o) > S.money)) continue;
      if (o.t === 'joker') {
        const cost = BX.offerCost(S, o), full = !BX.ownedJoker(S, o.id) && BX.freeSlots(S) <= 0; let out = null;
        if (full) {
          if (!weakest) S.jokers.filter(j => !j.fixed).forEach(j => { const v = tested(T => { T.jokers = T.jokers.filter(x => x.uid !== j.uid); }) - income(S, j.id) * 6 * dollar; if (!weakest || v > weakest.v) weakest = { v, j }; });
          if (!weakest) continue;
          out = weakest.j;
        }
        const v = tested(T => {
          if (out) T.jokers = T.jokers.filter(x => x.uid !== out.uid);
          const have = BX.ownedJoker(T, o.id); if (have) have.n = BX.copies(have) + 1; else T.jokers.push({ uid: 'new', id: o.id, v: BX.joker(o.id).v || 0 });
        }) + (income(S, o.id) - (out ? income(S, out.id) : 0)) * 6 * dollar;
        const back = out ? BX.sellPrice(out) : 0;
        if (!o.seen) { o.seen = true; notes.push({ id: o.id, n: S.boss.n, first: !BX.ownedJoker(S, o.id), worth: v / dollar, plan: plan.hand + ' ' + plan.discards, with: S.jokers.map(j => j.id) }); o.note = notes[notes.length - 1]; }
        if (cost <= S.money + back) offer(v - price(cost - back), () => { if (out) BX.sell(S, out.uid); if (BX.buy(S, i) && o.note) o.note.bought = true; });
      } else if (o.t === 'level') {
        offer(tested(T => { T.hands[o.id].lv += o.levels; }) - price(o.cost), () => BX.buy(S, i));
      } else if (!o.gold) {
        if (BX.buyProblem(S, i)) continue;
        // Judged by an imagined deal, because the real one is seen only after paying.
        const u = BX.UPGRADES_BY_ID[o.id], D = clone(S); D.rng = (S.seed + S.boss.n * 6151 + turn * 389 + i * 97) | 0; D.dealt = { id: u.id, cards: BX.dealCards(D) };
        const pick = T => targets(T, u, plan, T.dealt.cards).map(c => c.id).filter(id => BX.extraCost(T, [id]) <= T.money);
        D.money -= o.cost; const ids = pick(D); if (!ids.length) continue;
        offer(tested(T => { ids.forEach(id => u.apply(BX.card(T, id), T)); }) - price(o.cost + BX.extraCost(D, ids)), () => {
          if (!BX.buy(S, i)) return;
          const real = pick(S);
          if (!real.length || tested(T => { real.forEach(id => u.apply(BX.card(T, id), T)); }) <= price(BX.extraCost(S, real)) || !BX.choose(S, real)) BX.skipDeal(S);
        });
      }
    }
    const { id, sold } = S.special, cost = BX.perkCost(S, id);
    if (!sold && cost <= S.money) {
      const v = id === 'slow' ? climb : ['hand', 'play', 'discard'].includes(id) ? tested(T => { T.perks[id] = (T.perks[id] || 0) + 1; }) : id === 'slot' ? (BX.freeSlots(S) <= 0 ? 0.6 * climb * 2 : 0) : 15 * dollar;
      if (!(id === 'hand' && BX.perkCount(S, 'hand') >= 4)) offer(v - price(cost), () => BX.buyPerk(S));
    }
    if (best) { best.act(); arrange(S); base = judge(S, plan); continue; }
    if (rerolls++ < 5 && S.money - BX.rerollCost(S) >= (danger ? 6 : 27) && BX.reroll(S)) continue;
    break;
  }
  arrange(S);
}

function simulate(i) {
  const S = BX.newRun(i * 7919 + 3, DECK), me = { plan: PLANS[0] }, notes = [];
  while (S.phase !== 'over' && S.boss.n < LAST) {
    if (S.phase === 'play') step(S, me.plan);
    else if (S.phase === 'won') { BX.enterShop(S); S.log = S.log.slice(-1); }
    else { shop(S, me, notes); BX.nextBoss(S); }
  }
  return { beaten: S.boss.n - 1, plan: me.plan.hand + ' ' + me.plan.discards, money: S.money, monster: Math.max(...S.deck.map(size)), notes };
}

if (!isMainThread) {
  parentPort.on('message', i => (i === null ? process.exit(0) : parentPort.postMessage(simulate(i))));
} else if (require.main === module) {
  const n = Math.max(1, Math.min(RUNS, arg('workers', Math.floor(require('node:os').cpus().length / 2)))), all = []; let next = 0;
  Promise.all(Array.from({ length: n }, () => new Promise((ok, bad) => {
    const w = new Worker(__filename, { argv: process.argv.slice(2) }), give = () => (next < RUNS ? w.postMessage(next++) : (w.postMessage(null), ok()));
    w.on('message', r => { all.push(r); give(); }).on('error', bad); give();
  }))).then(() => {
    if (process.argv.includes('json')) return console.log(JSON.stringify(all));
    const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
    console.log(`${all.length} runs: 10% / 25% / median / 75% / 90% / max`);
    console.log('mean beaten', (all.reduce((a, r) => a + r.beaten, 0) / all.length).toFixed(1), ' runs past boss 20:', all.filter(r => r.beaten > 20).length);
    for (const k of ['beaten', 'monster', 'money']) console.log(k.padEnd(9), [0.1, 0.25, 0.5, 0.75, 0.9, 1].map(p => q(all.map(r => r[k]), p)).join(' / '));
    const plans = {}; all.forEach(r => { (plans[r.plan] = plans[r.plan] || []).push(r.beaten); });
    console.log('last plan:', Object.entries(plans).map(([p, l]) => `${p} ${l.length}x (median ${q(l, 0.5)})`).join(', '));
    const phases = [['bosses 1-4', 1, 4], ['5-12', 5, 12], ['13+', 13, 999]], notes = all.flatMap(r => r.notes).filter(x => x.first);
    console.log(`\nWorth of a first copy in $, median and top quarter, then how often it was bought\n${'joker'.padEnd(22)}price  ${phases.map(p => p[0].padEnd(20)).join('')}`);
    BX.JOKERS.forEach(j => console.log(`${j.name.padEnd(22)}${('$' + j.cost).padEnd(7)}${phases.map(([, a, b]) => {
      const l = notes.filter(x => x.id === j.id && x.n >= a && x.n <= b), w = l.map(x => x.worth);
      return (l.length < 5 ? '-' : `${Math.round(q(w, 0.5))} / ${Math.round(q(w, 0.75))}  ${Math.round(100 * l.filter(x => x.bought).length / l.length)}%`).padEnd(20);
    }).join('')}`));
  });
}
module.exports = { bestPlay, junk };
