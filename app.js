'use strict';
const $ = id => document.getElementById(id);
const svg = $('plano'), NS = 'http://www.w3.org/2000/svg';
const { mas, punto, dist, mm, eje, cuerpo, distPol, rectBloque, ejesBloque, polHueco } = Geo;
const TIPOS = { fachada: 'Fachada', medianera: 'Medianera con otra vivienda', separacion: 'Separación con zona común', interior: 'Muro interior grueso', tabique: 'Tabique de ladrillo', cartonyeso: 'Tabique de cartón yeso (pladur)',
  trasdosado: 'Trasdosado', mampara: 'Mampara de vidrio', murete: 'Murete o media altura', barandilla: 'Barandilla o cierre',
  puerta: 'Puerta', ventana: 'Ventana', paso: 'Paso sin puerta', frente: 'Frente de armario',
  pilar: 'Pilar', conducto: 'Conducto', chimenea: 'Chimenea', resalte: 'Resalte de muro', armario: 'Armario' };
const GROSOR = { fachada: .3, medianera: .2, separacion: .2, interior: .15, tabique: .1, cartonyeso: .1, trasdosado: .05, mampara: .02, murete: .1, barandilla: .1 };
const ORDEN = ['mampara', 'barandilla', 'murete', 'trasdosado', 'cartonyeso', 'tabique', 'interior', 'separacion', 'medianera', 'fachada'];
const ALTO = { murete: 1.1, barandilla: 1 }; // altura provisional de lo que no llega al techo
const LIGEROS = ['barandilla', 'mampara', 'murete', 'trasdosado', 'cartonyeso'];
const APERTURA = { '': 'Sin indicar', abatible: 'Abatible', corredera: 'Corredera', empotrada: 'Corredera empotrada', fija: 'Fija' };
const MATERIAL = { '': 'Sin indicar', madera: 'Madera', aluminio: 'Aluminio y cristal', pvc: 'PVC y cristal', blindada: 'Blindada' };
const NUEVO = { puerta: .825, ventana: 1.2, paso: .8, pilar: [.3, .3], conducto: [.4, .3], chimenea: [.9, .55], armario: [1.2, .6] };
const CAPAS = [['cotas', 'Cotas del plano original', true], ['nombres', 'Estancias y superficies', true], ['huecos', 'Medidas de puertas y ventanas', true],
  ['muros', 'Longitud de muros', false], ['carga', 'Colorear muros por función', false], ['armarios', 'Armarios', true], ['chimenea', 'Chimenea', true], ['pilares', 'Pilares y conductos', true]];
const capas = Object.fromEntries(CAPAS.map(([k, , v]) => [k, v]));
const ANADIR = [['muro', 'Muro'], ['puerta', 'Puerta'], ['ventana', 'Ventana'], ['paso', 'Paso sin puerta'], ['armario', 'Armario'], ['pilar', 'Pilar'], ['conducto', 'Conducto'], ['chimenea', 'Chimenea'], ['estancia', 'Nombre de estancia']];
const AYUDA = { elegir: 'Toca un elemento para elegirlo y arrástralo para moverlo.', muro: 'Arrastra de un punto a otro. Vale cualquier ángulo y se pega a los muros cercanos.', puerta: 'Toca el muro donde va la puerta.', ventana: 'Toca el muro donde va la ventana.', paso: 'Toca el muro donde va el paso.', estancia: 'Toca dentro de la estancia para ponerle nombre.' };
const ARQUITECTO = 'Un arquitecto debe confirmarlo antes de cualquier obra.';

let proyecto = null, plan = null, vista = null, elegido = null, modo = false, unido = null, menu = false, varios = false, grupo = new Set(), util = 'elegir', estirar = true, anchoPrevio = 0;
let tope = ''; // por qué no se puede seguir arrastrando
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
  proyecto = p; plan = Geo.separarFrentes(p.plan); if (p.original) Geo.separarFrentes(p.original); atras = []; adelante = []; elegido = null; grupo.clear(); avisados = new Set(); suelos = null;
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
    const largos = plan.muros.filter(w => w.tipo === 'tabique' && w.grupo !== 'armario' && Geo.cortes(plan, w).length);
    if (largos.length) boton('Separar tabiques por estancias', html('div', '', P, 'fila'), () => { cerrarPaneles(); if (aplicar(Geo.separar(plan, new Set(largos.map(w => w.id))))) nota('Tabiques separados: ' + largos.length + '. Puedes deshacerlo.'); });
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
const OBSTACULO = { pilar: 'un pilar', conducto: 'un conducto', resalte: 'un resalte de estructura', chimenea: 'la chimenea', armario: 'un armario' };
const nombreHueco = h => ({ puerta: 'la puerta', ventana: 'la ventana', paso: 'el paso' })[h.tipo] + (h.nombre ? ' «' + h.nombre + '»' : '');
const textoConflicto = c => c.tipo === 'cruce' ? 'Dos muros se cruzan. Puedes cortarlos por el cruce y borrar el trozo que sobre.' : c.tipo === 'tapado' ? `Hay ${OBSTACULO[c.b.tipo]} tapando ${nombreHueco(c.h)}.` : `Hay ${OBSTACULO[c.b.tipo]} a menos de 60 cm, delante de ${nombreHueco(c.h)}.`;
let revisado = 0;
function revisar() { // recorre los avisos uno a uno
  const l = Geo.conflictos(plan); if (!l.length) return refrescar();
  const c = l[revisado++ % l.length]; vista.x = c.p[0] - vista.w / 2; vista.y = c.p[1] - vista.h / 2; varios = false; grupo.clear(); util = 'elegir'; elegido = c.ids[0]; refrescar(); nota(textoConflicto(c));
}
// Dice qué impide el cambio y cómo resolverlo.
function porqueNo() {
  const h = Geo.motivo(); if (!h) return 'No cabe: pisaría un pilar, otra puerta o ventana, o el final del muro.';
  if (OBSTACULO[h.tipo]) return `No cabe: una puerta quedaría detrás de ${OBSTACULO[h.tipo]}.`;
  if (h.grosor) return 'No cabe: ese muro se quedaría sin longitud.';
  const n = h.tipo === 'frente' ? 'el frente de un armario' : ({ puerta: 'la puerta', ventana: 'la ventana', paso: 'el paso' })[h.tipo] + (h.nombre ? ' «' + h.nombre + '»' : '');
  return `No cabe: lo impide ${n} (${cm(h.ancho)} cm), que quedaría sin sitio. Puedes estrechar ese hueco, moverlo o borrarlo.`;
}
// Puertas que se han corrido solas porque su muro se ha acortado.
function avisarCorridas(antes) {
  const pos = (p, h) => { const w = p.muros.find(m => m.id === h.muro); return mas(w.a, eje(w).d, h.pos); }, l = [];
  for (const h of plan.huecos) {
    const v = antes.huecos.find(x => x.id === h.id && x.muro === h.muro); if (!v || h.tipo === 'frente' || Math.abs(h.ancho - v.ancho) > .001) continue;
    const w = plan.muros.find(m => m.id === h.muro), w0 = antes.muros.find(m => m.id === h.muro), e = eje(w0);
    if (Math.abs(punto([w.a[0] - w0.a[0], w.a[1] - w0.a[1]], e.n)) < .001 && Math.abs(eje(w).L - e.L) > .001 && dist(pos(plan, h), pos(antes, v)) > .004) l.push(h.nombre ? '«' + h.nombre + '»' : TIPOS[h.tipo].toLowerCase());
  }
  if (l.length) setTimeout(() => nota('Para que quepa, se ha corrido: ' + l.join(', ') + '.'), 60);
}
function avisarConflictos(antes) {
  const clave = c => c.tipo + c.ids.join(), v = new Set(Geo.conflictos(antes).map(clave)), c = Geo.conflictos(plan).find(c => !v.has(clave(c)));
  if (c) setTimeout(() => nota(textoConflicto(c)), 80);
}
function aplicar(nuevo) {
  if (!nuevo) { nota(porqueNo()); refrescar(); return false; }
  atras.push(plan); if (atras.length > 80) atras.shift(); adelante = [];
  const antes = plan; plan = nuevo; cambiado(); avisarConflictos(antes); return true;
}
function cambiado() { suelos = null; $('titulo').textContent = plan.nombre; if (!buscar(elegido)) elegido = null; for (const i of grupo) if (!buscar(i)) grupo.delete(i); guardar(); refrescar(); }
function deshacer() { if (atras.length) { adelante.push(plan); plan = atras.pop(); cambiado(); } }
function rehacer() { if (adelante.length) { atras.push(plan); plan = adelante.pop(); cambiado(); } }
function variar(lista, id, cambio) { const p = Geo.copia(plan), e = p[lista].find(x => x.id === id); Geo.motivo(); return cambio(e, p) === false ? aplicar(null) : aplicar(p); }
function buscar(id, p = plan) {
  if (!id || !p) return null;
  for (const [lista, clase] of [['muros', 'muro'], ['huecos', 'hueco'], ['bloques', 'bloque'], ['estancias', 'estancia']]) { const e = p[lista].find(x => x.id === id); if (e) return { lista, clase, e }; }
  return null;
}
const estructural = o => o.clase === 'muro' ? !LIGEROS.includes(o.e.tipo) && o.e.grupo !== 'armario' : o.clase === 'bloque' && ['pilar', 'resalte'].includes(o.e.tipo);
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
  if (grupo.size) return borrarGrupo();
  const o = buscar(elegido); if (!o) return;
  if (estructural(o) && await preguntar('¿Borrar este elemento del plano?\n' + textoAviso(o), [['no', 'Cancelar'], ['si', 'Borrar']]) !== 'si') return;
  elegido = null;
  if (o.clase === 'muro') aplicar(Geo.borrarMuros(plan, new Set([o.e.id])));
  else { const p = Geo.copia(plan); p[o.lista] = p[o.lista].filter(x => x.id !== o.e.id); aplicar(p); }
  nota('Borrado. Puedes deshacerlo.');
}

