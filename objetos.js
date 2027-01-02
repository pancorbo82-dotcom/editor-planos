'use strict';
/* Objetos sueltos: electrodomésticos pequeños, menaje, comida y orden.
   Cada objeto es un fichero lib/objetos/ID.bin (malla, sombra propia y sombra sobre el apoyo) con sus imágenes ID-0.webp (color) e ID-0r.webp (rugosidad y metal).
   En el plano: objetos: [{ id, m, x, y, z, giro, c?, en?, tapa? }]. x e y son el centro; z, la altura del apoyo. Con «en» la posición es relativa al centro de ese mueble y se mueve con él; con «tapa» la altura sigue a la encimera. */
const Objetos = (() => {
  const GRUPOS = { aparatos: 'Electrodomésticos', cocinar: 'Para cocinar', vajilla: 'Vajilla', comida: 'Comida', orden: 'Limpieza y adorno' };
  const LISTA = [ // id, nombre, grupo, ancho, alto, fondo, color de serie si se puede cambiar
    /* lista */
    ['espresso', 'Cafetera exprés', 'aparatos', 0.28, 0.334, 0.38, '#c9ccce'],
    ['cafetera', 'Cafetera de goteo', 'aparatos', 0.227, 0.337, 0.323],
    ['hervidor', 'Hervidor', 'aparatos', 0.26, 0.228, 0.176, '#d6d2c8'],
    ['hervidor_antiguo', 'Hervidor antiguo', 'aparatos', 0.321, 0.304, 0.249],
    ['tostadora2', 'Tostadora de dos', 'aparatos', 0.168, 0.189, 0.294],
    ['tostadora4', 'Tostadora de cuatro', 'aparatos', 0.286, 0.186, 0.317],
    ['microondas', 'Microondas', 'aparatos', 0.48, 0.285, 0.397, '#d9dbdc'],
    ['microondas_antiguo', 'Microondas antiguo', 'aparatos', 0.537, 0.263, 0.373],
    ['batidora', 'Batidora de vaso', 'aparatos', 0.223, 0.417, 0.185, '#b3473c'],
    ['amasadora', 'Amasadora', 'aparatos', 0.23, 0.363, 0.352, '#8fb0a8'],
    ['freidora', 'Freidora de aire', 'aparatos', 0.274, 0.325, 0.363, '#1f2124'],
    ['olla_programable', 'Olla programable', 'aparatos', 0.311, 0.33, 0.292],
    ['espumador', 'Espumador de leche', 'aparatos', 0.141, 0.148, 0.158],
    ['exprimidor', 'Exprimidor', 'aparatos', 0.179, 0.218, 0.201, '#e9e6dd'],
    ['bascula', 'Báscula', 'aparatos', 0.17, 0.021, 0.22, '#eceae4'],
    ['cuchillos', 'Taco de cuchillos', 'cocinar', 0.112, 0.309, 0.352],
    ['bote_utensilios', 'Bote con utensilios', 'cocinar', 0.179, 0.373, 0.152, '#3b4a52'],
    ['bote_blanco', 'Bote de porcelana', 'cocinar', 0.147, 0.175, 0.148],
    ['tabla', 'Tabla de cortar', 'cocinar', 0.45, 0.041, 0.247],
    ['cuchara', 'Cuchara de madera', 'cocinar', 0.086, 0.025, 0.278],
    ['sarten', 'Sartén', 'cocinar', 0.356, 0.055, 0.204],
    ['sarten_laton', 'Sartén de latón', 'cocinar', 0.191, 0.052, 0.45],
    ['olla_laton', 'Olla de latón', 'cocinar', 0.302, 0.291, 0.302],
    ['cazuela_laton', 'Cazuela de latón', 'cocinar', 0.367, 0.108, 0.302],
    ['olla_esmaltada', 'Olla esmaltada', 'cocinar', 0.263, 0.178, 0.18],
    ['fuente_horno', 'Fuente de horno', 'cocinar', 0.368, 0.071, 0.223],
    ['molde', 'Molde de bizcocho', 'cocinar', 0.264, 0.099, 0.263],
    ['tarros', 'Tarros con tapa', 'cocinar', 0.318, 0.214, 0.098],
    ['taza', 'Taza', 'vajilla', 0.13, 0.115, 0.096],
    ['taza_verde', 'Taza verde', 'vajilla', 0.165, 0.095, 0.125],
    ['tetera', 'Tetera', 'vajilla', 0.187, 0.136, 0.184],
    ['tetera_flores', 'Tetera antigua', 'vajilla', 0.165, 0.164, 0.268],
    ['jarra', 'Jarra de porcelana', 'vajilla', 0.238, 0.278, 0.169],
    ['jarra_flores', 'Jarra con flores', 'vajilla', 0.275, 0.211, 0.168],
    ['lechera', 'Lechera de metal', 'vajilla', 0.196, 0.287, 0.195],
    ['plato', 'Plato con borde rojo', 'vajilla', 0.274, 0.033, 0.274],
    ['plato_cuadrado', 'Plato cuadrado', 'vajilla', 0.271, 0.039, 0.273],
    ['bandeja', 'Bandeja blanca', 'vajilla', 0.169, 0.035, 0.315],
    ['tazon', 'Tazón blanco', 'vajilla', 0.17, 0.071, 0.166],
    ['tazon_dibujo', 'Tazón con dibujo', 'vajilla', 0.16, 0.075, 0.159],
    ['tazon_amarillo', 'Tazón amarillo', 'vajilla', 0.114, 0.062, 0.115],
    ['cuenco_pie', 'Cuenco grande con pie', 'vajilla', 0.322, 0.146, 0.324],
    ['ensaladera', 'Ensaladera', 'vajilla', 0.208, 0.069, 0.209],
    ['cuenco_madera', 'Cuenco de madera', 'vajilla', 0.313, 0.093, 0.309],
    ['cuencos', 'Cuencos apilados', 'vajilla', 0.259, 0.118, 0.259],
    ['copas', 'Copas de vino', 'vajilla', 0.168, 0.21, 0.098],
    ['vasos', 'Vasos', 'vajilla', 0.166, 0.11, 0.146],
    ['mantequillera', 'Mantequillera', 'vajilla', 0.115, 0.085, 0.115],
    ['platanos', 'Plátanos', 'comida', 0.133, 0.179, 0.222],
    ['manzana', 'Manzana', 'comida', 0.097, 0.085, 0.096],
    ['peras', 'Peras', 'comida', 0.126, 0.071, 0.167],
    ['limon', 'Limón', 'comida', 0.069, 0.068, 0.095],
    ['lima', 'Lima', 'comida', 0.06, 0.061, 0.075],
    ['aguacate', 'Aguacate', 'comida', 0.095, 0.094, 0.143],
    ['granada', 'Granada', 'comida', 0.114, 0.115, 0.115],
    ['cebolla', 'Cebolla', 'comida', 0.072, 0.086, 0.069],
    ['cruasan', 'Cruasán', 'comida', 0.199, 0.062, 0.075],
    ['panecillos', 'Panecillos', 'comida', 0.397, 0.063, 0.114],
    ['tarta_zanahoria', 'Tarta de zanahoria', 'comida', 0.225, 0.098, 0.225],
    ['tarta_chocolate', 'Tarta de chocolate y fresas', 'comida', 0.244, 0.078, 0.24],
    ['vino', 'Botella de vino', 'comida', 0.076, 0.298, 0.076],
    ['escurreplatos', 'Escurreplatos', 'orden', 0.315, 0.08, 0.367],
    ['papel', 'Papel de cocina', 'orden', 0.15, 0.337, 0.15, '#b98a58'],
    ['jabon', 'Dispensador de jabón', 'orden', 0.068, 0.202, 0.089, '#8a5a2b'],
    ['limpiador', 'Limpiador', 'orden', 0.157, 0.32, 0.117],
    ['limpiador_botella', 'Botella de limpiador', 'orden', 0.088, 0.229, 0.09],
    ['pano_rayas', 'Paño de rayas', 'orden', 0.169, 0.026, 0.234],
    ['pano_gris', 'Paño de cuadros grises', 'orden', 0.185, 0.032, 0.178],
    ['pano_azul', 'Paño azul', 'orden', 0.172, 0.025, 0.234],
    ['cesta', 'Cesta con forro', 'orden', 0.238, 0.147, 0.16],
    ['cesta_mimbre', 'Cesta de mimbre', 'orden', 0.383, 0.117, 0.294],
    ['cubo', 'Cubo de basura', 'orden', 0.298, 0.654, 0.334, '#c6c9cb'],
    ['planta', 'Planta en maceta', 'orden', 0.168, 0.268, 0.184],
    ['florero', 'Florero', 'orden', 0.203, 0.4, 0.202],
    ['florero_alto', 'Florero alto', 'orden', 0.112, 0.414, 0.112]
    /* fin */
  ].map(([id, nombre, grupo, a, h, f, c]) => ({ id, nombre, grupo, t: [a, h, f], c })), POR = new Map(LISTA.map(q => [q.id, q])), de = id => POR.get(id), mm = v => Math.round(v * 1000) / 1000, MAX = 300;
  const num = v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 1000;
  function limpiar(l, muebles) { // muebles: identificadores de los bloques que existen
    const ids = new Set(); return (Array.isArray(l) ? l : []).filter(o => o && typeof o === 'object' && typeof o.id === 'string' && /^O\d{1,6}$/.test(o.id) && !ids.has(o.id) && POR.has(o.m) && [o.x, o.y, o.z].every(num) && (o.en === undefined || muebles.has(o.en)) && ids.add(o.id)).slice(0, MAX).map(o => { const r = { id: o.id, m: o.m, x: mm(o.x), y: mm(o.y), z: mm(Math.max(0, Math.min(10, o.z))), giro: num(o.giro) ? Math.round(((o.giro % 360) + 360) % 360) : 0 }; if (/^#[0-9a-f]{6}$/i.test(o.c) && de(o.m).c) r.c = o.c; if (o.en) { r.en = o.en; if (o.tapa) { r.tapa = 1; r.z = 0; } } return r; });
  }
  const ejes = b => { const g = (b.giro || 0) * Math.PI / 180; return { c: [b.x + b.ancho / 2, b.y + b.fondo / 2], u: [Math.cos(g), Math.sin(g)], v: [-Math.sin(g), Math.cos(g)] }; }, techo = b => b.cocina.z + b.cocina.alto + b.cocina.canto;
  function sitio(o, p) { // dónde está de verdad: { x, y, z, giro }
    const b = o.en && p.bloques.find(q => q.id === o.en); if (!b) return { x: o.x, y: o.y, z: o.z, giro: o.giro }; const { c, u, v } = ejes(b); return { x: c[0] + u[0] * o.x + v[0] * o.y, y: c[1] + u[1] * o.x + v[1] * o.y, z: o.tapa && b.cocina ? techo(b) : o.z, giro: (o.giro + (b.giro || 0)) % 360 };
  }
  const medio = (m, giro) => { const [a, , f] = de(m).t, r = giro * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return [(a * c + f * s) / 2, (a * s + f * c) / 2]; }; // media huella, ya girado
  function poner(o, p, s) { // s: { x, y, z, giro, en } en el plano; devuelve el objeto con su posición guardada, sin que se salga del mueble
    const { en, tapa, ...r } = o, b = s.en && p.bloques.find(q => q.id === s.en); r.giro = Math.round(((s.giro % 360) + 360) % 360); if (!b) return { ...r, x: mm(s.x), y: mm(s.y), z: mm(s.z) };
    const { c, u, v } = ejes(b), d = [s.x - c[0], s.y - c[1]], g = ((s.giro - (b.giro || 0)) % 360 + 360) % 360, h = medio(o.m, g), cabe = (x, L, m) => m * 2 >= L ? 0 : Math.max(m - L / 2, Math.min(L / 2 - m, x)); r.giro = Math.round(g); r.x = mm(cabe(d[0] * u[0] + d[1] * u[1], b.ancho, h[0])); r.y = mm(cabe(d[0] * v[0] + d[1] * v[1], b.fondo, h[1])); r.en = b.id; const arriba = b.cocina && Math.abs(s.z - techo(b)) < .004; r.z = arriba ? 0 : mm(s.z); if (arriba) r.tapa = 1; return r;
  }
  const choca = (a, b) => { const [w, d] = medio(a.m, a.giro), [x, y] = medio(b.m, b.giro); return Math.abs(a.x - b.x) < w + x - .004 && Math.abs(a.y - b.y) < d + y - .004 && a.z < b.z + de(b.m).t[1] - .004 && b.z < a.z + de(a.m).t[1] - .004; };
  const nuevoId = p => { let n = 1; const ids = new Set((p.objetos || []).map(o => o.id)); while (ids.has('O' + n)) n++; return 'O' + n; };
  function leer(b) { // abre un fichero .bin
    const v = new DataView(b), l = v.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), par = n => Math.ceil(n / 4) * 4; let p = 4 + l; const g = H.g.map(q => {
      const P = new Float32Array(q.n * 3), N = new Float32Array(q.n * 3), U = new Float32Array(q.n * 2), A = new Float32Array(q.n), a = new Uint16Array(b, p, q.n * 3); p += par(q.n * 6); const u = new Uint16Array(b, p, q.n * 2); p += par(q.n * 4); const n = new Int8Array(b, p, q.n * 4); p += q.n * 4; const s = new Uint8Array(b, p, q.n); p += par(q.n); const I = new Uint16Array(b, p, q.i); p += par(q.i * 2);
      for (let i = 0; i < q.n; i++) { for (let e = 0; e < 3; e++) { P[i * 3 + e] = a[i * 3 + e] / 65535 * H.t[e] - (e === 1 ? 0 : H.t[e] / 2); N[i * 3 + e] = n[i * 4 + e] / 127; } for (let e = 0; e < 2; e++) U[i * 2 + e] = q.u[e] + u[i * 2 + e] / 65535 * (q.u[e + 2] - q.u[e]); A[i] = s[i] / 255; } return { ...q, P, N, U, A, I };
    }); return { t: H.t, s: H.s, M: H.M, som: new Uint8Array(b, p, H.M * H.M), g };
  }
  const guardados = new Map(), ruta = (n, ext) => (Objetos.fuente || 'lib/objetos/') + n + ext;
  function pedir(id) { if (!guardados.has(id)) { const p = fetch(ruta(id, '.bin')).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(leer); guardados.set(id, p); p.catch(() => guardados.delete(id)); } return guardados.get(id); }
  return { GRUPOS, LISTA, MAX, de, limpiar, sitio, poner, medio, choca, nuevoId, leer, pedir, ruta, mini: id => Objetos.minis?.[id] || 'lib/objetos/' + id + '-mini.webp' };
})();
if (typeof module !== 'undefined') module.exports = Objetos;
