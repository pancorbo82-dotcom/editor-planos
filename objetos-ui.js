'use strict';
/* Muebles y objetos: el panel «Amueblar» de la vista 3D y su edición en el plano. Elegir en el catálogo, tocar dónde va, mover, girar, cambiar medidas y acabados, repetir y quitar. Usa las funciones de app.js. */
let cosa = null, familiaCosa = 'muebles', buscaCosa = '', parteCosa = '', tipoCosa = '', deCosa = ''; const grupoCosa = { muebles: 'sofas', objetos: 'aparatos' }; // cosa: { pone: modelo por colocar, sel: objeto elegido, va: dónde se está arrastrando }
const PASOS_COSA = 15, COLORES_COSA = ['#f2f0ea', '#d8d2c4', '#c3c6c8', '#55595c', '#1f2124', '#b3473c', '#d98c4a', '#dcb552', '#6f8d6a', '#8fb0a8', '#4f6f8f', '#c99aa0'];
const FAMILIAS_COSA = { muebles: Objetos.MUEBLES, objetos: Objetos.GRUPOS }, TODAS = [...Objetos.PROPIOS, ...Objetos.LISTA];
// Qué acabados se ofrecen en cada parte de un mueble a medida: [nombre, materiales]
const DURO = [['Madera', m => ['maciza', 'chapa'].includes(m.grupo)], ['Lacado', m => m.grupo === 'lacado'], ['Piedra', m => ['marmol', 'cuarzo', 'porcelanico', 'solida'].includes(m.grupo)], ['Metal', m => m.grupo === 'metal'], ['Laminado', m => m.grupo === 'laminado']];
const TELAS = [['Telas', m => /^ac_fabric/.test(m.id)], ['Cuero', m => /^ac_leather/.test(m.id)]], TIPOS_ACABADO = { tela: TELAS, madera: DURO.slice(0, 2), duro: DURO, alfombra: [['Moquetas', m => /^(ac_carpet|terry|ac_tatami)/.test(m.id)], ...TELAS, ['Fibras', m => /^ac_(wicker|cork)/.test(m.id)]] };
function dejarObjetos() { if (!cosa) return; cosa = null; $('luz').classList.remove('pinta', 'breve'); document.body.classList.remove('pintando'); const V = Vista3D.estado; if (V) { V.modoObj = null; Objetos3D.marca(null); } }
function cambiarCosas(hacer) {
  const p = Geo.copia(plan); p.objetos ||= []; if (hacer(p.objetos, p) === false) return false; if (!p.objetos.length) delete p.objetos; aplicar(p); if (!en3d) return true; hechos3d++; const V = Vista3D.estado; V.plan = plan; Objetos3D.poner(plan); if (V.calculada && !V.luzVieja) { V.luzVieja = true; setTimeout(() => nota('La luz calculada era la de antes. Cuando termines de amueblar, vuelve a calcularla en «Luz».'), 1600); } return true;
}
const cosaDe = id => plan.objetos?.find(o => o.id === id), cambiarCosa = (id, c) => cambiarCosas((l, p) => c(l.find(o => o.id === id), p)), nombreCosa = o => Objetos.de(o.m).nombre;
const medidasCosa = t => cm(t[0]) + ' × ' + cm(t[2]) + ' cm, alto ' + cm(t[1]) + ' cm';
const MOTIVO_COSA = { techo: 'Esta lámpara va en el techo. Toca el techo o el suelo de una estancia.', pared: 'Esto va en la pared. Toca una pared.', suelo: 'Este mueble va en el suelo. Toca el suelo de una estancia.' };
const DONDE_COSA = { techo: 'Toca el techo, o el suelo debajo de donde la quieres.', pared: 'Toca la pared a la altura que quieras.', suelo: 'Toca el suelo donde lo quieres. Cerca de una pared, se coloca junto a ella.', libre: 'Toca dónde ponerlo: un mueble, una balda, el suelo o encima de otro objeto.' };
function colocada(o, a, nueva) { // sitio definitivo: los muebles de suelo se arriman a las paredes
  const s = { x: a.x, y: a.y, z: a.z ?? 0, en: a.en, giro: a.giro ?? o.giro ?? 0 }; if (Objetos.clase(o.m) !== 'suelo') return s; const w = nueva && Objetos.conEspalda(o.m) && Objetos.aPared(o, s, plan, Objetos.talla(o)[2] / 2 + .7); const r = Objetos.arrimar(o, w || s, plan, .12); return { ...r, z: 0 };
}
function empezarObjetos() {
  const P = panel3d('verObjetos', 'Amueblar'); cosa = { pone: null, sel: null }; P.classList.add('pinta'); document.body.classList.add('pintando');
  Vista3D.estado.modoObj = { toca: tocarCosa, coge: e => { const id = !cosa.pone && Objetos3D.tocado(e); if (!id || id !== cosa.sel) return false; cosa.va = null; return true; },
    lleva: e => { const o = cosaDe(cosa.sel), a = o && Objetos3D.apoyo(e, o, o.id); if (!a || a.no) return; const s = colocada({ ...o, giro: Objetos.sitio(o, plan).giro }, a); cosa.va = s; const p = Geo.copia(plan); Objetos.mudar(p, o.id, s); for (const q of p.objetos) { const k = Objetos.sitio(q, p), h = Objetos.sitio(cosaDe(q.id), plan); if (q.id === o.id || k.x !== h.x || k.y !== h.y || k.giro !== h.giro) { Objetos3D.mueve(q.id, k); (cosa.movidos ||= new Set()).add(q.id); } } },
    deja: bien => { const a = cosa.va, id = cosa.sel; cosa.va = null; if (!a || !bien) { Objetos3D.poner(plan); return; } cambiarCosas((l, p) => { Objetos.mudar(p, id, a); }); avisarCosa(id); } }; pintarObjetos();
}
function tocarCosa(e) {
  if (cosa.pone) { const nuevo = { m: cosa.pone, ...structuredClone(cosa.copia || {}) }, a = Objetos3D.apoyo(e, nuevo); if (!a || a.no) return nota(MOTIVO_COSA[a?.no] || 'Ahí no se puede apoyar. Toca un mueble, una balda, el suelo u otro objeto.');
    const id = nuevaCosa(nuevo, { ...a, giro: a.giro ?? cosa.giro ?? frenteDe(a) }); if (!id) return; Object.assign(cosa, { pone: null, sel: id, copia: null, giro: null }); Objetos3D.marca(id); pintarObjetos(); $('nota').hidden = true; avisarCosa(id); return; }
  const id = Objetos3D.tocado(e); if (id) { cosa.sel = id; Objetos3D.marca(id); pintarObjetos(); } else if (cosa.sel) { cosa.sel = null; Objetos3D.marca(null); pintarObjetos(); } else nota('Elige algo de la lista para ponerlo, o toca lo que ya esté puesto para moverlo.');
}
function nuevaCosa(nuevo, a) { let id; return cambiarCosas((l, p) => { if (l.length >= Objetos.MAX) { nota('Has llegado al máximo de ' + Objetos.MAX + ' muebles y objetos.'); return false; } id = Objetos.nuevoId(p); l.push(Objetos.poner({ id, ...nuevo }, p, colocada({ ...nuevo, giro: a.giro }, a, true))); }) && id; }
function frenteDe(a) { // de frente al que mira: como el mueble, o hacia la cámara
  const b = plan.bloques.find(q => q.id === a.en); if (b?.cocina && !b.cocina.isla) return b.giro || 0; const c = Vista3D.estado.camara.position, g = Math.atan2(-(c.x - a.x), c.z - a.y) * 180 / Math.PI; return Math.round(g / 45) * 45;
}
function avisosCosa(o) { // lo que conviene saber de dónde ha quedado
  const l = [], s = Objetos.puesto(o, plan), g = q => Objetos.de(q.m).grupo, silla = q => g(q) === 'sillas' || /^silla_/.test(q.m), mesa = q => ['mesas', 'trabajo'].includes(g(q)) || /^m_(mesa|redonda)/.test(q.m), plana = q => Objetos.talla(q)[1] < .035, suelo = Objetos.clase(o.m) === 'suelo';
  const q = plana(o) ? null : (plan.objetos || []).find(x => x.id !== o.id && !plana(x) && !(silla(o) && mesa(x) || mesa(o) && silla(x)) && !(Objetos.clase(x.m) === 'libre' && suelo || Objetos.clase(o.m) === 'libre' && Objetos.clase(x.m) === 'suelo') && Objetos.choca(s, Objetos.puesto(x, plan))); if (q) l.push('Se monta con otro: ' + nombreCosa(q).toLowerCase() + '.');
  const b = o.tapa && plan.bloques.find(x => x.id === o.en), alto = b && plan.bloques.filter(x => x.cocina && x.cocina.z > b.cocina.alto).find(x => Geo.distPol([s.x, s.y], Geo.rectBloque(x)) < .01), t = Objetos.talla(o); if (alto && s.z + t[1] > alto.cocina.z + .001) l.push('No cabe debajo del mueble alto: mide ' + cm(t[1]) + ' cm y hay ' + cm(alto.cocina.z - s.z) + '.');
  if (suelo && !plana(o)) { const H = Objetos.huella(o, s); if (t[1] > plan.alturaTecho) l.push('Es más alto que el techo.'); if (plan.muros.some(w => !(w.alto && w.alto < .3) && Objetos.pisan(H, Geo.cuerpo(w, plan.muros), .02))) l.push('Se mete en la pared.'); else if (plan.bloques.some(b => !(b.cocina && b.cocina.z > .5) && Objetos.pisan(H, rectBloque(b), .02))) l.push('Se monta con un elemento del plano.');
    const h = plan.huecos.find(h => ['puerta', 'paso'].includes(h.tipo) && plan.muros.some(w => w.id === h.muro) && Objetos.pisan(H, h.tipo === 'puerta' ? barrido(h) : delantePaso(h), .04)); if (h) l.push(h.tipo === 'paso' ? 'Estorba en un paso.' : 'Estorba a una puerta al abrirla.');
    const p = Objetos.paso(o, plan); if (p) l.push('Quedan ' + Math.round(p.d * 100) + ' cm hasta ' + p.con + '. Para pasar con comodidad, mejor 60 o más.'); }
  return l;
}
function delantePaso(h) { const w = plan.muros.find(x => x.id === h.muro), { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho); return [mas(p, n, lo - .3), mas(q, n, lo - .3), mas(q, n, hi + .3), mas(p, n, hi + .3)]; }
function avisarCosa(id) { const o = cosaDe(id), l = o ? avisosCosa(o) : []; if (l.length) nota(l[0]); }

