/** @file room.js
 *  Sound in a box as the sum of its modes, with small losses at the six surfaces (textbook matter, for example H. Kuttruff, Room Acoustics, the chapter on wave theory). No drawing here; checked by
 *  checks/site_test.py and, against the responses of a calibration, by design/site_room.py.
 *  $$f_n=\frac c2\sqrt{\sum_i(n_i/L_i)^2},\quad \psi_n=\prod_i\cos\frac{n_i\pi x_i}{L_i},\quad \delta_n=\frac c2\sum_i\varepsilon_i\frac{\beta_{i0}+\beta_{i1}}{L_i},\ \varepsilon_i=(n_i?2:1)$$
 *  Pressure of a point source, divided by what it gives in free air at 1 m:
 *  $$\frac{p(r)}{p_0}=\frac{4\pi c^2}{V}\sum_n\frac{\prod_i\varepsilon_i\,\psi_n(r_0)\psi_n(r)}{\omega_n^2-\omega^2+2i\delta_n\omega}$$
 *  $\beta$: admittance of a surface per octave, from its absorption by Paris' formula. First order in $\beta$: right for walls that reflect most of the sound, too simple for an open window.
 *  Weyl's law for the box: $$N(f)=\frac{4\pi V}{3}\Big(\frac fc\Big)^3+\frac{\pi S}{4}\Big(\frac fc\Big)^2+\frac{L}{8}\frac fc$$ with $S$ the area of the surfaces and $L$ the length of the edges. */
