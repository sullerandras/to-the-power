// How good each kind of hand is at the start of a run, without jokers or levels.
// node tests/hands.js [boss starts per plan] ['{"three":{"mult":2}}' hand value overrides, see BX.HANDS]
const BX = require('./load.js'), { B } = BX;
const { bestPlay, junk } = require('./planner.js');
const N = +process.argv[2] || 1000;
for (const [t, v] of Object.entries(JSON.parse(process.argv.find(a => a.startsWith('{')) || '{}'))) Object.assign(BX.HANDS[t], v);

const S = BX.newRun(1), scores = {}, seed = { rng: 9 };
S.boss = { n: 1, id: 'wall' };   // no effect on scores
for (let i = 0; i < 200000; i++) {
  const d = [];
  while (d.length < 5) { const c = BX.pick(seed, S.deck); if (!d.includes(c)) d.push(c); }
  const { type } = BX.evaluate(d), l = scores[type] = scores[type] || [];
  if (l.length < 300) l.push(BX.scoreHand(S, d, [], true).score.m);
}
console.log('Score at level 1: typical (lowest - highest seen)');
Object.keys(BX.HANDS).filter(t => scores[t]).forEach(t => { const l = scores[t].sort((a, b) => a - b); console.log(' ', BX.HANDS[t].name.padEnd(16), l[l.length >> 1], `(${l[0]} - ${l[l.length - 1]})`); });

// Discards until one hand beats the boss, if possible.
for (const n of [1, 3, 5]) {
  const target = BX.target(n, 'thorn');
  console.log(`\nBoss ${n}, target ${B.fmt(target)}`);
  for (const hand of ['flush', 'straight', 'kind']) {
    let one = 0, won = 0, left = 0;
    for (let i = 0; i < N; i++) {
      const T = BX.newRun(i * 31 + 7);
      T.next = { n, id: 'wall' }; T.rng = i * 977 + 5; BX.startBoss(T); T.target = target;
      while (T.phase === 'play') {
        const b = bestPlay(T), j = junk(T, { hand });
        if (B.cmp(B.add(T.score, b.score), T.target) < 0 && T.discards && j.length) BX.discard(T, j);
        else BX.play(T, b.cards.map(c => c.id));
      }
      if (T.phase === 'won') { won++; left += T.plays; if (T.playsUsed === 1) one++; }
    }
    console.log(`  going for ${hand.padEnd(9)} beaten in one hand ${Math.round(100 * one / N)}%, beaten ${Math.round(100 * won / N)}%, unused plays $${(left / N).toFixed(2)}`);
  }
}
