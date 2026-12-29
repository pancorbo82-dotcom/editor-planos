'use strict';
// Geometría del plano, sin interfaz. Unidades en metros; x hacia la derecha, y hacia abajo.
const Geo = (() => {
  const TOL = .05; // distancia máxima para considerar unidos dos muros
  const mas = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const punto = (u, v) => u[0] * v[0] + u[1] * v[1];
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const mm = v => Math.round(v * 1000) / 1000;
  const copia = o => JSON.parse(JSON.stringify(o));

  function eje(w) {
    const L = dist(w.a, w.b), d = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-d[1], d[0]], t = w.grosor;
    const [lo, hi] = w.crece > 0 ? [0, t] : w.crece < 0 ? [-t, 0] : [-t / 2, t / 2];
    return { L, d, n, lo, hi };
  }
  // Alarga cada extremo hasta cubrir el grosor del muro con el que se une, para cerrar las esquinas.
  function cuerpo(w, muros) {
    const { d, n, lo, hi } = eje(w), ext = [0, 0];
    [[w.a, [-d[0], -d[1]]], [w.b, d]].forEach(([p, dir], i) => {
      for (const v of muros) {
        if (v === w) continue;
        const e = eje(v);
        if (Math.abs(punto(e.d, d)) > .01) continue;
        const r = [p[0] - v.a[0], p[1] - v.a[1]], s = punto(r, e.d);
        if (Math.abs(punto(r, e.n)) < .02 && s > -.02 && s < e.L + .02) ext[i] = Math.max(ext[i], e.lo * punto(e.n, dir), e.hi * punto(e.n, dir));
      }
    });
    const a = mas(w.a, d, -ext[0]), b = mas(w.b, d, ext[1]);
    return [mas(a, n, lo), mas(b, n, lo), mas(b, n, hi), mas(a, n, hi)];
  }
  function cercano(p, a, b) { // punto del segmento ab más próximo a p
    const v = [b[0] - a[0], b[1] - a[1]], l = punto(v, v), t = l ? Math.max(0, Math.min(1, punto([p[0] - a[0], p[1] - a[1]], v) / l)) : 0;
    return mas(a, v, t);
  }
  const distSeg = (p, a, b) => dist(p, cercano(p, a, b));
  function dentro(p, pol) {
    let r = false;
    for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
      const [xi, yi] = pol[i], [xj, yj] = pol[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) r = !r;
    }
    return r;
  }
  const distPol = (p, pol) => dentro(p, pol) ? 0 : Math.min(...pol.map((q, i) => distSeg(p, q, pol[(i + 1) % pol.length])));
  const rectBloque = b => [[b.x, b.y], [b.x + b.ancho, b.y], [b.x + b.ancho, b.y + b.fondo], [b.x, b.y + b.fondo]];
  function polHueco(h, w) {
    const { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho);
    return [mas(p, n, lo), mas(q, n, lo), mas(q, n, hi), mas(p, n, hi)];
  }

  /* Superficies: rejilla formada por las propias aristas de los muros. Es exacta con muros rectos;
     los inclinados se aproximan con pasos de 2 cm. Los huecos cuentan como cerrados. */
  const SOLIDOS = ['pilar', 'conducto', 'resalte'];
  function calcular(plan) {
    const pols = plan.muros.map(w => cuerpo(w, plan.muros)).concat(plan.bloques.filter(b => SOLIDOS.includes(b.tipo)).map(rectBloque));
    const X = [], Y = [], cajas = pols.map(p => {
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]), c = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const recto = Math.abs(p[0][0] - p[1][0]) < .002 || Math.abs(p[0][1] - p[1][1]) < .002;
      X.push(c[0], c[2]); Y.push(c[1], c[3]);
      if (!recto) { const paso = Math.max(.02, (c[2] - c[0]) / 400, (c[3] - c[1]) / 400); for (let x = c[0]; x < c[2]; x += paso) X.push(x); for (let y = c[1]; y < c[3]; y += paso) Y.push(y); }
      return { c, recto, p };
    });
    if (!X.length) return { xs: [], ys: [], reg: [], areas: [0, 0], nx: 0, ny: 0 };
    const lineas = l => { l.sort((a, b) => a - b); const r = [l[0] - 1]; for (const v of l) if (v - r[r.length - 1] > .004) r.push(v); r.push(l[l.length - 1] + 1); return r; };
    const xs = lineas(X), ys = lineas(Y), nx = xs.length - 1, ny = ys.length - 1, reg = new Int32Array(nx * ny); // -1 sólido, 0 sin visitar, 1 exterior, 2.. recintos
    const cx = i => (xs[i] + xs[i + 1]) / 2, cy = j => (ys[j] + ys[j + 1]) / 2;
    const primero = (l, v) => { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b) >> 1; (l[m] + (l[m + 1] ?? l[m])) / 2 < v ? a = m + 1 : b = m; } return a; };
    for (const { c, recto, p } of cajas)
      for (let j = primero(ys, c[1]); j < ny && cy(j) < c[3]; j++) for (let i = primero(xs, c[0]); i < nx && cx(i) < c[2]; i++)
        if (recto || dentro([cx(i), cy(j)], p)) reg[j * nx + i] = -1;
    const areas = [0];
    for (let s = 0, n = 0; s < reg.length; s++) {
      if (reg[s]) continue;
      n++; areas[n] = 0; reg[s] = n; const pila = [s];
      while (pila.length) {
        const k = pila.pop(), i = k % nx, j = (k - i) / nx;
        areas[n] += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]);
        for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j ? k - nx : -1, j < ny - 1 ? k + nx : -1]) if (q >= 0 && !reg[q]) { reg[q] = n; pila.push(q); }
      }
    }
    return { xs, ys, reg, areas, nx, ny };
  }
  function recinto(g, p) { // recinto cerrado que contiene el punto, con sus medidas a esa altura
    const col = (l, v) => { for (let i = 0; i < l.length - 1; i++) if (v >= l[i] && v < l[i + 1]) return i; return -1; };
    const i = col(g.xs, p[0]), j = col(g.ys, p[1]); if (i < 0 || j < 0) return null;
    const n = g.reg[j * g.nx + i]; if (n < 2) return null;
    let a = i, b = i, c = j, d = j;
    while (g.reg[j * g.nx + a - 1] === n) a--; while (g.reg[j * g.nx + b + 1] === n) b++;
    while (g.reg[(c - 1) * g.nx + i] === n) c--; while (g.reg[(d + 1) * g.nx + i] === n) d++;
    return { n, area: g.areas[n], x0: g.xs[a], x1: g.xs[b + 1], y0: g.ys[c], y1: g.ys[d + 1] };
  }
  function suelo(g) { // todo lo que no es exterior, por filas
    let s = '';
    for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) if (g.reg[j * g.nx + i] !== 1) {
      const x = g.xs[i]; while (i < g.nx && g.reg[j * g.nx + i] !== 1) i++;
      s += `M${x.toFixed(3)} ${g.ys[j].toFixed(3)}H${g.xs[i].toFixed(3)}V${g.ys[j + 1].toFixed(3)}H${x.toFixed(3)}Z`;
    }
    return s;
  }

  /* ---------- cambios: devuelven un plano nuevo, o null si el cambio no cabe ---------- */
  const nuevoId = (lista, letra) => letra + (1 + Math.max(0, ...lista.map(e => +(/\d+$/.exec(e.id) || [0])[0])));
  const huecosDe = (p, id) => p.huecos.filter(h => h.muro === id);
  function cabe(p, w) {
    const L = dist(w.a, w.b);
    return L >= .05 && huecosDe(p, w.id).every(h => h.pos > -.002 && h.pos + h.ancho < L + .002);
  }
  // Mueve un extremo por la dirección del muro; los huecos no cambian de sitio.
  function moverExtremo(p, w, ext, delta) {
    const d = eje(w).d;
    w[ext] = [mm(w[ext][0] + delta[0]), mm(w[ext][1] + delta[1])];
    if (dist(w.a, w.b) < .05 || punto(d, [w.b[0] - w.a[0], w.b[1] - w.a[1]]) <= 0) return false;
    if (ext === 'a') for (const h of huecosDe(p, w.id)) h.pos = mm(h.pos - punto(delta, d));
    w.aprox = true;
    return cabe(p, w);
  }
  function moverMuro(plan, id, delta, estirar) {
    const p = copia(plan), w = p.muros.find(m => m.id === id), e = eje(w), a0 = w.a, b0 = w.b;
    if (estirar) { const k = punto(delta, e.n); delta = [e.n[0] * k, e.n[1] * k]; }
    if (Math.hypot(...delta) < .0005) return p;
    const enlaces = [];
    if (estirar) {
      const cuerpoW = cuerpo(w, p.muros);
      for (const v of [...p.muros]) {
        if (v === w) continue;
        const paralelo = Math.abs(punto(eje(v).d, e.d)) > .95;
        for (const ext of ['a', 'b']) {
          if (distSeg(v[ext], a0, b0) > TOL && (paralelo || distPol(v[ext], cuerpoW) > .02)) continue;
          if (paralelo) { if (Math.min(dist(v[ext], a0), dist(v[ext], b0)) <= TOL) enlaces.push([...v[ext]]); }
          else if (!moverExtremo(p, v, ext, delta)) return null;
        }
      }
      for (const b of p.bloques) if (b.tipo === 'resalte' && distPol([b.x + b.ancho / 2, b.y + b.fondo / 2], cuerpoW) <= Math.max(b.ancho, b.fondo) / 2 + .01) { b.x = mm(b.x + delta[0]); b.y = mm(b.y + delta[1]); }
    }
    w.a = [mm(a0[0] + delta[0]), mm(a0[1] + delta[1])]; w.b = [mm(b0[0] + delta[0]), mm(b0[1] + delta[1])];
    for (const P of enlaces) { // muro alineado que se quedaría suelto: se cierra con un tramo corto
      const Q = [mm(P[0] + delta[0]), mm(P[1] + delta[1])];
      if (!p.muros.some(v => distSeg(P, v.a, v.b) <= TOL && distSeg(Q, v.a, v.b) <= TOL)) p.muros.push({ id: nuevoId(p.muros, 'M'), a: P, b: Q, tipo: w.tipo, grosor: w.grosor, crece: 0, carga: 'sin confirmar', aprox: true });
    }
    return p;
  }
  function alargar(plan, id, ext, cuanto) {
    const p = copia(plan), w = p.muros.find(m => m.id === id), k = ext === 'a' ? -cuanto : cuanto, d = eje(w).d;
    return moverExtremo(p, w, ext, [d[0] * k, d[1] * k]) ? p : null;
  }
  // Tramo libre del muro alrededor de una posición, sin pisar otros huecos.
  function tramo(p, w, centro, salvo) {
    let a = 0, b = dist(w.a, w.b);
    for (const h of huecosDe(p, w.id)) {
      if (h.id === salvo) continue;
      if (h.pos + h.ancho / 2 <= centro) a = Math.max(a, h.pos + h.ancho); else b = Math.min(b, h.pos);
    }
    return [a, b];
  }
  function armarioUnido(p, id) { // muros de armario conectados entre sí
    const g = p.muros.filter(w => w.grupo === 'armario'), s = new Set([id]);
    for (let n = -1; n !== s.size;) { n = s.size; for (const v of g) if (!s.has(v.id) && g.some(w => s.has(w.id) && ['a', 'b'].some(e => distSeg(v[e], w.a, w.b) <= TOL || distSeg(w[e], v.a, v.b) <= TOL))) s.add(v.id); }
    return s;
  }
  function borrarMuros(plan, ids) {
    const p = copia(plan); p.muros = p.muros.filter(w => !ids.has(w.id)); p.huecos = p.huecos.filter(h => !ids.has(h.muro)); return p;
  }

  /* ---------- lectura segura de archivos ---------- */
  const TIPOS_MURO = ['fachada', 'separacion', 'tabique', 'barandilla'], TIPOS_HUECO = ['puerta', 'ventana', 'paso', 'frente'], TIPOS_BLOQUE = ['pilar', 'conducto', 'chimenea', 'resalte', 'armario'];
  const CARGAS = ['sin confirmar', 'de carga', 'no de carga'];
  function validar(p) {
    const num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1000, par = v => Array.isArray(v) && v.length === 2 && v.every(num);
    const exige = (c, t) => { if (!c) throw new Error(t); }, texto = v => typeof v === 'string' ? v.slice(0, 120) : '';
    exige(p && p.formato === 'editor-planos', 'No es un archivo de esta aplicación.');
    exige(p.version === 1, 'El archivo es de otra versión de la aplicación.');
    for (const k of ['muros', 'huecos', 'bloques', 'estancias', 'cotas']) { p[k] ??= []; exige(Array.isArray(p[k]) && p[k].length < 2000 && p[k].every(e => e && typeof e === 'object'), 'Archivo dañado: ' + k + '.'); }
    p.nombre = texto(p.nombre) || 'Plano sin nombre'; delete p.suelos;
    if (!(num(p.alturaTecho) && p.alturaTecho > 1)) p.alturaTecho = 2.5;
    p.notas = Array.isArray(p.notas) ? p.notas.map(String).slice(0, 50) : [];
    p.superficies = Array.isArray(p.superficies) ? p.superficies.filter(s => Array.isArray(s) && s.length === 2).map(s => s.map(String)) : [];
    const ids = new Set(), id = e => { exige(typeof e.id === 'string' && e.id && !ids.has(e.id), 'Archivo dañado: identificador.'); ids.add(e.id); };
    const muros = new Set();
    for (const w of p.muros) { id(w); muros.add(w.id); exige(par(w.a) && par(w.b) && num(w.grosor) && w.grosor > 0 && dist(w.a, w.b) > .001 && TIPOS_MURO.includes(w.tipo), 'Archivo dañado: muro.'); w.crece = Math.sign(w.crece) || 0; if (!CARGAS.includes(w.carga)) w.carga = 'sin confirmar'; }
    for (const h of p.huecos) { id(h); h.nombre = texto(h.nombre); exige(muros.has(h.muro) && num(h.pos) && num(h.ancho) && h.ancho > 0 && TIPOS_HUECO.includes(h.tipo), 'Archivo dañado: hueco.'); if (h.tipo === 'puerta') { h.bisagra = h.bisagra === 'b' ? 'b' : 'a'; h.lado = h.lado < 0 ? -1 : 1; } if (!num(h.alto)) h.alto = null; if (!num(h.antepecho)) h.antepecho = null; }
    for (const b of p.bloques) { id(b); b.nombre = texto(b.nombre); exige([b.x, b.y, b.ancho, b.fondo].every(num) && b.ancho > 0 && b.fondo > 0 && TIPOS_BLOQUE.includes(b.tipo), 'Archivo dañado: elemento.'); }
    p.estancias.forEach((r, i) => { exige(par(r.centro), 'Archivo dañado: estancia.'); r.id = 'R' + (i + 1); r.nombre = texto(r.nombre) || 'Estancia'; for (const k of ['poligono', 'area', 'medidas']) delete r[k]; });
    for (const c of p.cotas) { exige(par(c.a) && par(c.b), 'Archivo dañado: cota.'); c.texto = texto(c.texto); }
    return p;
  }
  return { mas, punto, dist, mm, copia, eje, cuerpo, cercano, distSeg, distPol, rectBloque, polHueco, calcular, recinto, suelo, nuevoId, huecosDe, cabe, moverMuro, alargar, tramo, armarioUnido, borrarMuros, validar, CARGAS };
})();
if (typeof module !== 'undefined') module.exports = Geo;