/* ---------- catálogo ---------- */
function miniatura(q, b) { const i = document.createElement('img'); i.src = Objetos.mini(q.id); i.alt = ''; i.loading = 'lazy'; i.width = 100; i.height = 85; b.append(i); html('span', q.nombre, b); if (!q.propio && q.mueble && !['adorno', 'pared'].includes(q.grupo)) html('small', Math.round(q.t[0] * 100) + ' × ' + Math.round(q.t[2] * 100), b); }
function catalogo(P, elige, redibuja) {
  const D = html('div', '', P, 'fila familia-cosa'); for (const [k, n] of [['muebles', 'Muebles'], ['objetos', 'Objetos']]) { const b = boton(n, D, () => { familiaCosa = k; buscaCosa = ''; redibuja(); }); b.dataset.familia = k; b.setAttribute('aria-pressed', String(k === familiaCosa)); }
  const B = document.createElement('input'); B.type = 'search'; B.className = 'buscar-cosa'; B.placeholder = 'Buscar…'; B.setAttribute('aria-label', 'Buscar mueble u objeto'); B.value = buscaCosa; P.append(B);
  const F = html('div', '', P, 'fila-familias'); F.id = 'familias'; const g = grupoCosa[familiaCosa]; for (const [k, n] of Object.entries(FAMILIAS_COSA[familiaCosa])) { const b = boton(n, F, () => { grupoCosa[familiaCosa] = k; buscaCosa = ''; redibuja(); }); b.dataset.grupoObjeto = k; b.setAttribute('aria-pressed', String(k === g && !buscaCosa)); if (k === g) setTimeout(() => { F.scrollLeft = b.offsetLeft - F.offsetLeft - 60; }); }
  const M = html('div', '', P); M.id = 'cosas'; const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), llena = () => { M.replaceChildren(); const c = llano(buscaCosa.trim()), l = TODAS.filter(q => c ? c.split(/\s+/).every(x => llano(q.nombre + ' ' + (Objetos.MUEBLES[q.grupo] || Objetos.GRUPOS[q.grupo])).includes(x)) : q.grupo === g); for (const q of l) { const b = boton('', M, () => elige(q)); b.dataset.objeto = q.id; miniatura(q, b); } if (!l.length) html('p', 'No hay nada con ese nombre.', M, 'ayuda'); };
  if (familiaCosa === 'muebles') html('p', 'Muebles de biblioteca: Amazon Berkeley Objects, licencia CC BY 4.0, simplificados. Los de «A tu medida» se construyen aquí.', P, 'ayuda credito');
  B.oninput = () => { buscaCosa = B.value; for (const b of F.children) b.setAttribute('aria-pressed', String(!buscaCosa && b.dataset.grupoObjeto === g)); llena(); }; llena();
}

