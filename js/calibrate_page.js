/** @file calibrate_page.js
 *  Page "Calibrate": a finished run of the program, step by step. Everything drawn is its input or its result (data/calibration.js); the recordings were computed. Nothing is fitted in the browser. */
'use strict';
const canvas = $('#picture'), chart = $('#chart'), inside = q => Math.abs(q[3] / q[2] - 1) <= 0.01;
let step = 3, over = -1, spectrum = null;
const plan = (g, w, h, found) => {
  const size = found ? FIT.size : FIT.tape, mics = found ? FIT.mics_found : FIT.mics, per = Math.min((w - 120) / FIT.size[0], (h - 110) / FIT.size[1]), x = (w - per * size[0]) / 2 + 12, y = (h - per * size[1]) / 2, X = m => x + m * per, Y = m => y + (size[1] - m) * per;
  g.fillStyle = '#080708', g.fillRect(x, y, per * size[0], per * size[1]), g.strokeStyle = INK.label, g.lineWidth = 2, g.strokeRect(x, y, per * size[0], per * size[1]);
  const s = metre(per); for (let m = 0; m <= size[0]; m += s) g.fillStyle = INK.quiet, g.fillRect(X(m), Y(0) + 3, 1, 6), write(g, number(m, s < 1 ? 1 : 0) + (m + s > size[0] ? ' m' : ''), X(m), Y(0) + 18, { align: 'center', size: 12.5 });
  for (let m = 0; m <= size[1]; m += s) g.fillStyle = INK.quiet, g.fillRect(x - 9, Y(m), 6, 1), write(g, number(m, s < 1 ? 1 : 0), x - 13, Y(m), { align: 'right', size: 12.5 });
  const c = FIT.gong.centre_m, a = FIT.gong.diameter_m / 2; g.strokeStyle = INK.status, g.lineWidth = 5, g.lineCap = 'round', g.beginPath(), g.moveTo(X(c[0] - a), Y(c[1])), g.lineTo(X(c[0] + a), Y(c[1])), g.stroke(), write(g, `gong, ${number(c[2], 2)} m high`, X(c[0]), Y(c[1]) + 20, { align: 'center', ink: INK.text });
  mics.forEach((m, k) => { g.beginPath(), g.arc(X(m[0]), Y(m[1]), 7, 0, 7), g.fillStyle = INK.mean, g.fill(), write(g, `microphone ${k + 1}, ${number(m[2], 2)} m high`, X(m[0]) + (m[0] > 0.6 * size[0] ? -14 : 14), Y(m[1]), { align: m[0] > 0.6 * size[0] ? 'right' : 'left', ink: INK.text }); });
};
const lines = (g, w, h, pick) => { // one or both spectra
  const x0 = 60, x1 = w - 24, y0 = 62, y1 = h - 44, X = f => x0 + (x1 - x0) * Math.log(f / FIT.from_hz) / Math.log(FIT.to_hz / FIT.from_hz), Y = v => y0 + (y1 - y0) * Math.min(80, -v) / 80;
  for (let v = 0; v >= -80; v -= 20) g.fillStyle = '#FFFFFF1A', g.fillRect(x0, Y(v), x1 - x0, 1), write(g, number(v) + (v ? '' : ' dB'), x0 - 8, Y(v), { align: 'right', size: 12.5 });
  for (const f of [50, 100, 200, 500, 1000, 2000]) g.fillStyle = '#FFFFFF1A', g.fillRect(X(f), y0, 1, y1 - y0), write(g, f < 1000 ? f + ' Hz' : f / 1000 + ' kHz', X(f), y1 + 17, { align: 'center', size: 12.5 });
  const n = FIT.wet.length, F = i => FIT.from_hz * (FIT.to_hz / FIT.from_hz) ** ((i + 0.5) / n);
  for (const [name, ink, v] of [['in the room', INK.mean, FIT.wet], ['room taken away', INK.curve, FIT.dry]].filter((_, k) => pick.includes(k))) g.strokeStyle = ink, g.lineWidth = 1.5, g.lineJoin = 'round', g.beginPath(), v.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(F(i)), Y(q))), g.stroke();
  let x = x0; for (const [name, ink] of [['in the room', INK.mean], ['room taken away', INK.curve]].filter((_, k) => pick.includes(k))) g.fillStyle = ink, g.fillRect(x, 40, 18, 2), write(g, name, x + 25, 41, { ink: INK.label }), x += 25 + g.measureText(name).width + 24;
  spectrum = { x0, x1, F: px => FIT.from_hz * (FIT.to_hz / FIT.from_hz) ** ((px - x0) / (x1 - x0)), n };
};
const section = (g, w, h) => { // half of the wall is computed; the other half is its mirror image, the gong is round
  const p = FIT.profile, a = p.at(-1)[0], low = Math.min(...p.map(q => q[1])), per = Math.min((w - 130) / (2 * a), (h * 0.36) / -low), x = w / 2 + 12, y = 62, T = Math.max(1, 6 / (per * 0.0016)), X = r => x + r * per, Y = z => y - z * per;
  const edge = (q, k, sign, side) => { const n = p[Math.min(p.length - 1, k + 1)], m = p[Math.max(0, k - 1)], d = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1, t = q[2] / 2 * T * side; return [X(sign * (q[0] - (n[1] - m[1]) / d * t)), Y(q[1] + (n[0] - m[0]) / d * t)]; };
  for (const sign of [1, -1]) { g.beginPath(); p.forEach((q, k) => g[k ? 'lineTo' : 'moveTo'](...edge(q, k, sign, 1))); for (let k = p.length - 1; k >= 0; --k) g.lineTo(...edge(p[k], k, sign, -1)); g.closePath(), g.fillStyle = INK.curve, g.fill(); }
  const s = metre(per), b = Y(low) + 34; for (let m = 0; m <= a + 1e-9; m += s) for (const k of m ? [1, -1] : [1]) g.fillStyle = INK.quiet, g.fillRect(X(k * m), b, 1, 6), write(g, number(m, s < 0.1 ? 2 : 1) + (m + s > a && k > 0 ? ' m' : ''), X(k * m), b + 17, { align: 'center', size: 12.5 });
  for (let m = 0; m <= -low + 1e-9; m += 0.05) g.fillStyle = INK.quiet, g.fillRect(X(-a) - 16, Y(-m), 6, 1), write(g, number(m, 2), X(-a) - 21, Y(-m), { align: 'right', size: 12.5 });
  write(g, w > 620 ? `Cross-section. The wall is drawn ${number(T)} times as thick as it is, or you could not see it.` : `Cross-section, wall ${number(T)} times as thick`, X(-a), 24);
  const t0 = b + 74, t1 = h - 26, most = 2.5, H = v => t1 - (t1 - t0) * v / most; // the wall over the same scale, with what the fit leaves open
  if (t1 - t0 < 70) return;
  write(g, w > 620 ? 'Thickness of the wall in mm; the line through a point shows how uncertain it is' : 'Thickness in mm', X(-a), t0 - 18);
  for (const v of [0, 1, 2]) g.fillStyle = v ? '#FFFFFF1A' : INK.quiet, g.fillRect(X(-a), H(v), 2 * a * per, 1), write(g, String(v), X(-a) - 21, H(v), { align: 'right', size: 12.5 });
  for (const [r, v, d] of FIT.wall) for (const k of [-1, 1]) g.fillStyle = INK.curve, g.fillRect(X(k * r) - 1, H(v + d), 2, Math.max(1, H(v - d) - H(v + d))), g.beginPath(), g.arc(X(k * r), H(v), 4.5, 0, 7), g.fill();
};
const again = sharp(canvas, (g, w, h) => {
  spectrum = null;
  if (step === 0) plan(g, w, h, false); else if (step === 1) lines(g, w, h, [0]); else if (step === 2) lines(g, w, h, [0, 1]); else section(g, w, h);
});
canvas.addEventListener('pointermove', e => {
  if (!spectrum || e.offsetX < spectrum.x0 || e.offsetX > spectrum.x1) return tip(e, '');
  const i = Math.min(spectrum.n - 1, Math.floor((e.offsetX - spectrum.x0) / (spectrum.x1 - spectrum.x0) * spectrum.n)); tip(e, `${hertz(spectrum.F(e.offsetX))}\nin the room ${number(FIT.wet[i], 1)} dB${step === 2 ? `\nroom taken away ${number(FIT.dry[i], 1)} dB` : ''}`);
});
canvas.addEventListener('pointerleave', e => tip(e, ''));

