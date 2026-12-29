'use strict';
const $ = id => document.getElementById(id);
const svg = $('plano'), NS = 'http://www.w3.org/2000/svg';
const { mas, punto, dist, mm, eje, cuerpo, cercano, distSeg, distPol, rectBloque, polHueco } = Geo;
const TIPOS = { fachada: 'Fachada', separacion: 'Separación con vecinos o zona común', tabique: 'Tabique', barandilla: 'Barandilla o cierre',
  puerta: 'Puerta', ventana: 'Ventana', paso: 'Paso sin puerta', frente: 'Frente de armario',
  pilar: 'Pilar', conducto: 'Conducto', chimenea: 'Chimenea', resalte: 'Resalte de muro', armario: 'Armario' };
const GROSOR = { fachada: .3, separacion: .2, tabique: .1, barandilla: .1 };
const NUEVO = { puerta: .825, ventana: 1.2, paso: .8, pilar: [.3, .3], conducto: [.4, .3], chimenea: [.9, .55], armario: [1.2, .6] };
const CAPAS = [['cotas', 'Cotas del plano original', true], ['nombres', 'Estancias y superficies', true], ['huecos', 'Medidas de puertas y ventanas', true],
  ['muros', 'Longitud de muros', false], ['carga', 'Colorear muros por función', false], ['armarios', 'Armarios', true], ['chimenea', 'Chimenea', true], ['pilares', 'Pilares y conductos', true]];
const capas = Object.fromEntries(CAPAS.map(([k, , v]) => [k, v]));
const HERRAMIENTAS = [['elegir', 'Elegir'], ['muro', 'Muro'], ['puerta', 'Puerta'], ['ventana', 'Ventana'], ['paso', 'Paso'], ['armario', 'Armario'], ['pilar', 'Pilar'], ['conducto', 'Conducto'], ['chimenea', 'Chimenea'], ['estancia', 'Estancia']];
const AYUDA = { elegir: 'Toca un elemento y arrástralo para moverlo.', muro: 'Arrastra de un punto a otro para dibujar el muro.', puerta: 'Toca el muro donde va la puerta.', ventana: 'Toca el muro donde va la ventana.', paso: 'Toca el muro donde va el paso.', estancia: 'Toca dentro de la estancia para ponerle nombre.' };
const ARQUITECTO = 'Un arquitecto debe confirmarlo antes de cualquier obra.';

let proyecto = null, plan = null, vista = null, elegido = null, modo = false, util = 'elegir', estirar = true, anchoPrevio = 0;
let atras = [], adelante = [], suelos = null, guia = null, avisados = new Set();

const coma = (v, n = 2) => v.toFixed(n).replace('.', ',');
const m = (v, aprox) => (aprox ? '≈ ' : '') + coma(v) + ' m';
const cm = v => String(Math.round(v * 1000) / 10).replace('.', ',');
const leerNum = t => { const v = Number(String(t).trim().replace(',', '.')); return String(t).trim() && isFinite(v) ? v : NaN; };
function el(tipo, attrs, padre, texto) {
  const e = document.createElementNS(NS, tipo);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (texto !== undefined) e.textContent = texto;
  if (padre) padre.appendChild(e);
  return e;
}
function html(tipo, texto, padre, clase) {
  const e = document.createElement(tipo);
  e.textContent = texto; if (clase) e.className = clase;
  padre.appendChild(e); return e;
}
function boton(texto, padre, accion, clase) { const b = html('button', texto, padre, clase); b.type = 'button'; b.onclick = accion; return b; }
let relojNota;
function nota(t) { $('nota').textContent = t; $('nota').hidden = false; clearTimeout(relojNota); relojNota = setTimeout(() => { $('nota').hidden = true; }, 4500); }
// Pregunta con botones; devuelve el valor elegido o null si se cierra.
function preguntar(texto, opciones, campo) {
  const d = $('dialogo'), f = d.querySelector('form'); d.querySelector('p').textContent = texto; f.replaceChildren();
  let entrada;
  if (campo !== undefined) { entrada = html('input', '', f); entrada.value = campo; entrada.maxLength = 80; entrada.setAttribute('aria-label', texto); entrada.style.cssText = 'font:inherit;min-height:44px;width:100%;padding:0 8px'; }
  const ultimo = opciones.length - 1;
  opciones.forEach(([v, t], i) => { const b = html('button', t, f, i === ultimo ? 'principal' : ''); b.value = v; if (i !== ultimo) b.type = 'button', b.onclick = () => d.close(v); });
  d.returnValue = ''; d.showModal(); entrada?.select();
  return new Promise(ok => { d.onclose = () => ok(d.returnValue ? (entrada && d.returnValue === 'si' ? entrada.value.trim() || null : d.returnValue) : null); });
}

