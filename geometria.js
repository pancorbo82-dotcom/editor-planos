'use strict';
// Geometría del plano, sin interfaz. Unidades en metros; x hacia la derecha, y hacia abajo.
const Geo = (() => {
  const TOL = .05; // distancia máxima para considerar unidos dos muros
  const mas = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
  const punto = (u, v) => u[0] * v[0] + u[1] * v[1];
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const mm = v => Math.round(v * 1000) / 1000;
  const copia = o => { const { materiales, ...r } = o, c = JSON.parse(JSON.stringify(Array.isArray(o) ? o : r)); if (materiales) c.materiales = materiales; return c; }; // las fotos de materiales no cambian: se comparten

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
  let porque = null; // hueco (o muro) que impide el último cambio rechazado
  const motivo = () => { const r = porque; porque = null; return r; };
  function cabe(p, w) {
    const L = dist(w.a, w.b), h = huecosDe(p, w.id).find(h => h.pos <= -.002 || h.pos + h.ancho >= L + .002);
    if (h || L < .05) porque = h || w;
    return L >= .05 && !h;
  }
  const FIJOS = ['fachada', 'medianera', 'separacion']; // sus puertas y ventanas no se corren solas
  // Si el muro se acorta, las puertas interiores se corren lo justo para seguir cabiendo.
  function acomodar(p, w) {
    if (cabe(p, w)) return true;
    const hs = huecosDe(p, w.id).sort((a, b) => a.pos - b.pos), L = dist(w.a, w.b);
    if (FIJOS.includes(w.tipo) || hs.some(h => h.tipo === 'ventana')) return false;
    const falta = L - hs.reduce((t, h) => t + h.ancho, 0); if (falta < 0) return false;
    const m = Math.min(.06, falta / 2), antes = hs.map(h => h.pos); let x = m;
    for (const h of hs) { h.pos = Math.max(x, h.pos); x = h.pos + h.ancho; }
    x = L - m; for (const h of [...hs].reverse()) { h.pos = mm(Math.min(h.pos, x - h.ancho)); x = h.pos; }
    const o = delante(p, w, PEGADO, FIRMES).find(o => hs.some((h, i) => pisa(h, o) && !pisa({ pos: antes[i], ancho: h.ancho }, o))); if (o) { porque = o.b; return false; } // no se corren hasta quedar tras un pilar
    return cabe(p, w);
  }
  /* Mueve un extremo por la dirección del muro; los huecos no cambian de sitio mientras quepan.
     Devuelve false si no cabe y 'nulo' si el muro se queda sin longitud. Un muro sin huecos puede darse la vuelta. */
  function moverExtremo(p, w, ext, delta) {
    const d = eje(w).d, L0 = dist(w.a, w.b), hs = huecosDe(p, w.id);
    w[ext] = [mm(w[ext][0] + delta[0]), mm(w[ext][1] + delta[1])]; w.aprox = true;
    const L = punto(d, [w.b[0] - w.a[0], w.b[1] - w.a[1]]);
    if (L < .05) {
      if (hs.length) { porque = hs[0]; return false; }
      if (L > -.05) return 'nulo';
      w.crece = w.crece ? -w.crece : 0; return true;
    }
    if (hs.length === 1 && hs[0].tipo === 'frente') { // el frente ocupa siempre todo el ancho del armario
      const a = hs[0].ancho + L - L0; if (a < .3) { porque = hs[0]; return false; }
      hs[0].ancho = mm(a); return true;
    }
    if (ext === 'a') for (const h of hs) h.pos = mm(h.pos - punto(delta, d));
    return acomodar(p, w);
  }
  const cruce = (p, d, w) => { // corte de la recta p+d con la línea del muro w
    const e = eje(w), z = punto(d, e.n); return Math.abs(z) < .25 ? null : mas(p, d, punto([w.a[0] - p[0], w.a[1] - p[1]], e.n) / z);
  };
  function moverMuro(plan, id, delta, estirar) {
    const e = eje(plan.muros.find(m => m.id === id));
    if (estirar) { const k = punto(delta, e.n); delta = [e.n[0] * k, e.n[1] * k]; }
    return moverGrupo(plan, new Set([id]), delta, estirar);
  }
  /* Mueve a la vez muros, huecos, elementos y nombres. Con estirar, los muros no elegidos que tocan a los
     elegidos se alargan o acortan, y los elegidos siguen apoyados en los que no se mueven. */
  function moverGrupo(plan, ids, delta, estirar) {
    const p = copia(plan), S = p.muros.filter(w => ids.has(w.id)), antes = copia(S), viejos = plan.muros;
    if (Math.hypot(...delta) < .0005) return p;
    porque = null; const enlaces = [], resaltes = new Set();
    if (estirar) {
      for (const w of antes) {
        const c = cuerpo(w, viejos); for (const b of p.bloques) if (b.tipo === 'resalte' && !ids.has(b.id) && distPol(ejesBloque(b).c, c) <= Math.max(b.ancho, b.fondo) / 2 + .01) resaltes.add(b);
      }
      for (const v of [...p.muros]) {
        if (ids.has(v.id)) continue;
        const dv = eje(v).d, v0 = copia(v);
        for (const ext of ['a', 'b']) {
          let hecho = false;
          for (const w of antes) {
            const e = eje(w), paralelo = Math.abs(punto(dv, e.d)) > .95, toca = distSeg(v0[ext], w.a, w.b) <= TOL;
            if (paralelo) { if (toca && Math.min(dist(v0[ext], w.a), dist(v0[ext], w.b)) <= TOL && Math.abs(punto(delta, e.n)) > .0005) enlaces.push({ P: [...v0[ext]], w }); continue; }
            if (hecho || !toca && distPol(v0[ext], cuerpo(w, viejos)) > .02) continue;
            const k = punto(delta, e.n) / punto(dv, e.n); hecho = true;
            if (Math.abs(k) <= .0005 || FIJOS.includes(v.tipo) && !FIJOS.includes(w.tipo)) continue; // un tabique se desliza sobre la fachada, no la arrastra
            const ok = moverExtremo(p, v, ext, [dv[0] * k, dv[1] * k]); if (!ok) return null;
            if (ok === 'nulo') { p.muros = p.muros.filter(m => m !== v); break; }
          }
          if (!p.muros.includes(v)) break;
        }
      }
    }
    S.forEach((w, i) => { // extremos propios: siguen sobre los muros fijos a los que tocan
      const { a, b } = antes[i], e = eje(antes[i]), a1 = mas(a, delta, 1), b1 = mas(b, delta, 1); let na = a1, nb = b1;
      const esquina = q => antes.some(v => v.id !== w.id && Math.abs(punto(eje(v).d, e.d)) <= .95 && distSeg(q, v.a, v.b) <= .02), libreA = !esquina(a), libreB = !esquina(b); // la esquina entre dos elegidos viaja con ellos
      if (estirar) for (const v of viejos) if (!ids.has(v.id) && Math.abs(punto(eje(v).d, e.d)) <= .95) { if (libreA && distSeg(a, v.a, v.b) <= .02) na = cruce(a1, e.d, v) || na; if (libreB && distSeg(b, v.a, v.b) <= .02) nb = cruce(b1, e.d, v) || nb; }
      const corre = punto([na[0] - a1[0], na[1] - a1[1]], e.d); for (const h of huecosDe(p, w.id)) h.pos = mm(h.pos - corre);
      w.a = na.map(mm); w.b = nb.map(mm); w.mal = punto([nb[0] - na[0], nb[1] - na[1]], e.d) <= 0;
    });
    for (const w of S) { if (w.mal) { porque = huecosDe(p, w.id)[0] || w; return null; } if (!acomodar(p, w)) return null; }
    S.forEach(w => { delete w.mal; });
    if (estirar) for (const [i, w] of S.entries()) for (const x of ['a', 'b']) { // un tabique no puede acabar delante de una puerta o ventana
      const tapa = (q, l, muros) => { for (const v of muros) if (!ids.has(v.id) && Math.abs(punto(eje(v).d, eje(w).d)) <= .95 && distSeg(q, v.a, v.b) <= .02) { const t = punto([q[0] - v.a[0], q[1] - v.a[1]], eje(v).d), h = l.find(h => h.muro === v.id && t > h.pos + .01 && t < h.pos + h.ancho - .01); if (h) return h; } };
      const h = tapa(w[x], p.huecos, p.muros); if (h && !tapa(antes[i][x], plan.huecos, viejos)) { porque = h; return null; }
    }
    for (const { P, w } of enlaces) { // muro alineado que se quedaría suelto: se cierra con un tramo corto
      const n = eje(w).n, k = punto(delta, n), Q = [mm(P[0] + n[0] * k), mm(P[1] + n[1] * k)];
      if (dist(P, Q) >= .001 && !p.muros.some(v => distSeg(P, v.a, v.b) <= .01 && distSeg(Q, v.a, v.b) <= .01)) p.muros.push({ id: nuevoId(p.muros, 'M'), a: P, b: Q, tipo: w.tipo, grosor: w.grosor, crece: 0, carga: 'sin confirmar', aprox: true, cierre: true, ...(w.grupo ? { grupo: w.grupo } : {}) });
    }
    if (estirar && S.length === 1) { // el muro sobresale del pilar que lo cerraba: se añade el costado
      const w = S[0], e = eje(w), solidos = p.bloques.filter(b => SOLIDOS.includes(b.tipo)).map(rectBloque);
      for (const [P, Q] of [[antes[0].a, w.a], [antes[0].b, w.b]]) {
        const junto = p.muros.some(v => v !== w && Math.abs(punto(eje(v).d, e.d)) < .95 && (distSeg(Q, v.a, v.b) <= TOL || distPol(Q, cuerpo(v, p.muros)) <= .02)) || solidos.some(q => distPol(Q, q) <= .02);
        if (!junto && dist(P, Q) >= .05 && solidos.some(q => distPol(P, q) <= .06)) p.muros.push({ id: nuevoId(p.muros, 'M'), a: P.map(mm), b: [...Q], tipo: w.tipo, grosor: w.grosor, crece: 0, carga: 'sin confirmar', aprox: true, cierre: true, ...(w.grupo ? { grupo: w.grupo } : {}) });
      }
    }
    for (const b of p.bloques) if (ids.has(b.id) || resaltes.has(b)) { b.x = mm(b.x + delta[0]); b.y = mm(b.y + delta[1]); }
    for (const z of p.estancias) if (ids.has(z.id)) z.centro = [mm(z.centro[0] + delta[0]), mm(z.centro[1] + delta[1])];
    for (const h of p.huecos) if (ids.has(h.id) && !ids.has(h.muro)) {
      const w = p.muros.find(m => m.id === h.muro), [a, b] = tramo(p, w, h.pos + h.ancho / 2, h.id); h.pos = mm(Math.max(a, Math.min(b - h.ancho, h.pos + punto(delta, eje(w).d))));
    }
    return p;
  }
  /* ---------- separar y unir tramos ---------- */
  function cortes(p, w) { // uniones en T con otros muros, separadas al menos 50 cm; manda el muro más largo
    const e = eje(w), l = [];
    for (const v of p.muros) if (v !== w && v.grupo !== 'armario' && !v.cierre && Math.abs(punto(eje(v).d, e.d)) < .95) for (const q of [v.a, v.b]) {
      const s = punto([q[0] - w.a[0], q[1] - w.a[1]], e.d); if (distSeg(q, w.a, w.b) <= TOL) l.push({ s, L: eje(v).L });
    }
    const r = []; for (const { s } of l.sort((a, b) => b.L - a.L)) if (s >= .5 && s <= e.L - .5 && r.every(x => Math.abs(x - s) >= .5) && huecosDe(p, w.id).every(h => s <= h.pos + .001 || s >= h.pos + h.ancho - .001)) r.push(s);
    return r.sort((a, b) => a - b);
  }
  const sinHuecos = (p, w, l) => l.filter(s => huecosDe(p, w.id).every(h => s <= h.pos + .001 || s >= h.pos + h.ancho - .001));
  // Corta un muro y los que lo cruzan, para poder borrar solo el trozo que sobra.
  function cortarCruces(plan, id) {
    const w = plan.muros.find(m => m.id === id);
    return separar(plan, new Set([id, ...cruces(plan, w).map(x => x.v.id)]), (p, m) => sinHuecos(p, m, cruces(plan, plan.muros.find(v => v.id === m.id)).filter(x => m.id === id || x.v.id === id).map(x => x.s)).sort((a, b) => a - b));
  }
  function separar(plan, ids, donde = cortes) { // divide cada muro donde empieza otra estancia
    const p = copia(plan); let n = 0;
    for (const w of p.muros.filter(w => ids.has(w.id))) {
      const c = donde(p, w); if (!c.length) continue;
      const d = eje(w).d, fin = w.b, a = w.a, lim = [0, ...c, dist(w.a, w.b)], hs = huecosDe(p, w.id).map(h => ({ h, pos: h.pos }));
      const tramos = lim.slice(1).map((s, i) => { const t = i ? { ...w, id: nuevoId(p.muros, 'M') } : w; if (i) { p.muros.push(t); heredar(p, w.id, t.id); } t.a = i ? mas(a, d, lim[i]).map(mm) : a; t.b = i === lim.length - 2 ? fin : mas(a, d, s).map(mm); return t; });
      for (const { h, pos } of hs) { let i = tramos.length - 1; while (i && pos + h.ancho / 2 < lim[i]) i--; h.muro = tramos[i].id; h.pos = mm(Math.max(0, pos - lim[i])); }
      n += c.length;
    }
    return n ? p : null;
  }
  const vecino = (p, w) => p.muros.find(v => v !== w && v.tipo === w.tipo && v.grosor === w.grosor && v.crece * punto(eje(v).d, eje(w).d) > w.crece - .5 && v.crece * punto(eje(v).d, eje(w).d) < w.crece + .5 && v.grupo === w.grupo && Math.abs(punto(eje(v).d, eje(w).d)) > .9999 && Math.min(dist(v.a, w.a), dist(v.a, w.b), dist(v.b, w.a), dist(v.b, w.b)) <= .01);
  function unir(plan, id) { // junta el muro con los tramos alineados del mismo tipo
    const p = copia(plan), w = p.muros.find(m => m.id === id); let v, n = 0;
    while ((v = vecino(p, w))) {
      const d = eje(w).d, a0 = w.a, s = q => punto([q[0] - a0[0], q[1] - a0[1]], d), pt = [w.a, w.b, v.a, v.b].sort((x, y) => s(x) - s(y)), igual = punto(eje(v).d, d) > 0, base = s(pt[0]);
      for (const h of p.huecos) if (h.muro === w.id) h.pos = mm(h.pos - base); else if (h.muro === v.id) {
        h.pos = mm((igual ? s(v.a) + h.pos : s(v.a) - h.pos - h.ancho) - base); h.muro = w.id;
        if (!igual) { if (h.bisagra) h.bisagra = h.bisagra === 'a' ? 'b' : 'a'; if (h.lado) h.lado = -h.lado; }
      }
      if (v.carga !== w.carga) w.carga = [v.carga, w.carga].includes('de carga') ? 'de carga' : 'sin confirmar';
      w.a = pt[0]; w.b = pt[3]; p.muros = p.muros.filter(m => m !== v); n++;
    }
    return n ? p : null;
  }
  // Lleva un extremo a cualquier punto: así se inclina el muro. Los huecos conservan su distancia al otro extremo.
  function llevarExtremo(plan, id, ext, q) {
    const p = copia(plan), w = p.muros.find(m => m.id === id), L0 = dist(w.a, w.b); porque = null; w[ext] = q.map(mm); const L = dist(w.a, w.b); if (L < .1) return null;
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
      const o = punto(w.a, u), s = Math.sign(punto(e.n, u)); const f = [o + e.lo * s, o + e.hi * s]; r.push({ x: Math.min(...f), s: -1 }, { x: Math.max(...f), s: 1 });
    }
    return r;
  }
  // Un mueble solo se apoya en la cara vista; un pilar o un conducto también puede ir dentro del muro.
  const MUEBLES = ['armario', 'chimenea', 'cocina'];
  /* Muebles de cocina: la espalda a la pared más cercana y el lado, al mueble de al lado. quieto: solo ajusta lo que ya está cerca, sin girar */
  function arrimar(b, p, tol, quieto) {
    let m = { ...b }, pared = null, min = quieto ? 0 : Math.max(tol, .9); const c0 = ejesBloque(b).c, banda = q => [q.cocina.z, q.cocina.z + q.cocina.alto + q.cocina.canto], junto = p.bloques.filter(q => q.tipo === 'cocina' && q.cocina && q.id !== b.id);
    if (!quieto && !b.cocina.isla) for (const w of p.muros) { const e = eje(w), s = punto([c0[0] - w.a[0], c0[1] - w.a[1]], e.d), k = punto([c0[0] - w.a[0], c0[1] - w.a[1]], e.n); if (s < -.05 || s > e.L + .05) continue; const d = k > e.hi ? k - e.hi : k < e.lo ? e.lo - k : 0; if (d < min) { const q = k > (e.lo + e.hi) / 2 ? 1 : -1; min = d; pared = { n: [e.n[0] * q, e.n[1] * q], o: mas(w.a, e.n, q > 0 ? e.hi : e.lo) }; } }
    const mueve = (d, x) => { m.x = mm(m.x + d[0] * x); m.y = mm(m.y + d[1] * x); };
    if (pared) { const g = Math.atan2(-pared.n[0], pared.n[1]) * 180 / Math.PI; m.giro = Math.round(((g % 360) + 360) % 360 * 100) / 100; const { c, v } = ejesBloque(m); mueve(v, punto(pared.o, v) + m.fondo / 2 - punto(c, v)); }
    const r = pegar(m, p.muros, tol); m = r.b; let pegado = r.pegado || !!pared; const { u, v } = ejesBloque(m), [z0, z1] = banda(m), lado = q => { const R = rectBloque(q), a = R.map(k => punto(k, u)), b = R.map(k => punto(k, v)); return [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)]; };
    const rectos = junto.filter(q => { const k = Math.abs(punto(ejesBloque(q).v, v)); return k > .999 || k < .001; }), otros = rectos.map(lado), mismos = rectos.filter(q => { const [a, b] = banda(q); return a < z1 - .01 && b > z0 + .01; }).map(lado); let A = lado(m);
    const ajusta = (dir, i, o, pares) => { let mejor = tol; for (const q of otros) if (q[o] < A[o + 1] + .01 && q[o + 1] > A[o] - .01) for (const [j, k] of pares) { const d = q[i + j] - A[i + k]; if (Math.abs(d) < Math.abs(mejor)) mejor = d; } if (Math.abs(mejor) < tol) { mueve(dir, mejor); pegado = true; A = lado(m); } };
    ajusta(u, 0, 2, [[0, 1], [1, 0], [0, 0], [1, 1]]); if (!r.pegado && !pared) ajusta(v, 2, 0, [[0, 0], [1, 1], [0, 1]]);
    if (!quieto) { // si el sitio está ocupado, al lado
      const l = mismos.filter(q => q[2] < A[3] - .03 && q[3] > A[2] + .03), choca = x => l.some(q => q[0] < x + m.ancho - .003 && q[1] > x + .003); if (choca(A[0])) { const x = l.flatMap(q => [q[1], q[0] - m.ancho]).filter(x => !choca(x) && Fogon().choques({ ...p, bloques: [] }, { ...m, x: m.x + u[0] * (x - A[0]), y: m.y + u[1] * (x - A[0]) }, Geo) !== 'muro').sort((a, b) => Math.abs(a - A[0]) - Math.abs(b - A[0]))[0]; if (x !== undefined) mueve(u, x - A[0]); }
    } return { b: m, pegado };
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
      for (const f of caras(muros, p, q, s - t / 2 - .02, s + t / 2 + .02)) for (const lado of [-1, 1]) { if (MUEBLES.includes(b.tipo) && f.s === lado) continue; const x = f.x - (o + lado * l / 2); if (Math.abs(x) < Math.abs(mejor)) { mejor = x; mov[i] = x; pegado = true; } }
    });
    m.x = mm(m.x + u[0] * mov[0] + v[0] * mov[1]); m.y = mm(m.y + u[1] * mov[0] + v[1] * mov[1]); return { b: m, pegado };
  }
  // Cambia el tamaño tirando de una esquina (i, j = -1 o 1) o de un lado (la otra es 0); lo opuesto no se mueve.
  function estirarBloque(b, i, j, p, muros, tol) {
    const { c, u, v } = ejesBloque(b), fijo = mas(mas(c, u, -i * b.ancho / 2), v, -j * b.fondo / 2), m = { ...b };
    const lado = (dir, otra, s, largo, t) => {
      let f = punto(p, dir); const k = punto(c, otra); let min = tol, red = true;
      for (const { x, s: z } of caras(muros, dir, otra, k - t / 2, k + t / 2)) if (!(MUEBLES.includes(b.tipo) && z === s) && Math.abs(x - punto(p, dir)) < min) { min = Math.abs(x - punto(p, dir)); f = x; red = false; }
      const l = (f - punto(fijo, dir)) * s; return Math.max(.03, Math.min(10, red ? Math.round(l * 100) / 100 : mm(l)));
    };
    if (i) m.ancho = lado(u, v, i, b.ancho, b.fondo); if (j) m.fondo = lado(v, u, j, b.fondo, b.ancho);
    const n = mas(mas(fijo, u, i * m.ancho / 2), v, j * m.fondo / 2); m.x = mm(n[0] - m.ancho / 2); m.y = mm(n[1] - m.fondo / 2); return m;
  }
  function alargar(plan, id, ext, cuanto) {
    const p = copia(plan), w = p.muros.find(m => m.id === id), k = ext === 'a' ? -cuanto : cuanto, d = eje(w).d;
    porque = null; if (dist(w.a, w.b) + cuanto < .05) { porque = huecosDe(p, id)[0] || w; return null; }
    return moverExtremo(p, w, ext, [d[0] * k, d[1] * k]) === true ? p : null;
  }
  // Elementos fijos situados junto a un muro, con el trozo de muro que ocupan (x0 a x1).
  const PEGADO = .05, FIRMES = ['pilar', 'conducto', 'chimenea'], OBSTACULOS = [...FIRMES, 'resalte']; // un resalte avisa, pero no frena
  function delante(p, w, hasta, tipos = OBSTACULOS) {
    const e = eje(w), r = [];
    for (const b of p.bloques) if (tipos.includes(b.tipo)) {
      const q = rectBloque(b).map(z => [z[0] - w.a[0], z[1] - w.a[1]]), x = q.map(z => punto(z, e.d)), y = q.map(z => punto(z, e.n));
      const x0 = Math.min(...x), x1 = Math.max(...x); if (x1 > .001 && x0 < e.L - .001 && Math.max(Math.min(...y) - e.hi, e.lo - Math.max(...y)) < hasta) r.push({ b, x0, x1, lejos: Math.max(Math.min(...y) - e.hi, e.lo - Math.max(...y)) });
    }
    return r;
  }
  const pisa = (h, o) => Math.min(h.pos + h.ancho, o.x1) - Math.max(h.pos, o.x0) > .01;
  function cruces(p, w) { // puntos donde otros muros lo atraviesan de lado a lado
    const e = eje(w), l = [];
    for (const v of p.muros) if (v !== w) {
      const f = eje(v), z = e.d[0] * f.d[1] - e.d[1] * f.d[0]; if (Math.abs(z) < .1) continue;
      const q = [v.a[0] - w.a[0], v.a[1] - w.a[1]], s = (q[0] * f.d[1] - q[1] * f.d[0]) / z, t = (q[0] * e.d[1] - q[1] * e.d[0]) / z;
      if (s > w.grosor / 2 + v.grosor / 2 && s < e.L - w.grosor / 2 - v.grosor / 2 && t > v.grosor / 2 + w.grosor / 2 && t < f.L - v.grosor / 2 - w.grosor / 2) l.push({ s, v, p: mas(w.a, e.d, s) });
    }
    return l;
  }
  /* Lo que conviene revisar. No impide seguir trabajando: se marca en el plano hasta que se arregla. */
  function conflictos(p) {
    const l = [];
    for (const h of p.huecos) {
      const w = h.tipo !== 'frente' && p.muros.find(m => m.id === h.muro); if (!w) continue;
      const e = eje(w), c = mas(mas(w.a, e.d, h.pos + h.ancho / 2), e.n, (e.lo + e.hi) / 2);
      const o = delante(p, w, h.tipo === 'ventana' ? PEGADO : .6, h.tipo === 'ventana' ? OBSTACULOS : [...OBSTACULOS, 'armario']).filter(o => pisa(h, o)).sort((a, b) => a.lejos - b.lejos)[0];
      if (o) l.push({ tipo: o.lejos < PEGADO ? 'tapado' : 'paso', p: c, ids: [h.id, o.b.id], h, b: o.b });
    }
    p.muros.forEach(w => { for (const x of cruces(p, w)) if (w.id < x.v.id) l.push({ tipo: 'cruce', p: x.p, ids: [w.id, x.v.id] }); });
    return l;
  }
  // Tramo libre del muro alrededor de una posición, sin pisar otros huecos ni quedar tras un pilar.
  function tramo(p, w, centro, salvo) {
    let a = 0, b = dist(w.a, w.b);
    for (const h of huecosDe(p, w.id)) {
      if (h.id === salvo) continue;
      if (h.pos + h.ancho / 2 <= centro) a = Math.max(a, h.pos + h.ancho); else b = Math.min(b, h.pos);
    }
    if (p.huecos.find(h => h.id === salvo)?.tipo !== 'frente') for (const o of delante(p, w, PEGADO, FIRMES)) if ((o.x0 + o.x1) / 2 <= centro) a = Math.max(a, o.x1); else b = Math.min(b, o.x0);
    return [a, b];
  }
  const solidosDe = p => p.bloques.filter(b => SOLIDOS.includes(b.tipo)).map(rectBloque);
  /* Un armario por cada frente: sitio que ocupa y tabiques propios. Si le falta algún lado, o ese lado es un
     muro de la vivienda, se mide hasta lo primero que se encuentra. Lo que comparte con otro armario no es suyo. */
  function armarios(p) {
    const g = calcular(p), l = [];
    for (const h of p.huecos) {
      const w = h.tipo === 'frente' && p.muros.find(m => m.id === h.muro); if (!w) continue;
      const e = eje(w), c = mas(w.a, e.d, h.pos + h.ancho / 2);
      const r = [1, -1].map(s => ({ s, r: recinto(g, mas(c, e.n, s * (Math.max(e.hi, -e.lo) + .05))) })).filter(x => x.r && !p.estancias.some(z => recinto(g, z.centro)?.n === x.r.n)).sort((a, b) => a.r.area - b.r.area)[0];
      l.push({ h, w, e, c, r });
    }
    for (const x of l) {
      const { w, e, c, h } = x, solo = x.r && l.every(y => y === x || y.r?.r.n !== x.r.r.n), recto = Math.abs(e.d[0] * e.d[1]) < 1e-6; let s, centro, ancho, fondo;
      if (solo && recto) {
        const r = x.r.r, hz = Math.abs(e.d[0]) > .5; s = x.r.s; centro = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2]; ancho = hz ? r.x1 - r.x0 : r.y1 - r.y0; fondo = hz ? r.y1 - r.y0 : r.x1 - r.x0;
      } else {
        const pols = p.muros.filter(m => m !== w).map(m => cuerpo(m, p.muros)).concat(solidosDe(p));
        const rayo = (q, dir, max) => { for (let t = 0; t < max; t += .01) if (pols.some(z => distPol(mas(q, dir, t), z) <= .001)) return t; return max; };
        const propio = z => p.muros.some(m => m !== w && m.grupo === 'armario' && [m.a, m.b].some(q => distSeg(q, w.a, w.b) <= TOL) && punto([(m.a[0] + m.b[0]) / 2 - c[0], (m.a[1] + m.b[1]) / 2 - c[1]], e.n) * z > .05);
        const v = [1, -1].map(z => { const borde = z > 0 ? e.hi : -e.lo; return { z, borde, t: rayo(mas(c, e.n, z * (borde + .02)), [e.n[0] * z, e.n[1] * z], 3) + .02, p: propio(z) }; }).sort((a, b) => b.p - a.p || a.t - b.t)[0];
        s = v.z; fondo = v.t > 1.2 ? .55 : v.t;
        const m = mas(c, e.n, s * (v.borde + fondo / 2)), izq = rayo(m, [-e.d[0], -e.d[1]], h.pos + h.ancho / 2), der = rayo(m, e.d, e.L - h.pos - h.ancho / 2);
        ancho = izq + der; centro = mas(m, e.d, (der - izq) / 2);
      }
      const f = [-e.n[0] * s, -e.n[1] * s], o = mas(centro, f, w.grosor / 2); fondo = mm(fondo + w.grosor); ancho = mm(ancho); // f: hacia dónde abre
      Object.assign(x, { b: { tipo: 'armario', nombre: '', x: mm(o[0] - ancho / 2), y: mm(o[1] - fondo / 2), ancho, fondo, giro: Math.round(((Math.atan2(f[1], f[0]) * 180 / Math.PI - 90 + 360) % 360) * 100) / 100, ...(h.puertas ? { puertas: { ...h.puertas } } : {}), ...(h.interior ? { interior: structuredClone(h.interior) } : {}) } }); x.pol = rectBloque(x.b);
    }
    const frentes = new Set(l.map(x => x.w.id));
    for (const x of l) x.muros = new Set([x.w.id, ...p.muros.filter(m => { const q = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2]; return m.grupo === 'armario' && !frentes.has(m.id) && distPol(q, x.pol) <= .07 && l.every(y => y === x || distPol(q, y.pol) > .07); }).map(m => m.id)]);
    return l;
  }
  function armarioDe(p, id) { // el armario al que pertenece un muro
    const l = armarios(p), m = p.muros.find(w => w.id === id), q = m && [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2];
    return l.find(x => x.muros.has(id)) || (m?.grupo === 'armario' && l.find(x => distPol(q, x.pol) <= .07)) || null;
  }
  const armarioUnido = (p, id) => armarioDe(p, id)?.muros || new Set([id]);
  // Convierte un armario empotrado en un elemento suelto, para moverlo entero. Los vecinos no cambian.
  function soltarArmario(plan, id) {
    const p = copia(plan), x = armarioDe(p, id); if (!x) return null;
    const b = { id: nuevoId(p.bloques, 'E'), ...x.b }; p.bloques.push(b);
    return { plan: borrarMuros(p, x.muros), ids: [b.id] };
  }
  /* Puertas de un armario: puertas = { modo: 'corredera', n: hojas, giros: 'id…' }. Lo que falta es automático. Las hojas van de izquierda
     a derecha, vistas de frente; b: dónde tiene la bisagra (i, d); plano: 0 detrás y 1 delante, en correderas. */
  const HOJAS_ARMARIO = { abatible: [1, 12, .5], corredera: [2, 6, .9] }, SOLAPE = .03;
  function hojasArmario(puertas, L) {
    const q = puertas || {}, corre = q.modo === 'corredera', [min, max, l0] = HOJAS_ARMARIO[corre ? 'corredera' : 'abatible'], n = Math.max(min, Math.min(max, q.n || Math.round(L / l0))), l = L / n;
    return Array.from({ length: n }, (_, i) => corre ? { x0: Math.max(0, i * l - SOLAPE / 2), x1: Math.min(L, (i + 1) * l + SOLAPE / 2), plano: i % 2 } : { x0: i * l, x1: (i + 1) * l, b: q.giros?.[i] || (i % 2 ? 'd' : 'i') });
  }
  function limpiarPuertas(q) {
    if (!q || typeof q !== 'object') return null; const corre = q.modo === 'corredera', [min, max] = HOJAS_ARMARIO[corre ? 'corredera' : 'abatible'], n = Math.round(q.n), r = {}; if (corre) r.modo = 'corredera'; if (n >= min && n <= max) r.n = n; if (!corre && typeof q.giros === 'string' && /^[id]{1,12}$/.test(q.giros)) r.giros = q.giros; return Object.keys(r).length ? r : null;
  }
  const Cosas = () => typeof Objetos !== 'undefined' ? Objetos : require('./objetos.js');
  const Fogon = () => typeof Cocina !== 'undefined' ? Cocina : require('./cocina.js');
  const Dentro = () => typeof Interiores !== 'undefined' ? Interiores : require('./interiores.js');
  /* Hueco para el interior: o, esquina izquierda de delante (vista de frente); der, hacia la derecha; dentro, hacia el fondo; ancho y fondo libres;
     paso: por dónde se entra, de izquierda a derecha; estorba(x0, x1): fondo libre de ese trozo si hay un pilar o un muro. */
  function sitioInterior(p, e, lista) {
    const hueco = e.tipo === 'frente', w = hueco && p.muros.find(m => m.id === e.muro), x = hueco && (lista || armarios(p)).find(x => x.h.id === e.id); if (hueco && !x) return null; const b = hueco ? x.b : e, { c, u, v } = ejesBloque(b), canto = hueco ? .002 : .016, W = b.ancho - 2 * canto, F = b.fondo - (hueco ? w.grosor + .004 : .01), o = mas(mas(c, u, canto - b.ancho / 2), v, b.fondo / 2 - (hueco ? w.grosor : 0)), dentro = [-v[0], -v[1]];
    const pols = hueco ? [...solidosDe(p), ...p.muros.filter(m => m !== w).map(m => cuerpo(m, p.muros))] : []; let paso = [0, W]; if (hueco) { const k = eje(w), a = mas(w.a, k.d, e.pos), z = mas(a, k.d, e.ancho); paso = [a, z].map(q => punto([q[0] - o[0], q[1] - o[1]], u)).sort((m, n) => m - n); }
    const estorba = (x0, x1) => { for (let t = .03; t < F - .02; t += .02) for (let s = x0 + .025; s < x1 - .02; s += .04) { const q = mas(mas(o, u, s), dentro, t); if (pols.some(z => distPol(q, z) <= .001)) return Math.max(0, t - .025); } return F; };
    return { o, der: u, dentro, ancho: W, fondo: F, paso, estorba };
  }
  // Cada armario con su propio frente: así cambiar el fondo de uno no afecta al de al lado.
  function separarFrentes(p) {
    for (const w of [...p.muros]) {
      const hs = huecosDe(p, w.id).filter(h => h.tipo === 'frente').sort((a, b) => a.pos - b.pos); if (hs.length < 2) continue;
      const e = eje(w), fin = w.b, a = w.a, lim = [0];
      for (let i = 1; i < hs.length; i++) {
        const x0 = hs[i - 1].pos + hs[i - 1].ancho, x1 = hs[i].pos; let x = (x0 + x1) / 2;
        for (const v of p.muros) if (v !== w && Math.abs(punto(eje(v).d, e.d)) < .95) for (const q of [v.a, v.b]) { const s = punto([q[0] - a[0], q[1] - a[1]], e.d); if (distSeg(q, a, fin) <= TOL && s >= x0 - .01 && s <= x1 + .01) x = s; }
        lim.push(x);
      }
      hs.forEach((h, i) => { const t = i ? { ...w, id: nuevoId(p.muros, 'A') } : w; if (i) { p.muros.push(t); heredar(p, w.id, t.id); t.a = mas(a, e.d, lim[i]).map(mm); } t.b = i === hs.length - 1 ? fin : mas(a, e.d, lim[i + 1]).map(mm); h.muro = t.id; h.pos = mm(h.pos - lim[i]); });
    }
    return p;
  }
  /* Comprueba si la hoja de una puerta empotrada cabe dentro del muro. Los armazones comerciales piden
     una pared acabada de 9 cm como mínimo. */
  const CAJON_MIN = .09;
  function cajon(p, h) {
    const w = p.muros.find(m => m.id === h.muro), e = eje(w), l = h.ancho / h.hojas, r = [], medio = (e.lo + e.hi) / 2;
    const lineas = p.muros.filter(m => Math.abs(punto(eje(m).d, e.d)) > .999 && Math.abs(punto([m.a[0] - w.a[0], m.a[1] - w.a[1]], e.n)) < .03);
    const lados = h.hojas === 2 ? [-1, 1] : [h.bisagra === 'a' ? -1 : 1]; let sitio = true, solido = null;
    for (const s of lados) for (let t = .02; t < l - .01; t += .02) {
      const q = mas(w.a, e.d, (s < 0 ? h.pos : h.pos + h.ancho) + s * t);
      if (!lineas.some(m => { const x = punto([q[0] - m.a[0], q[1] - m.a[1]], eje(m).d); return x > -.01 && x < eje(m).L + .01 && huecosDe(p, m.id).every(z => z.id === h.id || x < z.pos || x > z.pos + z.ancho); })) sitio = false;
      solido ||= p.bloques.find(b => SOLIDOS.includes(b.tipo) && distPol(mas(q, e.n, medio), rectBloque(b)) < .01);
    }
    if (!sitio) r.push('sitio'); if (solido) r.push(solido.tipo);
    if (w.grosor < CAJON_MIN - .0005) r.push('fino'); if (w.carga === 'de carga') r.push('carga');
    return r;
  }
  /* Lo contrario de soltarArmario: fija el mueble en su sitio con un frente y los costados que falten.
     Los lados que ya tocan un muro o un pilar no se duplican. */
  function fijarArmario(plan, id) {
    const p = copia(plan), b = p.bloques.find(x => x.id === id), { c, u, v } = ejesBloque(b), g = Math.min(.1, b.fondo / 3), A = b.ancho / 2, F = b.fondo / 2, nuevos = [];
    p.bloques = p.bloques.filter(x => x !== b);
    const pt = (x, y) => mas(mas(c, u, x), v, y), solidos = p.bloques.filter(x => SOLIDOS.includes(x.tipo)).map(rectBloque), base = [...p.muros];
    const apoyo = (x, y, dir) => { const q = pt(x, y); const w = base.find(m => Math.abs(punto(eje(m).d, dir)) < .5 && distPol(q, cuerpo(m, base)) <= .03); return w || (solidos.some(z => distPol(q, z) <= .03) ? 'solido' : null); };
    const lados = [-1, 1].map(s => ({ s, w: apoyo(s * A, F - g / 2, u), fondo: apoyo(s * A, 0, u) }));
    const x = lados.map(({ s, w }) => w ? s * A : s * (A - g / 2)), yF = F - g / 2;
    const nuevo = (a, z) => { const w = { id: nuevoId(p.muros, 'A'), a: a.map(mm), b: z.map(mm), tipo: 'tabique', grosor: mm(g), crece: 0, carga: 'sin confirmar', aprox: true, grupo: 'armario' }; p.muros.push(w); nuevos.push(w); return w; };
    const hasta = (q, w, dir) => w && w !== 'solido' ? cruce(q, dir, w) || q : q;
    const atras = apoyo(0, -F, v), yB = atras ? -F : -F + g / 2;
    const f = nuevo(hasta(pt(x[0], yF), lados[0].w, u), hasta(pt(x[1], yF), lados[1].w, u));
    lados.forEach(({ w, fondo }, i) => { if (!w || !fondo) nuevo(pt(x[i], yF), hasta(pt(x[i], yB), atras, v)); });
    if (atras && atras !== 'solido') { // el muro del fondo no cubre todo el armario: se prolonga con un tramo propio
      const t = [atras.a, atras.b].sort((m, n) => punto(m, u) - punto(n, u)), o = punto(c, u);
      if (punto(t[0], u) > o + x[0] + .03) nuevo(cruce(pt(x[0], yB), v, atras) || pt(x[0], yB), t[0]);
      if (punto(t[1], u) < o + x[1] - .03) nuevo(t[1], cruce(pt(x[1], yB), v, atras) || pt(x[1], yB));
    }
    if (!atras) nuevo(hasta(pt(x[0], yB), lados[0].fondo, u), hasta(pt(x[1], yB), lados[1].fondo, u));
    const m = Math.min(.12, b.ancho / 6), ini = punto([pt(-A, yF)[0] - f.a[0], pt(-A, yF)[1] - f.a[1]], u);
    const h = { id: nuevoId(p.huecos, 'H'), tipo: 'frente', nombre: '', muro: f.id, pos: mm(ini + m), ancho: mm(b.ancho - 2 * m), alto: null, antepecho: null, ...(b.puertas ? { puertas: { ...b.puertas } } : {}), ...(b.interior ? { interior: structuredClone(b.interior) } : {}) }; p.huecos.push(h);
    return { plan: p, id: h.id };
  }
  function borrarMuros(plan, ids) {
    const p = copia(plan); p.muros = p.muros.filter(w => !ids.has(w.id)); p.huecos = p.huecos.filter(h => !ids.has(h.muro)); return p;
  }

  /* ---------- lectura segura de archivos ---------- */
  const TIPOS_MURO = ['fachada', 'medianera', 'separacion', 'interior', 'tabique', 'cartonyeso', 'trasdosado', 'mampara', 'murete', 'barandilla'], TIPOS_HUECO = ['puerta', 'ventana', 'paso', 'frente'], TIPOS_BLOQUE = ['pilar', 'conducto', 'chimenea', 'chimenea', 'resalte', 'armario', 'cocina'];
  const APERTURAS = { puerta: ['abatible', 'corredera', 'empotrada', 'fija', 'vaiven', 'plegable', 'acordeon', 'pivotante'], ventana: ['', 'abatible', 'corredera', 'fija', 'oscilobatiente', 'basculante', 'proyectante', 'guillotina', 'plegable'] };
  const MATERIALES = { puerta: ['madera', 'maderacristal', 'aluminio', 'pvc', 'blindada'], ventana: ['', 'aluminio', 'pvc', 'madera'] };
  // Al cambiar de tipo, conserva lo que siga teniendo sentido y completa lo demás.
  const CRISTAL = ['aluminio', 'pvc', 'maderacristal'];
  function hojasDe(h) { // números de hojas posibles según la forma de abrir
    if (h.apertura === 'plegable') return [2, 3, 4];
    if (h.tipo === 'puerta') return h.apertura === 'corredera' && CRISTAL.includes(h.material) ? [1, 2, 3, 4] : ['abatible', 'vaiven', 'corredera', 'empotrada'].includes(h.apertura) ? [1, 2] : [1];
    return h.apertura === 'corredera' ? [2, 3, 4] : ['fija', 'guillotina'].includes(h.apertura) ? [1] : ['', 'abatible'].includes(h.apertura) ? [1, 2, 3, 4] : [1, 2, 3];
  }
  function completarHueco(h) {
    const A = APERTURAS[h.tipo], M = MATERIALES[h.tipo];
    if (h.tipo === 'frente' && h.puertas) { h.puertas = limpiarPuertas(h.puertas); if (!h.puertas) delete h.puertas; } else delete h.puertas;
    const dentro = h.tipo === 'frente' && Dentro().limpiar(h.interior); if (dentro) h.interior = dentro; else delete h.interior;
    if (!A) { delete h.apertura; delete h.material; delete h.hojas; return h; }
    if (!A.includes(h.apertura)) h.apertura = A[0]; if (!M.includes(h.material)) h.material = M[0];
    const H = hojasDe(h), n = Math.round(h.hojas) || (h.tipo === 'ventana' ? 2 : 1); h.hojas = H.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
    if (!(h.desigual === true && h.tipo === 'puerta' && h.apertura === 'abatible' && h.hojas === 2)) delete h.desigual;
    h.bisagra = h.bisagra === 'b' ? 'b' : 'a'; h.lado = h.lado < 0 ? -1 : 1; return h;
  }
  /* Pinturas y suelos: base = { 'suelo:E1': acabado, 'M3:s+:E1': acabado… }; zonas = trozos con otro acabado dentro de una superficie */
  function limpiarAcabados(a) {
    const obj = v => v && typeof v === 'object' && !Array.isArray(v), f = x => { if (!obj(x) || typeof x.m !== 'string' || !/^[a-z0-9_]{1,60}$/.test(x.m)) return null; return { m: x.m, ...(/^#[0-9a-f]{6}$/i.test(x.c) ? { c: x.c.toLowerCase() } : {}), ...(x.g ? { g: 1 } : {}), ...(typeof x.e === 'number' && x.e >= .1 && x.e <= 10 && x.e !== 1 ? { e: x.e } : {}) }; }, r = { base: {}, zonas: [] }, num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1000;
    if (!obj(a)) return r; for (const [k, v] of Object.entries(obj(a.base) ? a.base : {}).slice(0, 5000)) { const x = f(v); if (x && /^[\w:+-]{1,80}$/.test(k) && k !== '__proto__') r.base[k] = x; }
    for (const z of Array.isArray(a.zonas) ? a.zonas.slice(0, 1000) : []) { const x = f(z?.f); if (x && typeof z.id === 'string' && /^\w{1,20}$/.test(z.id) && /^[\w:+-]{1,80}$/.test(z.sup) && typeof z.est === 'string' && [z.x0, z.x1, z.y0, z.y1].every(num) && z.x1 > z.x0 && z.y1 > z.y0) r.zonas.push({ id: z.id, sup: z.sup, est: z.est.slice(0, 40), x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1, f: x }); }
    for (const d of ['formas', 'tiradores', 'cristales']) { const F = obj(a[d]) ? Object.entries(a[d]).slice(0, 5000).filter(([k, v]) => typeof v === 'string' && /^[a-z0-9]{1,20}(#[0-9a-f]{6})?$/.test(v) && /^[\w:+-]{1,80}$/.test(k) && k !== '__proto__') : []; if (F.length) r[d] = Object.fromEntries(F); }
    return r;
  }
  function heredar(p, de, a) { // al partir un muro, el trozo nuevo conserva su pintura
    for (const k of Object.keys(p.acabados?.base || {})) if (k.startsWith(de + ':')) p.acabados.base[a + k.slice(de.length)] = { ...p.acabados.base[k] };
  }
  function olvidar(p) { // quita lo que era de muros, bloques o estancias que ya no existen
    if (p.objetos) p.objetos = Cosas().limpiar(p.objetos, new Set(p.bloques.map(b => b.id))); if (!p.acabados) return p; const ids = new Set([...p.muros, ...p.bloques, ...p.estancias, ...p.huecos].map(e => e.id)), vive = s => s.split(':').every(x => /^(suelo|techo|pared|puerta|marco|ventana|armario|interior|tirador|asa|cristal|luna|mampara|mueble|encimera|salpicadero|zocalo|electro|fregadero|grifo|vitrina|[se][+-])$/.test(x) || ids.has(x));
    for (const k of Object.keys(p.acabados.base)) if (!vive(k)) delete p.acabados.base[k]; for (const d of ['formas', 'tiradores', 'cristales']) for (const k of Object.keys(p.acabados[d] || {})) if (!vive(k)) delete p.acabados[d][k]; p.acabados.zonas = p.acabados.zonas.filter(z => ids.has(z.est) && vive(z.sup)); return p;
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
    if (p.acabados !== undefined) p.acabados = limpiarAcabados(p.acabados);
    if (p.materiales !== undefined) { const nn = (v, a, b) => typeof v === 'number' && v >= a && v <= b, vistos = new Set(); p.materiales = (Array.isArray(p.materiales) ? p.materiales : []).slice(0, 60).filter(m => m && typeof m.id === 'string' && /^mio\d{1,6}$/.test(m.id) && !vistos.has(m.id) && vistos.add(m.id) && typeof m.img === 'string' && m.img.length < 4e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(m.img) && Array.isArray(m.mide) && m.mide.length === 2 && m.mide.every(v => nn(v, .01, 30))).map(m => ({ id: m.id, nombre: String(m.nombre || 'Mi material').slice(0, 40), mide: [...m.mide], brillo: nn(m.brillo, 0, 1) ? m.brillo : .5, medio: Array.isArray(m.medio) && m.medio.length === 3 && m.medio.every(v => nn(v, 0, 1)) ? [...m.medio] : [.5, .5, .5], img: m.img })); if (!p.materiales.length) delete p.materiales; }
    if (p.exterior !== undefined) { // orientación, vista y sol de la vista en 3D
      const x = p.exterior || {}, g = (v, d) => num(v) ? ((v % 360) + 360) % 360 : d; p.exterior = { vista: typeof x.vista === 'string' && /^[a-z0-9_]{0,60}$/.test(x.vista) ? x.vista : '', norte: g(x.norte, 0), giro: g(x.giro, 0), sol: g(x.sol, 215), altura: num(x.altura) ? Math.min(80, Math.max(0, x.altura)) : 38, lamparas: x.lamparas !== false };
    }
    p.notas = Array.isArray(p.notas) ? p.notas.map(String).slice(0, 50) : [];
    p.superficies = Array.isArray(p.superficies) ? p.superficies.filter(s => Array.isArray(s) && s.length === 2).map(s => s.map(String)) : [];
    const ids = new Set(), id = e => { exige(typeof e.id === 'string' && e.id && !ids.has(e.id), 'Archivo dañado: identificador.'); ids.add(e.id); };
    const muros = new Set();
    for (const w of p.muros) { id(w); muros.add(w.id); exige(par(w.a) && par(w.b) && num(w.grosor) && w.grosor > 0 && dist(w.a, w.b) > .001 && TIPOS_MURO.includes(w.tipo), 'Archivo dañado: muro.'); w.crece = Math.sign(w.crece) || 0; if (!CARGAS.includes(w.carga)) w.carga = 'sin confirmar'; if (!(num(w.alto) && w.alto > 0)) delete w.alto; }
    for (const h of p.huecos) { id(h); h.nombre = texto(h.nombre); exige(muros.has(h.muro) && num(h.pos) && num(h.ancho) && h.ancho > 0 && TIPOS_HUECO.includes(h.tipo), 'Archivo dañado: hueco.'); completarHueco(h); if (!num(h.alto)) h.alto = null; if (!num(h.antepecho)) h.antepecho = null; }
    for (const b of p.bloques) { id(b); b.nombre = texto(b.nombre); exige([b.x, b.y, b.ancho, b.fondo].every(num) && b.ancho > 0 && b.fondo > 0 && TIPOS_BLOQUE.includes(b.tipo), 'Archivo dañado: elemento.'); if (!num(b.giro)) b.giro = 0; const q = b.tipo === 'armario' && limpiarPuertas(b.puertas); if (q) b.puertas = q; else delete b.puertas; const d = b.tipo === 'armario' && Dentro().limpiar(b.interior); if (d) b.interior = d; else delete b.interior; const k = b.tipo === 'cocina' && Fogon().limpiar(b.cocina); exige(b.tipo !== 'cocina' || k, 'Archivo dañado: mueble de cocina.'); if (k) b.cocina = k; else delete b.cocina; }
    if (p.objetos !== undefined) p.objetos = Cosas().limpiar(p.objetos, new Set(p.bloques.map(b => b.id)));
    p.estancias.forEach((r, i) => { exige(par(r.centro), 'Archivo dañado: estancia.'); r.id = 'R' + (i + 1); r.nombre = texto(r.nombre) || 'Estancia'; for (const k of ['poligono', 'area', 'medidas']) delete r[k]; if (!(r.real && typeof r.real === 'object')) delete r.real; });
    for (const c of p.cotas) { exige(par(c.a) && par(c.b), 'Archivo dañado: cota.'); c.texto = texto(c.texto); }
    return separarFrentes(p);
  }
  return { olvidar, limpiarAcabados, mas, punto, dist, mm, copia, eje, cuerpo, libre, angulo, cercano, distSeg, distPol, dentro, ejesBloque, rectBloque, polHueco, calcular, recinto, suelo, nuevoId, huecosDe, cabe,
    motivo, delante, cruces, conflictos, cortarCruces, armarios, separarFrentes, cajon, moverMuro, moverGrupo, cortes, separar, vecino, unir, fijarArmario, alargar, llevarExtremo, girarMuro, iman, alinear, pegar, arrimar, estirarBloque, tramo, armarioUnido, soltarArmario, borrarMuros, completarHueco, hojasDe, hojasArmario, limpiarPuertas, sitioInterior, CRISTAL, validar, CARGAS, APERTURAS, MATERIALES };
})();
if (typeof module !== 'undefined') module.exports = Geo;
