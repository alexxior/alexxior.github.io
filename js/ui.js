/** @file ui.js
 *  What all pages share: colours of the program, a sharp canvas, the frequency axis of the program's mode plot, hover cards, sliders and the way to the loudspeaker.
 *  Axis as in app/mode_plot.h: $u=\ln f$ between $A$ and $B$, linear below $A$ down to 0 Hz and a short end above $B$, so that what lies outside the whole bands still has a place. */
'use strict';
const INK = { panel: '#0E0F12', strip: '#131418', band: '#1B1C20', text: '#ECECEC', label: '#DBDBDB', quiet: '#939394', faint: '#7A7B7D', status: '#F2B261', curve: '#FAB861', mean: '#5C9CF0', coupled: '#D65482',
  up: [0xD6, 0x95, 0x46], rest: [0x9E, 0x99, 0x93], down: [0x41, 0x83, 0xCF], over: [0xFF, 0x78, 0x1F], under: [0x29, 0x73, 0xFF], air: [0x08, 0x07, 0x08] };
const $ = s => document.querySelector(s), FONT = (size, weight = 400) => `${weight} ${size}px Nunito, "Segoe UI", sans-serif`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const number = (x, n = 0) => x.toFixed(n).replace('-', '\u2212');
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`, still = (m, c) => [m ? plural(m, 'line') : '', c ? plural(c, 'circle') : ''].filter(Boolean).join(' and ') || 'nothing';
const hertz = f => f < 1000 ? `${number(f, f < 100 ? 1 : 0)} Hz` : `${number(f / 1000, 2)} kHz`;

/** Calls draw(g, width, height) in CSS pixels whenever the size or the scale of the screen changes; returns a function that draws again with the next picture. */
function sharp(canvas, draw) {
  const g = canvas.getContext('2d'); let asked = false;
  const paint = () => {
    asked = false;
    const w = canvas.clientWidth, h = canvas.clientHeight, s = devicePixelRatio || 1;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * s) || canvas.height !== Math.round(h * s)) canvas.width = Math.round(w * s), canvas.height = Math.round(h * s);
    g.setTransform(s, 0, 0, s, 0, 0), g.clearRect(0, 0, w, h), draw(g, w, h);
  };
  const again = () => { if (!asked) asked = true, requestAnimationFrame(paint); };
  new ResizeObserver(again).observe(canvas), document.fonts && document.fonts.ready.then(again);
  return again;
}
function write(g, s, x, y, { ink = INK.quiet, size = 13, weight = 400, align = 'left', back = null } = {}) {
  g.font = FONT(size, weight), g.textAlign = align, g.textBaseline = 'middle';
  if (back) { const w = g.measureText(s).width; g.fillStyle = back, g.fillRect(align === 'right' ? x - w - 4 : align === 'center' ? x - w / 2 - 4 : x - 4, y - size * 0.72, w + 8, size * 1.44); }
  g.fillStyle = ink, g.fillText(s, x, y);
  return x + g.measureText(s).width; // where the next one may begin
}
const card = Object.assign(document.createElement('div'), { className: 'tip', hidden: true });
document.addEventListener('DOMContentLoaded', () => document.body.append(card));
function tip(e, text) {
  card.hidden = !text;
  if (!text) return;
  card.textContent = text;
  const r = card.getBoundingClientRect();
  card.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, e.clientX + 14)) + 'px', card.style.top = Math.max(4, e.clientY - r.height - 12 < 4 ? e.clientY + 18 : e.clientY - r.height - 12) + 'px';
}
/** <div class=slide data-...> built from: id, name, lowest, highest, step, value, words(value), changed(value) */
function slider(at, id, name, lo, hi, step, value, words, changed) {
  const row = document.createElement('label'), input = document.createElement('input'), out = document.createElement('output');
  row.className = 'slide', row.append(Object.assign(document.createElement('span'), { textContent: name }), input, out);
  Object.assign(input, { type: 'range', id, min: lo, max: hi, step, value });
  const show = () => { input.style.setProperty('--at', 100 * (input.value - lo) / (hi - lo) + '%'), out.textContent = words(+input.value); };
  input.addEventListener('input', () => { show(), changed(+input.value); }), show(), at.append(row);
  return { set(v) { input.value = v, show(); }, get: () => +input.value };
}
/** Buttons of which one is on. */
function choice(buttons, on, go) {
  const list = [...buttons], set = k => { list.forEach((b, i) => b.setAttribute('aria-pressed', i === k)); };
  list.forEach((b, i) => b.addEventListener('click', () => { set(i), go(i); })), set(on);
  return set;
}

/** The axis and the rows of numbers below it. bands: [from, to, counted, by Weyl's law]; the first and the last may be open ends. */
class Axis {
  constructor(bands, top, open = false) { this.bands = bands, this.A = bands[0][1], this.B = open ? bands.at(-1)[0] : top, this.top = top, this.open = open, this.third = Math.log(2) / 3; }
  place(x, w) {
    this.x = x, this.w = w;
    const mid = Math.log(this.B / this.A), part = 27 / w, ends = this.open ? 2 : 1;
    this.e = Math.max(this.third / 2, part * mid / (1 - ends * part)), this.lo = Math.log(this.A) - this.e, this.hi = Math.log(this.B) + (this.open ? this.e : 0);
  }
  u(f) { return f < this.A ? Math.log(this.A) + this.e * (f / this.A - 1) : f > this.B && this.open ? Math.log(this.B) + this.e * Math.log(f / this.B) / Math.log(this.top / this.B) : Math.log(f); }
  at(f) { return this.x + this.w * (this.u(f) - this.lo) / (this.hi - this.lo); }
  hz(x) {
    const u = this.lo + (this.hi - this.lo) * Math.max(0, Math.min(1, (x - this.x) / this.w)), a = Math.log(this.A), b = Math.log(this.B);
    return u < a ? this.A * (1 + (u - a) / this.e) : u > b && this.open ? this.B * Math.exp((u - b) / this.e * Math.log(this.top / this.B)) : Math.exp(u);
  }
  name(k) {
    if (!k) return '<' + number(Axis.nice(this.A * 2 ** (1 / 6)));
    if (this.open && k === this.bands.length - 1) return '>' + Axis.short(Axis.nice(this.B / 2 ** (1 / 6)));
    return Axis.short(Axis.nice(Math.sqrt(this.bands[k][0] * this.bands[k][1])));
  }
  static nice(f) { const d = 10 ** Math.floor(Math.log10(f) + 1e-9), list = [1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10]; return d * list.reduce((a, b) => Math.abs(Math.log(b * d / f)) < Math.abs(Math.log(a * d / f)) ? b : a); }
  static short(f) { return f < 999 ? String(+f.toFixed(0)) : +(f / 1000).toFixed(2) + 'k'; }
  ground(g, y0, y1) { this.bands.forEach((b, k) => { if (k % 2) g.fillStyle = INK.band, g.fillRect(this.at(b[0]), y0, this.at(Math.min(b[1], this.top)) - this.at(b[0]), y1 - y0); }); }
  /** rows: modes, Weyl, band. Thirds without room for their number are joined to octaves. */
  rows(g, y) {
    const wide = this.w * this.third / (this.hi - this.lo), names = ['modes', 'Weyl', 'f band'], size = wide < 12 ? 10 : 12.5;
    names.forEach((s, i) => write(g, s, 6, y + 17 * i, { size }));
    const say = (k0, k1) => {
      const a = this.bands[k0], b = this.bands[k1 - 1], x = (this.at(a[0]) + this.at(Math.min(b[1], this.top))) / 2;
      let n = 0, w = 0;
      for (let k = k0; k < k1; ++k) n += this.bands[k][2], w += this.bands[k][3];
      if (n || w > 0.5) write(g, String(n), x, y, { align: 'center', size, ink: INK.text, weight: 600 });
      if (w > 0.5) write(g, number(w, w < 10 ? 1 : 0), x, y + 17, { align: 'center', size, ink: INK.label });
      write(g, this.name(k1 - k0 === 3 ? k0 + 1 : k0), x, y + 34, { align: 'center', size });
    };
    const n = this.bands.length, last = this.open ? n - 1 : n;
    say(0, 1);
    for (let k = 1; k < last; k += wide < 30 ? 3 : 1) say(k, wide < 30 ? Math.min(last, k + 3) : k + 1);
    if (this.open) say(n - 1, n);
  }
  band(f) { return this.bands.find(b => f >= b[0] && f < b[1]) || this.bands.at(-1); }
}
/** Edges of the thirds of an octave around 1 kHz. */
const third = i => 1000 * 2 ** ((i - 0.5) / 3);
/** rest (0) to up (1) or down (-1), the two colours of the program */
function tint(v, mid, up, down, to, i) {
  const q = v < 0 ? down : up, a = Math.min(1, Math.abs(v));
  to[i] = mid[0] + a * (q[0] - mid[0]), to[i + 1] = mid[1] + a * (q[1] - mid[1]), to[i + 2] = mid[2] + a * (q[2] - mid[2]), to[i + 3] = 255;
}
/** The way to the loudspeaker, one for the page. A browser allows sound only from inside a tap, and for a finger that is the moment it lifts, not the moment it lands.
 *  So: open() asks at once, before anything that waits, and every later tap asks again while the sound stands still (also after a call on an iPhone). */
const audio = {
  context: null,
  open() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* only iPhone and iPad: sound although the ring switch is on silent */ }
      this.context = new Context({ latencyHint: touch ? 0.05 : 'interactive' }); // a phone gets 50 ms in hand against gaps
    }
    if (this.context.state !== 'running') { const p = this.context.resume(); if (p) p.catch(() => {}); }
    return this.context;
  }
};
for (const n of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(n, () => { if (audio.context) audio.open(); }, true);
/** One metre scale for plans and sections: where the ticks lie for this many pixels in a metre. */
const metre = per => [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5].find(s => s * per >= 42) || 10;
