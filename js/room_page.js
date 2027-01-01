/** @file room_page.js
 *  Page "Room": a plan of the room drawn to scale with the sound of the gong at one frequency (every pixel computed by room.js), and the level at the ears over the frequency. */
'use strict';
const S = Object.assign(shared.load(), { f: 0, mode: 8, view: 0, pace: 0.5, tones: true });
const keep = () => shared.save({ size: S.size, names: S.names, found: S.found, gong: S.gong, ears: S.ears });
const LOW = 20, HIGH = third(-5), BANDS = [-15, -5]; // thirds from 31.5 Hz to 250 Hz with an open end below
let box, axis, field = null, curve, F, phase = 0, held = null, map = null;
const canvas = $('#plan'), chart = $('#chart'), strong = GONG.hz.map((hz, i) => ({ hz, i })).filter(q => q.hz > 25 && q.hz < HIGH);
const listed = () => box.modes(HIGH).slice(1);

function room() { // after every change of the box
  box = shared.box(S), axis = new Axis(box.bands(...BANDS), HIGH), S.mode = Math.max(1, Math.min(S.mode, listed().length));
  for (const p of [S.gong, S.ears]) for (const k of [0, 1, 2]) p[k] = Math.max(0.3, Math.min(S.size[k] - 0.3, p[k]));
  const n = box.modes(200).length;
  $('#count').textContent = `${n} (${number(box.weyl(200))})`, $('#melt').textContent = hertz(box.melt), $('#volume').textContent = `${number(box.V, 1)} m\u00b3`;
  $('#ring').textContent = [125, 500, 2000].map(f => number(box.ringing(f), 2)).join(', ') + ' s';
  moved();
}
function moved() { // after every change of a place
  F = Array.from({ length: 420 }, (_, i) => LOW * (HIGH / LOW) ** (i / 419)), curve = box.levels(S.gong, S.ears, F);
  const part = F.map((f, i) => [f, curve[i]]).filter(q => q[0] <= 200).map(q => q[1]);
  $('#uneven').textContent = `${number(uneven(part), 1)} dB`;
  keep(), tuned();
}
function tuned() { // after every change of the frequency
  const m = listed()[S.mode - 1], hz = S.f || m.hz;
  const q = listed().reduce((a, b) => Math.abs(b.hz - hz) < Math.abs(a.hz - hz) ? b : a);
  $('#chosen').textContent = hertz(hz), $('#nearest').textContent = `${hertz(q.hz)}  (${q.n.join(', ')})`, $('#level').textContent = `${number(box.levels(S.gong, S.ears, [hz], 3 * HIGH)[0], 1)} dB`;
  field = null, again(), draw_chart();
}
const frequency = () => S.f || listed()[S.mode - 1].hz;
const geometry = (w, h) => { const per = Math.min((w - 84) / S.size[0], (h - 122) / S.size[1]); return { per, x: (w - per * S.size[0]) / 2 + 14, y: 82 + (h - 122 - per * S.size[1]) / 2 }; };

