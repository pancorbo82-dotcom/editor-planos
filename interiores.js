'use strict';
/* Interior de armarios: módulos de izquierda a derecha y, en cada uno, tramos de abajo arriba. Sin interfaz; medidas en metros.
   interior = { m: [{ a: ancho, s: [{ t: tipo, n: piezas, h: alto }] }], luz: 1 }. Anchos y altos son libres (entre tableros) y se
   ajustan en proporción si cambia el tamaño del armario. */
const Interiores = (() => {
  const TABLERO = .019, TIPOS = { hueco: 'Hueco libre', baldas: 'Baldas', cajones: 'Cajones', barra: 'Barra de colgar', zapatero: 'Zapatero' }, CUENTA = { baldas: [1, 12, 3], cajones: [1, 8, 3], zapatero: [1, 10, 4] }, MIN_A = .2, MIN_H = .1;
  const PLANTILLAS = [
    ['doble', 'Ropa corta', [['barra', 0, .98], ['barra', 0, .98], ['hueco', 0, .35]]], ['larga', 'Ropa larga', [['zapatero', 1, .36], ['barra', 0, 1.56], ['hueco', 0, .38]]], ['cajones', 'Cajones y barra', [['cajones', 4, .84], ['barra', 0, 1.06], ['hueco', 0, .38]]],
    ['mixto', 'Cajones y baldas', [['cajones', 4, .84], ['baldas', 3, 1.06], ['hueco', 0, .38]]], ['baldas', 'Baldas', [['baldas', 5, 1.9], ['hueco', 0, .38]]], ['zapatos', 'Zapatero', [['zapatero', 6, 1.2], ['baldas', 2, .7], ['hueco', 0, .38]]], ['vacio', 'Vacío', [['hueco', 0, 2.3]]]];
  const mm = v => Math.round(v * 1000) / 1000, tramo = ([t, n, h]) => ({ t, ...(n ? { n } : {}), h }), plantilla = id => (PLANTILLAS.find(p => p[0] === id) || PLANTILLAS[0])[2].map(tramo);
  const inicial = n => ({ m: Array.from({ length: Math.max(1, n) }, (_, i) => ({ a: 1, s: plantilla(['doble', 'cajones', 'larga', 'mixto'][i % 4]) })) });
  function limpiar(q) {
    if (!q || typeof q !== 'object' || !Array.isArray(q.m)) return null; const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    const m = q.m.slice(0, 12).filter(x => x && num(x.a, .01, 20) && Array.isArray(x.s)).map(x => ({ a: mm(x.a), s: x.s.slice(0, 12).filter(s => s && TIPOS[s.t] && num(s.h, .01, 10)).map(s => { const c = CUENTA[s.t]; return { t: s.t, ...(c ? { n: Math.max(c[0], Math.min(c[1], Math.round(s.n) || c[2])) } : {}), h: mm(s.h) }; }) })).filter(x => x.s.length); return m.length ? { m, ...(q.luz ? { luz: 1 } : {}) } : null;
  }
  const reparte = (l, total) => { const libre = Math.max(.05, total - 2 * TABLERO - (l.length - 1) * TABLERO), k = libre / l.reduce((a, b) => a + b, 0); let x = TABLERO; return l.map(a => { const r = [x, x + a * k]; x += a * k + TABLERO; return r; }); };
  /* Sitio de cada módulo (x0, x1) y de cada tramo (y0, y1) en un hueco de W × H */
  function medidas(q, W, H) { const X = reparte(q.m.map(m => m.a), W); return q.m.map((m, i) => { const Y = reparte(m.s.map(s => s.h), H); return { x0: X[i][0], x1: X[i][1], s: m.s.map((s, j) => ({ ...s, y0: Y[j][0], y1: Y[j][1] })) }; }); }
  const fijar = (q, W, H) => { medidas(q, W, H).forEach((m, i) => { q.m[i].a = mm(m.x1 - m.x0); m.s.forEach((s, j) => { q.m[i].s[j].h = mm(s.y1 - s.y0); }); }); return q; }; // pasa las proporciones a medidas reales
  function cambiar(l, k, i, v, min) { // da a un elemento la medida v; la diferencia la asume el siguiente, o el anterior si es el último
    if (l.length < 2) return false; const j = i + 1 < l.length ? i + 1 : i - 1, suma = l[i][k] + l[j][k]; if (suma < 2 * min) return false; l[i][k] = mm(Math.max(min, Math.min(suma - min, v))); l[j][k] = mm(suma - l[i][k]); return true;
  }
  function partir(l, k, i, min, nuevo) { const t = l[i][k] - TABLERO; if (t < 2 * min) return false; l[i][k] = mm(t / 2); l.splice(i + 1, 0, { ...nuevo(l[i]), [k]: mm(t / 2) }); return true; }
  function quitar(l, k, i) { if (l.length < 2) return false; const [x] = l.splice(i, 1), j = Math.max(0, i - 1); l[j][k] = mm(l[j][k] + x[k] + TABLERO); return true; }
  const cajon = (m, paso) => paso ? [m.x0 < paso[0] + .01 ? paso[0] + .01 : m.x0, m.x1 > paso[1] - .01 ? paso[1] - .01 : m.x1] : [m.x0, m.x1]; // los cajones solo ocupan lo que deja libre la puerta
  /* Lo que conviene revisar. o: { fondos: fondo de cada módulo, puertas: [[x0, x1]…] hojas vistas desde dentro, corre } */
  function avisos(q, W, H, o = {}) {
    const r = [], cm = v => Math.round(v * 100) + ' cm'; medidas(q, W, H).forEach((m, i) => {
      const a = m.x1 - m.x0, F = o.fondos?.[i] ?? .6, di = (texto, j) => { const t = 'Módulo ' + (i + 1) + ': ' + texto; if (!r.some(x => x.texto === t)) r.push({ i, j, texto: t }); }; if (F < .15) return di('un pilar o un muro ocupa casi todo el fondo. No se pone nada.'); if (a < .25) di('es muy estrecho (' + cm(a) + ').');
      m.s.forEach((s, j) => {
        const h = s.y1 - s.y0;
        if (s.t === 'barra') { if (F < .55) di('hay ' + cm(F) + ' de fondo. Las perchas piden unos 55 o 60 cm.', j); if (h < .9) di('bajo la barra quedan ' + cm(h) + '. Una camisa pide cerca de 1 m.', j); if (a > 1.2) di('una barra de ' + cm(a) + ' necesita un soporte en medio.', j); }
        if ((s.t === 'baldas' || s.t === 'zapatero') && a > .9) di('una balda de ' + cm(a) + ' puede doblarse con peso. Mejor no pasar de 90 cm.', j);
        if (s.t === 'baldas' && h / (s.n + 1) < .2) di('las baldas quedan muy juntas (' + cm(h / (s.n + 1)) + ').', j); if (s.t === 'zapatero' && h / (s.n + 1) < .14) di('entre baldas quedan ' + cm(h / (s.n + 1)) + '. Un zapato bajo pide unos 15 cm.', j);
        if (s.t === 'cajones') { const c = h / s.n; if (c < .1) di('cajones de ' + cm(c) + ' de alto: son demasiado bajos.', j); if (F < .35) di('hay poco fondo para cajones (' + cm(F) + ').', j); const [ca, cb] = cajon(m, o.paso); if (cb - ca < .25) di('casi todo el módulo queda detrás de la pared lateral. Los cajones serían de ' + cm(Math.max(0, cb - ca)) + '.', j); else if (o.corre && o.puertas && !o.puertas.some(([x, y]) => ca >= x - .02 && cb <= y + .02)) di('con puertas correderas, los cajones deben quedar detrás de una sola hoja para poder abrirse.', j); }
      });
    }); return r;
  }
  return { TABLERO, TIPOS, CUENTA, PLANTILLAS, MIN_A, MIN_H, plantilla, inicial, limpiar, medidas, fijar, cambiar, partir, quitar, cajon, avisos };
})();
if (typeof module !== 'undefined') module.exports = Interiores;
