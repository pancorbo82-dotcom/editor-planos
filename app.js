'use strict';
const $ = id => document.getElementById(id);
const svg = $('plano'), NS = 'http://www.w3.org/2000/svg';
const { mas, punto, dist, mm, eje, cuerpo, distPol, rectBloque, ejesBloque, polHueco } = Geo;
const TIPOS = { fachada: 'Fachada', medianera: 'Medianera con otra vivienda', separacion: 'Separación con zona común', interior: 'Muro interior grueso', tabique: 'Tabique de ladrillo', cartonyeso: 'Tabique de cartón yeso (pladur)',
  trasdosado: 'Trasdosado', mampara: 'Mampara de vidrio', murete: 'Murete o media altura', barandilla: 'Barandilla o cierre',
  puerta: 'Puerta', ventana: 'Ventana', paso: 'Paso sin puerta', frente: 'Frente de armario',
  pilar: 'Pilar', conducto: 'Conducto', chimenea: 'Chimenea', resalte: 'Resalte de muro', armario: 'Armario', cocina: 'Mueble de cocina' };
const GROSOR = { fachada: .3, medianera: .2, separacion: .2, interior: .15, tabique: .1, cartonyeso: .1, trasdosado: .05, mampara: .02, murete: .1, barandilla: .1 };
const ORDEN = ['mampara', 'barandilla', 'murete', 'trasdosado', 'cartonyeso', 'tabique', 'interior', 'separacion', 'medianera', 'fachada'];
const ALTO = { murete: 1.1, barandilla: 1 }; // altura provisional de lo que no llega al techo
const LIGEROS = ['barandilla', 'mampara', 'murete', 'trasdosado', 'cartonyeso'];
const APERTURA = { '': 'Sin indicar', abatible: 'Abatible', corredera: 'Corredera', empotrada: 'Corredera empotrada', fija: 'Fija', vaiven: 'Vaivén', plegable: 'Plegable', acordeon: 'De acordeón', pivotante: 'Pivotante', oscilobatiente: 'Oscilobatiente', basculante: 'Basculante (abre por arriba)', proyectante: 'Proyectante (abre por abajo)', guillotina: 'De guillotina' };
const MATERIAL = { '': 'Sin indicar', madera: 'Madera', maderacristal: 'Madera y cristal', aluminio: 'Aluminio y cristal', pvc: 'PVC y cristal', blindada: 'Blindada' };
// Modelos para colocar: nombre, características y ancho de partida (provisional, se cambia en la ficha).
const MODELOS = {
  puerta: [['Abatible', { apertura: 'abatible' }, .825], ['Doble', { apertura: 'abatible', hojas: 2 }, 1.45], ['Doble desigual', { apertura: 'abatible', hojas: 2, desigual: true }, 1.2], ['Corredera', { apertura: 'corredera' }, .825], ['Corredera doble', { apertura: 'corredera', hojas: 2 }, 1.45],
    ['Empotrada', { apertura: 'empotrada' }, .825], ['Empotrada doble', { apertura: 'empotrada', hojas: 2 }, 1.45], ['Plegable', { apertura: 'plegable', hojas: 2 }, .825], ['Plegable doble', { apertura: 'plegable', hojas: 4 }, 1.6], ['Acordeón', { apertura: 'acordeon' }, .825], ['Vaivén', { apertura: 'vaiven' }, .825], ['Vaivén doble', { apertura: 'vaiven', hojas: 2 }, 1.45],
    ['Pivotante', { apertura: 'pivotante' }, 1], ['Entrada blindada', { apertura: 'abatible', material: 'blindada' }, .9], ['Acristalada doble', { apertura: 'abatible', hojas: 2, material: 'maderacristal' }, 1.45], ['Terraza abatible', { apertura: 'abatible', hojas: 2, material: 'aluminio' }, 1.4], ['Terraza corredera', { apertura: 'corredera', hojas: 2, material: 'aluminio' }, 1.8]],
  ventana: [['Abatible', { apertura: 'abatible', hojas: 1 }, .7], ['Abatible doble', { apertura: 'abatible', hojas: 2 }, 1.2], ['Oscilobatiente', { apertura: 'oscilobatiente', hojas: 1 }, .7], ['Oscilobatiente doble', { apertura: 'oscilobatiente', hojas: 2 }, 1.2], ['Corredera', { apertura: 'corredera', hojas: 2 }, 1.5], ['Corredera 3 hojas', { apertura: 'corredera', hojas: 3 }, 2.1],
    ['Plegable', { apertura: 'plegable', hojas: 3 }, 1.8], ['Basculante', { apertura: 'basculante', hojas: 1 }, .6], ['Proyectante', { apertura: 'proyectante', hojas: 1 }, .6], ['Guillotina', { apertura: 'guillotina', hojas: 1 }, .8], ['Fija', { apertura: 'fija', hojas: 1 }, 1]] };
const NUEVO = { puerta: .825, ventana: 1.2, paso: .8, pilar: [.3, .3], conducto: [.4, .3], chimenea: [.9, .55], armario: [1.2, .6] };
const CAPAS = [['cotas', 'Cotas del plano original', true], ['nombres', 'Estancias y superficies', true], ['huecos', 'Medidas de puertas y ventanas', true],
  ['muros', 'Longitud de muros', false], ['carga', 'Colorear muros por función', false], ['armarios', 'Armarios', true], ['chimenea', 'Chimenea', true], ['pilares', 'Pilares y conductos', true], ['cocina', 'Cocina', true], ['objetos', 'Muebles y objetos', true]];
const capas = Object.fromEntries(CAPAS.map(([k, , v]) => [k, v]));
const ANADIR = [['muro', 'Muro'], ['puerta', 'Puerta'], ['ventana', 'Ventana'], ['paso', 'Paso sin puerta'], ['armario', 'Armario'], ['cocina', 'Cocina'], ['objeto', 'Muebles y objetos'], ['pilar', 'Pilar'], ['conducto', 'Conducto'], ['chimenea', 'Chimenea'], ['estancia', 'Nombre de estancia']];
const AYUDA = { elegir: 'Toca un elemento para elegirlo y arrástralo para moverlo.', muro: 'Arrastra de un punto a otro. Vale cualquier ángulo y se pega a los muros cercanos.', puerta: 'Toca el muro donde va la puerta.', ventana: 'Toca el muro donde va la ventana.', paso: 'Toca el muro donde va el paso.', estancia: 'Toca dentro de la estancia para ponerle nombre.' };
const ARQUITECTO = 'Un arquitecto debe confirmarlo antes de cualquier obra.';

