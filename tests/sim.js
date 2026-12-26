// Simulated players, for tuning targets and prices.  node tests/sim.js [runs] ['{"reward":6}' rule overrides] [noperks] [noreserve] [flush] [deck id]
// Runs are split over half the CPU cores.
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const BX = require('./load.js'), { B } = BX;
const RUNS = +process.argv[2] || 100;
Object.assign(BX.RULES, JSON.parse(process.argv.find(a => a.startsWith('{')) || '{}'));
const PERKS = !process.argv.includes('noperks');
const RESERVE = !process.argv.includes('noreserve');
const DECK = process.argv.find(a => BX.DECKS_BY_ID[a]);
const FLUSH = process.argv.includes('flush');
const subsets = n => { const o = []; for (let m = 1; m < 1 << n; m++) { const s = []; for (let i = 0; i < n; i++) if (m >> i & 1) s.push(i); if (s.length <= 5) o.push(s); } return o; };
const SUB = {};

function bestPlay(S) {
  const n = S.hand.length; let best = null;
  for (const s of SUB[n] = SUB[n] || subsets(n)) {
    const ids = s.map(i => S.hand[i]);
    if (BX.playProblem(S, ids)) continue;
    const { score } = BX.scoreHand(S, BX.cards(S, ids), BX.cards(S, S.hand.filter(h => !ids.includes(h))), true);
    if (!best || B.cmp(score, best.score) > 0) best = { ids, score };
  }
  return best;
}
function junk(S) {   // chase whichever is closer: a flush or matching ranks
  const cards = BX.cards(S, S.hand);
  const bySuit = [0, 1, 2, 3].map(s => cards.filter(c => c.s === s)).sort((a, b) => b.length - a.length)[0];
  const keep = FLUSH || bySuit.length >= 4 ? bySuit : cards.filter(c => cards.filter(d => d.r === c.r).length > 1 || Object.keys(c.up).length);
  return cards.filter(c => !c.gold && !keep.includes(c)).sort((a, b) => a.r - b.r).slice(0, 5).map(c => c.id);
}
const RANK = { common: 1, uncommon: 2, rare: 4, legendary: 9 };
// Jokers that share a set with others you have are worth more.
const worth = (S, id) => RANK[BX.joker(id).rarity] + (BX.setOf(id) ? S.jokers.filter(j => j.id !== id && BX.setOf(j.id) === BX.setOf(id)).length : 0);
function shop(S) {
  for (let r = 0; r < 4; r++) {
    const fav = Object.keys(S.hands).sort((a, b) => S.hands[b].played - S.hands[a].played).slice(0, 2).flatMap(t => [t, ...BX.HANDS[t].inside]).filter(t => !FLUSH || t === 'flush');
    const order = S.shop.map((o, i) => ({ o, i })).sort((a, b) => (b.o.t === 'joker') - (a.o.t === 'joker') || BX.offerCost(S, b.o) - BX.offerCost(S, a.o));
    for (const { o, i } of order) {
      if (S.money < BX.offerCost(S, o)) continue;
      if (o.t === 'joker') {
        if (BX.freeSlots(S) <= 0 && !BX.ownedJoker(S, o.id)) {
          const worst = S.jokers.filter(j => !j.fixed).sort((a, b) => worth(S, a.id) - worth(S, b.id))[0];
          if (worst && worth(S, worst.id) < worth(S, o.id)) BX.sell(S, worst.uid);
        }
        BX.buy(S, i);
      } else if (o.t === 'level' && fav.includes(o.id)) BX.buy(S, i);
      else if (o.gold) BX.buy(S, i);
      else if (o.t === 'up' && !/remove|rank|suit/.test(o.id)) {
        const u = BX.UPGRADES_BY_ID[o.id];
        if (!BX.buy(S, i)) continue;
        const ids = BX.cards(S, S.dealt.cards).sort((a, b) => Object.keys(b.up).length - Object.keys(a.up).length || b.r - a.r).filter(c => BX.extraCost(S, [c.id]) <= S.money).slice(0, u.pick).map(c => c.id);
        if (!BX.choose(S, ids)) BX.skipDeal(S);
      }
    }
    if (PERKS && S.keptPerk) BX.buyPerk(S, 'keptPerk');
    // A bigger hand only up to 11 cards, to keep this fast.
    if (PERKS && !(S.special.id === 'hand' && BX.perkCount(S, 'hand') >= 3)) BX.buyPerk(S);
    if (S.money < BX.rerollCost(S) + 8 || !BX.reroll(S)) break;
  }
  if (RESERVE) {   // the best joker it can't pay, or else the permanent upgrade
    const [best] = S.shop.map((o, i) => ({ o, i })).filter(({ o, i }) => o.t === 'joker' && BX.canReserve(S, i) && BX.offerCost(S, o) > S.money).sort((a, b) => RANK[BX.joker(b.o.id).rarity] - RANK[BX.joker(a.o.id).rarity]);
    if (best && (!PERKS || S.special.sold || RANK[BX.joker(best.o.id).rarity] >= RANK.rare)) BX.reserve(S, best.i);
    else if (PERKS && !(S.special.id === 'hand' && BX.perkCount(S, 'hand') >= 3)) BX.reserve(S, 'special');
  }
  // additive jokers first, multipliers and exp last
  const late = j => (BX.joker(j.id).fx || []).some(f => f.do.xmult) ? 1 : 0;
  S.jokers.sort((a, b) => late(a) - late(b));
}
function simulate(i) {
  const S = BX.newRun(i * 7919 + 3, DECK); let maxExp = 1;
  while (S.phase !== 'over' && S.boss.n < 60) {
    if (S.phase === 'play') {
      const b = bestPlay(S);
      const enough = B.cmp(B.add(S.score, B.mul(b.score, S.plays)), S.target) >= 0;
      const j = junk(S);
      if (!enough && S.discards && j.length) BX.discard(S, j);
      else { const r = BX.play(S, b.ids); maxExp = Math.max(maxExp, +r.exp); }
    } else if (S.phase === 'won') BX.enterShop(S);
    else { shop(S); BX.nextBoss(S); }
  }
  return {
    'bosses beaten': S.boss.n - 1, 'top hand level': Math.max(...Object.values(S.hands).map(h => h.lv)), 'top exp': maxExp, 'top joker copies': Math.max(0, ...S.jokers.map(BX.copies)),
    'best hand, log10': Math.max(...S.log.flatMap(l => l.hands.map(h => B.log(h.score)))),
  };
}
if (!isMainThread) {
  const out = [];
  for (let i = workerData.k; i < RUNS; i += workerData.n) out.push(simulate(i));
  parentPort.postMessage(out);
} else {
  const n = Math.max(1, Math.min(RUNS, Math.floor(require('node:os').cpus().length / 2)));
  const jobs = Array.from({ length: n }, (_, k) => new Promise((ok, bad) => {
    new Worker(__filename, { argv: process.argv.slice(2), workerData: { k, n } }).on('message', ok).on('error', bad);
  }));
  Promise.all(jobs).then(parts => {
    const all = parts.flat(), q = a => [0.1, 0.25, 0.5, 0.75, 0.9, 1].map(p => +a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(2)).join(' / ');
    console.log(`${all.length} runs: 10% / 25% / median / 75% / 90% / max`);
    Object.keys(all[0]).forEach(k => console.log(k.padEnd(18), q(all.map(r => r[k]).sort((x, y) => x - y))));
  });
}