/* ---------- proyectos ---------- */
let relojGuardar, cola = Promise.resolve();
function guardar(ya) {
  if (!proyecto) return cola;
  clearTimeout(relojGuardar);
  const escribir = () => { const p = { ...proyecto, nombre: plan.nombre, plan, fecha: Date.now() }; proyecto = p; cola = cola.then(() => Datos.guardar(p)).catch(() => nota('No se ha podido guardar en este dispositivo. Exporta el archivo para no perderlo.')); return cola; };
  if (ya) return escribir();
  relojGuardar = setTimeout(escribir, 300);
}
addEventListener('pagehide', () => guardar(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) guardar(true); });
async function abrir(p) {
  if (proyecto) await guardar(true);
  proyecto = p; plan = p.plan; atras = []; adelante = []; elegido = null; avisados = new Set(); suelos = null;
  try { localStorage.setItem('editor-planos:abierto', p.id); } catch { /* solo se pierde el recuerdo */ }
  $('vacio').hidden = true; $('titulo').textContent = plan.nombre;
  cerrarPaneles(); encajar(); refrescar();
}
async function crear(plan, original) {
  const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), nombre: plan.nombre, fecha: Date.now(), plan, original: Geo.copia(original || plan) };
  try { await Datos.guardar(p); navigator.storage?.persist?.().catch(() => {}); } catch { nota('Este navegador no permite guardar. Exporta el archivo para no perder los cambios.'); }
  await abrir(p);
}
function enBlanco() { return Geo.validar({ formato: 'editor-planos', version: 1, nombre: 'Plano nuevo', unidad: 'm', alturaTecho: 2.5 }); }
async function importar(texto) {
  try {
    const p = JSON.parse(texto), original = p?.original; if (p) delete p.original;
    await crear(Geo.validar(p), original ? Geo.validar(original) : null); return true;
  } catch (e) { await preguntar('No se ha podido abrir. ' + (e instanceof SyntaxError ? 'El archivo no es válido.' : e.message), [['no', 'Entendido']]); return false; }
}
function exportar() {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify({ ...plan, original: proyecto.original })], { type: 'application/json' }));
  a.href = u; a.download = (plan.nombre.normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'plano') + '.plano.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
  nota('Archivo exportado. Incluye el plano actual y el original.');
}
function cerrar(panel, accion) { const b = boton('×', panel, accion, 'cerrar'); b.setAttribute('aria-label', 'Cerrar'); }
async function pintarProyectos() {
  const P = $('proyectos'); let lista = [];
  if (proyecto) await guardar(true);
  try { lista = await Datos.lista(); } catch { /* sin almacenamiento */ }
  P.replaceChildren(); cerrar(P, cerrarPaneles); html('h2', 'Proyectos', P);
  const f = html('div', '', P, 'fila'); boton('Importar', f, () => $('archivo').click()); boton('Plano en blanco', f, () => crear(enBlanco()).then(() => editar(true)));
  if (proyecto) {
    html('h3', 'Abierto: ' + plan.nombre, P); const g = html('div', '', P, 'fila');
    boton('Exportar', g, exportar);
    boton('Cambiar nombre', g, async () => { const n = await preguntar('Nombre del proyecto', [['no', 'Cancelar'], ['si', 'Guardar']], plan.nombre); if (n && n !== 'no') { aplicar({ ...Geo.copia(plan), nombre: n.slice(0, 80) }); pintarProyectos(); } });
    boton('Duplicar', g, () => crear({ ...Geo.copia(plan), nombre: (plan.nombre + ' (copia)').slice(0, 100) }, proyecto.original));
    boton('Volver al original', g, async () => { if (await preguntar('¿Volver al plano original?\nPodrás deshacerlo mientras no cierres el proyecto.', [['no', 'Cancelar'], ['si', 'Volver al original']]) === 'si') { elegido = null; aplicar({ ...Geo.copia(proyecto.original), nombre: plan.nombre }); cerrarPaneles(); } });
    html('p', 'Exporta de vez en cuando: si borras los datos del navegador, se pierden los proyectos.', P, 'aviso');
  }
  if (lista.length) html('h3', 'En este dispositivo', P);
  for (const p of lista) {
    const d = html('div', '', P, 'proyecto'); html('strong', p.nombre, d); html('small', 'Modificado: ' + new Date(p.fecha).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }), d);
    const g = html('div', '', d, 'fila'); if (p.id === proyecto?.id) html('span', 'Abierto ahora', g, 'ayuda'); else boton('Abrir', g, async () => abrir(await Datos.leer(p.id)));
    boton('Borrar', g, async () => {
      if (await preguntar(`¿Borrar «${p.nombre}» de este dispositivo?\nNo se puede deshacer. Si no lo has exportado, lo perderás.`, [['no', 'Cancelar'], ['si', 'Borrar']]) !== 'si') return;
      if (p.id === proyecto?.id) { clearTimeout(relojGuardar); proyecto = plan = null; elegido = null; editar(false); svg.replaceChildren(); $('titulo').textContent = 'Editor de planos'; $('vacio').hidden = false; }
      await cola; await Datos.borrar(p.id); if (proyecto) pintarProyectos(); else cerrarPaneles();
    }, 'peligro');
  }
}

/* ---------- cambios, deshacer y rehacer ---------- */
function aplicar(nuevo) {
  if (!nuevo) { nota('No cabe: aplastaría una puerta, una ventana o un muro.'); refrescar(); return false; }
  atras.push(plan); if (atras.length > 80) atras.shift(); adelante = [];
  plan = nuevo; cambiado(); return true;
}
function cambiado() { suelos = null; $('titulo').textContent = plan.nombre; if (!buscar(elegido)) elegido = null; guardar(); refrescar(); }
function deshacer() { if (atras.length) { adelante.push(plan); plan = atras.pop(); cambiado(); } }
function rehacer() { if (adelante.length) { atras.push(plan); plan = adelante.pop(); cambiado(); } }
function variar(lista, id, cambio) { const p = Geo.copia(plan), e = p[lista].find(x => x.id === id); return cambio(e, p) === false ? aplicar(null) : aplicar(p); }
function buscar(id, p = plan) {
  if (!id || !p) return null;
  for (const [lista, clase] of [['muros', 'muro'], ['huecos', 'hueco'], ['bloques', 'bloque'], ['estancias', 'estancia']]) { const e = p[lista].find(x => x.id === id); if (e) return { lista, clase, e }; }
  return null;
}
const estructural = o => o.clase === 'muro' ? o.e.tipo !== 'barandilla' : o.clase === 'bloque' && ['pilar', 'resalte'].includes(o.e.tipo);
function textoAviso(o) {
  if (o.clase === 'bloque') return 'Este elemento puede formar parte de la estructura del edificio.\n' + ARQUITECTO;
  return (o.e.carga === 'de carga' ? 'Este muro está marcado como DE CARGA. Tocarlo puede afectar a la estructura del edificio.\n' : o.e.carga === 'no de carga' ? 'Este muro está marcado como no de carga.\n' : 'No está confirmado si este muro es de carga.\n') + ARQUITECTO;
}
async function avisarMovimiento(o) {
  if (!estructural(o)) return;
  if (avisados.has(o.e.id) && o.e.carga !== 'de carga') { nota(ARQUITECTO); return; }
  avisados.add(o.e.id);
  if (await preguntar(textoAviso(o), [['no', 'Deshacer el cambio'], ['si', 'Mantener el cambio']]) !== 'si') { deshacer(); adelante = []; refrescar(); }
}
async function borrar() {
  const o = buscar(elegido); if (!o) return;
  if (estructural(o) && await preguntar('¿Borrar este elemento del plano?\n' + textoAviso(o), [['no', 'Cancelar'], ['si', 'Borrar']]) !== 'si') return;
  elegido = null;
  if (o.clase === 'muro') aplicar(Geo.borrarMuros(plan, new Set([o.e.id])));
  else { const p = Geo.copia(plan); p[o.lista] = p[o.lista].filter(x => x.id !== o.e.id); aplicar(p); }
  nota('Borrado. Puedes deshacerlo.');
}

