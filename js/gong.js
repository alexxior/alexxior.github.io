/** @file gong.js
 *  The tam-tam from data/gong.js: its modes, a blow and its sound. Linear: the modes do not pass energy to each other, as they do in the program after a hard blow.
 *  A push $f(t)=\frac{2J}{T}\sin^2(\pi t/T)$ at $(r,\varphi)$ gives mode $i$ the amplitude
 *  $$c_i=-i\,\frac{J\,\hat f(\omega_i)\,W_i(r)}{M_i\,\omega_i}\cos m_i\varphi,\quad \hat f(\omega)=\frac{\sin x/x}{1-(x/\pi)^2},\ x=\frac{\omega T}2,$$
 *  then $y_i=\mathrm{Re}(c_ie^{s_it})$ and the sound at an ear is $\sum_i\mathrm{Re}(c_iK_ie^{s_it})$, $s_i=-\gamma_i+i\omega_i$. Checked against the linear sound of the engine: design/site_check.py. */
'use strict';
const RINGS = GONG.rings.length, MODES = GONG.hz.length, SHAPE = (() => { const b = atob(GONG.shape), a = new Uint8Array(b.length); for (let i = 0; i < b.length; ++i) a[i] = b.charCodeAt(i); return new Int16Array(a.buffer); })();
const OMEGA = GONG.hz.map(f => 2 * Math.PI * f), MALLETS = ['Soft', 'Medium', 'Hard', 'Nail'];
/** Shape of mode i at the radius r [m]; between two rings a straight line. */
function shape(i, r) {
  const R = GONG.rings; let j = 0, k = RINGS - 1;
  if (r >= R[k]) return SHAPE[i * RINGS + k] / 32767 * GONG.top[i];
  while (k - j > 1) { const q = (j + k) >> 1; R[q] > r ? k = q : j = q; }
  const t = Math.max(0, (r - R[j]) / (R[k] - R[j])); return ((1 - t) * SHAPE[i * RINGS + j] + t * SHAPE[i * RINGS + k]) / 32767 * GONG.top[i];
}
/** Largest force, duration and mass of the four mallets of the program at 2.5 m/s on a flat wall; the force grows as v^1.2 and the contact shortens as v^-0.2 (Hertz). */
function push(mallet, speed) { const [force, ms] = GONG.mallet[mallet], q = speed / 2.5; return { T: ms * 1e-3 * q ** -0.2, J: force * ms * 1e-3 / 2 * q, force: force * q ** 1.2 }; }
/** Amplitudes of all modes after a blow: c[i] = -i * amp[i], partner 1 as cos(m phi), partner 2 as sin(m phi) [m]. */
function blow(r, phi, mallet, speed, only = -1) {
  const { T, J } = push(mallet, speed), a = new Float64Array(MODES), b = new Float64Array(MODES);
  for (let i = 0; i < MODES; ++i) {
    if (only >= 0 && i !== only) continue;
    const x = OMEGA[i] * T / 2, e = (x / Math.PI) ** 2, f = Math.abs(1 - e) < 1e-6 ? 0.5 : Math.sin(x) / x / (1 - e), c = J * f * shape(i, r) / (GONG.kg[i] * OMEGA[i]);
    a[i] = c * Math.cos(GONG.m[i] * phi), b[i] = GONG.m[i] ? c * Math.sin(GONG.m[i] * phi) : 0;
  }
  return { a, b, T };
}
/** What the two ears get of it [Pa]: [re, im] of every mode, left and right. */
function to_ears({ a, b }) {
  const out = new Float32Array(4 * MODES);
  for (let i = 0; i < MODES; ++i) for (let e = 0; e < 2; ++e) { const k = GONG.ear[i], re = a[i] * k[4 * e] + b[i] * k[4 * e + 2], im = a[i] * k[4 * e + 1] + b[i] * k[4 * e + 3]; out[4 * i + 2 * e] = im, out[4 * i + 2 * e + 1] = -re; }
  return out;
}
/** Motion of the metal on rings x spokes at the time t: a few modes or all below 1200 Hz. */
const SPOKES = 256;
function motion({ a, b }, t, to, top = 1200) {
  const M = 48, A = new Float64Array(M * RINGS), B = new Float64Array(M * RINGS); let most = 0;
  for (let i = 0; i < MODES && GONG.hz[i] < top; ++i) {
    const m = GONG.m[i]; if (m >= M || !(a[i] || b[i])) continue;
    const q = Math.exp(-GONG.gam[i] * t) * Math.sin(OMEGA[i] * t) * GONG.top[i] / 32767, x = a[i] * q, y = b[i] * q;
    for (let j = 0; j < RINGS; ++j) { const w = SHAPE[i * RINGS + j]; A[m * RINGS + j] += x * w, B[m * RINGS + j] += y * w; }
  }
  to.fill(0);
  for (let m = 0; m < M; ++m) { let any = 0; for (let j = 0; j < RINGS; ++j) any = Math.max(any, Math.abs(A[m * RINGS + j]), Math.abs(B[m * RINGS + j])); if (any === 0) continue;
    for (let k = 0; k < SPOKES; ++k) { const c = Math.cos(2 * Math.PI * m * k / SPOKES), s = Math.sin(2 * Math.PI * m * k / SPOKES); for (let j = 0; j < RINGS; ++j) to[k * RINGS + j] += A[m * RINGS + j] * c + B[m * RINGS + j] * s; } }
  for (let i = 0; i < to.length; ++i) most = Math.max(most, Math.abs(to[i]));
  return most;
}
/** Draws a motion (rings x spokes, as above) as the front view of the gong; every pixel from the four values around it. */
class Front {
  constructor() { this.n = 0, this.image = document.createElement('canvas'); }
  size(n) {
    if (n === this.n) return; this.n = n, this.image.width = this.image.height = n, this.pixels = this.image.getContext('2d').createImageData(n, n), this.where = [];
    const R = GONG.rings, a = GONG.radius, ring = new Float32Array(4 * n + 1); for (let i = 0, j = 0; i <= 4 * n; ++i) { const r = a * i / (4 * n); while (j < RINGS - 2 && R[j + 1] < r) ++j; ring[i] = Math.max(0, Math.min(RINGS - 1, j + (r - R[j]) / (R[j + 1] - R[j]))); }
    this.list = []; for (let y = 0; y < n; ++y) for (let x = 0; x < n; ++x) { const u = 2 * (x + 0.5) / n - 1, v = 1 - 2 * (y + 0.5) / n, r = Math.hypot(u, v); if (r < 1) { const s = (Math.atan2(v, u) / (2 * Math.PI) + 1) % 1 * SPOKES; this.list.push(4 * (y * n + x), ring[Math.round(r * 4 * n)], s); } }
  }
  draw(g, x, y, size, field, scale) {
    this.size(Math.round(Math.min(560, size))); const d = this.pixels.data, l = this.list;
    for (let i = 0; i < l.length; i += 3) {
      const j = Math.min(RINGS - 2, l[i + 1] | 0), p = l[i + 1] - j, k = l[i + 2] | 0, q = l[i + 2] - k, a = (k % SPOKES) * RINGS + j, b = ((k + 1) % SPOKES) * RINGS + j;
      tint(((field[a] * (1 - p) + field[a + 1] * p) * (1 - q) + (field[b] * (1 - p) + field[b + 1] * p) * q) * scale, INK.rest, INK.up, INK.down, d, l[i]);
    }
    this.image.getContext('2d').putImageData(this.pixels, 0, 0), g.drawImage(this.image, x - size / 2, y - size / 2, size, size);
  }
}
/** The sound runs beside the page. Mode i at an ear is $\mathrm{Re}\,z_t$ with $z_{t+1}=\rho z_t$, $\rho=e^{(-\gamma+i\omega)/f_s}$, so its samples follow $$y_{t+1}=2\,\mathrm{Re}\rho\;y_t-|\rho|^2y_{t-1}.$$
 *  While the mallet touches, n samples long, the amplitude e grows by e/n before every step. With $G=\frac en\frac{\rho}{\rho-1}$ that is the free motion of $z+G$ less the constant G, so a blow costs work only at its first and its last sample.
 *  Louder than the output can carry is turned down, never cut off; silence and volume glide within 5 ms, so they do not click. */
