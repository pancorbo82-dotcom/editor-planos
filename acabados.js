'use strict';
/* Pinturas y suelos, sin interfaz: qué acabado lleva cada superficie y cómo se divide en zonas. */
const Acabados = (() => {
  const Formas_ = typeof Formas !== 'undefined' ? Formas : require('./formas.js');
  const INICIO = { pared: { m: 'pintura', c: '#e9e8e5' }, exterior: { m: 'pintura', c: '#cec5b9' }, techo: { m: 'pintura', c: '#eeedea' }, suelo: { m: 'laminate_floor_02' }, terraza: { m: 'gres_60', c: '#cfc6b8' }, armario: { m: 'lacado', c: '#e5e2dd' }, interior: { m: 'lacado_mate', c: '#e9e4da' }, puerta: { m: 'lacado', c: '#e2dfda' }, pvc: { m: 'lacado', c: '#eaeae8' }, aluminio: { m: 'lacado', c: '#555759' },
    mueble: { m: 'lacado_mate', c: '#dfdbd1' }, encimera: { m: 'cz_blanco' }, salpicadero: { m: 'cz_blanco' }, zocalo: { m: 'metalizado', c: '#a9aaa8' }, electro: { m: 'mt_inox' }, blanco: { m: 'lacado', c: '#f1f1ef' }, fregadero: { m: 'mt_inox' }, grifo: { m: 'cromado', c: '#dfe1e3' },
    negro: { m: 'lacado_brillo', c: '#0e0f10' }, negro2: { m: 'lacado_mate', c: '#1b1c1d' }, cromo: { m: 'metalizado', c: '#c9cbcb' }, metal2: { m: 'metalizado', c: '#a5a7a8' }, trazo: { m: 'lacado', c: '#8d9294' }, corcho: { m: 'lacado_mate', c: '#8a3b33' }, madera: { m: 'ac_wood058' } };
  const FIJAS = ['negro', 'negro2', 'cromo', 'metal2', 'trazo', 'corcho', 'madera']; // piezas de los aparatos que no se pintan aparte
  const CARPINTERIA = /(^|:)(puerta|marco|ventana|armario|interior|tirador|asa|cristal|luna|mampara|mueble|encimera|salpicadero|zocalo|electro|fregadero|grifo|vitrina)(:|$)/;
  const METAL = { m: 'metalizado', c: '#c3c4c2' };
  const tipo = c => c.cat ? c.mat === 'metal' ? '' : c.cat : c.mat === 'suelo' || c.mat === 'terraza' ? 'suelo' : c.mat === 'techo' ? 'techo' : c.due && (c.mat === 'pared' || c.mat === 'exterior' && c.reg > 1) ? 'pared' : '';
  const datos = p => p.acabados ||= { base: {}, zonas: [] };
  const supDe = c => tipo(c) === 'pared' ? c.due : tipo(c);
  const estancia = (vol, reg) => vol.porReg ? vol.porReg.get(reg) : (vol.porReg = new Map(vol.estancias.filter(e => e.reg > 1).reverse().map(e => [e.reg, e]))).get(reg);
  function base(plan, c, e) { // de lo más concreto a lo general
    if (c.cat) { const b = plan.acabados?.base || {}, k = c.el + ':' + c.cat; if (c.cat === 'tirador' || c.cat === 'asa') return c.lado && b[k + ':' + c.lado] || b[k] || b[c.cat] || METAL; return c.lado && b[k + ':' + c.lado] || b[k] || b[c.cat] || INICIO[c.mat] || INICIO[c.cat] || INICIO.puerta; }
    const t = tipo(c), b = plan.acabados?.base || {}, k = e ? ':' + e.id : ''; return e && b[supDe(c) + k] || e && b[t + k] || !e?.abierta && b[t] || INICIO[INICIO[c.mat] ? c.mat : t];
  }
  /* Medidas de una superficie: en suelos y techos, x y z del plano; en paredes, distancia a lo largo (de izquierda a derecha, vista de frente) y altura. */
  const origen = (plan, due) => { const id = due.split(':')[0], w = plan.muros.find(q => q.id === id); if (w) return w.a; const b = plan.bloques.find(q => q.id === id); return b ? [b.x + b.ancho / 2, b.y + b.fondo / 2] : [0, 0]; };
  function marco(plan, c) { const ref = tipo(c) === 'pared' ? origen(plan, c.due) : [0, 0], t = [c.n[2], -c.n[0]], off = c.o[0] * c.n[0] + c.o[1] * c.n[1] + c.o[2] * c.n[2], pared = tipo(c) === 'pared'; return { pared, n: c.n, t, ref, off, mide: p => pared ? [(p[0] - ref[0]) * t[0] + (p[2] - ref[1]) * t[1], p[1]] : [p[0], p[2]], punto: (x, y) => { if (!pared) return [x, off * c.n[1], y]; const k = off - ref[0] * c.n[0] - ref[1] * c.n[2]; return [ref[0] + t[0] * x + c.n[0] * k, y, ref[1] + t[1] * x + c.n[2] * k]; } }; }
  const esquinas = c => [[0, 0], [1, 1]].map(([a, b]) => [0, 1, 2].map(e => c.o[e] + c.U[e] * a * c.w + c.V[e] * b * c.h));
  const coplanar = (a, b) => a.reg === b.reg && tipo(a) === tipo(b) && a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] > .9999 && Math.abs((a.o[0] - b.o[0]) * a.n[0] + (a.o[1] - b.o[1]) * a.n[1] + (a.o[2] - b.o[2]) * a.n[2]) < .003;
  function superficie(plan, vol, c) { // todos los trozos de la misma pared, aunque el plano la tenga en varios tramos
    if (c.cat) { const i = vol.caras.flatMap((q, j) => alcanza(vol, c, q, 'esta') ? [j] : []); return { caras: i }; }
    const M = marco(plan, c), l = []; vol.caras.forEach((q, i) => { if (tipo(q) && coplanar(c, q)) { const p = esquinas(q).map(M.mide); l.push({ i, x0: Math.min(p[0][0], p[1][0]), x1: Math.max(p[0][0], p[1][0]), y0: Math.min(p[0][1], p[1][1]), y1: Math.max(p[0][1], p[1][1]) }); } });
    const ini = l.find(q => vol.caras[q.i] === c), junto = M.pared ? [ini] : l, faltan = new Set(l.filter(q => q !== ini)); if (M.pared) for (let k = 0; k < junto.length; k++) for (const q of faltan) { const a = junto[k]; if (vol.caras[q.i].due === vol.caras[a.i].due || q.x0 < a.x1 + .01 && q.x1 > a.x0 - .01 && q.y0 < a.y1 + .01 && q.y1 > a.y0 - .01) { junto.push(q); faltan.delete(q); } }
    return { M, caras: junto.map(q => q.i), x0: Math.min(...junto.map(q => q.x0)), x1: Math.max(...junto.map(q => q.x1)), y0: Math.min(...junto.map(q => q.y0)), y1: Math.max(...junto.map(q => q.y1)) };
  }
  function piezas(plan, vol) { // cada cara, partida por sus zonas
    const porZona = (plan.acabados?.zonas || []).map(z => { const c = vol.caras.find(q => supDe(q) === z.sup && estancia(vol, q.reg)?.id === z.est); return c && { z, c, M: marco(plan, c) }; }).filter(Boolean), r = [];
    vol.caras.forEach((c, i) => {
      const t = tipo(c); if (!t) { r.push({ i, a0: 0, a1: c.w, b0: 0, b1: c.h, f: null, zona: '' }); return; } const r0 = c.frente ? forma(plan, c) : '';
      let l = [{ i, a0: 0, a1: c.w, b0: 0, b1: c.h, f: base(plan, c, estancia(vol, c.reg)), zona: '', ...(r0 ? { forma: r0 } : {}) }];
      for (const { z, c: q, M } of porZona) {
        if (!coplanar(q, c)) continue; const p = [M.punto(z.x0, z.y0), M.punto(z.x1, z.y1)].map(P => { const d = [0, 1, 2].map(e => P[e] - c.o[e]); return [d[0] * c.U[0] + d[1] * c.U[1] + d[2] * c.U[2], d[0] * c.V[0] + d[1] * c.V[1] + d[2] * c.V[2]]; }), A0 = Math.min(p[0][0], p[1][0]), A1 = Math.max(p[0][0], p[1][0]), B0 = Math.min(p[0][1], p[1][1]), B1 = Math.max(p[0][1], p[1][1]);
        l = l.flatMap(k => { const a0 = Math.max(k.a0, A0), a1 = Math.min(k.a1, A1), b0 = Math.max(k.b0, B0), b1 = Math.min(k.b1, B1); if (a1 - a0 < .001 || b1 - b0 < .001) return [k]; return [{ ...k, a1: a0 }, { ...k, a0: a1 }, { ...k, a0, a1, b1: b0 }, { ...k, a0, a1, b0: b1 }, { i, a0, a1, b0, b1, f: z.f, zona: z.id }].filter(x => x.a1 - x.a0 >= .001 && x.b1 - x.b0 >= .001); });
      }
      r.push(...l);
    });
    return r;
  }
  /* Puertas, ventanas y armarios. cats: partes que se pintan; alcance: esta | cara | estancia | casa; reg: la estancia, para «estancia». */
  const alcanza = (vol, c, k, alcance, { cats = [c.cat], reg = 0 } = {}) => cats.includes(tipo(k)) && (alcance === 'casa' || (alcance === 'estancia' ? !!vol.elementos.get(k.el)?.regs.includes(reg) : k.el === c.el && (alcance !== 'cara' || k.lado === c.lado)));
  const forma = (plan, c) => { const b = plan.acabados?.formas; if (!b || !c.cat) return ''; const k = c.el + ':' + c.cat, r = c.lado && b[k + ':' + c.lado] || b[k] || b[c.cat]; return r === 'lisa' ? '' : r || ''; };
  const ponerForma = (plan, vol, c, alcance, id, o) => ponerElemento(plan, vol, c, alcance === 'cara' && (Formas_.acristalado(id) || Formas_.acristalado(forma(plan, c))) ? 'esta' : alcance, id, { ...o, cats: [c.cat] }, datos(plan).formas ||= {}); // un cristal se ve por los dos lados
  /* Tiradores y cristales: qué modelo lleva cada elemento. cat: tirador (puertas), asa (armarios); cristal (ventanas y puertas metálicas), luna (puertas de paso), mampara. */
  const valor = (d, el, cat, lado) => d && (lado && d[el + ':' + cat + ':' + lado] || d[el + ':' + cat] || d[cat]) || '';
  const tirador = (plan, t) => valor(plan.acabados?.tiradores, t.el, t.cat, t.lado) || t.ini;
  const clase = E => E.tipo === 'cocina' ? 'vitrina' : E.tipo === 'mampara' ? 'mampara' : E.cats[0] === 'puerta' ? 'luna' : 'cristal', cristal = (plan, el, cat) => valor(plan.acabados?.cristales, el, cat) || 'claro';
  const lleva = (E, cat) => E.partes ? E.partes.includes(cat) : E.cats.includes(cat) || cat === 'interior' && E.cats[0] === 'armario' || (cat === 'asa' ? E.cats[0] === 'armario' : cat === 'tirador' ? E.tipo === 'puerta' : clase(E) === cat && E.cats[0] !== 'armario');
  const ponerTirador = (plan, vol, c, alcance, id, o) => ponerElemento(plan, vol, c, alcance, id, o, datos(plan).tiradores ||= {}), ponerCristal = (plan, vol, c, alcance, id, o) => ponerElemento(plan, vol, c, alcance === 'cara' ? 'esta' : alcance, id, o, datos(plan).cristales ||= {});
  const toca = (vol, c, k, alcance, { cats, reg }) => cats.includes(k.cat) && (alcance === 'casa' || (alcance === 'estancia' ? !!vol.elementos.get(k.el)?.regs.includes(reg) : k.el === c.el && (alcance !== 'cara' || !k.lado || k.lado === c.lado))); // tiradores y cristales a los que llega un alcance
  function ponerElemento(plan, vol, c, alcance, f, { cats = [c.cat], reg = 0 } = {}, b = datos(plan).base) {
    for (const cat of cats) {
      if (alcance === 'casa') { for (const k of Object.keys(b)) if (k.split(':').includes(cat)) delete b[k]; b[cat] = f; continue; }
      if (alcance === 'cara' && c.lado) { b[c.el + ':' + cat + ':' + c.lado] = f; continue; }
      for (const [id, q] of vol.elementos) if (lleva(q, cat) && (alcance === 'estancia' ? q.regs.includes(reg) : id === c.el)) { for (const s of ['s+', 's-']) delete b[id + ':' + cat + ':' + s]; b[id + ':' + cat] = f; }
    } return true;
  }
  function poner(plan, vol, c, zona, alcance, f, opciones) { if (c.cat) return ponerElemento(plan, vol, c, alcance, f, opciones); // alcance: esta | estancia | casa
    const d = datos(plan), e = estancia(vol, c.reg), t = tipo(c), b = d.base; if (!e) return false; if (zona && alcance === 'esta') { const z = d.zonas.find(q => q.id === zona); if (!z) return false; z.f = f; return true; }
    const pared = k => !/^(suelo|techo|pared)/.test(k) && !CARPINTERIA.test(k), propias = k => t === 'pared' ? pared(k) || k.startsWith('pared') : k.startsWith(t);
    if (alcance === 'casa') { for (const k of Object.keys(b)) if (propias(k) && !vol.estancias.some(q => q.abierta && k.endsWith(':' + q.id))) delete b[k]; b[t] = f; } else if (alcance === 'estancia' || t !== 'pared') { for (const k of Object.keys(b)) if (propias(k) && k.endsWith(':' + e.id)) delete b[k]; b[t + ':' + e.id] = f; }
    else for (const i of superficie(plan, vol, c).caras) b[vol.caras[i].due + ':' + e.id] = f;
    return true;
  }
  function nuevaZona(plan, vol, c, { x0, x1, y0, y1 }, f) {
    const d = datos(plan), id = 'Z' + (1 + Math.max(0, ...d.zonas.map(z => +z.id.slice(1) || 0))), r = v => Math.round(v * 1000) / 1000; d.zonas.push({ id, sup: supDe(c), est: estancia(vol, c.reg).id, x0: r(x0), x1: r(x1), y0: r(y0), y1: r(y1), f }); return id;
  }
  return { INICIO, FIJAS, tirador, clase, cristal, ponerTirador, ponerCristal, toca, forma, ponerForma, alcanza, tipo, estancia, base, marco, superficie, piezas, poner, nuevaZona };
})();
if (typeof module !== 'undefined') module.exports = Acabados;