'use strict';
const C = 343, OCTAVES = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
/** Absorption at 125, 250, 500, 1000, 2000, 4000 Hz: the list of the program (realgong/room_fit.cpp). */
const MATERIALS = { concrete: [.01, .01, .02, .02, .02, .03], plaster: [.02, .02, .03, .04, .04, .04], drywall: [.29, .10, .05, .04, .07, .09], wood: [.15, .11, .10, .07, .06, .07], carpet: [.02, .06, .14, .37, .60, .65], glass: [.35, .25, .18, .12, .07, .04], curtain: [.10, .30, .50, .65, .70, .65], furnished: [.20, .25, .30, .35, .35, .35] };
const absorption = b => { const z = 1 / Math.max(b, 1e-9); return 8 / (z * z) * (1 + z - 1 / (1 + z) - 2 * Math.log(1 + z)); }; // Paris, real admittance
const admittance = a => { let lo = 1e-7, hi = 0.63; for (let i = 0; i < 50; ++i) { const m = (lo + hi) / 2; absorption(m) < a ? lo = m : hi = m; } return (lo + hi) / 2; };
const between = (f, x, y) => { const u = Math.log2(f); if (u <= Math.log2(x[0])) return y[0]; for (let i = 1; i < x.length; ++i) { const b = Math.log2(x[i]); if (u <= b) { const a = Math.log2(x[i - 1]), t = (u - a) / (b - a); return y[i - 1] * (1 - t) + y[i] * t; } } return y.at(-1); };
const WALL = Object.fromEntries(Object.entries(MATERIALS).map(([name, a]) => [name, OCTAVES.map(f => admittance(Math.min(0.94, between(f, [125, 250, 500, 1000, 2000, 4000], a))))]));
const KINDS = ['axial', 'tangential', 'oblique'];
class Box {
  /** walls: admittance per octave for x = 0, x = end, y = 0, y = end, floor, ceiling */
  constructor(size, walls, c = C) { this.size = size, this.walls = walls, this.c = c, this.V = size[0] * size[1] * size[2], this.lists = new Map(); }
  get T() { const t = [250, 500, 1000, 2000].map(f => this.ringing(f)).sort((a, b) => a - b); return (t[1] + t[2]) / 2; }
  get melt() { return 2000 * Math.sqrt(this.T / this.V); } // M. Schroeder: from here on at least three modes overlap
  /** Time of ringing (60 dB) of many modes together, by Sabine. */
  ringing(f) { let A = 0; for (let w = 0; w < 6; ++w) { const i = w >> 1; A += this.V / this.size[i] * absorption(between(f, OCTAVES, this.walls[w])); } return 24 * Math.LN10 * this.V / (this.c * A); }
  /** Loss of the three directions at f [1/s]; a mode adds them up, twice where it has nodes. */
  losses(f) { return [0, 1, 2].map(i => this.c / 2 / this.size[i] * (between(f, OCTAVES, this.walls[2 * i]) + between(f, OCTAVES, this.walls[2 * i + 1]))); }
  delta(m, f = Math.max(20, m.hz)) { const b = this.losses(f); return m.n.reduce((s, n, i) => s + (n ? 2 : 1) * b[i], 0); }
  weyl(f) { const [a, b, c] = this.size, q = f / this.c; return 4 * Math.PI / 3 * this.V * q ** 3 + Math.PI / 2 * (a * b + b * c + c * a) * q ** 2 + (a + b + c) / 2 * q; }
  /** All modes up to top, by frequency. kind: 0 axial, 1 tangential, 2 oblique. The mode without any node (0 Hz) is the first. */
  modes(top) {
    if (this.lists.has(top)) return this.lists.get(top);
    const k = 2 * top / this.c, [a, b, c] = this.size, list = [];
    for (let x = 0; x <= k * a; ++x) for (let y = 0; (x / a) ** 2 + (y / b) ** 2 <= k * k; ++y) for (let z = 0; (x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2 <= k * k; ++z)
      list.push({ n: [x, y, z], hz: this.c / 2 * Math.hypot(x / a, y / b, z / c), e: [x ? 2 : 1, y ? 2 : 1, z ? 2 : 1], kind: !!x + !!y + !!z - 1 });
    return list.sort((p, q) => p.hz - q.hz), this.lists.set(top, list), list;
  }
  psi(m, p) { return Math.cos(m.n[0] * Math.PI * p[0] / this.size[0]) * Math.cos(m.n[1] * Math.PI * p[1] / this.size[1]) * Math.cos(m.n[2] * Math.PI * p[2] / this.size[2]); }
  /** Level [dB] at p for every frequency of f, against the same source in free air at 1 m. */
  levels(s, p, f, top = 3 * Math.max(...f)) {
    const list = this.modes(top), N = list.length, w = new Float64Array(N), a = new Float64Array(N), E = new Float64Array(3 * N), k = 4 * Math.PI * this.c ** 2 / this.V;
    list.forEach((m, i) => { w[i] = (2 * Math.PI * m.hz) ** 2, a[i] = m.e[0] * m.e[1] * m.e[2] * this.psi(m, s) * this.psi(m, p), E.set(m.e, 3 * i); });
    return f.map(hz => {
      const o = 2 * Math.PI * hz, [x, y, z] = this.losses(hz).map(v => 2 * o * v); let u = 0, v = 0;
      for (let i = 0, j = 0; i < N; ++i, j += 3) { const re = w[i] - o * o, im = E[j] * x + E[j + 1] * y + E[j + 2] * z, q = a[i] / (re * re + im * im); u += q * re, v -= q * im; }
      return 20 * Math.log10(k * Math.hypot(u, v) + 1e-9);
    });
  }
  /** Pressure on the plane x_axis = at, nx x ny points over the other two directions: real and imaginary part, for one frequency. Summed along the axis, then along one, then along the other: exact, only
   *  cheaper. only: a single mode, as it stands (its largest value is 1). */
  face(axis, at, s, hz, nx, ny, { top = Math.max(1000, 3 * hz), only = null } = {}) {
    const [p, q] = [[1, 2], [0, 2], [0, 1]][axis], o = 2 * Math.PI * hz, loss = this.losses(hz).map(v => 2 * o * v), k = 4 * Math.PI * this.c ** 2 / this.V, list = only ? [only] : this.modes(top);
    const X = (only ? only.n[p] : Math.floor(2 * top / this.c * this.size[p])) + 1, Y = (only ? only.n[q] : Math.floor(2 * top / this.c * this.size[q])) + 1, R = new Float64Array(X * Y), I = new Float64Array(X * Y);
    for (const m of list) {
      const cut = Math.cos(m.n[axis] * Math.PI * at / this.size[axis]), i = m.n[p] * Y + m.n[q];
      if (only) { R[i] = cut; continue; }
      const re = (2 * Math.PI * m.hz) ** 2 - o * o, im = m.e[0] * loss[0] + m.e[1] * loss[1] + m.e[2] * loss[2], a = k * m.e[0] * m.e[1] * m.e[2] * this.psi(m, s) * cut / (re * re + im * im);
      R[i] += a * re, I[i] -= a * im;
    }
    const cy = new Float64Array(Y * ny), Re = new Float32Array(nx * ny), Im = new Float32Array(nx * ny), r = new Float64Array(Y), t = new Float64Array(Y);
    for (let j = 0; j < ny; ++j) for (let y = 0; y < Y; ++y) cy[j * Y + y] = Math.cos(y * Math.PI * (j + 0.5) / ny);
    for (let i = 0; i < nx; ++i) {
      r.fill(0), t.fill(0);
      for (let x = 0; x < X; ++x) { const cx = Math.cos(x * Math.PI * (i + 0.5) / nx); for (let y = 0; y < Y; ++y) r[y] += cx * R[x * Y + y], t[y] += cx * I[x * Y + y]; }
      for (let j = 0; j < ny; ++j) { let u = 0, v = 0; for (let y = 0, e = j * Y; y < Y; ++y) u += r[y] * cy[e + y], v += t[y] * cy[e + y]; Re[j * nx + i] = u, Im[j * nx + i] = v; }
    }
    return { Re, Im, nx, ny };
  }
  plan(s, z, hz, nx, ny, top) { return this.face(2, z, s, hz, nx, ny, top ? { top } : {}); }
  /** Counted modes and Weyl's law in thirds of an octave. */
  bands(first, last) {
    const list = this.modes(third(last)), n = (a, b) => list.filter(m => m.hz >= a && m.hz < b).length, out = [[0, third(first), n(0, third(first)), this.weyl(third(first))]];
    for (let i = first; i < last; ++i) out.push([third(i), third(i + 1), n(third(i), third(i + 1)), this.weyl(third(i + 1)) - this.weyl(third(i))]);
    return out;
  }
}
/** How uneven a curve of levels is: its standard deviation [dB]. */
const uneven = l => { const a = l.reduce((x, y) => x + y) / l.length; return Math.sqrt(l.reduce((x, y) => x + (y - a) ** 2, 0) / l.length); };
/** The place for the moving one with the most even level from 20 to 200 Hz: every place of a grid is tried, at least 0.5 m from the walls and 1 m from the other one. */
function even_place(box, fixed, height, steps = 24) {
  const f = Array.from({ length: 60 }, (_, i) => 20 * 10 ** (i / 59)), list = box.modes(400), N = list.length, A = new Float64Array(2 * f.length * N), [a, b] = box.size;
  f.forEach((hz, j) => { const o = 2 * Math.PI * hz, l = box.losses(hz).map(v => 2 * o * v); list.forEach((m, i) => { const re = (2 * Math.PI * m.hz) ** 2 - o * o, im = m.e[0] * l[0] + m.e[1] * l[1] + m.e[2] * l[2], q = m.e[0] * m.e[1] * m.e[2] * box.psi(m, fixed) / (re * re + im * im); A[2 * (j * N + i)] = q * re, A[2 * (j * N + i) + 1] = -q * im; }); });
  let best = null, tried = 0; const psi = new Float64Array(N);
  for (let i = 0; i <= steps; ++i) for (let k = 0; k <= steps; ++k) {
    const p = [0.5 + (a - 1) * i / steps, 0.5 + (b - 1) * k / steps, height];
    if (Math.hypot(p[0] - fixed[0], p[1] - fixed[1]) < 1) continue;
    list.forEach((m, n) => { psi[n] = box.psi(m, p); });
    const l = f.map((_, j) => { let x = 0, y = 0; for (let n = 0, e = 2 * j * N; n < N; ++n) x += A[e + 2 * n] * psi[n], y += A[e + 2 * n + 1] * psi[n]; return 10 * Math.log10(x * x + y * y + 1e-30); }), u = uneven(l);
    ++tried; if (!best || u < best.uneven) best = { at: p, uneven: u };
  }
  return best && Object.assign(best, { tried });
}
/** The room that the pages Designer and Modes share; kept in this browser only. */
const READY = { small: { size: [3.6, 2.8, 2.4], names: ['plaster', 'carpet', 'plaster'] }, studio: { size: [5.07, 3.97, 2.6], names: ['plaster', 'wood', 'plaster'] }, hall: { size: [14, 9, 5], names: ['plaster', 'wood', 'furnished'] } };
const shared = {
  fresh(name) { const q = READY[name]; return { size: [...q.size], names: [...q.names], found: false, gong: [0.4 * q.size[0], 0.3 * q.size[1], 1.3], ears: [0.65 * q.size[0], 0.65 * q.size[1], 1.2] }; },
  load() { try { const q = JSON.parse(localStorage.getItem('spectralgong-room')); if (q && q.size.length === 3 && q.names.every(n => n in MATERIALS) && [...q.size, ...q.gong, ...q.ears].every(Number.isFinite)) return q; } catch (e) { /* no memory: the usual room */ } return this.fresh('studio'); },
  save(q) { try { localStorage.setItem('spectralgong-room', JSON.stringify(q)); } catch (e) { /* a private window */ } },
  /** names: walls, floor, ceiling; found: the surfaces of the calibration */
  walls(q) { return q.found && typeof ROOM !== 'undefined' ? ROOM.beta : [0, 0, 0, 0, 1, 2].map(i => WALL[q.names[i]]); },
  box(q) { return new Box(q.size, this.walls(q), q.found && typeof ROOM !== 'undefined' ? ROOM.c : C); },
  calibrated() { return { size: [...ROOM.size], names: ['plaster', 'wood', 'plaster'], found: true, gong: [...ROOM.source], ears: [...ROOM.mics_found[1]] }; }
};
