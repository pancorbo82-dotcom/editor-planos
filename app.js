'use strict';
const $ = id => document.getElementById(id);
const svg = $('plano'), NS = 'http://www.w3.org/2000/svg', CLAVE = 'editor-planos:ultimo';
const TIPOS = { fachada: 'Fachada', separacion: 'Separación', tabique: 'Tabique', barandilla: 'Barandilla o cierre',
  puerta: 'Puerta', ventana: 'Ventana', paso: 'Paso sin puerta', frente: 'Frente de armario',
  pilar: 'Pilar', conducto: 'Conducto', chimenea: 'Chimenea', resalte: 'Resalte de muro' };
const CAPAS = [['cotas', 'Cotas del plano original', true], ['nombres', 'Estancias y superficies', true], ['huecos', 'Medidas de puertas y ventanas', true],
  ['muros', 'Longitud de muros', false], ['armarios', 'Armarios', true], ['chimenea', 'Chimenea', true], ['pilares', 'Pilares y conductos', true]];
const capas = Object.fromEntries(CAPAS.map(([k, , v]) => [k, v]));
let plan = null, vista = null, elegido = null;

const m = (v, aprox) => (aprox ? '≈ ' : '') + v.toFixed(2).replace('.', ',') + ' m';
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

/* ---------- geometría ---------- */
function eje(w) {
  const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L = Math.hypot(dx, dy), d = [dx / L, dy / L], n = [-d[1], d[0]], t = w.grosor;
  const [lo, hi] = w.crece > 0 ? [0, t] : w.crece < 0 ? [-t, 0] : [-t / 2, t / 2];
  return { L, d, n, lo, hi };
}
const mas = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
const punto = (u, v) => u[0] * v[0] + u[1] * v[1];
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
const pts = l => l.map(p => p.map(v => v.toFixed(3)).join(',')).join(' ');

/* ---------- lectura del archivo ---------- */
function validar(p) {
  const num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1000, par = v => Array.isArray(v) && v.length === 2 && v.every(num);
  const exige = (c, t) => { if (!c) throw new Error(t); };
  exige(p && p.formato === 'editor-planos', 'No es un archivo de esta aplicación.');
  exige(p.version === 1, 'El archivo es de otra versión de la aplicación.');
  for (const k of ['muros', 'huecos', 'bloques', 'estancias', 'cotas', 'suelos']) { if (p[k] === undefined) p[k] = []; exige(Array.isArray(p[k]) && p[k].length < 5000, 'Archivo dañado: ' + k + '.'); }
  exige(p.muros.length, 'El archivo no contiene muros.');
  const ids = new Set();
  for (const w of p.muros) { exige(par(w.a) && par(w.b) && num(w.grosor) && w.grosor > 0 && Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]) > 0 && ['fachada', 'separacion', 'tabique', 'barandilla'].includes(w.tipo), 'Archivo dañado: muro.'); ids.add(w.id); }
  for (const h of p.huecos) exige(ids.has(h.muro) && num(h.pos) && num(h.ancho) && h.ancho > 0 && ['puerta', 'ventana', 'paso', 'frente'].includes(h.tipo), 'Archivo dañado: hueco.');
  for (const b of p.bloques) exige([b.x, b.y, b.ancho, b.fondo].every(num) && ['pilar', 'conducto', 'chimenea', 'resalte'].includes(b.tipo), 'Archivo dañado: elemento.');
  for (const r of p.estancias) exige(Array.isArray(r.poligono) && r.poligono.length > 2 && r.poligono.every(par) && par(r.centro) && num(r.area) && (r.medidas === undefined || par(r.medidas)), 'Archivo dañado: estancia.');
  for (const s of p.suelos) exige(Array.isArray(s) && s.length > 2 && s.every(par), 'Archivo dañado: suelo.');
  for (const c of p.cotas) exige(par(c.a) && par(c.b), 'Archivo dañado: cota.');
  return p;
}
function cargar(texto, recordar) {
  let p;
  try { p = validar(JSON.parse(texto)); }
  catch (e) { alert('No se ha podido abrir. ' + (e instanceof SyntaxError ? 'El archivo no es válido.' : e.message)); return false; }
  plan = p; elegido = null;
  $('titulo').textContent = p.nombre || 'Plano sin nombre';
  $('vacio').hidden = true;
  if (recordar) try { localStorage.setItem(CLAVE, texto); } catch { /* sin espacio: solo se pierde el recuerdo */ }
  pintarInfo(); encajar(); return true;
}

