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
/** The sound runs beside the page: every mode is a turning number per ear, a blow adds to it. Louder than the output can carry is turned down, never cut off. */
const BANK = `
class Bank {
  constructor(hz, gam, rate) { const n = hz.length; this.n = n, this.c = new Float64Array(n), this.s = new Float64Array(n); for (let i = 0; i < n; ++i) { const q = Math.exp(-gam[i] / rate); this.c[i] = q * Math.cos(2 * Math.PI * hz[i] / rate), this.s[i] = q * Math.sin(2 * Math.PI * hz[i] / rate); } this.z = new Float64Array(4 * n), this.wait = [], this.volume = 0.5, this.down = 1, this.rate = rate; }
  add(ears, T) { const steps = Math.max(1, Math.round(T * this.rate)); this.wait.push({ ears, left: steps, steps }); }
  quiet() { this.z.fill(0), this.wait = []; }
  fill(L, R) {
    const { n, c, s, z } = this;
    for (let t = 0; t < L.length; ++t) {
      for (const w of this.wait) { for (let i = 0; i < 4 * n; ++i) z[i] += w.ears[i] / w.steps; --w.left; } // the amplitude grows while the mallet touches
      if (this.wait.length && this.wait[0].left <= 0) this.wait.shift();
      let l = 0, r = 0;
      for (let i = 0, k = 0; i < n; ++i, k += 4) { const a = z[k], b = z[k + 1], d = z[k + 2], e = z[k + 3], q = c[i], p = s[i]; z[k] = a * q - b * p, z[k + 1] = a * p + b * q, z[k + 2] = d * q - e * p, z[k + 3] = d * p + e * q, l += z[k], r += z[k + 2]; }
      const g = this.volume * 0.25, most = Math.max(Math.abs(l), Math.abs(r)) * g; // full scale: 4 Pa at volume 1
      this.down = Math.min(1, this.down * 1.00002, most > 0.9 ? 0.9 / most : 1), L[t] = l * g * this.down, R[t] = r * g * this.down;
    }
    for (let i = 0; i < 4 * n; ++i) if (Math.abs(z[i]) < 1e-9) z[i] = 0;
  }
}`;
class Sound {
  async start(volume) {
    if (this.context) return this.context.resume();
    const x = this.context = new AudioContext(), set = { hz: GONG.hz, gam: GONG.gam };
    if (x.audioWorklet) {
      const code = BANK + `registerProcessor('bank', class extends AudioWorkletProcessor { constructor(o) { super(); const q = o.processorOptions; this.b = new Bank(q.hz, q.gam, sampleRate); this.port.onmessage = ({ data: d }) => { if (d.ears) this.b.add(d.ears, d.T); if (d.volume !== undefined) this.b.volume = d.volume; if (d.quiet) this.b.quiet(); }; } process(_, out) { this.b.fill(out[0][0], out[0][1]); return true; } });`;
      try { await x.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); const node = new AudioWorkletNode(x, 'bank', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: set }); node.connect(x.destination), this.send = d => node.port.postMessage(d); } catch (e) { /* an old browser: below */ }
    }
    if (!this.send) { const Bank = new Function(BANK + 'return Bank;')(), b = new Bank(set.hz, set.gam, x.sampleRate), node = x.createScriptProcessor(1024, 0, 2); node.onaudioprocess = e => b.fill(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1)); node.connect(x.destination), this.node = node, this.send = d => { if (d.ears) b.add(d.ears, d.T); if (d.volume !== undefined) b.volume = d.volume; if (d.quiet) b.quiet(); }; }
    this.send({ volume }); return x.resume();
  }
}
