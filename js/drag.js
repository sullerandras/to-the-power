// Reordering by dragging, the same for mouse, pen and touch. Items are the elements with data-list (which list) and data-id.
// The held item follows the pointer and the others move aside, so what you see is the order you get when you let go.
// In lists marked with data-swipe only dragging upward picks an item up. Any other direction selects every item the pointer passes.
(function (BX) {
  'use strict';
  const START = { mouse: 5, touch: 9 };   // pixels to move before a press becomes a drag
  const TAP = 15;                         // a wobbly tap: moved less than this and changed nothing
  const LIFT = 22;                        // on touch the held item sits higher, so the finger doesn't hide it
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const items = list => [...document.querySelectorAll(`[data-list${list ? `="${list}"` : ''}]`)];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  // Runs a redraw, then lets every item slide from where it was to its new place.
  BX.glide = (redraw, held) => {
    const key = e => e.dataset.list + e.dataset.id;
    const was = new Map(items().map(e => [key(e), e.getBoundingClientRect()]));
    redraw();
    if (calm.matches) return;
    items().forEach(e => {
      const a = was.get(key(e)), b = e.getBoundingClientRect();
      if (!a || !b.width) return;
      const x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
      const top = key(e) === held ? { zIndex: 99 } : {};
      e.animate([{ translate: `${x}px ${y}px`, scale: a.width / b.width, ...top }, { translate: '0px 0px', scale: 1, ...top }], { duration: 180, easing: 'ease-out' });
    });
  };

  // allowed(): may a drag start now? move(list, from, to): change the order and redraw.
  // swipe(id, first): the pointer reached this item, first is true for the one it started on. Must keep the item elements in place.
  BX.sortable = ({ allowed, move, swipe }) => {
    let d = null, ignoreClick = false;

    function start(e) {
      if (!d.el.isConnected || !allowed()) { d = null; return; }
      d.els = items(d.el.dataset.list);
      d.from = d.to = d.els.indexOf(d.el);
      d.slots = d.els.map(e => ({ x: e.offsetLeft, y: e.offsetTop }));   // these ignore the raised position of selected cards
      const up = d.y - e.clientY;
      if ('swipe' in d.el.dataset && up <= Math.abs(e.clientX - d.x)) startSwipe(); else lift();
    }

    function startSwipe() {
      const r = d.el.getBoundingClientRect(), home = d.slots[d.from];
      d.on = d.swiping = true;
      d.at = { x: d.x, y: d.y };
      d.shift = { x: home.x - r.left, y: home.y - r.top - r.height / 2 };   // from the screen to the slots, with y at the middle of a card
      d.el.setPointerCapture(d.id);
      swipe(d.el.dataset.id, true);
    }

    // The item at a point: first the nearest row, so the pointer may stray above or below, then the last one starting left of it, as cards can overlap.
    function under(x, y) {
      const px = x + d.shift.x, py = y + d.shift.y, off = s => Math.abs(s.y - py);
      const row = Math.min(...d.slots.map(off));
      let found = -1;
      d.slots.forEach((s, i) => { if (off(s) === row && (found < 0 || s.x <= px)) found = i; });
      return found;
    }

    function sweep(e) {
      const { x, y } = d.at, dx = e.clientX - x, dy = e.clientY - y, steps = Math.ceil(Math.hypot(dx, dy) / 6);
      d.at = { x: e.clientX, y: e.clientY };
      for (let i = 1; i <= steps; i++) {   // small steps, so a fast swipe skips nothing
        const now = under(x + dx * i / steps, y + dy * i / steps);
        if (now !== d.to) { d.to = now; swipe(d.els[now].dataset.id, false); }
      }
    }

    function lift() {
      // Stay inside the scrolling area: sticking out would make it scroll.
      const r = d.el.getBoundingClientRect(), box = (d.el.closest('#center') || d.el.closest('main')).getBoundingClientRect();
      d.min = { x: Math.min(0, box.left - r.left + 4), y: Math.min(0, box.top - r.top + 4) };
      d.max = { x: Math.max(0, box.right - r.right - 4), y: Math.max(0, box.bottom - r.bottom - 4) };
      d.on = true;
      d.el.setPointerCapture(d.id);
      d.el.classList.add('lifted');
      document.body.classList.add('sorting');
    }

    function follow(e) {
      const x = e.clientX - d.x, y = e.clientY - d.y, home = d.slots[d.from];
      d.el.style.translate = `${clamp(x, d.min.x, d.max.x)}px ${clamp(y - (d.touch ? LIFT : 0), d.min.y, d.max.y)}px`;
      const far = s => Math.hypot(s.x - home.x - x, s.y - home.y - y);
      d.to = d.slots.reduce((best, s, i) => (far(s) < far(d.slots[best]) ? i : best), d.to);
      const order = d.els.filter(el => el !== d.el);
      order.splice(d.to, 0, d.el);
      order.forEach((el, i) => {
        el.style.zIndex = el === d.el ? 99 : i;   // overlapping cards stay stacked from left to right
        if (el === d.el) return;
        const own = d.slots[d.els.indexOf(el)];
        el.style.translate = `${d.slots[i].x - own.x}px ${d.slots[i].y - own.y}px`;
      });
    }

    function end(drop) {
      const { el, els, on, swiping, from, to, far } = d;
      d = null;
      if (!on) return;
      if (swiping) { ignoreClick = true; return; }
      const { list, id } = el.dataset, moved = drop && from !== to;
      ignoreClick = moved || !drop || far > TAP;
      BX.glide(() => {
        document.body.classList.remove('sorting');
        el.classList.remove('lifted');
        els.forEach(e => { e.style.translate = e.style.zIndex = ''; });
        if (moved) move(list, from, to);
      }, list + id);
    }

    document.addEventListener('pointerdown', e => {
      if (d) return;
      ignoreClick = false;
      const el = e.target.closest('[data-list]');
      if (!el || e.button || !e.isPrimary || e.target.closest('button') || !allowed()) return;
      d = { el, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', far: 0, on: false };
    });
    document.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id) return;
      d.far = Math.max(d.far, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (!d.on && d.far >= (d.touch ? START.touch : START.mouse)) start(e);
      if (d && d.on) { if (d.swiping) sweep(e); else follow(e); }
    });
    // Otherwise the browser takes the end of a swipe for a fling, and ignores a tap that comes soon after it, such as on Discard.
    document.addEventListener('touchmove', e => { if (d && d.on && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerup', e => { if (d && e.pointerId === d.id) end(true); });
    document.addEventListener('pointercancel', e => { if (d && e.pointerId === d.id) end(false); });
    addEventListener('resize', () => { if (d) end(false); });
    addEventListener('blur', () => { if (d) end(false); });
    // Letting go is not a click, and nothing else may redraw the screen during a drag. Clicks from the keyboard have detail 0.
    addEventListener('click', e => { if ((d && d.on) || (ignoreClick && e.detail)) { e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('keydown', e => { if (d && d.on) { e.stopPropagation(); e.preventDefault(); if (e.key === 'Escape') end(false); } }, true);
    document.addEventListener('contextmenu', e => { if (d && d.touch) e.preventDefault(); });   // a long press
  };
})(globalThis.BX = globalThis.BX || {});
