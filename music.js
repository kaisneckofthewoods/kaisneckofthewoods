// Background music, and the Play music button. A deep hum runs under every brand. The main page starts with its own motif, then the others join until all four play together.
window.SiteMusic = (() => {
const BPM = 80, BEAT = 60 / BPM, BARS = 8, LOOP = BARS * 4;
const CHORDS = [[50,54,57],[45,49,52],[47,50,54],[43,47,50],[50,54,57],[45,49,52],[43,47,50],[50,54,57]];
// Every note is [beat, length in beats, midi note, loudness]. Each motif is written one bar at a time.
const bars = b => b.flatMap((bar, i) => bar.map(([t, d, n, v = 1]) => [i * 4 + t, d, n, v]));
const TUNE = {
  woods: bars([[[0,1.5,66],[1.5,.5,69],[2,2,74]], [[0,1.5,73],[1.5,.5,69],[2,2,64]], [[0,1.5,74],[1.5,.5,71],[2,2,66]], [[0,1,67],[1,1,69],[2,2,71]],
    [[0,1.5,66],[1.5,.5,69],[2,2,74]], [[0,1.5,76],[1.5,.5,73],[2,2,69]], [[0,1,71],[1,1,69],[2,1,67],[3,1,64]], [[0,4,62]]]),
  easel: bars([[81,86,90],[81,85,88],[83,86,90],[83,86,91],[81,86,90],[81,85,88],[91,86,83],[90,86,81]].map(([a, b, c]) => [[2,.5,a,.8],[2.5,.5,b,.85],[3,1,c]])),
  den: bars(CHORDS.map(([r, t, f], i) => i === 7 ? [[0,.4,50],[.75,.3,62],[1.5,.4,57],[2,.2,50],[2.25,.2,54],[2.5,.2,57],[2.75,.2,62],[3,.2,66],[3.25,.2,69],[3.5,.4,74]]
    : [[0,.4,r],[.75,.3,r + 12],[1.5,.4,f],[2.5,.2,t + 12],[2.75,.2,r + 12],[3.25,.3,f], ...(i % 2 ? [[3.5,.18,r + 24,.7],[3.75,.18,r + 24,.7]] : [])])),
  // Warm guitar plucks: a skip at the start of the bar, a low pluck in the middle, and a pickup into the next bar.
  sylvan: bars([[74,69,78,76],[73,69,76,73],[74,66,78,74],[71,67,74,76],[78,74,81,78],[76,73,69,73],[71,74,79,78],[78,74,69,0]].map(([a, b, c, up], i) => [[0,.4,a],[.5,.4,b,.8],[1,.6,c],[2,.8,CHORDS[i][0] + 12,.9], ...(up ? [[3.5,.4,up,.7]] : [])]))
};
// The thread that ties all four together. It plays whenever the music does.
const HUM = bars([[[1,3,57]], [[0,3,64],[3,1,61]], [[0,2,66],[2,2,62]], [[0,3,62],[3,1,59]], [[0,1,57],[1,3,66]], [[0,4,64]], [[0,2,62],[2,2,59]], [[0,3,57]]]);
const FUSION = {
  'woods+easel': 'Plein Air', 'woods+den': 'Save Point', 'woods+sylvan': 'Stay a While', 'easel+den': 'Pixel Garden', 'easel+sylvan': 'Watercolor', 'den+sylvan': 'Bonus Level',
  'woods+easel+den': 'Treehouse', 'woods+easel+sylvan': 'Golden Hour', 'woods+den+sylvan': 'Campfire', 'easel+den+sylvan': 'Rainy Day In', 'woods+easel+den+sylvan': 'Oak & Horn'
};
// Written in D and moved down five semitones, to A major.
const hz = n => 440 * 2 ** ((n - 5 - 69) / 12);

// ---- Instruments. Each takes an audio context and where to send the sound, so they can also be rendered offline.
function env(ac, to, t, peak, attack, end) {
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0005, end); g.connect(to); return g;
}
function osc(ac, to, type, f, t, end, detune = 0) {
  const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t); o.stop(end + .05); return o;
}
const PLAY = {
  woods(ac, to, t, d, n, v) {
    const end = t + d + 1.5, lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2100, t); lp.frequency.exponentialRampToValueAtTime(500, t + 1.2); lp.connect(to);
    osc(ac, env(ac, lp, t, .30 * v, .012, end), 'triangle', hz(n), t, end); osc(ac, env(ac, lp, t, .10 * v, .008, t + .9), 'sine', hz(n) * 2, t, t + .9, 3); osc(ac, env(ac, lp, t, .16 * v, .02, end), 'sine', hz(n), t, end, -5);
  },
  easel(ac, to, t, d, n, v) {
    osc(ac, env(ac, to, t, .13 * v, .003, t + 1.7), 'sine', hz(n), t, t + 1.7); osc(ac, env(ac, to, t, .035 * v, .002, t + .35), 'sine', hz(n) * 2.76, t, t + .35); osc(ac, env(ac, to, t, .05 * v, .003, t + .8), 'triangle', hz(n) / 2, t, t + .8);
  },
  den(ac, to, t, d, n, v) {
    const end = t + d * BEAT + .06, lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(to);
    const o = osc(ac, env(ac, lp, t, .13 * v, .004, end), 'square', hz(n), t, end); o.frequency.setValueAtTime(hz(n - 2), t); o.frequency.exponentialRampToValueAtTime(hz(n), t + .03);
  },
  sylvan(ac, to, t, d, n, v) { // a warm, clean guitar pluck: soft pick, slow tremolo, two strings slightly apart, left to ring
    const end = t + 1.1 + d * 1.4, f = hz(n), lp = ac.createBiquadFilter(), trem = ac.createGain(), lfo = ac.createOscillator(), deep = ac.createGain();
    lp.type = 'lowpass'; lp.Q.value = .5; lp.frequency.setValueAtTime(Math.min(2600, f * 6), t); lp.frequency.exponentialRampToValueAtTime(f * 1.8, t + .5);
    trem.gain.value = .88; deep.gain.value = .12; lfo.frequency.value = 4.2; lfo.connect(deep).connect(trem.gain); lfo.start(t); lfo.stop(end); lp.connect(trem).connect(to);
    for (const c of [-7, 7]) osc(ac, env(ac, lp, t, .15 * v, .009, end), 'triangle', f, t, end, c);
    osc(ac, env(ac, lp, t, .10 * v, .012, end), 'sine', f, t, end); osc(ac, env(ac, lp, t, .07 * v, .006, t + .7), 'sine', f * 2, t, t + .7, 4); osc(ac, env(ac, lp, t, .025 * v, .004, t + .25), 'sine', f * 3, t, t + .25);
  },
  hum(ac, to, t, d, n, v) { // a closed-mouth "mmm": a few soft voices with a lower octave underneath, each note melting into the next
    const len = d * BEAT, end = t + len + 1.1, f = hz(n), lp = ac.createBiquadFilter(), g = ac.createGain(), vib = ac.createOscillator(), deep = ac.createGain();
    lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.value = 420; lp.connect(g).connect(to);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .45); g.gain.setValueAtTime(v, t + Math.max(.46, len - .1)); g.gain.linearRampToValueAtTime(0, end);
    vib.frequency.value = 4.3; deep.gain.setValueAtTime(0, t); deep.gain.linearRampToValueAtTime(7, t + 1.2); vib.connect(deep); vib.start(t); vib.stop(end);
    for (const [type, of, a, c] of [['sine', .5, .20, 0], ['triangle', .5, .07, 5], ['triangle', 1, .10, -8], ['triangle', 1, .10, 7], ['sine', 1, .06, 0]]) {
      const k = ac.createGain(); k.gain.value = a; k.connect(lp);
      const o = osc(ac, k, type, f * of, t, end, c); o.frequency.setValueAtTime(f * of * .975, t); o.frequency.exponentialRampToValueAtTime(f * of, t + .22); deep.connect(o.detune);
    }
  },
  bass(ac, to, t, n) { osc(ac, env(ac, to, t, .20, .03, t + 3.1), 'triangle', hz(n), t, t + 3.1); },
  pad(ac, to, t, chord, v) { for (const n of chord) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.032 * v, t + .8); g.gain.linearRampToValueAtTime(0, t + 4 * BEAT + .5); g.connect(to); osc(ac, g, 'triangle', hz(n + 12), t, t + 4 * BEAT + .6, 5); osc(ac, g, 'sine', hz(n + 12), t, t + 4 * BEAT + .6, -5); } },
  thump(ac, to, t) { const o = osc(ac, env(ac, to, t, .3, .004, t + .28), 'sine', 110, t, t + .28); o.frequency.exponentialRampToValueAtTime(48, t + .14); },
  brush(ac, to, t) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise(ac, .2); f.type = 'highpass'; f.frequency.value = 4500; s.connect(f).connect(env(ac, to, t, .06, .02, t + .19)); s.start(t); }
};
const noises = new WeakMap();
function noise(ac, sec) { if (!noises.has(ac)) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(ac, b); } return noises.get(ac); }
function desk(ac) {
  const main = ac.createGain(), squash = ac.createDynamicsCompressor(), room = ac.createConvolver(), wet = ac.createGain(), ir = ac.createBuffer(2, ac.sampleRate * 2, ac.sampleRate), bus = {};
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  room.buffer = ir; wet.gain.value = .3; main.gain.value = .55; squash.threshold.value = -14; squash.ratio.value = 3;
  main.connect(squash).connect(ac.destination); room.connect(wet).connect(main);
  for (const [k, send, level] of [['woods', .6, .8], ['easel', .8, 1.9], ['den', .25, 1.9], ['sylvan', 1.3, 1.1], ['hum', 1.3, .34], ['glue', .3, 1]]) { const g = ac.createGain(), v = ac.createGain(), s = ac.createGain(); s.gain.value = send; v.gain.value = level; g.connect(v); v.connect(main); v.connect(s).connect(room); bus[k] = g; }
  // Sylvan's airy tail: soft, dark echoes that trail off into the reverb.
  const echo = ac.createDelay(2), again = ac.createGain(), dark = ac.createBiquadFilter(), out = ac.createGain();
  echo.delayTime.value = BEAT * .75; again.gain.value = .32; dark.type = 'lowpass'; dark.frequency.value = 1300; out.gain.value = .3;
  bus.sylvan.connect(echo); echo.connect(dark).connect(out); dark.connect(again).connect(echo); out.connect(main); out.connect(room);
  return bus;
}
// Plays everything that starts in the sixteenth note at this step, for the motifs that are on.
function step(ac, bus, s, t, on) {
  const beat = (s % (LOOP * 4)) / 4, bar = Math.floor(beat / 4), hits = [];
  for (const k of on) for (const [b, d, n, v] of TUNE[k]) if (b === beat) { PLAY[k](ac, bus[k], t, d, n, v); hits.push(k); }
  for (const [b, d, n, v] of HUM) if (b === beat) PLAY.hum(ac, bus.hum, t, d, n, v);
  if (beat % 4 === 0) { if (on.has('woods')) PLAY.bass(ac, bus.woods, t, CHORDS[bar][0]); if (on.size > 1) PLAY.pad(ac, bus.glue, t, CHORDS[bar], on.size - 1); }
  if (on.size === 4) { if (beat % 2 === 0) PLAY.thump(ac, bus.glue, t); if (beat % 2 === 1) PLAY.brush(ac, bus.glue, t); }
  return hits;
}


