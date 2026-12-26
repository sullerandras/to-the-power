// Card tooltips for touch, where the browser doesn't show the title that a mouse gets by hovering.
// A long press on any card shows its title. In the deck list a tap does too, because tapping does nothing else there.
(function () {
  'use strict';
  const HOLD = 450, WOBBLE = 9;   // ms until a press is long, and pixels it may move meanwhile (a drag starts at the same distance)
  const tip = document.createElement('div');
  tip.id = 'tip'; tip.hidden = true; tip.setAttribute('role', 'tooltip');
  document.body.append(tip);
  let press = null, touch = false, held = false, shown = null, wasShown = null;   // shown: the card the tip belongs to

  const hide = () => { tip.hidden = true; shown = null; };
  const stop = () => { if (press) clearTimeout(press.timer); press = null; };
  const reset = () => { stop(); hide(); };

  function show(card) {
    const [name, ...rest] = card.title.split('\n'), b = document.createElement('b');
    b.textContent = name;
    tip.replaceChildren(b, ...rest.map(line => { const p = document.createElement('p'); p.textContent = line; return p; }));
    tip.hidden = false; shown = card;
    // Above the card, where the finger doesn't hide it, or below when there is no room.
    const r = card.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 8;
    const x = Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - gap), y = r.top - h - gap;
    tip.style.left = `${Math.max(gap, x)}px`;
    tip.style.top = `${y >= gap ? y : Math.max(gap, Math.min(r.bottom + gap, innerHeight - h - gap))}px`;
  }

  document.addEventListener('pointerdown', e => {
    wasShown = shown;
    reset();
    touch = e.pointerType !== 'mouse'; held = false;
    const card = e.target.closest('.card');
    if (!touch || !card || !e.isPrimary) return;
    press = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { press.timer = 0; if (card.isConnected) { held = true; show(card); } }, HOLD) };
  });
  document.addEventListener('pointermove', e => { if (press && e.isPrimary && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= WOBBLE) reset(); });
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
  document.addEventListener('scroll', reset, true);
  addEventListener('resize', reset);
  document.addEventListener('contextmenu', e => { if (touch && e.target.closest('.card')) e.preventDefault(); });   // the browser's menu for pictures
  addEventListener('click', e => {
    if (!e.detail) return;   // from the keyboard
    if (held) { held = false; e.stopPropagation(); e.preventDefault(); return; }   // letting go after a long press must not select the card
    const card = touch && e.target.closest('#right .card');
    if (card && card !== wasShown) show(card);   // a second tap closes it
  }, true);
})();
