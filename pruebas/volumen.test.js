const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path'), V = require('../volumen.js'), G = require('../geometria.js');
const caja = extra => G.validar({ formato: 'editor-planos', version: 1, nombre: 'x', unidad: 'm', alturaTecho: 2.5, estancias: [{ id: 'R1', nombre: 'Sala', centro: [2, 1.5] }],
  muros: [[[0, 0], [4, 0]], [[4, 0], [4, 3]], [[4, 3], [0, 3]], [[0, 3], [0, 0]]].map(([a, b], i) => ({ id: 'W' + i, a, b, tipo: 'tabique', grosor: .1 })), huecos: [], bloques: [], ...extra });
const suma = (v, f) => v.caras.filter(f).reduce((t, c) => t + c.w * c.h, 0), cerca = (a, b, e = .02) => ok.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);
const prod = c => [c.U[1] * c.V[2] - c.U[2] * c.V[1], c.U[2] * c.V[0] - c.U[0] * c.V[2], c.U[0] * c.V[1] - c.U[1] * c.V[0]];
test('una sala cerrada tiene suelo, techo y paredes completos', () => {
  const v = V.crear(caja()), r = v.estancias[0].reg; ok.ok(r > 1); cerca(suma(v, c => c.mat === 'suelo' && c.reg === r), v.estancias[0].area, .05); cerca(suma(v, c => c.mat === 'suelo'), suma(v, c => c.mat === 'techo'));
  const L = v.estancias[0]; ok.ok(suma(v, c => c.mat === 'pared' && c.reg === r) > 2.5 * 2 * (3.8 + 2.8) - .1);
});
test('todas las caras miran hacia donde dice su normal', () => { for (const c of V.crear(caja()).caras) { const p = prod(c); ok.ok(p[0] * c.n[0] + p[1] * c.n[1] + p[2] * c.n[2] > .99); } });
test('una puerta y una ventana abren hueco en el muro', () => {
  const base = V.crear(caja()), h = { nombre: '', muro: 'W0', pos: 1, ancho: 1, bisagra: 'a', lado: 1, hojas: 1, material: 'madera' };
  const v = V.crear(caja({ huecos: [{ id: 'H', tipo: 'ventana', alto: 1, antepecho: 1, apertura: 'abatible', ...h }] })), sala = x => suma(x, c => c.mat === 'pared' && c.reg === x.estancias[0].reg && Math.abs(c.n[2]) > .9);
  cerca(sala(base) - sala(v), 1); ok.equal(v.vidrios.length, 1); ok.equal(v.supuestas.length, 0);
  const p = V.crear(caja({ huecos: [{ id: 'H', tipo: 'puerta', alto: null, antepecho: null, apertura: 'abatible', ...h }] })); cerca(sala(base) - sala(p), 2.03); ok.deepEqual(p.supuestas, ['H']);
});
test('un muro inclinado también se levanta y se corta', () => {
  const p = caja(); p.muros.push({ ...p.muros[0], id: 'D', a: [1, 1], b: [3, 2] }); const v = V.crear(p), inc = v.caras.filter(c => Math.abs(c.n[0]) > .1 && Math.abs(c.n[2]) > .1); ok.ok(inc.length >= 2); cerca(Math.max(...inc.map(c => c.U[1] ? c.w : c.h)), 2.5);
});
test('una terraza con barandilla queda sin techo', () => { const p = caja(); p.muros[0].tipo = 'barandilla'; const v = V.crear(p); ok.equal(v.estancias[0].abierta, true); ok.equal(suma(v, c => c.mat === 'techo' && c.reg === v.estancias[0].reg), 0); });
test('un pilar se levanta y un plano vacío no falla', () => {
  const p = caja({ bloques: [{ id: 'B', tipo: 'pilar', x: 1.5, y: 1, ancho: .4, fondo: .3, giro: 0 }] }), a = V.crear(caja()), b = V.crear(p), r = v => suma(v, c => c.mat === 'pared' && c.reg === v.estancias[0].reg); cerca(r(b) - r(a), 1.4 * 2.5);
  ok.equal(V.crear(caja({ muros: [], estancias: [] })).vacio, true);
});
test('el ejemplo se convierte entero', () => { const v = V.crear(G.validar(JSON.parse(fs.readFileSync(path.join(__dirname, '../ejemplos/estudio.plano.json'))))); ok.ok(v.caras.length > 100); ok.ok(v.caras.every(c => [...c.o, c.w, c.h].every(Number.isFinite))); });