/* ---------- dibujo ---------- */
const escala = () => svg.clientWidth / vista.w; // píxeles por metro
function dibujar() {
  if (!plan) return;
  svg.replaceChildren();
  svg.setAttribute('viewBox', [vista.x, vista.y, vista.w, vista.h].join(' '));
  const k = escala(), px = (min, metros) => Math.max(min / k, metros), cerca = k > 48;
  const muros = plan.muros.filter(w => capas.armarios || w.grupo !== 'armario'), porId = new Map(muros.map(w => [w.id, w]));
  const suelo = el('g', {}, svg), gm = el('g', {}, svg), gh = el('g', {}, svg), gb = el('g', {}, svg), gt = el('g', {}, svg);
  const clase = (c, id) => c + (id === elegido ? ' elegido' : '');
  for (const s of plan.suelos) el('polygon', { points: pts(s), class: 'suelo' }, suelo);
  for (const r of plan.estancias) el('polygon', { points: pts(r.poligono), class: 'suelo' }, suelo);
  const orden = { barandilla: 0, tabique: 1, separacion: 2, fachada: 3 };
  for (const w of [...muros].sort((a, b) => orden[a.tipo] - orden[b.tipo])) el('polygon', { points: pts(cuerpo(w, muros)), class: clase(w.tipo, w.id), 'data-id': w.id }, gm);
  const texto = (p, t, cl, tam, giro) => el('text', { x: p[0], y: p[1], class: cl, 'font-size': tam, ...(giro ? { transform: `rotate(${giro} ${p[0]} ${p[1]})` } : {}) }, gt, t);
  const vertical = d => Math.abs(d[1]) > Math.abs(d[0]) ? -90 : 0;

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
    if (capas.huecos && cerca && h.tipo !== 'frente') {
      const lado = h.tipo === 'puerta' ? -h.lado : (w.crece || 1) * (h.ancho < .5 ? -1 : 1); // huecos pequeños: rótulo dentro
      texto(mas(c, n, (lado > 0 ? hi : lo) + lado * px(8, .13)), (h.aprox ? '≈' : '') + h.ancho.toFixed(h.tipo === 'puerta' && (h.ancho * 1000) % 10 ? 3 : 2).replace('.', ','), 't-hueco', px(10, .15), vertical(d));
    }
  }
  for (const b of plan.bloques) {
    if (b.tipo === 'chimenea' ? !capas.chimenea : b.tipo !== 'resalte' && !capas.pilares) continue;
    el('rect', { x: b.x, y: b.y, width: b.ancho, height: b.fondo, class: clase(b.tipo, b.id), 'data-id': b.id }, gb);
  }
  if (capas.muros && cerca) for (const w of muros) {
    const { L, d, n, lo, hi } = eje(w);
    if (L * k > 36) texto(mas(mas(w.a, d, L / 2), n, (lo + hi) / 2), m(L, w.aprox).replace(' m', ''), 't-muro', px(10, .14), vertical(d));
  }
  if (capas.nombres) for (const r of plan.estancias) {
    const t = px(9.5, .2), [x, y] = r.centro, corto = k < 40 && r.corto || r.nombre;
    const filas = [[corto, 't-nombre', t], ['≈ ' + r.area.toFixed(1).replace('.', ',') + ' m²', 't-medida', t * .9]];
    if (cerca && r.medidas) filas.push(['≈ ' + r.medidas.map(v => v.toFixed(2).replace('.', ',')).join(' × '), 't-medida', t * .9]);
    filas.forEach(([s, cl, tam], i) => texto([x, y + (i - (filas.length - 1) / 2) * t * 1.15], s, cl, tam));
  }
  if (capas.cotas) for (const c of plan.cotas) {
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L = Math.hypot(dx, dy) || 1, n = [-dy / L, dx / L];
    el('line', { x1: c.a[0], y1: c.a[1], x2: c.b[0], y2: c.b[1], class: 'cota' }, gt);
    for (const p of [c.a, c.b]) { const u = mas(p, n, .12), v = mas(p, n, -.12); el('line', { x1: u[0], y1: u[1], x2: v[0], y2: v[1], class: 'cota' }, gt); }
    texto([(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2], String(c.texto), 't-cota', px(11, .24), vertical([dx, dy]));
  }
}

