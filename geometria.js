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
  /* Uniones como en un plano de arquitectura: los muros se juntan en su línea de referencia y cada extremo
     se corta con la cara más lejana del otro muro. Así la esquina o la T quedan limpias en cualquier ángulo. */
  function union(p, dir, w, muros) { // muro no paralelo que toca el extremo p, con sus caras lejana y cercana
    let mejor = null;
    for (const v of muros) {
      if (v === w || v.id === w.id) continue;
      const e = eje(v), q = punto(dir, e.n); if (Math.abs(q) < .25) continue;
      const r = [p[0] - v.a[0], p[1] - v.a[1]], s = punto(r, e.d), o = punto(r, e.n);
      if (Math.abs(o) > .02 || s < -.02 || s > e.L + .02) continue;
      const lejos = q > 0 ? e.hi : e.lo, cerca = q > 0 ? e.lo : e.hi, k = (lejos - o) / q;
      if (!mejor || k > mejor.k) mejor = { k, q, o, lejos, cerca, n: e.n };
    }
    return mejor;
  }
  function cuerpo(w, muros) {
    const { d, n, lo, hi } = eje(w), corte = (p, dir, c) => {
      const u = union(p, dir, w, muros), q = mas(p, n, c); if (!u) return q;
      const k = (u.lejos - u.o - c * punto(n, u.n)) / u.q; return mas(q, dir, Math.max(-1, Math.min(1, k)));
    };
    const m = [-d[0], -d[1]];
    return [corte(w.a, m, lo), corte(w.b, d, lo), corte(w.b, d, hi), corte(w.a, m, hi)];
  }
  // Longitud libre: la que se mide con el metro, entre las caras de los muros a los que se une.
  function libre(w, muros) {
    const { L, d } = eje(w); let r = L;
    for (const [p, dir] of [[w.a, [-d[0], -d[1]]], [w.b, d]]) { const u = union(p, dir, w, muros); if (u) r += Math.min(0, (u.cerca - u.o) / u.q); }
    return Math.max(0, r);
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
  const ejesBloque = b => { const g = (b.giro || 0) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g); return { c: [b.x + b.ancho / 2, b.y + b.fondo / 2], u: [c, s], v: [-s, c] }; };
  const rectBloque = b => { const { c, u, v } = ejesBloque(b); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => mas(mas(c, u, i * b.ancho / 2), v, j * b.fondo / 2)); };
  function polHueco(h, w) {
    const { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho);
    return [mas(p, n, lo), mas(q, n, lo), mas(q, n, hi), mas(p, n, hi)];
  }

  /* Superficies: rejilla formada por las propias aristas de los muros. Es exacta con muros rectos;
     los inclinados se aproximan con pasos de 2 cm. Los huecos cuentan como cerrados. */
  const SOLIDOS = ['pilar', 'conducto', 'resalte'];
  function calcular(plan) {
    const pols = plan.muros.map(w => cuerpo(w, plan.muros)).concat(plan.bloques.filter(b => SOLIDOS.includes(b.tipo)).map(rectBloque));
    const esRecto = p => p.every((q, i) => { const z = p[(i + 1) % 4]; return Math.abs(q[0] - z[0]) < .002 || Math.abs(q[1] - z[1]) < .002; });
    const oblicuo = pols.filter(p => !esRecto(p)).reduce((t, p) => t + Math.max(...p.map(q => q[0])) - Math.min(...p.map(q => q[0])) + Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1])), 0), paso = Math.max(.02, oblicuo / 800);
    const X = [], Y = [], cajas = pols.map(p => {
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]), c = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const recto = esRecto(p);
      X.push(c[0], c[2]); Y.push(c[1], c[3]);
      if (!recto) { for (let x = c[0]; x < c[2]; x += paso) X.push(x); for (let y = c[1]; y < c[3]; y += paso) Y.push(y); }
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
  const cruce = (p, d, w) => { // corte de la recta p+d con la línea del muro w
    const e = eje(w), z = punto(d, e.n); return Math.abs(z) < .25 ? null : mas(p, d, punto([w.a[0] - p[0], w.a[1] - p[1]], e.n) / z);
  };
  function moverMuro(plan, id, delta, estirar) {
    const p = copia(plan), w = p.muros.find(m => m.id === id), e = eje(w), a0 = w.a, b0 = w.b, huecos0 = huecosDe(p, id).map(h => h.pos);
    if (estirar) { const k = punto(delta, e.n); delta = [e.n[0] * k, e.n[1] * k]; }
    if (Math.hypot(...delta) < .0005) return p;
    const enlaces = [], a1 = mas(a0, delta, 1), b1 = mas(b0, delta, 1); let na = a1, nb = b1;
    if (estirar) {
      const cuerpoW = cuerpo(w, p.muros);
      // Los extremos propios siguen apoyados en los muros oblicuos a los que tocan.
      for (const v of p.muros) if (v !== w) {
        if (Math.abs(punto(eje(v).d, e.d)) > .95) continue;
        if (distSeg(a0, v.a, v.b) <= .02) na = cruce(a1, e.d, v) || na;
        if (distSeg(b0, v.a, v.b) <= .02) nb = cruce(b1, e.d, v) || nb;
      }
      for (const v of [...p.muros]) {
        if (v === w) continue;
        const dv = eje(v).d, paralelo = Math.abs(punto(dv, e.d)) > .95;
        for (const ext of ['a', 'b']) {
          if (distSeg(v[ext], a0, b0) > TOL && (paralelo || distPol(v[ext], cuerpoW) > .02)) continue;
          if (paralelo) { if (Math.min(dist(v[ext], a0), dist(v[ext], b0)) <= TOL) enlaces.push([...v[ext]]); }
          else { const k = punto(delta, e.n) / punto(dv, e.n); if (!moverExtremo(p, v, ext, [dv[0] * k, dv[1] * k])) { if (!v.cierre || huecosDe(p, v.id).length) return null; p.muros = p.muros.filter(m => m !== v); break; } }
        }
      }
      for (const b of p.bloques) if (b.tipo === 'resalte' && distPol(ejesBloque(b).c, cuerpoW) <= Math.max(b.ancho, b.fondo) / 2 + .01) { b.x = mm(b.x + delta[0]); b.y = mm(b.y + delta[1]); }
    }
    const corre = punto([na[0] - a1[0], na[1] - a1[1]], e.d); huecosDe(p, id).forEach((h, i) => { h.pos = mm(huecos0[i] - corre); });
    w.a = na.map(mm); w.b = nb.map(mm); if (punto([nb[0] - na[0], nb[1] - na[1]], e.d) <= 0 || !cabe(p, w)) return null;
    for (const P of enlaces) { // muro alineado que se quedaría suelto: se cierra con un tramo corto
      const Q = [mm(P[0] + delta[0]), mm(P[1] + delta[1])];
      if (!p.muros.some(v => distSeg(P, v.a, v.b) <= TOL && distSeg(Q, v.a, v.b) <= TOL)) p.muros.push({ id: nuevoId(p.muros, 'M'), a: P, b: Q, tipo: w.tipo, grosor: w.grosor, crece: 0, carga: 'sin confirmar', aprox: true, cierre: true, ...(w.grupo ? { grupo: w.grupo } : {}) });
    }
    if (estirar && w.grupo === 'armario') { // el frente sobresale del pilar que lo cerraba: se añade el costado
      const solidos = p.bloques.filter(b => SOLIDOS.includes(b.tipo)).map(rectBloque);
      for (const [P, Q] of [[a0, w.a], [b0, w.b]]) {
        const junto = p.muros.some(v => v !== w && Math.abs(punto(eje(v).d, e.d)) < .95 && (distSeg(Q, v.a, v.b) <= TOL || distPol(Q, cuerpo(v, p.muros)) <= .02)) || solidos.some(q => distPol(Q, q) <= .02);
        if (!junto && dist(P, Q) >= .05 && solidos.some(q => distPol(P, q) <= .06)) p.muros.push({ id: nuevoId(p.muros, 'M'), a: P.map(mm), b: [...Q], tipo: w.tipo, grosor: w.grosor, crece: 0, carga: 'sin confirmar', aprox: true, cierre: true, grupo: 'armario' });
      }
    }
    return p;
  }
  // Lleva un extremo a cualquier punto: así se inclina el muro. Los huecos conservan su distancia al otro extremo.
  function llevarExtremo(plan, id, ext, q) {
    const p = copia(plan), w = p.muros.find(m => m.id === id), L0 = dist(w.a, w.b); w[ext] = q.map(mm); const L = dist(w.a, w.b); if (L < .1) return null;
    if (ext === 'a') for (const h of huecosDe(p, id)) h.pos = mm(h.pos + L - L0);
    w.aprox = true; return cabe(p, w) ? p : null;
  }
  const angulo = w => { const d = eje(w).d; return ((-Math.atan2(d[1], d[0]) * 180 / Math.PI) % 180 + 180) % 180; }; // 0 horizontal, 90 vertical
  function girarMuro(plan, id, grados) { // gira alrededor de su centro hasta el ángulo pedido
    const p = copia(plan), w = p.muros.find(m => m.id === id), e = eje(w), c = mas(w.a, e.d, e.L / 2); let g = -grados * Math.PI / 180, d = [Math.cos(g), Math.sin(g)];
    if (punto(d, e.d) < 0) d = [-d[0], -d[1]];
    w.a = mas(c, d, -e.L / 2).map(mm); w.b = mas(c, d, e.L / 2).map(mm); return p;
  }

  /* ---------- imanes ---------- */
  const enCuerpo = (q, v, muros) => distPol(q, cuerpo(v, muros));
  /* Punto de unión para el extremo de un muro. Solo hay una posición válida por muro: su línea de referencia.
     desde: el otro extremo, para enderezar a 0, 45 o 90 grados. */
  function iman(muros, p, desde, r, paso, salvo) {
    const otros = muros.filter(v => v.id !== salvo); let dir = null;
    if (desde && dist(p, desde) > .05) {
      const a = Math.atan2(p[1] - desde[1], p[0] - desde[0]), z = Math.round(a / (Math.PI / 4)) * Math.PI / 4;
      if (Math.abs(a - z) < .07) dir = [Math.cos(z), Math.sin(z)].map(v => Math.abs(v) < 1e-9 ? 0 : v);
    }
    let q = null, min = r;
    for (const v of otros) for (const e of [v.a, v.b]) if (dist(p, e) < min && !(desde && dist(e, desde) < .1)) { min = dist(p, e); q = { p: [...e], unido: v.id }; }
    const recto = dir && mas(desde, dir, punto([p[0] - desde[0], p[1] - desde[1]], dir));
    if (q && (!dir || distSeg(q.p, desde, mas(desde, dir, 100)) < .02)) return { p: q.p.map(mm), unido: q.unido };
    let c = null; min = r;
    for (const v of otros) {
      const l = enCuerpo(recto || p, v, muros); if (l >= min) continue;
      const s = recto ? cruce(desde, dir, v) : cercano(p, v.a, v.b);
      if (!s || distSeg(s, v.a, v.b) > .02 || (desde && dist(s, desde) < .1) || (recto && punto([s[0] - desde[0], s[1] - desde[1]], dir) <= 0)) continue;
      min = l; c = { p: s.map(mm), unido: v.id };
    }
    if (c) return c;
    if (q) return { p: q.p.map(mm), unido: q.unido };
    const red = v => Math.round(v / paso) * paso;
    if (recto) { const l = Math.max(paso, red(dist(recto, desde))); return { p: mas(desde, dir, l).map(mm) }; }
    return { p: p.map(v => mm(red(v))) };
  }
  // Desplazamiento que alinea un muro con otro paralelo cercano, medido sobre su normal.
  function alinear(plan, w, k, tol) {
    const e = eje(w); let mejor = k, min = tol;
    for (const v of plan.muros) if (v.id !== w.id && Math.abs(punto(eje(v).d, e.d)) > .9998) { const o = punto([v.a[0] - w.a[0], v.a[1] - w.a[1]], e.n); if (Math.abs(o - k) < min) { min = Math.abs(o - k); mejor = o; } }
    return mejor;
  }
  // Caras de muros perpendiculares a la dirección u, cerca del tramo [t0, t1] de la dirección v.
  function caras(muros, u, v, t0, t1) {
    const r = [];
    for (const w of muros) {
      const e = eje(w); if (Math.abs(punto(e.d, u)) > .01) continue;
      const a = punto(w.a, v), b = punto(w.b, v); if (Math.max(a, b) < t0 || Math.min(a, b) > t1) continue;
      const o = punto(w.a, u), s = Math.sign(punto(e.n, u)); r.push(o + e.lo * s, o + e.hi * s);
    }
    return r;
  }
  // Pega un elemento a las caras de los muros próximos. Junto a un muro inclinado, además se gira con él.
  function pegar(b, muros, tol) {
    const m = { ...b }; let cerca = null, min = tol;
    for (const w of muros) { const pol = cuerpo(w, muros), l = Math.min(...rectBloque(m).map(q => distPol(q, pol)), distPol(ejesBloque(m).c, pol)); if (l < min) { min = l; cerca = w; } }
    if (cerca) {
      const g = -angulo(cerca), a = m.giro || 0, z = g + Math.round((a - g) / 90) * 90;
      if (Math.abs(((g % 90) + 90) % 90) > .5 || Math.abs(((a % 90) + 90) % 90) > .5) m.giro = Math.round((((z % 360) + 360) % 360) * 100) / 100;
    }
    let pegado = false; const { c, u, v } = ejesBloque(m), mov = [0, 0];
    [[u, v, m.ancho, m.fondo], [v, u, m.fondo, m.ancho]].forEach(([p, q, l, t], i) => {
      const o = punto(c, p), s = punto(c, q); let mejor = tol;
      for (const f of caras(muros, p, q, s - t / 2 - .02, s + t / 2 + .02)) for (const lado of [-1, 1]) { const x = f - (o + lado * l / 2); if (Math.abs(x) < Math.abs(mejor)) { mejor = x; mov[i] = x; pegado = true; } }
    });
    m.x = mm(m.x + u[0] * mov[0] + v[0] * mov[1]); m.y = mm(m.y + u[1] * mov[0] + v[1] * mov[1]); return { b: m, pegado };
  }
  // Cambia el tamaño tirando de una esquina (i, j = -1 o 1); la esquina opuesta no se mueve.
  function estirarBloque(b, i, j, p, muros, tol) {
    const { c, u, v } = ejesBloque(b), fijo = mas(mas(c, u, -i * b.ancho / 2), v, -j * b.fondo / 2), m = { ...b };
    const lado = (dir, otra, s, largo, t) => {
      let f = punto(p, dir); const k = punto(c, otra); let min = tol, red = true;
      for (const x of caras(muros, dir, otra, k - t / 2, k + t / 2)) if (Math.abs(x - punto(p, dir)) < min) { min = Math.abs(x - punto(p, dir)); f = x; red = false; }
      const l = (f - punto(fijo, dir)) * s; return Math.max(.03, Math.min(10, red ? Math.round(l * 100) / 100 : mm(l)));
    };
    m.ancho = lado(u, v, i, b.ancho, b.fondo); m.fondo = lado(v, u, j, b.fondo, b.ancho);
    const n = mas(mas(fijo, u, i * m.ancho / 2), v, j * m.fondo / 2); m.x = mm(n[0] - m.ancho / 2); m.y = mm(n[1] - m.fondo / 2); return m;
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
  // Convierte un armario empotrado en elementos sueltos, uno por cada frente, para moverlos enteros.
  function soltarArmario(plan, id) {
    const p = copia(plan), ids = armarioUnido(p, id), g = calcular(p), nuevos = [];
    for (const h of p.huecos) {
      if (h.tipo !== 'frente' || !ids.has(h.muro)) continue;
      const w = p.muros.find(m => m.id === h.muro), e = eje(w), c = mas(w.a, e.d, h.pos + h.ancho / 2);
      const lados = [1, -1].map(s => ({ s, r: recinto(g, mas(c, e.n, s * (Math.max(e.hi, -e.lo) + .05))) })).filter(x => x.r && !p.estancias.some(z => recinto(g, z.centro)?.n === x.r.n)).sort((a, b) => a.r.area - b.r.area);
      if (!lados.length) continue;
      const { s, r } = lados[0], hz = Math.abs(e.d[0]) > .5, ancho = mm(hz ? r.x1 - r.x0 : r.y1 - r.y0), fondo = mm((hz ? r.y1 - r.y0 : r.x1 - r.x0) + w.grosor);
      const m = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], o = mas(m, e.n, -s * w.grosor / 2), f = [-e.n[0] * s, -e.n[1] * s]; // f: hacia dónde abre
      p.bloques.push({ id: nuevoId(p.bloques, 'E'), tipo: 'armario', nombre: '', x: mm(o[0] - ancho / 2), y: mm(o[1] - fondo / 2), ancho, fondo, giro: Math.round((Math.atan2(f[1], f[0]) * 180 / Math.PI - 90 + 360) % 360) });
      nuevos.push(p.bloques[p.bloques.length - 1].id);
    }
    if (!nuevos.length) return null;
    return { plan: borrarMuros(p, ids), ids: nuevos };
  }
  function borrarMuros(plan, ids) {
    const p = copia(plan); p.muros = p.muros.filter(w => !ids.has(w.id)); p.huecos = p.huecos.filter(h => !ids.has(h.muro)); return p;
  }

  /* ---------- lectura segura de archivos ---------- */
  const TIPOS_MURO = ['fachada', 'medianera', 'separacion', 'interior', 'tabique', 'cartonyeso', 'trasdosado', 'mampara', 'murete', 'barandilla'], TIPOS_HUECO = ['puerta', 'ventana', 'paso', 'frente'], TIPOS_BLOQUE = ['pilar', 'conducto', 'chimenea', 'resalte', 'armario'];
  const APERTURAS = { puerta: ['abatible', 'corredera', 'empotrada', 'fija'], ventana: ['', 'abatible', 'corredera', 'fija'] };
  const MATERIALES = { puerta: ['madera', 'aluminio', 'pvc', 'blindada'], ventana: ['', 'aluminio', 'pvc', 'madera'] };
  // Al cambiar de tipo, conserva lo que siga teniendo sentido y completa lo demás.
  function completarHueco(h) {
    const A = APERTURAS[h.tipo], M = MATERIALES[h.tipo];
    if (!A) { delete h.apertura; delete h.material; delete h.hojas; return h; }
    if (!A.includes(h.apertura)) h.apertura = A[0]; if (!M.includes(h.material)) h.material = M[0];
    h.hojas = Math.max(1, Math.min(h.tipo === 'puerta' ? 2 : 4, Math.round(h.hojas) || (h.tipo === 'ventana' ? 2 : 1)));
    h.bisagra = h.bisagra === 'b' ? 'b' : 'a'; h.lado = h.lado < 0 ? -1 : 1; return h;
  }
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
    for (const w of p.muros) { id(w); muros.add(w.id); exige(par(w.a) && par(w.b) && num(w.grosor) && w.grosor > 0 && dist(w.a, w.b) > .001 && TIPOS_MURO.includes(w.tipo), 'Archivo dañado: muro.'); w.crece = Math.sign(w.crece) || 0; if (!CARGAS.includes(w.carga)) w.carga = 'sin confirmar'; if (!(num(w.alto) && w.alto > 0)) delete w.alto; }
    for (const h of p.huecos) { id(h); h.nombre = texto(h.nombre); exige(muros.has(h.muro) && num(h.pos) && num(h.ancho) && h.ancho > 0 && TIPOS_HUECO.includes(h.tipo), 'Archivo dañado: hueco.'); completarHueco(h); if (!num(h.alto)) h.alto = null; if (!num(h.antepecho)) h.antepecho = null; }
    for (const b of p.bloques) { id(b); b.nombre = texto(b.nombre); exige([b.x, b.y, b.ancho, b.fondo].every(num) && b.ancho > 0 && b.fondo > 0 && TIPOS_BLOQUE.includes(b.tipo), 'Archivo dañado: elemento.'); if (!num(b.giro)) b.giro = 0; }
    p.estancias.forEach((r, i) => { exige(par(r.centro), 'Archivo dañado: estancia.'); r.id = 'R' + (i + 1); r.nombre = texto(r.nombre) || 'Estancia'; for (const k of ['poligono', 'area', 'medidas']) delete r[k]; if (!(r.real && typeof r.real === 'object')) delete r.real; });
    for (const c of p.cotas) { exige(par(c.a) && par(c.b), 'Archivo dañado: cota.'); c.texto = texto(c.texto); }
    return p;
  }
  return { mas, punto, dist, mm, copia, eje, cuerpo, libre, angulo, cercano, distSeg, distPol, dentro, ejesBloque, rectBloque, polHueco, calcular, recinto, suelo, nuevoId, huecosDe, cabe,
    moverMuro, alargar, llevarExtremo, girarMuro, iman, alinear, pegar, estirarBloque, tramo, armarioUnido, soltarArmario, borrarMuros, completarHueco, validar, CARGAS, APERTURAS, MATERIALES };
})();
if (typeof module !== 'undefined') module.exports = Geo;