/* ---------- ficha de lo elegido: sirve en 3D y en el plano ---------- */
function fichaCosa(P, o, redibuja) {
  const q = Objetos.de(o.m), t = Objetos.talla(o), c = k => { cambiarCosa(o.id, k); redibuja(); };
  html('p', medidasCosa(t) + '. Arrástralo para moverlo.', P, 'ayuda'); for (const a of avisosCosa(o)) html('p', a, P, 'aviso');
  if (q.pone !== 'pared') { const g = html('div', '', P, 'fila'), gira = k => c((x, p) => { const s = Objetos.sitio(x, p); if (x.en) x.giro = ((x.giro + k) % 360 + 360) % 360; else Objetos.mudar(p, x.id, { ...s, giro: s.giro + k }); }); boton('↺ Girar', g, () => gira(-PASOS_COSA)).id = 'cosa-izq'; boton('Girar ↻', g, () => gira(PASOS_COSA)).id = 'cosa-der'; boton('90°', g, () => gira(90)).id = 'cosa-cuarto'; boton('Media vuelta', g, () => gira(180)).id = 'cosa-vuelta'; }
  else campo(P, 'Altura desde el suelo', cm(o.z), v => c((x, p) => { x.z = mm(Math.max(0, Math.min(p.alturaTecho - t[1], v / 100))); }), 'cm').id = 'cosa-altura';
  const l = Objetos.limites(q); if (l) medidasDe(P, o, q, t, l, c);
  if (q.propio) { for (const [k, [n, op]] of Object.entries(q.ops || {})) selector(P, n, op, o.v?.[k] || '', v => c(x => { x.v = { ...x.v }; if (v) x.v[k] = v; else delete x.v[k]; if (!Object.keys(x.v).length) delete x.v; })).dataset.opcion = k; acabadosDe(P, o, q, c, redibuja); }
  if (q.c) colores(P, o.c || q.c, [q.c, ...COLORES_COSA], v => c(x => { x.c = v; }), 'cosa-color');
}
function medidasDe(P, o, q, t, l, c) {
  const pon = n => c((x, p) => { const s = Objetos.sitio(x, p), w = Objetos.conEspalda(x.m) && !x.en && Objetos.aPared(x, s, p, t[2] / 2 + .04); const r = Objetos.ajusta(x.m, n); if (r) x.t = r; if (w && q.pone !== 'pared') Object.assign(x, (({ x, y }) => ({ x: mm(x), y: mm(y) }))(Objetos.aPared(x, s, p, 2) || s)); else if (w) { const k = Objetos.aPared(x, s, p, 2); if (k) Object.assign(x, { x: mm(k.x), y: mm(k.y) }); } });
  if (q.medidas) { const k = q.medidas.findIndex(([, m]) => Math.abs(m[0] - t[0]) < .002 && (q.id !== 'm_cama' || Math.abs(m[2] - t[2]) < .002)); selector(P, q.id === 'm_cama' ? 'Colchón' : 'Pulgadas', [...(k < 0 ? [['', 'A medida']] : []), ...q.medidas.map(([n], i) => [String(i), n])], k < 0 ? '' : String(k), v => { if (v) { const m = q.medidas[+v][1]; pon(q.id === 'm_cama' ? [m[0], t[1], m[2]] : m); } }).id = 'cosa-medida'; }
  for (const [n, e] of [['Ancho', 0], ['Fondo', 2], ['Alto', 1]]) { if (l[e][0] === l[e][1]) continue; const i = campo(P, n, cm(t[e]), v => { const m = v / 100; if (m < l[e][0] - 1e-6 || m > l[e][1] + 1e-6) { nota(n + ': entre ' + cm(l[e][0]) + ' y ' + cm(l[e][1]) + ' cm.'); i.value = cm(t[e]); return; } pon(t.map((x, j) => j === e ? mm(m) : x)); }, 'cm'); i.id = 'cosa-' + n.toLowerCase(); }
}
function colores(P, actual, lista, pon, id) {
  html('h3', 'Color', P); const C = html('div', '', P); C.id = 'colores'; for (const c of new Set(lista)) { const b = boton('', C, () => pon(c)); b.style.background = c; b.setAttribute('aria-label', 'Color ' + c); b.dataset.color = c; b.setAttribute('aria-pressed', String(actual === c)); } const l = html('label', 'Otro color', P, 'campo'), i = document.createElement('input'); i.type = 'color'; i.value = actual; i.id = id; i.onchange = () => pon(i.value); l.append(i);
}
function acabadosDe(P, o, q, c, redibuja) {
  const partes = Object.entries(q.partes); if (!partes.length) return; if (!q.partes[parteCosa] || deCosa !== o.id) { parteCosa = partes[0][0]; tipoCosa = ''; deCosa = o.id; } const [, clase] = q.partes[parteCosa], f = Medida.acabado(o, parteCosa), m = materialDe(plan, f.m), tipos = TIPOS_ACABADO[clase], suyo = tipos.find(([, s]) => s(m))?.[0] || tipos[0][0], tipo = tipos.some(x => x[0] === tipoCosa) ? tipoCosa : suyo;
  html('h3', 'Acabado', P); if (partes.length > 1) { const F = html('div', '', P, 'fila partes-cosa'); for (const [k, [n]] of partes) { const b = boton(n, F, () => { parteCosa = k; tipoCosa = ''; redibuja(); }); b.dataset.parte = k; b.setAttribute('aria-pressed', String(k === parteCosa)); } }
  if (tipos.length > 1) selector(P, 'Material', tipos.map(([n]) => [n, n]), tipo, v => { tipoCosa = v; redibuja(); }).id = 'cosa-tipo';
  const pon = k => c(x => { x.p = { ...x.p, [parteCosa]: k }; }), G = html('div', '', P); G.id = 'muestras'; for (const x of MATERIALES.filter(tipos.find(([n]) => n === tipo)[1])) { const b = boton('', G, () => pon({ m: x.id, ...(x.tinte && f.c ? { c: f.c } : x.liso && !x.metal ? { c: f.c || '#f1efea' } : {}) })); b.dataset.acabado = x.id; b.setAttribute('aria-pressed', String(x.id === f.m)); if (x.liso) { const i = html('i', '', b); i.style.cssText = 'display:block;height:58px;margin-bottom:5px;background:' + (x.metal ? 'rgb(' + (x.medio || [.5, .5, .5]).map(v => Math.round(255 * v ** (1 / 2.2))) + ')' : f.c || '#f1efea'); } else { const i = document.createElement('img'); i.alt = ''; i.loading = 'lazy'; i.src = Vista3D.materiales?.[x.id + '-mini'] || 'lib/materiales/' + x.id + '-mini.webp'; b.append(i); } html('span', x.nombre, b); }
  if (m.tinte) colores(P, f.c || '#' + (m.medio || [.8, .8, .78]).map(v => Math.round(255 * v ** (1 / 2.2)).toString(16).padStart(2, '0')).join(''), [...COLORES_COSA, ...COLORES.map(x => x[1])], v => pon({ m: m.id, c: v }), 'cosa-tinte');
}
const copiaDe = o => { const { id, x, y, z, giro, en, tapa, ...r } = structuredClone(o); return r; };
function quitarCosa(id) { const l = Objetos.encima(plan, id); cambiarCosas((_, p) => { for (const q of l) { const x = p.objetos.find(o => o.id === q.id); x.z = 0; } p.objetos = p.objetos.filter(z => z.id !== id); }); if (l.length) nota('Lo que había encima se ha quedado en el suelo. Puedes deshacerlo.'); }
function pintarObjetos() {
  const P = $('luz'), alto = P.dataset.cosa === (cosa.sel || '') ? P.scrollTop : 0; P.dataset.cosa = cosa.sel || ''; const M0 = $('muestras')?.scrollTop || 0; P.replaceChildren(); cerrar(P, cerrarLuz); P.classList.toggle('breve', !!cosa.pone); const o = cosa.sel && cosaDe(cosa.sel);
  if (cosa.pone) { html('h2', Objetos.de(cosa.pone).nombre, P); html('p', DONDE_COSA[Objetos.clase(cosa.pone)], P, 'ayuda'); boton('Cancelar', html('div', '', P, 'fila'), () => { cosa.pone = null; pintarObjetos(); }).id = 'cosa-cancelar'; return; }
  if (o) { html('h2', nombreCosa(o), P); fichaCosa(P, o, pintarObjetos);
    const h = html('div', '', P, 'fila'); boton('Poner otro igual', h, () => { Object.assign(cosa, { pone: o.m, sel: null, copia: copiaDe(o), giro: Objetos.sitio(o, plan).giro }); Objetos3D.marca(null); pintarObjetos(); }).id = 'cosa-otro'; boton('Quitar', h, () => { quitarCosa(o.id); cosa.sel = null; Objetos3D.marca(null); pintarObjetos(); }, 'peligro').id = 'cosa-quitar'; boton('‹ Ver la lista', P, () => { cosa.sel = null; Objetos3D.marca(null); pintarObjetos(); }, 'ancho').id = 'cosa-lista'; pieObjetos(P); P.scrollTop = alto; if ($('muestras')) $('muestras').scrollTop = M0; return; }
  html('h2', 'Amueblar', P); html('p', 'Elige algo y toca dónde ponerlo. Para mover lo que ya esté, tócalo.', P, 'ayuda');
  catalogo(P, q => { Object.assign(cosa, { pone: q.id, sel: null, copia: null, giro: null }); Objetos3D.marca(null); if (!q.propio) Objetos.pedir(q.id).catch(() => nota('No se ha podido descargar. Hace falta conexión la primera vez.')); pintarObjetos(); }, pintarObjetos); pieObjetos(P); P.scrollTop = alto;
}
function pieObjetos(P) { const u = boton('Deshacer', html('div', '', P, 'fila'), () => { if (!hechos3d) return; const x = exterior(); hechos3d--; deshacer(); plan.exterior = x; guardar(); Vista3D.vestir(plan); if (cosa.sel && !cosaDe(cosa.sel)) { cosa.sel = null; Objetos3D.marca(null); } pintarObjetos(); }); u.id = 'deshacer-cosa'; u.disabled = !hechos3d; }

