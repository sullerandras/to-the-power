// The run: bosses, dealing, money and shop. State is plain JSON. No display code here.
(function (BX) {
  'use strict';
  const { RULES, B } = BX;

  BX.newRun = (seed = Math.floor(Math.random() * 2 ** 31), deckId = 'basic') => {
    const def = BX.DECKS_BY_ID[deckId];
    const S = {
      version: 1, deckId, seed, rng: seed, nextId: 1, phase: 'play', money: def.money === undefined ? RULES.startMoney : def.money,
      deck: [], draw: [], hand: [], jokers: [], perks: { ...def.perks }, hands: {}, log: [], recent: [], sort: 'rank',
    };
    const suits = def.suits || [0, 1, 2, 3];
    for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) {
      if (def.ranks && !def.ranks.includes(r)) continue;
      const card = { id: S.nextId++, r, s: suits[s % suits.length], up: {} };
      if (def.random) { card.r = 2 + Math.floor(BX.rnd(S) * 13); card.s = Math.floor(BX.rnd(S) * 4); }
      S.deck.push(card);
    }
    (def.jokers || []).forEach(id => S.jokers.push({ uid: 'j' + S.nextId++, id, v: BX.joker(id).v || 0, fixed: true }));
    Object.keys(BX.HANDS).forEach(t => { S.hands[t] = { lv: 1, played: 0 }; });
    S.next = chooseBoss(S, 1);
    BX.startBoss(S);
    return S;
  };

  // Bosses that only disable cards this deck never had would be a free win.
  const harmless = ({ suits, ranks }, { debuff: d }) => !!d && ((!!suits && d.suit !== undefined && !suits.includes(d.suit)) || (!!ranks && !!d.ranks && !d.ranks.some(r => ranks.includes(r))));
  function chooseBoss(S, n) {
    const id = BX.pick(S, BX.BOSSES.filter(b => (b.from || 1) <= n && !S.recent.includes(b.id) && !harmless(BX.deckOf(S), b))).id;
    S.recent = [...S.recent, id].slice(-5);
    return { n, id };
  }

  BX.card = (S, id) => S.deck.find(c => c.id === id);
  BX.cards = (S, ids) => ids.map(id => BX.card(S, id));

  // Each Head Start moves the climb of the targets back by one boss.
  BX.targetFor = (S, boss) => BX.target(Math.max(1, boss.n - BX.perkCount(S, 'slow')), boss.id);

  BX.startBoss = S => {
    S.boss = S.next; S.next = null; S.phase = 'play';
    S.crystalOn = !!(S.crystal && S.crystal.sold); S.crystal = null;   // a Crystal Ball works for one boss
    S.target = BX.targetFor(S, S.boss);
    S.score = B.of(0);
    S.plays = BX.maxPlays(S); S.discards = BX.maxDiscards(S);
    S.playsUsed = 0; S.usedTypes = []; S.hand = [];
    // Cards are drawn from the end, so the ones with the most magnets go there.
    const magnets = c => c.up.magnet || 0;
    S.draw = BX.cards(S, BX.shuffle(S, S.deck.map(c => c.id))).sort((a, b) => magnets(a) - magnets(b)).map(c => c.id);
    S.log.push({ n: S.boss.n, id: S.boss.id, target: S.target, score: S.score, state: 'now', hands: [] });
    refill(S);
    endIfStuck(S);
  };

  // How often a permanent upgrade was bought. Runs saved before they existed have no S.perks.
  BX.perkCount = (S, id) => (S.perks && S.perks[id]) || 0;
  BX.handSize = S => Math.max(1, RULES.handSize + BX.perkCount(S, 'hand') + (BX.mods(S).handSize || 0));
  BX.jokerSlots = S => RULES.jokerSlots + BX.perkCount(S, 'slot') + (BX.mods(S).slots || 0);
  // Plays and discards at the start of a boss. In the shop this leaves out what the next boss changes.
  BX.maxPlays = S => Math.max(1, RULES.plays + BX.perkCount(S, 'play') + (BX.mods(S).plays || 0));
  BX.maxDiscards = S => Math.max(0, RULES.discards + BX.perkCount(S, 'discard') + (BX.mods(S).discards || 0));
  BX.freeSlots = S => BX.jokerSlots(S) - S.jokers.length;

  function refill(S) {
    const size = BX.handSize(S);
    while (S.hand.length < size && S.draw.length) S.hand.push(S.draw.pop());
    BX.sortHand(S);
  }
  BX.sortHand = (S, by = S.sort) => {
    S.sort = by;
    const key = by === 'suit' ? c => c.s * -100 + c.r : c => c.r * 10 - c.s;
    S.hand = BX.cards(S, S.hand).sort((a, b) => key(b) - key(a)).map(c => c.id);
  };

  const playable = S => BX.cards(S, S.hand).filter(c => !c.gold);
  // Lost when there is nothing to play and no way to draw something: gold cards can't be played.
  function endIfStuck(S) {
    if (playable(S).length || (S.discards && S.hand.length)) return;
    S.log[S.log.length - 1].state = 'lost'; S.phase = 'over';
  }

  /* What leaves the hand after a play: `taught` are the Mentors that gave their levels, `pay` the gold cards,
     `lose` the strongest others, one for each gold card. Mentors go first, so they can't take the place of a strong card. */
  BX.leaving = (S, held) => {
    const pay = held.filter(c => c.gold), taught = BX.mentors(S, held);
    return { taught, pay, lose: RULES.goldDiscards ? held.filter(c => !c.gold && !taught.includes(c)).sort(BX.byStrength).slice(0, pay.length) : [] };
  };

  /* Reason the selection can't be played, or null. */
  BX.playProblem = (S, ids) => {
    if (S.phase !== 'play') return 'Not now';
    if (!ids.length) return 'Select 1 to 5 cards';
    if (ids.length > RULES.maxSelect) return 'Select at most 5 cards';
    if (BX.cards(S, ids).some(c => c.gold)) return "Gold cards can't be played. Leave them in your hand";
    if (BX.boss(S).needFive && ids.length < Math.min(5, playable(S).length)) return 'This boss needs 5 cards';
    return null;
  };

  // Pays for the play and scores it. Changes the run: BX.preview gives it a copy.
  function scorePlay(S, ids) {
    ids = S.hand.filter(id => ids.includes(id));
    const played = BX.cards(S, ids), held = BX.cards(S, S.hand.filter(id => !ids.includes(id)));
    const { toll } = BX.boss(S);
    S.plays--; S.playsUsed++;
    if (toll) S.money -= toll * played.length;   // may go below $0
    return { played, held, res: BX.scoreHand(S, played, held) };
  }
  /* The exact result of playing these cards now, or null if they can't be played. The run stays as it is.
     Only chance effects can differ, and those give money, never score. */
  BX.preview = (S, ids) => {
    if (BX.playProblem(S, ids)) return null;
    const hands = Object.fromEntries(Object.entries(S.hands).map(([t, h]) => [t, { ...h }]));
    return scorePlay({ ...S, hands, jokers: S.jokers.map(j => ({ ...j })), deck: S.deck.map(c => ({ ...c, up: { ...c.up } })) }, ids).res;
  };

  BX.play = (S, ids) => {
    if (BX.playProblem(S, ids)) return null;
    const boss = BX.boss(S), { played, held, res } = scorePlay(S, ids);
    S.money += res.money;
    S.usedTypes.push(BX.handKey(res));
    res.names.forEach(t => { S.hands[t].played++; });
    S.score = B.add(S.score, res.score);
    const won = B.cmp(S.score, S.target) >= 0, { taught, pay, lose } = BX.leaving(S, held), gone = won ? pay : [...taught, ...pay, ...lose];
    pay.forEach(c => { S.money += c.gold; res.steps.push({ id: c.id, s: BX.cardName(c), k: 'money', a: `+$${c.gold}`, b: '', t: '' }); });
    if (!won) [...taught, ...lose].forEach(c => res.steps.push({ id: c.id, s: BX.cardName(c), k: 'note', a: 'discarded', b: '', t: '' }));
    const entry = S.log[S.log.length - 1];
    entry.score = S.score;
    entry.hands.push({
      type: res.type, names: res.names, lv: res.lv, cards: played.map(BX.cardName), chips: res.chips, mult: res.mult, exp: res.exp, score: res.score, steps: res.steps,
    });

    S.hand = held.filter(c => !gone.includes(c)).map(c => c.id);
    if (won) {
      entry.state = 'won';
      win(S, res);
    } else {
      if (boss.drop) BX.shuffle(S, S.hand.slice()).slice(0, boss.drop).forEach(id => { S.hand = S.hand.filter(h => h !== id); });
      refill(S);
      if (!S.plays) { entry.state = 'lost'; S.phase = 'over'; } else endIfStuck(S);
    }
    return res;
  };

  BX.discard = (S, ids) => {
    if (S.phase !== 'play' || !S.discards || !ids.length || ids.length > RULES.maxSelect) return false;
    S.discards--;
    S.hand = S.hand.filter(id => !ids.includes(id));
    BX.fire(S, 'discard', { count: ids.length });
    refill(S);
    endIfStuck(S);
    return true;
  };

  function win(S, { retriggers }) {
    const lines = [{ name: `Boss ${S.boss.n} beaten`, money: RULES.reward + Math.floor(S.boss.n / RULES.rewardEvery) }];
    if (S.plays) lines.push({ name: `Plays left: ${S.plays}`, money: S.plays });
    const interestMax = Math.max(0, RULES.interestMax + (BX.mods(S).interestMax || 0));
    const interest = Math.min(interestMax, Math.max(0, Math.floor(S.money / RULES.interestPer)));
    if (interest) lines.push({ name: `Interest ($1 per $${RULES.interestPer}, up to $${interestMax})`, money: interest });
    lines.forEach(l => { S.money += l.money; });
    lines.push(...BX.fire(S, 'boss', { retriggers }));
    S.reward = lines;
    S.phase = 'won';
  }

  BX.enterShop = S => {
    if (S.phase !== 'won') return;
    S.phase = 'shop'; S.rerolls = 0; S.bossRerolls = 0; S.hand = [];
    S.next = chooseBoss(S, S.boss.n + 1);
    // What was reserved in the last shop comes on top of the normal offers, for this shop only.
    S.keptPerk = S.special && S.special.reserved && !S.special.sold ? { id: S.special.id, sold: false } : null;
    const kept = (S.shop || []).filter(o => o.reserved && !o.sold).map(({ reserved, ...o }) => ({ ...o, kept: true }));
    if (S.keptPerk || kept.length) S.reserveUsed = true;
    BX.offerPerk(S);
    S.crystal = BX.rnd(S) < RULES.crystalChance ? { sold: false } : null;   // rerolls don't change it
    S.shop = [...kept, ...stockJokers(S, kept), ...stockOffers(S, kept)];
  };
  // Levels cost more for a hand that already has many. Several at once are a little cheaper.
  BX.levelCost = (S, id, levels) => levels * (RULES.levelCost + Math.floor(S.hands[id].lv / RULES.levelRise)) - (levels > 1 ? RULES.packDiscount : 0);
  BX.goldCost = (S, value) => RULES.goldPrice[value] + RULES.goldRise * (S.goldBought || 0);
  // The most played hand type; the higher level decides a tie.
  BX.favouriteHand = S => Object.keys(S.hands).reduce((a, b) => (S.hands[b].played - S.hands[a].played || S.hands[b].lv - S.hands[a].lv) > 0 ? b : a);
  const ownedJoker = BX.ownedJoker = (S, id) => S.jokers.find(j => j.id === id);
  // The second copy of a joker costs twice as much as the first, the third three times...
  BX.jokerCost = (S, id) => { const have = ownedJoker(S, id); return BX.joker(id).cost * (have ? BX.copies(have) + 1 : 1); };
  // Jokers you have can come again: buying one adds a copy to it.
  // stay: offers that are in the shop already, so they don't come up a second time.
  // gone: unsold offers that a reroll just removed; they don't come straight back, unless nothing else is left.
  function stockJokers(S, stay, gone = []) {
    const out = [], weight = j => (ownedJoker(S, j.id) ? RULES.ownedWeight : 1);
    for (let i = 0; i < RULES.shopJokers + BX.perkCount(S, 'jokers'); i++) {
      const rarity = BX.pickWeighted(S, Object.keys(BX.RARITIES), r => BX.RARITIES[r].weight);
      const pool = BX.JOKERS.filter(j => j.rarity === rarity && ![...stay, ...out].some(o => o.id === j.id) && !(j.single && ownedJoker(S, j.id)));
      if (!pool.length) continue;
      const fresh = pool.filter(j => !gone.some(o => o.id === j.id));
      out.push({ t: 'joker', id: BX.pickWeighted(S, fresh.length ? fresh : pool, weight).id });
    }
    return out;
  }
  // Hand levels and card upgrades share the same few places. No hand type or upgrade comes up twice.
  function stockOffers(S, stay) {
    const levels = [], ups = [], used = (list, id) => [...stay, ...list].some(o => o.id === id);
    const addLevel = id => {
      const n = BX.rnd(S) < RULES.packChance ? RULES.packLevels : 1;
      levels.push({ t: 'level', id, levels: n, cost: BX.levelCost(S, id, n) });
    };
    const addUp = () => {
      const u = BX.pickWeighted(S, BX.UPGRADES.filter(x => !used(ups, x.id)), x => x.weight);
      const gold = u.id === 'gold' && +BX.pick(S, Object.keys(RULES.goldPrice));
      ups.push(gold ? { t: 'up', id: u.id, gold, cost: BX.goldCost(S, gold) } : { t: 'up', id: u.id, cost: u.cost });
    };
    if (BX.perkCount(S, 'favourite')) addLevel(BX.favouriteHand(S));   // on top of the others
    // Hands you actually play turn up more often, so a level 10 is a realistic goal.
    const types = Object.keys(BX.HANDS).filter(t => S.hands[t].played || !['flushFive', 'flushHouse', 'five'].includes(t));
    for (let i = 0; i < RULES.shopOffers; i++) {
      if (BX.rnd(S) < 0.5) addLevel(BX.pickWeighted(S, types.filter(t => !used(levels, t)), t => 1 + Math.min(8, S.hands[t].played * 0.7)));
      else addUp();
    }
    for (let i = 0; i < BX.perkCount(S, 'cards'); i++) addUp();
    return [...levels, ...ups];
  }

  BX.rerollCost = S => Math.max(0, RULES.reroll + S.rerolls - 2 * BX.perkCount(S, 'reroll') + (BX.mods(S).reroll || 0));
  // Changes only the jokers, but not a reserved one, or one that was reserved in the last shop.
  BX.reroll = S => {
    const cost = BX.rerollCost(S);
    if (S.phase !== 'shop' || (cost && S.money < cost)) return false;   // a free reroll works in debt too
    S.money -= cost; S.rerolls++;
    const unsold = S.shop.filter(o => o.t === 'joker' && !o.sold), stay = unsold.filter(o => o.reserved || o.kept);
    S.shop = [...stay, ...stockJokers(S, stay, unsold), ...S.shop.filter(o => o.t !== 'joker')];
    return true;
  };

  /* Reserves one offer, free, once per run: it is also in the next shop, at the same price, and then gone.
     The reserve is used up when the next shop opens; reserving something and then buying it at once doesn't count.
     which: its place in S.shop, or 'special' for the permanent upgrade. Again on the same one cancels it, another one moves it. */
  BX.canReserve = (S, which) => {
    const o = which === 'special' ? S.special : S.shop[which];
    return S.phase === 'shop' && !S.reserveUsed && !S.dealt && !!o && !o.sold;
  };
  BX.reserve = (S, which) => {
    if (!BX.canReserve(S, which)) return false;
    const chosen = which === 'special' ? S.special : S.shop[which], on = !chosen.reserved;
    [S.special, ...S.shop].forEach(o => { delete o.reserved; });
    if (on) chosen.reserved = true;
    return true;
  };

  // Swaps the next boss for another. Each swap costs more; the price resets at the next shop.
  BX.bossRerollCost = S => RULES.bossReroll * (1 + (S.bossRerolls || 0));
  BX.rerollBoss = S => {
    const cost = BX.bossRerollCost(S);
    if (S.phase !== 'shop' || S.money < cost) return false;
    S.money -= cost; S.bossRerolls = (S.bossRerolls || 0) + 1;
    S.next = chooseBoss(S, S.next.n);   // never one of the last 5 seen, so never the same one
    return true;
  };

  // The price of an offer. A joker's depends on the copies you have.
  BX.offerCost = (S, o) => (o.t === 'joker' ? BX.jokerCost(S, o.id) : o.cost);
  BX.buyProblem = (S, i) => {
    const o = S.shop[i];
    if (!o || o.sold) return 'Sold';
    if (S.dealt) return 'Choose cards first';
    if (S.money < BX.offerCost(S, o)) return 'Not enough money';
    if (o.t === 'joker' && !ownedJoker(S, o.id) && BX.freeSlots(S) <= 0) return 'No free joker slot';
    if (o.id === 'remove' && S.deck.filter(c => !c.gold).length < RULES.minDeck + BX.UPGRADES_BY_ID.remove.pick) return 'Deck too small';
    return null;
  };
  // A card upgrade is a lucky draw: it is paid first, then deals random cards into S.dealt. BX.choose or BX.skipDeal ends that.
  BX.buy = (S, i) => {
    if (S.phase !== 'shop' || BX.buyProblem(S, i)) return false;
    const o = S.shop[i], cost = BX.offerCost(S, o);
    if (o.gold) {
      S.deck.push({ id: S.nextId++, r: 0, s: 4, gold: o.gold, up: {} });
      S.goldBought = (S.goldBought || 0) + 1;
    } else if (o.t === 'up') {
      S.dealt = { id: o.id, cards: BX.dealCards(S) };
    } else if (o.t === 'level') {
      o.from = S.hands[o.id].lv; S.hands[o.id].lv += o.levels;
    } else {
      const have = ownedJoker(S, o.id);
      if (have) have.n = BX.copies(have) + 1;
      else S.jokers.push({ uid: 'j' + S.nextId++, id: o.id, v: BX.joker(o.id).v || 0 });
    }
    S.money -= cost; o.sold = true; delete o.reserved;
    return true;
  };

  // As many random cards as your hand size. Gold cards can't be upgraded, so they are left out.
  BX.dealCards = S => BX.shuffle(S, S.deck.filter(c => !c.gold).map(c => c.id)).slice(0, BX.handSize(S));
  // Duplicate costs extra for a card with upgrades, paid when it is chosen.
  BX.extraCost = (S, cardIds) => (S.dealt.id === 'copy' ? BX.cards(S, cardIds).reduce((n, c) => n + Math.round(RULES.copyShare * BX.upgradeValue(c)), 0) : 0);
  /* Reason these cards can't get the paid upgrade, or null. */
  BX.chooseProblem = (S, cardIds) => {
    if (!S.dealt) return 'Not now';
    if (!cardIds.length || new Set(cardIds).size > BX.UPGRADES_BY_ID[S.dealt.id].pick || !cardIds.every(id => S.dealt.cards.includes(id))) return 'Choose from the dealt cards';
    return S.money < BX.extraCost(S, cardIds) ? 'Not enough money' : null;
  };
  BX.choose = (S, cardIds) => {
    if (BX.chooseProblem(S, cardIds)) return false;
    const u = BX.UPGRADES_BY_ID[S.dealt.id];
    S.money -= BX.extraCost(S, cardIds);
    BX.cards(S, [...new Set(cardIds)]).forEach(c => u.apply(c, S));
    S.dealt = null;
    return true;
  };
  BX.skipDeal = S => { S.dealt = null; };   // no refund

  BX.perkCost = (S, id) => { const p = BX.PERKS_BY_ID[id]; return p.cost + p.rise * BX.perkCount(S, id); };
  // One permanent upgrade per shop, never the same as in the shop before. Rerolls don't change it.
  BX.offerPerk = S => {
    const last = S.special && S.special.id;   // a reserved one is always the last one, so it doesn't come twice either
    S.special = { id: BX.pick(S, BX.PERKS.filter(p => p.id !== last && BX.perkCount(S, p.id) < (p.max || Infinity))).id, sold: false };
  };
  // which: 'special', or 'keptPerk' for the one reserved in the last shop.
  BX.buyPerk = (S, which = 'special') => {
    if (S.phase !== 'shop' || !S[which] || S[which].sold) return false;
    const { id } = S[which], cost = BX.perkCost(S, id);
    if (S.money < cost) return false;
    S.money -= cost; S[which] = { id, sold: true };
    S.perks = { ...S.perks, [id]: BX.perkCount(S, id) + 1 };
    return true;
  };

  // Crystal Ball: shows the real score of the selected cards during the next boss.
  BX.crystalCost = S => RULES.crystalCost + RULES.crystalRise * (S.crystalsBought || 0);
  BX.buyCrystal = S => {
    const cost = BX.crystalCost(S);
    if (S.phase !== 'shop' || !S.crystal || S.crystal.sold || S.money < cost) return false;
    S.money -= cost; S.crystal = { sold: true }; S.crystalsBought = (S.crystalsBought || 0) + 1;
    return true;
  };

  // Half of what all its copies cost.
  BX.sellPrice = inst => { const n = BX.copies(inst); return Math.floor(BX.joker(inst.id).cost * n * (n + 1) / 4); };
  BX.sell = (S, uid) => {
    const inst = S.jokers.find(j => j.uid === uid);
    if (!inst || inst.fixed || S.phase === 'over') return;
    S.money += BX.sellPrice(inst);
    S.jokers = S.jokers.filter(j => j !== inst);
  };
  /* Moves an item (joker uid or card id) to another one's place. */
  BX.move = (list, from, to) => {
    const a = list.slice(), [x] = a.splice(from, 1);
    a.splice(to, 0, x);
    return a;
  };
  BX.nextBoss = S => { if (S.phase === 'shop' && !S.dealt) BX.startBoss(S); };
})(globalThis.BX = globalThis.BX || {});
