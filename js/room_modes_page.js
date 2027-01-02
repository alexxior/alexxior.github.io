/** @file room_modes_page.js
 *  Page "Modes" of the room: the room in three dimensions with the pressure on the floor, the two walls behind and a movable cut (every point computed by room.js), and all modes over the frequency.
 *  Height of a stem: what the mode alone gives at the ears when the gong sounds exactly at its frequency, $$20\lg\frac{4\pi c^2}{V}\frac{|\prod_i\varepsilon_i\,\psi_n(r_0)\psi_n(r)|}{2\,\delta_n\,\omega_n}.$$ */
'use strict';
const room = shared.load(), box = shared.box(room), HIGH = third(-5), axis = new Axis(box.bands(-15, -5), HIGH), list = box.modes(HIGH).slice(1), PAINT = [INK.curve, INK.mean, INK.coupled], BETWEEN = ['two walls', 'four walls', 'all six'];
const S = { k: 0, all: 0, cut: 0, at: 0.5, turn: -0.62, tilt: 0.5, pace: 0.5 }, canvas = $('#box'), chart = $('#chart'), name = m => m.n.join(',');
for (const m of list) m.loss = box.delta(m), m.T = 3 * Math.LN10 / m.loss, m.a = box.psi(m, room.gong), m.b = box.psi(m, room.ears), m.dB = 20 * Math.log10(4 * Math.PI * box.c ** 2 / box.V * m.e[0] * m.e[1] * m.e[2] * Math.abs(m.a * m.b) / (2 * m.loss * 2 * Math.PI * m.hz) + 1e-9);
const PAIR = new Uint32Array(1025); { const k = new Uint8ClampedArray(PAIR.buffer); for (let i = 0; i <= 1024; ++i) tint(i / 512 - 1, INK.air, INK.over, INK.under, k, 4 * i); } // 1025 steps from low to high, finer than the colours of the screen
let faces = new Map(), phase = 0;
const asked = location.hash.slice(1); if (asked) S.k = Math.max(0, list.findIndex(m => name(m) === asked));

