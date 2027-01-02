'use strict';
/* Tiradores de puertas y armarios, modelados aquí con medidas reales (en metros). Sin interfaz.
   Ejes: x hacia la bisagra, y hacia arriba, z hacia quien mira. El origen está sobre la hoja. */
const Tiradores = (() => {
  const PUERTA = [['recta', 'Manilla recta'], ['cuadrada', 'Manilla cuadrada'], ['curva', 'Manilla curva'], ['placa', 'Con placa'], ['clasica', 'Clásica'], ['pomo', 'Pomo'], ['disco', 'Pomo plano'], ['barra', 'Barra'], ['barral', 'Barra larga'], ['pletina', 'Pletina'], ['unero', 'Uñero redondo'], ['unerorect', 'Uñero rectangular'], ['ninguno', 'Sin tirador']];
  const ARMARIO = [['ninguno', 'Sin tirador'], ['pomito', 'Pomo'], ['boton', 'Botón'], ['cono', 'Cónico'], ['barrita', 'Barra corta'], ['barra32', 'Barra de 32 cm'], ['barra80', 'Barra de 80 cm'], ['pletina20', 'Pletina'], ['arco', 'Arco'], ['concha', 'Concha'], ['anilla', 'Anilla'], ['cuero', 'Tira de cuero'], ['perfil', 'Perfil de canto'], ['unerorect', 'Uñero rectangular'], ['unero', 'Uñero redondo']];
  const METALES = [['Acero', 'metalizado', '#c3c4c2'], ['Cromo', 'cromado', '#e2e4e6'], ['Níquel', 'metalizado', '#b5ab9c'], ['Negro', 'lacado_mate', '#1e1f20'], ['Grafito', 'metalizado', '#4a4c4f'], ['Blanco', 'lacado', '#f2f2ef'], ['Latón pulido', 'cromado', '#d9b45f'], ['Latón cepillado', 'metalizado', '#c4a052'], ['Latón envejecido', 'metalizado', '#8a6c3a'], ['Bronce', 'metalizado', '#6a4a33'], ['Cobre', 'metalizado', '#c07a55'], ['Oro rosa', 'cromado', '#d8a48a'], ['Cuero', 'lacado_mate', '#8a5a36']];
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  function taller() {
    const P = [], N = [], I = [], punto = (p, n) => { P.push(...p); N.push(...n); return P.length / 3 - 1; };
    const cara = (...q) => { const n = uni(cruz(resta(q[1], q[0]), resta(q[2], q[0]))), b = q.map(p => punto(p, n)); for (let i = 2; i < b.length; i++) I.push(b[0], b[i - 1], b[i]); };
    const caja = (x0, x1, y0, y1, z0, z1, r = .0012) => { // con las aristas de delante matadas
      const a = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], b = [[x0 + r, y0 + r], [x1 - r, y0 + r], [x1 - r, y1 - r], [x0 + r, y1 - r]]; for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; cara([...a[i], z0], [...a[k], z0], [...a[k], z1 - r], [...a[i], z1 - r]); cara([...a[i], z1 - r], [...a[k], z1 - r], [...b[k], z1], [...b[i], z1]); } cara(...b.map(p => [...p, z1])); if (z0 > .003) cara(...[...a].reverse().map(p => [...p, z0]));
    };
    const torno = (perfil, x = 0, y = 0, n = 24) => { // perfil [radio, z] de fuera hacia el centro
      for (let j = 1; j < perfil.length; j++) { const [r0, z0] = perfil[j - 1], [r1, z1] = perfil[j], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (r0 - r1) / l, b = P.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); punto([x + r0 * c, y + r0 * s, z0], [nr * c, nr * s, nz]); punto([x + r1 * c, y + r1 * s, z1], [nr * c, nr * s, nz]); } for (let i = 0; i < n; i++) { const k = b + i * 2; I.push(k, k + 2, k + 3, k, k + 3, k + 1); } }
    };
    const bola = (r, z, x = 0, y = 0, achata = 1) => torno(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + i / 12 * Math.PI; return [Math.max(0, r * Math.cos(a)), z + r * achata * Math.sin(a)]; }), x, y);
    const tubo = (c, r, n = 12, plano) => { // sigue un camino; plano: [ancho, grueso] para una tira
      const b = P.length / 3; let u = null; const anillos = c.map((p, i) => { const d = uni(resta(c[Math.min(c.length - 1, i + 1)], c[Math.max(0, i - 1)])); u = u ? uni(resta(u, d.map(x => x * (u[0] * d[0] + u[1] * d[1] + u[2] * d[2])))) : uni(cruz(Math.abs(d[0]) > .7 ? [0, 1, 0] : [1, 0, 0], d)); return { p, d, u, w: cruz(d, u) }; });
      for (const q of anillos) for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, e = plano ? [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .25 * plano[1] / 2, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .25 * plano[0] / 2] : [r * Math.cos(a), r * Math.sin(a)], m = uni(plano ? [Math.cos(a) / plano[1], Math.sin(a) / plano[0], 0] : [Math.cos(a), Math.sin(a), 0]); punto([0, 1, 2].map(k => q.p[k] + q.u[k] * e[0] + q.w[k] * e[1]), [0, 1, 2].map(k => q.u[k] * m[0] + q.w[k] * m[1])); }
      for (let j = 1; j < c.length; j++) for (let i = 0; i < n; i++) { const k = b + (j - 1) * (n + 1) + i, m = k + n + 1; I.push(k, k + 1, m + 1, k, m + 1, m); }
      for (const [j, s] of [[0, -1], [c.length - 1, 1]]) { const q = anillos[j], o = punto(q.p, q.d.map(x => x * s)), k = P.length / 3; for (let i = 0; i <= n; i++) { const z = (b + j * (n + 1) + i) * 3; punto([P[z], P[z + 1], P[z + 2]], q.d.map(x => x * s)); } for (let i = 0; i < n; i++) s > 0 ? I.push(o, k + i, k + i + 1) : I.push(o, k + i + 1, k + i); }
    };
    const curva = (a, b, c, d, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = 1 - t; return [0, 1, 2].map(k => a[k] * s ** 3 + 3 * b[k] * s * s * t + 3 * c[k] * s * t * t + d[k] * t ** 3); });
    const roseta = (r = .026, z = .008) => torno([[r, 0], [r, z - .0015], [r - .0015, z], [0, z]]), cuello = (r, z) => torno([[r, .006], [r, z]]);
    return { P, N, I, punto, cara, caja, torno, bola, tubo, curva, roseta, cuello };
  }
  const hechos = new Map();
  function crear(id) {
    if (hechos.has(id)) return hechos.get(id); const t = taller(), { caja, torno, bola, tubo, curva, roseta, cuello } = t, tirante = (L, r, z, rp = r * .8, v = .8) => { tubo([[0, -L / 2, z], [0, L / 2, z]], r); for (const s of [-1, 1]) tubo([[0, s * L / 2 * v, 0], [0, s * L / 2 * v, z]], rp); };
    switch (id) {
      case 'recta': roseta(); cuello(.009, .05); tubo([[-.009, 0, .05], [.125, 0, .05]], .0095, 16); break;
      case 'cuadrada': caja(-.026, .026, -.026, .026, 0, .007); caja(-.008, .008, -.008, .008, .006, .045); caja(-.009, .13, -.009, .009, .042, .054); break;
      case 'curva': roseta(); cuello(.009, .045); tubo(curva([-.006, 0, .048], [.04, .012, .054], [.08, -.006, .056], [.13, -.004, .036]), .0088, 14); break;
      case 'placa': caja(-.02, .02, -.17, .055, 0, .006); cuello(.009, .05); tubo([[-.009, 0, .05], [.125, 0, .05]], .0095, 16); torno([[.0055, .006], [.0055, .0072], [.002, .0072]], 0, -.085, 14); caja(-.0022, .0022, -.105, -.086, .005, .0072, .0003); break;
      case 'clasica': caja(-.021, .021, -.16, .07, 0, .004); caja(-.015, .015, -.15, .06, .004, .007, .002); bola(.013, .046); cuello(.008, .045); tubo(curva([0, 0, .048], [.045, .02, .056], [.07, -.028, .056], [.115, .004, .05]), .0075, 14); bola(.0105, .05, .117, .004); torno([[.005, .006], [.005, .0082], [.0018, .0082]], 0, -.09, 14); break;
      case 'pomo': roseta(.03); cuello(.01, .035); bola(.027, .055, 0, 0, .82); break;
      case 'disco': roseta(.024); cuello(.01, .036); torno([[.029, .034], [.029, .048], [.027, .05], [0, .05]], 0, 0, 32); torno([[.01, .034], [.029, .034]].reverse().map(([r, z]) => [r, z])); break;
      case 'barra': tirante(.6, .0125, .06, .009); break;
      case 'barral': tirante(1.2, .0125, .06, .009, .86); break;
      case 'pletina': caja(-.02, .02, -.3, .3, .04, .05); for (const s of [-1, 1]) caja(-.008, .008, s * .22 - .008, s * .22 + .008, 0, .042); break;
      case 'unero': torno([[.032, 0], [.032, .002], [.029, .003], [.025, .0007], [0, .0007]], 0, 0, 32); break;
      case 'unerorect': caja(-.022, .022, -.06, -.055, 0, .003, .0008); caja(-.022, .022, .055, .06, 0, .003, .0008); caja(-.022, -.017, -.055, .055, 0, .003, .0008); caja(.017, .022, -.055, .055, 0, .003, .0008); t.cara([-.017, -.055, .0007], [.017, -.055, .0007], [.017, .055, .0007], [-.017, .055, .0007]); break;
      case 'pomito': torno([[.009, 0], [.006, .006], [.006, .014]]); bola(.0155, .024, 0, 0, .8); break;
      case 'boton': torno([[.007, 0], [.007, .016]]); torno([[.007, .016], [.019, .016]].reverse()); torno([[.019, .016], [.019, .024], [.0175, .0255], [0, .0255]], 0, 0, 28); break;
      case 'cono': torno([[.008, 0], [.0155, .026], [.014, .0275], [0, .0275]], 0, 0, 28); break;
      case 'barrita': tirante(.16, .005, .032, .0045); break;
      case 'barra32': tirante(.35, .006, .035, .005, .9); break;
      case 'barra80': tirante(.8, .007, .038, .006, .9); break;
      case 'pletina20': caja(-.006, .006, -.1, .1, .024, .032, .0008); for (const s of [-1, 1]) caja(-.005, .005, s * .09 - .005, s * .09 + .005, 0, .025, .0006); break;
      case 'arco': tubo(curva([0, -.064, 0], [0, -.058, .042], [0, .058, .042], [0, .064, 0], 18), .005, 12); for (const s of [-1, 1]) torno([[.009, 0], [.009, .002], [.005, .004]], 0, s * .064, 16); break;
      case 'concha': { const n = 16, m = 8, b = t.P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, e = j / m * Math.PI / 2, q = [Math.cos(a) * Math.cos(e) * .045, Math.sin(a) * Math.cos(e) * .03 - .012, Math.sin(e) * .024 + .001]; t.punto(q, uni([Math.cos(a) * Math.cos(e) / .045, Math.sin(a) * Math.cos(e) / .03, Math.sin(e) / .024])); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = b + j * (n + 1) + i; t.I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } caja(-.05, .05, .016, .022, 0, .002, .0005); break; }
      case 'anilla': torno([[.014, 0], [.014, .003], [.011, .005], [0, .005]], 0, .012); bola(.005, .008, 0, .012); tubo(Array.from({ length: 29 }, (_, i) => { const a = i / 28 * 2 * Math.PI + Math.PI / 2; return [Math.cos(a) * .019, Math.sin(a) * .019 - .008, .009]; }), .0026, 10); break;
      case 'cuero': tubo(curva([0, .05, .0015], [0, .03, .03], [0, -.03, .03], [0, -.05, .0015], 16), 0, 16, [.025, .003]); for (const s of [-1, 1]) { tubo([[0, s * .05, .002], [0, s * .068, .002]], 0, 16, [.025, .003]); torno([[.005, .003], [.005, .005], [0, .0055]], 0, s * .059, 14); } break;
      case 'perfil': caja(-.032, -.026, -.45, .45, 0, .022, .0008); caja(-.032, -.01, -.45, .45, .019, .022, .0008); break;
    }
    const r = t.I.length ? { P: new Float32Array(t.P), N: new Float32Array(t.N), I: new Uint32Array(t.I) } : null; hechos.set(id, r); return r;
  }
  /* Miniatura: el tirador visto un poco de lado, sobre un lienzo de tam × tam */
  function pinta(cx, id, tam, color = [150, 150, 148]) {
    const g = crear(id); cx.clearRect(0, 0, tam, tam); if (!g) { cx.strokeStyle = '#9fb0b8'; cx.lineWidth = tam / 30; cx.beginPath(); cx.arc(tam / 2, tam / 2, tam * .22, 0, 7); cx.moveTo(tam * .345, tam * .655); cx.lineTo(tam * .655, tam * .345); cx.stroke(); return; }
    const V = [], a = .55, b = .32, ve = (x, y, z) => { const X = x * Math.cos(a) + z * Math.sin(a), Z = -x * Math.sin(a) + z * Math.cos(a); return [X, y * Math.cos(b) + Z * -Math.sin(b), y * Math.sin(b) + Z * Math.cos(b)]; }; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < g.P.length; i += 3) { const p = ve(g.P[i], g.P[i + 1], g.P[i + 2]); V.push(p); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const k = tam * .84 / Math.max(x1 - x0, y1 - y0), T = []; for (let i = 0; i < g.I.length; i += 3) { const [p, q, r] = [V[g.I[i]], V[g.I[i + 1]], V[g.I[i + 2]]], n = ve(...[0, 1, 2].map(e => (g.N[g.I[i] * 3 + e] + g.N[g.I[i + 1] * 3 + e] + g.N[g.I[i + 2] * 3 + e]) / 3)); if (n[2] < -.05) continue; const l = .42 + .5 * Math.max(0, n[0] * -.45 + n[1] * .7 + n[2] * .55) + .55 * Math.max(0, n[0] * -.3 + n[1] * .5 + n[2] * .81) ** 24; T.push([p[2] + q[2] + r[2], p, q, r, l]); }
    T.sort((u, v) => u[0] - v[0]); const sx = p => tam / 2 + (p[0] - (x0 + x1) / 2) * k, sy = p => tam / 2 - (p[1] - (y0 + y1) / 2) * k; for (const [, p, q, r, l] of T) { cx.fillStyle = cx.strokeStyle = 'rgb(' + color.map(c => Math.min(255, Math.round(c * l * 1.35))).join() + ')'; cx.lineWidth = .6; cx.beginPath(); cx.moveTo(sx(p), sy(p)); cx.lineTo(sx(q), sy(q)); cx.lineTo(sx(r), sy(r)); cx.closePath(); cx.fill(); cx.stroke(); }
  }
  return { taller, PUERTA, ARMARIO, METALES, crear, pinta };
})();
if (typeof module !== 'undefined') module.exports = Tiradores;