/* ---------- varios elementos a la vez ---------- */
const elementos = () => [...grupo].map(i => buscar(i)).filter(Boolean);
function alternarEnGrupo(id) {
  if (!id) return;
  const o = buscar(id); let ids = [id];
  if (o.clase === 'hueco' && o.e.tipo === 'frente') ids = [...Geo.armarioUnido(plan, o.e.muro)]; // el armario va entero
  else if (o.e.grupo === 'armario') ids = [...Geo.armarioUnido(plan, id)];
  const quitar = ids.every(i => grupo.has(i)); ids.forEach(i => quitar ? grupo.delete(i) : grupo.add(i));
}
function moverElegidos(base, [x, y]) { // si en una dirección no cabe, se mueve al menos en la otra
  const ejes = Math.abs(x) > Math.abs(y) ? [[x, 0], [0, y]] : [[0, y], [x, 0]];
  for (const d of [[x, y], ...ejes.filter(d => d[0] || d[1])]) { const p = Geo.moverGrupo(base, grupo, d, estirar); if (p) return p; }
  return null;
}
function avisarGrupo() { const o = elementos().find(x => estructural(x) && x.e.carga === 'de carga') || elementos().find(estructural); if (o) avisarMovimiento(o); }
async function borrarGrupo() {
  const l = elementos(), e = l.some(estructural);
  if (await preguntar(`¿Borrar ${l.length} elementos del plano?` + (e ? '\nAlguno puede formar parte de la estructura del edificio. ' + ARQUITECTO : ''), [['no', 'Cancelar'], ['si', 'Borrar']]) !== 'si') return;
  const p = Geo.borrarMuros(plan, grupo); for (const k of ['huecos', 'bloques', 'estancias']) p[k] = p[k].filter(x => !grupo.has(x.id)); grupo.clear(); aplicar(p); nota('Borrado. Puedes deshacerlo.');
}
function fichaGrupo(f) {
  const l = elementos(); html('h2', l.length + (l.length === 1 ? ' elemento elegido' : ' elementos elegidos'), f); cerrar(f, () => { grupo.clear(); refrescar(); });
  const g = html('div', '', f, 'fila'); boton('Borrar', g, borrarGrupo, 'peligro'); boton('Quitar selección', g, () => { grupo.clear(); refrescar(); });
  html('p', 'Arrastra cualquiera de ellos y se mueven todos. Toca otro para añadirlo o quitarlo.', f, 'ayuda');
  campo(f, 'Distancia al mover', String(pasoMover).replace('.', ','), v => { pasoMover = v; }, 'cm');
  const h = html('div', '', f, 'fila'); for (const [t, n, x, y] of [['←', 'Izquierda', -1, 0], ['→', 'Derecha', 1, 0], ['↑', 'Arriba', 0, -1], ['↓', 'Abajo', 0, 1]]) boton(t, h, () => { if (aplicar(moverElegidos(plan, [x * pasoMover / 100, y * pasoMover / 100]))) avisarGrupo(); }).setAttribute('aria-label', n);
  casillaEstirar(f);
}
function casillaEstirar(f) { const l = html('label', '', f, 'campo casilla'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = estirar; c.id = 'estirar'; c.onchange = () => { estirar = c.checked; }; l.append(c, 'Estirar los muros unidos'); }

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
  const clase = (c, id) => c + (id === elegido || grupo.has(id) ? ' elegido' : '');
  el('path', { d: Geo.suelo(suelos), class: 'suelo' }, suelo);
  for (const w of [...muros].sort((a, b) => ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo))) el('polygon', { points: pts(cuerpo(w, muros)), class: clase(w.tipo + (!capas.carga || LIGEROS.includes(w.tipo) ? '' : w.carga === 'de carga' ? ' carga-si' : w.carga === 'no de carga' ? ' carga-no' : ''), w.id), 'data-id': w.id }, gm);
  const texto = (p, t, cl, tam, giro) => el('text', { x: p[0], y: p[1], class: cl, 'font-size': tam, ...(giro ? { transform: `rotate(${giro} ${p[0]} ${p[1]})` } : {}) }, gt, t);
  const vertical = d => { let a = Math.atan2(d[1], d[0]) * 180 / Math.PI; if (a >= 89.9) a -= 180; if (a < -90.1) a += 180; return a; };

  for (const h of plan.huecos) {
    const w = porId.get(h.muro); if (!w) continue;
    const { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const e = .012, g = el('g', { 'data-id': h.id }, gh), linea = (a, b, cl) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl }, g);
    el('polygon', { points: pts([mas(p, n, lo - e), mas(q, n, lo - e), mas(q, n, hi + e), mas(p, n, hi + e)]), class: clase('hueco-suelo', h.id) }, g);
    if (h.tipo === 'ventana') pintarVentana(h, p, d, n, lo, hi, g);
    if (h.tipo === 'frente') { linea(p, q, 'trazo frente'); if (modo && h.id === elegido) linea(p, q, 'guia'); }
    if (h.tipo === 'puerta') pintarPuerta(h, p, d, n, lo, hi, g);
    if (capas.huecos && (cerca && h.tipo !== 'frente' || h.id === elegido)) {
      const lado = h.tipo === 'puerta' && h.apertura !== 'fija' ? -h.lado : (w.crece || 1) * (h.ancho < .5 ? -1 : 1); // huecos pequeños: rótulo dentro
      texto(mas(c, n, (lado > 0 ? hi : lo) + lado * px(8, .13)), (h.aprox ? '≈' : '') + coma(h.ancho, (h.ancho * 1000) % 10 > .5 && h.tipo === 'puerta' ? 3 : 2), 't-hueco', px(10, .15), vertical(d));
    }
  }
  // Los resaltes van debajo: el hormigón de un pilar siempre queda a la vista.
  for (const b of [...plan.bloques].sort((a, c) => (c.tipo === 'resalte') - (a.tipo === 'resalte'))) if (bloqueVisible(b)) {
    const q = rectBloque(b); el('polygon', { points: pts(q), class: clase(b.tipo, b.id), 'data-id': b.id }, gb);
    if (b.tipo === 'armario') { const { v } = ejesBloque(b), x = mas(q[3], v, -.06), y = mas(q[2], v, -.06); el('line', { x1: x[0], y1: x[1], x2: y[0], y2: y[1], class: 'trazo frente' }, gb); }
  }
  if (capas.muros && cerca) for (const w of muros) {
    const { L, d, n, lo, hi } = eje(w);
    if (L * k > 36) texto(mas(mas(w.a, d, L / 2), n, (lo + hi) / 2), (w.aprox ? '≈ ' : '') + coma(Geo.libre(w, muros)), 't-muro', px(10, .14), vertical(d));
  }
  if (capas.nombres) {
    const vistos = new Map();
    for (const r of plan.estancias) {
      const t = px(9.5, .2), c = Geo.recinto(suelos, r.centro), filas = [[k < 40 && r.corto || r.nombre, 't-nombre' + (r.id === elegido || grupo.has(r.id) ? ' t-guia' : ''), t]];
      if (!c) filas.push(['sin cerrar', 't-medida', t * .9]);
      else if (vistos.has(c.n)) filas.push(['unida a ' + vistos.get(c.n), 't-medida', t * .8]);
      else {
        vistos.set(c.n, r.nombre); filas.push(['≈ ' + coma(c.area, 1) + ' m²', 't-medida', t * .9]);
        if (cerca) filas.push([(medidaReal(r, 'x', c) + ' × ' + medidaReal(r, 'y', c)).replace(/^(≈ .*)≈ /, '$1'), 't-medida', t * .9]);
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
  if (o) for (const a of asas(o)) { el('circle', { cx: a.p[0], cy: a.p[1], r: (a.t === 'giro' ? 10 : a.t === 'lado' ? 7 : 9) / k, class: a.t === 'giro' ? 'asa asa-giro' : a.t === 'lado' ? 'asa asa-lado' : 'asa' }, gt); if (a.t === 'giro') texto(a.p, '↻', 't-asa', 14 / k); }
  if (o?.clase === 'muro') { const { d, n, L, lo, hi } = eje(o.e), s = n[1] < 0 || (Math.abs(n[1]) < 1e-6 && n[0] > 0) ? -1 : 1; texto(mas(mas(o.e.a, d, L / 2), n, s > 0 ? hi + px(12, .16) : lo - px(12, .16)), (o.e.aprox ? '≈ ' : '') + coma(Geo.libre(o.e, plan.muros)) + ' m', 't-guia', px(13, .18), vertical(d)); }
  if (o?.clase === 'bloque' && gesto) texto(mas(ejesBloque(o.e).c, [0, -1], Math.hypot(o.e.ancho, o.e.fondo) / 2 + 34 / k), cm(o.e.ancho) + ' × ' + cm(o.e.fondo) + ' cm', 't-guia', 14 / k);
  if (modo && !gesto) for (const c of Geo.conflictos(plan)) { el('circle', { cx: c.p[0], cy: c.p[1], r: 9 / k, class: 'conflicto' }, gt); texto(c.p, '!', 't-conflicto', 13 / k); }
  if (unido) el('circle', { cx: unido[0], cy: unido[1], r: 7 / k, class: 'union' }, gt);
  if (guia) {
    el('line', { x1: guia.a[0], y1: guia.a[1], x2: guia.b[0], y2: guia.b[1], class: 'guia' }, gt);
    if (gesto?.tipo === 'trazar') for (const p of [guia.a, guia.b]) el('circle', { cx: p[0], cy: p[1], r: 6 / k, class: 'asa' }, gt);
    texto([(guia.a[0] + guia.b[0]) / 2, (guia.a[1] + guia.b[1]) / 2 - 18 / k], m(dist(guia.a, guia.b)) + (dist(guia.a, guia.b) > .1 ? '  ' + Math.round(Geo.angulo(guia)) % 180 + '°' : ''), 't-guia', px(14, .1));
  }
}
const medidaReal = (r, x, c) => { const v = x === 'x' ? c.x1 - c.x0 : c.y1 - c.y0; return (Math.abs((r.real?.[x] ?? -9) - v) < .006 ? '' : '≈ ') + coma(v); };
const acristalada = h => ['aluminio', 'pvc'].includes(h.material);
function trazos(g) {
  return { linea: (a, b, cl) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl }, g),
    arco: (gira, cierra, abre, R, cl) => { const s = (cierra[0] - gira[0]) * (abre[1] - gira[1]) - (cierra[1] - gira[1]) * (abre[0] - gira[0]) > 0 ? 1 : 0; el('path', { d: `M${cierra} A${R} ${R} 0 0 ${s} ${abre}`, class: cl }, g); } };
}
function pintarPuerta(h, p, d, n, lo, hi, g) {
  const { linea, arco } = trazos(g), A = h.ancho, o = h.lado > 0 ? hi : lo, cl = 'trazo' + (acristalada(h) ? ' vidrio' : '') + (h.material === 'blindada' ? ' gruesa' : ''), pt = (x, y) => mas(mas(p, d, x), n, y);
  if (acristalada(h) && h.apertura !== 'fija') for (const y of [lo, hi]) linea(pt(0, y), pt(A, y), 'trazo umbral');
  const hojas = h.hojas === 2 ? [[0, A / 2, 'a'], [A / 2, A, 'b']] : [[0, A, h.bisagra]];
  for (const [x0, x1, lado] of hojas) {
    const L = x1 - x0, ini = lado === 'a' ? x0 : x1, fin = lado === 'a' ? x1 : x0, s = lado === 'a' ? -1 : 1;
    if (h.apertura === 'abatible') { linea(pt(ini, o), pt(ini, o + h.lado * L), cl); arco(pt(ini, o), pt(fin, o), pt(ini, o + h.lado * L), L, 'trazo arco'); }
    else if (h.apertura === 'fija') { linea(pt(x0, (lo + hi) / 2), pt(x1, (lo + hi) / 2), cl); for (const y of [lo, hi]) linea(pt(x0, y), pt(x1, y), 'trazo umbral'); }
    else if (acristalada(h) && h.apertura === 'corredera' && h.hojas === 2) { const y = (lo + hi) / 2 + (lado === 'a' ? -.025 : .025); linea(pt(lado === 'a' ? x0 : x0 - .06, y), pt(lado === 'a' ? x1 + .06 : x1, y), cl); }
    else { // la hoja se dibuja a medio abrir; empotrada, el cajón va dentro del muro
      const y = h.apertura === 'empotrada' ? (lo + hi) / 2 : o + h.lado * .04, m = s * L / 2;
      if (h.apertura === 'empotrada') { const f = ini + s * L, z = Math.max(.01, (hi - lo) / 2 - .02); el('polygon', { points: pts([pt(ini, y - z), pt(f, y - z), pt(f, y + z), pt(ini, y + z)]), class: 'cajon' }, g); }
      linea(pt(x0 + m, y), pt(x1 + m, y), cl);
      const c = (x0 + x1) / 2 + m, z = y + h.lado * (h.apertura === 'empotrada' ? (hi - lo) / 2 + .06 : .08); linea(pt(c - s * L * .2, z), pt(c + s * L * .2, z), 'trazo flecha'); for (const q of [-.04, .04]) linea(pt(c + s * L * .2, z), pt(c + s * (L * .2 - .06), z + q), 'trazo flecha');
    }
  }
}
function pintarVentana(h, p, d, n, lo, hi, g) {
  const { linea, arco } = trazos(g), A = h.ancho, c = (lo + hi) / 2, pt = (x, y) => mas(mas(p, d, x), n, y), N = h.apertura === 'fija' ? 1 : h.hojas, L = A / N;
  for (const y of [lo, hi]) linea(pt(0, y), pt(A, y), 'trazo vidrio fina');
  if (h.apertura === 'corredera') { for (let i = 0; i < Math.max(2, N); i++) { const l = A / Math.max(2, N), y = c + (i % 2 ? .03 : -.03); linea(pt(Math.max(0, i * l - .04), y), pt(Math.min(A, (i + 1) * l + .04), y), 'trazo vidrio'); } return; }
  linea(pt(0, c), pt(A, c), 'trazo vidrio');
  if (h.apertura === 'fija') { for (const x of [0, A]) linea(pt(x, c - .06), pt(x, c + .06), 'trazo vidrio'); linea(pt(A / 2 - .05, c - .05), pt(A / 2 + .05, c + .05), 'trazo vidrio fina'); linea(pt(A / 2 - .05, c + .05), pt(A / 2 + .05, c - .05), 'trazo vidrio fina'); }
  if (h.apertura === 'abatible') for (let i = 0; i < N; i++) { const a = N === 1 ? h.bisagra === 'a' : i % 2 === 0, o = h.lado > 0 ? hi : lo, x = (a ? i : i + 1) * L, z = (a ? i + 1 : i) * L; linea(pt(x, o), pt(x, o + h.lado * L), 'trazo vidrio'); arco(pt(x, o), pt(z, o), pt(x, o + h.lado * L), L, 'trazo arco'); }
}
// Puntos para estirar, inclinar o girar el elemento elegido. Van separados de él para que el dedo no los confunda.
function asas(o) {
  const k = escala();
  if (o.clase === 'muro') {
    const { d, n, L } = eje(o.e), c = mas(o.e.a, d, L / 2), arriba = n[1] < 0 || (Math.abs(n[1]) < 1e-6 && n[0] > 0) ? 1 : -1;
    return [{ t: 'a', p: mas(o.e.a, d, -16 / k) }, { t: 'b', p: mas(o.e.b, d, 16 / k) }, ...(o.e.grupo === 'armario' ? [] : [{ t: 'giro', p: mas(c, n, arriba * 44 / k) }])];
  }
  if (o.clase === 'bloque') { const { u, v } = ejesBloque(o.e), q = rectBloque(o.e); const c = ejesBloque(o.e).c, l = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j], z) => ({ t: 'esquina', i, j, p: mas(mas(q[z], u, i * 13 / k), v, j * 13 / k) }));
    // De un lado: cambia solo el ancho o solo el fondo. Se muestran si hay sitio para el dedo.
    if (o.e.ancho * k > 34) for (const j of [-1, 1]) l.push({ t: 'lado', i: 0, j, p: mas(c, v, j * (o.e.fondo / 2 + 13 / k)) });
    if (o.e.fondo * k > 34) for (const i of [-1, 1]) l.push({ t: 'lado', i, j: 0, p: mas(c, u, i * (o.e.ancho / 2 + 13 / k)) });
    return l; }
  return [];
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
// Zona que barre la hoja: también sirve para elegir la puerta o la ventana.
function barrido(h) {
  const w = plan.muros.find(x => x.id === h.muro), { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho), s = h.lado || 1, o = s > 0 ? hi : lo, f = h.apertura === 'abatible' ? h.ancho / (h.hojas === 2 ? 2 : 1) : .12;
  return [mas(p, n, o), mas(q, n, o), mas(q, n, o + s * f), mas(p, n, o + s * f)];
}
// El dedo es más ancho que un tabique: se elige lo más cercano dentro de 18 píxeles, y puertas y ventanas tienen prioridad sobre su muro.
function tocar(p) {
  const muros = murosVisibles(), ids = new Set(muros.map(w => w.id)), k = escala(); let mejor = null, min = 18 / k;
  const probar = (e, d) => { if (d < min) { min = d; mejor = e.id; } };
  plan.bloques.filter(bloqueVisible).forEach(b => probar(b, distElemento({ clase: 'bloque', e: b }, p) + (b.tipo === 'resalte' ? 9 : b.tipo === 'armario' ? 5 : 0) / k));
  plan.huecos.filter(h => ids.has(h.muro)).forEach(h => { const d = distElemento({ clase: 'hueco', e: h }, p); probar(h, d * .6); if (h.tipo === 'puerta' || h.apertura === 'abatible') probar(h, distPol(p, barrido(h)) + 7 / k); });
  muros.forEach(w => probar(w, distElemento({ clase: 'muro', e: w }, p) + 6 / k));
  if (capas.nombres) plan.estancias.forEach(r => probar(r, distElemento({ clase: 'estancia', e: r }, p) + 6 / k));
  return mejor;
}
const P5 = v => Math.round(v * 20) / 20; // pasos de 5 cm al arrastrar
const TIRA = () => Math.max(.06, Math.min(.35, 16 / escala())); // alcance del imán: unos 16 píxeles
function iman(p, desde, salvo) { const r = Geo.iman(plan.muros, p, desde, TIRA(), .05, salvo); unido = r.unido ? r.p : null; return r.p; }
const dedos = new Map(); let movido = 0, gesto = null;
svg.addEventListener('pointerdown', e => {
  if (!plan || e.button > 0) return;
  const s = local(e), p = metros(s);
  if (!dedos.size) {
    movido = 0; gesto = { tipo: 'vista', p }; unido = null;
    const k = escala();
    if (modo && util === 'muro') { const a = iman(p); gesto = { tipo: 'trazar', a }; guia = { a, b: a }; }
    else if (modo && varios && util === 'elegir') { if (elementos().some(o => distElemento(o, p) < 14 / k)) gesto = { tipo: 'grupo', p, base: plan }; }
    else if (modo && util === 'elegir') {
      let o = buscar(elegido); const a = o && asas(o).map(a => ({ ...a, l: dist(p, a.p) })).sort((x, y) => x.l - y.l)[0];
      if (a && a.l < 20 / k) gesto = { tipo: 'asa', a, o, p, base: plan };
      else if (o && distElemento(o, p) < 20 / k) gesto = { tipo: 'mover', o, p, base: plan };
      else { // pilares, muebles, puertas y ventanas se arrastran directamente, sin elegirlos antes
        o = buscar(tocar(p)); if (o && (o.clase === 'bloque' && o.e.tipo !== 'resalte' || o.clase === 'hueco') && distElemento(o, p) < 8 / k) gesto = { tipo: 'mover', o, p, base: plan, nuevo: true };
      }
    }
  } else if (gesto && gesto.tipo !== 'vista') { if (gesto.base) plan = gesto.base; suelos = null; guia = unido = null; gesto = { tipo: 'vista', p }; movido = 99; } // segundo dedo: zoom
  dedos.set(e.pointerId, s); try { svg.setPointerCapture(e.pointerId); } catch { /* puntero ya soltado */ }
});
svg.addEventListener('pointermove', e => {
  const antes = dedos.get(e.pointerId); if (!antes || !plan) return;
  const s = local(e), k = escala(), otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
  movido += Math.hypot(s[0] - antes[0], s[1] - antes[1]); dedos.set(e.pointerId, s);
  if (gesto.tipo === 'vista') {
    const g = otro ? .5 : 1; vista.x -= (s[0] - antes[0]) * g / k; vista.y -= (s[1] - antes[1]) * g / k;
    if (otro) { acercar(Math.hypot(s[0] - otro[0], s[1] - otro[1]) / Math.max(1, Math.hypot(antes[0] - otro[0], antes[1] - otro[1])), (s[0] + otro[0]) / 2, (s[1] + otro[1]) / 2); movido += 10; }
  } else if (movido > 6) { if (gesto.nuevo && elegido !== gesto.o.e.id) { elegido = gesto.o.e.id; $('ficha').hidden = true; } arrastrar(metros(s)); }
  if (movido > 6) pedir();
});
function arrastrar(p) {
  const g = gesto; unido = null; tope = '';
  if (g.tipo === 'trazar') { guia.b = iman(p, g.a); return; }
  const delta = [p[0] - g.p[0], p[1] - g.p[1]], o = g.o; let nuevo = null;
  if (g.tipo === 'grupo') nuevo = moverElegidos(g.base, [P5(delta[0]), P5(delta[1])]);
  else if (g.tipo === 'asa' && o.clase === 'bloque') { nuevo = Geo.copia(g.base); const l = nuevo.bloques, i = l.findIndex(b => b.id === o.e.id), { u, v } = ejesBloque(o.e), q = mas(mas(p, u, -g.a.i * 13 / escala()), v, -g.a.j * 13 / escala()); l[i] = Geo.estirarBloque(o.e, g.a.i, g.a.j, q, nuevo.muros, TIRA() * .6); }
  else if (g.tipo === 'asa' && g.a.t === 'giro') {
    const e = eje(o.e), c = mas(o.e.a, e.d, e.L / 2), ang = q => -Math.atan2(q[1] - c[1], q[0] - c[0]) * 180 / Math.PI; let a = Geo.angulo(o.e) + ang(p) - ang(g.p);
    const z = Math.round(a / 15) * 15; a = Math.abs(a - z) < 3 ? z : Math.round(a); nuevo = Geo.girarMuro(g.base, o.e.id, a); const w = nuevo.muros.find(x => x.id === o.e.id); guia = { a: w.a, b: w.b };
  } else if (g.tipo === 'asa') { // extremo libre: cualquier dirección, con imán
    const w = o.e, x = g.a.t, fijo = w[x === 'a' ? 'b' : 'a'], q = [w[x][0] + delta[0], w[x][1] + delta[1]]; nuevo = Geo.llevarExtremo(g.base, w.id, x, iman(q, fijo, w.id)); const v = (nuevo || g.base).muros.find(y => y.id === w.id); guia = { a: v.a, b: v.b };
  } else if (o.clase === 'muro' || o.e.tipo === 'frente') nuevo = moverMuro(g.base, o.clase === 'muro' ? o.e : g.base.muros.find(w => w.id === o.e.muro), delta, o.clase === 'hueco');
  else {
    nuevo = Geo.copia(g.base); const x = buscar(o.e.id, nuevo).e;
    if (o.clase === 'hueco') { const w = nuevo.muros.find(w => w.id === x.muro), q = x.pos + Math.round(punto(delta, eje(w).d) * 50) / 50, medio = x.pos + x.ancho / 2;
      for (const c of [q + x.ancho / 2, medio]) { const [a, b] = Geo.tramo(nuevo, w, c, x.id); if (b - a >= x.ancho - .001) { x.pos = mm(Math.max(a, Math.min(b - x.ancho, q))); break; } }
    }
    else if (o.clase === 'bloque') { x.x = mm(x.x + Math.round(delta[0] * 100) / 100); x.y = mm(x.y + Math.round(delta[1] * 100) / 100); const r = Geo.pegar(x, nuevo.muros, TIRA()); Object.assign(x, r.b); if (r.pegado) unido = ejesBloque(x).c; }
    else x.centro = [mm(x.centro[0] + delta[0]), mm(x.centro[1] + delta[1])];
  }
  g.tope = !nuevo ? porqueNo() : tope; if (nuevo) { plan = nuevo; suelos = null; }
}
function moverMuro(base, w, delta, frente) {
  const { n, d } = eje(w), u = Geo.alinear(base, w, P5(punto(delta, n)), Math.min(.12, TIRA())), v = estirar || frente ? 0 : P5(punto(delta, d));
  const ir = k => Geo.moverMuro(base, w.id, [n[0] * k + d[0] * v, n[1] * k + d[1] * v], estirar || frente), x = P5(punto(delta, n)); let r = ir(u) || (u !== x && ir(x));
  if (r) return r;
  tope = porqueNo(); let a = 0, b = x; // no cabe: se queda justo en el tope
  for (let i = 0; i < 7; i++) { const k = Math.round((a + b) * 500) / 1000, q = ir(k); if (q) { a = k; r = q; } else b = k; }
  return r || Geo.copia(base);
}
function soltar(e) {
  if (!dedos.delete(e.pointerId) || dedos.size || !plan) return;
  const g = gesto; gesto = null; unido = null;
  if (g.tipo === 'trazar') {
    const { a, b } = guia; guia = null;
    if (e.type === 'pointerup' && dist(a, b) >= .1) { const p = Geo.copia(plan), id = Geo.nuevoId(p.muros, 'M'); p.muros.push({ id, a, b, tipo: 'tabique', grosor: GROSOR.tabique, crece: 0, carga: 'sin confirmar' }); elegido = id; util = 'elegir'; aplicar(p); }
    else { nota(AYUDA.muro); dibujar(); }
    return;
  }
  guia = null;
  if (g.base && movido > 6) {
    if (e.type !== 'pointerup' || plan === g.base) { plan = g.base; suelos = null; refrescar(); if (g.tope) nota(g.tope); return; }
    const hecho = plan; plan = g.base; const cambia = JSON.stringify(hecho) !== JSON.stringify(plan); suelos = null;
    if (cambia) { const antes = plan; aplicar(hecho); g.tipo === 'grupo' ? avisarGrupo() : avisarMovimiento(g.o); if (g.tope) nota(g.tope); else avisarCorridas(antes); } else { refrescar(); if (g.tope) nota(g.tope); }
    return;
  }
  if (e.type === 'pointerup' && movido <= 6) toque(metros(local(e)), e.shiftKey);
}
svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
svg.addEventListener('wheel', e => { e.preventDefault(); acercar(Math.exp(-e.deltaY * .0015), ...local(e)); }, { passive: false });
function toque(p, mayus) {
  if (modo && util === 'elegir' && (varios || mayus)) {
    if (!varios) { varios = true; if (elegido) alternarEnGrupo(elegido); elegido = null; }
    alternarEnGrupo(tocar(p)); refrescar(); return;
  }
  if (!modo || util === 'elegir') { elegido = tocar(p); refrescar(); return; }
  const n = Geo.copia(plan);
  if (['puerta', 'ventana', 'paso'].includes(util)) {
    let w = null, min = 20 / escala(); for (const v of n.muros) { const d = distPol(p, cuerpo(v, n.muros)); if (d < min) { min = d; w = v; } }
    if (!w) return nota(AYUDA[util]);
    const s = punto([p[0] - w.a[0], p[1] - w.a[1]], eje(w).d), [a, b] = Geo.tramo(n, w, s), ancho = Math.min(NUEVO[util], b - a);
    if (ancho < (util === 'ventana' ? .3 : .6)) return nota('Ahí no cabe: hay un pilar, otro hueco o el muro es demasiado corto.');
    const h = { id: Geo.nuevoId(n.huecos, 'H'), tipo: util, nombre: '', muro: w.id, pos: mm(Math.max(a, Math.min(b - ancho, s - ancho / 2))), ancho: mm(ancho), alto: util === 'puerta' ? 2.03 : null, antepecho: null };
    n.huecos.push(Geo.completarHueco(h)); elegido = h.id;
    if (!LIGEROS.includes(w.tipo) && w.carga !== 'no de carga') nota('Abrir un hueco en un muro puede afectar a la estructura. ' + ARQUITECTO);
  } else if (util === 'estancia') {
    const id = 'R' + (1 + Math.max(0, ...n.estancias.map(r => +r.id.slice(1)))); n.estancias.push({ id, nombre: 'Estancia', centro: p.map(mm) }); elegido = id;
  } else {
    const [a, f] = NUEVO[util], id = Geo.nuevoId(n.bloques, 'E'); n.bloques.push(Geo.pegar({ id, tipo: util, nombre: '', x: mm(p[0] - a / 2), y: mm(p[1] - f / 2), ancho: a, fondo: f, giro: 0 }, n.muros, TIRA() * 1.5).b); elegido = id;
  }
  util = 'elegir'; aplicar(n);
}