function chosen(k = S.k) {
  S.k = (k + list.length) % list.length, faces.clear();
  const m = list[S.k], part = v => `${number(100 * Math.abs(v))} %`, all = `${number(box.levels(room.gong, room.ears, [m.hz])[0], 1)} dB`;
  $('#title').textContent = `Mode ${name(m)}, ${hertz(m.hz)}`, $('#numbers').textContent = m.n.join(', '), $('#kind').textContent = `${BETWEEN[m.kind]} (${KINDS[m.kind]})`, $('#ring').textContent = `${number(m.T, 2)} s`, $('#level').textContent = `${m.dB < -60 ? 'nothing' : number(m.dB, 1) + ' dB'}; all: ${all}`;
  $('#gong').textContent = part(m.a), $('#ears').textContent = part(m.b);
  advise();
  document.querySelectorAll('#list tr').forEach((r, i) => { r.className = i === S.k ? 'on' : ''; });
  again(), draw_chart();
}
function advise(played = false) {
  const m = list[S.k]; $('#advice').textContent = (Math.abs(m.a) < 0.15 ? 'The gong hangs in a quiet place of this mode and hardly wakes it.' : Math.abs(m.b) < 0.15 ? 'Your ears are in a quiet place of this mode.' : m.dB > 12 ? 'This mode booms at your place.' : 'You hear this mode a little.') + (played || touch ? weak(m.hz) : '');
}
/** What the walls show: [name, axis that stands still, its place, origin, first direction, second direction] in metres. */
function sides() {
  const [a, b, c] = box.size, back = Math.sin(S.turn) < 0 ? 0 : a, far = Math.cos(S.turn) < 0 ? 0 : b, out = [['floor', 2, 0], ['x', 0, back], ['y', 1, far]];
  if (S.cut) { const k = [0, 2, 1, 0][S.cut]; out.push(['cut', k, S.at * box.size[k]]); }
  return out.map(([id, k, at]) => { const [p, q] = [[1, 2], [0, 2], [0, 1]][k], o = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0]; o[k] = at, u[p] = box.size[p], v[q] = box.size[q]; return { id, k, at, o, u, v, w: box.size[p], h: box.size[q] }; });
}
/** Seen from above at the angle "tilt", without perspective: lengths along one direction can be compared. */
const view = (w, h) => {
  const s = Math.sin(S.turn), c = Math.cos(S.turn), t = Math.sin(S.tilt), r = Math.cos(S.tilt), [a, b, d] = box.size, flat = ([x, y, z]) => [(x - a / 2) * c - (y - b / 2) * s, -((x - a / 2) * s + (y - b / 2) * c) * t - (z - d / 2) * r];
  const e = [0, 1, 2, 3, 4, 5, 6, 7].map(i => flat([i & 1 ? a : 0, i & 2 ? b : 0, i & 4 ? d : 0])), X = e.map(p => p[0]), Y = e.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  const per = Math.min((w - 90) / (x1 - x0), (h - 124) / (y1 - y0));
  return Object.assign(p => { const q = flat(p); return [w / 2 + (q[0] - (x0 + x1) / 2) * per, h / 2 + 16 + (q[1] - (y0 + y1) / 2) * per]; }, { per });
};
function texture(f, per) {
  const m = list[S.k], n = Math.min(110, per), nx = Math.max(8, Math.min(560, Math.round(f.w * n))), ny = Math.max(8, Math.min(560, Math.round(f.h * n))), key = `${f.id} ${f.at} ${nx} ${ny} ${S.all}`;
  if (faces.has(f.id) && faces.get(f.id).key === key) return faces.get(f.id);
  const q = box.face(f.k, f.at, room.gong, m.hz, nx, ny, S.all ? { top: 1000 } : { only: m }), map = Object.assign(document.createElement('canvas'), { width: nx, height: ny }), c = map.getContext('2d');
  const im = c.createImageData(nx, ny);
  return faces.set(f.id, Object.assign(q, { key, map, c, im, to: new Uint32Array(im.data.buffer) })), faces.get(f.id);
}
const again = sharp(canvas, (g, w, h) => {
  const P = view(w, h), list3 = sides().map(f => [f, texture(f, P.per * (devicePixelRatio || 1))]), a = Math.cos(phase), b = Math.sin(phase);
  const most = S.all ? Math.max(...list3.slice(0, 3).map(([, t]) => { if (!t.most) { const s = Float32Array.from(t.Re, (v, i) => Math.hypot(v, t.Im[i])).sort(); t.most = s[Math.floor(0.99 * s.length)]; } return t.most; })) : 1;
  for (const [f, t] of list3) {
    const re = 512 * a / most, im = -512 * b / most, { Re, Im, to } = t;
    for (let i = 0; i < to.length; ++i) { const v = 512.5 + Re[i] * re + Im[i] * im; to[i] = PAIR[v < 0 ? 0 : v > 1024 ? 1024 : v | 0]; }
    t.c.putImageData(t.im, 0, 0);
    const O = P(f.o), U = P(f.o.map((v, i) => v + f.u[i])), V = P(f.o.map((v, i) => v + f.v[i]));
    g.save(), g.transform((U[0] - O[0]) / t.nx, (U[1] - O[1]) / t.nx, (V[0] - O[0]) / t.ny, (V[1] - O[1]) / t.ny, O[0], O[1]), g.imageSmoothingEnabled = false, g.drawImage(t.map, 0, 0), g.restore();
    g.strokeStyle = f.id === 'cut' ? INK.status : INK.faint, g.lineWidth = 1.5, g.beginPath(), g.moveTo(...O), g.lineTo(...U), g.lineTo(U[0] + V[0] - O[0], U[1] + V[1] - O[1]), g.lineTo(...V), g.closePath(), g.stroke();
  }
  const [A, B, D] = box.size, px = Math.sin(S.turn) < 0 ? A : 0, py = Math.cos(S.turn) < 0 ? B : 0; // the two open sides
  const line = (p, q, ink, wide = 1) => { g.strokeStyle = ink, g.lineWidth = wide, g.beginPath(), g.moveTo(...P(p)), g.lineTo(...P(q)), g.stroke(); };
  const rule = (k, at) => { const step = metre(P.per * (k === 2 ? Math.cos(S.tilt) : 0.8)), out = P(at(0)), mid = P([A / 2, B / 2, k === 2 ? D / 2 : 0]), side = out[0] < mid[0] ? -1 : 1;
    for (let m = 0; m <= box.size[k] + 1e-6; m += step) { const p = P(at(m)), x = k === 2 ? side : Math.sign(p[0] - mid[0]) || 1, dx = k === 2 ? side * 7 : 4 * x, dy = k === 2 ? 0 : 6; g.strokeStyle = INK.quiet, g.lineWidth = 1, g.beginPath(), g.moveTo(...p), g.lineTo(p[0] + dx, p[1] + dy), g.stroke(), k === 1 && Math.abs(m - py) < step / 2 || write(g, number(m, step < 1 ? 1 : 0) + (m + step > box.size[k] + 1e-6 ? ' m' : ''), p[0] + 2.4 * dx, p[1] + (k === 2 ? 0 : 16), { size: 12.5, align: k === 2 ? (side < 0 ? 'right' : 'left') : 'center' }); } };
  rule(0, m => [m, py, 0]), rule(1, m => [px, m, 0]);
  const corner = P([px, B - py, 0])[0] < P([A - px, py, 0])[0] ? [px, B - py] : [A - px, py]; rule(2, m => [...corner, m]);
  for (const [s, p, ink] of [['gong', room.gong, INK.status], ['your ears', room.ears, INK.text]]) {
    line([p[0], p[1], 0], p, ink, 1.5); const q = P(p), o = P([p[0], p[1], 0]);
    g.beginPath(), g.arc(...q, 8, 0, 7), g.fillStyle = INK.panel, g.fill(), g.beginPath(), g.arc(...q, 6, 0, 7), g.fillStyle = ink, g.fill(), g.beginPath(), g.ellipse(...o, 5, 5 * Math.sin(S.tilt), 0, 0, 7), g.strokeStyle = ink, g.stroke();
    write(g, s, q[0], q[1] - 19, { align: 'center', ink: INK.text, weight: 600, back: '#0D0E11B8' });
  }
  const y = w < 760 ? 58 : 24, x = write(g, 'low', 16, y, { size: 12.5 }) + 8;
  for (let i = 0; i < 120; ++i) { const k = [0, 0, 0]; tint(i / 60 - 1, INK.air, INK.over, INK.under, k, 0), g.fillStyle = `rgb(${k.slice(0, 3).map(Math.round)})`, g.fillRect(x + i, y - 5, 1.6, 10); }
  const x1 = write(g, 'high pressure', x + 128, y, { size: 12.5 });
  if (w > 760) write(g, S.all ? `full colour: ${number(20 * Math.log10(most))} dB` : 'dark: it stays quiet there', x1 + 18, y, { size: 12.5 });
  if (touch && weak(list[S.k].hz)) write(g, `${hertz(list[S.k].hz)} needs headphones, a phone is too small for it`, 16, h - 14, { ink: INK.status });
  else if (w > 460) write(g, 'Drag to turn the room', 16, h - 14, { size: 12.5 });
});

