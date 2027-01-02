'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), dir = __dirname + '/../lib/objetos/';
const Objetos = require('../objetos.js'), Geo = require('../geometria.js'), Cocina = require('../cocina.js');
const mueble = (c = {}) => ({ id: 'E1', tipo: 'cocina', nombre: '', x: 1, y: 1, ancho: .8, fondo: .6, giro: 0, cocina: Cocina.limpiar(Cocina.nuevo('bc')[5]), ...c });
const plano = (bloques, objetos) => Geo.validar({ formato: 'editor-planos', version: 1, nombre: 'x', alturaTecho: 2.5, muros: [], huecos: [], bloques, estancias: [], cotas: [], objetos });

test('cada objeto del catálogo tiene su malla, sus imágenes y su miniatura', () => {
  assert.equal(new Set(Objetos.LISTA.map(q => q.id)).size, Objetos.LISTA.length); assert.ok(Objetos.LISTA.length > 60);
  for (const q of Objetos.LISTA) { assert.ok(Objetos.GRUPOS[q.grupo], q.id); assert.ok(fs.existsSync(dir + q.id + '-mini.webp'), q.id); const b = fs.readFileSync(dir + q.id + '.bin'), D = Objetos.leer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.equal(D.som.length, D.M * D.M); D.t.forEach((x, i) => assert.ok(Math.abs(x - q.t[i]) < .002, q.id)); let y = 9; for (const g of D.g) { assert.ok(g.I.every(i => i < g.n), q.id); for (let i = 1; i < g.P.length; i += 3) y = Math.min(y, g.P[i]); if (g.x !== undefined) assert.ok(fs.existsSync(dir + q.id + '-' + g.x + '.webp'), q.id); if (g.x !== undefined && g.r === undefined) assert.ok(fs.existsSync(dir + q.id + '-' + g.x + 'r.webp'), q.id); } assert.ok(Math.abs(y) < .002, q.id + ' apoya en ' + y); }
});
test('no sobra ningún fichero de objeto', () => { const ids = new Set(Objetos.LISTA.map(q => q.id)); for (const f of fs.readdirSync(dir)) assert.ok(ids.has(f.replace(/(-[^-]+)?\.(bin|webp)$/, '')), f); });
test('un objeto sobre un mueble se mueve y gira con él', () => {
  const p = plano([mueble()], []), T = Cocina.techo(p.bloques[0].cocina), o = Objetos.poner({ id: 'O1', m: 'taza' }, p, { x: 1.5, y: 1.2, z: T, giro: 30, en: 'E1' }); assert.equal(o.tapa, 1); p.objetos = [o]; let s = Objetos.sitio(o, p); assert.ok(Math.hypot(s.x - 1.5, s.y - 1.2) < .002 && Math.abs(s.z - T) < .001 && s.giro === 30);
  p.bloques[0].x += 2; p.bloques[0].cocina.canto = .06; s = Objetos.sitio(o, p); assert.ok(Math.abs(s.x - 3.5) < .002); assert.ok(Math.abs(s.z - Cocina.techo(p.bloques[0].cocina)) < .001); p.bloques[0].giro = 180; s = Objetos.sitio(o, p); assert.ok(Math.abs(s.x - 3.3) < .002 && s.giro === 210);
});
test('no se sale del borde del mueble', () => { const p = plano([mueble()], []), o = Objetos.poner({ id: 'O1', m: 'microondas' }, p, { x: 1.79, y: 1.59, z: .9, giro: 0, en: 'E1' }), [w, d] = Objetos.medio('microondas', 0); assert.ok(o.x + w <= .4001 && o.y + d <= .3001); });
test('al borrar el mueble se van sus objetos, los del suelo se quedan', () => { const p = plano([mueble()], [{ id: 'O1', m: 'taza', x: 0, y: 0, z: 0, en: 'E1', tapa: 1 }, { id: 'O2', m: 'cubo', x: 2, y: 2, z: 0, giro: 0 }]); assert.equal(p.objetos.length, 2); p.bloques = []; Geo.olvidar(p); assert.deepEqual(p.objetos.map(o => o.id), ['O2']); });
test('los objetos dañados se descartan sin romper el plano', () => { const p = plano([], [null, 5, { id: 'O1', m: 'nada', x: 0, y: 0, z: 0 }, { id: '<b>', m: 'taza', x: 0, y: 0, z: 0 }, { id: 'O2', m: 'taza', x: NaN, y: 0, z: 0 }, { id: 'O3', m: 'taza', x: 1, y: 1, z: 0, c: 'url(x)' }, { id: 'O3', m: 'taza', x: 1, y: 1, z: 0 }]); assert.deepEqual(p.objetos, [{ id: 'O3', m: 'taza', x: 1, y: 1, z: 0, giro: 0 }]); });