let dots = [];
const draw_chart = sharp(chart, (g, w, h) => {
  const x0 = 62, x1 = w - 16, mid = (h - 2) / 2 + 2, tall = (h - 76) / 3.4, lo = 70, hi = 3000, X = f => x0 + (x1 - x0) * Math.log(f / lo) / Math.log(hi / lo);
  write(g, 'Found gong against the recording', x0, 11, { ink: INK.text, weight: 600 });
  if (w > 820) write(g, `Every point is one of ${FIT.pairs.length} frequencies. Rings lie outside the limit of 1 %.`, x0 + 222, 11);
  g.fillStyle = INK.band, g.fillRect(x0, mid - tall, x1 - x0, 2 * tall);
  for (const k of [1, 0, -1]) g.fillStyle = k ? '#FFFFFF1A' : INK.quiet, g.fillRect(x0, mid - k * tall, x1 - x0, 1), write(g, k ? `${k > 0 ? '+' : '\u2212'}1 %` : 'same', x0 - 8, mid - k * tall, { align: 'right', size: 12.5 });
  for (const f of [100, 200, 500, 1000, 2000]) g.fillStyle = '#FFFFFF1A', g.fillRect(X(f), mid - 1.6 * tall, 1, 3.2 * tall), write(g, f < 1000 ? f + ' Hz' : f / 1000 + ' kHz', X(f), h - 12, { align: 'center', size: 12.5 });
  dots = FIT.pairs.map(q => [X(q[2]), mid - tall * Math.max(-1.6, Math.min(1.6, 100 * (q[3] / q[2] - 1))), q]);
  dots.forEach(([x, y, q], i) => { const r = i === over ? 6.5 : 4; g.beginPath(), g.arc(x, y, r + 1.5, 0, 7), g.fillStyle = inside(q) ? INK.band : INK.strip, g.fill(), g.beginPath(), g.arc(x, y, inside(q) ? r : r + 0.5, 0, 7); if (inside(q)) g.fillStyle = INK.curve, g.fill(); else g.strokeStyle = INK.text, g.lineWidth = 1.8, g.stroke(); });
});
chart.addEventListener('pointermove', e => {
  let b = -1, d = 24; dots.forEach((q, i) => { const k = Math.hypot(q[0] - e.offsetX, q[1] - e.offsetY); if (k < d) d = k, b = i; });
  over = b, draw_chart(); if (b < 0) return tip(e, ''); const q = dots[b][2], c = 100 * (q[3] / q[2] - 1);
  tip(e, `heard ${hertz(q[2])}\nfound gong ${hertz(q[3])}, ${c < 0 ? '' : '+'}${number(c, 2)} %\n${q[0]} nodal lines, number ${q[1] + 1} of its kind`);
});
chart.addEventListener('pointerleave', e => { over = -1, tip(e, ''), draw_chart(); });