const plot = { x: 48, y0: 30 };
const draw_chart = sharp(chart, (g, w, h) => {
  axis.place(plot.x, w - plot.x - 6), plot.y1 = h - 66;
  const lo = -30, hi = Math.max(20, Math.ceil(Math.max(...list.map(m => m.dB)) / 10) * 10), Y = v => plot.y1 - (plot.y1 - plot.y0) * (Math.max(lo, v) - lo) / (hi - lo);
  plot.Y = Y, axis.ground(g, plot.y0, plot.y1);
  let x = write(g, w > 560 ? 'Each mode at your ears' : 'At your ears', plot.x, 11, { ink: INK.text, weight: 600 }) + 16;
  KINDS.forEach((s, k) => { g.fillStyle = PAINT[k], g.fillRect(x, 10, 14, 3), x = write(g, w > 560 ? `${s}, between ${BETWEEN[k]}` : s, x + 20, 11) + 16; });
  if (w > 1050) write(g, 'dB against the same gong in free air at 1 m', x, 11);
  for (let v = lo; v <= hi; v += 10) g.fillStyle = '#FFFFFF1A', g.fillRect(plot.x, Y(v), axis.w, 1), v % 20 || write(g, number(v), plot.x - 6, Y(v), { align: 'right', size: 12.5 });
  if (box.melt < HIGH) { const q = axis.at(box.melt); g.strokeStyle = INK.quiet, g.lineWidth = 1.5, g.setLineDash([6, 4]), g.beginPath(), g.moveTo(q, plot.y0), g.lineTo(q, plot.y1), g.stroke(), g.setLineDash([]), write(g, `modes melt together, ${hertz(box.melt)}`, q > w - 210 ? q - 8 : q + 8, plot.y0 + 10, { align: q > w - 210 ? 'right' : 'left', size: 12.5, back: '#131418D0' }); }
  list.forEach((m, k) => { const q = axis.at(m.hz), on = k === S.k; g.fillStyle = PAINT[m.kind], g.fillRect(q - (on ? 1.5 : 0.8), Y(m.dB), on ? 3 : 1.6, plot.y1 - Y(m.dB) + 1), g.beginPath(), g.arc(q, Y(m.dB), on ? 5 : 2.8, 0, 7), g.fill(); if (on) g.strokeStyle = INK.text, g.lineWidth = 1.5, g.beginPath(), g.arc(q, Y(m.dB), 7.5, 0, 7), g.stroke(); });
  axis.rows(g, h - 46);
});
const near = e => { const r = chart.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return list.reduce((a, m, k) => { const d = Math.hypot(axis.at(m.hz) - x, 0.25 * (plot.Y(m.dB) - y)); return d < a[0] ? [d, k] : a; }, [14, -1])[1]; };
chart.addEventListener('pointermove', e => { const m = list[near(e)]; tip(e, m && `mode ${name(m)}, ${KINDS[m.kind]}\n${hertz(m.hz)}, rings for ${number(m.T, 2)} s\n${m.dB < -60 ? 'nothing' : number(m.dB, 1) + ' dB'} at your ears`); });
chart.addEventListener('pointerleave', e => tip(e, '')), chart.addEventListener('click', e => { const k = near(e); if (k >= 0) chosen(k); });