/* ---------- dibujo ---------- */
const escala = () => svg.clientWidth / vista.w; // píxeles por metro
const pts = l => l.map(p => p.map(v => v.toFixed(3)).join(',')).join(' ');
const murosVisibles = () => plan.muros.filter(w => capas.armarios || w.grupo !== 'armario');
const bloqueVisible = b => b.tipo === 'chimenea' ? capas.chimenea : b.tipo === 'armario' ? capas.armarios : b.tipo === 'resalte' || capas.pilares;
function refrescar() { dibujar(); ficha(); pintarBarra(); }
function dibujar() {
  if (!plan || !vista) return;
  svg.replaceChildren();
  svg.setAttribute('viewBox', [vista.x, vista.y, vista.w, vista.h].join(' '));
  const k = escala(), px = (min, metros) => Math.max(min / k, metros), cerca = k > 48;
  const muros = murosVisibles(), porId = new Map(muros.map(w => [w.id, w]));
  suelos ??= Geo.calcular(plan);
  const suelo = el('g', {}, svg), gm = el('g', {}, svg), gh = el('g', {}, svg), gb = el('g', {}, svg), gt = el('g', {}, svg);
  const clase = (c, id) => c + (id === elegido ? ' elegido' : '');
  el('path', { d: Geo.suelo(suelos), class: 'suelo' }, suelo);
  const orden = { barandilla: 0, tabique: 1, separacion: 2, fachada: 3 };
  for (const w of [...muros].sort((a, b) => orden[a.tipo] - orden[b.tipo])) el('polygon', { points: pts(cuerpo(w, muros)), class: clase(w.tipo + (!capas.carga || w.tipo === 'barandilla' ? '' : w.carga === 'de carga' ? ' carga-si' : w.carga === 'no de carga' ? ' carga-no' : ''), w.id), 'data-id': w.id }, gm);
  const texto = (p, t, cl, tam, giro) => el('text', { x: p[0], y: p[1], class: cl, 'font-size': tam, ...(giro ? { transform: `rotate(${giro} ${p[0]} ${p[1]})` } : {}) }, gt, t);
  const vertical = d => { let a = Math.atan2(d[1], d[0]) * 180 / Math.PI; if (a >= 89.9) a -= 180; if (a < -90.1) a += 180; return a; };

  for (const h of plan.huecos) {
    const w = porId.get(h.muro); if (!w) continue;
    const { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const e = .012, g = el('g', { 'data-id': h.id }, gh), linea = (a, b, cl) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl }, g);
    el('polygon', { points: pts([mas(p, n, lo - e), mas(q, n, lo - e), mas(q, n, hi + e), mas(p, n, hi + e)]), class: clase('hueco-suelo', h.id) }, g);
    if (h.tipo === 'ventana') { for (const o of [lo, (lo + hi) / 2, hi]) linea(mas(p, n, o), mas(q, n, o), 'trazo vidrio'); }
    if (h.tipo === 'frente') linea(p, q, 'trazo frente');
    if (h.tipo === 'puerta') {
      const o = h.lado > 0 ? hi : lo, gira = mas(h.bisagra === 'a' ? p : q, n, o), cierra = mas(h.bisagra === 'a' ? q : p, n, o), abre = mas(gira, n, h.lado * h.ancho);
      const s = (cierra[0] - gira[0]) * (abre[1] - gira[1]) - (cierra[1] - gira[1]) * (abre[0] - gira[0]) > 0 ? 1 : 0;
      linea(gira, abre, 'trazo');
      el('path', { d: `M${cierra} A${h.ancho} ${h.ancho} 0 0 ${s} ${abre}`, class: 'trazo arco' }, g);
    }
    if (capas.huecos && (cerca && h.tipo !== 'frente' || h.id === elegido)) {
      const lado = h.tipo === 'puerta' ? -h.lado : (w.crece || 1) * (h.ancho < .5 ? -1 : 1); // huecos pequeños: rótulo dentro
      texto(mas(c, n, (lado > 0 ? hi : lo) + lado * px(8, .13)), (h.aprox ? '≈' : '') + coma(h.ancho, (h.ancho * 1000) % 10 > .5 && h.tipo === 'puerta' ? 3 : 2), 't-hueco', px(10, .15), vertical(d));
    }
  }
  for (const b of plan.bloques) if (bloqueVisible(b)) el('rect', { x: b.x, y: b.y, width: b.ancho, height: b.fondo, class: clase(b.tipo, b.id), 'data-id': b.id }, gb);
  if (capas.muros && cerca) for (const w of muros) {
    const { L, d, n, lo, hi } = eje(w);
    if (L * k > 36) texto(mas(mas(w.a, d, L / 2), n, (lo + hi) / 2), (w.aprox ? '≈ ' : '') + coma(L), 't-muro', px(10, .14), vertical(d));
  }
  if (capas.nombres) {
    const vistos = new Map();
    for (const r of plan.estancias) {
      const t = px(9.5, .2), c = Geo.recinto(suelos, r.centro), filas = [[k < 40 && r.corto || r.nombre, 't-nombre' + (r.id === elegido ? ' t-guia' : ''), t]];
      if (!c) filas.push(['sin cerrar', 't-medida', t * .9]);
      else if (vistos.has(c.n)) filas.push(['unida a ' + vistos.get(c.n), 't-medida', t * .8]);
      else {
        vistos.set(c.n, r.nombre); filas.push(['≈ ' + coma(c.area, 1) + ' m²', 't-medida', t * .9]);
        if (cerca) filas.push(['≈ ' + coma(c.x1 - c.x0) + ' × ' + coma(c.y1 - c.y0), 't-medida', t * .9]);
      }
      filas.forEach(([s, cl, tam], i) => texto([r.centro[0], r.centro[1] + (i - (filas.length - 1) / 2) * t * 1.15], s, cl, tam));
    }
  }
  if (capas.cotas) for (const c of plan.cotas) {
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L = Math.hypot(dx, dy) || 1, n = [-dy / L, dx / L];
    el('line', { x1: c.a[0], y1: c.a[1], x2: c.b[0], y2: c.b[1], class: 'cota' }, gt);
    for (const p of [c.a, c.b]) { const u = mas(p, n, .12), v = mas(p, n, -.12); el('line', { x1: u[0], y1: u[1], x2: v[0], y2: v[1], class: 'cota' }, gt); }
    texto([(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2], c.texto, 't-cota', px(11, .24), vertical([dx, dy]));
  }
  const o = modo && buscar(elegido);
  if (o?.clase === 'muro') {
    const { d, n, L, lo, hi } = eje(o.e);
    for (const [e, s] of [['a', -1], ['b', 1]]) { const c = mas(o.e[e], d, s * 16 / k); el('circle', { cx: c[0], cy: c[1], r: 9 / k, class: 'asa' }, gt); }
    texto(mas(mas(o.e.a, d, L / 2), n, hi + px(12, .16)), (o.e.aprox ? '≈ ' : '') + coma(L) + ' m', 't-guia', px(13, .18), vertical(d));
  }
  if (guia) {
    el('line', { x1: guia.a[0], y1: guia.a[1], x2: guia.b[0], y2: guia.b[1], class: 'guia' }, gt);
    for (const p of [guia.a, guia.b]) el('circle', { cx: p[0], cy: p[1], r: 6 / k, class: 'asa' }, gt);
    texto([(guia.a[0] + guia.b[0]) / 2, (guia.a[1] + guia.b[1]) / 2 - 18 / k], m(dist(guia.a, guia.b)), 't-guia', px(14, .1));
  }
}