const BANK = `
class Bank {
  constructor(hz, gam, rate) {
    const n = this.n = hz.length + hz.length % 2; // two modes at a time keep the processor busy
    for (const k of ['c', 's', 'a', 'b']) this[k] = new Float64Array(n);
    hz.forEach((f, i) => { const q = Math.exp(-gam[i] / rate); this.c[i] = q * Math.cos(2 * Math.PI * f / rate), this.s[i] = q * Math.sin(2 * Math.PI * f / rate), this.a[i] = 2 * this.c[i], this.b[i] = q * q; });
    this.z = new Float64Array(4 * n); // of every mode: left now, left one sample ago, right now, right one sample ago
    this.wait = [], this.tail = null, this.on = 0, this.volume = 0.5, this.loud = -1, this.down = 1, this.rate = rate, this.l = new Float64Array(128), this.r = new Float64Array(128);
  }
  add(ears, T) {
    const steps = Math.max(1, Math.round(T * this.rate)), g = new Float64Array(4 * this.n); let l = 0, r = 0;
    for (let k = 0; k < ears.length; k += 2) { const c = this.c[k >> 2], s = this.s[k >> 2], d = ((c - 1) ** 2 + s * s) * steps, y = -s / d * ears[k + 1]; g[k] = (c * c + s * s - c) / d * ears[k] - y, g[k + 1] = (c - 1) / d * ears[k] - y; }
    for (let k = 0; k < g.length; k += 4) l += g[k], r += g[k + 2];
    this.wait.push({ g, l, r, left: steps, steps });
  }
  shift(g, sign) { const z = this.z; for (let k = 0; k < z.length; ++k) z[k] += sign * g[k]; }
  free(l, r, from, to) {
    const { n, a, b, z } = this; let on = 0;
    for (let i = 0, k = 0; i < n; i += 2, k += 8) {
      if (Math.abs(z[k]) + Math.abs(z[k + 1]) + Math.abs(z[k + 2]) + Math.abs(z[k + 3]) < 1e-9) z[k] = z[k + 1] = z[k + 2] = z[k + 3] = 0;
      if (Math.abs(z[k + 4]) + Math.abs(z[k + 5]) + Math.abs(z[k + 6]) + Math.abs(z[k + 7]) < 1e-9) { z[k + 4] = z[k + 5] = z[k + 6] = z[k + 7] = 0; if (z[k] === 0 && z[k + 1] === 0 && z[k + 2] === 0 && z[k + 3] === 0) continue; }
      const a0 = a[i], b0 = b[i], a1 = a[i + 1], b1 = b[i + 1]; let p = z[k], p1 = z[k + 1], q = z[k + 2], q1 = z[k + 3], u = z[k + 4], u1 = z[k + 5], v = z[k + 6], v1 = z[k + 7];
      for (let t = from; t < to; ++t) { const e = a0 * p - b0 * p1, f = a0 * q - b0 * q1, g = a1 * u - b1 * u1, h = a1 * v - b1 * v1; p1 = p, p = e, q1 = q, q = f, u1 = u, u = g, v1 = v, v = h, l[t] += e + g, r[t] += f + h; }
      z[k] = p, z[k + 1] = p1, z[k + 2] = q, z[k + 3] = q1, z[k + 4] = u, z[k + 5] = u1, z[k + 6] = v, z[k + 7] = v1, ++on;
    }
    this.on = on;
  }
  run(l, r, n) { // from one beginning or end of a touch to the next
    l.fill(0), r.fill(0);
    for (let from = 0, to; from < n; from = to) {
      let x = 0, y = 0; to = n;
      for (const w of this.wait) { if (w.left === w.steps) this.shift(w.g, 1); to = Math.min(to, from + w.left), x += w.l, y += w.r; }
      this.free(l, r, from, to); if (!this.wait.length) continue;
      for (let t = from; t < to; ++t) l[t] -= x, r[t] -= y;
      for (const w of this.wait) if (!(w.left -= to - from)) this.shift(w.g, -1);
      this.wait = this.wait.filter(w => w.left);
    }
  }
  quiet() {
    const n = Math.round(0.005 * this.rate), l = new Float64Array(n), r = new Float64Array(n), old = this.tail; this.run(l, r, n);
    for (let t = 0; t < n; ++t) { const f = Math.cos(Math.PI / 2 * (t + 1) / n) ** 2, k = old ? old.at + t : n; l[t] = l[t] * f + (k < n ? old.l[k] : 0), r[t] = r[t] * f + (k < n ? old.r[k] : 0); }
    this.tail = { l, r, at: 0 }, this.z.fill(0), this.wait = [];
  }
  fill(L, R) {
    const n = L.length; if (this.l.length < n) this.l = new Float64Array(n), this.r = new Float64Array(n);
    const { l, r, tail } = this, glide = 1 - Math.exp(-1 / (0.005 * this.rate)); this.run(l, r, n);
    if (!this.on && !this.wait.length && !tail) return L.fill(0), R.fill(0), this.loud = -1, this.down = Math.min(1, this.down * 1.00002 ** n);
    if (tail) { for (let t = 0; t < n && tail.at < tail.l.length; ++t, ++tail.at) l[t] += tail.l[tail.at], r[t] += tail.r[tail.at]; if (tail.at >= tail.l.length) this.tail = null; }
    if (this.loud < 0) this.loud = this.volume;
    for (let t = 0; t < n; ++t) {
      this.loud += (this.volume - this.loud) * glide; const g = this.loud * 0.25, most = Math.max(Math.abs(l[t]), Math.abs(r[t])) * g; // full scale: 4 Pa at volume 1
      this.down = Math.min(1, this.down * 1.00002, most > 0.9 ? 0.9 / most : 1), L[t] = l[t] * g * this.down, R[t] = r[t] * g * this.down;
    }
  }
  /** Lets the browser translate the loops above before the first blow needs them: a fresh program is slow for its first blocks. Loud, soft, silent and missing modes all have to come once. */
  static ready(hz, gam, rate) {
    const b = new Bank(hz, gam, rate), l = new Float32Array(128), r = new Float32Array(128), e = new Float32Array(4 * hz.length);
    for (let k = 0; k < 90; ++k) { if (k % 15 === 0) b.add(e.map((_, i) => [0, 0, 1, 0, 1, 1][(i >> 2) % 6] * (k % 30 ? 1e-3 : 1)), 3e-3); if (k % 45 === 40) b.quiet(); b.fill(l, r); }
    return new Bank(hz, gam, rate);
  }
  take(d) { if (d.volume !== undefined) this.volume = d.volume; if (d.quiet) this.quiet(); if (d.ears) this.add(d.ears, d.T); }
}`;
/** Nothing here waits for the sound: what is sent before the loudspeaker is free is kept, and the last blow is played as soon as it is, if that is within two seconds. */
class Sound {
  constructor() { this.volume = 0.5, this.to = null, this.kept = null, this.asked = false; }
  /** Call it directly in the tap, before anything else. */
  open(volume) {
    const x = audio.open(); this.volume = volume; if (!x || this.asked) return;
    this.asked = true, x.addEventListener('statechange', () => this.late()), this.build(x).then(to => { this.to = to, this.late(); });
  }
  get free() { return this.to && audio.context.state === 'running'; }
  send(d) {
    if (d.volume !== undefined) this.volume = d.volume;
    if (this.free) return this.to(d);
    if (d.quiet) this.kept = null, this.to && this.to({ quiet: true });
    if (d.ears) this.kept = { d, at: performance.now() };
  }
  late() { if (!this.free) return; this.to({ volume: this.volume }); if (this.kept && performance.now() - this.kept.at < 2000) this.to(this.kept.d); this.kept = null; }
  async build(x) {
    const set = { hz: GONG.hz, gam: GONG.gam };
    if (x.audioWorklet && window.AudioWorkletNode) {
      const code = BANK + `registerProcessor('bank', class extends AudioWorkletProcessor { constructor(o) { super(); const q = o.processorOptions; this.b = Bank.ready(q.hz, q.gam, sampleRate), this.port.onmessage = e => this.b.take(e.data); } process(_, out) { this.b.fill(out[0][0], out[0][1]); return true; } });`;
      try {
        await Promise.race([x.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))), new Promise((_, no) => setTimeout(no, 4000, 'late'))]);
        const node = new AudioWorkletNode(x, 'bank', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: set }); node.connect(x.destination); return d => node.port.postMessage(d);
      } catch (e) { /* an old browser: below */ }
    }
    const b = new Function(BANK + 'return Bank;')().ready(set.hz, set.gam, x.sampleRate), node = this.node = x.createScriptProcessor(2048, 1, 2);
    node.onaudioprocess = e => b.fill(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1)), node.connect(x.destination); return d => b.take(d);
  }
}
