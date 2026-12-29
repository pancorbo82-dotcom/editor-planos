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
test('unión en T única: el extremo cae siempre en el eje', () => {
  const p = plan(); for (const x of [3.9, 3.95, 4, 4.05, 4.08]) assert.deepEqual(G.iman(p.muros, [x, 2.02], [1, 2], .2, .05).p, [4, 2]);
});
test('esquina en cualquier ángulo sin rebabas', () => {
  const m = [{ id: 'a', a: [0, 0], b: [4, 0], grosor: .1, crece: 0 }, { id: 'b', a: [4, 0], b: [6, 2], grosor: .1, crece: 0 }], A = G.cuerpo(m[0], m), B = G.cuerpo(m[1], m);
  for (const q of B) assert.ok(G.distPol(q, A) > -1); casi(G.dist(A[1], B[0]), 0, .001); // inglete exterior común
});
test('girar e inclinar un tabique', () => {
  const p = plan(), g = G.girarMuro(p, 'M5', 45); casi(G.angulo(g.muros.find(w => w.id === 'M5')), 45, .1); casi(G.eje(g.muros.find(w => w.id === 'M5')).L, 4, .002);
  const q = G.llevarExtremo(p, 'M5', 'a', [3, 0]); assert.ok(q); assert.ok(area(q, 1, 1) < 14 && area(q, 1, 1) > 13);
});
test('mover un muro oblicuo mantiene las uniones', () => { const q = G.llevarExtremo(plan(), 'M5', 'a', [3, 0]), z = G.moverMuro(q, 'M5', [-.4, 0], true), w = z.muros.find(w => w.id === 'M5'); casi(w.a[1], 0); casi(w.b[1], 4); });
test('longitud libre entre caras', () => { const p = plan(); casi(G.libre(p.muros.find(w => w.id === 'M5'), p.muros), 4); p.muros[0].crece = 0; casi(G.libre(p.muros.find(w => w.id === 'M5'), p.muros), 3.85); });
test('un pilar se pega a la cara del muro', () => {
  const p = plan(), b = { x: .06, y: 1.03, ancho: .3, fondo: .4, giro: 0 }; casi(G.pegar(b, p.muros, .15).b.x, 0); casi(G.pegar({ ...b, x: 2 }, p.muros, .15).b.x, 2);
  const e = G.estirarBloque({ x: 1, y: 1, ancho: .3, fondo: .3, giro: 0 }, 1, 1, [1.5, 1.72], p.muros, .1); assert.deepEqual([e.x, e.y, e.ancho, e.fondo], [1, 1, .5, .72]);
});
test('borrar un muro borra sus huecos', () => { const p = G.borrarMuros(plan(), new Set(['M5'])); assert.equal(p.huecos.length, 2); casi(area(p, 2, 1.8), 24); });
test('rechaza archivos dañados', () => { assert.throws(() => G.validar({})); const p = plan(); p.huecos[0].muro = 'nada'; assert.throws(() => G.validar(p)); const q = plan(); q.muros[0].grosor = 'x'; assert.throws(() => G.validar(q)); });
test('un armario cerrado por un pilar gana un costado al darle fondo, y lo pierde al volver', () => {
  const p = plan(); p.bloques = [{ id: 'E1', tipo: 'pilar', nombre: '', x: 1.2, y: 0, ancho: .3, fondo: .6, giro: 0 }]; p.huecos = [];
  p.muros.push({ id: 'A1', a: [0, .55], b: [1.2, .55], tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar', grupo: 'armario' }); p.huecos.push({ id: 'H9', tipo: 'frente', nombre: '', muro: 'A1', pos: .1, ancho: 1, alto: null });
  const q = G.moverMuro(p, 'A1', [0, .4], true); assert.equal(q.muros.length, p.muros.length + 1); assert.ok(area(q, .6, .3) < 1.1); assert.ok(G.soltarArmario(q, 'A1'));
  const z = G.moverMuro(q, 'A1', [0, -.4], true); assert.equal(z.muros.length, p.muros.length);
});