/* ---------- vista: zoom y desplazamiento ---------- */
function encajar() {
  const xs = [], ys = [];
  for (const w of [...plan.muros, ...plan.cotas]) for (const p of [w.a, w.b]) { xs.push(p[0]); ys.push(p[1]); }
  if (!xs.length) { xs.push(0, 10); ys.push(0, 8); }
  const M = .6, x = Math.min(...xs) - M, y = Math.min(...ys) - M, lw = Math.max(...xs) + M - x, lh = Math.max(...ys) + M - y;
  const r = svg.clientWidth / svg.clientHeight, w = Math.max(lw, lh * r), h = w / r;
  vista = { x: x - (w - lw) / 2, y: y - (h - lh) / 2, w, h }; anchoPrevio = svg.clientWidth; dibujar();
}
function acercar(f, cx = svg.clientWidth / 2, cy = svg.clientHeight / 2) {
  if (!plan) return;
  const w = Math.min(200, Math.max(1, vista.w / f)), r = w / vista.w, u = cx / svg.clientWidth, v = cy / svg.clientHeight;
  vista = { x: vista.x + vista.w * u * (1 - r), y: vista.y + vista.h * v * (1 - r), w, h: vista.h * r }; pedir();
}
let pendiente = false;
function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; dibujar(); }); } }
const local = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const metros = p => [vista.x + p[0] / escala(), vista.y + p[1] / escala()];

/* ---------- elegir y arrastrar ---------- */
const distElemento = (o, p) => o.clase === 'muro' ? distPol(p, cuerpo(o.e, plan.muros)) : o.clase === 'hueco' ? distPol(p, polHueco(o.e, plan.muros.find(w => w.id === o.e.muro)))
  : o.clase === 'bloque' ? distPol(p, rectBloque(o.e)) : Math.max(0, Math.abs(p[0] - o.e.centro[0]) - 30 / escala(), Math.abs(p[1] - o.e.centro[1]) - 14 / escala());