const again = sharp(canvas, (g, w, h) => {
  const q = geometry(w, h), W = q.per * S.size[0], H = q.per * S.size[1];
  const nx = Math.round(Math.min(held ? 220 : 520, W)), ny = Math.max(2, Math.round(nx * S.size[1] / S.size[0]));
  if (!field || field.nx !== nx || field.ny !== ny) {
    field = box.plan(S.gong, S.ears[2], frequency(), nx, ny), map = Object.assign(document.createElement('canvas'), { width: nx, height: ny });
    const all = Float32Array.from(field.Re, (v, i) => Math.hypot(v, field.Im[i])).sort(); field.most = all[Math.floor(0.98 * all.length)];
  }
  const c = map.getContext('2d'), im = c.createImageData(nx, ny), a = Math.cos(phase), b = Math.sin(phase), dark = INK.air, gold = [0xFA, 0xB8, 0x61];
  for (let i = 0; i < nx * ny; ++i) {
    const to = 4 * ((ny - 1 - Math.floor(i / nx)) * nx + i % nx); // the first row of the field lies at the lower wall of the plan
    if (!S.view) tint((field.Re[i] * a - field.Im[i] * b) / field.most, INK.air, INK.over, INK.under, im.data, to);
    else tint(Math.max(0, 1 + 20 * Math.log10(Math.hypot(field.Re[i], field.Im[i]) / field.most + 1e-9) / 30), dark, gold, dark, im.data, to);
  }
  c.putImageData(im, 0, 0), g.imageSmoothingEnabled = false, g.drawImage(map, q.x, q.y, W, H);
  g.strokeStyle = INK.label, g.lineWidth = 2, g.strokeRect(q.x - 1, q.y - 1, W + 2, H + 2);
  const step = metre(q.per); g.fillStyle = INK.quiet;
  for (let m = 0; m <= S.size[0] + 1e-6; m += step) g.fillRect(q.x + m * q.per, q.y + H + 3, 1, 6), write(g, number(m, step < 1 ? 1 : 0) + (m + step > S.size[0] ? ' m' : ''), q.x + m * q.per, q.y + H + 18, { align: 'center', size: 12.5 });
  for (let m = 0; m <= S.size[1] + 1e-6; m += step) g.fillRect(q.x - 9, q.y + H - m * q.per, 6, 1), write(g, number(m, step < 1 ? 1 : 0), q.x - 13, q.y + H - m * q.per, { align: 'right', size: 12.5 });
  const G = [q.x + S.gong[0] * q.per, q.y + H - S.gong[1] * q.per], E = [q.x + S.ears[0] * q.per, q.y + H - S.ears[1] * q.per], t = Math.atan2(E[1] - G[1], E[0] - G[0]) + Math.PI / 2;
  g.lineCap = 'round', g.strokeStyle = INK.panel, g.lineWidth = 9;
  const line = r => { g.beginPath(), g.moveTo(G[0] - r * Math.cos(t), G[1] - r * Math.sin(t)), g.lineTo(G[0] + r * Math.cos(t), G[1] + r * Math.sin(t)), g.stroke(); }, r = Math.min(0.4, S.size[0] / 8) * q.per;
  line(r), g.strokeStyle = INK.status, g.lineWidth = 5, line(r);
  write(g, 'gong', G[0], G[1] + (G[1] > q.y + H - 40 ? -20 : 20), { align: 'center', ink: INK.text, weight: 600, back: '#0D0E11B8' });
  g.beginPath(), g.arc(E[0], E[1], 9, 0, 7), g.fillStyle = INK.panel, g.fill(), g.beginPath(), g.arc(E[0], E[1], 7, 0, 7), g.fillStyle = INK.text, g.fill();
  write(g, 'your ears', E[0], E[1] + (E[1] > q.y + H - 40 ? -20 : 20), { align: 'center', ink: INK.text, weight: 600, back: '#0D0E11B8' });
  // what the colours mean
  const wide = 120, y = q.y - 20, top = 20 * Math.log10(field.most), x = write(g, S.view ? number(top - 30) : 'low', q.x, y, { size: 12.5 }) + 8;
  for (let i = 0; i < wide; ++i) { const k = [0, 0, 0]; S.view ? tint(i / wide, dark, gold, dark, k, 0) : tint(2 * i / wide - 1, INK.air, INK.over, INK.under, k, 0); g.fillStyle = `rgb(${k.slice(0, 3).map(Math.round)})`, g.fillRect(x + i, y - 5, 1.6, 10); }
  const x1 = write(g, S.view ? `${number(top)} dB` : 'high', x + wide + 8, y, { size: 12.5 });
  write(g, S.view ? 'level at ear height' : W > 420 ? `pressure at ear height; full colour: ${number(top)} dB` : `${number(top)} dB`, x1 + 18, y, { size: 12.5 });
});

