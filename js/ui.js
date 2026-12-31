// Everything on screen. Reads the run (S), calls the functions in game.js, and redraws.
(function (BX) {
  'use strict';
  const { B, RULES, sound } = BX, $ = id => document.getElementById(id);
  const SAVE = 'to-the-power.run', PREFS = 'to-the-power.prefs';
  const V = { sel: new Set(), anim: null, tab: 'log', open: new Set(), picks: new Set(), all: false, confirm: null, last: null, joker: null, decks: false, unlocked: null };
  let prefs = { speed: 'normal', volume: 'normal', best: 0, bestHand: null, decks: {}, deckSort: 'suit' }, S;   // decks: most bosses beaten with each

  /* ---------- Saving ---------- */
  const load = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  function save() {
    const write = () => { localStorage.setItem(SAVE, JSON.stringify(S)); localStorage.setItem(PREFS, JSON.stringify(prefs)); };
    try { write(); } catch {
      // Storage full: drop step details of the oldest half of the log, keep the totals.
      S.log.slice(0, Math.ceil(S.log.length / 2)).forEach(e => e.hands.forEach(h => { h.steps = []; }));
      try { write(); } catch { /* private window: play on without saving */ }
    }
  }

  /* ---------- Pieces ---------- */
  const long = (s, n) => (String(s).length > n ? ' long' : '');
  const dollars = n => (n < 0 ? `−$${-n}` : `$${n}`);
  const cardHTML = (c, { cls = '', act = '', drag = false, pop = false, price = 0 } = {}) => {
    const badges = BX.badges(c), off = BX.isDebuffed(S, c);
    const title = [BX.cardName(c), ...badges.map(b => b.long), off ? 'Disabled by this boss' : ''].filter(Boolean).join('\n');
    return `<div class="card ${cls} ${off ? 'off' : ''}" data-id="${c.id}" title="${title}" ${act ? `data-act="${act}" role="button" tabindex="0" aria-pressed="${cls.includes('sel')}" aria-label="${title}"` : ''} ${drag ? 'data-list="hand" data-swipe' : ''}>
      ${pop ? '<div class="pop"></div>' : ''}<img src="assets/cards/${c.gold ? `gold${c.gold}` : 'shcd'[c.s] + c.r}.svg" alt="${BX.cardName(c)}" draggable="false">
      <div class="badges">${badges.map(b => `<span class="${b.kind}">${b.short}</span>`).join('')}</div>${price ? `<div class="price">$${price}</div>` : ''}</div>`;
  };
  const bossHTML = (id, n) => `<div class="boss"><img src="assets/bosses/${id}.svg" alt=""><div><div class="dim">Boss ${n}</div><h2>${BX.BOSSES_BY_ID[id].name}</h2></div></div>`;

  // Full screen needs a tap. No button where the browser can't do it (iPhones) or when opened from the home screen.
  const canFull = document.fullscreenEnabled && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const fullLabel = () => (document.fullscreenElement ? 'Leave full screen' : 'Full screen');

  // Record, speed and new run: in the left panel on wide screens, in the menu on phones (CSS shows one of them).
  const goalHTML = () => {
    const d = BX.deckOf(S), next = BX.nextDeck(d.id), best = prefs.decks[d.id] || 0;
    return next && !BX.deckUnlocked(prefs.decks, next.id) ? `Beat ${RULES.unlockAt} bosses with this deck to unlock the ${next.name} (best: ${best})` : '';
  };
  const footHTML = () => `<div class="foot"><div title="${BX.deckOf(S).text}${goalHTML() ? `\n${goalHTML()}` : ''}"><b>${BX.deckOf(S).name}</b>${goalHTML() ? `<br><span class="dim">Next deck:</span> best ${prefs.decks[BX.deckOf(S).id] || 0} of ${RULES.unlockAt} bosses` : ''}</div><div><span class="dim">Record:</span> ${prefs.best ? `boss ${prefs.best} beaten` : 'none yet'}${prefs.bestHand ? `<br><span class="dim">Best hand:</span> ${B.fmt(prefs.bestHand)}` : ''}</div>
        <label>Scoring speed <select class="speed">${['slow', 'normal', 'fast', 'instant'].map(x => `<option value="${x}" ${x === prefs.speed ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></label>
        <label>Sound <select class="volume">${Object.keys(BX.VOLUMES).map(x => `<option value="${x}" ${x === prefs.volume ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></label>
        ${canFull ? `<button class="compact" data-act="full">${fullLabel()}</button>` : ''}
        <div class="pair"><button data-act="all">All jokers</button><button data-act="decks">New run</button></div><div class="version">${versionText()}</div></div>`;
  // The game starts from a copy saved on the device, which can be older than the published one.
  let latest = null;   // the published version, 0 when it can't be reached
  const versionText = () => `Version ${BX.VERSION}${latest === null ? '' : !latest ? " (can't check for updates)" : latest > BX.VERSION ? `. Version ${latest} is out: close and reopen the game to get it` : ' (latest)'}`;
  async function checkVersion() {
    try { latest = +(await (await fetch('js/version.js', { cache: 'no-store' })).text()).match(/VERSION = (\d+)/)[1]; } catch { latest = 0; }
    document.querySelectorAll('.version').forEach(e => { e.textContent = versionText(); });
  }

  /* ---------- Left ---------- */
  function drawLeft() {
    const score = V.anim ? V.anim.scoreBefore : S.score, s = B.fmt(score);
    const pct = Math.min(100, B.cmp(score, S.target) >= 0 ? 100 : 100 * 10 ** (B.log(score) - B.log(S.target)));
    $('left').innerHTML = `<h1>To the Power<sup>x</sup></h1>
      ${bossHTML(S.boss.id, S.boss.n)}
      <div class="twist">${BX.boss(S).text}</div>
      <div class="score"><div class="dim">Round score</div><div class="big${long(s, 11)}" id="score">${s}</div>
        <div class="target"><span class="dim">Target</span> <b>${B.fmt(S.target)}</b></div>
        <div class="bar"><i id="bar" style="width:${pct}%"></i></div></div>
      <div class="stats"><div>Plays<b class="chips">${S.plays}</b></div><div>Discards<b class="mult">${S.discards}</b></div>
        <div>Money<b class="money">${dollars(V.anim ? V.anim.money : S.money)}</b></div><div class="left"><span class="wide">Cards left</span><span class="compact">Deck</span><b>${S.draw.length}<span class="dim" style="font-size:15px"> / ${S.deck.length}</span></b><button class="compact" data-act="deck" aria-label="See deck, ${S.draw.length} of ${S.deck.length} cards left"></button></div></div>
      ${footHTML()}<button class="compact" data-act="menu">Menu</button>`;
  }

  /* ---------- Jokers ---------- */
  const jokerInfo = j => {
    const d = BX.joker(j.id), copying = d.copyRight ? BX.activeJokers(S).find(a => a.inst.uid === j.uid) : null;
    return BX.jokerText(d, j.v, BX.copies(j), S) + (d.copyRight ? ` (${copying && copying.def.fx ? `now ${copying.def.name}` : 'nothing to copy now'})` : '');
  };
  const setLine = text => (text ? `<span class="set">${text}</span>` : '');
  const copiesBadge = j => (BX.copies(j) > 1 ? `<b class="copies" aria-hidden="true" title="${BX.copies(j)} copies">×${BX.copies(j)}</b>` : '');
  const jokerTools = (j, i, dis) => {
    const name = BX.joker(j.id).name;
    return `<div class="tools"><button data-act="left" data-uid="${j.uid}" aria-label="Move ${name} left" ${i ? dis : 'disabled'}>◀</button>
        <button data-act="sell" data-uid="${j.uid}" ${j.fixed ? 'disabled title="This joker came with your deck"' : dis}>${j.fixed ? "Can't sell" : V.confirm === j.uid ? 'Really sell?' : `Sell $${BX.sellPrice(j)}`}</button>
        <button data-act="right" data-uid="${j.uid}" aria-label="Move ${name} right" ${i < S.jokers.length - 1 ? dis : 'disabled'}>▶</button></div>`;
  };
  function drawJokers() {
    const jokers = V.anim ? V.anim.jokers : S.jokers;
    const active = new Set(BX.activeJokers(S).map(a => a.inst.uid)), setId = j => (active.has(j.uid) && BX.setOf(j.id) ? `data-set="set-${BX.setOf(j.id).id}"` : '');
    const count = S.jokers.length + Math.max(0, BX.freeSlots(S));
    $('jokers').style.setProperty('--slots', count);
    $('jokers').innerHTML = Array.from({ length: count }, (_, i) => {
      const j = jokers[i];
      if (!j) return '<div class="joker empty">Joker slot</div>';
      const d = BX.joker(j.id), dis = V.anim ? 'disabled' : '';
      return `<div class="joker ${active.has(j.uid) ? '' : 'muted'}" data-id="${j.uid}" ${setId(j)} ${V.anim ? '' : 'data-list="jokers"'}><div class="pop"></div>
        <img src="assets/jokers/${d.id}.svg" alt="" draggable="false">${copiesBadge(j)}<h3 class="${d.rarity}">${d.name}</h3>
        <p>${jokerInfo(j)}${setLine(BX.setProgress(S, j.id))}</p>
        ${jokerTools(j, i, dis)}
        <div class="peek compact" role="button" tabindex="0" data-act="joker" data-uid="${j.uid}" title="${d.name}" aria-label="${d.name}${BX.copies(j) > 1 ? `, ${BX.copies(j)} copies` : ''}: details"></div></div>`;
    }).join('');
    fitJokers();
  }
  // Too many jokers to read their texts side by side: show pictures and names, details on click.
  const fitJokers = () => { const e = $('jokers'); const n = e.children.length, w = e.clientWidth / n; e.classList.toggle('dense', w < 112); e.classList.toggle('tiny', w < 56); e.classList.toggle('many', n > 6); };

  /* ---------- Centre ---------- */
  /* With a Crystal Ball: how the score changed since the same cards and jokers were last in another order. */
  function orderNote(ids, score) {
    const jokers = S.jokers.map(j => j.uid), set = a => a.slice().sort().join();
    const key = [S.log.length, S.plays, S.discards, set(ids), set(S.hand), set(jokers)].join('|'), order = `${ids}|${jokers}`, old = V.order;
    if (!old || old.key !== key) V.order = { key, order, score, note: '' };
    else if (old.order !== order) {
      const l = B.log(score) - B.log(old.score), up = l > 0, pct = (10 ** Math.abs(l) - 1) * 100;
      const text = pct < 0.01 ? 'Same score in this order' : pct < 10 ? `${up ? '+' : '−'}${BX.num(up ? pct : (1 - 10 ** l) * 100)}% from the new order` : `${up ? '×' : '÷'}${B.fmt(B.fromLog(Math.abs(l)))} from the new order`;
      V.order = { key, order, score, note: Number.isFinite(l) ? `<b class="${pct < 0.01 ? '' : up ? 'money' : 'mult'}">${text}</b>` : '' };
    }
    return V.order.note;
  }
  function crystalFormula(ids) {
    const r = BX.preview(S, ids), total = B.add(S.score, r.score), change = orderNote(ids, r.score);
    const short = B.add(S.target, B.mul(total, -1));
    const goal = r.repeated ? 'Already played: scores 0' : B.cmp(total, S.target) >= 0 ? 'Beats the boss' : `${B.fmt(short)} short`;
    return { title: BX.handName(r), note: [change, goal].filter(Boolean).join(' · '), chips: r.chips, mult: r.mult, exp: r.exp, score: B.fmt(r.score) };
  }
  function formulaHTML() {
    let f = { title: 'Select cards to see their hand', note: '', chips: '–', mult: '–', exp: '–', score: '–' };
    const sel = S.hand.filter(id => V.sel.has(id) && !BX.card(S, id).gold);
    if (S.crystalOn) f.note = 'Crystal Ball: shows the real score';
    if (V.anim) f = V.anim.f;
    else if (S.crystalOn && !BX.playProblem(S, [...V.sel])) f = crystalFormula(sel);
    else if (sel.length) {
      const ev = BX.evaluate(BX.cards(S, sel), BX.mods(S)), sum = k => BX.num(BX.handParts(S, ev).reduce((n, p) => n + p[k], k === 'exp' ? 1 : 0));
      const repeat = BX.boss(S).noRepeat && S.usedTypes.includes(BX.handKey(ev));
      f = { title: BX.handName(ev), note: repeat ? 'Already played: would score 0' : 'Base values, before cards and jokers', chips: sum('chips'), mult: sum('mult'), exp: sum('exp'), score: '?' };
    } else if (V.last) f = V.last;
    const val = (k, cls) => `<div><div class="val ${cls}${long(f[k], k === 'score' ? 11 : 8)}" id="f-${k}">${f[k]}</div><small>${k}</small></div>`;
    return `<div class="formula"><div class="top"><strong id="f-title">${f.title}</strong><span id="f-note" class="dim">${f.note}</span></div>
      <div class="eq">${val('chips', 'chips')}<span class="op">×</span>${val('mult', 'mult')}<span class="op">^</span>${val('exp', 'exp')}<span class="op">=</span>${val('score', '')}</div></div>`;
  }
  const addsHTML = (chips, mult, exp) => [['chips', chips], ['mult', mult], ['exp', exp]].filter(([, n]) => n > 1e-9).map(([k, n]) => `<span class="${k}">+${BX.num(n)}${k === 'exp' ? ' exp' : ''}</span>`).join(' ');
  // Every hand type in the selected cards, with what it adds.
  const typesHTML = () => `<div class="types">${BX.handParts(S, BX.evaluate(BX.cards(S, S.hand.filter(id => V.sel.has(id))), BX.mods(S)))
    .map(p => `<div><span>${BX.HANDS[p.type].name} <span class="dim">level ${p.lv}</span></span><b>${addsHTML(p.chips, p.mult, p.exp)}</b></div>`).join('')}${mentorHTML()}${goldHTML()}</div>`;
  const leavingNow = () => BX.leaving(S, BX.cards(S, S.hand.filter(id => !V.sel.has(id))));
  const mentorHTML = () => leavingNow().taught.map(c => `<div><span>${BX.cardName(c)} <span class="dim">one of these types at random, then discarded</span></span><b class="held">+${c.up.mentor} level${c.up.mentor > 1 ? 's' : ''}</b></div>`).join('');
  const goldHTML = () => {
    const { pay, lose } = leavingNow();
    return pay.length ? `<div><span>Gold cards${lose.length ? ` <span class="dim">then lose ${lose.map(BX.cardName).join(' ')}, unless this hand wins</span>` : ''}</span><b class="money">+$${pay.reduce((n, c) => n + c.gold, 0)}</b></div>` : '';
  };
  // keepCards: during a swipe the card elements must stay, or the browser loses track of the finger.
  function drawCenter(keepCards) {
    $('center').style.setProperty('--n', Math.max(RULES.handSize, S.hand.length));   // phones size and arrange the cards by these
    $('center').style.setProperty('--cols', Math.ceil(Math.max(RULES.handSize, S.hand.length) / 2));
    if (!V.anim && S.phase === 'won') return drawWon();
    if (!V.anim && S.phase === 'over') return drawOver();
    if (!V.anim && S.phase === 'shop') return drawShop();
    const problem = BX.playProblem(S, [...V.sel]), a = V.anim;
    const hand = a ? a.held : BX.cards(S, S.hand), now = a || problem ? null : leavingNow(), lose = now ? [...now.taught, ...now.lose] : [];
    const html = `${formulaHTML()}
      <div id="table" class="row">${a ? a.played.map(c => cardHTML(c, { pop: true })).join('') : V.sel.size && !problem ? typesHTML() : `<span class="hint">${V.sel.size ? problem : 'Select up to 5 cards to play or discard: click them, or swipe across them. Drag a card upward to move it.'}</span>`}</div>
      <div id="hand" class="row">${hand.map(c => cardHTML(c, a ? { pop: true } : { cls: V.sel.has(c.id) ? 'sel' : lose.includes(c) ? 'lose' : '', act: 'card', drag: true, pop: true })).join('')}</div>
      <div class="actions">${a ? '<button class="primary" data-act="skip">Skip to result</button>' : `
        <button class="primary" data-act="play" ${problem ? 'disabled' : ''}>Play hand</button>
        <button class="second" data-act="discard" ${!S.discards || !V.sel.size ? 'disabled' : ''}>Discard</button><span class="gap"></span>
        <span class="dim">Sort by</span><button data-act="sort" data-by="rank" aria-pressed="${S.sort === 'rank'}">Rank</button><button data-act="sort" data-by="suit" aria-pressed="${S.sort === 'suit'}">Suit</button>`}</div>`;
    if (!keepCards) { $('center').innerHTML = html; return; }
    const next = document.createElement('div'), old = [...$('center').children];
    next.innerHTML = html;
    [...next.children].forEach((e, i) => {
      if (e.id !== 'hand') return old[i].replaceWith(e);
      [...e.children].forEach((c, k) => { const card = old[i].children[k]; card.className = c.className; card.setAttribute('aria-pressed', c.getAttribute('aria-pressed')); });
    });
  }
  const lastHand = () => { const h = S.log[S.log.length - 1].hands; return h[h.length - 1]; };
  function drawWon() {
    const h = lastHand(), total = S.reward.reduce((n, l) => n + l.money, 0);
    $('center').innerHTML = `${formulaHTML()}<div class="sheet result"><h2>${BX.boss(S).name} is beaten</h2>
      <p>Final hand: ${BX.handName(h)} for ${B.fmt(h.score)}. Round score ${B.fmt(S.score)} of ${B.fmt(S.target)}.</p>
      <div>${S.reward.map(l => `<div class="line"><span>${l.name}</span><b class="money">$${l.money}</b></div>`).join('')}
      <div class="line"><b>Earned</b><b class="money">$${total}</b></div></div>
      ${V.unlocked ? `<p class="unlocked"><b>New deck unlocked: ${BX.DECKS_BY_ID[V.unlocked].name}</b><br>${BX.DECKS_BY_ID[V.unlocked].text}. Choose it when you start a new run, or play on with this one.</p>` : ''}
      <button class="primary" data-act="shop">Go to the shop</button></div>`;
  }
  function drawOver() {
    const all = S.log.flatMap(l => l.hands), best = all.reduce((a, h) => (!a || B.cmp(h.score, a.score) > 0 ? h : a), null);
    $('center').innerHTML = `${formulaHTML()}<div class="sheet result"><h2>${BX.boss(S).name} wins</h2>
      <p>You scored ${B.fmt(S.score)} of ${B.fmt(S.target)}.</p>
      <div><div class="line"><span>Bosses beaten</span><b>${S.boss.n - 1}</b></div><div class="line"><span>Record</span><b>${prefs.best}</b></div>
      ${best ? `<div class="line"><span>Best hand: ${BX.handName(best)}</span><b>${B.fmt(best.score)}</b></div>` : ''}</div>
      ${goalHTML() ? `<p class="dim">${goalHTML()}</p>` : ''}
      <button class="primary" data-act="decks">Start a new run</button></div>`;
  }
  function drawShop() {
    const reserveHTML = (o, which) => (BX.canReserve(S, which) ? `<button class="reserve" data-act="reserve" data-which="${which}" aria-pressed="${!!o.reserved}" title="${o.reserved ? 'Click to cancel' : 'Free, but only once per run: also offers it in the next shop, at the same price. Rerolls leave it alone'}">${o.reserved ? 'Reserved' : 'Reserve'}</button>` : '');
    const keptHTML = o => (o.kept && !o.sold ? '<span class="kept">Reserved, last chance</span>' : '');
    const offer = (o, i) => {
      let pic, name, sub = '', text;
      if (o.t === 'joker') { const d = BX.joker(o.id); pic = `<img src="assets/jokers/${d.id}.svg" alt="">`; name = d.name; sub = `<span class="rarity ${d.rarity}">${BX.RARITIES[d.rarity].name}</span>`; const have = BX.ownedJoker(S, o.id); text = BX.jokerText(d, have && have.v); if (have) text = `<b class="money">${o.sold ? `You have ${BX.copies(have)}` : `Upgrade: copy ${BX.copies(have) + 1} of yours`}</b><br>${text}`; text += setLine(BX.setText(S, o.id)); }
      else if (o.gold) { pic = `<div class="icon money">$${o.gold}</div>`; name = 'Gold Card'; text = `Adds a $${o.gold} gold card to your deck. ${BX.goldText('it')}. Can't be played, upgraded or duplicated. The next one costs $${RULES.goldRise} more.`; }
      else if (o.t === 'up') { const u = BX.UPGRADES_BY_ID[o.id]; pic = `<div class="icon ${u.kind}">${u.icon}</div>`; name = u.name; text = `${u.text}. Pay, then choose ${u.pick > 1 ? `up to ${u.pick}` : '1'} of ${BX.handSize(S)} random cards.`; }
      else {
        const lv = o.sold ? o.from || S.hands[o.id].lv - o.levels : S.hands[o.id].lv,   // once bought, keep showing what it did
          a = BX.handStats(o.id, lv, S), b = BX.handStats(o.id, lv + o.levels, S);
        pic = `<div class="icon">+${o.levels}</div>`; name = BX.HANDS[o.id].name;
        text = `Level ${lv} → ${lv + o.levels}<br><span class="chips">+${b.chips - a.chips} chips</span>, <span class="mult">+${b.mult - a.mult} mult</span>${b.exp > a.exp ? `, <b class="exp">+${BX.num(b.exp - a.exp)} exp</b>` : ''}`;
      }
      const why = BX.buyProblem(S, i);
      return `<div class="offer ${o.sold ? 'sold' : ''}">${pic}<div class="body"><h4>${name}</h4>${sub}${keptHTML(o)}<p>${text}</p>
        <div class="acts"><button class="buy" data-act="buy" data-i="${i}" ${why ? 'disabled' : ''} title="${why || ''}">${o.sold ? 'Sold' : why === 'No free joker slot' ? 'Slots full' : why === 'Deck too small' ? why : `Buy $${BX.offerCost(S, o)}`}</button>${reserveHTML(o, i)}</div></div></div>`;
    };
    const group = has => `<div class="offers ${S.shop.filter(has).length > 3 ? 'four' : ''}">${S.shop.map((o, i) => (has(o) ? offer(o, i) : '')).join('')}</div>`;
    const n = S.next, b = BX.BOSSES_BY_ID[n.id], cost = BX.rerollCost(S), bossCost = BX.bossRerollCost(S);
    const crystalHTML = () => {
      if (!S.crystal) return '';
      const { sold } = S.crystal, price = BX.crystalCost(S);
      return `<div class="offer perk ${sold ? 'sold' : ''}"><div class="icon note">🔮</div><div class="body"><h4>Crystal Ball</h4><p>Next boss only: see the real score of the selected cards before you play them, and what changing the order does</p>
        <button class="buy" data-act="crystal" ${sold || S.money < price ? `disabled title="${sold ? 'Sold' : 'Not enough money'}"` : ''}>${sold ? 'Sold' : `Buy $${price}`}</button></div></div>`;
    };
    const perkOffer = which => {
      if (!S[which]) return '';
      const { id, sold } = S[which], p = BX.PERKS_BY_ID[id], price = BX.perkCost(S, id);
      const now = { hand: BX.handSize(S), slot: BX.jokerSlots(S), discard: BX.maxDiscards(S), play: BX.maxPlays(S) }[id];
      return `<div class="offer perk ${sold ? 'sold' : ''}"><div class="icon ${p.kind}">${p.icon}</div><div class="body"><h4>${p.name}</h4>${keptHTML({ sold, kept: which === 'keptPerk' })}<p>${p.text}${now !== undefined ? ` (now ${now})` : ''}</p>
        <div class="acts"><button class="buy" data-act="perk" data-which="${which}" ${sold || S.money < price ? `disabled title="${sold ? 'Sold' : 'Not enough money'}"` : ''}>${sold ? 'Sold' : `Buy $${price}`}</button>${which === 'special' ? reserveHTML(S.special, which) : ''}</div></div></div>`;
    };
    const perkHTML = () => {
      const have = BX.PERKS.filter(q => BX.perkCount(S, q.id)).map(q => `<span title="${q.text}">${q.name}${BX.perkCount(S, q.id) > 1 ? ` ×${BX.perkCount(S, q.id)}` : ''}</span>`);
      return `<div class="offers perks">${perkOffer('keptPerk')}${perkOffer('special')}${crystalHTML()}${have.length ? `<p class="have"><b>You have</b> ${have.join(', ')}</p>` : ''}</div>`;
    };
    $('center').innerHTML = `<div class="sheet shophead"><img src="assets/bosses/${n.id}.svg" alt=""><div class="grow1"><h2>Next boss: ${b.name}</h2>
      <div>Boss ${n.n}, target <b>${B.fmt(BX.targetFor(S, n))}</b></div><div class="twist">${b.text}</div></div>
      <button data-act="rerollBoss" ${S.money < bossCost ? 'disabled' : ''}>Change boss $${bossCost}</button><button class="primary" data-act="next">Fight</button></div>
      <div class="shop"><h3 class="kind">Permanent upgrade (each shop has a different one)${S.crystal ? ', and a one-time offer' : ''}</h3>${perkHTML()}
      <div class="shopbar"><h3 class="kind">Jokers</h3><button data-act="reroll" ${cost && S.money < cost ? 'disabled' : ''}>Reroll jokers $${cost}</button></div>${group(o => o.t === 'joker')}
      <h3 class="kind">Hand levels (every ${BX.expEvery(S)}th adds +${RULES.expStep} exp) and card upgrades (they stack on the same card)</h3>${group(o => o.t !== 'joker')}</div>`;
  }

  /* ---------- Right ---------- */
  const detail = (key, summary, body) => { const open = V.open.has(key); return `<details data-key="${key}" ${open ? 'open' : ''}><summary>${summary}</summary>${open ? body() : ''}</details>`; };
  const stepRow = s => (s.add ? `<tr><td>${s.s}</td><td colspan="2">${addsHTML(...s.add)}</td></tr>`
    : s.k === 'base' ? `<tr><td>${s.s}</td><td colspan="2">${s.t}</td></tr>`
    : `<tr><td>${s.s}</td><td class="${s.k}">${s.a}${['chips', 'mult', 'exp'].includes(s.k) ? ' ' + s.k : ''}</td><td>${s.t !== '' ? `${s.b} → ${s.t}` : ''}</td></tr>`);
  function drawRight() {
    const tab = (id, name) => `<button role="tab" data-act="tab" data-tab="${id}" aria-selected="${V.tab === id}">${name}</button>`;
    let body = '';
    if (V.tab === 'log') {
      body = S.log.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => detail(`b${i}`,
        `<div class="r"><span>${e.n}. ${BX.BOSSES_BY_ID[e.id].name}</span><b class="${e.state}">${{ won: 'Won', lost: 'Lost', now: 'Now' }[e.state]}</b></div>
         <div class="sum"><b>${B.fmt(e.score)}</b> <span class="dim">/ ${B.fmt(e.target)}, ${e.hands.length} hand${e.hands.length === 1 ? '' : 's'}</span></div>`,
        () => (e.hands.length ? e.hands.map((h, k) => detail(`b${i}h${k}`,
          `<div class="r"><span>${BX.handName(h)}</span><b>${B.fmt(h.score)}</b></div>
           <div class="sum"><span class="chips">${h.chips}</span> × <span class="mult">${h.mult}</span><sup class="exp"> ${h.exp}</sup></div><div class="sum dim">${h.cards.join(' ')}</div>`,
          () => (h.steps.length ? `<table class="steps">${h.steps.map(stepRow).join('')}</table>` : '<p class="dim">Step details were cleared to save space.</p>'))).join('') : '<p class="dim">No hands played yet.</p>'))).join('');
    } else if (V.tab === 'hands') {
      body = `<p class="dim">A hand adds up every type it contains: a full house is also a pair, two pair and three of a kind. High card counts only on its own.</p><table class="hands">${Object.keys(BX.HANDS).map(t => {
        const h = S.hands[t], b = BX.handStats(t, h.lv, S), left = BX.expEvery(S) - (h.lv % BX.expEvery(S));
        return `<tr><td><b>${BX.HANDS[t].name}</b><br><span class="dim">Level ${h.lv}, played ${h.played}</span></td>
          <td>${addsHTML(b.chips, b.mult, b.exp - 1)}<br><span class="dim">more exp in ${left} level${left > 1 ? 's' : ''}</span></td></tr>`;
      }).join('')}</table>`;
    } else {
      const inDraw = new Set(S.phase === 'play' ? S.draw : S.deck.map(c => c.id));
      body = `<p><b>${BX.deckOf(S).name}</b><br>${BX.deckOf(S).text}</p><p class="dim" style="margin-bottom:10px">${S.phase === 'play' ? `${S.draw.length} of ${S.deck.length} cards are left in the draw pile. The others are faded.` : `${S.deck.length} cards`}</p>
        ${tallyHTML(inDraw)}
        <div class="decksort"><span class="dim">Sort by</span>${['suit', 'rank'].map(by => `<button data-act="deckSort" data-by="${by}" aria-pressed="${prefs.deckSort === by}">${by === 'suit' ? 'Suit' : 'Rank'}</button>`).join('')}</div>
        <div class="deck">${sortedDeck().map(c => cardHTML(c, { cls: inDraw.has(c.id) ? '' : 'gone' })).join('')}</div>`;
    }
    const top = $('right').scrollTop;
    $('right').innerHTML = `<div class="tabs" role="tablist">${tab('log', 'Score log')}${tab('hands', 'Hands')}${tab('deck', 'Deck')}<button class="compact" data-act="menu" aria-label="Close menu">✕</button></div>${body}${footHTML()}`;
    $('right').scrollTop = top;
  }
  const sortedDeck = () => S.deck.slice().sort((a, b) => (prefs.deckSort === 'rank' ? b.r - a.r || a.s - b.s : a.s - b.s || b.r - a.r) || a.id - b.id);
  // How many cards of each suit and rank: during a boss those left in the draw pile, out of all in the deck.
  function tallyHTML(inDraw) {
    const cell = (label, name, test, cls = '') => {
      const all = S.deck.filter(test), left = all.filter(c => inDraw.has(c.id)).length, play = S.phase === 'play';
      const text = `${name}: ${play ? `${left} left of ${all.length}` : all.length}`;
      return `<div class="${left ? '' : 'none'}" role="img" title="${text}" aria-label="${text}"><span class="${cls}">${label}</span><b>${left}${play ? `<small>/${all.length}</small>` : ''}</b></div>`;
    };
    const ranks = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
    return `<div class="tally suits">${BX.SUITS.map((s, i) => cell(s, BX.SUIT_NAMES[i], c => c.s === i, `suit${i}`)).join('')}</div>
        <div class="tally">${ranks.map(r => cell(BX.rankName(r), BX.rankName(r), c => c.r === r)).join('')}${S.deck.some(c => c.gold) ? cell('$', 'Gold cards', c => c.gold, 'money') : ''}</div>`;
  }

  function drawModal() {
    const p = S.dealt, at = jokerAt(V.joker);
    if (V.decks) {
      const old = $('modal').querySelector('.all'), top = old ? old.scrollTop : 0, going = S.phase !== 'over';
      $('modal').innerHTML = `<div class="veil" data-act="closeDecks"><div class="sheet alljokers" role="dialog" aria-modal="true" aria-label="Choose a deck">
        <div class="shopbar"><h2>Choose a deck</h2><button data-act="closeDecks">Close</button></div>
        <p>Beat ${RULES.unlockAt} bosses with a deck to unlock the next one.${going ? ` <b class="mult">Starting a new run ends the current one (${BX.deckOf(S).name}, boss ${S.boss.n}).</b>` : ''}</p>
        <div class="all decks" tabindex="0"><div class="grid">${BX.DECKS.map((d, i) => {
          const open = BX.deckUnlocked(prefs.decks, d.id), best = prefs.decks[d.id] || 0;
          return `<div class="offer ${open ? '' : 'locked'}"><div class="icon ${d.kind}">${open ? d.icon : '🔒'}</div><div class="body"><h4>${d.name}</h4><p>${d.text}</p>
            <span class="dim">${open ? (best ? `Best: ${best} boss${best > 1 ? 'es' : ''} beaten${best >= RULES.unlockAt ? ' ✓' : ''}` : 'Not played yet') : `Beat ${RULES.unlockAt} bosses with the ${BX.DECKS[i - 1].name}`}</span>
            <button class="buy" data-act="new" data-id="${d.id}" ${open ? '' : 'disabled'}>${open ? 'Play' : 'Locked'}</button></div></div>`;
        }).join('')}</div></div>
        <div class="reset"><span class="${V.confirm === 'reset' ? 'mult' : 'dim'}">${V.confirm === 'reset' ? "This can't be undone. " : ''}Clears your records and unlocked decks, and ends the current run.</span><button data-act="reset">${V.confirm === 'reset' ? 'Really reset?' : 'Reset progress'}</button></div></div></div>`;
      $('modal').querySelector('.all').scrollTop = top;
      return;
    }
    if (V.all) {
      const grid = $('modal').querySelector('.all'), top = grid ? grid.scrollTop : 0;
      $('modal').innerHTML = `<div class="veil" data-act="closeAll"><div class="sheet alljokers" role="dialog" aria-modal="true" aria-label="All jokers">
        <div class="shopbar"><h2>All jokers (${BX.JOKERS.length})</h2><button data-act="closeAll">Close</button></div>
        <div class="all" tabindex="0">${Object.entries(BX.RARITIES).map(([r, { name }]) => { const list = BX.JOKERS.filter(j => j.rarity === r); return `<h3 class="${r}">${name} (${list.length}), $${list[0].cost}</h3>
          <div class="grid">${list.map(d => `<div class="entry"><img src="assets/jokers/${d.id}.svg" alt=""><div><h4>${d.name}</h4>${BX.ownedJoker(S, d.id) ? `<b class="money">You have ${BX.copies(BX.ownedJoker(S, d.id)) > 1 ? BX.copies(BX.ownedJoker(S, d.id)) : 'it'}</b>` : ''}<p>${BX.jokerText(d)}${setLine(BX.setText(S, d.id))}</p></div></div>`).join('')}</div>`; }).join('')}</div></div></div>`;
      $('modal').querySelector('.all').scrollTop = top;
      return;
    }
    if (!p && at >= 0) {
      const j = S.jokers[at], d = BX.joker(j.id);
      $('modal').innerHTML = `<div class="veil" data-act="closeJoker"><div class="sheet jokerinfo" role="dialog" aria-modal="true" aria-label="${d.name}">
        <img src="assets/jokers/${d.id}.svg" alt=""><div><h2>${d.name}</h2><span class="rarity ${d.rarity}">${BX.RARITIES[d.rarity].name}</span></div>
        <p>${jokerInfo(j)}${setLine(BX.setProgress(S, j.id))}</p>${jokerTools(j, at, '')}<button data-act="closeJoker">Close</button></div></div>`;
      return;
    }
    if (!p) { $('modal').innerHTML = ''; return; }
    const u = BX.UPGRADES_BY_ID[p.id], picks = [...V.picks], grid = document.querySelector('.picker .deck'), top = grid ? grid.scrollTop : 0;
    const why = picks.length ? BX.chooseProblem(S, picks) : null, extra = BX.extraCost(S, picks);
    $('modal').innerHTML = `<div class="veil"><div class="sheet picker" role="dialog" aria-modal="true" aria-label="${u.name}"><div><h2>${u.name}</h2>
      <p>${u.text}. Choose ${u.pick > 1 ? `up to ${u.pick} of these cards` : '1 of these cards'}, or skip.</p></div>
      <div class="deck">${BX.cards(S, p.cards).sort((a, b) => b.r - a.r || a.s - b.s).map(c => cardHTML(c, { cls: V.picks.has(c.id) ? 'sel' : '', act: 'pick', price: BX.extraCost(S, [c.id]) })).join('')}</div>
      <div class="actions"><button data-act="skipDeal">Skip (no refund)</button><button class="primary" data-act="apply" ${picks.length && !why ? '' : 'disabled'}>${why ? `${why}: ` : u.name}${extra ? `${why ? '' : ' for '}$${extra}` : ''}${why ? ` (you have ${dollars(S.money)})` : ''}</button></div></div></div>`;
    document.querySelector('.picker .deck').scrollTop = top;
  }

  function draw() {
    const f = document.activeElement, keep = f && f.dataset && f.dataset.act ? f.dataset : null;
    drawLeft(); drawJokers(); drawCenter();
    if (!V.anim) drawRight();       // the log must not reveal the result early
    drawModal();
    if (keep) {
      const same = [...document.querySelectorAll(`[data-act="${keep.act}"]`)].find(e => ['id', 'uid', 'i', 'by', 'tab'].every(k => e.dataset[k] === keep[k]));
      if (same) same.focus({ preventScroll: true });
    }
  }

  /* ---------- Playing a hand, step by step ---------- */
  const DELAY = { slow: 650, normal: 330, fast: 110, instant: 0 };
  async function play() {
    const ids = S.hand.filter(id => V.sel.has(id));
    if (V.anim || BX.playProblem(S, ids)) return;
    const played = structuredClone(BX.cards(S, ids)), held = structuredClone(BX.cards(S, S.hand.filter(id => !ids.includes(id)))), scoreBefore = S.score, money = S.money, jokers = structuredClone(S.jokers);
    const res = BX.play(S, ids);
    if (!prefs.bestHand || B.cmp(res.score, prefs.bestHand) > 0) prefs.bestHand = res.score;
    V.unlocked = null;
    if (S.phase === 'won') {
      prefs.best = Math.max(prefs.best, S.boss.n);
      const id = BX.deckOf(S).id, next = BX.nextDeck(id), had = next && BX.deckUnlocked(prefs.decks, next.id);
      prefs.decks[id] = Math.max(prefs.decks[id] || 0, S.boss.n);
      if (next && !had && BX.deckUnlocked(prefs.decks, next.id)) V.unlocked = next.id;
    }
    save(); sound('play');
    V.sel.clear(); V.confirm = null;
    const [chips, mult, exp] = res.steps[0].now, title = BX.handName(res);   // starts with the first hand type, the others are steps
    V.last = { title, note: 'Last hand', chips: res.chips, mult: res.mult, exp: res.exp, score: B.fmt(res.score) };
    const a = V.anim = { played, held, scoreBefore, money, jokers, skip: false, wake: null, f: { title, note: res.steps[0].s, chips, mult, exp, score: '?' } };
    draw();
    const wait = ms => (a.skip || !ms ? null : new Promise(ok => { a.wake = ok; setTimeout(ok, ms); }));
    const set = (k, v) => { const e = $('f-' + k); e.textContent = v; e.classList.toggle('long', String(v).length > (k === 'score' ? 11 : 8)); };
    let delay = DELAY[prefs.speed], lit = [], chain = 0;
    await wait(delay * 1.4);
    for (const s of res.steps.slice(1)) {
      if (a.skip || !delay) break;
      lit.forEach(e => { e.classList.remove('active'); e.querySelector('.pop').textContent = ''; });
      if (s.add) {
        ['chips', 'mult', 'exp'].forEach((k, i) => set(k, s.now[i]));
        $('f-note').textContent = s.s; sound('mult', chain++);
        await wait(delay);
        continue;
      }
      lit = [...document.querySelectorAll(`main [data-id="${s.id}"], main [data-set="${s.id}"]`)];   // a set lights up all its jokers
      lit.forEach(e => { const p = e.querySelector('.pop'); e.classList.add('active'); p.textContent = s.a; p.className = 'pop ' + s.k; });
      sound(s.k === 'mult' && s.a.startsWith('×') ? 'xmult' : s.k, chain);
      if (!['note', 'money'].includes(s.k)) chain++;   // each step sounds a little higher
      if (['chips', 'mult', 'exp'].includes(s.k)) set(s.k, s.t);
      $('f-note').textContent = `${s.s}: ${s.a}${['chips', 'mult', 'exp'].includes(s.k) ? ' ' + s.k : ''}`;
      await wait(delay);
      delay = Math.max(delay * 0.97, DELAY[prefs.speed] * 0.3);   // long chains speed up
    }
    ['chips', 'mult', 'exp'].forEach(k => set(k, res[k]));
    set('score', B.fmt(res.score));
    sound(res.score.m <= 0 ? 'no' : B.cmp(res.score, S.target) >= 0 ? 'blaze' : 'total');
    $('f-note').textContent = '';
    if (delay) await wait(DELAY[prefs.speed] * 3);
    if (S.phase !== 'play') sound(V.unlocked ? 'unlock' : S.phase === 'won' ? 'won' : 'lost');
    V.anim = null;
    draw();
  }

  /* ---------- Input ---------- */
  const reorder = (list, from, to) => {
    if (from < 0 || to < 0 || from === to) return;
    S[list] = BX.move(S[list], from, to);
  };
  const jokerAt = uid => S.jokers.findIndex(j => j.uid === uid);
  const menu = open => document.body.classList.toggle('menu', open);
  function newRun(deckId) {
    menu(false); V.joker = null; V.decks = false; V.unlocked = null;
    S = BX.newRun(undefined, deckId); V.sel.clear(); V.open.clear(); V.last = null; V.picks.clear();
  }

  const ACTIONS = {
    card(d) { const id = +d.id; if (V.sel.has(id)) { V.sel.delete(id); sound('deselect'); } else if (V.sel.size < RULES.maxSelect) { V.sel.add(id); sound('select'); } else sound('no'); },
    play, skip() { V.anim.skip = true; if (V.anim.wake) V.anim.wake(); return false; },
    discard() { if (BX.discard(S, [...V.sel])) { V.sel.clear(); sound('discard'); } },
    sort(d) { BX.sortHand(S, d.by); sound('shuffle'); },
    deckSort(d) { prefs.deckSort = d.by; },
    left(d) { const i = jokerAt(d.uid); reorder('jokers', i, i - 1); },
    right(d) { const i = jokerAt(d.uid); reorder('jokers', i, i + 1); },
    sell(d) { if (V.confirm === d.uid) { BX.sell(S, d.uid); sound('sell'); V.confirm = V.joker = null; } else V.confirm = d.uid; },
    decks() { menu(false); V.decks = true; }, closeDecks() { V.decks = false; },
    // The run has to end too: its next win would bring the old record back.
    reset() { if (V.confirm !== 'reset') { V.confirm = 'reset'; return; } V.confirm = null; Object.assign(prefs, { best: 0, bestHand: null, decks: {} }); newRun(); sound('boss'); },
    new(d) { if (BX.deckUnlocked(prefs.decks, d.id)) { newRun(d.id); sound('boss'); } },
    shop() { BX.enterShop(S); V.last = null; },
    reroll() { if (BX.reroll(S)) sound('shuffle'); },
    rerollBoss() { if (BX.rerollBoss(S)) sound('shuffle'); },
    buy(d) { if (BX.buy(S, +d.i)) { V.picks.clear(); sound(S.dealt ? 'shuffle' : S.shop[d.i].t === 'level' ? 'upgrade' : 'buy'); } },
    pick(d) {
      const sel = V.picks, id = +d.id, max = BX.UPGRADES_BY_ID[S.dealt.id].pick;
      if (sel.has(id)) { sel.delete(id); sound('deselect'); } else { sound('select'); if (sel.size >= max) sel.delete([...sel][0]); sel.add(id); }
    },
    crystal() { if (BX.buyCrystal(S)) sound('upgrade'); },
    perk(d) { if (BX.buyPerk(S, d.which)) sound('upgrade'); },
    reserve(d) { if (BX.reserve(S, d.which === 'special' ? d.which : +d.which)) sound('select'); },
    all() { menu(false); V.all = true; }, closeAll() { V.all = false; },
    skipDeal() { BX.skipDeal(S); V.picks.clear(); },
    apply() { if (BX.choose(S, [...V.picks])) { V.picks.clear(); sound('upgrade'); } },
    next() { BX.nextBoss(S); V.sel.clear(); sound('boss'); },
    tab(d) { V.tab = d.tab; },
    menu() { menu(); return false; },
    deck() { V.tab = 'deck'; drawRight(); $('right').scrollTop = 0; menu(true); return false; },   // small screens: straight to the deck in the menu
    full() {
      menu(false);
      (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => { /* refused: stay as we are */ });
      return false;
    },
    joker(d) { V.joker = d.uid; }, closeJoker() { V.joker = null; },
  };
  function act(e) {
    const t = e.target.closest('[data-act]');
    if (!t || t.disabled || (t.matches('.veil') && e.target !== t)) return;   // only the backdrop itself closes
    const name = t.dataset.act;
    if (V.anim && !['skip', 'menu', 'deck', 'full'].includes(name)) return;
    if (!['sell', 'reset'].includes(name)) V.confirm = null;
    const before = sound.count, done = ACTIONS[name](t.dataset);
    if (sound.count === before && name !== 'skip') sound('click');   // anything without a sound of its own
    if (done === false || name === 'play') return;
    save();
    if (['sort', 'left', 'right'].includes(name)) BX.glide(draw); else draw();
  }
  document.addEventListener('click', act);
  addEventListener('resize', fitJokers);
  document.addEventListener('fullscreenchange', () => document.querySelectorAll('[data-act=full]').forEach(b => { b.textContent = fullLabel(); }));
  $('shade').addEventListener('click', () => menu(false));
  document.addEventListener('change', e => { if (e.target.matches('.speed')) { prefs.speed = e.target.value; save(); } if (e.target.matches('.volume')) { prefs.volume = e.target.value; BX.setVolume(prefs.volume); save(); sound('select'); } });
  document.addEventListener('toggle', e => {
    const key = e.target.dataset && e.target.dataset.key;
    if (!key || e.target.open === V.open.has(key)) return;
    if (e.target.open) V.open.add(key); else V.open.delete(key);
    if (V.anim) { V.open.delete(key); e.target.open = false; return; }
    drawRight();
    const s = document.querySelector(`[data-key="${key}"] > summary`); if (s) s.focus({ preventScroll: true });
  }, true);
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const onCard = e.target.matches('.card[data-act]');
    if (onCard && e.key === ' ') { e.preventDefault(); return act(e); }
    if (e.target.matches('.peek') && ['Enter', ' '].includes(e.key)) { e.preventDefault(); return act(e); }
    if (e.key === 'Escape' && document.body.classList.contains('menu')) return menu(false);
    if (V.joker) { if (e.key === 'Escape') { V.joker = null; draw(); } return; }
    if (V.decks) { if (e.key === 'Escape') { V.decks = false; draw(); } return; }
    if (V.all) { if (e.key === 'Escape') { V.all = false; draw(); } return; }
    if (S.dealt) { if (onCard && e.key === 'Enter') act(e); return; }   // Escape doesn't skip: it is paid for
    if (e.target.matches('button, select, summary') || S.phase !== 'play') return;
    if (V.anim) { if (e.key === 'Enter') ACTIONS.skip(); return; }
    const n = +e.key;
    if (n >= 1 && S.hand[n - 1]) ACTIONS.card({ id: S.hand[n - 1] });
    else if (e.key === 'Enter') return play();
    else if (e.key.toLowerCase() === 'd') ACTIONS.discard();
    else return;
    save(); draw();
  });

  // A swipe does to every card what it does to the first one: select it, or deselect it.
  let adding = true, full = false;
  BX.sortable({
    allowed: () => !V.anim,
    swipe(key, first) {
      const id = +key;
      if (first) { adding = !V.sel.has(id); full = false; }
      if (V.sel.has(id) === adding) return;
      if (adding && V.sel.size >= RULES.maxSelect) { if (!full) sound('no'); full = true; return; }
      ACTIONS.card({ id });
      drawCenter(true);
    },
    move(list, from, to) { reorder(list, from, to); V.confirm = null; sound('select'); save(); draw(); },
  });
  // A joker without a picture yet still shows up.
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && !e.target.dataset.fallback) { e.target.dataset.fallback = 1; e.target.src = 'assets/jokers/clown.svg'; } }, true);

  const stored = load(PREFS);
  prefs = { ...prefs, ...stored };
  if (stored && !stored.decks) prefs.decks = { basic: prefs.best };   // records from before decks existed were all with the basic one
  BX.setVolume(prefs.volume);
  const saved = load(SAVE);
  if (saved && saved.version === 1) S = saved; else newRun();
  // Negative jokers existed for a short while: each becomes an extra slot.
  S.jokers.filter(j => j.neg).forEach(j => { delete j.neg; S.perks.slot = BX.perkCount(S, 'slot') + 1; });
  BX.updateRun(S);
  if (S.phase === 'shop' && !S.special) BX.offerPerk(S);   // saved in a shop from before each had one
  if (S.shop) S.shop = S.shop.filter(o => o.id !== 'money');   // Gilding is no longer sold
  if (S.sort === 'manual') BX.sortHand(S, 'suit');   // runs saved before dragging stopped switching sorting off
  // Offline play. Refused when opened as a file, which needs no connection anyway.
  if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* play online only */ });
  if (location.protocol !== 'file:') {
    checkVersion();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });   // phones keep the game open in the background
  }
  BX.debug = () => S;   // handy in the browser console
  draw();
})(globalThis.BX = globalThis.BX || {});
