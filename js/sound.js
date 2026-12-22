// Sound effects, made in the browser from tones and noise: no audio files. No game rules here.
// BX.sound(name, step) plays one; step (0, 1, 2...) raises the pitch along a scoring chain.
(function (BX) {
  'use strict';
  BX.VOLUMES = { off: 0, low: 0.25, normal: 0.6, loud: 1 };

  // Two octaves of a pentatonic scale, so that any run of steps sounds in tune. Long chains stay at the top.
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const up = step => 2 ** (SCALE[Math.min(step, SCALE.length - 1)] / 12);

  /* The two building blocks. t: seconds from now. `to`: the frequency glides there. */
  function envelope(A, t, dur, vol, attack) {
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(A.out);
    return g;
  }
  function tone(A, t, freq, dur, vol, { type = 'sine', to, attack = 0.004 } = {}) {
    t += A.now;
    const o = A.ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(envelope(A, t, dur, vol, attack));
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(A, t, freq, dur, vol, { to, q = 1, type = 'bandpass', attack = 0.004 } = {}) {
    t += A.now;
    const n = A.ctx.createBufferSource(), f = A.ctx.createBiquadFilter();
    n.buffer = A.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    n.connect(f); f.connect(envelope(A, t, dur, vol, attack));
    n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
  }
  const flick = (A, t, freq = 2600, vol = 0.5) => noise(A, t, freq, 0.055, vol, { to: freq * 0.5, q: 0.8 });   // one card moving
  const bell = (A, t, freq, dur, vol) => { tone(A, t, freq, dur, vol); tone(A, t, freq * 2.76, dur * 0.5, vol * 0.3); };
  const coin = (A, t, f = 1) => { bell(A, t, 1320 * f, 0.12, 0.22); bell(A, t + 0.06, 1760 * f, 0.26, 0.22); };

  const SOUNDS = BX.SOUNDS = {
    /* Buttons and cards */
    click: A => tone(A, 0, 520, 0.05, 0.2, { type: 'triangle', to: 380 }),
    no: A => tone(A, 0, 170, 0.1, 0.3, { type: 'triangle', to: 120 }),
    select: A => { flick(A, 0, 3200, 0.3); tone(A, 0, 440, 0.06, 0.2, { type: 'triangle', to: 620 }); },
    deselect: A => { flick(A, 0, 2200, 0.25); tone(A, 0, 520, 0.06, 0.17, { type: 'triangle', to: 350 }); },
    play: A => { for (let i = 0; i < 3; i++) flick(A, i * 0.045, 2200 + i * 300); tone(A, 0.05, 150, 0.14, 0.4, { to: 75 }); },
    discard: A => { noise(A, 0, 3000, 0.2, 0.5, { to: 500, q: 0.7, attack: 0.03 }); for (let i = 0; i < 3; i++) flick(A, 0.17 + i * 0.05, 2500, 0.4); },
    shuffle: A => { for (let i = 0; i < 7; i++) flick(A, i * 0.032, 2000 + (i % 3) * 500, 0.35); },
    /* Scoring steps: named after what they change */
    chips: (A, k) => { tone(A, 0, 392 * k, 0.16, 0.3, { type: 'triangle' }); noise(A, 0, 4200, 0.025, 0.25); },
    mult: (A, k) => { tone(A, 0, 392 * k, 0.2, 0.26, { type: 'triangle' }); tone(A, 0, 588 * k, 0.17, 0.13, { type: 'square' }); },
    xmult: (A, k) => { tone(A, 0, 196 * k, 0.26, 0.2, { type: 'sawtooth', to: 392 * k }); tone(A, 0.03, 784 * k, 0.2, 0.2, { type: 'triangle' }); tone(A, 0, 130, 0.16, 0.4, { to: 65 }); },
    exp: (A, k) => { [1, 1.5, 2, 3].forEach((m, i) => bell(A, i * 0.035, 392 * k * m, 0.42, 0.15)); },
    money: A => coin(A, 0),
    grow: (A, k) => tone(A, 0, 330 * k, 0.13, 0.25, { to: 495 * k }),
    note: A => { flick(A, 0, 1800, 0.35); tone(A, 0, 300, 0.07, 0.2, { type: 'triangle' }); },
    /* The hand's score; blaze when one hand reaches the whole target */
    total: A => { tone(A, 0, 190, 0.3, 0.6, { to: 55 }); noise(A, 0, 900, 0.14, 0.35, { to: 200, type: 'lowpass' }); [392, 494, 588].forEach(f => tone(A, 0, f, 0.35, 0.12, { type: 'triangle' })); },
    blaze: A => { SOUNDS.total(A); noise(A, 0, 500, 0.75, 0.5, { to: 3200, q: 0.6, attack: 0.12 }); [784, 988, 1176].forEach((f, i) => bell(A, 0.08 + i * 0.05, f, 0.5, 0.11)); },
    /* The run */
    won: A => [523, 659, 784, 1047].forEach((f, i) => { tone(A, i * 0.09, f, i === 3 ? 0.5 : 0.18, 0.24, { type: 'triangle' }); tone(A, i * 0.09, f / 2, 0.2, 0.12); }),
    unlock: A => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => bell(A, i * 0.1, f, 0.55, 0.19)); [523, 659, 784].forEach(f => tone(A, 0.62, f, 0.9, 0.13, { type: 'triangle' })); },
    lost: A => [392, 370, 311, 196].forEach((f, i) => tone(A, i * 0.2, f, i === 3 ? 0.9 : 0.26, 0.28, { type: 'triangle', to: f * (i === 3 ? 0.8 : 0.97) })),
    boss: A => { [0, 0.2].forEach(t => { tone(A, t, 120, 0.32, 0.65, { to: 45 }); noise(A, t, 300, 0.1, 0.3, { type: 'lowpass' }); }); for (let i = 0; i < 6; i++) flick(A, 0.4 + i * 0.045, 2600, 0.35); },
    /* Shop */
    buy: A => { noise(A, 0, 5000, 0.04, 0.35); coin(A, 0.03); },
    sell: A => { coin(A, 0, 0.75); flick(A, 0.02, 1600, 0.3); },
    upgrade: A => { noise(A, 0, 1200, 0.3, 0.25, { to: 6000, attack: 0.1 }); [523, 784, 1047].forEach((f, i) => bell(A, 0.05 + i * 0.06, f, 0.3, 0.17)); },
  };
  const STEPPED = ['chips', 'mult', 'xmult', 'exp', 'grow'];

  // Everything goes through a limiter, so that sounds on top of each other don't crackle.
  const setup = BX.soundSetup = (ctx, volume) => {
    const out = ctx.createGain(), limit = ctx.createDynamicsCompressor(), noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    out.gain.value = volume; limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.12;
    out.connect(limit); limit.connect(ctx.destination);
    return { ctx, out, noise: noiseBuffer, now: 0 };
  };
  BX.makeSound = (A, name, step = 0) => SOUNDS[name](A, STEPPED.includes(name) ? up(step) : 1);

  let A = null, volume = BX.VOLUMES.normal, waiting = false, lastStep = 0;
  BX.setVolume = name => { volume = BX.VOLUMES[name] === undefined ? BX.VOLUMES.normal : BX.VOLUMES[name]; if (A) A.out.gain.value = volume; };
  BX.sound = (name, step) => {
    BX.sound.count++;
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!volume || !Context) return;
    try {
      // Browsers allow sound only after a tap or key press, so this waits for the first one.
      A = A || setup(new Context(), volume);
      const now = () => { A.now = A.ctx.currentTime + 0.005; BX.makeSound(A, name, step); };
      if (A.ctx.state !== 'running') {
        if (!waiting) { waiting = true; A.ctx.resume().then(now).catch(() => {}).finally(() => { waiting = false; }); }
        return;
      }
      if (step !== undefined) {   // fast scoring: leave out steps too close to hear apart
        if (A.ctx.currentTime - lastStep < 0.045) return;
        lastStep = A.ctx.currentTime;
      }
      now();
    } catch { /* the game works without sound */ }
  };
  BX.sound.count = 0;
})(globalThis.BX = globalThis.BX || {});