let drag = null;
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, S.turn, S.tilt], canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (drag) S.turn = drag[2] - (e.clientX - drag[0]) / 220, S.tilt = Math.max(0.2, Math.min(1.35, drag[3] + (e.clientY - drag[1]) / 260)), again(); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]; if (k) e.preventDefault(), S.turn += k[0], S.tilt = Math.max(0.2, Math.min(1.35, S.tilt + k[1])), again(); });
$('#prev').addEventListener('click', () => chosen(S.k - 1)), $('#next').addEventListener('click', () => chosen(S.k + 1));
/** One mode alone: it dies away as it does in the room. */
function alone(m, rate) {
  const n = Math.ceil(rate * Math.min(8, 1.2 * m.T)), y = new Float32Array(n); for (let t = 0; t < n; ++t) y[t] = Math.exp(-m.loss * t / rate) * Math.sin(2 * Math.PI * m.hz * t / rate);
  return y;
}
/** The gong sounds at the frequency of the mode for a while and stops; this arrives at the ears through all modes: $\ddot p_n+2\delta_n\dot p_n+\omega_n^2p_n=a_n\sin\Omega t$, $p_n(0)=\dot p_n(0)=0$, so
 *  $$p(t)=\mathrm{Im}\,Qe^{i\Omega t}-F(t),\quad q_n=\frac{a_n}{\omega_n^2-\Omega^2+2i\delta_n\Omega},\ Q=\sum q_n,\ F=\sum e^{-\delta_nt}\Big(\mathrm{Im}\,q_n\cos\nu_nt+\frac{\Omega\,\mathrm{Re}\,q_n+\delta_n\mathrm{Im}\,q_n}{\nu_n}\sin\nu_nt\Big),$$
 *  and after a whole number of periods $T$ only $-F(t)+F(t-T)$ is left. F takes its 600 strongest modes; the steady pressure of the mode without a node stays, its slow drift is no sound. */
