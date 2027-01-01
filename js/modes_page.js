/** @file modes_page.js
 *  Page "Modes": the front of the gong with one mode or the whole blow in slow motion (gong.js), and the mode plot of the program below it. */
'use strict';
const S = { mode: 0, mallet: 1, speed: 2.5, volume: 0.5, view: 0, slow: 65, r: 0.36 * GONG.radius, phi: 0 };
const canvas = $('#gong'), chart = $('#chart'), sound = new Sound(), front = new Front(), field = new Float32Array(RINGS * SPOKES), axis = new Axis(PLOT.band, 20000, true);
let swing = 0, blown = null, since = 0, over = 0, scale = 0, where = { x: 0, y: 0, r: 1 };

const again = sharp(canvas, (g, w, h) => {
  const size = Math.min(w - 90, h - 92), x = w / 2, y = h / 2 + 2; where = { x, y, r: size / 2 };
  let most = 1, factor;
  if (!S.view) {
    const m = GONG.m[S.mode], c = calm ? 1 : Math.cos(swing);
    for (let k = 0; k < SPOKES; ++k) { const q = Math.cos(2 * Math.PI * m * k / SPOKES) * c / 32767; for (let j = 0; j < RINGS; ++j) field[k * RINGS + j] = SHAPE[S.mode * RINGS + j] * q; }
    factor = 1;
  } else if (blown) { most = motion(blown, since, field), scale = Math.max(most, scale * 0.985), factor = 1 / (scale || 1); } else field.fill(0), factor = 1;
  front.draw(g, x, y, size, field, factor);
  g.strokeStyle = '#0D0D0F', g.lineWidth = 3, g.beginPath(), g.arc(x, y, size / 2, 0, 7), g.stroke();
  const a = size / 2 / GONG.radius, px = x + S.r * Math.cos(S.phi) * a, py = y - S.r * Math.sin(S.phi) * a; // where the mallet falls
  g.strokeStyle = INK.panel, g.lineWidth = 5, g.beginPath(), g.arc(px, py, 9, 0, 7), g.stroke(), g.strokeStyle = INK.text, g.lineWidth = 2, g.beginPath(), g.arc(px, py, 9, 0, 7), g.stroke();
  const wide = 0.5 * a, x0 = x - size / 2, y0 = y + size / 2 + 17; g.fillStyle = INK.quiet, g.fillRect(x0, y0, wide, 1), g.fillRect(x0, y0 - 4, 1, 9), g.fillRect(x0 + wide, y0 - 4, 1, 9), write(g, '0.5 m', x0 + wide + 8, y0);
  write(g, !S.view ? `${hertz(GONG.hz[S.mode])}: ${still(GONG.m[S.mode], GONG.circles[S.mode])} stand still` : blown ? `${number(1000 * since, 1)} ms after the blow, ${w > 560 ? 'largest motion ' : ''}${number(1000 * most, 3)} mm` : w > 560 ? 'Strike the gong to see the blow run through the metal.' : 'Strike the gong.', w > 560 ? w / 2 : w - 12, w > 560 ? 22 : h - 16, { align: w > 560 ? 'center' : 'right', ink: INK.text, weight: 600, size: 14 });
});
const at = { x: 48, y0: 30, y1: 140 };
const draw_chart = sharp(chart, (g, w, h) => {
  axis.place(at.x, w - at.x - 6), at.y1 = h - 66; const Y = v => at.y1 - (at.y1 - at.y0) * (Math.max(-70, v) + 70) / 70;
  axis.ground(g, at.y0, at.y1);
  const next = write(g, `${PLOT.peaks} peaks = ${PLOT.count} modes, Weyl's law ${number(PLOT.law)}`, at.x, 11, { ink: INK.text, weight: 600 });
  if (w > 820) write(g, 'How strongly the gong answers at the usual place of the mallet, in dB. Click to choose a mode.', next + 16, 11);
  for (const v of [0, -35, -70]) g.fillStyle = '#FFFFFF1A', g.fillRect(at.x, Y(v), axis.w, 1), write(g, number(v), at.x - 6, Y(v), { align: 'right', size: 12.5 });
  const n = PLOT.curve.length, step = Math.log(PLOT.to_hz / PLOT.from_hz) / n; g.beginPath(), g.moveTo(axis.at(PLOT.from_hz), at.y1);
  PLOT.curve.forEach((v, i) => g.lineTo(axis.at(PLOT.from_hz * Math.exp((i + 0.5) * step)), Y(v))), g.lineTo(axis.at(PLOT.to_hz), at.y1), g.closePath(), g.fillStyle = '#FAB8611F', g.fill(), g.strokeStyle = INK.curve, g.lineWidth = 1.3, g.lineJoin = 'round', g.stroke();
  const x = axis.at(GONG.hz[S.mode]); g.fillStyle = INK.text, g.fillRect(x - 0.75, at.y0, 1.5, at.y1 - at.y0), g.beginPath(), g.arc(x, at.y0, 4.5, 0, 7), g.fill();
  const end = axis.at(4000); g.strokeStyle = INK.quiet, g.lineWidth = 1.5, g.setLineDash([6, 4]), g.beginPath(), g.moveTo(end, at.y0), g.lineTo(end, at.y1), g.stroke(), g.setLineDash([]), write(g, 'on this page up to 4 kHz', end - 7, at.y0 + 11, { align: 'right', size: 12.5, back: '#131418D0' });
  if (over) g.fillStyle = '#FFFFFF66', g.fillRect(over - 0.5, at.y0, 1, at.y1 - at.y0);
  axis.rows(g, h - 46);
});
const near = x => { let b = 0; for (let i = 1; i < MODES; ++i) if (Math.abs(axis.at(GONG.hz[i]) - x) < Math.abs(axis.at(GONG.hz[b]) - x)) b = i; return b; };
const facts = i => still(GONG.m[i], GONG.circles[i]), ring = i => 6.9078 / GONG.gam[i];
chart.addEventListener('pointermove', e => {
  if (e.offsetX < at.x) return tip(e, ''), over = 0, draw_chart();
  over = e.offsetX, draw_chart(); const f = axis.hz(over), b = axis.band(f), i = near(over);
  tip(e, `${f < 4000 ? `${hertz(GONG.hz[i])}: ${facts(i)}\nrings ${number(ring(i), 1)} s (60 dB)\n` : `${hertz(f)}\n`}this band: ${b[2]} modes, Weyl ${b[3] > 0.5 ? number(b[3], b[3] < 10 ? 1 : 0) : 'too low for the law'}`);
});
chart.addEventListener('pointerleave', e => { over = 0, tip(e, ''), draw_chart(); });
chart.addEventListener('click', e => { if (e.offsetX >= at.x) choose(near(e.offsetX)), view(0); });