/* ---------- vista: zoom y desplazamiento ---------- */
function limites() {
  const xs = [], ys = [];
  for (const w of plan.muros) for (const p of [w.a, w.b]) { xs.push(p[0]); ys.push(p[1]); }
  for (const c of plan.cotas) for (const p of [c.a, c.b]) { xs.push(p[0]); ys.push(p[1]); }
  const M = .6, x = Math.min(...xs) - M, y = Math.min(...ys) - M;
  return { x, y, w: Math.max(...xs) + M - x, h: Math.max(...ys) + M - y };
}
function encajar() {
  const l = limites(), r = svg.clientWidth / svg.clientHeight, w = Math.max(l.w, l.h * r), h = w / r;
  vista = { x: l.x - (w - l.w) / 2, y: l.y - (h - l.h) / 2, w, h }; dibujar();
}
function acercar(f, cx = svg.clientWidth / 2, cy = svg.clientHeight / 2) {
  if (!plan) return;
  const w = Math.min(200, Math.max(1, vista.w / f)), r = w / vista.w, u = cx / svg.clientWidth, v = cy / svg.clientHeight;
  vista = { x: vista.x + vista.w * u * (1 - r), y: vista.y + vista.h * v * (1 - r), w, h: vista.h * r }; pedir();
}
let pendiente = false;
function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; dibujar(); }); } }
const dedos = new Map(); let movido = 0, objetivo = null;
const local = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
svg.addEventListener('pointerdown', e => {
  if (!plan) return;
  if (!dedos.size) { movido = 0; objetivo = e.target.closest('[data-id]')?.dataset.id ?? null; }
  dedos.set(e.pointerId, local(e)); svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove', e => {
  const antes = dedos.get(e.pointerId); if (!antes) return;
  const p = local(e), k = escala(), otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
  movido += Math.hypot(p[0] - antes[0], p[1] - antes[1]);
  const g = otro ? .5 : 1;
  vista.x -= (p[0] - antes[0]) * g / k; vista.y -= (p[1] - antes[1]) * g / k;
  dedos.set(e.pointerId, p);
  if (otro) {
    const f = Math.hypot(p[0] - otro[0], p[1] - otro[1]) / Math.max(1, Math.hypot(antes[0] - otro[0], antes[1] - otro[1]));
    acercar(f, (p[0] + otro[0]) / 2, (p[1] + otro[1]) / 2); movido += 10;
  }
  if (movido > 6) pedir();
});
function soltar(e) {
  if (!dedos.delete(e.pointerId) || dedos.size) return;
  if (e.type === 'pointerup' && movido <= 6) { elegido = objetivo; ficha(); dibujar(); }
}
svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
svg.addEventListener('wheel', e => { e.preventDefault(); acercar(Math.exp(-e.deltaY * .0015), ...local(e)); }, { passive: false });
new ResizeObserver(() => { if (plan && svg.clientWidth) { const cx = vista.x + vista.w / 2, cy = vista.y + vista.h / 2; vista.h = vista.w * svg.clientHeight / svg.clientWidth; vista.x = cx - vista.w / 2; vista.y = cy - vista.h / 2; dibujar(); } }).observe(svg);

