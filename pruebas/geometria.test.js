// Ejecutar con: node --test pruebas/geometria.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const G = require('../geometria.js');
const plan = () => G.validar(JSON.parse(fs.readFileSync(path.join(__dirname, '../ejemplos/estudio.plano.json'))));
const area = (p, x, y) => G.recinto(G.calcular(p), [x, y])?.area;
const casi = (a, b, t = .01) => assert.ok(Math.abs(a - b) < t, `${a} ≠ ${b}`);

test('superficies exactas', () => { const p = plan(); casi(area(p, 2, 1.8), 15.8); casi(area(p, 5, 1.6), 7.8); assert.equal(area(p, -5, 0), undefined); });
test('mover un tabique reparte la superficie', () => { const p = G.moverMuro(plan(), 'M5', [-.5, .3], true); casi(area(p, 2, 1.8), 13.8); casi(area(p, 5, 1.6), 9.8); });
test('mover una fachada estira los muros unidos y mantiene sus huecos', () => {
  const p = G.moverMuro(plan(), 'M2', [-1, 0], true), h = p.huecos.find(h => h.id === 'H1'), w = p.muros.find(w => w.id === 'M1');
  casi(area(p, 2, 1.8), 19.8); casi(w.a[0] + h.pos, 1.2);
});
test('mover suelto deja abierta la estancia', () => assert.equal(area(G.moverMuro(plan(), 'M2', [-1, 0], false), 2, 1.8), undefined));
test('no se permite aplastar un hueco', () => { assert.equal(G.moverMuro(plan(), 'M2', [2, 0], true), null); assert.equal(G.alargar(plan(), 'M5', 'b', -1), null); });
test('muros alineados: se cierra el escalón', () => {
  const p = plan(), m = p.muros.find(w => w.id === 'M1'); p.huecos = p.huecos.filter(h => h.id !== 'H1' && h.id !== 'H3'); m.b = [2, 0]; p.muros = p.muros.filter(w => w.id !== 'M5');
  p.muros.push({ ...m, id: 'M9', a: [2, 0], b: [6, 0] }); casi(area(p, 2, 2), 24);
  const q = G.moverMuro(p, 'M9', [0, -1], true); assert.equal(q.muros.length, p.muros.length + 1); assert.ok(area(q, 2, 2) > 27.5);
});
test('muro inclinado', () => {
  const p = plan(); p.muros = [[0, 0, 4, 0], [4, 0, 0, 4], [0, 4, 0, 0]].map((c, i) => ({ id: 'M' + i, a: c.slice(0, 2), b: c.slice(2), tipo: 'tabique', grosor: .02, crece: 0 })); p.huecos = [];
  casi(area(p, 1, 1), 8, .25);
});
test('borrar un muro borra sus huecos', () => { const p = G.borrarMuros(plan(), new Set(['M5'])); assert.equal(p.huecos.length, 2); casi(area(p, 2, 1.8), 24); });
test('rechaza archivos dañados', () => { assert.throws(() => G.validar({})); const p = plan(); p.huecos[0].muro = 'nada'; assert.throws(() => G.validar(p)); const q = plan(); q.muros[0].grosor = 'x'; assert.throws(() => G.validar(q)); });
