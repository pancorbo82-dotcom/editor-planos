const test = require('node:test'), ok = require('node:assert/strict'), L = require('../luz.js');
const cara = (o, U, V, n, w, h, c) => [...o, ...U, ...V, ...n, c, c, c, w, h, 0], cielo = v => ({ w: 4, h: 2, d: new Float32Array(24).fill(v) });
const escena = (l, x = {}) => ({ n: l.length, q: new Float32Array(l.flat()), sol: [0, 1, 0], luzSol: [0, 0, 0], tono: [1, 1, 1], lamparas: new Float32Array(0), cielo: cielo(1), ...x });
const suelo = cara([-50, 0, -50], [1, 0, 0], [0, 0, 1], [0, 1, 0], 100, 100, .5);
const medir = (E, p = [0, 0, 0, 10], n = 3000) => { const a = L.crear(E).parte(new Float32Array(p), 7); while (!a.avanzar(200, n)); return a.suma[0] / n; }, cerca = (a, b, e) => ok.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);
test('bajo un cielo uniforme el suelo recibe justo esa luz', () => cerca(medir(escena([suelo])), 1, .001));
test('el sol ilumina según su inclinación y se tapa', () => {
  const s = [0, .5, Math.sqrt(.75)], E = x => escena([suelo, ...x], { cielo: cielo(0), sol: s, luzSol: [3, 3, 3] }); cerca(medir(E([])), 1.5 / Math.PI, .01);
  ok.equal(medir(E([cara([-5, .1, 2], [1, 0, 0], [0, 1, 0], [0, 0, -1], 10, 9, 0)])), 0);
});
test('una lámpara pierde fuerza con el cuadrado de la distancia', () => { const m = h => medir(escena([suelo], { cielo: cielo(0), lamparas: new Float32Array([0, h, 0, 1]) })); cerca(m(4) / m(2), .25, .01); });
test('en una caja cerrada la luz rebota lo que toca', () => { // sin luz dentro: oscuridad total, sin fugas por las esquinas
  const c = [[[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 3, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 3], [1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0]], [[3, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]]].map(([o, U, V, n]) => cara(o, U, V, n, 3, 3, .8));
  ok.equal(medir(escena(c, { cielo: cielo(5), sol: [.3, .8, .52], luzSol: [9, 9, 9] }), [1, 0, 1, 10], 20000), 0);
  const l = medir(escena(c, { lamparas: new Float32Array([1.5, 1.5, 1.5, 1]) }), [1.5, 0, 1.5, 10], 20000), directa = 1 / 1.5 ** 2 / Math.PI; ok.ok(l > directa * 2 && l < directa * 6, l + ' frente a ' + directa);
});
test('el árbol encuentra lo mismo que mirar cara por cara', () => {
  let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647, l = Array.from({ length: 300 }, () => { const e = Math.floor(r() * 3), U = [0, 0, 0], V = [0, 0, 0], n = [0, 0, 0]; U[(e + 1) % 3] = 1; V[(e + 2) % 3] = 1; n[e] = 1; return cara([r() * 9, r() * 9, r() * 9], U, V, n, r() * 2 + .01, r() * 2 + .01, .5); }), M = L.crear(escena(l)), uno = l.map(c => L.crear(escena([c])));
  for (let k = 0; k < 2000; k++) { const o = [r() * 10, r() * 10, r() * 10], d = [r() - .5, r() - .5, r() - .5], m = Math.hypot(...d); d.forEach((v, i) => { d[i] = v / m; }); const h = M.rayo(...o, ...d, 1e8, false), a = h < 0 ? Infinity : M.distancia(); let b = Infinity; for (const u of uno) if (u.rayo(...o, ...d, 1e8, false) >= 0) b = Math.min(b, u.distancia()); ok.ok(a === b || Math.abs(a - b) < 1e-4, a + ' ' + b); }
});
