'use strict';
/* Del plano al volumen, sin interfaz. Devuelve caras planas (o: esquina, U y V: lados unitarios, w y h: medidas, n: normal)
   en metros: x hacia la derecha, y hacia arriba, z hacia abajo del plano. */
const Volumen = (() => {
  const G = typeof Geo !== 'undefined' ? Geo : require('./geometria.js');
  // Alturas de partida cuando el plano no las indica. Se cuentan en «supuestas» para poder avisar.
  const I = typeof Interiores !== 'undefined' ? Interiores : require('./interiores.js');
  const K = typeof Cocina !== 'undefined' ? Cocina : require('./cocina.js');
  const ALTO = { puerta: 2.03, paso: 2.1, frente: 2.4, barandilla: 1.05, murete: 1, mampara: 2, armario: 2.4, antepecho: 1, ventana: 1.1, ventanal: 2.1 };
  const BAJOS = ['barandilla', 'murete', 'mampara'];
  const recto = p => p.every((q, i) => { const z = p[(i + 1) % 4]; return Math.abs(q[0] - z[0]) < .002 || Math.abs(q[1] - z[1]) < .002; });

  function alturas(h, H) { // [desde, hasta] del hueco y si alguna medida es supuesta
    const tope = H - .02;
    if (h.tipo === 'ventana') {
      const corrido = /ventanal|balconera/i.test(h.nombre), a = h.antepecho ?? (corrido ? 0 : ALTO.antepecho), v = h.alto ?? (corrido ? ALTO.ventanal : ALTO.ventana);
      return { z0: Math.min(a, tope - .1), z1: Math.min(a + v, tope), supuesta: h.alto === null || h.antepecho === null };
    }
    return { z0: 0, z1: Math.min(h.alto ?? ALTO[h.tipo], tope), supuesta: h.alto === null && h.tipo !== 'frente' };
  }

  function crear(plan) {
    const H = plan.alturaTecho, g = G.calcular(plan), caras = [], vidrios = [], supuestas = [];
    const alto = w => BAJOS.includes(w.tipo) ? Math.min(w.alto ?? ALTO[w.tipo], H) : Math.min(w.alto ?? H, H);
    const columna = (l, v) => { if (v < l[0] || v >= l[l.length - 1]) return -1; let a = 0, b = l.length - 2; while (a < b) { const m = (a + b + 1) >> 1; l[m] <= v ? a = m : b = m - 1; } return a; };
    const region = (x, y) => { const i = columna(g.xs, x), j = columna(g.ys, y); return i < 0 || j < 0 ? 1 : g.reg[j * g.nx + i]; };
    const huecos = new Map(plan.huecos.map(h => { const a = alturas(h, H); if (a.supuesta) supuestas.push(h.id); return [h.id, a]; }));

    // Estancias abiertas al exterior: las que tienen barandilla no llevan techo.
    const abiertas = new Set();
    for (const w of plan.muros) if (w.tipo === 'barandilla') {
      const e = G.eje(w), c = G.mas(w.a, e.d, e.L / 2);
      for (const t of [e.lo - .05, e.hi + .05]) { const p = G.mas(c, e.n, t), r = region(...p); if (r > 1) abiertas.add(r); }
    }

    // Carpintería: a qué puerta, ventana o armario pertenece cada cara, y por qué lado (s+ s-) se ve. veta: pieza tumbada.
    let el = null; const tiradores = [], dueArm = (mat, x) => mat === 'armario' ? x.id + ':t' : '';
    const cara = (o, U, V, w, h, n, mat, reg = 0, due = '', lado = '', veta = 0) => { // orienta los lados para que U × V siga la normal
      if (w < .001 || h < .001) return;
      const c = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
      const q = c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0 ? { o, U, V, w, h, n, mat, reg, due } : { o, U: V, V: U, w: h, h: w, n, mat, reg, due }; if (el) Object.assign(q, el, { lado, veta }); else if (mat === 'armario' && due) Object.assign(q, { el: due.split(':')[0], cat: 'armario', lado: '', veta: 0 }); caras.push(q);
    };
    // Une celdas iguales en rectángulos lo más grandes posible.
    function juntar(nx, ny, clave, emite) {
      const visto = new Uint8Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = visto[j * nx + i] ? '' : clave(i, j); if (!k) continue;
        let a = i + 1; while (a < nx && !visto[j * nx + a] && clave(a, j) === k) a++;
        let b = j + 1; fila: for (; b < ny; b++) for (let x = i; x < a; x++) if (visto[b * nx + x] || clave(x, b) !== k) break fila;
        for (let y = j; y < b; y++) visto.fill(1, y * nx + i, y * nx + a);
        emite(i, j, a, b, k);
      }
    }

    // Dueño de una cara: el muro o bloque y su lado (s+ s- los largos, e+ e- los extremos). Sirve para recordar su pintura.
    const lados = new Map(); for (const w of plan.muros) { const e = G.eje(w); lados.set(w, [w.id, e.d, e.n]); } for (const b of plan.bloques) { const e = G.ejesBloque(b); lados.set(b, [b.id, e.u, e.v]); }
    const dueno = (x, a, b) => { const [id, d, n] = lados.get(x), k = a * n[0] + b * n[1]; return id + (Math.abs(k) > .7 ? (k > 0 ? ':s+' : ':s-') : a * d[0] + b * d[1] > 0 ? ':e+' : ':e-'); };

    /* Suelos y techos */
    juntar(g.nx, g.ny, (i, j) => { const r = g.reg[j * g.nx + i]; return r === 1 || r === undefined ? '' : String(r); }, (i, j, a, b, k) => {
      const x = g.xs[i], z = g.ys[j], w = g.xs[a] - x, h = g.ys[b] - z, r = +k;
      cara([x, 0, z], [1, 0, 0], [0, 0, 1], w, h, [0, 1, 0], abiertas.has(r) ? 'terraza' : 'suelo', Math.max(r, 0));
      if (!abiertas.has(r)) cara([x, H, z], [1, 0, 0], [0, 0, 1], w, h, [0, -1, 0], 'techo', Math.max(r, 0));
    });

    /* Muros rectos y bloques: rejilla de celdas llenas; solo se dibujan las caras entre lleno y vacío. */
    const llenos = [], sueltos = [];
    for (const w of plan.muros) {
      const pol = G.cuerpo(w, plan.muros), z1 = alto(w), mat = w.tipo === 'mampara' ? 'mampara' : BAJOS.includes(w.tipo) ? 'exterior' : 'pared';
      const cortes = G.huecosDe(plan, w.id).map(h => ({ pol: G.polHueco(h, w), ...huecos.get(h.id), h }));
      (mat !== 'mampara' && recto(pol) ? llenos : sueltos).push({ x: w, w, pol, z1, mat, cortes });
    }
    for (const b of plan.bloques) { if (b.interior || b.tipo === 'cocina') continue; // los muebles de cocina y los armarios diseñados por dentro se montan más abajo, con tableros
      const pol = G.rectBloque(b), mat = b.tipo === 'armario' ? 'armario' : 'pared', z1 = b.tipo === 'armario' ? Math.min(ALTO.armario, H) : H;
      (recto(pol) ? llenos : sueltos).push({ x: b, pol, z1, mat, cortes: [] });
    }
    const caja = p => [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))];
    const lineas = l => { l.sort((a, b) => a - b); const r = []; for (const v of l) if (!r.length || v - r[r.length - 1] > .002) r.push(v); return r; };
    const X = [], Y = [], Z = [0, H];
    for (const s of llenos) { for (const p of [s.pol, ...s.cortes.map(c => c.pol)]) { const c = caja(p); X.push(c[0], c[2]); Y.push(c[1], c[3]); } Z.push(s.z1); for (const c of s.cortes) Z.push(c.z0, c.z1); }
    const xs = lineas(X), ys = lineas(Y), zs = lineas(Z), nx = xs.length - 1, ny = ys.length - 1, nz = zs.length - 1;
    if (nx > 0 && ny > 0) {
      const V = new Uint16Array(nx * ny * nz), en = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : V[(k * ny + j) * nx + i];
      const cx = xs.slice(1).map((v, i) => (v + xs[i]) / 2), cy = ys.slice(1).map((v, i) => (v + ys[i]) / 2), cz = zs.slice(1).map((v, i) => (v + zs[i]) / 2);
      const dentro = (c, x, y) => x > c[0] && x < c[2] && y > c[1] && y < c[3];
      for (const [num, s] of llenos.entries()) {
        const c = caja(s.pol), hs = s.cortes.map(q => ({ c: caja(q.pol), z0: q.z0, z1: q.z1 }));
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (dentro(c, cx[i], cy[j])) for (let k = 0; k < nz; k++) {
          if (cz[k] > s.z1 || hs.some(h => cz[k] > h.z0 && cz[k] < h.z1 && dentro(h.c, cx[i], cy[j]))) continue;
          const q = (k * ny + j) * nx + i; if (!V[q] || llenos[V[q] - 1].mat !== 'pared') V[q] = num + 1;
        }
      }
      const reg = new Int32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) reg[j * nx + i] = region(cx[i], cy[j]);
      const zona = (i, j) => i < 0 || j < 0 || i >= nx || j >= ny ? 1 : Math.max(0, reg[j * nx + i]);
      const clave = (a, b, r) => a && !b ? a + '|' + r : '', lee = (k, a, b) => { const [i, r] = k.split('|'), q = llenos[i - 1]; return [r === '1' && q.mat === 'pared' ? 'exterior' : q.mat, +r, dueno(q.x, a, b)]; };
      for (const s of [-1, 1]) {
        for (let i = 0; i < nx; i++) juntar(ny, nz, (j, k) => clave(en(i, j, k), en(i + s, j, k), zona(i + s, j)), (j, k, b, c, q) => cara([xs[i + (s > 0)], zs[k], ys[j]], [0, 0, 1], [0, 1, 0], ys[b] - ys[j], zs[c] - zs[k], [s, 0, 0], ...lee(q, s, 0)));
        for (let j = 0; j < ny; j++) juntar(nx, nz, (i, k) => clave(en(i, j, k), en(i, j + s, k), zona(i, j + s)), (i, k, a, c, q) => cara([xs[i], zs[k], ys[j + (s > 0)]], [1, 0, 0], [0, 1, 0], xs[a] - xs[i], zs[c] - zs[k], [0, 0, s], ...lee(q, 0, s)));
        for (let k = 0; k < nz; k++) if (s > 0 || k) juntar(nx, ny, (i, j) => { const q = en(i, j, k); if (!q || en(i, j, k + s)) return ''; const z = llenos[q - 1]; return z.mat + '|' + dueArm(z.mat, z.x); }, (i, j, a, b, q) => { const t = zs[k + (s > 0)], [m, due] = q.split('|'); cara([xs[i], t, ys[j]], [1, 0, 0], [0, 0, 1], xs[a] - xs[i], ys[b] - ys[j], [0, s, 0], s > 0 && t > H - .003 ? 'corte' : m, 0, due); });
      }
    }
    /* Muros inclinados y mamparas: prismas partidos por sus huecos */
    const lado = (p, q, z0, z1, n, mat, x) => { const L = G.dist(p, q); if (L < .001) return; const u = [(q[0] - p[0]) / L, 0, (q[1] - p[1]) / L], c = [(p[0] + q[0]) / 2 + n[0] * .03, (p[1] + q[1]) / 2 + n[1] * .03], r = Math.max(0, region(...c)); cara([p[0], z0, p[1]], u, [0, 1, 0], L, z1 - z0, [n[0], 0, n[1]], mat === 'pared' && r === 1 ? 'exterior' : mat, r, dueno(x, ...n)); };
    function prisma(pol, z0, z1, mat, x) { // cuadrilátero; tapas aproximadas por su rectángulo
      if (z1 - z0 < .003) return;
      const c = [0, 1].map(k => pol.reduce((t, p) => t + p[k], 0) / pol.length);
      pol.forEach((p, i) => { const q = pol[(i + 1) % pol.length], L = G.dist(p, q) || 1; let n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L]; if ((p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1] < 0) n = [-n[0], -n[1]]; lado(p, q, z0, z1, n, mat, x); });
      const [a, b, , d] = pol, w = G.dist(a, b), h = G.dist(a, d); if (w < .001 || h < .001) return;
      const U = [(b[0] - a[0]) / w, 0, (b[1] - a[1]) / w], V = [(d[0] - a[0]) / h, 0, (d[1] - a[1]) / h];
      cara([a[0], z1, a[1]], U, V, w, h, [0, 1, 0], z1 > H - .003 ? 'corte' : mat, 0, dueArm(mat, x)); if (z0 > .003) cara([a[0], z0, a[1]], U, V, w, h, [0, -1, 0], mat, 0, dueArm(mat, x));
    }
    const elementos = new Map();
    for (const { x, w, pol, z1, mat, cortes } of sueltos) {
      if (!w) { prisma(pol, 0, z1, mat, x); continue; }
      const e = G.eje(w), corte = s => [G.mas(G.mas(w.a, e.d, s), e.n, e.lo), G.mas(G.mas(w.a, e.d, s), e.n, e.hi)]; let [i0, i1] = [pol[0], pol[3]];
      const pone = (p, a, b) => mat === 'mampara' ? vidrio(w, p, a, b) : prisma(p, a, b, mat, x);
      for (const q of cortes.sort((a, b) => a.h.pos - b.h.pos)) { const [a0, a1] = corte(q.h.pos), [b0, b1] = corte(q.h.pos + q.h.ancho); pone([i0, a0, a1, i1], 0, z1); pone([a0, b0, b1, a1], 0, Math.min(q.z0, z1)); pone([a0, b0, b1, a1], q.z1, z1); [i0, i1] = [b0, b1]; }
      pone([i0, pol[1], pol[2], i1], 0, z1);
    }
    function vidrio(w, p, z0, z1) { if (z1 - z0 < .01) return; const a = [(p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2], b = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2], L = G.dist(a, b); if (L > .01) vidrios.push({ o: [a[0], z0, a[1]], U: [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L], w: L, h: z1 - z0, el: w.id });
      elementos.set(w.id, { cats: ['mampara'], regs: [...new Set([-.15, .15].map(t => { const e = G.eje(w), p = G.mas(G.mas(w.a, e.d, e.L / 2), e.n, t); return region(...p); }).filter(r => r > 1))], tipo: 'mampara', nombre: '' }); }

    /* Dónde va cada tirador: o, punto sobre la hoja; d, hacia la bisagra; n, hacia fuera; i, la cara donde se apoya */
    const ancla = (cat, lado, p, y, d, n, desde, ini, x = {}) => { let i = -1, a = 0; for (let k = desde; k < caras.length; k++) { const c = caras[k]; if (c.lado === lado && c.n[0] * n[0] + c.n[2] * n[1] > .9 && c.w * c.h > a) { a = c.w * c.h; i = k; } } if (i >= 0) tiradores.push({ el: el.el, cat, lado, o: [p[0], y, p[1]], d: [d[0], 0, d[1]], n: [n[0], 0, n[1]], i, ini, ...x }); };
    /* Carpintería: hojas y marcos de puertas, ventanas y armarios */
    const pieza = (o, d, n, s0, s1, t0, t1, z0, z1, mat, signo = 1, frente = 0) => { // caja en los ejes d (largo) y n (grueso); signo: qué lado es el s+
      const e = (s, t) => [o[0] + d[0] * s + n[0] * t, o[1] + d[1] * s + n[1] * t], D = [d[0], 0, d[1]], N = [n[0], 0, n[1]], P = (s, t, z) => { const q = e(s, t); return [q[0], z, q[1]]; }, L = s1 - s0, T = t1 - t0, A = z1 - z0;
      if (L < .002 || T < .002 || A < .002) return; const Y = [0, 1, 0], no = v => v.map(x => -x), veta = L > A ? 1 : 0, mas = signo > 0 ? 's+' : 's-', menos = signo > 0 ? 's-' : 's+', w = signo ? [mas, menos] : ['', ''];
      const k = caras.length; cara(P(s0, t0, z0), D, Y, L, A, no(N), mat, 0, '', w[1], veta); cara(P(s0, t1, z0), D, Y, L, A, N, mat, 0, '', w[0], veta); if (frente) for (let i = k; i < caras.length; i++) caras[i].frente = 1; // admite modelo con relieve
      cara(P(s0, t0, z0), N, Y, T, A, no(D), mat); cara(P(s1, t0, z0), N, Y, T, A, D, mat);
      cara(P(s0, t0, z1), D, N, L, T, Y, mat); if (z0 > .003) cara(P(s0, t0, z0), D, N, L, T, no(Y), mat);
    };
    function hoja(o, d, n, L, z0, z1, mat, cristal, tirador = 1, signo = 1) { // hoja desde o hacia d, con su grueso repartido en n
      const T = .02, k0 = caras.length, pon = x => { if (tirador && z1 - z0 > 1.5) for (const s of [-1, 1]) ancla('tirador', signo * s > 0 ? 's+' : 's-', G.mas(G.mas(o, d, x), n, s * T), 1.02, [-d[0], -d[1]], [n[0] * s, n[1] * s], k0, tirador === 2 ? 'unero' : 'recta'); };
      if (!cristal) { pieza(o, d, n, 0, L, -T, T, z0, z1, mat, signo, 1); pon(L - .055); return; }
      const m = Math.min(.07, L / 5); pieza(o, d, n, 0, m, -T, T, z0, z1, mat, signo); pieza(o, d, n, L - m, L, -T, T, z0, z1, mat, signo); pieza(o, d, n, m, L - m, -T, T, z0, z0 + m, mat, signo); pieza(o, d, n, m, L - m, -T, T, z1 - m, z1, mat, signo);
      const a = G.mas(o, d, m); vidrios.push({ o: [a[0], z0 + m, a[1]], U: [d[0], 0, d[1]], w: L - 2 * m, h: z1 - z0 - 2 * m, el: el?.el }); pon(L - m / 2);
    }
    const nombradas = new Set(plan.estancias.map(r => G.recinto(g, r.centro)?.n)), ve = l => [...new Set(l.map(p => region(...p)).filter(r => r > 1))], perp = u => [-u[1], u[0]];
    let empotrados = null; const hojas = [], luces = [];
    function interior(e, q, z1) { // tableros, cajones y barras de un armario. Los ejes: der, hacia la derecha; dentro, hacia el fondo
      const S = G.sitioInterior(plan, e, empotrados ||= G.armarios(plan)), B = I.TABLERO, Z = .06; if (!S) return; const { o, der, dentro } = S, antes = el; el = { el: e.id, cat: 'interior', hondo: { o, dentro, F: S.fondo } };
      const t = (x0, x1, t0, t1, y0, y1, mat = 'interior') => pieza(o, der, dentro, x0, x1, t0, t1, Z + y0, Z + y1, mat, 0), A = z1 - Z, M = I.medidas(q, S.ancho, A); pieza(o, der, dentro, 0, S.ancho, .05, .066, 0, Z, 'interior', 0);
      elementos.get(e.id).interior = true; M.forEach((m, i) => {
        const F = S.estorba(m.x0 - B, m.x1 + B), a = m.x0, b = m.x1, prof = i ? Math.max(F, S.estorba(M[i - 1].x0, M[i - 1].x1)) : F; t(a - B, a, 0, Math.max(.03, prof), 0, A); if (i === M.length - 1) t(b, b + B, 0, Math.max(.03, F), 0, A); if (F < .15) return t(a, b, 0, .016, 0, A);
        t(a, b, 0, F, 0, B); t(a, b, 0, F, A - B, A); t(a, b, F - .008, F, B, A - B);
        m.s.forEach((s, j) => {
          const h = s.y1 - s.y0; if (j) t(a, b, 0, F - .008, s.y0 - B, s.y0);
          if (s.t === 'baldas' || s.t === 'zapatero') for (let k = 1; k <= s.n; k++) { const y = s.y0 + h * k / (s.n + 1); t(a, b, .02, F - .008, y - B / 2, y + B / 2); if (s.t === 'zapatero') t(a, b, .02, .03, y + B / 2, y + B / 2 + .025, 'metal'); }
          if (s.t === 'cajones') { const c = h / s.n, [ca, cb] = I.cajon(m, S.paso); if (ca > a) t(a, ca, .022, .04, s.y0, s.y1); if (cb < b) t(cb, b, .022, .04, s.y0, s.y1); for (let k = 0; k < s.n; k++) { const y = s.y0 + c * k; t(ca + .002, cb - .002, .022, .04, y + .002, y + c - .024); t(ca + .002, cb - .002, .06, .075, y + c - .05, y + c - .002); } }
          if (s.t === 'barra') t(a, b, Math.min(.3, F / 2) - .0075, Math.min(.3, F / 2) + .0075, s.y1 - .075, s.y1 - .045, 'metal');
          if (q.luz && h > .25) { const p = G.mas(G.mas(o, der, a + .03), dentro, .035); luces.push({ o: [p[0], Z + s.y1 - .004, p[1]], U: [der[0], 0, der[1]], V: [dentro[0], 0, dentro[1]], w: b - a - .06, h: .012 }); }
        });
      }); el = antes;
    }
    function frontal(o, der, fuera, L, puertas, z0, z1, lados, conDentro) { // puertas de un armario: o, esquina izquierda vista de frente; lados: por dónde se agarran (1 delante, -1 detrás)
      const corre = puertas?.modo === 'corredera', H = G.hojasArmario(puertas, L), izq = [-der[0], -der[1]], r = corre ? .025 : 0, E = corre ? .018 : .024;
      if (corre) { pieza(o, der, fuera, 0, L, -.004, .05, z1 - r, z1, 'armario', 0); pieza(o, der, fuera, 0, L, 0, .046, z0, z0 + .008, 'armario', 0); z0 += .01; z1 -= r; }
      H.forEach((h, i) => {
        const k0 = caras.length, j = hojas.length, t = h.plano ? .03 : 0, m = corre ? 0 : .002; pieza(o, der, fuera, h.x0 + m, h.x1 - m, t, t + E, z0, z1, 'armario', 0, 1); if (conDentro) { const pivote = G.mas(G.mas(o, der, h.b === 'd' ? h.x1 : h.x0), fuera, E); hojas.push({ el: el.el, der, fuera, pivote, corre, plano: h.plano, s: h.b === 'd' ? -1 : 1, l: L / H.length, i, n: H.length }); for (let k = k0; k < caras.length; k++) caras[k].hoja = j; }
        const enIzq = corre ? i < H.length / 2 && !(i === H.length - 1) : h.b === 'd', x = enIzq ? h.x0 + (corre ? i ? .1 : .06 : .04) : h.x1 - (corre ? i < H.length - 1 ? .1 : .06 : .04);
        for (const s of lados) ancla('asa', '', G.mas(G.mas(o, der, x), fuera, s > 0 ? t + E : t), 1.05, enIzq ? der : izq, [fuera[0] * s, fuera[1] * s], k0, corre ? 'unerorect' : 'ninguno', conDentro ? { hoja: j } : {});
      });
    }
    for (const h of plan.huecos) {
      const w = plan.muros.find(q => q.id === h.muro); if (!w || h.tipo === 'paso') continue;
      const { d, n, lo, hi } = G.eje(w), { z0, z1 } = huecos.get(h.id), o = G.mas(w.a, d, h.pos), A = h.ancho, c = (lo + hi) / 2, men = [-d[0], -d[1]];
      const medio = G.mas(o, d, A / 2), regs = ve([G.mas(medio, n, lo - .05), G.mas(medio, n, hi + .05)]), anota = (...cats) => { elementos.set(h.id, { cats, regs, tipo: h.tipo, nombre: h.nombre || '' }); el = { el: h.id, cat: cats[0] }; };
      if (h.tipo === 'frente') { anota('armario'); const dan = [[-1, lo - .05], [1, hi + .05]].filter(([, t]) => nombradas.has(region(...G.mas(medio, n, t)))).map(([s]) => s), x = (empotrados ||= G.armarios(plan)).find(x => x.h.id === h.id), { v } = G.ejesBloque(x.b), s = v[0] * n[0] + v[1] * n[1] > 0 ? 1 : -1, fuera = [n[0] * s, n[1] * s], der = [fuera[1], -fuera[0]], corre = h.puertas?.modo === 'corredera';
        frontal(G.mas(G.mas(d[0] * der[0] + d[1] * der[1] > 0 ? o : G.mas(o, d, A), n, c), fuera, corre ? -.02 : -.012), der, fuera, A, h.puertas, .01, z1 - .004, dan.length ? dan.map(q => q * s) : [1], !!h.interior); if (h.interior) interior(h, h.interior, z1); el = null; continue; }
      const cristal = h.tipo === 'ventana' || G.CRISTAL.includes(h.material), metalico = ['aluminio', 'pvc'].includes(h.material) || h.tipo === 'ventana' && h.material !== 'madera';
      const mat = h.material === 'aluminio' ? 'aluminio' : metalico ? 'pvc' : 'puerta', f = h.tipo === 'ventana' ? .05 : .035, g0 = h.tipo === 'ventana' ? c - .035 : lo - .008, g1 = h.tipo === 'ventana' ? c + .035 : hi + .008;
      if (h.tipo === 'ventana' || metalico) anota('ventana'); else { anota('puerta', 'marco'); el.cat = 'marco'; }
      pieza(o, d, n, 0, f, g0, g1, z0, z1, mat); pieza(o, d, n, A - f, A, g0, g1, z0, z1, mat); pieza(o, d, n, f, A - f, g0, g1, z1 - f, z1, mat); if (h.tipo === 'ventana') pieza(o, d, n, f, A - f, g0, g1, z0, z0 + f, mat);
      if (el.cat === 'marco') el = { el: h.id, cat: 'puerta' };
      const L = A - 2 * f, a = G.mas(o, d, f), y0 = h.tipo === 'ventana' ? z0 + f : .008, y1 = z1 - f, N = h.hojas;
      const cerrada = h.tipo === 'ventana' || h.apertura === 'fija' || h.material === 'blindada' || metalico;
      if (cerrada) { const corre = h.apertura === 'corredera' && N > 1, l = L / N; for (let i = 0; i < N; i++) hoja(G.mas(G.mas(a, d, i * l), n, c + (corre ? (i % 2 ? .022 : -.022) : 0)), d, n, l, y0, y1, mat, cristal, h.tipo === 'puerta' && h.apertura !== 'fija' && !i); continue; }
      const cara0 = (h.lado > 0 ? hi : lo), s = h.lado, nn = [n[0] * s, n[1] * s], corte = h.desigual ? (h.bisagra === 'a' ? 2 / 3 : 1 / 3) * L : L / 2, partes = N === 2 && !['plegable'].includes(h.apertura) ? [[0, corte, 'a'], [corte, L, 'b']] : [[0, L, h.bisagra]];
      if (h.apertura === 'plegable') {
        const l = L / N, lados = N === 4 ? [[0, 1, 2], [L, -1, 2]] : [h.bisagra === 'a' ? [0, 1, N] : [L, -1, N]];
        for (const [x, q, k] of lados) for (let i = 0; i < k; i++) { const sg = q * (perp(d)[0] * n[0] + perp(d)[1] * n[1]), p = G.mas(G.mas(a, d, x + q * l * .3 * i), nn, Math.abs(cara0) + (i % 2 ? l * .954 : 0)), u = [d[0] * q * .3 + nn[0] * (i % 2 ? -.954 : .954), d[1] * q * .3 + nn[1] * (i % 2 ? -.954 : .954)]; hoja(p, u, perp(u), l, y0, y1, mat, cristal, 0, sg); }
        continue;
      }
      for (const [x0, x1, b] of partes) {
        const l = x1 - x0, ini = b === 'a' ? x0 : x1, fuera = b === 'a' ? men : d, dentroD = b === 'a' ? d : men;
        if (h.apertura === 'corredera') hoja(G.mas(G.mas(a, d, ini), n, cara0 + s * .035), fuera, n, l, y0, y1, mat, cristal, 2);
        else if (h.apertura === 'empotrada') pieza(G.mas(a, n, c), d, n, b === 'a' ? x0 : x1 - .07, b === 'a' ? x0 + .07 : x1, -.018, .018, y0, y1, mat);
        else if (h.apertura === 'acordeon') { const p = G.mas(a, d, ini); for (let i = 0; i < 7; i++) pieza(G.mas(p, dentroD, .02 + i * l * .035), n, dentroD, c - .055, c + .055, -.006, .006, y0, y1, mat, 0); }
        else if (h.apertura === 'pivotante') { const e = l * .15, p = G.mas(G.mas(a, d, b === 'a' ? x0 + e : x1 - e), n, c - s * e); hoja(p, nn, dentroD, l, y0, y1, mat, cristal, 1, -s); }
        else { const giro = 85 * Math.PI / 180, u = [dentroD[0] * Math.cos(giro) + nn[0] * Math.sin(giro), dentroD[1] * Math.cos(giro) + nn[1] * Math.sin(giro)]; hoja(G.mas(G.mas(a, d, ini), nn, h.apertura === 'vaiven' ? c * s : s * cara0), u, perp(u), l, y0, y1, mat, cristal, 1, perp(dentroD)[0] * n[0] + perp(dentroD)[1] * n[1]); }
      }
    }
    el = null;
    for (const b of plan.bloques) if (b.tipo === 'armario') { // hojas marcadas en el frente
      const { c, u, v } = G.ejesBloque(b), p = G.mas(G.mas(c, u, -b.ancho / 2), v, b.fondo / 2), z = Math.min(ALTO.armario, H), a = b.ancho / 2 + .05, k = b.fondo / 2 + .05;
      elementos.set(b.id, { cats: ['armario'], regs: ve([G.mas(c, v, k), G.mas(c, v, -k), G.mas(c, u, a), G.mas(c, u, -a)]), tipo: 'armario', nombre: b.nombre || '' }); el = { el: b.id, cat: 'armario' };
      frontal(p, u, v, b.ancho, b.puertas, .06, z - .02, [1], !!b.interior);
      if (b.interior) { const q = [-v[0], -v[1]], E = .016, W = b.ancho, F = b.fondo; for (const x of [0, W - E]) pieza(p, u, q, x, x + E, 0, F, 0, z, 'armario', 0); pieza(p, u, q, E, W - E, 0, F, z - E, z, 'armario', 0); pieza(p, u, q, E, W - E, F - .008, F, 0, z - E, 'armario', 0); interior(b, b.interior, z - E - .002); }
    }
    el = null;

    /* Cocina: cada mueble se monta con las piezas de cocina.js */
    const muebles = plan.bloques.filter(b => b.tipo === 'cocina' && b.cocina).map(b => { const { c, u, v } = G.ejesBloque(b), o = G.mas(G.mas(c, u, -b.ancho / 2), v, b.fondo / 2), D = K.montar(b.cocina, b.ancho, b.fondo), t = D.tapa; return { b, c, u, v, o, D, pol: t && [[t.x0, t.t0], [t.x1, t.t0], [t.x1, t.t1], [t.x0, t.t1]].map(([x, k]) => G.mas(G.mas(o, u, x), v, -k)) }; });
    for (const { b, c, u, v, o, D, pol } of muebles) {
      const Y = [0, 1, 0], U = [u[0], 0, u[1]], N = [v[0], 0, v[1]], no = q => q.map(x => -x), P = (x, t, y) => { const p = G.mas(G.mas(o, u, x), v, -t); return [p[0], y, p[1]]; }, dentro = [-v[0], -v[1]], k = b.fondo / 2 + .05, a = b.ancho / 2 + .05, j0 = hojas.length, cats = new Set(), tumba = Math.abs(u[1]) > .7 ? 1 : 0;
      for (const q of D.cajas) {
        const { x0, x1, t0, t1, y0, y1, sin } = q, mat = q.mat || q.cat, w = x1 - x0, f = t1 - t0, h = y1 - y0, pon = (...z) => { const i = caras.length; cara(...z); if (caras.length === i) return; if (q.hoja !== undefined) caras[i].hoja = j0 + q.hoja; if (q.cat === 'encimera' || q.cat === 'salpicadero') caras[i].veta = Math.abs(z[5][1]) > .5 ? tumba : 0; return i; }; cats.add(q.cat); el = { el: b.id, cat: q.cat };
        if (q.hueca) { el.hondo = { o: [o[0], o[1]], dentro, F: b.fondo }; q.i = pon(P(x0, t1, y0), U, Y, w, h, N, mat); pon(P(x0, t1, y0), N, Y, f, h, U, mat); pon(P(x1, t1, y0), N, Y, f, h, no(U), mat); pon(P(x0, t1, y0), U, N, w, f, Y, mat); if (q.seno) pon(P(x0, t0, y0), U, Y, w, h, no(N), mat); else pon(P(x0, t1, y1), U, N, w, f, no(Y), mat); continue; }
        if (!sin.includes('f')) { q.i = pon(P(x0, t0, y0), U, Y, w, h, N, mat); if (q.frente && q.i !== undefined) caras[q.i].frente = 1; } if (!sin.includes('b')) pon(P(x0, t1, y0), U, Y, w, h, no(N), mat);
        if (!sin.includes('l')) pon(P(x0, t1, y0), N, Y, f, h, no(U), mat); if (!sin.includes('r')) pon(P(x1, t1, y0), N, Y, f, h, U, mat); if (!sin.includes('u')) { const i = pon(P(x0, t1, y1), U, N, w, f, Y, mat); q.i ??= i; } if (!sin.includes('d') && y0 > .003) pon(P(x0, t1, y0), U, N, w, f, no(Y), mat);
      }
      let sobre; if (D.tapa) { // encimera: sin los cantos que quedan contra la del mueble de al lado
        const t = D.tapa, H0 = t.hueco, h = t.y1 - t.y0, plana = (x0, x1, t0, t1) => { for (const s of [1, -1]) { const i = caras.length; cara(P(x0, t1, s > 0 ? t.y1 : t.y0), U, N, x1 - x0, t1 - t0, s > 0 ? Y : no(Y), 'encimera'); if (caras.length > i) { caras[i].veta = tumba; if (s > 0) sobre ??= i; } } }; cats.add('encimera'); el = { el: b.id, cat: 'encimera' };
        if (H0) { plana(t.x0, t.x1, H0.t1, t.t1); plana(t.x0, H0.x0, H0.t0, H0.t1); plana(H0.x1, t.x1, H0.t0, H0.t1); plana(t.x0, t.x1, t.t0, H0.t0); const f = H0.t1 - H0.t0, w = H0.x1 - H0.x0; cara(P(H0.x0, H0.t1, t.y0), U, Y, w, h, N, 'encimera'); cara(P(H0.x0, H0.t0, t.y0), U, Y, w, h, no(N), 'encimera'); cara(P(H0.x0, H0.t1, t.y0), N, Y, f, h, U, 'encimera'); cara(P(H0.x1, H0.t1, t.y0), N, Y, f, h, no(U), 'encimera'); } else plana(t.x0, t.x1, t.t0, t.t1);
        const otras = muebles.filter(q => q.b !== b && q.pol && Math.abs(q.D.tapa.y1 - t.y1) < .002 && Math.abs(q.D.tapa.y0 - t.y0) < .002); pol.forEach((p, i) => { const q = pol[(i + 1) % 4], L = G.dist(p, q), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [v, u, dentro, [-u[0], -u[1]]][i], cortes = [0, L, ...otras.flatMap(x => x.pol.map(z => (z[0] - p[0]) * d[0] + (z[1] - p[1]) * d[1]).filter(s => s > .001 && s < L - .001))].sort((x, y) => x - y); let desde = null; for (let z = 1; z < cortes.length; z++) { const s0 = cortes[z - 1], s1 = cortes[z]; if (s1 - s0 > .001) { const m = G.mas(G.mas(p, d, (s0 + s1) / 2), n, .004), tapada = otras.some(x => G.distPol(m, x.pol) < 1e-6); if (!tapada) desde ??= s0; else if (desde !== null) { lado2(desde, s0); desde = null; } } } if (desde !== null) lado2(desde, L); function lado2(s0, s1) { const e = G.mas(p, d, s0); cara([e[0], t.y0, e[1]], [d[0], 0, d[1]], Y, s1 - s0, h, [n[0], 0, n[1]], 'encimera'); } });
      }
      for (const q of D.hojas) hojas.push({ el: b.id, grupo: b.id + '#' + q.g, tipo: q.tipo, der: u, fuera: v, pivote: G.mas(G.mas(o, u, q.x || 0), v, -(q.t || 0)), y: q.y || 0, d: q.d || 0, s: q.s || 1, i: 0, n: 1, l: 0 });
      const mas = q => q.hoja === undefined ? {} : { hoja: j0 + q.hoja };
      for (const q of D.asas) if (q.apoyo.i !== undefined) { cats.add('asa'); tiradores.push({ el: b.id, cat: 'asa', lado: '', o: P(q.x, 0, q.y), d: [u[0] * q.d, 0, u[1] * q.d], n: N, i: q.apoyo.i, ini: 'barrita', ...(q.tumbado ? { tumbado: 1 } : {}), ...mas(q) }); }
      for (const q of D.geos) { const i = q.tapa ? sobre : q.apoyo?.i; if (i === undefined) continue; cats.add(q.cat); tiradores.push({ el: b.id, cat: q.cat, lado: '', geo: q.id, o: P(q.x, q.t, q.y), d: U, n: N, i, ini: '', ...mas(q) }); }
      for (const q of D.vidrios) { cats.add('vitrina'); vidrios.push({ o: P(q.x, q.t, q.y), U, w: q.w, h: q.h, el: b.id, ...mas(q) }); } for (const q of D.luces) luces.push({ o: P(q.x0, q.t, q.y), U, V: [dentro[0], 0, dentro[1]], w: q.x1 - q.x0, h: .012 });
      elementos.set(b.id, { cats: ['mueble'], partes: [...cats], regs: ve([G.mas(c, v, k), G.mas(c, v, -k), G.mas(c, u, a), G.mas(c, u, -a)]), tipo: 'cocina', nombre: b.nombre || K.nombre(b.cocina) }); el = null;
    }

    const estancias = plan.estancias.map(r => { const c = G.recinto(g, r.centro); return { id: r.id, nombre: r.nombre, centro: r.centro, reg: c?.n || 0, area: c?.area || 0, abierta: abiertas.has(c?.n) }; });
    const todo = plan.muros.flatMap(w => [w.a, w.b]).concat(plan.bloques.flatMap(G.rectBloque)), c = todo.length ? caja(todo) : [0, 0, 1, 1];
    return { caras, vidrios, tiradores, hojas, luces, elementos, estancias, H, caja: c, supuestas, abiertas, region, vacio: !todo.length };
  }
  return { crear, alturas, ALTO };
})();
if (typeof module !== 'undefined') module.exports = Volumen;