let proyecto = null, plan = null, vista = null, elegido = null, modo = false, unido = null, menu = false, modelo = null, varios = false, grupo = new Set(), util = 'elegir', estirar = true, anchoPrevio = 0;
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
function nota(t) { $('nota').textContent = t; $('nota').hidden = false; colocarNota(); clearTimeout(relojNota); relojNota = setTimeout(() => { $('nota').hidden = true; }, 4500); }
/* El aviso se pone arriba o abajo, donde menos tape: evita el dedo o el cursor y el elemento elegido. */
let cursor = null; // última posición del dedo o del cursor sobre el plano, en píxeles
function colocarNota() {
  const N = $('nota'); if (N.hidden || !plan) return;
  const M = svg.getBoundingClientRect(), a = N.offsetHeight, l = N.offsetWidth, x0 = (M.width - l) / 2, f = $('ficha'), F = f.hidden || document.body.classList.contains('moviendo') ? null : f.getBoundingClientRect(), hoja = F && F.width > M.width * .8, k = escala();
  const abajo = M.height - 14 - a - (hoja ? M.bottom - F.top : 0), sitios = [['abajo', abajo], ['arriba', 14]], o = modo && buscar(elegido);
  const choca = (y, [p, q, r, s]) => Math.max(0, Math.min(x0 + l, r) - Math.max(x0, p)) * Math.max(0, Math.min(y + a, s) - Math.max(y, q));
  const caja = o && (o.clase === 'bloque' ? rectBloque(o.e) : o.clase === 'objeto' ? huellaDe(o.e) : o.clase === 'hueco' ? barrido(o.e) : o.clase === 'muro' ? [o.e.a, o.e.b] : [o.e.centro]).map(p => [(p[0] - vista.x) * k, (p[1] - vista.y) * k]);
  const coste = y => (cursor ? choca(y, [cursor[0] - 70, cursor[1] - 70, cursor[0] + 70, cursor[1] + 70]) * 4 : 0) + (caja ? choca(y, [Math.min(...caja.map(p => p[0])) - 25, Math.min(...caja.map(p => p[1])) - 25, Math.max(...caja.map(p => p[0])) + 25, Math.max(...caja.map(p => p[1])) + 25]) : 0);
  const v = sitios.map(([n, y]) => ({ n, y, c: coste(y) - (N.dataset.sitio === n ? 1 : 0) })).sort((p, q) => p.c - q.c)[0]; N.dataset.sitio = v.n; N.style.top = Math.max(8, v.y) + 'px';
}
// Si la ficha tapa lo que se acaba de tocar o colocar, el plano se corre lo justo para verlo.
function asomar(p) {
  const f = $('ficha'); if (f.hidden || !p) return;
  const M = svg.getBoundingClientRect(), F = f.getBoundingClientRect(), k = escala(), x = M.left + (p[0] - vista.x) * k, y = M.top + (p[1] - vista.y) * k, r = 45;
  if (x < F.left - r || x > F.right + r || y < F.top - r || y > F.bottom + r) return;
  if (F.width > M.width * .8) vista.y += (y - (F.top - r)) / k; else vista.x -= (F.right + r - x) / k;
  dibujar(); colocarNota();
}
const centroDe = (id, p) => { const o = buscar(id); return !o ? null : o.clase === 'objeto' ? (s => [s.x, s.y])(Objetos.sitio(o.e, plan)) : o.clase === 'bloque' ? ejesBloque(o.e).c : o.clase === 'hueco' ? (q => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2])(polHueco(o.e, plan.muros.find(w => w.id === o.e.muro))) : p; };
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
  cerrarPaneles(); encajar(); refrescar(); if (en3d) await ver3d(true);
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
  const antes = plan; plan = Geo.olvidar(nuevo); cambiado(); avisarConflictos(antes); return true;
}
function cambiado() { suelos = null; $('titulo').textContent = plan.nombre; if (!buscar(elegido)) elegido = null; for (const i of grupo) if (!buscar(i)) grupo.delete(i); guardar(); refrescar(); }
function deshacer() { if (atras.length) { adelante.push(plan); plan = atras.pop(); cambiado(); } }
function rehacer() { if (adelante.length) { atras.push(plan); plan = adelante.pop(); cambiado(); } }
function variar(lista, id, cambio) { const p = Geo.copia(plan), e = p[lista].find(x => x.id === id); Geo.motivo(); return cambio(e, p) === false ? aplicar(null) : aplicar(p); }
function buscar(id, p = plan) {
  if (!id || !p) return null;
  for (const [lista, clase] of [['muros', 'muro'], ['huecos', 'hueco'], ['bloques', 'bloque'], ['estancias', 'estancia'], ['objetos', 'objeto']]) { const e = (p[lista] || []).find(x => x.id === id); if (e) return { lista, clase, e }; }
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
  else if (o.clase === 'objeto') return quitarCosa(o.e.id), $('nota').hidden && nota('Quitado. Puedes deshacerlo.');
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
const bloqueVisible = b => b.tipo === 'chimenea' ? capas.chimenea : b.tipo === 'armario' ? capas.armarios : b.tipo === 'cocina' ? capas.cocina : b.tipo === 'resalte' || capas.pilares;
function refrescar() { if (en3d) { pintarBarra(); return; } dibujar(); ficha(); pintarBarra(); }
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

  let empotrados = null; function pintarHojas(o, der, v, L, e, g) { // correderas: cada hoja en su carril; abatibles: hacia dónde abren, solo al elegir el armario
    const S = (a, b, c) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: c }, g); if (e.puertas?.modo === 'corredera') { for (const h of Geo.hojasArmario(e.puertas, L)) { const t = h.plano ? .025 : -.025; S(mas(mas(o, der, h.x0), v, t), mas(mas(o, der, h.x1), v, t), 'trazo frente corre'); } return; }
    if (modo && e.id === elegido) for (const h of Geo.hojasArmario(e.puertas, L)) { const l = h.x1 - h.x0, c = mas(o, der, h.b === 'i' ? h.x0 : h.x1), s = h.b === 'i' ? 1 : -1, P = [0, 15, 30, 45, 60, 75, 90].map(a => mas(mas(c, der, s * l * Math.cos(a * Math.PI / 180)), v, l * Math.sin(a * Math.PI / 180))); S(c, P[6], 'trazo hojas'); el('polyline', { points: pts(P), class: 'trazo arco hojas' }, g); }
  }
  for (const h of plan.huecos) {
    const w = porId.get(h.muro); if (!w) continue;
    const { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const e = .012, g = el('g', { 'data-id': h.id }, gh), linea = (a, b, cl) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl }, g);
    el('polygon', { points: pts([mas(p, n, lo - e), mas(q, n, lo - e), mas(q, n, hi + e), mas(p, n, hi + e)]), class: clase('hueco-suelo', h.id) }, g);
    if (h.tipo === 'ventana') pintarVentana(h, p, d, n, lo, hi, g);
    if (h.tipo === 'frente') { const corre = h.puertas?.modo === 'corredera', x = (corre || modo && h.id === elegido) && (empotrados ||= Geo.armarios(plan)).find(x => x.h.id === h.id); if (!corre) linea(p, q, 'trazo frente'); if (x) { const { v } = ejesBloque(x.b), der = [v[1], -v[0]]; pintarHojas(d[0] * der[0] + d[1] * der[1] > 0 ? p : q, der, v, h.ancho, h, g); } if (modo && h.id === elegido) linea(p, q, 'guia'); }
    if (h.tipo === 'puerta') pintarPuerta(h, p, d, n, lo, hi, g);
    if (capas.huecos && (cerca && h.tipo !== 'frente' || h.id === elegido)) {
      const lado = h.tipo === 'puerta' && h.apertura !== 'fija' ? -h.lado : (w.crece || 1) * (h.ancho < .5 ? -1 : 1); // huecos pequeños: rótulo dentro
      texto(mas(c, n, (lado > 0 ? hi : lo) + lado * px(8, .13)), (h.aprox ? '≈' : '') + coma(h.ancho, (h.ancho * 1000) % 10 > .5 && h.tipo === 'puerta' ? 3 : 2), 't-hueco', px(10, .15), vertical(d));
    }
  }
  // Los resaltes van debajo: el hormigón de un pilar siempre queda a la vista.
  for (const b of [...plan.bloques].sort((a, c) => (c.tipo === 'resalte') - (a.tipo === 'resalte') || (a.cocina?.z || 0) - (c.cocina?.z || 0))) if (bloqueVisible(b)) {
    if (b.cocina) { dibujarMueble(b, gb, clase('cocina', b.id)); continue; }
    const q = rectBloque(b); el('polygon', { points: pts(q), class: clase(b.tipo, b.id), 'data-id': b.id }, gb);
    if (b.tipo === 'armario') { const { u, v } = ejesBloque(b), x = mas(q[3], v, -.06), y = mas(q[2], v, -.06); pintarHojas(b.puertas?.modo === 'corredera' ? x : q[3], u, v, b.ancho, b, gb); if (b.puertas?.modo !== 'corredera') el('line', { x1: x[0], y1: x[1], x2: y[0], y2: y[1], class: 'trazo frente' }, gb); }
  }
  if (capas.objetos) dibujarObjetos(svg.insertBefore(el('g', { 'pointer-events': 'none' }, svg), gt), modo && elegido);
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
const acristalada = h => Geo.CRISTAL.includes(h.material);
function trazos(g) {
  return { linea: (a, b, cl) => el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cl }, g),
    arco: (gira, cierra, abre, R, cl) => { const s = (cierra[0] - gira[0]) * (abre[1] - gira[1]) - (cierra[1] - gira[1]) * (abre[0] - gira[0]) > 0 ? 1 : 0; el('path', { d: `M${cierra} A${R} ${R} 0 0 ${s} ${abre}`, class: cl }, g); } };
}
function carriles(A, N, c, pinta) { for (let i = 0, l = A / N; i < N; i++) { const y = c + (i % 2 ? .03 : -.03); pinta(Math.max(0, i * l - .04), Math.min(A, (i + 1) * l + .04), y); } }
function plegadas(h, pinta, A) { // hojas medio plegadas: en zigzag desde un lado, o desde los dos si son cuatro
  const l = A / h.hojas, paso = l * .5, alto = l * Math.sqrt(.75), lados = h.hojas === 4 ? [[0, 1, 2], [A, -1, 2]] : [h.bisagra === 'a' ? [0, 1, h.hojas] : [A, -1, h.hojas]];
  for (const [x, s, n] of lados) for (let i = 0; i < n; i++) pinta([x + s * paso * i, i % 2 ? alto : 0], [x + s * paso * (i + 1), i % 2 ? 0 : alto]);
}
function pintarPuerta(h, p, d, n, lo, hi, g) {
  const { linea, arco } = trazos(g), A = h.ancho, o = h.lado > 0 ? hi : lo, cl = 'trazo' + (acristalada(h) ? ' vidrio' : '') + (h.material === 'blindada' ? ' gruesa' : ''), pt = (x, y) => mas(mas(p, d, x), n, y);
  if (acristalada(h) && h.apertura !== 'fija') for (const y of [lo, hi]) linea(pt(0, y), pt(A, y), 'trazo umbral');
  const flecha = (a, b, z) => { linea(pt(a, z), pt(b, z), 'trazo flecha'); const s = Math.sign(b - a); for (const q of [-.04, .04]) linea(pt(b, z), pt(b - s * .06, z + q), 'trazo flecha'); };
  if (acristalada(h) && h.apertura === 'corredera' && h.hojas > 1) { carriles(A, h.hojas, (lo + hi) / 2, (a, b, y) => linea(pt(a, y), pt(b, y), cl)); return flecha(A * .1, A * .1 + Math.min(.4, A * .3), o + h.lado * .08); }
  if (h.apertura === 'plegable') return plegadas(h, (a, b) => linea(pt(a[0], o + h.lado * a[1]), pt(b[0], o + h.lado * b[1]), cl), A);
  if (h.apertura === 'acordeon') { const N = 8, s = h.bisagra === 'a' ? 1 : -1, x0 = h.bisagra === 'a' ? 0 : A, c = (lo + hi) / 2; for (let i = 0; i < N; i++) linea(pt(x0 + s * A * .6 * i / N, c + (i % 2 ? .05 : -.05)), pt(x0 + s * A * .6 * (i + 1) / N, c + (i % 2 ? -.05 : .05)), cl); return linea(pt(x0 + s * A * .6, c), pt(x0 + s * A, c), 'trazo umbral'); }
  if (h.apertura === 'pivotante') { const c = (lo + hi) / 2, e = A * .15, x = h.bisagra === 'a' ? e : A - e, f = h.bisagra === 'a' ? A : 0, t = h.bisagra === 'a' ? 0 : A; linea(pt(x, c - h.lado * e), pt(x, c + h.lado * (A - e)), cl); arco(pt(x, c), pt(f, c), pt(x, c + h.lado * (A - e)), A - e, 'trazo arco'); arco(pt(x, c), pt(t, c), pt(x, c - h.lado * e), e, 'trazo arco'); return el('circle', { cx: pt(x, c)[0], cy: pt(x, c)[1], r: .03, class: 'eje' }, g); }
  const corte = h.desigual ? (h.bisagra === 'a' ? A * 2 / 3 : A / 3) : A / 2, hojas = h.hojas === 2 ? [[0, corte, 'a'], [corte, A, 'b']] : [[0, A, h.bisagra]];
  for (const [x0, x1, lado] of hojas) {
    const L = x1 - x0, ini = lado === 'a' ? x0 : x1, fin = lado === 'a' ? x1 : x0, s = lado === 'a' ? -1 : 1;
    if (h.apertura === 'abatible') { linea(pt(ini, o), pt(ini, o + h.lado * L), cl); arco(pt(ini, o), pt(fin, o), pt(ini, o + h.lado * L), L, 'trazo arco'); }
    else if (h.apertura === 'vaiven') { const c = (lo + hi) / 2; linea(pt(ini, c - L), pt(ini, c + L), 'trazo arco discontinua'); linea(pt(ini, c), pt(ini, c + h.lado * L), cl); for (const z of [-1, 1]) arco(pt(ini, c), pt(fin, c), pt(ini, c + z * L), L, 'trazo arco'); }
    else if (h.apertura === 'fija') { linea(pt(x0, (lo + hi) / 2), pt(x1, (lo + hi) / 2), cl); for (const y of [lo, hi]) linea(pt(x0, y), pt(x1, y), 'trazo umbral'); }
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
  if (h.apertura === 'corredera') return carriles(A, N, c, (a, b, y) => linea(pt(a, y), pt(b, y), 'trazo vidrio'));
  linea(pt(0, c), pt(A, c), 'trazo vidrio');
  if (h.apertura === 'fija') { for (const x of [0, A]) linea(pt(x, c - .06), pt(x, c + .06), 'trazo vidrio'); linea(pt(A / 2 - .05, c - .05), pt(A / 2 + .05, c + .05), 'trazo vidrio fina'); linea(pt(A / 2 - .05, c + .05), pt(A / 2 + .05, c - .05), 'trazo vidrio fina'); }
  const o = h.lado > 0 ? hi : lo;
  if (h.apertura === 'plegable') plegadas(h, (a, b) => linea(pt(a[0], o + h.lado * a[1]), pt(b[0], o + h.lado * b[1]), 'trazo vidrio'), A);
  if (h.apertura === 'guillotina') for (const y of [-.03, .03]) linea(pt(.03, c + y), pt(A - .03, c + y), 'trazo vidrio');
  // Hoja que se inclina: rectángulo discontinuo hacia el lado por el que asoma.
  if (['basculante', 'proyectante', 'oscilobatiente'].includes(h.apertura)) { const f = h.apertura === 'oscilobatiente' ? .12 : .2, s = h.apertura === 'proyectante' ? -h.lado : h.lado, z = s > 0 ? hi : lo; for (let i = 0; i < N; i++) { const a = i * L + .03, b = (i + 1) * L - .03; linea(pt(a, z), pt(a, z + s * f), 'trazo arco discontinua'); linea(pt(b, z), pt(b, z + s * f), 'trazo arco discontinua'); linea(pt(a, z + s * f), pt(b, z + s * f), h.apertura === 'oscilobatiente' ? 'trazo arco discontinua' : 'trazo vidrio fina'); } }
  if (['abatible', 'oscilobatiente'].includes(h.apertura)) for (let i = 0; i < N; i++) { const a = N === 1 ? h.bisagra === 'a' : i % 2 === 0, x = (a ? i : i + 1) * L, z = (a ? i + 1 : i) * L; linea(pt(x, o), pt(x, o + h.lado * L), 'trazo vidrio'); arco(pt(x, o), pt(z, o), pt(x, o + h.lado * L), L, 'trazo arco'); }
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
  : o.clase === 'bloque' ? distPol(p, rectBloque(o.e)) : o.clase === 'objeto' ? distPol(p, huellaDe(o.e)) : Math.max(0, Math.abs(p[0] - o.e.centro[0]) - 30 / escala(), Math.abs(p[1] - o.e.centro[1]) - 14 / escala());
// Zona que barre la hoja: también sirve para elegir la puerta o la ventana.
function barrido(h) {
  const w = plan.muros.find(x => x.id === h.muro), { d, n, lo, hi } = eje(w), p = mas(w.a, d, h.pos), q = mas(p, d, h.ancho), s = h.lado || 1, o = s > 0 ? hi : lo, A = h.ancho, f = ({ abatible: A / h.hojas * (h.desigual ? 4 / 3 : 1), oscilobatiente: A / h.hojas, vaiven: A / h.hojas, pivotante: A * .85, plegable: A / h.hojas * .87 })[h.apertura] || .12;
  if (h.apertura === 'vaiven') return [mas(p, n, -f), mas(q, n, -f), mas(q, n, f), mas(p, n, f)];
  return [mas(p, n, o), mas(q, n, o), mas(q, n, o + s * f), mas(p, n, o + s * f)];
}
// El dedo es más ancho que un tabique: se elige lo más cercano dentro de 18 píxeles, y puertas y ventanas tienen prioridad sobre su muro.
function tocar(p) {
  const muros = murosVisibles(), ids = new Set(muros.map(w => w.id)), k = escala(); let mejor = null, min = 18 / k;
  const probar = (e, d) => { if (d < min) { min = d; mejor = e.id; } };
  plan.bloques.filter(bloqueVisible).forEach(b => probar(b, distElemento({ clase: 'bloque', e: b }, p) + (b.tipo === 'resalte' ? 9 : b.tipo === 'armario' ? 5 : 0) / k));
  plan.huecos.filter(h => ids.has(h.muro)).forEach(h => { const d = distElemento({ clase: 'hueco', e: h }, p); probar(h, d * .6); if (h.tipo === 'puerta' || ['abatible', 'oscilobatiente', 'plegable'].includes(h.apertura)) probar(h, distPol(p, barrido(h)) + 7 / k); });
  muros.forEach(w => probar(w, distElemento({ clase: 'muro', e: w }, p) + 6 / k));
  if (capas.objetos && !varios) (plan.objetos || []).forEach(o => { const t = Objetos.talla(o), d = distElemento({ clase: 'objeto', e: o }, p); if (d * k < 10) probar(o, d + (t[1] < .035 ? 7 / k : -(4 + 3 / (1 + t[0] * t[2])) / k)); }); // lo pequeño, antes que lo que tiene debajo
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
        o = buscar(tocar(p)); if (o && (o.clase === 'bloque' && o.e.tipo !== 'resalte' || o.clase === 'hueco' || o.clase === 'objeto') && distElemento(o, p) < 8 / k) gesto = { tipo: 'mover', o, p, base: plan, nuevo: true };
      }
    }
  } else if (gesto && gesto.tipo !== 'vista') { if (gesto.base) plan = gesto.base; suelos = null; guia = unido = null; gesto = { tipo: 'vista', p }; movido = 99; } // segundo dedo: zoom
  dedos.set(e.pointerId, s); try { svg.setPointerCapture(e.pointerId); } catch { /* puntero ya soltado */ }
});
svg.addEventListener('pointermove', e => {
  cursor = local(e); colocarNota();
  const antes = dedos.get(e.pointerId); if (!antes || !plan) return;
  const s = local(e), k = escala(), otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
  movido += Math.hypot(s[0] - antes[0], s[1] - antes[1]); dedos.set(e.pointerId, s);
  if (gesto.tipo === 'vista') {
    const g = otro ? .5 : 1; vista.x -= (s[0] - antes[0]) * g / k; vista.y -= (s[1] - antes[1]) * g / k;
    if (otro) { acercar(Math.hypot(s[0] - otro[0], s[1] - otro[1]) / Math.max(1, Math.hypot(antes[0] - otro[0], antes[1] - otro[1])), (s[0] + otro[0]) / 2, (s[1] + otro[1]) / 2); movido += 10; }
  } else if (movido > 6) { document.body.classList.add('moviendo'); if (gesto.nuevo && elegido !== gesto.o.e.id) { elegido = gesto.o.e.id; $('ficha').hidden = true; } arrastrar(metros(s)); }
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
    else if (o.clase === 'bloque') { x.x = mm(x.x + Math.round(delta[0] * 100) / 100); x.y = mm(x.y + Math.round(delta[1] * 100) / 100); const r = x.cocina ? Geo.arrimar(x, nuevo, TIRA(), true) : Geo.pegar(x, nuevo.muros, TIRA()); Object.assign(x, r.b); if (r.pegado) unido = ejesBloque(x).c; }
    else if (o.clase === 'objeto') { if (arrastrarCosa(nuevo, x.id, delta.map(v => Math.round(v * 100) / 100))) unido = centroDe(x.id); }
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
  const g = gesto, fin = metros(local(e)), movia = document.body.classList.contains('moviendo'); gesto = null; unido = null; document.body.classList.remove('moviendo');
  if (movia) setTimeout(() => { if (elegido && !gesto) asomar(centroDe(elegido, fin)); colocarNota(); });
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
    if (cambia) { const antes = plan; aplicar(hecho); g.tipo === 'grupo' ? avisarGrupo() : g.o.clase === 'objeto' ? avisarCosa(g.o.e.id) : avisarMovimiento(g.o); if (g.tope) nota(g.tope); else avisarCorridas(antes); } else { refrescar(); if (g.tope) nota(g.tope); }
    return;
  }
  if (e.type === 'pointerup' && movido <= 6) { const p = metros(local(e)); toque(p, e.shiftKey); if (elegido) asomar(centroDe(elegido, p)); }
}
svg.addEventListener('touchstart', e => { if (!e.cancelable) return; e.preventDefault(); if (/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) document.activeElement.blur(); }, { passive: false }); // que el mismo toque no pulse la ficha que se abre debajo
svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
svg.addEventListener('wheel', e => { e.preventDefault(); acercar(Math.exp(-e.deltaY * .0015), ...local(e)); }, { passive: false });
function toque(p, mayus) {
  if (modo && util === 'elegir' && (varios || mayus)) {
    if (!varios) { varios = true; if (elegido) alternarEnGrupo(elegido); elegido = null; }
    alternarEnGrupo(tocar(p)); refrescar(); return;
  }
  if (!modo || util === 'elegir') { const antes = elegido; elegido = tocar(p); const l = plan.bloques.filter(b => b.cocina && bloqueVisible(b) && distPol(p, rectBloque(b)) === 0), i = l.findIndex(b => b.id === antes); if (l.length > 1 && i >= 0) elegido = l[(i + 1) % l.length].id; refrescar(); return; }
  const n = Geo.copia(plan);
  if (['puerta', 'ventana', 'paso'].includes(util)) {
    let w = null, min = 20 / escala(); for (const v of n.muros) { const d = distPol(p, cuerpo(v, n.muros)); if (d < min) { min = d; w = v; } }
    if (!w) return nota(AYUDA[util]);
    const s = punto([p[0] - w.a[0], p[1] - w.a[1]], eje(w).d), [a, b] = Geo.tramo(n, w, s), quiere = modelo?.[2] || NUEVO[util], ancho = Math.min(quiere, b - a);
    if (ancho < (util === 'ventana' ? .3 : .6)) return nota('Ahí no cabe: hay un pilar, otro hueco o el muro es demasiado corto.');
    const h = { id: Geo.nuevoId(n.huecos, 'H'), tipo: util, nombre: '', muro: w.id, pos: mm(Math.max(a, Math.min(b - ancho, s - ancho / 2))), ancho: mm(ancho), alto: util === 'puerta' ? 2.03 : null, antepecho: null, ...(util === 'paso' ? {} : modelo?.[1]) };
    n.huecos.push(Geo.completarHueco(h)); elegido = h.id; if (ancho < quiere - .001) setTimeout(() => nota('Se ha ajustado a ' + cm(ancho) + ' cm, que es lo que cabe ahí.'), 90);
    if (!LIGEROS.includes(w.tipo) && w.carga !== 'no de carga') nota('Abrir un hueco en un muro puede afectar a la estructura. ' + ARQUITECTO);
  } else if (util === 'estancia') {
    const id = 'R' + (1 + Math.max(0, ...n.estancias.map(r => +r.id.slice(1)))); n.estancias.push({ id, nombre: 'Estancia', centro: p.map(mm) }); elegido = id;
  } else if (util === 'objeto') { const id = ponerEnPlano(n, p); if (!id) return; elegido = id; $('nota').hidden = true; util = 'elegir'; aplicar(n); avisarCosa(id); return;
  } else if (util === 'cocina') { elegido = ponerMueble(n, p); $('nota').hidden = true; }
  else {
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
  html('h2', o.clase === 'estancia' ? e.nombre : o.clase === 'objeto' ? nombreCosa(e) : TIPOS[e.tipo] + (e.nombre && e.tipo !== 'frente' ? ': ' + e.nombre : ''), f);
  if (modo) accionesFicha(f, o);
  for (const c of modo ? Geo.conflictos(plan) : []) if (c.ids.includes(e.id)) html('p', textoConflicto(c), f, 'aviso');
  (modo ? { muro: editarMuro, hueco: editarHueco, bloque: editarBloque, estancia: editarEstancia, objeto: editarCosa } : { muro: verMuro, hueco: verHueco, bloque: verBloque, estancia: verEstancia, objeto: verCosa })[o.clase](f, e);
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
      const doble = ['abatible', 'vaiven', 'corredera', 'empotrada'], valor = h.tipo === 'puerta' && doble.includes(h.apertura) && h.hojas > 1 ? h.apertura + (h.desigual ? '-d' : '-2') : h.apertura;
      const op = h.tipo === 'ventana' ? Geo.APERTURAS.ventana.map(a => [a, APERTURA[a]]) : [['abatible', 'Abatible'], ['abatible-2', 'Abatible doble'], ['abatible-d', 'Doble desigual'], ['corredera', 'Corredera'], ['corredera-2', 'Corredera de varias hojas'], ['empotrada', 'Corredera empotrada'], ['empotrada-2', 'Empotrada doble'], ['plegable', 'Plegable'], ['acordeon', 'De acordeón'], ['vaiven', 'Vaivén'], ['vaiven-2', 'Vaivén doble'], ['pivotante', 'Pivotante'], ['fija', 'Fija']];
      selector(f, 'Apertura', op, valor, v => { const [a, z] = v.split('-'); if (cambiar(x => { const antes = x.hojas; x.apertura = a; if (x.tipo === 'puerta') x.hojas = z ? 2 : a === 'plegable' ? 2 : 1; else if (a === 'corredera') x.hojas = Math.max(2, antes); x.desigual = z === 'd'; Geo.completarHueco(x); }) && a === 'empotrada') cabeCajon(h.id); });
      selector(f, 'Material', Geo.MATERIALES[h.tipo].map(a => [a, MATERIAL[a]]), h.material, v => cambiar(x => { x.material = v; Geo.completarHueco(x); }));
      const N = Geo.hojasDe(h).filter(n => h.tipo === 'ventana' || h.apertura === 'plegable' || n > 1); if (h.apertura !== '' && N.length > 1 && (h.tipo === 'ventana' || h.hojas > 1)) selector(f, 'Hojas', N.map(n => [n, String(n)]), h.hojas, v => cambiar(x => { x.hojas = +v; }));
    }
  }
  campo(f, 'Ancho', cm(h.ancho), v => cambiar((x, p) => { const [a, b] = Geo.tramo(p, w, x.pos + x.ancho / 2, x.id), n = v / 100; if (n < .2 || n > b - a + .001) return false; x.pos = mm(Math.max(a, Math.min(b - n, x.pos + (x.ancho - n) / 2))); x.ancho = mm(n); x.aprox = false; }), 'cm');
  if (h.tipo === 'frente') editarPuertas(f, h, h.ancho, cambiar);
  if (h.tipo !== 'frente') {
    const alturas = (alto, ante, c) => (alto || 0) + (ante || 0) > techo ? (nota('Supera la altura del techo: ' + m(techo) + '.'), ficha()) : cambiar(c);
    campo(f, 'Alto', h.alto ? cm(h.alto) : '', v => alturas(v / 100, h.antepecho, x => { x.alto = v ? mm(v / 100) : null; }), 'cm');
    if (h.tipo === 'ventana') campo(f, 'Altura desde el suelo', h.antepecho === null ? '' : cm(h.antepecho), v => alturas(h.alto, v / 100, x => { x.antepecho = mm(v / 100); }), 'cm');
  }
  const ini = nombreExt(w, 'a') === 'Izquierdo' || nombreExt(w, 'a') === 'Superior', d = ini ? h.pos : L - h.pos - h.ancho;
  campo(f, horizontal(w) ? 'Desde el extremo izquierdo' : 'Desde el extremo superior', cm(d), v => cambiar((x, p) => { const pos = ini ? v / 100 : L - v / 100 - x.ancho, [a, b] = Geo.tramo(p, w, pos + x.ancho / 2, x.id); if (pos < a - .001 || pos + x.ancho > b + .001) return false; x.pos = mm(pos); }), 'cm');
  if (h.apertura === 'empotrada') fichaCajon(f, h, w);
  const corre = ['corredera', 'empotrada'].includes(h.apertura), abre = h.apertura && !['fija', 'guillotina', undefined].includes(h.apertura) && !(h.apertura === 'corredera' && (h.tipo === 'ventana' || h.hojas > 1 && acristalada(h)));
  if (abre) {
    const g = html('div', '', f, 'fila'), unLado = h.hojas === 1 && !['basculante', 'proyectante'].includes(h.apertura) || h.apertura === 'plegable' && h.hojas < 4;
    if (unLado || h.desigual) boton(corre ? 'Abrir al otro lado' : h.desigual ? 'Hoja grande al otro lado' : ['plegable', 'acordeon'].includes(h.apertura) ? 'Recoger al otro lado' : 'Cambiar bisagra', g, () => { if (cambiar(x => { x.bisagra = x.bisagra === 'a' ? 'b' : 'a'; }) && h.apertura === 'empotrada') cabeCajon(h.id); });
    if (!['empotrada', 'acordeon', 'vaiven'].includes(h.apertura)) boton(corre ? 'Cambiar de cara' : 'Cambiar sentido', g, () => cambiar(x => { x.lado = -x.lado; }));
    if (!g.childElementCount) g.remove();
  }
  if (h.tipo !== 'frente') campo(f, 'Nombre', h.nombre, v => cambiar(x => { x.nombre = v; }));
}
function editarPuertas(f, e, L, cambiar) { // puertas de un armario
  const q = e.puertas || {}, corre = q.modo === 'corredera', H = Geo.hojasArmario(q, L), auto = Geo.hojasArmario({ modo: q.modo }, L).length, pon = o => cambiar(x => { const r = Geo.limpiarPuertas({ ...x.puertas, ...o }); if (r) x.puertas = r; else delete x.puertas; });
  boton(e.interior ? 'Cambiar el interior' : 'Diseñar el interior', html('div', '', f, 'fila'), () => disenarInterior(e.id));
  selector(f, 'Puertas del armario', [['abatible', 'Abatibles'], ['corredera', 'Correderas']], corre ? 'corredera' : 'abatible', v => pon({ modo: v, n: undefined, giros: undefined }));
  selector(f, 'Número de hojas', [['', 'Automático (' + auto + ')'], ...Array.from({ length: corre ? 5 : 12 }, (_, i) => i + (corre ? 2 : 1)).map(n => [n, String(n)])], q.n || '', v => pon({ n: +v || undefined, giros: undefined }));
  html('p', 'Cada hoja: ' + cm(L / H.length) + ' cm' + (corre ? ', y un poco más para que se solapen.' : '.') + (!corre && L / H.length > .6 ? ' Es ancha para una hoja abatible: lo habitual es no pasar de 60 cm.' : ''), f, 'ayuda'); if (corre) return;
  html('p', 'Toca una hoja para cambiar el lado de la bisagra. El armario se ve de frente.', f, 'ayuda'); const R = html('div', '', f); R.id = 'bisagras';
  H.forEach((h, i) => { const b = boton('', R, () => pon({ n: H.length, giros: H.map((k, j) => j === i ? (k.b === 'i' ? 'd' : 'i') : k.b).join('') })); b.setAttribute('aria-label', 'Hoja ' + (i + 1) + ': bisagra a la ' + (h.b === 'i' ? 'izquierda' : 'derecha')); const S = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), [x, y] = h.b === 'i' ? [3, 27] : [27, 3]; S.setAttribute('viewBox', '0 0 30 60'); S.innerHTML = `<path d="M3 3H27V57H3Z" fill="#eef2f4" stroke="#55656f"/><path d="M${y} 3L${x} 30L${y} 57" fill="none" stroke="#55656f" stroke-dasharray="3 2"/><circle cx="${y + (y > x ? -4 : 4)}" cy="30" r="1.8" fill="#55656f"/>`; b.append(S); });
}
/* ---------- interior de los armarios ---------- */
async function disenarInterior(id) { // trabaja con una copia; solo se guarda al pulsar «Guardar»
  const lista = plan.huecos.some(h => h.id === id) ? 'huecos' : 'bloques', e = plan[lista].find(x => x.id === id), S = e && Geo.sitioInterior(plan, e); if (!S) return nota('No encuentro el hueco de este armario.');
  const D = $('interior'), I = Interiores; D.setAttribute('aria-label', 'Interior del armario'); const techo = plan.alturaTecho, alto = Math.min(2.4, techo - .02) - (lista === 'huecos' ? e.alto ? Math.max(0, Math.min(2.4, techo - .02) - e.alto) : 0 : .018) - .06, W = S.ancho, pq = e.puertas, corre = pq?.modo === 'corredera', ancho = S.paso[1] - S.paso[0], hojas = Geo.hojasArmario(pq, ancho).map(h => [h.x0 + S.paso[0], h.x1 + S.paso[0]]);
  let q = I.fijar(structuredClone(e.interior || I.inicial(corre ? hojas.length : Math.max(1, Math.round(W / .9)))), W, alto), mi = 0, ti = 0; D.replaceChildren(); html('h2', 'Interior del armario · ' + cm(W) + ' × ' + cm(alto) + ' cm, fondo ' + cm(S.fondo) + ' cm', D); const A = html('div', '', D, 'alzado'), P = html('div', '', D, 'mandos'), pie = html('div', '', D, 'pie');
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), Y = y => (alto - y) * 100, pon = (t, o, c) => { const x = document.createElementNS(NS, t); for (const k in o) x.setAttribute(k, o[k]); if (c) x.setAttribute('class', c); svg.append(x); return x; }, caja = (x0, x1, y0, y1, c) => pon('rect', { x: x0 * 100, y: Y(y1), width: Math.max(0, x1 - x0) * 100, height: Math.max(0, y1 - y0) * 100 }, c), texto = (x, y, t) => { pon('text', { x: x * 100, y: Y(y) }).textContent = t; };
  svg.setAttribute('viewBox', `-4 -4 ${W * 100 + 8} ${alto * 100 + 18}`); A.append(svg); const fondos = () => I.medidas(q, W, alto).map(m => S.estorba(m.x0, m.x1));
  function dibuja() {
    svg.replaceChildren(); const M = I.medidas(q, W, alto), F = fondos(); caja(0, W, 0, alto, 'tab');
    M.forEach((m, i) => {
      caja(m.x0, m.x1, I.TABLERO, alto - I.TABLERO, F[i] < .15 ? 'tab' : 'fondo'); texto((m.x0 + m.x1) / 2, -.09, cm(m.x1 - m.x0));
      m.s.forEach((s, j) => {
        const h = s.y1 - s.y0, c = (m.x0 + m.x1) / 2; if (j) caja(m.x0, m.x1, s.y0 - I.TABLERO, s.y0, 'pieza');
        if (F[i] >= .15) {
          if (s.t === 'baldas' || s.t === 'zapatero') for (let k = 1; k <= s.n; k++) { const y = s.y0 + h * k / (s.n + 1); caja(m.x0, m.x1, y - .009, y + .009, 'pieza'); }
          if (s.t === 'zapatero') for (let k = 0; k <= s.n; k++) { const y = s.y0 + h * k / (s.n + 1) + .012, n = Math.max(1, Math.floor((m.x1 - m.x0) / .24)), p = (m.x1 - m.x0) / n; if (h / (s.n + 1) > .1) for (let z = 0; z < n; z++) for (const d of [-.05, .05]) pon('ellipse', { cx: (m.x0 + p * (z + .5) + d) * 100, cy: Y(y + .035), rx: 4, ry: 3.2 }, 'ropa'); }
          if (s.t === 'cajones') { const [a, b] = I.cajon(m, S.paso); for (let k = 0; k < s.n; k++) { caja(a + .006, b - .006, s.y0 + h * k / s.n + .006, s.y0 + h * (k + 1) / s.n - .02, 'pieza'); pon('path', { d: `M${(c - .05) * 100} ${Y(s.y0 + h * (k + 1) / s.n - .035)}h10` }, 'metal'); } }
          if (s.t === 'barra') { const y = s.y1 - .06, l = Math.min(h - .15, h > 1.25 ? 1.2 : .8); pon('path', { d: `M${m.x0 * 100} ${Y(y)}H${m.x1 * 100}` }, 'metal'); if (l > .2) for (let x = m.x0 + .07; x < m.x1 - .04; x += .075) pon('path', { d: `M${x * 100 - 1} ${Y(y - .03)}h2l1.5 5v${l * 100 - 5}h-5v${5 - l * 100}z` }, 'ropa'); }
        }
        const z = caja(m.x0, m.x1, s.y0, s.y1, 'tramo' + (i === mi && j === ti ? ' ya' : '')); z.dataset.tramo = i + ',' + j; if (i === mi && m.s.length > 1) texto(c, (s.y0 + s.y1) / 2 - .02, cm(h));
      });
    });
    for (const [a, b] of hojas) caja(a, b, 0, alto, 'puertas');
    const asa = (x, y, w, h, c, k) => { pon('circle', { cx: x + w / 2, cy: y + h / 2, r: 2.6 }, 'punto'); pon('rect', { x, y, width: w, height: h }, 'agarra' + c).dataset.asa = k; };
    M.forEach((m, i) => { if (i) asa((m.x0 - .0095) * 100 - 5, 0, 10, alto * 100, '', 'a,' + (i - 1)); if (i === mi) m.s.forEach((s, j) => { if (j) asa(m.x0 * 100 + 6, Y(s.y0 - .0095) - 5, (m.x1 - m.x0) * 100 - 12, 10, ' h', 'h,' + (j - 1)); }); });
  }
  let mueve = null; svg.onpointerdown = ev => { const t = ev.target.dataset; if (t.asa) { const [k, i] = t.asa.split(','); mueve = { k, i: +i }; svg.setPointerCapture(ev.pointerId); } else if (t.tramo) { [mi, ti] = t.tramo.split(',').map(Number); pinta(); } };
  svg.onpointermove = ev => { if (!mueve) return; const r = svg.getScreenCTM().inverse(), x = (ev.clientX * r.a + r.e) / 100, y = alto - (ev.clientY * r.d + r.f) / 100, M = I.medidas(q, W, alto), { k, i } = mueve, red = v => Math.round(v * 100) / 100; if (k === 'a') I.cambiar(q.m, 'a', i, red(x - M[i].x0 - .0095), I.MIN_A); else I.cambiar(q.m[mi].s, 'h', i, red(y - M[mi].s[i].y0 - .0095), I.MIN_H); dibuja(); };
  svg.onpointerup = svg.onpointercancel = () => { if (mueve) { mueve = null; pinta(); } };
  function pinta() {
    mi = Math.min(mi, q.m.length - 1); const m = q.m[mi], s = m.s[ti = Math.min(ti, m.s.length - 1)], ajusta = () => { I.fijar(q, W, alto); pinta(); }, no = t => { nota(t); pinta(); }; dibuja(); const arriba = P.scrollTop; P.replaceChildren();
    const av = I.avisos(q, W, alto, { fondos: fondos(), puertas: hojas, corre, paso: S.paso });
    html('h3', 'Módulo ' + (mi + 1) + ' de ' + q.m.length, P); const ia = campo(P, 'Ancho del módulo', cm(m.a), v => I.cambiar(q.m, 'a', mi, v / 100, I.MIN_A) ? pinta() : no('Con un solo módulo, el ancho es el del armario.'), 'cm'); ia.id = 'int-ancho'; let f = html('div', '', P, 'fila');
    boton('Dividir módulo', f, () => I.partir(q.m, 'a', mi, I.MIN_A, x => structuredClone(x)) ? ajusta() : no('El módulo es demasiado estrecho para dividirlo.')); const qm = boton('Quitar módulo', f, () => { I.quitar(q.m, 'a', mi); mi = Math.max(0, mi - 1); ajusta(); }); qm.disabled = q.m.length < 2;
    html('p', 'Empezar este módulo con:', P, 'ayuda'); const G = html('div', '', P, 'plantillas'); for (const [k, n] of I.PLANTILLAS) boton(n, G, () => { m.s = I.plantilla(k); ti = 0; ajusta(); }).dataset.plantilla = k;
    html('h3', 'Tramo elegido', P); html('p', 'Toca un tramo del dibujo para elegirlo. Arrastra los puntos para mover las separaciones.', P, 'ayuda');
    selector(P, 'Contenido', Object.entries(I.TIPOS), s.t, v => { const c = I.CUENTA[v]; m.s[ti] = { t: v, ...(c ? { n: c[2] } : {}), h: s.h }; pinta(); }).id = 'int-tipo';
    if (I.CUENTA[s.t]) { const [a, b] = I.CUENTA[s.t]; selector(P, s.t === 'cajones' ? 'Número de cajones' : 'Número de baldas', Array.from({ length: b - a + 1 }, (_, i) => [a + i, String(a + i)]), s.n, v => { s.n = +v; pinta(); }).id = 'int-n'; }
    campo(P, 'Alto del tramo', cm(s.h), v => I.cambiar(m.s, 'h', ti, v / 100, I.MIN_H) ? pinta() : no('Con un solo tramo, el alto es el del armario.'), 'cm').id = 'int-alto'; f = html('div', '', P, 'fila');
    boton('Dividir tramo', f, () => I.partir(m.s, 'h', ti, I.MIN_H, x => structuredClone(x)) ? ajusta() : no('El tramo es demasiado bajo para dividirlo.')); const qt = boton('Quitar tramo', f, () => { I.quitar(m.s, 'h', ti); ti = Math.max(0, ti - 1); ajusta(); }); qt.disabled = m.s.length < 2;
    html('h3', 'Todo el armario', P); const l = html('label', '', P, 'campo casilla'), c = document.createElement('input'); c.type = 'checkbox'; c.id = 'int-luz'; c.checked = !!q.luz; c.onchange = () => { if (c.checked) q.luz = 1; else delete q.luz; }; l.append(c, 'Luz interior');
    if (av.length) { html('h3', 'Conviene revisar', P); for (const a of av) html('p', a.texto, P, 'aviso'); } P.scrollTop = arriba;
  }
  const guarda = async nuevo => { D.close(); if (!variar(lista, id, x => { if (nuevo) x.interior = nuevo; else delete x.interior; })) return; if (en3d) { await rehacer3d(id); } else ficha(); };
  if (e.interior) boton('Quitar interior', pie, async () => { if (await preguntar('¿Quitar el interior de este armario?\nPuedes deshacerlo después.', [['no', 'Cancelar'], ['si', 'Quitar']]) === 'si') guarda(null); }, 'peligro').id = 'int-quitar'; boton('Cancelar', pie, () => D.close()); boton('Guardar', pie, () => guarda(I.limpiar(I.fijar(q, W, alto))), 'principal').id = 'int-guardar'; pinta(); D.showModal();
}
async function rehacer3d(abrir) { // vuelve a montar el 3D sin mover a quien mira
  const s = Vista3D.sitio, habia = Vista3D.estado?.calculada; await ver3d(true); if (!en3d) return; if (s) { s.abiertas = [...s.abiertas.filter(([el]) => el !== abrir), ...(abrir ? [[abrir, 1]] : [])]; Vista3D.situar(s); } nota((abrir ? 'Interior guardado. Toca un armario para abrirlo o cerrarlo.' : 'Mueble guardado. Toca una puerta o un cajón para abrirlo.') + (habia ? ' La luz hay que volver a calcularla.' : ''));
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
  if (b.cocina) return editarCocina(f, b, cambiar);
  if (b.tipo === 'armario') editarPuertas(f, b, b.ancho, cambiar);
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
  const t = boton(util === 'elegir' ? '+ Añadir' : '+ ' + ANADIR.find(x => x[0] === util)[1], B, () => { menu = !menu; cerrarPaneles(); if (menu) { $('nota').hidden = true; elegido = null; varios = false; grupo.clear(); } refrescar(); }); t.id = 'anadir'; t.setAttribute('aria-pressed', String(util !== 'elegir')); t.setAttribute('aria-expanded', String(menu));
  const n = Geo.conflictos(plan).length, v = $('revisar'); v.hidden = !n; v.textContent = '! ' + n; v.title = 'Avisos por revisar'; v.setAttribute('aria-label', n + (n === 1 ? ' aviso' : ' avisos') + ' por revisar'); v.onclick = revisar;
  B.scrollLeft = x; pintarMenu();
}
function dibujoModelo(tipo, [, c, ancho], b) { // el mismo símbolo que se verá en el plano
  const h = Geo.completarHueco({ tipo, ancho, ...c }), A = ancho, s = el('svg', { viewBox: `${A / 2 - 1.15} -.75 2.3 1.5`, 'aria-hidden': 'true' }, b), g = el('g', { transform: `translate(0 ${['abatible', 'pivotante', 'plegable', 'oscilobatiente'].includes(h.apertura) ? -.4 : 0})` }, s);
  for (const [x, w] of [[A / 2 - 1.2, 1.2 - A / 2], [A, 1.2 - A / 2]]) if (w > 0) el('rect', { x, y: -.05, width: w, height: .1, class: 'tabique' }, g);
  (tipo === 'puerta' ? pintarPuerta : pintarVentana)(h, [0, 0], [1, 0], [0, 1], -.05, .05, g);
}
function pintarMenu() {
  const M = $('menu'); M.hidden = !(modo && menu); M.replaceChildren(); if (M.hidden) return;
  M.classList.toggle('modelos', !!MODELOS[menu] || menu === 'cocina' || menu === 'objeto'); M.classList.toggle('de-cocina', menu === 'cocina');
  if (menu === 'cocina') { boton('‹ Volver', M, () => { menu = true; pintarMenu(); }).className = 'volver'; menuCocina(M); return; }
  const usar = (k, x) => { util = k; modelo = x; menu = false; elegido = null; refrescar(); nota(AYUDA[k] || 'Toca el punto donde quieres colocarlo. Cerca de un muro, se pega a él.'); };
  if (menu === 'objeto') { boton('‹ Volver', M, () => { menu = true; pintarMenu(); }).className = 'volver'; const C = html('div', '', M, 'de-muebles'); menuMuebles(C); M.scrollTop = 0; return; }
  if (MODELOS[menu]) {
    boton('‹ Volver', M, () => { menu = true; pintarMenu(); }).className = 'volver';
    for (const x of MODELOS[menu]) { const b = boton('', M, () => usar(menu, x)); b.dataset.modelo = x[0]; dibujoModelo(menu, x, b); html('span', x[0], b); }
    M.scrollTop = 0; return;
  }
  for (const [k, t] of ANADIR) boton(t + (MODELOS[k] || k === 'cocina' || k === 'objeto' ? ' ›' : ''), M, () => { if (MODELOS[k] || k === 'cocina' || k === 'objeto') { menu = k; pintarMenu(); } else usar(k, null); }).dataset.util = k;
}
function editar(si) { modo = si; util = 'elegir'; menu = varios = false; grupo.clear(); guia = unido = null; $('editar').setAttribute('aria-pressed', String(si)); $('editar').textContent = si ? 'Terminar' : 'Editar'; $('barra').hidden = !si; cerrarPaneles(); if (plan) { refrescar(); if (si) nota(AYUDA.elegir); } }
$('editar').onclick = () => plan ? (en3d && ver3d(false), editar(!modo)) : nota('Primero abre o crea un plano.');
$('abrir2').onclick = () => $('archivo').click(); $('nuevo2').onclick = () => crear(enBlanco()).then(() => editar(true));
$('archivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await importar(await f.text()); };
$('ejemplo').onclick = async () => { let t; try { const r = await fetch('ejemplos/estudio.plano.json'); if (!r.ok) throw 0; t = await r.text(); } catch { return nota('El ejemplo no está disponible.'); } importar(t); };
$('mas').onclick = () => acercar(1.4); $('menos').onclick = () => acercar(1 / 1.4); $('ajustar').onclick = () => plan && encajar();

/* ---------- 3D ---------- */
let avisado3d = false, en3d = false, turno3d = 0; 
const EXTERIOR = () => { const q = VISTAS.find(x => x.id === 'belvedere'); return { vista: q.id, norte: 0, giro: 0, sol: 215, altura: Math.round(q.solAlt), lamparas: true }; };
const exterior = () => plan.exterior ||= EXTERIOR(), movil3d = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4;
const CALIDADES = { rapida: ['Rápida', 16, 1024], buena: ['Buena', 64, movil3d ? 1024 : 1536], maxima: ['Máxima', 256, movil3d ? 1024 : 2048] }; let calidad3d = 'rapida';
const RUMBOS = ['arriba', 'arriba a la derecha', 'la derecha', 'abajo a la derecha', 'abajo', 'abajo a la izquierda', 'la izquierda', 'arriba a la izquierda'];
function cargar3d() { // la biblioteca pesa: solo se pide al entrar
  return window.Tres ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'), dentro = $('tres-incluido'); if (dentro) { s.textContent = dentro.textContent; document.head.append(s); return window.Tres ? ok() : no(); } s.src = 'lib/tres.js'; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.append(s); });
}
async function ver3d(si) {
  if (si && !plan) return nota('Primero abre o crea un plano.');
  const t = ++turno3d; if (si && modo) editar(false); Vista3D.cerrar(); en3d = si; $('volumen').hidden = !si; document.body.classList.toggle('en-3d', si); $('ver3d').setAttribute('aria-pressed', String(si)); $('ver3d').textContent = si ? '2D' : '3D'; $('ver3d').setAttribute('aria-label', si ? 'Volver al plano' : 'Ver en 3D');
  verMando(false); cerrarLuz(); cerrarPaneles(); if (!si) { refrescar(); return; }
  avisado3d = false; hechos3d = 0; elegido = null; ficha(); nota('Preparando la vista en 3D…');
  try {
    try { await cargar3d(); } catch { throw new Error('No se ha podido cargar la parte 3D. Comprueba la conexión y prueba otra vez.'); }
    await new Promise(ok => requestAnimationFrame(() => setTimeout(ok))); if (t !== turno3d) return;
    if (!plan.muros.length && !plan.bloques.length) throw new Error('El plano está vacío. Dibuja algún muro para verlo en 3D.');
    const r = Vista3D.abrir($('volumen'), plan, exterior()), S = $('lugar'); S.replaceChildren(new Option('Desde fuera', '')); for (const e of r.estancias) S.append(new Option(e.nombre, e.id));
    $('techo3d').setAttribute('aria-pressed', 'false'); $('techo3d').disabled = false;
    const V = Vista3D.estado; V.cambio = n => { S.value = n ? V.vol.estancias.find(e => e.reg === n)?.id ?? '' : ''; $('techo3d').disabled = !!n; verMando(!!n); if (n && !avisado3d) { avisado3d = true; nota('Arrastra para mirar. Para moverte, toca el suelo, usa el mando redondo o toca el plano pequeño. Con teclado: flechas o W A S D.'); } };
    V.sinMaterial = () => nota('No se ha podido descargar ese material. Hace falta conexión la primera vez.');
    V.sinVista = () => nota('Esta vista del exterior no está descargada. Hace falta conexión la primera vez.');
    pintarMini(); Vista3D.alPintar(v => { if (!v.dentro) return; const c = v.camara.position, g = $('mini').querySelector('g'); g?.setAttribute('transform', 'translate(' + c.x.toFixed(2) + ' ' + c.z.toFixed(2) + ') rotate(' + (v.rumbo * 180 / Math.PI).toFixed(1) + ')'); });
    V.perdido = () => { ver3d(false); preguntar('El dispositivo se ha quedado sin memoria gráfica y ha cerrado la vista en 3D. El plano no se ha perdido. Prueba con menos calidad o cierra otras pestañas.', [['no', 'Entendido']]); };
    nota('Gira con un dedo o el ratón. Toca una estancia para entrar.' + (r.supuestas.length ? ' Hay ' + r.supuestas.length + (r.supuestas.length === 1 ? ' hueco' : ' huecos') + ' sin altura en el plano: se usan medidas habituales.' : ''));
  } catch (e) { if (t === turno3d) { await ver3d(false); nota(e.message); } }
}
const verMando = si => { $('andar').hidden = !si; $('mini').toggleAttribute('hidden', !si); };
function pintarMini() { // plano pequeño para saber dónde estás y colocarte
  const M = $('mini'), [x0, y0, x1, y1] = Vista3D.estado.vol.caja, m = .5; M.replaceChildren(); M.setAttribute('viewBox', [x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m].join(' '));
  for (const w of plan.muros) el('polygon', { points: pts(Geo.cuerpo(w, plan.muros)), class: 'm' }, M); for (const h of plan.huecos) if (h.tipo !== 'frente') el('polygon', { points: pts(Geo.polHueco(h, plan.muros.find(w => w.id === h.muro))), class: 'h' }, M); for (const b of plan.bloques) el('polygon', { points: pts(Geo.rectBloque(b)), class: 'm' }, M);
  { const a = exterior().norte * Math.PI / 180, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = Math.min((x1 - x0) / 2 / Math.max(.01, Math.abs(Math.sin(a))), (y1 - y0) / 2 / Math.max(.01, Math.abs(Math.cos(a)))) - .6; el('text', { x: cx + Math.sin(a) * k, y: cy - Math.cos(a) * k }, M, 'N'); }
  const g = el('g', {}, M); el('path', { d: 'M0 0L-1.3 -2.4Q0 -3.1 1.3 -2.4Z', class: 've' }, g); el('circle', { r: .42, class: 'yo' }, g);
}
function cerrarLuz() { dejarPintura(); dejarObjetos(); $('luz').hidden = true; for (const b of ['verLuz', 'verExterior', 'verPintura', 'verObjetos']) $(b).setAttribute('aria-expanded', 'false'); }
function panel3d(boton, titulo) { cerrarLuz(); const P = $('luz'); P.replaceChildren(); cerrar(P, cerrarLuz); html('h2', titulo, P); P.hidden = false; $(boton).setAttribute('aria-expanded', 'true'); return P; }
let relojExterior = 0;
function cambiarExterior(c) { Object.assign(exterior(), c); Vista3D.ajustar(c); if ('norte' in c) pintarMini(); clearTimeout(relojExterior); relojExterior = setTimeout(guardar, 400); }
function deslizador(P, texto, clave, max, paso, dice) { const l = html('label', texto, P, 'campo'), i = document.createElement('input'); Object.assign(i, { type: 'range', min: 0, max, step: paso, id: 'ext-' + clave }); i.value = exterior()[clave]; i.oninput = () => { cambiarExterior({ [clave]: +i.value }); dice(); }; l.append(i); return i; }
const BRUJULA = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'], octavo = g => Math.round(((g % 360) + 360) % 360 / 45) % 8;
function pintarExterior() {
  const P = panel3d('verExterior', 'Exterior'), x = exterior(), actual = VISTAS.find(q => q.id === x.vista); html('p', 'Lo que se ve por las ventanas. También decide la luz que entra.', P, 'ayuda');
  const G = html('div', '', P); G.id = 'galeria';
  for (const q of [...VISTAS, { id: '', nombre: 'Cielo sencillo' }]) { const b = boton('', G, () => { cambiarExterior({ vista: q.id, giro: 0, ...(q.id ? { altura: Math.round(q.solAlt) } : {}) }); pintarExterior(); $('luz').scrollTop = 0; }); b.dataset.vista = q.id; b.setAttribute('aria-pressed', String(q.id === x.vista)); if (q.id) { const i = document.createElement('img'); i.alt = ''; i.src = Vista3D.minis?.[q.id] || 'lib/vistas/' + q.id + '-mini.webp'; b.append(i); } else html('i', '', b); b.append(q.nombre); }
  const d = html('p', '', P, 'ayuda'), nublado = actual && !actual.sol[0], dice = () => { const e = exterior(); d.textContent = 'El norte queda hacia ' + RUMBOS[octavo(e.norte)] + ' del plano. ' + (nublado ? 'Esta vista es de un día nublado: la luz entra suave, sin sol directo.' : e.altura > 0 ? 'El sol está al ' + BRUJULA[octavo(e.sol)] + '.' : 'Sin sol directo.'); };
  deslizador(P, 'Norte del plano', 'norte', 355, 5, dice); if (!nublado) { deslizador(P, 'Dirección del sol', 'sol', 355, 5, dice); deslizador(P, 'Altura del sol', 'altura', 75, 1, dice); } if (actual) deslizador(P, 'Girar la vista', 'giro', 355, 5, dice); dice();
  if (Vista3D.estado.calculada) html('p', 'La luz calculada es la de antes. Si cambias algo aquí, vuelve a calcularla en «Luz».', P, 'aviso');
  if (actual) html('p', 'Foto: ' + (actual.autor || 'Poly Haven') + ', Poly Haven (dominio público).', P, 'ayuda');
}
function pintarLuz(mensaje) {
  const P = panel3d('verLuz', 'Luz realista');
  if (!Vista3D.estado.puede) { html('p', 'Este dispositivo no permite mostrar la luz calculada. La vista en 3D normal sí funciona.', P, 'aviso'); return; }
  html('p', 'Es opcional. Calcula cómo rebota la luz por toda la vivienda, para verla lo más real posible. El plano y los colores se pueden trabajar sin ella.', P, 'ayuda');
  const l = html('label', '', P, 'campo casilla'), c = document.createElement('input'); c.type = 'checkbox'; c.id = 'luz-lamparas'; c.checked = exterior().lamparas; c.onchange = () => cambiarExterior({ lamparas: c.checked }); l.append(c, 'Lámparas de techo encendidas');
  const q = html('label', 'Calidad', P, 'campo'), s = document.createElement('select'); s.id = 'luz-calidad'; for (const k in CALIDADES) s.append(new Option(CALIDADES[k][0], k, false, k === calidad3d)); s.onchange = () => { calidad3d = s.value; }; q.append(s);
  const f = html('div', '', P, 'fila'); boton('Calcular luz', f, calcularLuz, 'principal').id = 'calcular'; if (mensaje) { const p = html('p', mensaje, P, 'aviso'); p.id = 'luz-fin'; p.setAttribute('role', 'status'); }
}
/* ---------- pinturas y suelos ---------- */
let pint = null, hechos3d = 0;
const GRUPOS = { usados: 'En uso', pintura: 'Pintura', lacado: 'Lacado', cuarzo: 'Cuarzo', porcelanico: 'Porcelánico', solida: 'Superficie sólida', laminado: 'Laminado', maciza: 'Madera maciza', metal: 'Metal', chapa: 'Chapa de madera', papel: 'Papel pintado', clasico: 'Papel clásico', madera: 'Madera', baldosa: 'Baldosa', azulejo: 'Azulejo', dibujo: 'Hidráulico y dibujo', marmol: 'Mármol', piedra: 'Piedra', terrazo: 'Terrazo', cemento: 'Cemento', ladrillo: 'Ladrillo', textil: 'Textil y fibras', exterior: 'Exterior', techo: 'Techo', mios: 'Desde foto' };
const COLORES = [['Blanco', '#f7f7f5'], ['Blanco roto', '#f1efea'], ['Crema', '#efe6d2'], ['Arena', '#dccbb0'], ['Topo', '#b5a797'], ['Gris claro', '#d4d6d6'], ['Gris', '#9a9ea0'], ['Antracita', '#43484c'], ['Negro', '#222426'], ['Salvia', '#a9b59d'], ['Oliva', '#6f7a55'], ['Verde bosque', '#2f4a3d'], ['Azul cielo', '#b7cfdd'], ['Petróleo', '#2c5566'], ['Azul marino', '#25344d'], ['Lavanda', '#bdb5cf'], ['Rosa empolvado', '#dcb8ae'], ['Terracota', '#b8644a'], ['Mostaza', '#cf9d3f'], ['Burdeos', '#6b2a35']];
const vol3d = () => Vista3D.estado.vol, zonaDe = (p = plan) => pint.zona && p.acabados?.zonas.find(z => z.id === pint.zona), clonar = f => ({ ...f });
function dejarPintura() { if (!pint) return; pint = null; $('luz').classList.remove('pinta'); document.body.classList.remove('pintando'); if (Vista3D.estado) { Vista3D.estado.alTocar = null; Vista3D.marcar(); } }
function empezarPintura() { const P = panel3d('verPintura', 'Pinturas y suelos'); pint = { c: null, zona: '', alcance: 'esta', grupo: '', esquina: undefined }; P.classList.add('pinta'); document.body.classList.add('pintando'); html('p', 'Toca una pared, un suelo, un techo, una puerta, una ventana, un armario o un mueble para cambiar su acabado.', P, 'ayuda'); Vista3D.estado.alTocar = tocarSuperficie; }
function tocarSuperficie(i, punto, en) {
  const c = i < 0 ? { el: en.el, cat: 'mampara', lado: '' } : vol3d().caras[i]; if (pint.esquina !== undefined) return marcarEsquina(c, punto);
  if (c.cat && vol3d().elementos.get(c.el)?.partes) { const V = vol3d(), E = V.elementos.get(c.el), d = Vista3D.estado.dentro; pint.c = c; pint.que = parteTocada(E, en?.parte === 'tirador' ? 'asa' : en?.parte || (en && i >= 0 && !en.parte ? 'vitrina' : c.cat)); pint.reg = E.regs.includes(d) ? d : E.regs.find(r => Acabados.estancia(V, r)) || 0; pint.zona = ''; pint.alcance = pint.que === 'encimera' || pint.que === 'salpicadero' ? 'estancia' : 'esta'; pint.grupo = ''; resaltar(); pintarPintura(); $('luz').scrollTop = 0; return; }
  if (c.cat) { // el canto y el tirador cuentan como el lado de la puerta que se está viendo
    const V = vol3d(), E = V.elementos.get(c.el), d = Vista3D.estado.dentro, o = Vista3D.estado.camara.position, ve = k => (o.x - k.o[0]) * k.n[0] + (o.z - k.o[2]) * k.n[2] > 0, suyas = c.lado ? [] : V.caras.filter(k => k.el === c.el && k.cat === c.cat && k.mat !== 'metal' && k.lado); pint.c = suyas.find(ve) || suyas[0] || c; pint.que = en?.parte || (c.cat === 'interior' ? 'interior' : c.cat === 'mampara' ? 'cristal' : c.cat === 'marco' ? 'marco' : 'todo'); if (!partesDe(E, c.el).some(x => x[0] === pint.que)) pint.que = 'todo'; pint.reg = E.regs.includes(d) ? d : E.regs.find(r => Acabados.estancia(V, r)) || 0; pint.zona = ''; pint.alcance = 'esta'; pint.grupo = ''; resaltar(); pintarPintura(); $('luz').scrollTop = 0; return;
  }
  if (!Acabados.tipo(c) || !Acabados.estancia(vol3d(), c.reg)) return nota('Aquí no se puede cambiar el acabado. Toca una pared, un suelo, un techo, una puerta, una ventana, un armario o un mueble.');
  const M = Acabados.marco(plan, c), [x, y] = M.mide(punto), q = Vista3D.estado.piezas.filter(p => p.i === i && p.zona).map(p => plan.acabados.zonas.find(z => z.id === p.zona)).filter(z => { const k = Acabados.marco(plan, vol3d().caras.find(w => (Acabados.tipo(w) === 'pared' ? w.due : Acabados.tipo(w)) === z.sup && Acabados.estancia(vol3d(), w.reg)?.id === z.est)).mide(punto); return k[0] >= z.x0 && k[0] <= z.x1 && k[1] >= z.y0 && k[1] <= z.y1; }).pop();
  pint.c = c; pint.zona = q?.id || ''; pint.alcance = 'esta'; pint.grupo = ''; pint.sitio = [x, y]; resaltar(); pintarPintura(); $('luz').scrollTop = 0;
}
const conCristal = el => Vista3D.estado.vol.vidrios.some(q => q.el === el) || Vista3D.estado.piezas.some(q => Formas.acristalado(q.forma) && vol3d().caras[q.i].el === el);
function partesDe(E, el) { // qué se puede cambiar en una puerta, una ventana, un armario o una mampara
  if (E.partes) return partesCocina(E);
  const tira = vol3d().tiradores.some(t => t.el === el), luna = conCristal(el) ? [['cristal', 'Cristal']] : []; if (E.tipo === 'mampara') return luna;
  return [...(E.cats[0] === 'puerta' ? [['todo', 'Hoja y marco'], ['puerta', 'Solo la hoja'], ['marco', 'Solo el marco']] : [['todo', E.cats[0] === 'armario' ? 'Frente' : 'Carpintería']]), ...(E.interior ? [['interior', 'Interior']] : []), ...(tira ? [['tirador', 'Tirador']] : []), ...luna];
}
const partes3d = () => { const { c, que } = pint, E = vol3d().elementos.get(c.el); if (E.partes) return { cats: [CAT_COCINA[que] || que], reg: pint.reg }; return { cats: que === 'interior' ? ['interior'] : que === 'tirador' ? [E.cats[0] === 'armario' ? 'asa' : 'tirador'] : que === 'cristal' ? [Acabados.clase(E)] : E.cats.length < 2 || que === 'todo' ? E.cats : [que], reg: pint.reg }; };
function actual3d() { if (pint.c.cat) return Acabados.base(plan, { ...pint.c, cat: partes3d().cats[0] }); const z = zonaDe(); return z ? z.f : Acabados.base(plan, pint.c, Acabados.estancia(vol3d(), pint.c.reg)); }
function resaltar() {
  if (pint.c.cat) { const V = vol3d(), o = partes3d(); if (['tirador', 'cristal'].includes(pint.que)) return Vista3D.marcarPiezas(q => Acabados.toca(V, pint.c, q, pint.alcance, o)); return Vista3D.marcar(q => Acabados.alcanza(V, pint.c, V.caras[q.i], pint.alcance, o)); }
  const V = vol3d(), { c, zona, alcance } = pint, t = Acabados.tipo(c), todas = alcance === 'esta' && t !== 'pared' ? 'estancia' : alcance, caras = new Set(Acabados.superficie(plan, V, c).caras);
  Vista3D.marcar(q => { const k = V.caras[q.i]; return zona && alcance === 'esta' ? q.zona === zona : !q.zona && q.f && Acabados.tipo(k) === t && (todas === 'esta' ? caras.has(q.i) : todas === 'estancia' ? k.reg === c.reg : !Acabados.estancia(V, k.reg)?.abierta && k.reg > 1); });
}
function cambiar3d(hacer) { const p = Geo.copia(plan); if (hacer(p) === false) return false; aplicar(p); hechos3d++; Vista3D.vestir(plan); Vista3D.marcar(); return true; }
const poner3d = (p, f) => Acabados.poner(p, vol3d(), pint.c, pint.zona, pint.alcance, f, pint.c.cat ? partes3d() : undefined);
function ponerAcabado(f) { cambiar3d(p => poner3d(p, f)); pintarPintura(); }
function pintarCristales(P, el) {
  const clase = Acabados.clase(el), s = Acabados.cristal(plan, pint.c.el, clase), ya = Cristales.de(s), pon = (id, c) => { cambiar3d(p => Acabados.ponerCristal(p, vol3d(), pint.c, pint.alcance, id + (c || ''), partes3d())); pintarPintura(); }; html('h3', 'Tipo de cristal', P); const R = html('div', '', P); R.id = 'cristales';
  for (const q of Cristales.LISTA) { const b = boton('', R, () => pon(q.id, ['lacado', 'tintado'].includes(q.id) ? '' : s.includes('#') && !['lacado', 'tintado'].includes(ya.id) ? ya.color : '')); b.dataset.cristal = q.id; b.setAttribute('aria-pressed', String(q.id === ya.id)); const k = document.createElement('canvas'); k.width = k.height = 72; k.getContext('2d').putImageData(new ImageData(Cristales.miniatura(q.id, 72), 72, 72), 0, 0); b.append(k, q.nombre); }
  html('h3', 'Tinte', P); const C = html('div', '', P); C.id = 'colores'; for (const [n, c] of Cristales.TINTES) { if (!c && ['lacado', 'tintado'].includes(ya.id)) continue; const b = boton(c ? '' : '✕', C, () => pon(ya.id, c)); if (c) b.style.background = c; b.title = n; b.dataset.color = c; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', String((ya.color || '') === c)); }
  const c = campo(P, 'Código HEX o RGB', ya.color || '', v => { const x = leerColor(v); x ? pon(ya.id, x) : nota('Escribe un código como #B8644A o 184, 100, 74.'); }); c.id = 'codigo-color'; html('p', { pasa: 'Deja pasar la luz y el sol.', difunde: 'Deja pasar la luz, pero la reparte: el sol no dibuja manchas en el suelo.', tapa: 'No deja pasar la luz.' }[ya.luz], P, 'ayuda');
}
function pintarPintura() {
  const P = $('luz'), alto = P.scrollTop, { c } = pint, el = c.cat && vol3d().elementos.get(c.el), e = Acabados.estancia(vol3d(), el ? pint.reg : c.reg), cocinero = !!el?.partes, t = cocinero ? 'mueble' : el?.cats[0] === 'armario' ? 'armario' : Acabados.tipo(c), z = zonaDe(), f = actual3d(), m = materialDe(plan, f.m); if (pint.zona && !z) { pint.zona = ''; }
  P.replaceChildren(); cerrar(P, cerrarLuz);
  const suelta = el && ['tirador', 'cristal'].includes(pint.que) ? pint.que : '', NE = el && (cocinero ? PARTES_COCINA[pint.que] : suelta === 'tirador' ? ['Tirador', 'Este tirador', 'Tiradores', t === 'armario' ? 'Todos los armarios' : 'Todas las puertas'] : suelta ? ['Cristal', { mampara: 'Esta mampara', luna: 'Esta puerta', cristal: el.tipo === 'ventana' ? 'Esta ventana' : 'Esta puerta' }[Acabados.clase(el)], 'Cristales', { mampara: 'Todas las mamparas', luna: 'Todas las puertas de paso', cristal: 'Todas las ventanas y puertas de aluminio o PVC' }[Acabados.clase(el)]] : pint.que === 'interior' ? ['Interior', 'Este armario', 'Interiores', 'Todos los armarios'] : t === 'armario' ? ['Armario', 'Este armario', 'Armarios', 'Todos los armarios'] : t === 'ventana' ? [el.tipo === 'ventana' ? 'Ventana' : 'Puerta', el.tipo === 'ventana' ? 'Esta ventana' : 'Esta puerta', 'Ventanas', 'Todas las ventanas y puertas de aluminio o PVC'] : pint.que === 'marco' ? ['Marco', 'Este marco', 'Marcos', 'Todos los marcos'] : ['Puerta', 'Esta puerta', 'Puertas', 'Todas las puertas']);
  html('h2', el ? NE[0] + (e ? ' · ' + e.nombre : '') : (z ? 'Zona de ' + { pared: 'pared', suelo: 'suelo', techo: 'techo' }[t] : { pared: 'Pared', suelo: 'Suelo', techo: 'Techo' }[t]) + ' · ' + e.nombre, P);
  const partes = el ? partesDe(el, c.el) : []; if (partes.length > 1) { const l = html('label', 'Qué cambiar', P, 'campo'), s = document.createElement('select'); s.id = 'pinta-parte'; for (const [v, n] of partes) s.append(new Option(n, v, false, v === pint.que)); s.onchange = () => { pint.que = s.value; pint.grupo = pint.busca = ''; resaltar(); pintarPintura(); }; l.append(s); }
  const A = html('label', 'Aplicar a', P, 'campo'), s = document.createElement('select'); s.id = 'pinta-alcance'; const ops = el ? [['esta', NE[1]], ...(c.lado && suelta !== 'cristal' ? [['cara', 'Solo el lado que has tocado']] : []), ...(e ? [['estancia', NE[2] + ' de ' + e.nombre]] : []), ['casa', NE[3]]] : [...(z ? [['esta', 'Solo esta zona']] : t === 'pared' ? [['esta', 'Esta pared']] : []), ['estancia', t === 'pared' ? 'Paredes de la estancia' : t === 'suelo' ? 'Suelo de la estancia' : 'Techo de la estancia'], ...(e.abierta ? [] : [['casa', 'Toda la vivienda']])]; if (!ops.some(o => o[0] === pint.alcance)) pint.alcance = ops[0][0]; for (const [v, n] of ops) s.append(new Option(n, v, false, v === pint.alcance)); s.onchange = () => { pint.alcance = s.value; resaltar(); }; A.append(s);
  if (suelta === 'cristal') { pintarCristales(P, el); return piePintura(P, alto); }
  if (suelta === 'tirador') {
    html('h3', 'Modelo', P); const R = html('div', '', P), de = vol3d().tiradores.find(q => q.el === c.el && !q.geo && (!c.lado || !q.lado || q.lado === c.lado)), ya = Acabados.tirador(plan, de), col = leerColor(f.c || '#b9b9b6').match(/\w\w/g).map(x => parseInt(x, 16)); R.id = 'modelos';
    for (const [id, n] of t === 'armario' || cocinero ? Tiradores.ARMARIO : Tiradores.PUERTA) { const b = boton('', R, () => { cambiar3d(p => Acabados.ponerTirador(p, vol3d(), pint.c, pint.alcance, id, partes3d())); pintarPintura(); }); b.dataset.tirador = id; b.setAttribute('aria-pressed', String(id === ya)); const k = document.createElement('canvas'); k.width = k.height = 144; Tiradores.pinta(k.getContext('2d'), id, 144, col); b.append(k, n); if (id === ya) setTimeout(() => { R.scrollLeft = b.offsetLeft - R.offsetLeft - 80; }); }
    html('h3', 'Metal', P); const C = html('div', '', P); C.id = 'metales'; for (const [n, m, x] of Tiradores.METALES) { const b = boton('', C, () => ponerAcabado({ m, c: x })); b.dataset.metal = n; b.setAttribute('aria-pressed', String(f.m === m && f.c === x)); const k = html('span', '', b); k.style.background = m === 'cromado' ? `linear-gradient(135deg,${x},#fff 42%,${x} 55%,#0003),${x}` : m === 'metalizado' ? `linear-gradient(135deg,#fff8,transparent 60%),${x}` : x; b.append(n); }
    html('h3', 'Otros acabados', P);
  }
  if (cocinero && !suelta) { const g = html('div', '', P, 'fila'); if (Vista3D.seAbre(c.el)) boton('Abrir o cerrar', g, () => Vista3D.abrirPuertas(c.el)); boton('Cambiar el mueble', g, () => { const id = c.el; cerrarLuz(); disenarMueble(id); }); }
  if (t === 'armario' && !suelta) { const g = html('div', '', P, 'fila'); if (Vista3D.seAbre(c.el)) boton('Abrir o cerrar puertas', g, () => Vista3D.abrirPuertas(c.el)); boton(el.interior ? 'Cambiar el interior' : 'Diseñar el interior', g, () => { const id = c.el; cerrarLuz(); disenarInterior(id); }); }
  if (t === 'armario' && !suelta) boton('Cambiar hojas o poner correderas', P, async () => { await ver3d(false); editar(true); elegido = c.el; refrescar(); });
  if (el && !suelta && vol3d().caras.some(k => k.el === c.el && k.frente) && (cocinero ? pint.que === 'mueble' : !['marco', 'interior'].includes(pint.que))) { // modelo de la hoja, aparte de su color
    html('h3', 'Modelo', P); const R = html('div', '', P), k0 = vol3d().caras.find(k => k.el === c.el && k.frente), tumbada = Math.abs(k0.U[1]) > .5, w = tumbada ? k0.h : k0.w, h = tumbada ? k0.w : k0.h, ya = Acabados.forma(plan, { ...c, cat: el.cats[0] }) || 'lisa'; R.id = 'modelos';
    for (const [id, n] of Formas.LISTA) { if ((t === 'armario' || cocinero) && Formas.acristalado(id)) continue;
      const b = boton('', R, () => { cambiar3d(p => Acabados.ponerForma(p, vol3d(), { ...pint.c, cat: el.cats[0] }, pint.alcance, id, { reg: pint.reg })); pintarPintura(); }); b.dataset.modelo = id; b.setAttribute('aria-pressed', String(id === ya)); const S = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); S.setAttribute('viewBox', `-.02 -.02 ${w + .04} ${h + .04}`); S.setAttribute('aria-hidden', 'true');
      for (const q of Formas.caras(id, w, h) || [{ p: [[0, 0], [w, 0], [w, h], [0, h]], n: [0, 0, 1], sombra: 1 }]) { if (q.n[2] < .01 && !q.p.every(a => a[0] > .001 && a[0] < w - .001)) continue; const g = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'), t = Math.round(222 * [].concat(q.sombra).reduce((a, x, _, l) => a + x / l.length, 0) * Math.max(.5, Math.min(1.14, 1 + .55 * (q.n[1] * .8 - q.n[0] * .5)))); if (q.p.every(a => a[2] < .006) && Formas.acristalado(id) && q.n[2] < .01) continue; g.setAttribute('points', q.p.map(a => a[0].toFixed(4) + ',' + (h - a[1]).toFixed(4)).join(' ')); g.setAttribute('fill', `rgb(${t},${t},${t - 4})`); S.append(g); } for (const q of Formas.huecos(id, w, h)) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); for (const [k, v] of Object.entries({ x: q.x0 - .01, y: h - q.y1 - .01, width: q.x1 - q.x0 + .02, height: q.y1 - q.y0 + .02, fill: '#a9cbd8' })) g.setAttribute(k, v); S.append(g); } b.append(S, n);
    }
    html('h3', 'Acabado', P);
  }
  const esta = q => cocinero ? (PARA_COCINA[pint.que] || /c/).test(q.para) && q.id !== 'pintura' && !(PARA_COCINA[pint.que] === undefined && !['lacado', 'metal', 'cuarzo', 'laminado', 'porcelanico'].includes(q.grupo)) : el ? /[cp]/.test(q.para) && q.id !== 'pintura' : q.para.includes(t[0]), enUso = new Set([...Object.values(plan.acabados?.base || {}), ...(plan.acabados?.zonas || []).map(x => x.f)].map(x => x.m)), mios = (plan.materiales || []).map(q => ({ ...q, grupo: 'mios' })), lista = k => k === 'mios' ? mios : k === 'usados' ? [...MATERIALES.filter(q => esta(q) && q.id !== 'pintura' && enUso.has(q.id)), ...mios.filter(q => enUso.has(q.id))] : MATERIALES.filter(q => esta(q) && q.grupo === k);
  const gs = Object.keys(GRUPOS).filter(k => k === 'mios' || lista(k).length), g = gs.includes(pint.grupo) ? pint.grupo : mios.some(q => q.id === f.m) ? 'mios' : gs.includes(m.grupo) ? m.grupo : gs[0], F = html('div', '', P); F.id = 'familias';
  for (const k of gs) { const b = boton(GRUPOS[k], F, () => { pint.grupo = k; pint.busca = ''; pintarPintura(); }); b.dataset.grupo = k; b.setAttribute('aria-pressed', String(k === g && !pint.busca)); if (k === g) setTimeout(() => { F.scrollLeft = b.offsetLeft - F.offsetLeft - 60; }); }
  const B = document.createElement('input'); B.type = 'search'; B.id = 'buscar-material'; B.placeholder = 'Buscar material…'; B.setAttribute('aria-label', 'Buscar material'); B.value = pint.busca || ''; P.append(B); const G = html('div', '', P); G.id = 'muestras';
  const llano = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), pon = q => { const b = boton('', G, () => ponerAcabado({ m: q.id, ...(q.tinte && f.c && m.tinte && m.id !== 'pintura' ? { c: f.c } : {}), ...(f.g ? { g: 1 } : {}) })); b.dataset.material = q.id; b.setAttribute('aria-pressed', String(q.id === f.m)); const i = document.createElement('img'); i.alt = ''; i.loading = 'lazy'; i.src = q.img || Vista3D.materiales?.[q.id + '-mini'] || 'lib/materiales/' + q.id + '-mini.webp'; b.append(i, q.nombre); };
  const muestra = () => { G.replaceChildren(); const w = llano(pint.busca || '').split(/\s+/).filter(Boolean), l = w.length ? [...mios, ...MATERIALES.filter(q => esta(q) && q.id !== 'pintura')].filter(q => { const n = llano(q.nombre + ' ' + GRUPOS[q.grupo]); return w.every(x => n.includes(x)); }).slice(0, 120) : g === 'pintura' ? [] : lista(g); l.forEach(pon); G.hidden = !l.length; vacio.hidden = !!l.length || !w.length && g !== 'mios'; vacio.textContent = w.length ? 'No hay ninguno con ese nombre.' : 'Haz una foto a un suelo, un azulejo o un papel y úsala aquí.'; }, vacio = html('p', '', P, 'ayuda'); B.oninput = () => { pint.busca = B.value; muestra(); }; muestra();
  if (g === 'mios' && !pint.busca) { const q = html('div', '', P, 'fila'); boton('Crear desde una foto', q, () => $('foto-entrada').click(), 'principal').id = 'nuevo-material'; if (mios.some(x => x.id === f.m)) boton('Quitar este material', q, quitarMaterial, 'peligro').id = 'quitar-material'; }
  const tinte = g === 'pintura' ? MATERIALES[0] : m.grupo === g && m.tinte ? m : g === 'lacado' ? materialDe(plan, 'lacado') : null;
  if (tinte) {
    html('h3', 'Color', P); const da = x => ponerAcabado({ ...(tinte.id === f.m ? f : {}), m: tinte.id, c: x }), muestraColor = (C, n, x) => { const b = boton('', C, () => da(x)); b.style.background = x; b.title = n; b.dataset.color = x; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', String(f.m === tinte.id && f.c === x)); };
    const C = html('div', '', P); C.id = 'colores'; for (const [n, x] of COLORES) muestraColor(C, n, x);
    boton(pint.carta === undefined ? 'Abrir la carta de ' + CARTA().length * 72 + ' colores' : 'Cerrar la carta', html('div', '', P, 'fila'), () => { pint.carta = pint.carta === undefined ? 0 : undefined; pintarPintura(); }).id = 'abrir-carta';
    if (pint.carta !== undefined) { const T = html('div', '', P); T.id = 'tonos'; CARTA().forEach((q, i) => { const b = boton('', T, () => { pint.carta = i; pintarPintura(); }); b.style.background = q.colores[39]; b.setAttribute('aria-label', q.nombre); b.title = q.nombre; b.setAttribute('aria-pressed', String(i === pint.carta)); }); const q = CARTA()[pint.carta]; html('p', q.nombre, P, 'ayuda'); const K = html('div', '', P); K.id = 'carta'; q.colores.forEach((x, i) => muestraColor(K, q.nombre + ' ' + (i + 1) + ' (' + x + ')', x)); }
    const l = html('label', 'Otro color', P, 'campo'), i = document.createElement('input'); i.type = 'color'; i.id = 'otro-color'; i.value = f.c || '#f1efea'; i.onchange = () => da(i.value); l.append(i);
    const c = campo(P, 'Código HEX o RGB', f.c || '', v => { const x = leerColor(v); x ? da(x) : nota('Escribe un código como #B8644A o 184, 100, 74.'); }); c.id = 'codigo-color'; html('p', 'Si tienes una referencia Pantone, RAL o de un fabricante, copia aquí el código HEX o RGB que publica para ese color.', P, 'ayuda');
  }
  if (f.m !== 'pintura' && g !== 'pintura' && !m.liso) {
    const l = html('label', '', P, 'campo casilla'), i = document.createElement('input'); i.type = 'checkbox'; i.id = 'girar-material'; i.checked = !!f.g; i.onchange = () => { const n = clonar(f); i.checked ? n.g = 1 : delete n.g; ponerAcabado(n); }; l.append(i, 'Girar el dibujo 90°');
    const a = [].concat(m.mide)[0], c = campo(P, 'Ancho del dibujo', Math.round(a * (f.e || 1) * 1000) / 10, v => { const e = Math.round(v / 100 / a * 1000) / 1000; if (e < .1 || e > 10) { nota('Ese tamaño no es posible para este material.'); return pintarPintura(); } const n = clonar(f); if (Math.abs(e - 1) < .002) delete n.e; else n.e = e; ponerAcabado(n); }, 'cm'); c.id = 'tamano-material'; html('p', 'Es lo que mide la imagen entera antes de repetirse.', P, 'ayuda');
  }
  if (!el) html('h3', z ? 'Medidas de la zona' : 'Varios acabados', P);
  if (el) { /* las puertas y los armarios no se dividen en zonas */ } else if (z) {
    const k = Acabados.superficie(plan, vol3d(), pint.c), pared = t === 'pared', pon = (q, v) => { cambiar3d(p => { const w = p.acabados.zonas.find(x => x.id === z.id); q(w, v); if (w.x1 - w.x0 < .01 || w.y1 - w.y0 < .01) return false; }); pintarPintura(); }, r = v => Math.round(v * 1000) / 1000, bx = pared ? r(k.x0) : k.x0, by = k.y0;
    campo(P, pared ? 'Desde la izquierda' : 'Desde la izquierda del plano', r(z.x0 - bx), v => pon((w, v) => { const a = w.x1 - w.x0; w.x0 = r(bx + v); w.x1 = r(w.x0 + a); }, v), 'm'); campo(P, 'Ancho', r(z.x1 - z.x0), v => pon((w, v) => { w.x1 = r(w.x0 + v); }, v), 'm');
    campo(P, pared ? 'Desde el suelo' : 'Desde arriba del plano', r(z.y0 - by), v => pon((w, v) => { const a = w.y1 - w.y0; w.y0 = r(by + v); w.y1 = r(w.y0 + a); }, v), 'm'); campo(P, pared ? 'Alto' : 'Largo', r(z.y1 - z.y0), v => pon((w, v) => { w.y1 = r(w.y0 + v); }, v), 'm');
    boton('Quitar esta zona', html('div', '', P, 'fila'), () => { cambiar3d(p => { p.acabados.zonas = p.acabados.zonas.filter(x => x.id !== z.id); }); pint.zona = ''; pintarPintura(); nota('Zona quitada. Puedes deshacerlo.'); }, 'peligro').id = 'quitar-zona';
  } else {
    html('p', 'Divide la superficie en zonas y da a cada una su acabado.', P, 'ayuda'); const q = html('div', '', P, 'fila'); boton('Dibujar zona', q, () => { pint.esquina = null; Vista3D.marcar(); P.replaceChildren(); html('h2', 'Zona nueva', P); const a = html('p', 'Toca una esquina de la zona y luego la opuesta. Cerca de un borde, se ajusta sola.', P, 'ayuda'); a.id = 'pinta-pide'; boton('Cancelar', html('div', '', P, 'fila'), () => { pint.esquina = undefined; resaltar(); pintarPintura(); }); }).id = 'dibujar-zona';
    if (t === 'pared') boton('Zócalo de 1 m', q, () => { const k = Acabados.superficie(plan, vol3d(), c); zonaNueva({ x0: k.x0, x1: k.x1, y0: k.y0, y1: k.y0 + 1 }); }).id = 'zocalo'; else boton('Partir en dos', q, () => { const k = Acabados.superficie(plan, vol3d(), c), a = k.x1 - k.x0 >= k.y1 - k.y0; zonaNueva({ x0: k.x0, x1: a ? (k.x0 + k.x1) / 2 : k.x1, y0: k.y0, y1: a ? k.y1 : (k.y0 + k.y1) / 2 }); }).id = 'partir';
  }
  piePintura(P, alto);
}
function piePintura(P, alto) {
  if (Vista3D.estado.calculada) html('p', 'La luz calculada sigue valiendo, pero sus reflejos de color son de antes. Al terminar, vuelve a calcularla en «Luz».', P, 'aviso');
  const u = boton('Deshacer', html('div', '', P, 'fila'), () => { if (!hechos3d) return; const x = exterior(); hechos3d--; deshacer(); plan.exterior = x; guardar(); Vista3D.vestir(plan); Vista3D.marcar(); pintarPintura(); }); u.id = 'deshacer3d'; u.disabled = !hechos3d; P.scrollTop = alto;
}
let cartaHecha = null;
function CARTA() { // colores ordenados por tono; en cada uno, 12 claridades por 6 intensidades
  if (cartaHecha) return cartaHecha; const rgb = (L, C, h) => { const a = C * Math.cos(h), b = C * Math.sin(h), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; }, cabe = c => c.every(v => v > -.0005 && v < 1.0005), hex = c => '#' + c.map(v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))).toString(16).padStart(2, '0')).join('');
  const N = ['Rosas', 'Rojos rosados', 'Rojos', 'Tejas', 'Naranjas', 'Tostados', 'Ocres', 'Amarillos', 'Amarillos verdosos', 'Olivas', 'Verdes lima', 'Verdes', 'Verdes esmeralda', 'Verdes mar', 'Turquesas', 'Petróleos', 'Cianes', 'Azules cielo', 'Azules', 'Azules intensos', 'Añiles', 'Violetas', 'Morados', 'Magentas'];
  const serie = (nombre, tonos) => { const colores = []; for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) colores.push(tonos(.97 - j * .068, i)); return { nombre, colores }; };
  cartaHecha = [serie('Blancos, grises y neutros', (L, i) => hex(rgb(L, [0, .006, .014, .02, .012, .012][i], [0, 80, 80, 65, 250, 150][i] * Math.PI / 180))), ...N.map((n, k) => { const h = (k * 15 + 2) * Math.PI / 180; return serie(n, (L, i) => { let a = 0, b = .4; for (let q = 0; q < 14; q++) { const m = (a + b) / 2; cabe(rgb(L, m, h)) ? a = m : b = m; } return hex(rgb(L, a * [.12, .26, .42, .6, .8, .99][i], h)); }); })]; return cartaHecha;
}
function leerColor(v) { const h = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(v.trim()); if (h) return '#' + (h[1].length === 3 ? [...h[1]].map(x => x + x).join('') : h[1]).toLowerCase(); const n = v.replace(/rgb|[()]/gi, ' ').trim().split(/[\s,;]+/).map(Number); return n.length === 3 && n.every(x => Number.isInteger(x) && x >= 0 && x <= 255) ? '#' + n.map(x => x.toString(16).padStart(2, '0')).join('') : null; }
async function crearMaterial(archivo) { const t = turno3d, r = await FotoMaterial.pedir(archivo, { boton, campo, html, nota }); if (!r || t !== turno3d || !pint?.c) return; const id = 'mio' + (1 + Math.max(0, ...(plan.materiales || []).map(q => +q.id.slice(3)), ...[...atras, ...adelante].flatMap(p => p.materiales || []).map(q => +q.id.slice(3)))); cambiar3d(p => { p.materiales = [...(p.materiales || []), { id, ...r }]; return poner3d(p, { m: id }); }); pint.grupo = 'mios'; pintarPintura(); nota('Material creado. Se guarda en este proyecto.'); }
async function quitarMaterial() { const id = actual3d().m, q = plan.materiales?.find(x => x.id === id); if (!q || await preguntar('¿Quitar «' + q.nombre + '» de este proyecto?\nDonde esté puesto volverá el acabado inicial. Puedes deshacerlo.', [['no', 'Cancelar'], ['si', 'Quitar']]) !== 'si' || !pint?.c) return; cambiar3d(p => { p.materiales = p.materiales.filter(x => x.id !== id); for (const k in p.acabados.base) if (p.acabados.base[k].m === id) delete p.acabados.base[k]; p.acabados.zonas = p.acabados.zonas.filter(x => x.f.m !== id); }); pint.grupo = 'mios'; pintarPintura(); }
$('foto-entrada').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) crearMaterial(f); };
function zonaNueva(r) { const f = Acabados.tipo(pint.c) === 'suelo' ? { m: actual3d().m === 'gres_60' ? 'laminate_floor_02' : 'gres_60' } : { m: 'pintura', c: actual3d().c === '#a9b59d' ? '#dccbb0' : '#a9b59d' }; let id; if (!cambiar3d(p => { id = Acabados.nuevaZona(p, vol3d(), pint.c, r, f); })) return; pint.zona = id; pint.alcance = 'esta'; pint.grupo = ''; pintarPintura(); $('luz').scrollTop = 0; nota('Zona creada. Elige ahora su acabado.'); }
function marcarEsquina(c, punto) {
  const V = vol3d(), k = Acabados.superficie(plan, V, pint.c); if (!k.caras.includes(V.caras.indexOf(c))) return nota('Toca dentro de la misma superficie.');
  const cerca = (v, l) => l.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, 1e9), zs = (plan.acabados?.zonas || []).filter(z => z.est === Acabados.estancia(V, c.reg).id && z.sup === (Acabados.tipo(c) === 'pared' ? pint.c.due : Acabados.tipo(c))), ajusta = (v, l) => { const b = cerca(v, l); return Math.abs(b - v) < .15 ? b : Math.round(v * 100) / 100; }, [a, b] = k.M.mide(punto), x = ajusta(a, [k.x0, k.x1, ...zs.flatMap(z => [z.x0, z.x1])]), y = ajusta(b, [k.y0, k.y1, ...zs.flatMap(z => [z.y0, z.y1])]);
  if (!pint.esquina) { pint.esquina = [x, y]; Vista3D.marcar(null, k.M.punto(x, y)); $('pinta-pide').textContent = 'Ahora toca la esquina opuesta.'; return; }
  const [p, q] = pint.esquina; if (Math.abs(p - x) < .05 || Math.abs(q - y) < .05) return nota('La zona es demasiado estrecha. Toca la esquina opuesta, en diagonal.'); pint.esquina = undefined; zonaNueva({ x0: Math.min(p, x), x1: Math.max(p, x), y0: Math.min(q, y), y1: Math.max(q, y) });
}
const duracion = s => s < 90 ? Math.max(1, Math.round(s)) + ' s' : Math.round(s / 60) + ' min';
async function calcularLuz() {
  const P = $('luz'), t = turno3d, [, pasadas, lado] = CALIDADES[calidad3d]; P.querySelectorAll('input,select').forEach(x => { x.disabled = true; }); const f = P.querySelector('.fila'); f.replaceChildren(); P.querySelector('.aviso')?.remove(); P.querySelector('.cerrar').hidden = true; $('verExterior').disabled = $('verPintura').disabled = $('verObjetos').disabled = true;
  const b = document.createElement('progress'); b.max = 1; b.value = 0; b.setAttribute('aria-label', 'Avance del cálculo'); f.before(b); const d = html('p', 'Preparando…', P, 'ayuda'); d.id = 'luz-avance'; f.before(d); boton('Parar y quedarme con esto', f, () => Vista3D.parar()).id = 'parar';
  let fin = '', q = null, bloqueo = null; navigator.wakeLock?.request('screen').then(x => { bloqueo = x; if (fin) x.release(); }).catch(() => { /* la pantalla puede apagarse */ });
  try {
    await new Promise(ok => setTimeout(ok, 30));
    const bien = await Vista3D.calcular({ pasadas, lado }, x => { q = x; b.value = x.parte; d.textContent = (x.parte * 100).toFixed(x.parte < .1 ? 1 : 0) + ' %' + (x.s > 3 && x.parte > 0 ? '. Quedan unos ' + duracion(x.s / x.parte * (1 - x.parte)) : '') + '. Puedes seguir moviéndote.'; });
    fin = bien ? 'Luz calculada en ' + duracion(q.s) + ' con ' + q.nucleos + (q.nucleos === 1 ? ' núcleo' : ' núcleos') + ' (' + q.pasada + ' pasadas, imagen de ' + q.N + '). Si cambias el exterior o el plano, hay que calcularla otra vez.' : 'Se ha parado antes de tener un primer resultado.';
  } catch (e) { fin = 'No se ha podido calcular la luz. La vista normal sigue funcionando. (' + (e?.message || e) + ')'; console.warn(e); }
  bloqueo?.release().catch(() => {}); $('verExterior').disabled = $('verPintura').disabled = $('verObjetos').disabled = false; if (t === turno3d && en3d) pintarLuz(fin);
}
$('ver3d').onclick = () => ver3d(!en3d); $('lugar').onchange = e => { e.target.value ? Vista3D.irA(e.target.value) : Vista3D.fuera(); Vista3D.estado?.lona.focus(); };
$('mini').onpointerdown = $('mini').onpointermove = e => { if (e.type === 'pointermove' && !e.buttons) return; e.preventDefault(); const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('mini').getScreenCTM().inverse()); Vista3D.ponerse(p.x, p.y); };
{ const A = $('andar'), i = A.firstElementChild, mueve = e => { const b = A.getBoundingClientRect(), R = b.width / 2; let x = (e.clientX - b.left - R) / (R * .75), y = (e.clientY - b.top - R) / (R * .75); const k = Math.hypot(x, y); if (k > 1) { x /= k; y /= k; } if (k < .12) x = y = 0; i.style.transform = 'translate(' + x * R * .6 + 'px,' + y * R * .6 + 'px)'; Vista3D.mover(x, y); }, suelta = () => { i.style.transform = ''; Vista3D.mover(0, 0); };
  A.onpointerdown = e => { e.preventDefault(); A.setPointerCapture(e.pointerId); mueve(e); }; A.onpointermove = e => { if (A.hasPointerCapture(e.pointerId)) mueve(e); }; A.onlostpointercapture = suelta; }
$('techo3d').onclick = e => { const si = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(si)); Vista3D.ajustar({ techo: si }); };
for (const [b, pinta] of [['verLuz', () => pintarLuz()], ['verExterior', pintarExterior], ['verPintura', empezarPintura], ['verObjetos', empezarObjetos]]) $(b).onclick = () => { if (!Vista3D.estado || Vista3D.estado.calculando) return; if ($(b).getAttribute('aria-expanded') === 'true') cerrarLuz(); else { cerrarPaneles(); pinta(); } };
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