const plot = { x: 48, y0: 30, y1: 142 };
const draw_chart = sharp(chart, (g, w, h) => {
  axis.place(plot.x, w - plot.x - 6), plot.y1 = h - 66;
  const lo = Math.floor((Math.min(...curve) - 2) / 10) * 10, hi = Math.max(lo + 20, Math.ceil(Math.max(...curve) / 10) * 10), Y = v => plot.y1 - (plot.y1 - plot.y0) * (Math.max(lo, v) - lo) / (hi - lo);
  Object.assign(plot, { lo, hi, Y }), axis.ground(g, plot.y0, plot.y1);
  let key = write(g, 'Level at your ears', plot.x, 11, { ink: INK.text, weight: 600 }) + 16;
  if (w > 700) key = write(g, 'dB against the same gong in free air at 1 m. Click to choose a frequency.', key, 11) + 22;
  if (S.tones && w > 800) write(g, 'tones of the tam-tam', write(g, '\u25c6', key, 11, { ink: INK.coupled, size: 11 }) + 6, 11);
  for (let v = lo; v <= hi; v += 10) g.fillStyle = '#FFFFFF1A', g.fillRect(plot.x, Y(v), axis.w, 1), v % 20 && hi - lo > 40 || write(g, number(v), plot.x - 6, Y(v), { align: 'right', size: 12.5 });
  const ticks = listed(); g.fillStyle = INK.curve; for (const m of ticks) g.globalAlpha = 0.6, g.fillRect(axis.at(m.hz) - 0.5, plot.y1 - 7, 1.2, 7); g.globalAlpha = 1;
  if (S.tones) for (const q of strong) write(g, '\u25c6', axis.at(q.hz), plot.y0 + 1, { align: 'center', size: 11, ink: INK.coupled });
  if (box.melt < HIGH) { const x = axis.at(box.melt); g.strokeStyle = INK.quiet, g.lineWidth = 1.5, g.setLineDash([6, 4]), g.beginPath(), g.moveTo(x, plot.y0), g.lineTo(x, plot.y1), g.stroke(), g.setLineDash([]), write(g, `modes melt together, ${hertz(box.melt)}`, x > w - 210 ? x - 8 : x + 8, plot.y0 + 14, { align: x > w - 210 ? 'right' : 'left', size: 12.5, back: '#131418D0' }); }
  g.strokeStyle = INK.curve, g.lineWidth = 2, g.lineJoin = 'round', g.beginPath(), F.forEach((f, i) => g[i ? 'lineTo' : 'moveTo'](axis.at(f), Y(curve[i]))), g.stroke();
  const x = axis.at(frequency()); g.fillStyle = INK.text, g.fillRect(x - 0.5, plot.y0, 1, plot.y1 - plot.y0), g.beginPath(), g.arc(x, Y(box.levels(S.gong, S.ears, [frequency()], 3 * HIGH)[0]), 4.5, 0, 7), g.fill();
  if (plot.over) g.fillStyle = '#FFFFFF66', g.fillRect(plot.over - 0.5, plot.y0, 1, plot.y1 - plot.y0);
  axis.rows(g, h - 46);
});
chart.addEventListener('pointermove', e => {
  const x = e.offsetX; if (x < plot.x) return tip(e, ''), plot.over = 0, draw_chart();
  const f = Math.max(LOW, Math.min(HIGH, axis.hz(x))), m = listed().reduce((a, b) => Math.abs(axis.at(b.hz) - x) < Math.abs(axis.at(a.hz) - x) ? b : a), b = axis.band(f);
  plot.over = axis.at(f), draw_chart(), tip(e, `${number(box.levels(S.gong, S.ears, [f], 3 * HIGH)[0], 1)} dB at ${hertz(f)}\nnearest mode: ${hertz(m.hz)} (${m.n.join(', ')})\nthis band: ${b[2]} modes, Weyl ${number(b[3], 1)}`);
});
chart.addEventListener('pointerleave', e => { plot.over = 0, tip(e, ''), draw_chart(); });
chart.addEventListener('click', e => { if (e.offsetX < plot.x) return; const x = e.offsetX, near = listed().findIndex(m => Math.abs(axis.at(m.hz) - x) < 4); near >= 0 ? (S.mode = near + 1, S.f = 0) : S.f = Math.max(LOW, Math.min(HIGH, axis.hz(x))); tuned(); });

const spot = e => { const q = geometry(canvas.clientWidth, canvas.clientHeight); return [(e.offsetX - q.x) / q.per, S.size[1] - (e.offsetY - q.y) / q.per, q.per]; };
const nearest = e => { const [x, y, per] = spot(e), d = p => Math.hypot(p[0] - x, p[1] - y) * per, a = d(S.gong), b = d(S.ears); return Math.min(a, b) > 34 ? null : a < b ? S.gong : S.ears; };
const put = (p, x, y) => { p[0] = Math.max(0.3, Math.min(S.size[0] - 0.3, x)), p[1] = Math.max(0.3, Math.min(S.size[1] - 0.3, y)), moved(); };
canvas.addEventListener('pointerdown', e => { held = nearest(e); if (held) canvas.setPointerCapture(e.pointerId), tip(e, ''); });
canvas.addEventListener('pointermove', e => {
  if (held) { const [x, y] = spot(e); return put(held, x, y); }
  canvas.style.cursor = nearest(e) ? 'grab' : 'default';
  const [x, y] = spot(e), i = Math.floor(x / S.size[0] * (field ? field.nx : 1)), j = Math.floor(y / S.size[1] * (field ? field.ny : 1));
  tip(e, field && i >= 0 && j >= 0 && i < field.nx && j < field.ny ? `${number(20 * Math.log10(Math.hypot(field.Re[j * field.nx + i], field.Im[j * field.nx + i]) + 1e-9), 1)} dB\n${number(x, 2)} m, ${number(y, 2)} m` : '');
});
const drop = () => { if (held) held = null, field = null, again(); };
canvas.addEventListener('pointerup', drop), canvas.addEventListener('pointercancel', drop), canvas.addEventListener('pointerleave', e => tip(e, ''));
canvas.addEventListener('keydown', e => { const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (d) { const p = e.shiftKey ? S.gong : S.ears; e.preventDefault(), put(p, p[0] + d[0], p[1] + d[1]); } });