function driven(m, rate) {
  const O = 2 * Math.PI * m.hz, free = []; let re = 0, im = 0, long = 0.3;
  for (const k of box.modes(3 * m.hz)) {
    const w = 2 * Math.PI * k.hz, d = box.delta(k), a = k.e[0] * k.e[1] * k.e[2] * box.psi(k, room.gong) * box.psi(k, room.ears), x = w * w - O * O, y = 2 * d * O, p = a * x / (x * x + y * y), q = -a * y / (x * x + y * y); re += p, im += q;
    if (w > d) { const v = Math.sqrt(w * w - d * d), s = (O * p + d * q) / v; free.push({ d, v, c: q, s, big: Math.hypot(q, s) }); }
  }
  const Q = Math.hypot(re, im), on = Math.round(rate * Math.ceil(1.5 * m.hz) / m.hz); free.sort((a, b) => b.big - a.big), free.length = Math.min(free.length, 600);
  for (const f of free) f.end = Math.max(0, Math.log(f.big / Q * 1e3) / f.d), long = Math.max(long, f.end); // until it is 60 dB below the tone
  const n = Math.ceil(rate * Math.min(5, long)), F = new Float64Array(n), y = new Float32Array(on + n);
  for (const f of free) { const q = Math.exp(-f.d / rate), a = 2 * q * Math.cos(f.v / rate), b = q * q, end = Math.min(n, Math.ceil(rate * f.end)); let u = f.c, v = (f.c * Math.cos(f.v / rate) - f.s * Math.sin(f.v / rate)) / q; for (let t = 0; t < end; ++t) { F[t] += u; const w = a * u - b * v; v = u, u = w; } }
  for (let t = 0; t < y.length; ++t) y[t] = (t < on ? im * Math.cos(O * t / rate) + re * Math.sin(O * t / rate) : 0) - (t < n ? F[t] : 0) + (t >= on ? F[t - on] : 0);
  return y;
}
let tone = null; const weak = hz => hz < (touch ? 200 : 80) ? touch ? ' Too low for the loudspeaker of a phone: use headphones.' : ' Small loudspeakers stay silent below 80 Hz: use headphones.' : '';
function hear() { // every tone is computed first and then played: no browser has to draw its curve
  const x = audio.open(); if (!x) return; const m = list[S.k], rate = 24000, y = (S.all ? driven : alone)(m, rate), n = y.length, edge = 0.004 * rate; let most = 0;
  for (let t = 0; t < n; ++t) y[t] *= Math.min(1, t / edge, (n - 1 - t) / (10 * edge)), most = Math.max(most, Math.abs(y[t])); // equally loud, whatever the level
  const sheet = x.createBuffer(1, n, rate), to = sheet.getChannelData(0), from = x.createBufferSource(), g = x.createGain(); for (let t = 0; t < n; ++t) to[t] = 0.7 * y[t] / (most || 1);
  if (tone) try { tone.g.gain.setTargetAtTime(0, x.currentTime, 0.005), tone.from.stop(x.currentTime + 0.05); } catch (e) { /* it was over */ }
  from.buffer = sheet, from.connect(g), g.connect(x.destination), from.start(), tone = { from, g }, advise(true);
}
document.querySelectorAll('[data-hear]').forEach(b => b.addEventListener('click', hear));
choice(document.querySelectorAll('[data-all]'), 0, k => { S.all = k, faces.clear(), again(); });
const place = slider($('#cut'), 'at', 'Cut at', 0, 1, 0.005, S.at, v => S.cut ? `${number(v * box.size[[0, 2, 1, 0][S.cut]], 2)} m` : 'no cut', v => { S.at = v, again(); });
choice(document.querySelectorAll('[data-cut]'), 0, k => { S.cut = k, place.set(S.at = k === 1 ? room.ears[2] / box.size[2] : 0.5), faces.delete('cut'), again(); });
slider($('#pace'), 'pace', 'Motion', 0, 2, 0.05, calm ? 0 : S.pace, v => v ? `${number(v, 2)} per s` : 'still', v => { S.pace = v; }); if (calm) S.pace = 0;
$('#size').textContent = box.size.map(v => number(v, 2)).join(' \u00d7 ') + ' m';
$('#list').append(...list.map((m, k) => { const r = document.createElement('tr'); r.append(...[name(m), number(m.hz, 1), number(m.T, 2), m.dB < -60 ? '\u2013' : number(m.dB, 1)].map(s => Object.assign(document.createElement('td'), { textContent: s }))), r.addEventListener('click', () => chosen(k)); return r; }));
chosen();
let last = 0;
const run = t => { requestAnimationFrame(run); if (t - last < 30) return; const d = Math.min(0.1, (t - last) / 1000); last = t; if (S.pace && !document.hidden) phase = (phase + 2 * Math.PI * S.pace * d) % (2 * Math.PI), again(); };
requestAnimationFrame(run);