// El dedo es más ancho que un tabique: se elige lo más cercano dentro de 16 píxeles.
function tocar(p) {
  const muros = murosVisibles(), ids = new Set(muros.map(w => w.id)); let mejor = null, min = 16 / escala();
  const probar = (clase, e, extra) => { const d = distElemento({ clase, e }, p) + extra / escala(); if (d < min) { min = d; mejor = e.id; } };
  if (capas.pilares || capas.chimenea || capas.armarios) plan.bloques.filter(bloqueVisible).forEach(b => probar('bloque', b, b.tipo === 'resalte' ? 3 : 0));
  plan.huecos.filter(h => ids.has(h.muro)).forEach(h => probar('hueco', h, .5)); muros.forEach(w => probar('muro', w, 1));
  if (capas.nombres) plan.estancias.forEach(r => probar('estancia', r, 6));
  return mejor;
}
const P5 = v => Math.round(v * 20) / 20; // pasos de 5 cm al arrastrar
function iman(p, desde) { // se pega a extremos y muros cercanos, y endereza lo casi recto
  const r = Math.min(.4, 18 / escala()); let q = null, min = r;
  for (const w of plan.muros) for (const e of [w.a, w.b]) if (dist(p, e) < min) { min = dist(p, e); q = [...e]; }
  if (!q) {
    q = [P5(p[0]), P5(p[1])];
    if (desde) { if (Math.abs(p[0] - desde[0]) < Math.abs(p[1] - desde[1]) * .14) q[0] = desde[0]; else if (Math.abs(p[1] - desde[1]) < Math.abs(p[0] - desde[0]) * .14) q[1] = desde[1]; }
    let c = null; min = r;
    for (const w of plan.muros) { const s = cercano(q, w.a, w.b), l = dist(q, s); if (l < min) { min = l; c = { s, w }; } }
    if (c) { // corta con el muro sin perder la dirección recta
      const e = eje(c.w), recto = desde && (q[0] === desde[0] || q[1] === desde[1]) && dist(q, desde) > .01;
      if (recto) { const u = [(q[0] - desde[0]) / dist(q, desde), (q[1] - desde[1]) / dist(q, desde)], z = punto(u, e.n); q = Math.abs(z) > .3 ? mas(desde, u, punto([c.w.a[0] - desde[0], c.w.a[1] - desde[1]], e.n) / z) : q; }
      else q = c.s;
    }
  }
  return q.map(mm);
}
const dedos = new Map(); let movido = 0, gesto = null;
svg.addEventListener('pointerdown', e => {
  if (!plan || e.button > 0) return;
  const s = local(e), p = metros(s);
  if (!dedos.size) {
    movido = 0; gesto = { tipo: 'vista', p };
    const o = modo && buscar(elegido), r = 24 / escala();
    if (modo && util === 'muro') { const a = iman(p); gesto = { tipo: 'trazar', a }; guia = { a, b: a }; }
    else if (o && util === 'elegir') {
      if (o.clase === 'muro') { const d = eje(o.e).d; for (const [x, k] of [['a', -1], ['b', 1]]) if (dist(p, mas(o.e[x], d, k * 16 / escala())) < r * .8) gesto = { tipo: 'extremo', ext: x, o, p, base: plan }; }
      if (gesto.tipo === 'vista' && distElemento(o, p) < r) gesto = { tipo: 'mover', o, p, base: plan };
    }
  } else if (gesto && gesto.tipo !== 'vista') { if (gesto.base) plan = gesto.base; suelos = null; guia = null; gesto = { tipo: 'vista', p }; movido = 99; } // segundo dedo: zoom
  dedos.set(e.pointerId, s); try { svg.setPointerCapture(e.pointerId); } catch { /* puntero ya soltado */ }
});
svg.addEventListener('pointermove', e => {
  const antes = dedos.get(e.pointerId); if (!antes || !plan) return;
  const s = local(e), k = escala(), otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
  movido += Math.hypot(s[0] - antes[0], s[1] - antes[1]); dedos.set(e.pointerId, s);
  if (gesto.tipo === 'vista') {
    const g = otro ? .5 : 1; vista.x -= (s[0] - antes[0]) * g / k; vista.y -= (s[1] - antes[1]) * g / k;
    if (otro) { acercar(Math.hypot(s[0] - otro[0], s[1] - otro[1]) / Math.max(1, Math.hypot(antes[0] - otro[0], antes[1] - otro[1])), (s[0] + otro[0]) / 2, (s[1] + otro[1]) / 2); movido += 10; }
  } else if (movido > 6) arrastrar(metros(s));
  if (movido > 6) pedir();
});
function arrastrar(p) {
  const g = gesto;
  if (g.tipo === 'trazar') { guia.b = iman(p, g.a); return; }
  const delta = [p[0] - g.p[0], p[1] - g.p[1]], o = g.o; let nuevo = null;
  if (g.tipo === 'extremo') nuevo = Geo.alargar(g.base, o.e.id, g.ext, P5(punto(delta, eje(o.e).d)) * (g.ext === 'a' ? -1 : 1));
  else if (o.clase === 'muro') { const { n, d } = eje(o.e), u = P5(punto(delta, n)), v = estirar ? 0 : P5(punto(delta, d)); nuevo = Geo.moverMuro(g.base, o.e.id, [n[0] * u + d[0] * v, n[1] * u + d[1] * v], estirar); }
  else {
    nuevo = Geo.copia(g.base); const x = buscar(o.e.id, nuevo).e;
    if (o.clase === 'hueco') { const w = nuevo.muros.find(w => w.id === x.muro), [a, b] = Geo.tramo(nuevo, w, x.pos + x.ancho / 2, x.id); x.pos = mm(Math.max(a, Math.min(b - x.ancho, x.pos + Math.round(punto(delta, eje(w).d) * 50) / 50))); }
    else if (o.clase === 'bloque') { x.x = mm(x.x + Math.round(delta[0] * 50) / 50); x.y = mm(x.y + Math.round(delta[1] * 50) / 50); }
    else x.centro = [mm(x.centro[0] + delta[0]), mm(x.centro[1] + delta[1])];
  }
  g.tope = !nuevo; if (nuevo) { plan = nuevo; suelos = null; }
}
function soltar(e) {
  if (!dedos.delete(e.pointerId) || dedos.size || !plan) return;
  const g = gesto; gesto = null;
  if (g.tipo === 'trazar') {
    const { a, b } = guia; guia = null;
    if (e.type === 'pointerup' && dist(a, b) >= .1) { const p = Geo.copia(plan), id = Geo.nuevoId(p.muros, 'M'); p.muros.push({ id, a, b, tipo: 'tabique', grosor: GROSOR.tabique, crece: 0, carga: 'sin confirmar' }); elegido = id; aplicar(p); }
    else { nota(AYUDA.muro); dibujar(); }
    return;
  }
  if (g.base && movido > 6) {
    if (e.type !== 'pointerup' || plan === g.base) { plan = g.base; suelos = null; refrescar(); if (g.tope) nota('No cabe: aplastaría una puerta, una ventana o un muro.'); return; }
    const hecho = plan; plan = g.base; const cambia = JSON.stringify(hecho) !== JSON.stringify(plan); suelos = null;
    if (cambia) { aplicar(hecho); avisarMovimiento(g.o); } else refrescar();
    return;
  }
  if (e.type === 'pointerup' && movido <= 6) toque(metros(local(e)));
}
svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
svg.addEventListener('wheel', e => { e.preventDefault(); acercar(Math.exp(-e.deltaY * .0015), ...local(e)); }, { passive: false });
function toque(p) {
  if (!modo || util === 'elegir') { elegido = tocar(p); refrescar(); return; }
  const n = Geo.copia(plan);
  if (['puerta', 'ventana', 'paso'].includes(util)) {
    let w = null, min = 20 / escala(); for (const v of n.muros) { const d = distPol(p, cuerpo(v, n.muros)); if (d < min) { min = d; w = v; } }
    if (!w) return nota(AYUDA[util]);
    const s = punto([p[0] - w.a[0], p[1] - w.a[1]], eje(w).d), [a, b] = Geo.tramo(n, w, s), ancho = Math.min(NUEVO[util], b - a);
    if (ancho < .3) return nota('No queda sitio libre en ese tramo de muro.');
    const h = { id: Geo.nuevoId(n.huecos, 'H'), tipo: util, nombre: '', muro: w.id, pos: mm(Math.max(a, Math.min(b - ancho, s - ancho / 2))), ancho: mm(ancho), alto: util === 'puerta' ? 2.03 : null, antepecho: null };
    if (util === 'puerta') { h.bisagra = 'a'; h.lado = 1; } n.huecos.push(h); elegido = h.id;
    if (w.tipo !== 'barandilla' && w.carga !== 'no de carga') nota('Abrir un hueco en un muro puede afectar a la estructura. ' + ARQUITECTO);
  } else if (util === 'estancia') {
    const id = 'R' + (1 + Math.max(0, ...n.estancias.map(r => +r.id.slice(1)))); n.estancias.push({ id, nombre: 'Estancia', centro: p.map(mm) }); elegido = id;
  } else {
    const [a, f] = NUEVO[util], id = Geo.nuevoId(n.bloques, 'E'); n.bloques.push({ id, tipo: util, nombre: '', x: mm(P5(p[0] - a / 2)), y: mm(P5(p[1] - f / 2)), ancho: a, fondo: f }); elegido = id;
  }
  util = 'elegir'; aplicar(n);
}

