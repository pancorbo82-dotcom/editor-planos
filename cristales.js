'use strict';
/* Tipos de cristal y sus tramas, generadas aquí. Sin interfaz.
   luz: pasa | difunde | tapa. rugoso: cuánto desenfoca lo de detrás. mide: metros que ocupa la trama. media: la trama va una sola vez, de abajo arriba. */
const Cristales = (() => {
  const LISTA = [
    { id: 'claro', nombre: 'Transparente', luz: 'pasa', rugoso: 0 }, { id: 'mate', nombre: 'Mate al ácido', luz: 'difunde', rugoso: .62, blanco: .13 }, { id: 'satinado', nombre: 'Satinado suave', luz: 'difunde', rugoso: .36, blanco: .06 }, { id: 'opal', nombre: 'Opal blanco', luz: 'difunde', rugoso: 1, blanco: .3 }, { id: 'lacado', nombre: 'Opaco lacado', luz: 'tapa', color: '#f2f2ef' }, { id: 'tintado', nombre: 'Tintado', luz: 'pasa', rugoso: 0, color: '#8b9296' },
    { id: 'acanalado', nombre: 'Acanalado', luz: 'difunde', rugoso: .12, mide: .12, trama: 1 }, { id: 'canal', nombre: 'Canal ancho', luz: 'difunde', rugoso: .1, mide: .2, trama: 1 }, { id: 'catedral', nombre: 'Martillado', luz: 'difunde', rugoso: .14, mide: .3, trama: 1 }, { id: 'gotas', nombre: 'Gotas', luz: 'pasa', rugoso: .03, mide: .25, trama: 1 }, { id: 'tela', nombre: 'Trama de tela', luz: 'difunde', rugoso: .45, mide: .04, trama: 1 }, { id: 'armado', nombre: 'Armado con malla', luz: 'pasa', rugoso: .2, mide: .1, trama: 1 },
    { id: 'rayas', nombre: 'Rayas mates', luz: 'pasa', rugoso: 1, mide: .12, trama: 1 }, { id: 'cuadros', nombre: 'Cuadros mates', luz: 'pasa', rugoso: 1, mide: .12, trama: 1 }, { id: 'puntos', nombre: 'Puntos mates', luz: 'pasa', rugoso: 1, mide: .08, trama: 1 }, { id: 'geo', nombre: 'Geométrico', luz: 'pasa', rugoso: 1, mide: .3, trama: 1 }, { id: 'hojas', nombre: 'Hojas', luz: 'pasa', rugoso: 1, mide: .45, trama: 1 }, { id: 'medio', nombre: 'Mate hasta media altura', luz: 'pasa', rugoso: 1, media: 1, trama: 1 }, { id: 'degradado', nombre: 'Degradado', luz: 'pasa', rugoso: 1, media: 1, trama: 1 }];
  const TINTES = [['Sin color', ''], ['Gris', '#8b9296'], ['Grafito', '#4b5054'], ['Bronce', '#a1835f'], ['Verde', '#9dbba6'], ['Azul', '#8fb0c6'], ['Ámbar', '#dcae62'], ['Rosa', '#dbaaa4'], ['Negro', '#26282a'], ['Blanco', '#f2f2ef']];
  const de = s => { const [id, c] = String(s || 'claro').split('#'), t = LISTA.find(q => q.id === id) || LISTA[0]; return { ...t, color: c ? '#' + c : t.color || '' }; };
  const fr = x => x - Math.floor(x), suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, azar = (i, j) => { let t = Math.imul(i + 31, 0x9E3779B1) ^ Math.imul(j + 17, 0x85EBCA77); t ^= t >>> 15; t = Math.imul(t, 0xC2B2AE35); return ((t ^ t >>> 13) >>> 0) / 4294967296; };
  const HOJAS = Array.from({ length: 15 }, (_, i) => [azar(i, 1), azar(i, 2), azar(i, 3) * 6.283, .1 + azar(i, 4) * .07]);
  /* En cada punto (0 a 1): [mate 0-1, altura, oscuro 0-1] */
  function trama(id, u, v) {
    switch (id) {
      case 'acanalado': return [.12, Math.abs(Math.sin(u * 8 * Math.PI)) * .5, 0];
      case 'canal': return [.1, Math.abs(Math.sin(u * 4 * Math.PI)) * .9, 0];
      case 'catedral': case 'gotas': { const n = id === 'gotas' ? 7 : 11; let d = 9, e = 9; const x = u * n, y = v * n; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = Math.floor(x) + i, b = Math.floor(y) + j, k = (a + n) % n, m = (b + n) % n, q = Math.hypot(a + azar(k, m) - x, b + azar(m + 40, k) - y); if (q < d) { e = d; d = q; } else if (q < e) e = q; } return id === 'gotas' ? [.03, d < .36 ? Math.sqrt(1 - (d / .36) ** 2) * .5 : 0, 0] : [.14, (d * d) * .9, 0]; }
      case 'tela': { const a = Math.sin(u * 8 * Math.PI), b = Math.sin(v * 8 * Math.PI); return [.45, (a * b > 0 ? Math.abs(a) : Math.abs(b)) * .35, 0]; }
      case 'armado': { const a = Math.min(fr(u * 5), 1 - fr(u * 5)), b = Math.min(fr(v * 5), 1 - fr(v * 5)), m = Math.min(a, b); return [.2, 0, 1 - suave(.03, .055, m)]; }
      case 'rayas': return [fr(v * 4) < .72 ? .62 : 0, 0, 0];
      case 'cuadros': return [fr(u * 2) > .08 && fr(v * 2) > .08 ? .62 : 0, 0, 0];
      case 'puntos': { const f = [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]].some(([a, b]) => Math.hypot(fr(u * 4) - a, fr(v * 4) - b) < .25); return [f ? .62 : 0, 0, 0]; }
      case 'geo': { const x = fr(u * 2), y = fr(v * 2), a = Math.abs(x - y), b = Math.abs(x + y - 1), l = Math.min(a, b, x, 1 - x, y, 1 - y) < .022; return [l ? 0 : (x > y) === (x + y > 1) ? .62 : .3, 0, 0]; }
      case 'hojas': { for (const [a, b, g, l] of HOJAS) { let x = u - a, y = v - b; x -= Math.round(x); y -= Math.round(y); const p = (x * Math.cos(g) + y * Math.sin(g)) / l, q = (-x * Math.sin(g) + y * Math.cos(g)) / l; if (Math.abs(p) < 1 && Math.abs(q) < .34 * (1 - p * p)) return [Math.abs(q) < .02 ? .5 : 0, 0, 0]; } return [.6, 0, 0]; }
      case 'medio': return [v < .58 ? .62 : 0, 0, 0];
      case 'degradado': return [.66 * (1 - suave(.2, .85, v)), 0, 0];
    } return [0, 0, 0];
  }
  /* Imágenes para el 3D: mate (rojo: lo que deja ver; verde: lo que desenfoca), relieve y dibujo oscuro. v crece hacia arriba. */
  function mapas(id, n = 256) {
    const h = new Float32Array(n * n), mate = new Uint8ClampedArray(n * n * 4), normal = new Uint8ClampedArray(n * n * 4), color = new Uint8ClampedArray(n * n * 4); let relieve = false, oscuro = false;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i; let m = 0, a = 0, k = 0; for (const [p, q] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) { const t = trama(id, (i + p) / n, 1 - (j + q) / n); m += t[0] / 4; a += t[1] / 4; k += t[2] / 4; } h[o] = a; if (a) relieve = true; if (k) oscuro = true; mate.set([(1 - Math.min(1, m * 1.3) * .17) * 255, m * 255, 0, 255], o * 4); const c = 255 - k * 205; color.set([c, c, c, 255], o * 4); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = (x, y) => h[((y + n) % n) * n + (x + n) % n], dx = (g(i + 1, j) - g(i - 1, j)) * n / 16, dy = (g(i, j + 1) - g(i, j - 1)) * n / 16, l = Math.hypot(dx, dy, 1); normal.set([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (j * n + i) * 4); }
    return { n, mate, normal: relieve ? normal : null, color: oscuro ? color : null };
  }
  /* Miniatura: un paisaje sencillo visto a través del cristal */
  function miniatura(s, n = 72) {
    const t = de(s), r = new Uint8ClampedArray(n * n * 4), c = t.color ? [1, 3, 5].map(i => parseInt(t.color.slice(i, i + 2), 16) / 255) : [1, 1, 1], M = t.media ? 1 : .32;
    const fondo = (x, y) => y > .62 + Math.sin(x * 9) * .05 ? [170, 205, 232] : Math.hypot(x - .3, y - .5) < .24 || Math.hypot(x - .8, y - .42) < .2 ? [64, 104, 62] : y > .3 ? [196, 176, 150] : [120, 128, 108];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + .5) / n, y = 1 - (j + .5) / n, e = t.mide || 1, f = (a, b) => t.trama ? trama(t.id, t.media ? a : a * M / e, t.media ? b : b * M / e) : [t.rugoso || 0, 0, 0], q = f(x, y); let p = [0, 0, 0]; if (t.luz === 'tapa') { const l = .9 + .1 * (x + y) / 2 + (Math.abs(x + y - 1.25) < .1 ? .08 : 0); p = c.map(v => v * 255 * l); } else {
        const d = .01, dx = (f(x + d, y)[1] - f(x - d, y)[1]) * .12, dy = (f(x, y + d)[1] - f(x, y - d)[1]) * .12, K = 14; for (let k = 0; k < K; k++) { const a = k * 2.4, l = q[0] * .34 * Math.sqrt(k / K), b = fondo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); for (let w = 0; w < 3; w++) p[w] += b[w] / K; } const bl = (t.blanco || 0) + q[0] * .22, br = 1 + (dx + dy) * 1.5; p = p.map((v, w) => (v * (1 - bl) + 244 * bl) * br * c[w] * (1 - q[2] * .8)); } r.set([...p, 255], (j * n + i) * 4); }
    return r;
  }
  return { LISTA, TINTES, de, trama, mapas, miniatura };
})();
if (typeof module !== 'undefined') module.exports = Cristales;