/* ---------- en el plano ---------- */
function menuMuebles(M) { catalogo(M, q => { util = 'objeto'; modelo = { m: q.id }; menu = false; elegido = null; refrescar(); nota({ techo: 'Toca el punto del techo donde la quieres.', pared: 'Toca cerca de la pared donde va.', suelo: 'Toca dónde lo quieres. Cerca de una pared, se coloca junto a ella.', libre: 'Toca dónde lo quieres: en el suelo, en una encimera o en una mesa.' }[Objetos.clase(q.id)]); }, pintarMenu); }
function ponerEnPlano(n, p) { // coloca el modelo elegido y devuelve su identificador, o null
  const nuevo = structuredClone(modelo), { giro, ...r } = nuevo, k = Objetos.clase(r.m), q = Objetos.de(r.m), o = { ...r, z: k === 'pared' ? q.alto ?? Math.max(.4, 1.6 - q.t[1] / 2) : 0, giro: giro || 0 }; n.objetos ||= []; if (n.objetos.length >= Objetos.MAX) { nota('Has llegado al máximo de ' + Objetos.MAX + ' muebles y objetos.'); return null; }
  let s = { ...Objetos.posar(o, n, ...p), giro: o.giro }; if (k === 'pared') { s = Objetos.aPared(o, s, n, 1.2); if (!s) { nota('Esto va en la pared. Toca más cerca de una.'); return null; } } else if (k === 'suelo') { const w = Objetos.conEspalda(o.m) && giro === undefined && Objetos.aPared(o, s, n, Objetos.talla(o)[2] / 2 + .6); s = Objetos.arrimar(o, w || s, n, TIRA()); }
  const id = Objetos.nuevoId(n); n.objetos.push(Objetos.poner({ id, ...r }, n, s)); return id;
}
function arrastrarCosa(n, id, delta) { // mientras se arrastra en el plano
  const o = n.objetos.find(x => x.id === id), k = Objetos.clase(o.m), a = Objetos.sitio(o, n), x = a.x + delta[0], y = a.y + delta[1]; let s = { ...Objetos.posar({ ...o, giro: a.giro }, n, x, y) }; if (k === 'pared') s = Objetos.aPared(o, { ...s, z: o.z }, n, 1.2) || { ...a }; else if (k === 'suelo') s = Objetos.arrimar(o, { ...s, giro: a.giro }, n, TIRA()); Objetos.mudar(n, id, s); return s.pegado;
}
const huellaDe = o => Objetos.huella(o, Objetos.sitio(o, plan));
function verCosa(f, o) { lista([['Medidas', medidasCosa(Objetos.talla(o))]], f); }
function editarCosa(f, o) {
  const g = html('div', '', f, 'fila'); boton('Poner otro igual', g, () => { util = 'objeto'; modelo = { ...copiaDe(o), giro: Objetos.sitio(o, plan).giro }; elegido = null; refrescar(); nota('Toca dónde quieres el otro.'); }).id = 'cosa-otro'; fichaCosa(f, o, () => { ficha(); if ($('muestras')) $('muestras').scrollTop = 0; });
}
function dibujarObjetos(g, cual) { // en el plano, un símbolo sencillo visto desde arriba
  const l = (plan.objetos || []).map(o => ({ o, s: Objetos.sitio(o, plan) })).sort((a, b) => a.s.z - b.s.z || Objetos.talla(a.o)[1] - Objetos.talla(b.o)[1]);
  for (const { o, s } of l) { const q = Objetos.de(o.m), G = el('g', { transform: `translate(${s.x} ${s.y}) rotate(${s.giro})`, class: 'cosa' + (o.id === cual ? ' elegido' : ''), 'data-id': o.id }, g); simbolo(G, o.m, q, Objetos.talla(o), o.v || {}); }
}
function simbolo(G, m, q, [W, , F], v) {
  const a = W / 2, b = F / 2, r = (x0, y0, x1, y1, c = 'objeto', k = 0) => el('rect', { x: x0, y: y0, width: Math.max(.001, x1 - x0), height: Math.max(.001, y1 - y0), rx: Math.min(k, (x1 - x0) / 2, (y1 - y0) / 2), class: c }, G), li = (x0, y0, x1, y1) => el('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: 'raya' }, G), ov = (x, y, c = 'objeto') => el('ellipse', { rx: x, ry: y, class: c }, G), g = q.grupo, redondo = /redond|yute|^puf_(redondo|marino|verde)|hexagono|^nido_madera|auxiliar_(negra|cesta)|taburete_(bajo|cromo)/.test(m) && m !== 'silla_redonda' && m !== 'butaca_redonda' || v.forma === 'redonda';
  if (q.pone === 'techo' || g === 'luces' && !q.pone) { ov(a, b, 'objeto luz'); li(-a * .7, -b * .7, a * .7, b * .7); li(-a * .7, b * .7, a * .7, -b * .7); return; }
  if (g === 'alfombras' || q.plana) { redondo ? ov(a, b, 'objeto alfombra') : (r(-a, -b, a, b, 'objeto alfombra'), r(-a + .07, -b + .07, a - .07, b - .07, 'raya')); return; } if (redondo) { ov(a, b); return; }
  if (/^(sofa|m_sofa)/.test(m)) { const br = v.brazo === 'no' ? 0 : Math.min(.2, W * .1), n = Math.max(1, Math.round((W - 2 * br) / .8)), L = (W - 2 * br) / n, ch = /chaise|u_azul|esquina/.test(m) || v.chaise, fo = ch ? Math.min(.98, F) : F, iz = v.chaise === 'i' || /cuero_chaise|u_azul|esquina/.test(m), de = v.chaise === 'd' || /chaise_(gris|marino|verde)|u_azul/.test(m), y = -b + Math.min(.24, fo * .26); r(-a, -b, a, -b + fo, 'objeto', .06); if (ch && iz) r(-a, -b, -a + br + L, b, 'objeto', .06); if (ch && de) r(a - br - L, -b, a, b, 'objeto', .06); li(-a + br, y, a - br, y); if (br) { li(-a + br, -b, -a + br, -b + fo); li(a - br, -b, a - br, -b + fo); } for (let i = 1; i < n; i++) li(-a + br + i * L, y, -a + br + i * L, -b + fo); return; }
  if (g === 'camas' || m === 'm_cama') { r(-a, -b, a, b, 'objeto', .03); li(-a, -b + .08, a, -b + .08); const n = W > 1.25 ? 2 : 1, w = Math.min(.72, (W - .1) / n - .04); for (let i = 0; i < n; i++) { const c = (i - (n - 1) / 2) * (W - .06) / n; r(c - w / 2, -b + .14, c + w / 2, -b + .54, 'raya', .06); } li(-a, -b + .68, a, -b + .68); return; }
  if (g === 'butacas' && !/^(puf|banco)/.test(m) || g === 'sillas' && !/^taburete/.test(m) || /^silla_/.test(m)) { r(-a, -b, a, b, 'objeto', .08); const e = Math.min(.1, F * .16); r(-a + W * .06, -b, a - W * .06, -b + e, 'raya', .04); return; }
  if (g === 'guarda' || /^m_(estanteria|tv|comoda)/.test(m)) { r(-a, -b, a, b); li(-a, b - .03, a, b - .03); return; } if (g === 'trabajo') { r(-a, -b, a, b); return; }
  if (/macetero|planta/.test(m)) { ov(a, b); ov(a * .6, b * .6, 'raya'); return; } r(-a, -b, a, b, 'objeto', g in Objetos.MUEBLES ? .01 : Math.min(a, b) * .3);
}