/* ---------- ficha del elemento ---------- */
function campo(padre, nombre, valor, alCambiar, unidad) {
  const l = html('label', nombre + (unidad ? ' (' + unidad + ')' : ''), padre, 'campo'), i = document.createElement('input'); l.append(i);
  i.value = valor; if (unidad) i.inputMode = 'decimal'; else l.classList.add('ancho');
  i.onchange = () => { if (!unidad) return alCambiar(i.value.trim().slice(0, 80)); const v = leerNum(i.value); if (!isFinite(v) || v < 0) { nota('Escribe un número válido.'); i.value = valor; } else alCambiar(v); };
  return i;
}
function selector(padre, nombre, opciones, valor, alCambiar) {
  const l = html('label', nombre, padre, 'campo'), s = document.createElement('select'); l.append(s);
  for (const [v, t] of opciones) { const o = html('option', t, s); o.value = v; } s.value = valor; s.onchange = () => alCambiar(s.value); return s;
}
function lista(filas, padre) { const dl = html('dl', '', padre); for (const [a, b] of filas) { html('dt', a, dl); html('dd', b, dl); } }
const horizontal = w => { const d = eje(w).d; return Math.abs(d[0]) >= Math.abs(d[1]); };
const nombreExt = (w, e) => { const o = e === 'a' ? w.b : w.a, x = w[e]; return horizontal(w) ? (x[0] < o[0] ? 'Izquierdo' : 'Derecho') : (x[1] < o[1] ? 'Superior' : 'Inferior'); };
let pasoMover = 5, extremo = 'b', paredes = { x: 1, y: 1 };
function ficha() {
  const f = $('ficha'), o = plan && buscar(elegido), arriba = f.dataset.id === elegido ? f.scrollTop : 0; f.replaceChildren(); f.hidden = !o; f.dataset.id = elegido || ''; document.body.classList.toggle('con-ficha', !!o);
  if (!o) return;
  const e = o.e; cerrar(f, () => { elegido = null; refrescar(); });
  html('h2', o.clase === 'estancia' ? e.nombre : TIPOS[e.tipo] + (e.nombre && e.tipo !== 'frente' ? ': ' + e.nombre : ''), f);
  (modo ? { muro: editarMuro, hueco: editarHueco, bloque: editarBloque, estancia: editarEstancia } : { muro: verMuro, hueco: verHueco, bloque: verBloque, estancia: verEstancia })[o.clase](f, e);
  if (modo) { const g = html('div', '', f, 'fila'); boton('Borrar', g, borrar, 'peligro'); if (e.grupo === 'armario') boton('Quitar armario entero', g, async () => { const ids = Geo.armarioUnido(plan, e.id); if (await preguntar('¿Quitar el armario entero?\nSe borran sus tabiques propios y el frente. Los muros que separan estancias se quedan.\n' + ARQUITECTO, [['no', 'Cancelar'], ['si', 'Quitar']]) === 'si') { elegido = null; aplicar(Geo.borrarMuros(plan, ids)); } }, 'peligro'); }
  f.scrollTop = arriba;
}
function verMuro(f, w) {
  const b = w.tipo === 'barandilla';
  lista([['Longitud', m(eje(w).L, w.aprox)], ['Grosor', cm(w.grosor) + ' cm'], ...(b ? [] : [['Altura', m(plan.alturaTecho)], ['Función', w.carga]])], f);
  if (!b) html('p', ARQUITECTO, f, 'aviso');
}
const verHueco = (f, h) => lista([['Ancho', (h.aprox ? '≈ ' : '') + cm(h.ancho) + ' cm'], ['Alto', h.alto ? cm(h.alto) + ' cm' : 'sin dato'], ...(h.tipo === 'ventana' ? [['Altura desde el suelo', h.antepecho === null ? 'sin dato' : cm(h.antepecho) + ' cm']] : [])], f);
function verBloque(f, b) { lista([['Medidas', cm(b.ancho) + ' × ' + cm(b.fondo) + ' cm']], f); if (b.tipo === 'pilar') html('p', 'Puede ser estructura. ' + ARQUITECTO, f, 'aviso'); }
function verEstancia(f, r) { const c = Geo.recinto(suelos, r.centro); if (c) lista([['Superficie', '≈ ' + coma(c.area) + ' m²'], ['Ancho', m(c.x1 - c.x0, true)], ['Fondo', m(c.y1 - c.y0, true)]], f); else html('p', 'Los muros no cierran esta estancia.', f, 'ayuda'); }
function editarMuro(f, w) {
  const L = eje(w).L, cambiar = c => variar('muros', w.id, c);
  campo(f, 'Longitud', coma(L, 3).replace(/0$/, ''), v => {
    const p = Geo.alargar(plan, w.id, extremo, v - L); if (p) p.muros.find(x => x.id === w.id).aprox = false;
    if (aplicar(p)) avisarMovimiento({ clase: 'muro', e: w });
  }, 'm');
  selector(f, 'Extremo que se mueve', ['a', 'b'].map(x => [x, nombreExt(w, x)]), extremo, v => { extremo = v; });
  campo(f, 'Grosor', cm(w.grosor), v => v >= 1 && v <= 150 ? cambiar(x => { x.grosor = mm(v / 100); }) : (nota('El grosor debe estar entre 1 y 150 cm.'), ficha()), 'cm');
  const n = eje(w).n, hz = horizontal(w), g = html('div', '', f, 'fila');
  const mover = s => { const k = (hz ? n[1] : n[0]) > 0 ? s : -s; if (aplicar(Geo.moverMuro(plan, w.id, [n[0] * k * pasoMover / 100, n[1] * k * pasoMover / 100], estirar))) avisarMovimiento({ clase: 'muro', e: w }); };
  campo(f, 'Distancia al mover', String(pasoMover).replace('.', ','), v => { pasoMover = v; }, 'cm');
  boton(hz ? '↑ Subir' : '← Izquierda', g, () => mover(-1)); boton(hz ? '↓ Bajar' : 'Derecha →', g, () => mover(1)); f.append(g);
  const l = html('label', '', f, 'campo casilla'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = estirar; c.id = 'estirar'; c.onchange = () => { estirar = c.checked; }; l.append(c, 'Estirar los muros unidos');
  selector(f, 'Tipo', ['fachada', 'separacion', 'tabique', 'barandilla'].map(t => [t, t === 'separacion' ? 'Separación' : TIPOS[t]]), w.tipo, v => cambiar(x => { if (x.grosor === GROSOR[x.tipo]) x.grosor = GROSOR[v]; x.tipo = v; }));
  if (w.tipo !== 'barandilla') { selector(f, 'Función', Geo.CARGAS.map(c => [c, c[0].toUpperCase() + c.slice(1)]), w.carga, v => cambiar(x => { x.carga = v; })); html('p', ARQUITECTO, f, 'aviso'); }
}
function editarHueco(f, h) {
  const w = plan.muros.find(x => x.id === h.muro), L = eje(w).L, cambiar = c => variar('huecos', h.id, c), techo = plan.alturaTecho;
  campo(f, 'Ancho', cm(h.ancho), v => cambiar((x, p) => { const [a, b] = Geo.tramo(p, w, x.pos + x.ancho / 2, x.id), n = v / 100; if (n < .2 || n > b - a + .001) return false; x.pos = mm(Math.max(a, Math.min(b - n, x.pos + (x.ancho - n) / 2))); x.ancho = mm(n); x.aprox = false; }), 'cm');
  if (h.tipo !== 'frente') {
    const alturas = (alto, ante, c) => (alto || 0) + (ante || 0) > techo ? (nota('Supera la altura del techo: ' + m(techo) + '.'), ficha()) : cambiar(c);
    campo(f, 'Alto', h.alto ? cm(h.alto) : '', v => alturas(v / 100, h.antepecho, x => { x.alto = v ? mm(v / 100) : null; }), 'cm');
    if (h.tipo === 'ventana') campo(f, 'Altura desde el suelo', h.antepecho === null ? '' : cm(h.antepecho), v => alturas(h.alto, v / 100, x => { x.antepecho = mm(v / 100); }), 'cm');
  }
  const ini = nombreExt(w, 'a') === 'Izquierdo' || nombreExt(w, 'a') === 'Superior', d = ini ? h.pos : L - h.pos - h.ancho;
  campo(f, horizontal(w) ? 'Desde el extremo izquierdo' : 'Desde el extremo superior', cm(d), v => cambiar((x, p) => { const pos = ini ? v / 100 : L - v / 100 - x.ancho, [a, b] = Geo.tramo(p, w, pos + x.ancho / 2, x.id); if (pos < a - .001 || pos + x.ancho > b + .001) return false; x.pos = mm(pos); }), 'cm');
  if (h.tipo === 'puerta') { const g = html('div', '', f, 'fila'); boton('Cambiar bisagra', g, () => cambiar(x => { x.bisagra = x.bisagra === 'a' ? 'b' : 'a'; })); boton('Cambiar sentido', g, () => cambiar(x => { x.lado = -x.lado; })); }
  if (h.tipo !== 'frente') campo(f, 'Nombre', h.nombre, v => cambiar(x => { x.nombre = v; }));
}
function editarBloque(f, b) {
  const cambiar = c => variar('bloques', b.id, c), medida = k => v => v >= 1 && v <= 1000 ? cambiar(x => { x[k] = mm(v / 100); }) : (nota('Escribe una medida entre 1 y 1000 cm.'), ficha());
  campo(f, 'Ancho', cm(b.ancho), medida('ancho'), 'cm'); campo(f, 'Fondo', cm(b.fondo), medida('fondo'), 'cm');
  boton('Girar 90°', html('div', '', f, 'fila'), () => cambiar(x => { const k = (x.ancho - x.fondo) / 2; x.x = mm(x.x + k); x.y = mm(x.y - k); [x.ancho, x.fondo] = [x.fondo, x.ancho]; }));
  if (['pilar', 'resalte'].includes(b.tipo)) html('p', 'Puede ser estructura. ' + ARQUITECTO, f, 'aviso');
}
function editarEstancia(f, r) {
  campo(f, 'Nombre', r.nombre, v => v ? variar('estancias', r.id, x => { x.nombre = v; delete x.corto; }) : ficha());
  const c = Geo.recinto(suelos, r.centro); if (!c) { html('p', 'Los muros no cierran esta estancia, así que no se puede calcular.', f, 'ayuda'); return; }
  lista([['Superficie', '≈ ' + coma(c.area) + ' m²']], f);
  const medida = (nombre, eje2, valor, a, b, lados) => {
    campo(f, nombre, coma(valor), v => {
      const s = paredes[eje2], k = .005, q = eje2 === 'x' ? [s > 0 ? b + k : a - k, r.centro[1]] : [r.centro[0], s > 0 ? b + k : a - k];
      const w = plan.muros.find(x => distPol(q, cuerpo(x, plan.muros)) === 0 && horizontal(x) === (eje2 === 'y'));
      if (!w) { nota('Ese lado no es un muro que se pueda mover. Prueba con el otro.'); return ficha(); }
      const d = (v - valor) * s; if (v < .3) { nota('La medida es demasiado pequeña.'); return ficha(); }
      if (aplicar(Geo.moverMuro(plan, w.id, eje2 === 'x' ? [d, 0] : [0, d], true))) avisarMovimiento({ clase: 'muro', e: w });
    }, 'm');
    selector(f, 'Pared que se mueve', [[-1, lados[0]], [1, lados[1]]], paredes[eje2], v => { paredes[eje2] = +v; });
  };
  medida('Ancho', 'x', c.x1 - c.x0, c.x0, c.x1, ['Izquierda', 'Derecha']); medida('Fondo', 'y', c.y1 - c.y0, c.y0, c.y1, ['Superior', 'Inferior']);
  html('p', 'Se mide a la altura del nombre. Si arrastras el nombre, mide en otro punto.', f, 'ayuda');
}

/* ---------- paneles y barra ---------- */
function cerrarPaneles() { for (const [b, p] of [['verCapas', 'capas'], ['verProyectos', 'proyectos']]) { $(p).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } }
function pintarCapas() {
  const P = $('capas'); P.replaceChildren(); cerrar(P, cerrarPaneles); html('h2', 'Qué se muestra', P);
  for (const [k, nombre] of CAPAS) { const l = html('label', '', P, 'campo casilla'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = capas[k]; c.id = 'capa-' + k; c.onchange = () => { capas[k] = c.checked; dibujar(); }; l.append(c, nombre); }
  html('p', 'Función de los muros: rojo, de carga; verde, no de carga; resto, sin confirmar.', P, 'ayuda');
  if (!plan) return;
  html('h3', 'Datos del plano', P);
  if (modo) campo(P, 'Altura de techos', coma(plan.alturaTecho), v => { if (v < 1.5 || v > 10) { nota('Escribe una altura entre 1,5 y 10 m.'); return pintarCapas(); } aplicar({ ...Geo.copia(plan), alturaTecho: v }); }, 'm'); else lista([['Altura de techos', m(plan.alturaTecho)]], P);
  if (plan.superficies.length) { html('h3', 'Superficies del folleto', P); lista(plan.superficies.map(([a, b]) => [a, b + ' m²']), P); }
  if (plan.notas.length) { const u = html('ul', '', P); plan.notas.forEach(n => html('li', n, u)); }
}
function alternar(b, p, pintar) { $(b).onclick = async () => { const abrir = $(p).hidden; cerrarPaneles(); if (abrir) { await pintar(); $(p).hidden = false; $(b).setAttribute('aria-expanded', 'true'); } }; }
alternar('verCapas', 'capas', pintarCapas); alternar('verProyectos', 'proyectos', pintarProyectos);
function pintarBarra() {
  const B = $('barra'), x = B.scrollLeft; B.replaceChildren(); if (!modo) return;
  const d = boton('↶ Deshacer', B, deshacer), r = boton('↷ Rehacer', B, rehacer); d.disabled = !atras.length; r.disabled = !adelante.length; html('span', '', B, 'sep');
  for (const [k, t] of HERRAMIENTAS) { const b = boton(k === 'elegir' ? t : '+ ' + t, B, () => { util = k; if (k !== 'elegir') elegido = null; refrescar(); nota(AYUDA[k] || 'Toca el punto donde quieres colocarlo.'); }); b.setAttribute('aria-pressed', String(util === k)); b.dataset.util = k; }
  B.scrollLeft = x;
}
function editar(si) { modo = si; util = 'elegir'; guia = null; $('editar').setAttribute('aria-pressed', String(si)); $('editar').textContent = si ? 'Terminar' : 'Editar'; $('barra').hidden = !si; cerrarPaneles(); if (plan) { refrescar(); if (si) nota(AYUDA.elegir); } }
$('editar').onclick = () => plan ? editar(!modo) : nota('Primero abre o crea un plano.');
$('abrir2').onclick = () => $('archivo').click(); $('nuevo2').onclick = () => crear(enBlanco()).then(() => editar(true));
$('archivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await importar(await f.text()); };
$('ejemplo').onclick = async () => { let t; try { const r = await fetch('ejemplos/estudio.plano.json'); if (!r.ok) throw 0; t = await r.text(); } catch { return nota('El ejemplo no está disponible.'); } importar(t); };
$('mas').onclick = () => acercar(1.4); $('menos').onclick = () => acercar(1 / 1.4); $('ajustar').onclick = () => plan && encajar();
addEventListener('keydown', e => {
  if (!modo || $('dialogo').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); } else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); rehacer(); }
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); borrar(); } else if (k === 'escape') { elegido = null; util = 'elegir'; refrescar(); }
});
new ResizeObserver(() => {
  if (!vista || !plan || !svg.clientWidth) return;
  const cx = vista.x + vista.w / 2; vista.w *= svg.clientWidth / (anchoPrevio || svg.clientWidth); anchoPrevio = svg.clientWidth; vista.x = cx - vista.w / 2; // misma escala; crece o mengua el marco
  vista.h = vista.w * svg.clientHeight / svg.clientWidth; dibujar();
}).observe(svg);

/* ---------- arranque ---------- */
(async () => {
  const incluido = $('plano-incluido'); let l = [];
  try { l = await Datos.lista(); } catch { /* sin almacenamiento: se puede usar igualmente */ }
  let id = null; try { id = localStorage.getItem('editor-planos:abierto'); } catch { /* bloqueado */ }
  if (l.length) await abrir(l.find(p => p.id === id) || l[0]); else if (incluido) await importar(incluido.textContent); else $('vacio').hidden = false;
  if (!incluido && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