/* ---------- ficha del elemento ---------- */
function campo(padre, nombre, valor, alCambiar, unidad) {
  const l = html('label', nombre + (unidad ? ' (' + unidad + ')' : ''), padre, 'campo'), i = document.createElement('input'); l.append(i);
  i.value = valor; if (unidad) i.inputMode = 'decimal'; else l.classList.add('ancho');
  i.onkeydown = e => { if (e.key === 'Enter' && i.value === valor && unidad === 'm') { e.preventDefault(); i.onchange(); } };
  i.onchange = () => { if (!unidad) return alCambiar(i.value.trim().slice(0, 80)); const v = leerNum(i.value); if (!isFinite(v) || v < 0) { nota('Escribe un número válido.'); i.value = valor; } else alCambiar(v); };
  return i;
}
function selector(padre, nombre, opciones, valor, alCambiar) {
  const l = html('label', nombre, padre, 'campo'), s = document.createElement('select'); s.setAttribute('aria-label', nombre); l.append(s);
  for (const [v, t] of opciones) { const o = html('option', t, s); o.value = v; } s.value = valor; s.onchange = () => alCambiar(s.value); return s;
}
function lista(filas, padre) { const dl = html('dl', '', padre); for (const [a, b] of filas) { html('dt', a, dl); html('dd', b, dl); } }
const horizontal = w => { const d = eje(w).d; return Math.abs(d[0]) >= Math.abs(d[1]); };
const nombreExt = (w, e) => { const o = e === 'a' ? w.b : w.a, x = w[e]; return horizontal(w) ? (x[0] < o[0] ? 'Izquierdo' : 'Derecho') : (x[1] < o[1] ? 'Superior' : 'Inferior'); };
let pasoMover = 5, extremo = 'b', paredes = { x: 1, y: 1 };
function ficha() {
  const f = $('ficha'), o = plan && (modo && grupo.size ? { e: {} } : buscar(elegido)), arriba = f.dataset.id === elegido ? f.scrollTop : 0; f.replaceChildren(); f.hidden = !o; f.dataset.id = elegido || ''; document.body.classList.toggle('con-ficha', !!o);
  if (!o) return;
  if (modo && grupo.size) { fichaGrupo(f); return; }
  const e = o.e; cerrar(f, () => { elegido = null; refrescar(); });
  html('h2', o.clase === 'estancia' ? e.nombre : TIPOS[e.tipo] + (e.nombre && e.tipo !== 'frente' ? ': ' + e.nombre : ''), f);
  if (modo) accionesFicha(f, o);
  for (const c of modo ? Geo.conflictos(plan) : []) if (c.ids.includes(e.id)) html('p', textoConflicto(c), f, 'aviso');
  (modo ? { muro: editarMuro, hueco: editarHueco, bloque: editarBloque, estancia: editarEstancia } : { muro: verMuro, hueco: verHueco, bloque: verBloque, estancia: verEstancia })[o.clase](f, e);
  f.scrollTop = arriba;
}
function accionesFicha(f, o) {
  const e = o.e, g = html('div', '', f, 'fila'), muro = o.clase === 'muro' ? e : e.tipo === 'frente' ? plan.muros.find(w => w.id === e.muro) : null;
  if (e.tipo !== 'frente') boton('Borrar', g, borrar, 'peligro');
  if (e.tipo === 'armario') {
    boton('Fijar en su sitio', g, () => { const r = Geo.fijarArmario(plan, e.id); elegido = r.id; if (aplicar(r.plan)) nota('Armario fijado. Arrastra la línea discontinua para cambiar solo el fondo.'); });
    html('p', 'Suelto: se mueve entero. Los puntos de los lados cambian solo el ancho o solo el fondo. «Fijar en su sitio» lo deja quieto y podrás volver a soltarlo.', f, 'ayuda');
  }
  if (muro?.grupo !== 'armario') return;
  if (Geo.soltarArmario(plan, muro.id)) boton('Mover entero', g, () => { const r = Geo.soltarArmario(plan, muro.id); elegido = r.ids[0]; if (aplicar(r.plan)) nota('Armario suelto: arrástralo. Cuando esté en su sitio, pulsa «Fijar en su sitio».'); });
  boton('Quitar armario', g, async () => { if (await preguntar('¿Quitar el armario entero?\nSe borran sus tabiques propios y el frente. Los muros que separan estancias se quedan.', [['no', 'Cancelar'], ['si', 'Quitar']]) === 'si') { elegido = null; aplicar(Geo.borrarMuros(plan, Geo.armarioUnido(plan, muro.id))); nota('Armario quitado. Puedes deshacerlo.'); } }, 'peligro');
  if (e.tipo === 'frente') html('p', 'Arrastra la línea discontinua para dar más o menos fondo al armario. «Mover entero» lo suelta para llevarlo a otro sitio; después puedes volver a fijarlo.', f, 'ayuda');
}
function verMuro(f, w) {
  const b = LIGEROS.includes(w.tipo);
  lista([['Longitud libre', m(Geo.libre(w, plan.muros), w.aprox)], ['Entre ejes', m(eje(w).L, w.aprox)], ['Grosor', cm(w.grosor) + ' cm'], ['Altura', w.alto || ALTO[w.tipo] ? m(w.alto || ALTO[w.tipo], !w.alto) : m(plan.alturaTecho)], ...(b ? [] : [['Función', w.carga]])], f);
  if (!b) html('p', ARQUITECTO, f, 'aviso');
}
const verHueco = (f, h) => lista([...(h.apertura !== undefined ? [['Apertura', APERTURA[h.apertura]], ['Material', MATERIAL[h.material]]] : []), ['Ancho', (h.aprox ? '≈ ' : '') + cm(h.ancho) + ' cm'], ['Alto', h.alto ? cm(h.alto) + ' cm' : 'sin dato'], ...(h.tipo === 'ventana' ? [['Altura desde el suelo', h.antepecho === null ? 'sin dato' : cm(h.antepecho) + ' cm']] : [])], f);
function verBloque(f, b) { lista([['Medidas', cm(b.ancho) + ' × ' + cm(b.fondo) + ' cm']], f); if (b.tipo === 'pilar') html('p', 'Puede ser estructura. ' + ARQUITECTO, f, 'aviso'); }
function verEstancia(f, r) { const c = Geo.recinto(suelos, r.centro); if (c) lista([['Superficie', '≈ ' + coma(c.area) + ' m²'], ['Ancho', m(c.x1 - c.x0, true)], ['Fondo', m(c.y1 - c.y0, true)]], f); else html('p', 'Los muros no cierran esta estancia.', f, 'ayuda'); }
function editarMuro(f, w) {
  const L = Geo.libre(w, plan.muros), cambiar = c => variar('muros', w.id, c);
  campo(f, 'Longitud libre', coma(L, 3).replace(/0$/, ''), v => {
    const p = Geo.alargar(plan, w.id, extremo, v - L); if (p) p.muros.find(x => x.id === w.id).aprox = false;
    if (aplicar(p)) avisarMovimiento({ clase: 'muro', e: w });
  }, 'm');
  html('p', 'Entre caras, como se mide con el metro. Entre ejes: ' + coma(eje(w).L) + ' m.', f, 'ayuda');
  selector(f, 'Extremo que se mueve', ['a', 'b'].map(x => [x, nombreExt(w, x)]), extremo, v => { extremo = v; });
  campo(f, 'Grosor', cm(w.grosor), v => v >= 1 && v <= 150 ? cambiar(x => { x.grosor = mm(v / 100); }) : (nota('El grosor debe estar entre 1 y 150 cm.'), ficha()), 'cm');
  if (w.grupo !== 'armario') campo(f, 'Ángulo', coma(Geo.angulo(w), 1).replace(',0', ''), v => { if (v > 360) { nota('Escribe un ángulo entre 0 y 360.'); return ficha(); } if (aplicar(Geo.girarMuro(plan, w.id, v))) avisarMovimiento({ clase: 'muro', e: w }); }, '°');
  const n = eje(w).n, hz = horizontal(w), g = html('div', '', f, 'fila');
  const mover = s => { const antes = plan, k = (hz ? n[1] : n[0]) > 0 ? s : -s; if (aplicar(Geo.moverMuro(plan, w.id, [n[0] * k * pasoMover / 100, n[1] * k * pasoMover / 100], estirar))) { avisarMovimiento({ clase: 'muro', e: w }); avisarCorridas(antes); } };
  campo(f, 'Distancia al mover', String(pasoMover).replace('.', ','), v => { pasoMover = v; }, 'cm');
  boton(hz ? '↑ Subir' : '← Izquierda', g, () => mover(-1)); boton(hz ? '↓ Bajar' : 'Derecha →', g, () => mover(1)); f.append(g);
  casillaEstirar(f);
  if (w.grupo !== 'armario') {
    const t = html('div', '', f, 'fila'); if (Geo.cruces(plan, w).length) boton('Cortar en el cruce', t, () => { const p = Geo.cortarCruces(plan, w.id); if (!p) return nota('El cruce coincide con una puerta o ventana. Muévela antes.'); if (aplicar(p)) nota('Cortado. Elige el trozo que sobre y bórralo.'); });
    if (Geo.cortes(plan, w).length) boton('Separar por estancias', t, () => { if (aplicar(Geo.separar(plan, new Set([w.id])))) nota('Separado. Cada tramo se mueve por su cuenta.'); });
    if (Geo.vecino(plan, w)) boton('Unir tramos alineados', t, () => { if (aplicar(Geo.unir(plan, w.id))) nota('Tramos unidos en un solo muro.'); });
  }
  selector(f, 'Tipo', [...ORDEN].reverse().map(t => [t, TIPOS[t]]), w.tipo, v => cambiar(x => { if (x.grosor === GROSOR[x.tipo]) x.grosor = GROSOR[v]; x.tipo = v; delete x.alto; }));
  if (ALTO[w.tipo]) campo(f, 'Altura', cm(w.alto || ALTO[w.tipo]), v => v >= 5 && v / 100 <= plan.alturaTecho ? cambiar(x => { x.alto = mm(v / 100); }) : (nota('La altura debe estar entre 5 cm y el techo.'), ficha()), 'cm');
  if (!LIGEROS.includes(w.tipo)) { selector(f, 'Función', Geo.CARGAS.map(c => [c, c[0].toUpperCase() + c.slice(1)]), w.carga, v => cambiar(x => { x.carga = v; })); html('p', ARQUITECTO, f, 'aviso'); }
}
function editarHueco(f, h) {
  const w = plan.muros.find(x => x.id === h.muro), L = eje(w).L, cambiar = c => variar('huecos', h.id, c), techo = plan.alturaTecho;
  if (h.tipo !== 'frente') {
    selector(f, 'Elemento', ['puerta', 'ventana', 'paso'].map(t => [t, TIPOS[t]]), h.tipo, v => cambiar(x => { const cristal = acristalada(x) ? x.material : ''; x.tipo = v; x.material = cristal || undefined; x.apertura = v === 'ventana' && x.apertura === 'abatible' ? '' : x.apertura; if (v === 'puerta') { x.antepecho = null; x.alto ??= 2.03; } Geo.completarHueco(x); }));
    if (h.tipo !== 'paso') {
      selector(f, 'Apertura', Geo.APERTURAS[h.tipo].map(a => [a, APERTURA[a]]), h.apertura, v => { if (cambiar(x => { x.apertura = v; if (x.tipo === 'ventana' && v === 'corredera') x.hojas = Math.max(2, x.hojas); }) && v === 'empotrada') cabeCajon(h.id); });
      selector(f, 'Material', Geo.MATERIALES[h.tipo].map(a => [a, MATERIAL[a]]), h.material, v => cambiar(x => { x.material = v; }));
      if (h.apertura !== 'fija' && h.apertura !== '') selector(f, 'Hojas', (h.tipo === 'puerta' ? [1, 2] : h.apertura === 'corredera' ? [2, 3, 4] : [1, 2, 3, 4]).map(n => [n, String(n)]), h.hojas, v => cambiar(x => { x.hojas = +v; }));
    }
  }
  campo(f, 'Ancho', cm(h.ancho), v => cambiar((x, p) => { const [a, b] = Geo.tramo(p, w, x.pos + x.ancho / 2, x.id), n = v / 100; if (n < .2 || n > b - a + .001) return false; x.pos = mm(Math.max(a, Math.min(b - n, x.pos + (x.ancho - n) / 2))); x.ancho = mm(n); x.aprox = false; }), 'cm');
  if (h.tipo !== 'frente') {
    const alturas = (alto, ante, c) => (alto || 0) + (ante || 0) > techo ? (nota('Supera la altura del techo: ' + m(techo) + '.'), ficha()) : cambiar(c);
    campo(f, 'Alto', h.alto ? cm(h.alto) : '', v => alturas(v / 100, h.antepecho, x => { x.alto = v ? mm(v / 100) : null; }), 'cm');
    if (h.tipo === 'ventana') campo(f, 'Altura desde el suelo', h.antepecho === null ? '' : cm(h.antepecho), v => alturas(h.alto, v / 100, x => { x.antepecho = mm(v / 100); }), 'cm');
  }
  const ini = nombreExt(w, 'a') === 'Izquierdo' || nombreExt(w, 'a') === 'Superior', d = ini ? h.pos : L - h.pos - h.ancho;
  campo(f, horizontal(w) ? 'Desde el extremo izquierdo' : 'Desde el extremo superior', cm(d), v => cambiar((x, p) => { const pos = ini ? v / 100 : L - v / 100 - x.ancho, [a, b] = Geo.tramo(p, w, pos + x.ancho / 2, x.id); if (pos < a - .001 || pos + x.ancho > b + .001) return false; x.pos = mm(pos); }), 'cm');
  if (h.apertura === 'empotrada') fichaCajon(f, h, w);
  const abre = ['abatible', 'corredera', 'empotrada'].includes(h.apertura) && !(h.tipo === 'ventana' && h.apertura === 'corredera');
  if (abre) { const g = html('div', '', f, 'fila'), b = h.apertura === 'abatible'; if (h.hojas === 1) boton(b ? 'Cambiar bisagra' : 'Abrir al otro lado', g, () => { if (cambiar(x => { x.bisagra = x.bisagra === 'a' ? 'b' : 'a'; }) && h.apertura === 'empotrada') cabeCajon(h.id); }); if (h.apertura !== 'empotrada') boton(b ? 'Cambiar sentido' : 'Cambiar de cara', g, () => cambiar(x => { x.lado = -x.lado; })); }
  if (h.tipo !== 'frente') campo(f, 'Nombre', h.nombre, v => cambiar(x => { x.nombre = v; }));
}
const CAJON = { sitio: 'a ese lado no hay muro libre suficiente para esconder la hoja.', fino: 'el muro es demasiado fino. Una puerta empotrada pide una pared acabada de al menos 9 cm.', carga: 'está marcado como muro de carga. No se puede vaciar para esconder la hoja sin un proyecto técnico.',
  pilar: 'hay un pilar donde se escondería la hoja.', conducto: 'hay un conducto donde se escondería la hoja.', resalte: 'hay un resalte de estructura donde se escondería la hoja.' };