const good = FIT.pairs.filter(inside).length, thick = FIT.blocks.map(b => 1000 * b[2]);
const put = (id, s) => { $(id).textContent = s; };
put('#tape', `${FIT.tape.map(v => number(v, 2)).join(' x ')} m`), put('#T', `${number(FIT.T, 2)} s`), put('#melt', hertz(FIT.melt)), put('#within', `${good} of ${FIT.pairs.length}`), put('#kept', `${number(100 * FIT.withheld[1], 2)} %`), put('#n-kept', FIT.withheld[0]);
put('#wall', `${number(Math.min(...thick), 2)} to ${number(Math.max(...thick), 2)} mm`), put('#kg', `${number(FIT.kg, 2)} kg`), put('#scale', `${number(FIT.gong.mass_kg, 2)} kg`), put('#Q', FIT.Q);
const info = document.querySelectorAll('[data-info]'), pick = k => { step = k, info.forEach((n, i) => { n.hidden = i !== k; }), again(); };
if (/^#[1-4]$/.test(location.hash)) step = location.hash[1] - 1; // calibrate.html#2 opens the second step
choice(document.querySelectorAll('.steps button'), step, pick), pick(step);
const rows = $('#pairs'); for (const q of FIT.pairs) { const r = rows.insertRow(); for (const s of [`${q[0]}, ${q[1]}`, number(q[2], 1), number(q[3], 1), number(100 * (q[3] / q[2] - 1), 2)]) r.insertCell().textContent = s; }
for (const a of document.querySelectorAll('audio')) a.addEventListener('play', () => document.querySelectorAll('audio').forEach(b => b !== a && b.pause()));