const ORDER = ['woods', 'easel', 'den', 'sylvan'];
const OF = { index: 'woods', blog: 'woods', 'eclectic-easel': 'easel', 'mossy-den': 'den', 'sylvan-studio': 'sylvan' };
const SOLO = { woods: 'Neck of the Woods', easel: 'Eclectic Easel', den: 'Mossy Den', sylvan: 'Sylvan Studio' };
const JOIN = 4 * 4 * 4; // a new motif joins every four bars (counted in sixteenth notes)
const on = new Set();
let ac, bus, timer = 0, next = 0, nextAt = 0, began = 0, page = 'index', changed = () => {};
const name = () => on.size > 1 ? FUSION[ORDER.filter(k => on.has(k)).join('+')] : SOLO[[...on][0]];
function set(want) {
  const same = want.length === on.size && want.every(k => on.has(k)); if (same) return;
  for (const k of ORDER) { const g = bus[k].gain; if (want.includes(k)) { on.add(k); g.cancelScheduledValues(0); g.setTargetAtTime(1, ac.currentTime, .03); } else if (on.delete(k)) { g.cancelScheduledValues(0); g.setTargetAtTime(0, ac.currentTime, .35); } }
  changed();
}
const wanted = () => page === 'index' ? ORDER.slice(0, 1 + Math.max(0, Math.min(3, Math.floor((next - began) / JOIN)))) : [OF[page]];
function tick() { while (nextAt < ac.currentTime + .14) { set(wanted()); step(ac, bus, next, nextAt, on); next++; nextAt += BEAT / 4; } }
function play() {
  ac ||= new (window.AudioContext || window.webkitAudioContext)(); bus ||= desk(ac); ac.resume();
  if (timer) return;
  for (const k of ORDER) { bus[k].gain.cancelScheduledValues(0); bus[k].gain.value = 0; }
  for (const k of ['hum', 'glue']) { bus[k].gain.cancelScheduledValues(0); bus[k].gain.setValueAtTime(1, ac.currentTime); }
  next = began = 0; nextAt = ac.currentTime + .08; tick(); timer = setInterval(tick, 30); changed();
}
function stop() { clearInterval(timer); timer = 0; on.clear(); if (bus) for (const k in bus) { bus[k].gain.cancelScheduledValues(0); bus[k].gain.setTargetAtTime(0, ac.currentTime, .12); } changed(); }
// Moving to another page keeps the beat. Coming home starts the joining-in again from the next bar.
function go(p) { page = p; began = Math.ceil(next / 16) * 16; if (timer) set(wanted().filter(Boolean)); }
// How many beats of the music you have heard so far, so drawings can move in time with it.
const beat = () => timer ? (next - (nextAt - ac.currentTime + (ac.outputLatency || 0)) / (BEAT / 4)) / 4 : null;
// How loud the notes around one spot are right now, from 0 to 1, with low notes on the left (x 0) and high ones on the right (x 1).
// Every note of the motifs that are playing jumps up as it starts, then fades.
function level(x) {
  const now = beat(); if (now === null || now < 0) return 0;
  let sum = 0;
  for (const k of on) for (const [b, d, n, v] of TUNE[k]) {
    const age = (now % LOOP - b + LOOP) % LOOP; if (age > 3 || age > now) continue;
    sum += v * Math.min(1, age / .07) * Math.exp(-age * 1.5) * Math.exp(-((((n - 45) / 46 - x) / .17) ** 2));
  }
  return Math.min(1, sum);
}
document.addEventListener('visibilitychange', () => document.hidden && timer && stop());
// One Sylvan Studio note on its own, for the songbook page, where every note on the staff can be plucked.
function pluck(n, v) {
  ac ||= new (window.AudioContext || window.webkitAudioContext)(); bus ||= desk(ac); ac.resume();
  if (!timer) { bus.sylvan.gain.cancelScheduledValues(0); bus.sylvan.gain.value = 1; }
  PLAY.sylvan(ac, bus.sylvan, ac.currentTime + .02, .8, n, v);
}
return { pluck, TUNE, beat, level, BEAT, toggle: () => timer ? stop() : play(), go, name, playing: () => !!timer, on: k => on.has(OF[k]), onchange: f => changed = f };
})();