function fichaCajon(f, h, w) {
  const l = Geo.cajon(plan, h); for (const x of l) html('p', 'No es viable así: ' + CAJON[x], f, 'aviso');
  const opciones = [['', cm(w.grosor) + ' cm (actual)'], ...[9, 10, 10.5, 12.5].filter(x => Math.abs(x / 100 - w.grosor) > .0005).map(x => [x, String(x).replace('.', ',') + ' cm'])];
  selector(f, 'Grosor del muro', opciones, '', v => { if (v) variar('muros', w.id, x => { x.grosor = mm(v / 100); }); });
  html('p', 'La hoja se esconde en un armazón que sustituye a ese tramo de tabique: hay que demolerlo y rehacerlo, aunque el grosor final sea el mismo. Comprueba el grosor exacto con el fabricante y que por ahí no pasen tuberías ni cables.', f, 'ayuda');
}
function cabeCajon(id) { // la hoja empotrada necesita muro libre a su lado
  const l = Geo.cajon(plan, buscar(id).e); if (l.length) nota('Ojo: ' + CAJON[l[0]]);
}
function editarBloque(f, b) {
  const cambiar = c => variar('bloques', b.id, c), medida = k => v => v >= 1 && v <= 1000 ? cambiar(x => { const c = ejesBloque(x).c; x[k] = mm(v / 100); x.x = mm(c[0] - x.ancho / 2); x.y = mm(c[1] - x.fondo / 2); }) : (nota('Escribe una medida entre 1 y 1000 cm.'), ficha());
  campo(f, 'Ancho', cm(b.ancho), medida('ancho'), 'cm'); campo(f, 'Fondo', cm(b.fondo), medida('fondo'), 'cm');
  campo(f, 'Giro', coma(b.giro || 0, 1).replace(',0', ''), v => cambiar(x => { x.giro = v % 360; }), '°');
  boton('Girar 90°', html('div', '', f, 'fila'), () => cambiar(x => { x.giro = ((x.giro || 0) + 90) % 360; }));
  if (b.tipo !== 'armario') html('p', 'Tira de los puntos para cambiar el tamaño. Al acercarlo a un muro, se pega.', f, 'ayuda');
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
      const p = Geo.moverMuro(plan, w.id, eje2 === 'x' ? [d, 0] : [0, d], true); if (p) { const z = p.estancias.find(x => x.id === r.id); z.real = { ...z.real, [eje2]: v }; }
      if (aplicar(p) && Math.abs(d) > .0005) avisarMovimiento({ clase: 'muro', e: w });
    }, 'm');
    selector(f, 'Pared que se mueve', [[-1, lados[0]], [1, lados[1]]], paredes[eje2], v => { paredes[eje2] = +v; });
  };
  medida('Ancho', 'x', c.x1 - c.x0, c.x0, c.x1, ['Izquierda', 'Derecha']); medida('Fondo', 'y', c.y1 - c.y0, c.y0, c.y1, ['Superior', 'Inferior']);
  html('p', 'Se mide a la altura del nombre. Si escribes la medida tomada en la vivienda, deja de llevar «≈».', f, 'ayuda');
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
  const B = $('barra'), x = B.scrollLeft; B.replaceChildren(); if (!modo) { $('menu').hidden = $('revisar').hidden = true; return; }
  const d = boton('↶', B, deshacer), r = boton('↷', B, rehacer); d.setAttribute('aria-label', 'Deshacer'); d.title = 'Deshacer'; r.setAttribute('aria-label', 'Rehacer'); r.title = 'Rehacer'; d.disabled = !atras.length; r.disabled = !adelante.length; html('span', '', B, 'sep');
  const e = boton('Elegir', B, () => { util = 'elegir'; menu = varios = false; grupo.clear(); refrescar(); nota(AYUDA.elegir); }); e.setAttribute('aria-pressed', String(util === 'elegir' && !menu && !varios)); e.dataset.util = 'elegir';
  const z = boton('Varios', B, () => { util = 'elegir'; menu = false; varios = !varios; grupo.clear(); if (varios && elegido) alternarEnGrupo(elegido); elegido = null; refrescar(); nota(varios ? 'Toca los elementos que quieras mover juntos y arrastra uno de ellos.' : AYUDA.elegir); }); z.id = 'varios'; z.setAttribute('aria-pressed', String(varios && !menu));
  const t = boton(util === 'elegir' ? '+ Añadir' : '+ ' + ANADIR.find(x => x[0] === util)[1], B, () => { menu = !menu; cerrarPaneles(); if (menu) { elegido = null; varios = false; grupo.clear(); } refrescar(); }); t.id = 'anadir'; t.setAttribute('aria-pressed', String(util !== 'elegir')); t.setAttribute('aria-expanded', String(menu));
  const n = Geo.conflictos(plan).length, v = $('revisar'); v.hidden = !n; v.textContent = '! ' + n; v.title = 'Avisos por revisar'; v.setAttribute('aria-label', n + (n === 1 ? ' aviso' : ' avisos') + ' por revisar'); v.onclick = revisar;
  B.scrollLeft = x; pintarMenu();
}
function pintarMenu() {
  const M = $('menu'); M.hidden = !(modo && menu); M.replaceChildren(); if (M.hidden) return;
  for (const [k, t] of ANADIR) boton(t, M, () => { util = k; menu = false; elegido = null; refrescar(); nota(AYUDA[k] || 'Toca el punto donde quieres colocarlo. Cerca de un muro, se pega a él.'); }).dataset.util = k;
}
function editar(si) { modo = si; util = 'elegir'; menu = varios = false; grupo.clear(); guia = unido = null; $('editar').setAttribute('aria-pressed', String(si)); $('editar').textContent = si ? 'Terminar' : 'Editar'; $('barra').hidden = !si; cerrarPaneles(); if (plan) { refrescar(); if (si) nota(AYUDA.elegir); } }
$('editar').onclick = () => plan ? editar(!modo) : nota('Primero abre o crea un plano.');
$('abrir2').onclick = () => $('archivo').click(); $('nuevo2').onclick = () => crear(enBlanco()).then(() => editar(true));
$('archivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await importar(await f.text()); };
$('ejemplo').onclick = async () => { let t; try { const r = await fetch('ejemplos/estudio.plano.json'); if (!r.ok) throw 0; t = await r.text(); } catch { return nota('El ejemplo no está disponible.'); } importar(t); };
$('mas').onclick = () => acercar(1.4); $('menos').onclick = () => acercar(1 / 1.4); $('ajustar').onclick = () => plan && encajar();
addEventListener('keydown', e => {
  if (!modo || $('dialogo').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); } else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); rehacer(); }
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); borrar(); } else if (k === 'escape') { elegido = null; util = 'elegir'; menu = varios = false; grupo.clear(); refrescar(); }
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
  let id = null, visto = true; try { id = localStorage.getItem('editor-planos:abierto'); visto = !incluido || localStorage.getItem('editor-planos:incluido') === incluido.dataset.version; if (!visto) localStorage.setItem('editor-planos:incluido', incluido.dataset.version); } catch { /* bloqueado */ }
  if (l.length && visto) await abrir(l.find(p => p.id === id) || l[0]); else if (incluido) await importar(incluido.textContent); else $('vacio').hidden = false;
  if (!incluido && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
