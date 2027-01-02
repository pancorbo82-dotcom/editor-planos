'use strict';
const test = require('node:test'), assert = require('node:assert');
const Cocina = require('../cocina.js'), Geo = require('../geometria.js'), { MATERIALES } = require('../materiales.js'), Volumen = require('../volumen.js');
const plano = bloques => Geo.validar({ formato: 'editor-planos', version: 1, nombre: 'x', alturaTecho: 2.5, muros: [['M1', [0, 0], [4, 0]], ['M2', [4, 0], [4, 3]], ['M3', [4, 3], [0, 3]], ['M4', [0, 3], [0, 0]]].map(([id, a, b]) => ({ id, a, b, grosor: .1, tipo: 'tabique' })), huecos: [], bloques, estancias: [], cotas: [] });
const pon = (p, id, x, y, cambio) => { const q = Cocina.nuevo(id), [, , , a, f, c] = q, b = Geo.arrimar({ id: 'E' + (p.bloques.length + 1), tipo: 'cocina', nombre: '', x: x - a / 2, y: y - f / 2, ancho: a, fondo: f, giro: 0, cocina: Cocina.limpiar(c) }, p, .3).b; cambio?.(b); p.bloques.push(b); return b; };
const malos = o => JSON.stringify(o, (k, v) => typeof v === 'number' && !Number.isFinite(v) ? 'MAL' : v).includes('MAL');

test('todo el catálogo se guarda igual y se construye con números válidos', () => {
  for (const q of Cocina.CATALOGO) { const c = Cocina.limpiar(q[5]); assert.deepEqual(Cocina.limpiar(c), c, q[1]); assert.ok(!malos(Cocina.montar(c, q[3], q[4])), q[1]); assert.ok(!malos(Cocina.alzado(c, q[3])), q[1]); }
});
test('una cocina rara o dañada no rompe el plano', () => {
  for (const c of [null, 5, {}, { s: 'x' }, { s: [{ t: 'nada', h: -1 }], alto: 1e9, sobre: 'zz' }]) { const r = Cocina.limpiar(c); if (r) assert.ok(!malos(Cocina.montar(r, .6, .6))); }
});
test('los muebles se pegan a la pared y uno al lado del otro', () => {
  const p = plano([]), Y = Math.max(...Geo.cuerpo(p.muros[0], p.muros).map(q => q[1])), a = pon(p, 'bf', 1, .4), b = pon(p, 'bc', 1.1, .4); assert.ok(Math.abs(a.y - Y) < .002); assert.ok(Math.abs(b.y - Y) < .002);
  assert.ok(Math.abs(b.x - (a.x + a.ancho)) < .002 || Math.abs(a.x - (b.x + b.ancho)) < .002); assert.equal(Cocina.choques(p, b, Geo), '');
  const d = pon(p, 'bc', 3.8, 1.5); assert.equal(((d.giro % 360) + 360) % 360, 90);
});
test('un mueble nunca se coloca dentro de un muro', () => {
  const p = plano([]); for (const [x, y] of [[.1, .1], [3.95, .1], [3.95, 2.95], [.1, 2.9]]) { const b = pon(p, 'bc', x, y); assert.notEqual(Cocina.choques({ ...p, bloques: [] }, b, Geo), 'muro', x + ' ' + y); p.bloques.pop(); }
});
test('avisa de paso estrecho, placa junto al fregadero y aparatos que no caben', () => {
  const p = plano([]), a = pon(p, 'bf', 1, .4), b = pon(p, 'bp', 1.6, .4); assert.match(Cocina.avisos(p, b, Geo).join(), /Entre el fregadero y la placa/);
  const c = pon(p, 'bc', 1, 1.5, q => { q.giro = 180; q.x = a.x; q.y = 1.2; }); assert.match(Cocina.avisos(p, c, Geo).join(), /Delante quedan unos/);
  a.ancho = .4; assert.match(Cocina.avisos(p, a, Geo).join(), /pide un mueble de al menos/);
});
test('una encimera sola sobre la lavadora no es un choque', () => {
  const p = plano([]), a = pon(p, 'ew', 2, .4), q = Cocina.nuevo('bt'); const b = { ...a, id: 'E9', ancho: a.ancho, cocina: Cocina.limpiar(q[5]) }; p.bloques.push(b); assert.equal(Cocina.choques(p, b, Geo), '');
});
test('el mueble se construye en 3D con frentes que se abren, encimera con hueco y grifo', () => {
  const p = plano([]), b = pon(p, 'bf', 1, .4), v = Volumen.crear(p), E = v.elementos.get(b.id); assert.ok(E.partes.includes('encimera') && E.partes.includes('fregadero')); assert.ok(v.hojas.filter(Boolean).some(h => h.el === b.id)); assert.ok(v.tiradores.some(t => /^grifo/.test(t.geo || ''))); assert.ok(!malos(v.caras));
});
test('hay encimeras de sobra y todas tienen nombre y miniatura', () => {
  const e = MATERIALES.filter(m => m.para.includes('e')); assert.ok(e.length > 60); for (const m of MATERIALES) { assert.ok(m.nombre); if (m.id === 'pintura') continue; assert.ok(require('fs').existsSync(__dirname + '/../lib/materiales/' + m.id + '-mini.webp'), m.id); } assert.equal(new Set(MATERIALES.map(m => m.id)).size, MATERIALES.length);
});
