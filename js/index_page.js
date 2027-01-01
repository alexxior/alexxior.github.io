/** @file index_page.js  The moving gong on the first page: real modes of the tam-tam, one after the other. */
'use strict';
const list = [1, 4, 5, 9, 14, 21].map(k => k % MODES), front = new Front(), field = new Float32Array(RINGS * SPOKES), every = 6;
let t0 = performance.now(), shown = -1;
const again = sharp($('#gong'), (g, w, h) => {
  const t = (performance.now() - t0) / 1000, i = list[Math.floor(t / every) % list.length], m = GONG.m[i], c = calm ? 1 : Math.sin(2 * Math.PI * 0.5 * (t % every)); // each begins and ends at rest
  for (let k = 0; k < SPOKES; ++k) { const q = Math.cos(2 * Math.PI * m * k / SPOKES) * c / 32767; for (let j = 0; j < RINGS; ++j) field[k * RINGS + j] = SHAPE[i * RINGS + j] * q; }
  front.draw(g, w / 2, h / 2, Math.min(w, h), field, 1);
  if (shown !== i) shown = i, $('#under').textContent = `${hertz(GONG.hz[i])}: ${still(m, GONG.circles[i])} of this tam-tam stand still`;
});
(function run() { if (!document.hidden && !calm) again(); requestAnimationFrame(run); })();