// The button, the glowing doorways, and moving between pages without stopping the music.
window.MusicPage = (el, pages, start) => {
  if (!(window.AudioContext || window.webkitAudioContext)) return;
  const btn = document.createElement('button');
  let at = start;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  btn.className = 'lp-music'; btn.type = 'button';
  btn.innerHTML = '<i aria-hidden="true"><b></b><b></b><b></b></i><span></span>';
  document.body.prepend(btn);
  function light() {
    const playing = SiteMusic.playing();
    btn.classList.toggle('on', playing);
    btn.setAttribute('aria-label', playing ? 'Stop music. Now playing: ' + SiteMusic.name() : 'Play music');
    btn.lastElementChild.textContent = playing ? SiteMusic.name() : 'Play music';
    for (const a of el.querySelectorAll('.lp-doors a')) a.classList.toggle('sings', playing && SiteMusic.on(a.dataset.page));
    el.querySelector('.lp-photo').classList.toggle('sings', playing);
    el.classList.toggle('dancing', playing); if (playing && !dancing) dance();
  }
  // Moves the sound bars in the Sylvan Studio doorway to the music, and lets them settle when it stops.
  let dancing = 0;
  function dance() {
    const playing = SiteMusic.playing() && !still.matches, at = SiteMusic.beat() || 0;
    el.querySelectorAll('.sound-bar').forEach((bar, i) => { bar.style.transform = playing ? `scaleY(${(.8 + .36 * SiteMusic.level(+bar.dataset.x) + .03 * Math.sin(at * Math.PI / 2 + i * 1.9)).toFixed(3)})` : ''; });
    dancing = playing ? requestAnimationFrame(dance) : 0;
  }
  function show(key) {
    at = key; LinkPage.render(el, pages, key); document.title = pages[key].name;
    btn.style.setProperty('--m', pages[key].look?.bg || '#002823');
    SiteMusic.go(key); light();
  }
  const here = () => { const k = location.pathname.split('/').pop().replace(/\.html$/, ''); return Object.hasOwn(pages, k) ? k : 'index'; };
  if (/^http/.test(location.protocol)) {
    el.addEventListener('click', e => {
      const a = e.target.closest('a[data-page]');
      // With the music off, or when opening a new tab, links work the ordinary way.
      if (!a || !SiteMusic.playing() || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); history.pushState(null, '', a.href); show(a.dataset.page); scrollTo(0, 0); el.tabIndex = -1; el.focus({ preventScroll: true });
    });
    addEventListener('popstate', () => here() !== at && show(here()));
  }
  btn.onclick = SiteMusic.toggle; SiteMusic.onchange(light); show(start);
};