function choose(i) {
  S.mode = Math.max(0, Math.min(MODES - 1, i));
  $('#hz').textContent = hertz(GONG.hz[S.mode]), $('#lines').textContent = facts(S.mode), $('#rings').textContent = `${number(ring(S.mode), 1)} s`, $('#mass').textContent = `${number(GONG.kg[S.mode], 1)} kg`;
  again(), draw_chart();
}
const show = choice(document.querySelectorAll('[data-view]'), 0, k => { S.view = k, again(); });
function view(k) { S.view = k, show(k), again(); }
async function strike(only = -1) {
  const first = !sound.context; await sound.start(S.volume);
  let r = S.r, phi = S.phi;
  if (only >= 0) { let b = 0; for (let j = 0; j < RINGS; ++j) if (Math.abs(SHAPE[only * RINGS + j]) > Math.abs(SHAPE[only * RINGS + b])) b = j; r = GONG.rings[b], phi = 0, sound.send({ quiet: true }); } // where this mode moves most
  const b = blow(r, phi, S.mallet, S.speed, only), ears = to_ears(b);
  if (only >= 0) { let p = 0; for (let k = 0; k < 4; k += 2) p = Math.max(p, Math.hypot(ears[4 * only + k], ears[4 * only + k + 1])); for (let k = 0; k < 4; ++k) ears[4 * only + k] *= 0.6 / (p || 1); } // one mode alone: always equally loud
  setTimeout(() => sound.send({ ears, T: b.T }), first ? 60 : 0);
  if (only < 0) blown = b, since = 0, scale = 0;
  const p = push(S.mallet, S.speed); $('#force').textContent = `${number(p.force)} N`, $('#touch').textContent = `${number(1000 * p.T, 1)} ms`;
}
canvas.addEventListener('pointerdown', e => {
  const x = (e.offsetX - where.x) / where.r, y = (where.y - e.offsetY) / where.r, r = Math.hypot(x, y); if (r > 1) return;
  S.r = r * GONG.radius, S.phi = Math.atan2(y, x), view(1), strike();
});
canvas.addEventListener('pointermove', e => { canvas.style.cursor = Math.hypot(e.offsetX - where.x, e.offsetY - where.y) < where.r ? 'pointer' : 'default'; });
$('#strike').addEventListener('click', () => { view(1), strike(); });
$('#alone').addEventListener('click', () => { view(0), strike(S.mode); });
$('#stop').addEventListener('click', () => sound.send && sound.send({ quiet: true }));
$('#prev').addEventListener('click', () => { choose(S.mode - 1), view(0); }), $('#next').addEventListener('click', () => { choose(S.mode + 1), view(0); });
choice(document.querySelectorAll('[data-mallet]'), 1, k => { S.mallet = k; });
slider($('#sliders'), 'speed', 'Speed', 0.5, 6, 0.1, S.speed, v => `${number(v, 1)} m/s`, v => { S.speed = v; }), slider($('#sliders'), 'volume', 'Volume', 0, 1, 0.01, S.volume, v => `${number(100 * v)} %`, v => { S.volume = v, sound.send && sound.send({ volume: v }); });
slider($('#slow'), 'slowed', 'Slowed', 10, 400, 5, S.slow, v => `${v} x`, v => { S.slow = v; });
choose(9);
let last = 0;
(function run(t) { const d = Math.min(0.1, (t - last) / 1000 || 0); last = t; if (!document.hidden && !calm) { swing += 2 * Math.PI * 0.6 * d; if (S.view && blown) since += d / S.slow; if (!S.view || blown) again(); } requestAnimationFrame(run); })(0);
