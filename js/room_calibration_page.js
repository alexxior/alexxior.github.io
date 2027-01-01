/** @file room_calibration_page.js
 *  Page "Calibration" of the room: one finished run of the program (data/room.js) in four steps, and below it the level at a microphone, heard and computed by room.js: steps 1 and 2 with the tape's sizes and
 *  walls from the list, steps 3 and 4 with what the program found. The loudness of the loudspeaker is unknown, so the computed curve is set to the same median. */
'use strict';
const S = { step: 0, mic: 0 }, tape = new Box(ROOM.tape, ROOM.names.map(n => WALL[n]), ROOM.c), found = new Box(ROOM.size, ROOM.beta, ROOM.c), HIGH = third(-5), axis = new Axis(found.bands(-15, -5), HIGH), canvas = $('#picture'), chart = $('#chart');
const middle = l => { const s = [...l].sort((a, b) => a - b), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
const fit = (box, s, mics) => { const all = mics.map(p => box.levels(s, p, ROOM.F, 1000)), shift = middle(all.flatMap((l, k) => l.map((v, i) => ROOM.heard[k][i] - v))), off = all.flatMap((l, k) => l.map((v, i) => Math.abs(ROOM.heard[k][i] - v - shift))); return { lines: all.map(l => l.map(v => v + shift)), typical: middle(off), within: off.filter(v => v < 3).length / off.length }; };
const byTape = fit(tape, ROOM.gong, ROOM.mics), byFit = fit(found, ROOM.source, ROOM.mics_found), now = () => S.step < 2 ? byTape : byFit;

function plan(g, w, h) { // to scale; the corner x = y = 0 is the same for both
  const big = ROOM.size.map((v, i) => Math.max(v, ROOM.tape[i])), per = Math.min((w - 130) / big[0], (h - 120) / big[1]), x0 = (w - per * big[0]) / 2 + 12, y0 = h - 48 - (h - 120 - per * big[1]) / 2, X = v => x0 + v * per, Y = v => y0 - v * per, both = S.step === 2;
  g.fillStyle = INK.panel, g.fillRect(X(0), Y(ROOM.size[1]), per * ROOM.size[0], per * ROOM.size[1]);
  const wall = (L, ink, dash, wide) => { g.strokeStyle = ink, g.lineWidth = wide, g.setLineDash(dash), g.strokeRect(X(0), Y(L[1]), L[0] * per, L[1] * per), g.setLineDash([]); };
  if (both) wall(ROOM.size, INK.curve, [], 2.5); wall(ROOM.tape, both ? INK.quiet : INK.label, both ? [7, 5] : [], both ? 1.5 : 2.5);
  const step = metre(per);
  for (let m = 0; m <= ROOM.tape[0] + 1e-6; m += step) g.fillStyle = INK.quiet, g.fillRect(X(m), y0 + 4, 1, 6), write(g, number(m, step < 1 ? 1 : 0) + (m + step > ROOM.tape[0] ? ' m' : ''), X(m), y0 + 20, { align: 'center', size: 12.5 });
  for (let m = 0; m <= ROOM.tape[1] + 1e-6; m += step) g.fillStyle = INK.quiet, g.fillRect(X(0) - 10, Y(m), 6, 1), write(g, number(m, step < 1 ? 1 : 0), X(0) - 14, Y(m), { align: 'right', size: 12.5 });
  const dot = (p, ink, full) => { g.beginPath(), g.arc(X(p[0]), Y(p[1]), 6, 0, 7), full ? (g.fillStyle = ink, g.fill()) : (g.strokeStyle = ink, g.lineWidth = 1.5, g.stroke()); };
  const place = (a, b, s, high, ink) => { if (both) dot(b, ink, true), dot(a, INK.quiet, false); else dot(a, ink, true);
    write(g, w < 560 ? s.replace('microphone ', 'mic ') : s, X(a[0]), Y(a[1]) + 20, { align: 'center', ink: INK.text, weight: 600 }), w < 560 || write(g, both ? `moved ${number(100 * Math.hypot(...a.map((v, i) => v - b[i])))} cm` : `${number(high, 2)} m high`, X(a[0]), Y(a[1]) + 37, { align: 'center', size: 12.5 }); };
  place(ROOM.gong, ROOM.source, 'loudspeaker', ROOM.gong[2], INK.status), ROOM.mics.forEach((p, k) => place(p, ROOM.mics_found[k], `microphone ${k + 1}`, p[2], INK.mean));
  if (both) { let x = X(0); g.strokeStyle = INK.quiet, g.lineWidth = 1.5, g.setLineDash([7, 5]), g.beginPath(), g.moveTo(x, 22), g.lineTo(x + 28, 22), g.stroke(), g.setLineDash([]), x = write(g, 'tape', x + 36, 22) + 24, g.fillStyle = INK.curve, g.fillRect(x, 21, 28, 2.5), write(g, 'found by the program', x + 36, 22); }
  else write(g, 'The room from above, by tape measure', X(0), 22);
}
function decay(g, w, h) { // level of every millisecond and what is still to come
  const [e, rest] = ROOM.decay[S.mic], x0 = 58, x1 = w - 24, y0 = 52, y1 = h - 46, X = t => x0 + (x1 - x0) * t / 900, Y = v => y0 + (y1 - y0) * Math.min(1, -v / 60);
  for (let v = 0; v >= -60; v -= 10) g.fillStyle = '#FFFFFF1A', g.fillRect(x0, Y(v), x1 - x0, 1), write(g, number(v), x0 - 8, Y(v), { align: 'right', size: 12.5 });
  for (let t = 0; t <= 900; t += w > 620 ? 100 : 300) write(g, number(t) + (t === 900 ? ' ms' : ''), X(t), y1 + 17, { align: t === 900 ? 'right' : 'center', size: 12.5 });
  g.strokeStyle = INK.faint, g.lineWidth = 1.2, g.beginPath(), e.forEach((v, t) => g[t ? 'lineTo' : 'moveTo'](X(t), Y(v))), g.stroke();
  g.strokeStyle = INK.curve, g.lineWidth = 2.5, g.beginPath(); let on = false; rest.forEach((v, t) => { if (v > -45) g[on ? 'lineTo' : 'moveTo'](X(t), Y(v)), on = true; }); g.stroke();
  let x = write(g, `Microphone ${S.mic + 1}`, x0, 22, { ink: INK.text, weight: 600 }) + 18; g.fillStyle = INK.faint, g.fillRect(x, 21, 20, 2), x = write(g, 'each millisecond', x + 27, 22) + 18, g.fillStyle = INK.curve, g.fillRect(x, 21, 20, 2.5), x = write(g, w > 620 ? 'sound still to come (Schroeder)' : 'still to come', x + 27, 22) + 18;
  if (w > 760) write(g, 'dB below the loudest', x, 22);
}
function walls(g, w, h) { // time of ringing per octave, heard, and what the found walls give by Sabine's formula
  const q = ROOM.octaves.filter(o => o[0] >= 63), x0 = 62, x1 = w - 40, y0 = 56, y1 = h - 62, most = 1.1 * Math.max(...q.map(o => Math.max(o[1], o[0] <= 4000 ? found.ringing(o[0]) : 0))), X = i => x0 + (x1 - x0) * (i + 0.5) / q.length, Y = v => y1 - (y1 - y0) * v / most, step = metre((y1 - y0) / most);
  for (let v = 0; v <= most; v += step) g.fillStyle = '#FFFFFF1A', g.fillRect(x0, Y(v), x1 - x0, 1), write(g, number(v, step < 0.1 ? 2 : 1) + (v + step > most ? ' s' : ''), x0 - 8, Y(v), { align: 'right', size: 12.5 });
  g.strokeStyle = INK.mean, g.lineWidth = 1.5, g.setLineDash([6, 4]), g.beginPath(), q.filter(o => o[0] <= 4000).forEach((o, i) => g[i ? 'lineTo' : 'moveTo'](X(i), Y(found.ringing(o[0])))), g.stroke(), g.setLineDash([]);
  q.forEach((o, i) => { g.fillStyle = INK.curve, g.fillRect(X(i) - 1, Y(o[1]), 2, y1 - Y(o[1])), g.beginPath(), g.arc(X(i), Y(o[1]), 6, 0, 7), g.fill(), write(g, number(o[1], 2), X(i), Y(o[1]) - 17, { align: 'center', ink: INK.text, weight: 600, back: '#131418D0' }), write(g, Axis.short(o[0]), X(i), y1 + 17, { align: 'center', size: 12.5 }); });
  write(g, 'f band [Hz]', (x0 + x1) / 2, y1 + 38, { align: 'center', size: 12.5 });
  let x = write(g, 'Time of ringing', x0, 22, { ink: INK.text, weight: 600 }) + 18; g.beginPath(), g.arc(x + 5, 22, 5, 0, 7), g.fillStyle = INK.curve, g.fill(), x = write(g, 'heard', x + 16, 22) + 18;
  g.strokeStyle = INK.mean, g.lineWidth = 1.5, g.setLineDash([6, 4]), g.beginPath(), g.moveTo(x, 22), g.lineTo(x + 24, 22), g.stroke(), g.setLineDash([]), write(g, w > 620 ? 'by Sabine\u2019s formula from the walls found, without the loss in the air' : 'by Sabine', x + 31, 22);
}
const again = sharp(canvas, (g, w, h) => [plan, decay, plan, walls][S.step](g, w, h));
const plot = { x: 48, y0: 30 };
const draw_chart = sharp(chart, (g, w, h) => {
  axis.place(plot.x, w - plot.x - 6), plot.y1 = h - 66; const a = ROOM.heard[S.mic], b = now().lines[S.mic], both = [...a, ...b], lo = Math.max(-40, Math.floor(Math.min(...both) / 10) * 10), hi = Math.ceil(Math.max(...both) / 10) * 10, Y = v => plot.y1 - (plot.y1 - plot.y0) * (Math.max(lo, v) - lo) / (hi - lo);
  axis.ground(g, plot.y0, plot.y1); for (let v = lo; v <= hi; v += 10) g.fillStyle = '#FFFFFF1A', g.fillRect(plot.x, Y(v), axis.w, 1), v % 20 || write(g, number(v), plot.x - 6, Y(v), { align: 'right', size: 12.5 });
  const line = (l, ink, wide, dash) => { g.strokeStyle = ink, g.lineWidth = wide, g.setLineDash(dash), g.lineJoin = 'round', g.beginPath(), ROOM.F.forEach((f, i) => g[i ? 'lineTo' : 'moveTo'](axis.at(f), Y(l[i]))), g.stroke(), g.setLineDash([]); };
  line(a, INK.curve, 2.2, []), line(b, INK.mean, 1.5, [6, 4]);
  let x = write(g, `Level at microphone ${S.mic + 1}`, plot.x, 11, { ink: INK.text, weight: 600 }) + 16; g.fillStyle = INK.curve, g.fillRect(x, 10, 20, 2.5), x = write(g, 'heard', x + 27, 11) + 16;
  g.strokeStyle = INK.mean, g.lineWidth = 1.5, g.setLineDash([6, 4]), g.beginPath(), g.moveTo(x, 11), g.lineTo(x + 24, 11), g.stroke(), g.setLineDash([]), x = write(g, w < 560 ? 'computed' : S.step < 2 ? 'computed, tape and walls from a list' : 'computed, room as found', x + 31, 11) + 16;
  if (w > 900) write(g, 'dB against free air at 1 m', x, 11);
  if (plot.over) g.fillStyle = '#FFFFFF66', g.fillRect(plot.over - 0.5, plot.y0, 1, plot.y1 - plot.y0);
  axis.rows(g, h - 46);
});
chart.addEventListener('pointermove', e => { const x = e.clientX - chart.getBoundingClientRect().left, f = axis.hz(x), i = ROOM.F.reduce((a, v, k) => Math.abs(v - f) < Math.abs(ROOM.F[a] - f) ? k : a, 0); plot.over = axis.at(ROOM.F[i]), draw_chart(), tip(e, `${hertz(ROOM.F[i])}\nheard ${number(ROOM.heard[S.mic][i], 1)} dB\ncomputed ${number(now().lines[S.mic][i], 1)} dB`); });
chart.addEventListener('pointerleave', e => { plot.over = 0, draw_chart(), tip(e, ''); });

const show = k => {
  S.step = k, document.querySelectorAll('[data-info]').forEach((d, i) => { d.hidden = i !== k; });
  $('#with').textContent = k < 2 ? 'the tape\u2019s sizes' : 'the room found', $('#typical').textContent = `${number(now().typical, 1)} dB`, $('#within').textContent = `${number(100 * now().within)} %`, again(), draw_chart();
};
const row = (name, ...v) => { const r = document.createElement('tr'); r.append(...[name, ...v].map(s => Object.assign(document.createElement('td'), { textContent: s }))); return r; };
$('#tape').textContent = ROOM.tape.map(v => number(v, 2)).join(' \u00d7 ') + ' m', $('#T').textContent = `${number(ROOM.T, 2)} s`, $('#melt').textContent = hertz(ROOM.melt);
$('#sizes').append(...['length', 'width', 'height'].map((n, i) => row(n, number(ROOM.tape[i], 2), number(ROOM.size[i], 3), number(ROOM.true[i], 3))));
$('#walls').append(...['end walls', 'side walls', 'floor and ceiling'].map((n, i) => row(n, ...[ROOM.beta, ROOM.true_beta].map(b => number(1000 * (b[2 * i][1] + b[2 * i + 1][1]), 1)))));
$('#players').append(...[1, 2, 3].map(k => { const a = Object.assign(document.createElement('audio'), { controls: true, preload: 'none', src: `sound/mic_${k}.wav` }); a.setAttribute('aria-label', `Response at microphone ${k}`); return a; }));
$('#design').addEventListener('click', () => { location.href = 'room.html#found'; });
choice(document.querySelectorAll('[data-mic]'), 0, k => { S.mic = k, again(), draw_chart(); });
const first = Math.max(0, Math.min(3, parseInt(location.hash.slice(1) || 1) - 1)); choice(document.querySelectorAll('.steps button'), first, show), show(first);
