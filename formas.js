'use strict';
/* Modelos de puertas y frentes de armario: relieves sobre una hoja lisa. Sin interfaz.
   Cada modelo es una lámina a una altura (en metros sobre la hoja) con recuadros; el perfil de un recuadro son pasos [hacia dentro, altura]. */
const Formas = (() => {
  const LISTA = [['lisa', 'Lisa'], ['ingles', 'Inglesa'], ['ingles2', 'Inglesa doble'], ['plafon1', 'Un plafón'], ['plafon2', 'Dos plafones'], ['cuarterones', 'Seis cuarterones'], ['moldura', 'Molduras'], ['moldura3', 'Tres molduras'], ['reticula', 'Retícula'], ['ranuras', 'Ranuras horizontales'], ['friso', 'Friso vertical'], ['listones', 'Listones'], ['lamas', 'Lamas'], ['vid1', 'Vidriera'], ['vid2', 'Vidriera y plafón'], ['vid4', 'Cuatro cristales'], ['vidf', 'Francesa'], ['vids', 'Franja central'], ['vidh', 'Ventanillas']];
  const acristalado = id => /^vid/.test(id || ''); // solo para puertas: llevan huecos con cristal
  const MIN = .0015, INGLES = [[0, .011], [.003, MIN], [.03, MIN]], PLAFON = [[0, .012], [.01, .003], [.02, .003], [.055, .0105]], MOLDURA = [[0, MIN], [.005, .01], [.011, .013], [.019, .01], [.026, MIN]], RANURA = [[0, .007], [.003, MIN]], VIDRIO = [[0, .011], [.005, .005], [.011, .005], [.013, -.017]];
  const filas = (y0, y1, pesos, hueco) => { const t = pesos.reduce((a, b) => a + b, 0), u = (y1 - y0 - hueco * (pesos.length - 1)) / t, r = []; let y = y0; for (const p of pesos) { r.push([y, y + p * u]); y += p * u + hueco; } return r; };
  /* Recuadros de un modelo en una hoja de w × h: { alto, rec: [{ x0, x1, y0, y1, perfil, lamas }] } */
  function dibujo(id, w, h) {
    const m = Math.min(.11, w * .2), b = Math.min(.16, h * .1), en = (cols, rows, perfil, mm = m, bb = b, hx = m * .9, hy = m, extra) => filas(mm, w - mm, Array(cols).fill(1), hx).flatMap(([x0, x1]) => filas(bb, h - mm, rows, hy).map(([y0, y1]) => ({ x0, x1, y0, y1, perfil, ...extra }))), dos = w > .5 ? 2 : 1;
    switch (id) {
      case 'ingles': return { alto: .011, rec: en(1, [1], INGLES) };
      case 'ingles2': return { alto: .011, rec: en(1, [1, 1.25], INGLES) };
      case 'plafon1': return { alto: .012, rec: en(1, [1], PLAFON) };
      case 'plafon2': return { alto: .012, rec: en(1, [1, 1.7], PLAFON) };
      case 'cuarterones': return { alto: .012, rec: en(dos, [1.5, 1.7, .6], PLAFON) };
      case 'moldura': return { alto: MIN, rec: en(1, [1], MOLDURA, Math.min(.12, w * .17), Math.min(.12, w * .17)) };
      case 'moldura3': return { alto: MIN, rec: en(1, [1, .32, 1.5], MOLDURA, Math.min(.1, w * .15), Math.min(.1, w * .15), 0, .05) };
      case 'reticula': return { alto: .011, rec: en(dos, h > 1.5 ? [1, 1, 1, 1] : [1, 1], INGLES, m * .8, m * .8, m * .45, m * .45) };
      case 'ranuras': { const n = Math.max(2, Math.round(h / .4)); return { alto: .007, rec: Array.from({ length: n - 1 }, (_, i) => ({ x0: 0, x1: w, y0: h * (i + 1) / n - .006, y1: h * (i + 1) / n + .006, perfil: RANURA })) }; }
      case 'friso': case 'listones': { const f = id === 'friso', paso = f ? .1 : .036, a = f ? .008 : .013, n = Math.max(2, Math.round(w / paso)); return { alto: f ? .007 : .011, rec: Array.from({ length: n - 1 }, (_, i) => ({ x0: w * (i + 1) / n - a / 2, x1: w * (i + 1) / n + a / 2, y0: 0, y1: h, perfil: f ? RANURA : [[0, .011], [.0012, MIN]] })) }; }
      case 'lamas': return { alto: .014, rec: en(1, h > 1.5 ? [1, 1] : [1], INGLES, m * .75, b * .8, 0, m, { lamas: .045 }) };
      case 'vid1': return { alto: .011, rec: en(1, [1], VIDRIO, m, b, 0, m, { hueco: 1 }) };
      case 'vid2': { const r = en(1, [1, 1.9], INGLES); Object.assign(r[1], { perfil: VIDRIO, hueco: 1 }); return { alto: .011, rec: r }; }
      case 'vid4': return { alto: .011, rec: en(1, [1, 1, 1, 1], VIDRIO, m, b, 0, m * .7, { hueco: 1 }) };
      case 'vidf': return { alto: .011, rec: en(dos, [1, 1, 1, 1, 1], VIDRIO, m, b, .03, .03, { hueco: 1 }) };
      case 'vids': { const a = Math.min(.09, w * .12); return { alto: .011, rec: [{ x0: w / 2 - a, x1: w / 2 + a, y0: b, y1: h - m, perfil: VIDRIO, hueco: 1 }] }; }
      case 'vidh': return { alto: .011, rec: en(1, h > 1.5 ? [1, 1, 1, 1, 1] : [1, 1], VIDRIO, w * .24, b * 1.6, 0, h * .12, { hueco: 1 }) };
      default: return null;
    }
  }
  const MARGEN = VIDRIO[VIDRIO.length - 1][0], huecos = (id, w, h) => (acristalado(id) && dibujo(id, w, h)?.rec || []).filter(q => q.hueco).map(q => ({ x0: q.x0 + MARGEN, x1: q.x1 - MARGEN, y0: q.y0 + MARGEN, y1: q.y1 - MARGEN }));
  function macizo(id, w, h) { // lo que no es cristal, en rectángulos, para calcular la luz
    const H = huecos(id, w, h); if (!H.length) return [{ x0: 0, x1: w, y0: 0, y1: h }]; const xs = [...new Set([0, w, ...H.flatMap(q => [q.x0, q.x1])])].sort((a, b) => a - b), ys = [...new Set([0, h, ...H.flatMap(q => [q.y0, q.y1])])].sort((a, b) => a - b), r = []; for (let j = 1; j < ys.length; j++) { let ini = null; for (let i = 1; i <= xs.length; i++) { const x = (xs[i] + xs[i - 1]) / 2, y = (ys[j] + ys[j - 1]) / 2; if (i < xs.length && !H.some(q => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1)) ini ??= xs[i - 1]; else if (ini !== null) { r.push({ x0: ini, x1: xs[i - 1], y0: ys[j - 1], y1: ys[j] }); ini = null; } } } return r;
  }
  /* Polígonos de cuatro lados [x, y, altura] que forman el relieve; sombra: luz que llega a los rincones, igual en todo el polígono o una por esquina. */
  function caras(id, w, h) {
    const D = dibujo(id, w, h), r = []; if (!D || w < .12 || h < .2) return null; const A = D.alto, pon = (p, sombra = 1) => r.push({ p, sombra }), plano = (x0, x1, y0, y1, z, s) => { if (x1 - x0 > 1e-5 && y1 - y0 > 1e-5) pon([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], s); };
    const xs = [...new Set([0, w, ...D.rec.flatMap(q => [q.x0, q.x1])])].sort((a, b) => a - b), ys = [...new Set([0, h, ...D.rec.flatMap(q => [q.y0, q.y1])])].sort((a, b) => a - b);
    for (let j = 1; j < ys.length; j++) { let ini = null; for (let i = 1; i <= xs.length; i++) { const libre = i < xs.length && !D.rec.some(q => (xs[i] + xs[i - 1]) / 2 > q.x0 && (xs[i] + xs[i - 1]) / 2 < q.x1 && (ys[j] + ys[j - 1]) / 2 > q.y0 && (ys[j] + ys[j - 1]) / 2 < q.y1); if (libre) ini ??= xs[i - 1]; else if (ini !== null) { plano(ini, xs[i - 1], ys[j - 1], ys[j], A); ini = null; } } }
    const anillo = (a, b, z0, z1, s) => { const A = [[a[0], a[2]], [a[1], a[2]], [a[1], a[3]], [a[0], a[3]]], B = [[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]]; for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; if (Math.hypot(A[i][0] - A[k][0], A[i][1] - A[k][1]) > 1e-6) pon([[...A[i], z0], [...A[k], z0], [...B[k], z1], [...B[i], z1]], s); } };
    for (const q of D.rec) {
      const pleno = [q.x0 <= 0, q.x1 >= w, q.y0 <= 0, q.y1 >= h], dentro = d => [pleno[0] ? q.x0 : q.x0 + d, pleno[1] ? q.x1 : q.x1 - d, pleno[2] ? q.y0 : q.y0 + d, pleno[3] ? q.y1 : q.y1 - d], tope = Math.min(q.x1 - q.x0, q.y1 - q.y0) / 2 - .001, k = Math.min(1, tope / q.perfil[q.perfil.length - 1][0]);
      let ant = null; for (const [d, z] of q.perfil) { const c = dentro(d * k); if (ant) { const bajo = Math.min(z, ant.z); anillo(ant.c, c, ant.z, z, bajo > A - .004 ? 1 : z === ant.z ? [.7, .7, .98, .98] : .8); } ant = { c, z }; }
      if (q.hueco) continue; const [x0, x1, y0, y1] = ant.c, hondo = A - ant.z > .004, fino = Math.min(x1 - x0, y1 - y0) < .03;
      if (!q.lamas) { plano(x0, x1, y0, y1, ant.z, hondo ? fino ? .5 : .98 : 1); continue; }
      const n = Math.max(1, Math.round((y1 - y0) / q.lamas)), a = (y1 - y0) / n; for (let i = 0; i < n; i++) { const y = y0 + i * a; const m = y + a * .55, z = .0075; pon([[x0, y, .013], [x1, y, .013], [x1, m, z], [x0, m, z]]); pon([[x0, m, z], [x1, m, z], [x1, y + a, .003], [x0, y + a, .003]], [1, 1, .5, .5]); if (i) pon([[x0, y, .003], [x1, y, .003], [x1, y, .013], [x0, y, .013]], .45); }
    }
    for (const [a, b] of [[[0, 0], [w, 0]], [[w, 0], [w, h]], [[w, h], [0, h]], [[0, h], [0, 0]]]) pon([[...a, 0], [...b, 0], [...b, A], [...a, A]]); // canto
    for (const c of r) { // normal hacia fuera
      const [a, b, d, e] = c.p, u = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], v = [e[0] - b[0], e[1] - b[1], e[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; c.n = n.map(x => x / l);
    }
    return r;
  }
  return { LISTA, acristalado, dibujo, huecos, macizo, caras };
})();
if (typeof module !== 'undefined') module.exports = Formas;