/* ---------- paneles ---------- */
function lista(filas, padre) { const dl = html('dl', '', padre); for (const [a, b] of filas) { html('dt', a, dl); html('dd', b, dl); } }
function ficha() {
  const f = $('ficha'); f.replaceChildren(); f.hidden = true;
  const w = plan.muros.find(x => x.id === elegido), h = plan.huecos.find(x => x.id === elegido), b = plan.bloques.find(x => x.id === elegido);
  if (!w && !h && !b) return;
  f.hidden = false;
  html('h2', TIPOS[(w || h || b).tipo] + ((h || b)?.nombre && h?.tipo !== 'frente' ? ': ' + (h || b).nombre : ''), f);
  if (w) {
    const barandilla = w.tipo === 'barandilla';
    lista([['Longitud', m(eje(w).L, w.aprox)], ['Grosor provisional', Math.round(w.grosor * 100) + ' cm'], ...(barandilla ? [] : [['Altura', m(plan.alturaTecho || 2.5)], ['Función', String(w.carga || 'sin confirmar')]])], f);
    if (!barandilla) html('p', 'Antes de cualquier obra, un arquitecto debe confirmar si es de carga.', f, 'aviso');
  }
  if (h) lista([['Ancho', h.tipo === 'puerta' ? '≈ ' + (h.ancho * 100).toFixed(1).replace('.', ',') + ' cm' : m(h.ancho, h.aprox)], ['Alto', typeof h.alto === 'number' ? (h.alto * 100).toFixed(0) + ' cm (provisional)' : 'sin dato']], f);
  if (b) { lista([['Medidas', m(b.ancho, true).replace(' m', '') + ' × ' + m(b.fondo)]], f); if (b.tipo === 'pilar') html('p', 'Elemento estructural probable. Debe confirmarlo un arquitecto.', f, 'aviso'); }
}
function pintarInfo() {
  const i = $('info'); i.replaceChildren(); html('h2', 'Datos del plano', i);
  if (Array.isArray(plan.superficies)) lista(plan.superficies.map(([a, b]) => [String(a), b + ' m²']), i);
  if (Array.isArray(plan.notas) && plan.notas.length) { const u = html('ul', '', i); plan.notas.forEach(n => html('li', String(n), u)); }
}
html('h2', 'Qué se muestra', $('capas'));
for (const [k, nombre] of CAPAS) {
  const l = document.createElement('label'), c = document.createElement('input');
  c.type = 'checkbox'; c.checked = capas[k]; c.id = 'capa-' + k; c.onchange = () => { capas[k] = c.checked; dibujar(); };
  l.append(c, nombre); $('capas').append(l);
}
function alternar(boton, panel) {
  $(boton).onclick = () => {
    if (!plan) return;
    const abrir = $(panel).hidden;
    for (const [b, p] of [['verCapas', 'capas'], ['verInfo', 'info']]) { $(p).hidden = !(p === panel && abrir); $(b).setAttribute('aria-expanded', String(p === panel && abrir)); }
  };
}
alternar('verCapas', 'capas'); alternar('verInfo', 'info');
$('abrir').onclick = $('abrir2').onclick = () => $('archivo').click();
$('archivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) cargar(await f.text(), true); };
$('ejemplo').onclick = async () => { try { const r = await fetch('ejemplos/estudio.plano.json'); if (!r.ok) throw 0; cargar(await r.text(), false); } catch { alert('El ejemplo no está disponible.'); } };
$('mas').onclick = () => acercar(1.4); $('menos').onclick = () => acercar(1 / 1.4); $('ajustar').onclick = () => plan && encajar();

/* ---------- arranque ---------- */
const incluido = document.getElementById('plano-incluido');
if (incluido) cargar(incluido.textContent, false);
else { let t = null; try { t = localStorage.getItem(CLAVE); } catch { /* almacenamiento bloqueado */ } if (t) cargar(t, false); }
if (!incluido && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