const m2 = v => `${number(v, 2)} m`, sizes = ['Length', 'Width', 'Height'].map((n, k) => slider($('#sizes'), 'size' + k, n, 2, [14, 10, 6][k], 0.01, S.size[k], m2, v => { S.size[k] = v, room(); }));
const high = [slider($('#heights'), 'hg', 'Gong', 0.3, 2.3, 0.05, S.gong[2], m2, v => { S.gong[2] = v, moved(); }), slider($('#heights'), 'he', 'Ears', 0.3, 2.3, 0.05, S.ears[2], m2, v => { S.ears[2] = v, moved(); })];
const lists = ['Walls', 'Floor', 'Ceiling'].map((name, k) => {
  const row = Object.assign(document.createElement('label'), { className: 'pick' }), list = document.createElement('select');
  for (const m of Object.keys(MATERIALS)) list.add(new Option(m, m));
  list.add(new Option('as measured', '')), list.options[list.length - 1].hidden = true;
  list.addEventListener('change', () => { S.names[k] = list.value, S.found = false, show_room(), room(); });
  return row.append(Object.assign(document.createElement('span'), { textContent: name }), list), $('#surfaces').append(row), list;
});
const show_room = () => { S.size.forEach((v, k) => sizes[k].set(v)), high[0].set(S.gong[2]), high[1].set(S.ears[2]), lists.forEach((l, k) => { l.value = S.found ? '' : S.names[k]; }); };
const take = q => { Object.assign(S, q, { f: 0, mode: 8 }), show_room(), room(); };
for (const b of document.querySelectorAll('[data-room]')) b.addEventListener('click', () => take(b.dataset.room === 'found' ? shared.calibrated() : shared.fresh(b.dataset.room)));
if (location.hash === '#found') Object.assign(S, shared.calibrated());
show_room();
const search = (p, other, name) => { $('#found').textContent = 'looking ...'; setTimeout(() => {
  const was = uneven(box.levels(other, p, Array.from({ length: 60 }, (_, i) => 20 * 10 ** (i / 59)), 400)), b = even_place(box, other, p[2]);
  if (!b) return $('#found').textContent = 'The room is too small for that.';
  if (b.uneven < was) put(p, b.at[0], b.at[1]);
  $('#found').textContent = b.uneven < was ? `Best of ${b.tried} places for ${name}: from ${number(was, 1)} to ${number(b.uneven, 1)} dB.` : `None of ${b.tried} places is better than this one.`;
}, 30); };
$('#best-ears').addEventListener('click', () => search(S.ears, S.gong, 'your ears')), $('#best-gong').addEventListener('click', () => search(S.gong, S.ears, 'the gong'));
const turn = d => { const hz = frequency(), l = listed(); S.mode = d > 0 ? (l.findIndex(m => m.hz > hz + 1e-6) + 1 || l.length) : Math.max(1, l.filter(m => m.hz < hz - 1e-6).length), S.f = 0, tuned(); };
$('#prev').addEventListener('click', () => turn(-1)), $('#next').addEventListener('click', () => turn(1));
choice(document.querySelectorAll('[data-view]'), 0, k => { S.view = k, again(); });
$('#tones').addEventListener('click', e => { S.tones = !S.tones, e.currentTarget.setAttribute('aria-pressed', S.tones), draw_chart(); });
slider($('#pace'), 'pace-in', 'Pace', 0, 2, 0.05, S.pace, v => v ? `${number(v, 2)} /s` : 'still', v => { S.pace = v; });
room();
let last = 0;
(function run(t) { const d = Math.min(0.1, (t - last) / 1000 || 0); last = t; if (S.pace && !S.view && !calm && !document.hidden) phase += 2 * Math.PI * S.pace * d, again(); requestAnimationFrame(run); })(0);
