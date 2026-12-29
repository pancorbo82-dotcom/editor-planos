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
test('no se permite aplastar un hueco', () => { assert.equal(G.moverMuro(plan(), 'M2', [2, 0], true), null); assert.equal(G.motivo().tipo, 'ventana'); assert.equal(G.alargar(plan(), 'M5', 'b', -3.6), null); });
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
test('mover un muro oblicuo mantiene las uniones', () => { const q = G.llevarExtremo(plan(), 'M5', 'a', [3, 0]), z = G.moverMuro(q, 'M5', [.4, 0], true), w = z.muros.find(w => w.id === 'M5'); casi(w.a[1], 0); casi(w.b[1], 4); });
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
test('un armario solo se pega a la cara vista; un pilar, también al fondo', () => {
  const p = plan(); // M5: tabique vertical, caras en 3,95 y 4,05
  for (let x = 3.5; x < 4.4; x += .01) { const b = G.pegar({ tipo: 'armario', x, y: 1, ancho: .6, fondo: .6, giro: 0 }, p.muros, .1), i = b.b.x, d = i + .6; if (b.pegado) assert.ok(Math.abs(d - 3.95) < .002 || Math.abs(i - 4.05) < .002, `${i}`); }
  casi(G.pegar({ tipo: 'pilar', x: 3.98, y: 1, ancho: .3, fondo: .3, giro: 0 }, p.muros, .1).b.x, 3.95);
});
test('soltar y fijar un armario es reversible', () => {
  const p = plan(); p.huecos = []; p.muros.push({ id: 'A1', a: [0, .6], b: [4, .6], tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar', grupo: 'armario' }); p.huecos.push({ id: 'H9', tipo: 'frente', nombre: '', muro: 'A1', pos: .2, ancho: 3.4, alto: null });
  const a = area(p, 2, 2), s = G.soltarArmario(p, 'A1'), f = G.fijarArmario(s.plan, s.ids[0]); casi(area(f.plan, 2, 2), a); assert.equal(f.plan.muros.length, p.muros.length);
  const w = f.plan.muros.find(w => w.grupo === 'armario'); casi(w.a[1], .6); assert.ok(G.moverMuro(f.plan, w.id, [0, .2], true));
  const l = plan(); l.bloques = [{ id: 'E1', tipo: 'armario', nombre: '', x: 1, y: 1.5, ancho: 1.2, fondo: .6, giro: 0 }]; const z = G.fijarArmario(l, 'E1'); assert.equal(z.plan.muros.filter(w => w.grupo === 'armario').length, 4); casi(area(z.plan, 1.6, 1.8), .4, .11);
});
test('separar y volver a unir un muro', () => {
  const p = plan(), s = G.separar(p, new Set(['M1'])), M = s.muros.filter(w => w.a[1] === 0 && w.b[1] === 0); assert.equal(M.length, 2); casi(area(s, 2, 1.8), 15.8);
  const u = G.unir(s, 'M1'), w = u.muros.find(w => w.id === 'M1'); assert.equal(u.muros.length, p.muros.length); casi(G.eje(w).L, 6); casi(u.huecos.find(h => h.id === 'H1').pos, 1.2);
  const m = G.moverMuro(s, 'M1', [0, -.5], true); assert.ok(area(m, 2, 1.8) > 17.5); casi(area(m, 5, 1.6), 7.8, .06);
});
test('mover varios a la vez', () => {
  const p = plan(); p.bloques = [{ id: 'E1', tipo: 'pilar', nombre: '', x: 1, y: 1, ancho: .3, fondo: .3, giro: 0 }];
  const q = G.moverGrupo(p, new Set(['M2', 'M5', 'E1']), [-.5, 0], true); casi(area(q, 2, 2.5), 15.8 - .09); casi(area(q, 5, 1.6), 9.8); casi(q.bloques[0].x, .5);
});
test('una esquina de dos muros elegidos se mueve entera aunque toque un tercero', () => {
  const p = plan(), m = (id, a, b) => ({ id, a, b, tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar' }); p.huecos = [];
  p.muros.push(m('T1', [2, 2], [0, 2]), m('T2', [2, 2], [2, 4]), m('T3', [2, 2], [2.4, 2]));
  const q = G.moverGrupo(p, new Set(['T1', 'T2']), [-.3, -.3], true), w = i => q.muros.find(x => x.id === i); assert.ok(q);
  casi(w('T1').a[0], 1.7); casi(w('T1').a[1], 1.7); casi(w('T2').a[0], 1.7); casi(w('T2').a[1], 1.7); casi(w('T2').b[1], 4); casi(w('T1').b[0], 0);
});
test('una puerta interior se corre lo justo cuando su muro se acorta', () => {
  const q = G.alargar(plan(), 'M5', 'b', -1), w = q.muros.find(w => w.id === 'M5'), h = q.huecos.find(h => h.muro === 'M5'); assert.ok(h.pos >= 0 && h.pos + h.ancho <= G.eje(w).L);
});
test('dos armarios seguidos cambian de fondo por separado', () => {
  const p = plan(), m = (id, a, b, grupo) => ({ id, a, b, tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar', grupo }); p.huecos = [];
  p.muros.push(m('A1', [0, .6], [4, .6], 'armario'), m('A2', [2, 0], [2, .6], 'armario')); p.huecos.push({ id: 'H8', tipo: 'frente', nombre: '', muro: 'A1', pos: .2, ancho: 1.6, alto: null }, { id: 'H9', tipo: 'frente', nombre: '', muro: 'A1', pos: 2.2, ancho: 1.6, alto: null });
  G.separarFrentes(p); const [i, d] = ['H8', 'H9'].map(x => p.huecos.find(h => h.id === x).muro); assert.notEqual(i, d); const a = area(p, 3, .3);
  for (const k of [.3, -.2]) { const q = G.moverMuro(p, i, [0, k], true); casi(area(q, 3, .3), a, .02); casi(area(q, 1, .2), 1.95 * (.55 + k), .06); }
  const s = G.soltarArmario(p, i); casi(area(s.plan, 3, .3), a, .02); assert.equal(s.ids.length, 1);
});
test('un armario sin uno de sus lados se puede mover entero', () => {
  const p = plan(), m = (id, a, b) => ({ id, a, b, tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar', grupo: 'armario' }); p.huecos = [];
  p.muros.push(m('A1', [0, .6], [2, .6]), m('A2', [2, 0], [2, .6])); p.huecos.push({ id: 'H8', tipo: 'frente', nombre: '', muro: 'A1', pos: .2, ancho: 1.6, alto: null });
  const a = G.soltarArmario(p, 'A1').plan.bloques.at(-1), q = G.borrarMuros(p, new Set(['A2'])), r = G.soltarArmario(q, 'A1'); assert.ok(r);
  const b = r.plan.bloques.at(-1); casi(b.fondo, a.fondo, .02); casi(b.ancho, a.ancho, .12); casi(b.giro, a.giro);
});
test('un muro corto sin puertas no frena a los demás', () => {
  const p = plan(); p.huecos = []; const m = (id, a, b) => ({ id, a, b, tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar' });
  p.muros.push(m('T1', [2, 0], [2, 2]), m('T2', [2, 2], [2.3, 2]), m('T3', [2.3, 2], [2.3, 4])); const n = area(p, 1, 1);
  for (const k of [.3, .6, -.5]) { const q = G.moverMuro(p, 'T1', [k, 0], true); assert.ok(q); casi(area(q, 1, 1), n + 2 * k, .07); }
});
test('puerta empotrada: sitio, grosor, estructura', () => {
  const p = plan(), h = p.huecos.find(h => h.tipo === 'puerta' && h.muro === 'M5'), w = p.muros.find(w => w.id === 'M5'); h.pos = 1.6; h.bisagra = 'a'; h.hojas = 1; w.grosor = .1; assert.deepEqual(G.cajon(p, h), []);
  h.pos = .3; assert.deepEqual(G.cajon(p, h), ['sitio']); h.pos = 1.6; w.grosor = .07; w.carga = 'de carga'; p.bloques.push({ id: 'E9', tipo: 'pilar', x: 3.9, y: .9, ancho: .3, fondo: .3, giro: 0 }); assert.deepEqual(G.cajon(p, h), ['pilar', 'fino', 'carga']);
});
test('un tabique no puede acabar delante de una ventana', () => { const p = plan(); p.huecos = p.huecos.filter(h => h.muro !== 'M5'); assert.equal(G.moverMuro(p, 'M5', [-2, 0], true), null); assert.equal(G.motivo().id, 'H1'); });
test('puertas y pilares: sitio libre y avisos', () => {
  const p = plan(), pil = { id: 'E9', tipo: 'pilar', nombre: '', x: 4.05, y: 2.4, ancho: .3, fondo: .3, giro: 0 }; p.huecos = p.huecos.filter(h => h.muro !== 'M5'); p.bloques = [pil]; // pegado al tabique M5
  const w = p.muros.find(w => w.id === 'M5'), s = w.a[1] < w.b[1] ? y => y : y => 4 - y, [a, b] = G.tramo(p, w, s(1)); casi(b - a, 2.4); casi(G.tramo(p, w, s(3.5)).reduce((x, y) => y - x), 1.3);
  assert.equal(G.conflictos(p).length, 0); const h = { id: 'H9', tipo: 'puerta', nombre: '', muro: 'M5', pos: s(2.5) - .4, ancho: .8, alto: 2, hojas: 1 }; p.huecos.push(h); assert.equal(G.conflictos(p)[0].tipo, 'tapado');
  pil.x = 4.4; assert.equal(G.conflictos(p)[0].tipo, 'paso'); pil.x = 4.8; assert.equal(G.conflictos(p).length, 0); h.tipo = 'ventana'; pil.x = 4.4; assert.equal(G.conflictos(p).length, 0);
});
test('muros que se cruzan: se avisa y se pueden cortar', () => {
  const p = plan(), m = (id, a, b) => ({ id, a, b, tipo: 'tabique', grosor: .1, crece: 0, carga: 'sin confirmar' }); assert.equal(G.conflictos(p).length, 0); p.huecos = [];
  p.muros.push(m('T1', [1, 1], [3, 1]), m('T2', [2, .3], [2, 2])); assert.equal(G.conflictos(p)[0].tipo, 'cruce');
  const q = G.cortarCruces(p, 'T1'); assert.equal(q.muros.length, p.muros.length + 2); assert.equal(G.conflictos(q).length, 0);
  p.muros.find(w => w.id === 'T2').b = [2, 1.02]; assert.equal(G.conflictos(p).length, 0); // unión en T: correcta
});
test('modelos de puertas y ventanas: hojas posibles', () => {
  const c = h => G.completarHueco({ ancho: 1, ...h });
  assert.equal(c({ tipo: 'puerta', apertura: 'plegable', hojas: 1 }).hojas, 2); assert.equal(c({ tipo: 'puerta', apertura: 'corredera', material: 'aluminio', hojas: 3 }).hojas, 3); assert.equal(c({ tipo: 'puerta', apertura: 'corredera', material: 'madera', hojas: 3 }).hojas, 2);
  assert.equal(c({ tipo: 'puerta', apertura: 'abatible', hojas: 2, desigual: true }).desigual, true); assert.equal(c({ tipo: 'puerta', apertura: 'vaiven', hojas: 2, desigual: true }).desigual, undefined); assert.equal(c({ tipo: 'ventana', apertura: 'fija', hojas: 3 }).hojas, 1);
});
