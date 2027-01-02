'use strict';
/* Vista en 3D. Dibuja los volúmenes de volumen.js y muestra la luz que calcula luz.js:
   reparte todas las superficies en una imagen (atlas) y guarda en cada punto la luz que recibe. */
const Vista3D = (() => {
  const T = () => window.Tres;
  // Color de cada material, en valores lineales; el del suelo es la media de su textura.
  const COLOR = { suelo: [.33, .216, .125], terraza: [.42, .36, .3], techo: [.86, .85, .83], pared: [.82, .81, .785], exterior: [.62, .56, .49], corte: [.07, .085, .1], armario: [.78, .76, .72], interior: [.81, .77, .7], puerta: [.76, .74, .7], pvc: [.82, .82, .81], aluminio: [.09, .095, .1], metal: [.45, .43, .4], negro: [.01, .01, .01], electro: [.5, .5, .5] };
  const OJOS = 1.6; // altura de la vista
  const CIELO = `vec3 cielo(vec3 d){ return d.y>0. ? mix(vec3(.95,.98,1.),vec3(.34,.55,.95),pow(d.y,.55)) : mix(vec3(.62,.62,.6),vec3(.2,.19,.17),min(1.,-d.y*3.)); }`;
  let v = null; // vista abierta

  /* ---------- atlas ---------- */
  // Junta en una misma lámina los trozos de una pared: así la luz es continua y no se notan las uniones.
  function laminas(caras) {
    const planos = new Map(), l = [];
    caras.forEach((c, i) => {
      const e = c.U.some(v => Math.abs(v) > .9999) ? c.n.findIndex(v => Math.abs(v) > .9999) : -1, baja = c.reg === 1 || c.mat === 'corte';
      if (e < 0) { l.push({ caras: [i], P: c.o, A: c.U, B: c.V, w: c.w, h: c.h, baja }); return; }
      const A = [0, 0, 0], B = [0, 0, 0]; A[e === 0 ? 2 : 0] = 1; B[e === 1 ? 2 : 1] = 1; const p = (v, k) => v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
      const a0 = p(c.o, A), b0 = p(c.o, B), da = p(c.U, A) * c.w + p(c.V, A) * c.h, db = p(c.U, B) * c.w + p(c.V, B) * c.h, k = [e, c.n[e] > 0, Math.round(c.o[e] * 1000), c.mat, c.reg].join();
      if (!planos.has(k)) planos.set(k, { A, B, e, z: c.o[e], baja, piezas: [] }); planos.get(k).piezas.push({ i, a0: Math.min(a0, a0 + da), a1: Math.max(a0, a0 + da), b0: Math.min(b0, b0 + db), b1: Math.max(b0, b0 + db) });
    });
    for (const g of planos.values()) {
      const quedan = new Set(g.piezas);
      while (quedan.size) {
        const [x] = quedan, grupo = [x]; quedan.delete(x); for (let n = 0; n < grupo.length; n++) for (const q of quedan) { const u = grupo[n]; if (q.a0 < u.a1 + .003 && q.a1 > u.a0 - .003 && q.b0 < u.b1 + .003 && q.b1 > u.b0 - .003) { grupo.push(q); quedan.delete(q); } }
        const mide = l => { const a = Math.min(...l.map(q => q.a0)), b = Math.min(...l.map(q => q.b0)); return { a, b, w: Math.max(...l.map(q => q.a1)) - a, h: Math.max(...l.map(q => q.b1)) - b }; }, m = mide(grupo), lleno = grupo.reduce((t, q) => t + (q.a1 - q.a0) * (q.b1 - q.b0), 0);
        for (const t of lleno > m.w * m.h * .35 ? [grupo] : grupo.map(q => [q])) { const k = mide(t); l.push({ caras: t.map(q => q.i), P: [0, 1, 2].map(e => g.A[e] * k.a + g.B[e] * k.b + (e === g.e ? g.z : 0)), A: g.A, B: g.B, w: k.w, h: k.h, baja: g.baja }); }
      }
    }
    return l;
  }
  function atlas(l, N) { // coloca cada lámina en la imagen, tan grande como quepa, con un punto de margen alrededor
    const area = l.reduce((t, c) => t + c.w * c.h * (c.baja ? .1 : 1), 0), orden = [...l];
    for (let d = Math.min(120, Math.sqrt(N * N / area)); d > .5; d *= .96) {
      for (const q of l) { const k = d * (q.baja ? .3 : 1); q.a = Math.max(2, Math.round(q.w * k) + 1); q.b = Math.max(2, Math.round(q.h * k) + 1); q.giro = q.b > q.a; if (q.giro) [q.a, q.b] = [q.b, q.a]; }
      orden.sort((p, q) => q.b - p.b || q.a - p.a); let x = 0, y = 0, fila = 0, cabe = true;
      for (const q of orden) { if (x + q.a + 2 > N) { x = 0; y += fila; fila = 0; } if (y + q.b + 2 > N || q.a + 2 > N) { cabe = false; break; } q.x = x + 1; q.y = y + 1; x += q.a + 2; fila = Math.max(fila, q.b + 2); }
      if (cabe) return d;
    }
    throw new Error('El plano tiene demasiadas piezas para este dispositivo.');
  }
  function mallar(vol, N) {
    const { caras } = vol, grupos = laminas(caras), d = atlas(grupos, N), n = caras.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), col = new Float32Array(n * 16), uv1 = new Float32Array(n * 8), puntos = new Float32Array(N * N * 4), exacto = new Uint8Array(N * N), cual = new Int32Array(vol.hojas.length ? N * N : 0), partes = { suelo: [], techo: [], resto: [], fijo: [] }, zonas = new Map(), ESQ = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 3; i < puntos.length; i += 4) puntos[i] = 100;
    for (const q of grupos) for (const i of q.caras) {
      const c = caras[i], k = COLOR[c.mat] || COLOR.pared, en = p => { const v = [0, 1, 2].map(e => p[e] - q.P[e]), s = (v[0] * q.A[0] + v[1] * q.A[1] + v[2] * q.A[2]) / q.w, u = (v[0] * q.B[0] + v[1] * q.B[1] + v[2] * q.B[2]) / q.h; return q.giro ? [u * (q.a - 1), s * (q.b - 1)] : [s * (q.a - 1), u * (q.b - 1)]; }; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      ESQ.forEach(([a, b], j) => { // medio milímetro de solape: sin él se ven puntos de luz en las juntas
        const p = [0, 1, 2].map(e => c.o[e] + c.U[e] * (a * c.w + (a - .5) * .001) + c.V[e] * (b * c.h + (b - .5) * .001)), t = i * 4 + j, [x, y] = en([0, 1, 2].map(e => c.o[e] + c.U[e] * a * c.w + c.V[e] * b * c.h));
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        pos.set(p, t * 3); nor.set(c.n, t * 3); col.set([...k, c.reg], t * 4); uv1.set([(q.x + .5 + x) / N, (q.y + .5 + y) / N], t * 2);
      });
      const g = c.mat === 'suelo' ? partes.suelo : c.mat === 'techo' ? partes.techo : partes.resto, t = i * 4; g.push(t, t + 1, t + 2, t, t + 2, t + 3); if (!Acabados.tipo(c)) partes.fijo.push(t, t + 1, t + 2, t, t + 2, t + 3);
      const w = c.n[1] > .5 ? 10 : c.n[1] < -.5 ? 11 : Math.atan2(c.n[2], c.n[0]), m = Math.min(.002, c.w * .2, c.h * .2), O = en(c.o), eu = en([0, 1, 2].map(e => c.o[e] + c.U[e] * c.w)), ev = en([0, 1, 2].map(e => c.o[e] + c.V[e] * c.h)), tumbada = Math.abs(eu[0] - O[0]) > Math.abs(eu[1] - O[1]), dx = x1 - x0 || 1, dy = y1 - y0 || 1, e = 1e-4;
      for (let y = Math.max(-1, Math.floor(y0 + e) - 1); y <= Math.min(q.b, Math.ceil(y1 - e) + 1); y++) for (let x = Math.max(-1, Math.floor(x0 + e) - 1); x <= Math.min(q.a, Math.ceil(x1 - e) + 1); x++) {
        const z = (q.y + y) * N + q.x + x, bien = x >= x0 - e && x <= x1 + e && y >= y0 - e && y <= y1 + e; if (exacto[z] || !bien && puntos[z * 4 + 3] < 50) continue; if (bien) exacto[z] = 1;
        let fx = Math.max(0, Math.min(1, (x - x0) / dx)), fy = Math.max(0, Math.min(1, (y - y0) / dy)); if ((tumbada ? eu : ev)[0] < O[0]) fx = 1 - fx; if ((tumbada ? ev : eu)[1] < O[1]) fy = 1 - fy;
        const s = m + (tumbada ? fx : fy) * (c.w - 2 * m), u = m + (tumbada ? fy : fx) * (c.h - 2 * m); for (let j = 0; j < 3; j++) puntos[z * 4 + j] = c.o[j] + c.U[j] * s + c.V[j] * u; puntos[z * 4 + 3] = w; if (cual.length) cual[z] = i;
        if (bien && c.reg > 1 && (c.mat === 'suelo' || c.mat === 'pared') && (Math.random() < .05 || !zonas.has(c.reg))) { if (!zonas.has(c.reg)) zonas.set(c.reg, []); zonas.get(c.reg).push([q.x + x, q.y + y]); }
      }
    }
    return { pos, nor, col, uv1, puntos, cual, partes, zonas, densidad: d };
  }

  /* ---------- cálculo de luz ---------- */
  const VERT = 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }';
  // Quita el grano mezclando cada punto con sus vecinos de la misma pared, sin cruzar bordes de sombra.
  const FRAG_LIMPIA = `precision highp float; precision highp sampler2D; uniform sampler2D luz, puntos; uniform float paso, margen, tamano; out vec4 sale;
vec3 lee(ivec2 p){ vec4 c=texelFetch(luz,p,0); return c.rgb/max(c.a,1.); } float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
void main(){ ivec2 xy=ivec2(gl_FragCoord.xy), lim=textureSize(luz,0); vec4 a=texelFetch(puntos,xy,0); if(a.w>50.){ sale=vec4(0.,0.,0.,1.); return; } vec3 c=lee(xy);
  if(paso<1.5){ float alta=-1., m=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 q=xy+ivec2(i,j); if((i==0&&j==0)||q.x<0||q.y<0||q.x>=lim.x||q.y>=lim.y) continue; if(abs(texelFetch(puntos,q,0).w-a.w)>.001) continue; float z=lum(lee(q)); if(z>alta){ m=alta; alta=z; } else m=max(m,z); } if(m>0.&&lum(c)>m*1.15) c*=m*1.15/lum(c); }
  vec3 suma=c; float peso=1., l=lum(c);
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ if(i==0&&j==0) continue; ivec2 q=xy+ivec2(i,j)*int(paso); if(q.x<0||q.y<0||q.x>=lim.x||q.y>=lim.y) continue; vec4 b=texelFetch(puntos,q,0); if(abs(b.w-a.w)>.001) continue;
    float d=length(b.xyz-a.xyz); if(d>paso*tamano*4.) continue; vec3 z=lee(q); float m=lum(z), w=exp(-float(i*i+j*j)*.4)*exp(-abs(m-l)/(margen*(min(m,l)+.02))); suma+=z*w; peso+=w; }
  sale=vec4(suma/peso,1.); }`;
  const FRAG_MIDE = `precision highp float; precision highp sampler2D; uniform sampler2D luz, sitios; out vec4 sale; void main(){ vec4 s=texelFetch(sitios,ivec2(gl_FragCoord.xy),0); vec4 c=texelFetch(luz,ivec2(s.xy),0); sale=vec4(c.rgb,s.z); }`;

  function pantalla(frag, uniforms) {
    const { RawShaderMaterial, GLSL3, NoBlending } = T(); return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
  }
  function pasar(mat, destino) { const { renderer: r, lamina, plana } = v; lamina.material = mat; const x = r.getRenderTarget(), s = r.toneMapping; r.toneMapping = T().NoToneMapping; r.setRenderTarget(destino); r.render(v.escenaPlana, plana); r.setRenderTarget(x); r.toneMapping = s; }

  function prepararLuz(N) { // N: lado de la imagen de luz
    const { DataTexture, WebGLRenderTarget, FloatType, HalfFloatType, RGBAFormat, NearestFilter, LinearFilter } = T(); soltarLuz(); if (N !== v.N) { v.N = N; v.malla = mallar(v.vol, N); for (const o of [v.suelo, v.resto, v.techo]) { const a = o.geometry.attributes.uv1; a.array.set(v.malla.uv1); a.needsUpdate = true; } vestir(); }
    const { malla } = v, tabla = (d, w, h) => { const t = new DataTexture(d, w, h, RGBAFormat, FloatType); t.needsUpdate = true; return t; }, puntos = tabla(malla.puntos, N, N), suma = new Float32Array(N * N * 4), lienzo = () => new WebGLRenderTarget(N, N, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
    const zonas = [...malla.zonas], M = 64, filas = Math.max(1, zonas.length), sitios = new Float32Array(M * filas * 4); zonas.forEach(([, l], j) => { for (let i = 0; i < M; i++) { const p = l[Math.floor(Math.random() * l.length)]; sitios.set([p[0], p[1], 1, 0], (j * M + i) * 4); } }); const ts = tabla(sitios, M, filas);
    v.luz = { puntos, suma, a: tabla(suma, N, N), c: lienzo(), d: lienzo(), zonas, M, ts, medida: new WebGLRenderTarget(M, filas, { type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false }), vueltas: 0,
      limpia: pantalla(FRAG_LIMPIA, { luz: { value: null }, puntos: { value: puntos }, paso: { value: 1 }, margen: { value: 1 }, tamano: { value: 1 / malla.densidad / .3 } }), mide: pantalla(FRAG_MIDE, { luz: { value: null }, sitios: { value: ts } }) };
  }
  function soltarLuz() { const L = v.luz; if (!L) return; for (const k of ['a', 'c', 'd', 'medida', 'puntos', 'ts', 'limpia', 'mide']) L[k].dispose(); v.luz = null; }
  const dirSol = () => { const a = (v.ajustes.sol + v.ajustes.norte) * Math.PI / 180, h = v.ajustes.altura * Math.PI / 180; return new (T().Vector3)(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)); };

  function mostrarLuz() { // limpia el grano, mide cada estancia y aplica el resultado
    const L = v.luz, n = L.vueltas; L.c.texture.channel = L.d.texture.channel = 1; let de = L.a; L.a.needsUpdate = true; const pasos = [1, 2, 4, 8]; let ida = L.c, vuelta = L.d;
    pasos.forEach((p, i) => { L.limpia.uniforms.luz.value = de; L.limpia.uniforms.paso.value = p; L.limpia.uniforms.margen.value = Math.max(.04, Math.min(2, 5 / Math.sqrt(n))) / (1 + i * .6); pasar(L.limpia, ida); de = ida.texture; [ida, vuelta] = [vuelta, ida]; });
    L.mide.uniforms.luz.value = de; pasar(L.mide, L.medida); const h = L.zonas.length; const z = new Float32Array(L.M * Math.max(1, h) * 4); v.renderer.readRenderTargetPixels(L.medida, 0, 0, L.M, Math.max(1, h), z);
    v.medias = new Map(L.zonas.map(([k], j) => { const l = Array.from({ length: L.M }, (_, i) => { const q = (j * L.M + i) * 4; return z[q] * .3 + z[q + 1] * .59 + z[q + 2] * .11; }).sort((a, b) => a - b), vistos = l.filter(x => x >= l[Math.floor(L.M * .75)] * .03); return [k, Math.exp(vistos.reduce((t, x) => t + Math.log(1e-4 + x), 0) / vistos.length)]; })); // sin contar lo que tapan los muebles
    v.texLuz = de; v.materiales.forEach(iluminar);
    v.calculada = true; v.sol.intensity = v.ambiente.intensity = 0; reflejos(); exponer();
  }
  function iluminar(m) { m.lightMap = v.texLuz; m.lightMapIntensity = Math.PI; if (m.userData.hondo && m.vertexColors) { m.vertexColors = false; m.needsUpdate = true; } if (!m.userData.conLuz) { m.userData.conLuz = true; m.needsUpdate = true; } }

  /* ---------- pinturas y suelos ---------- */
  const lineal = c => [1, 3, 5].map(i => { const x = parseInt(c.slice(i, i + 2), 16) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }), ficha = f => materialDe(v.plan, f.m);
  const colorMedio = f => { const m = ficha(f); return f.c && m.tinte ? lineal(f.c) : m.medio || [.8, .8, .78]; };
  async function relieveDe(img) { // relieve aproximado de una foto
    const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = img; }); const c = document.createElement('canvas'), w = c.width = Math.max(1, i.width >> 1), h = c.height = Math.max(1, i.height >> 1), x = c.getContext('2d'); x.drawImage(i, 0, 0, w, h); x.putImageData(new ImageData(FotoMaterial.relieve(x.getImageData(0, 0, w, h).data, w, h), w, h), 0, 0); return c.toDataURL('image/png');
  }
  function textura(nombre, color) { // cada imagen se pide una sola vez
    if (v.texturas.has(nombre)) return v.texturas.get(nombre); const X = T(), propio = /^mio\d+/.test(nombre) && v.plan.materiales?.find(m => m.id === nombre.replace('-n', '')), p = (propio ? nombre.endsWith('-n') ? relieveDe(propio.img) : Promise.resolve(propio.img) : Promise.resolve(Vista3D.materiales?.[nombre] || (Vista3D.fuente || 'lib/materiales/') + nombre + '.webp')).then(u => new X.TextureLoader().loadAsync(u)).then(t => { if (color) t.colorSpace = X.SRGBColorSpace; t.wrapS = t.wrapT = X.RepeatWrapping; t.anisotropy = Math.min(8, v?.renderer.capabilities.getMaxAnisotropy() || 1); return t; }); v.texturas.set(nombre, p); return p;
  }
  function acabado(f, relieve, hondo) { // el material que corresponde a un acabado; mientras llegan sus imágenes, su color medio
    const clave = f.m + (f.c || '') + (relieve ? '|r' : '') + (hondo ? '|h' : ''); if (v.acabados.has(clave)) return v.acabados.get(clave); const X = T(), q = ficha(f), liso = q.id === 'pintura', yo = v, lacado = !!q.liso, m = v.preparar(new X.MeshStandardMaterial({ roughness: liso ? .88 : .6, vertexColors: !!relieve || !!hondo })), base = liso ? 'painted_plaster_wall' : q.id; m.color.setRGB(...colorMedio(f)); const fijo = q.brillo !== undefined; if (lacado) { m.roughness = q.brillo; m.metalness = q.metal || 0; } if (hondo) m.userData.hondo = true; m.userData.texturas = lacado ? [] : liso ? [base + '-n'] : fijo ? [base, (q.relieve || q.id) + '-n'] : ['', '-n', '-r'].map(s => base + s);
    if (v.calculada) iluminar(m); v.acabados.set(clave, m);
    if (!lacado) Promise.all(m.userData.texturas.map((n, i) => textura(n, !i && !liso))).then(l => { if (v !== yo || v.acabados.get(clave) !== m) return; if (liso) { m.normalMap = l[0]; m.normalScale.setScalar(.3); } else { [m.map, m.normalMap] = l; m.roughnessMap = l[2] || null; m.roughness = fijo ? q.brillo : 1; if (f.c && q.tinte) m.color.setRGB(...lineal(f.c).map((x, e) => x / q.medio[e])); else m.color.set('#fff'); } m.needsUpdate = true; pinta(); }).catch(() => { if (v !== yo) return; for (const n of m.userData.texturas) v.texturas.delete(n); if (v.acabados.get(clave) === m) v.acabados.delete(clave); m.userData.texturas = []; v.sinMaterial?.(); });
    return m;
  }
  const medidaDe = f => { const k = [].concat(ficha(f).mide || 1), e = f.e || 1; return [k[0] * e, (k[1] || k[0]) * e]; };
  function ponerAcabado(m, f, listo) { // viste el material de un mueble a medida con un acabado de la biblioteca
    const q = ficha(f), yo = v, fijo = q.brillo !== undefined, liso = q.id === 'pintura'; m.color.setRGB(...colorMedio(f)); m.userData.texturas = q.liso || liso ? [] : fijo ? [q.id, (q.relieve || q.id) + '-n'] : ['', '-n', '-r'].map(s => q.id + s); if (fijo) { m.roughness = q.brillo; m.metalness = q.metal || 0; } else if (liso) m.roughness = .7; if (!m.userData.texturas.length) return;
    Promise.all(m.userData.texturas.map((n, i) => textura(n, !i))).then(l => { if (v !== yo) return; [m.map, m.normalMap] = l; m.roughnessMap = l[2] || null; if (l[2]) m.roughness = 1; if (f.c && q.tinte) m.color.setRGB(...lineal(f.c).map((x, e) => x / q.medio[e])); else m.color.set('#fff'); listo?.(m); m.needsUpdate = true; pinta(); }).catch(() => { if (v === yo) { for (const n of m.userData.texturas) v.texturas.delete(n); v.sinMaterial?.(); } });
  }
  const ESQUINAS = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const LUZ = (l => [.35 / l, .8 / l, .45 / l])(Math.hypot(.35, .8, .45)), relieves = new Map();
  function mallaRelieve(lista, mat) { // hojas con modelo: el relieve se dibuja de verdad y toma la luz de su cara lisa
    const X = T(), P = [], N = [], C = [], A = [], B = [], I = [], L = v.malla.uv1;
    for (const q of lista) {
      const c = v.vol.caras[q.i], z = q.i * 8, deU = Math.abs(c.V[1]) > .5, H = deU ? c.U : c.V, w = deU ? c.w : c.h, h = deU ? c.h : c.w, t = [c.n[2], -c.n[0]], k = [].concat(ficha(q.f).mide), ex = q.f.e || 1, clave = [q.forma, w.toFixed(3), h.toFixed(3)].join(); let R = relieves.get(clave); if (R === undefined) { R = q.forma ? Formas.caras(q.forma, w, h) : null; relieves.set(clave, R); } R ||= [{ p: [[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], n: [0, 0, 1], sombra: 1 }];
      for (const g of R) {
        const n = [0, 1, 2].map(e => H[e] * g.n[0] + (e === 1 ? g.n[1] : 0) + c.n[e] * g.n[2]), dif = n.reduce((s, x, e) => s + (x - c.n[e]) * LUZ[e], 0), luz = Math.max(.4, Math.min(1.5, 1 + .8 * dif)), b = P.length / 3, gira = H[0] * c.n[2] - H[2] * c.n[0] < 0;
        for (const [j, [x, y, a]] of g.p.entries()) {
          const s = luz * (g.sombra[j] ?? g.sombra), p = [0, 1, 2].map(e => c.o[e] + H[e] * x + (e === 1 ? y : 0) + c.n[e] * a), sx = (deU ? x : y) / c.w, sy = (deU ? y : x) / c.h; P.push(...p); N.push(...n); C.push(s, s, s); let u = [p[0] * t[0] + p[2] * t[1], p[1]]; if (!!q.f.g !== !!c.veta) u = [u[1], -u[0]]; A.push(u[0] / k[0] / ex, u[1] / (k[1] || k[0]) / ex); for (const e of [0, 1]) B.push(L[z + e] + (L[z + 2 + e] - L[z + e]) * sx + (L[z + 6 + e] - L[z + e]) * sy);
        }
        I.push(...(gira ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map(e => b + e));
      }
    }
    const g = new X.BufferGeometry(); for (const [k, d, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', A, 2], ['uv1', B, 2]]) g.setAttribute(k, new X.BufferAttribute(new Float32Array(d), w)); g.setIndex(I); const o = new X.Mesh(g, mat); o.frustumCulled = false; v.escena.add(o); return o;
  }
  function malla(lista, { uv, mat }) { // dibuja trozos de caras, con la misma luz que la cara entera
    if (lista.some(q => q.forma)) return mallaRelieve(lista, mat);
    const X = T(), n = lista.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), u0 = new Float32Array(n * 8), u1 = new Float32Array(n * 8), hondo = !!v.vol.caras[lista[0].i].hondo, col = new Float32Array(hondo ? n * 12 : 0), ind = [], L = v.malla.uv1;
    lista.forEach((q, i) => {
      const c = v.vol.caras[q.i], z = q.i * 8, suelo = Math.abs(c.n[1]) > .5, t = [c.n[2], -c.n[0]], k = [].concat(uv ? ficha(q.f).mide : 1), ex = q.f?.e || 1, kx = k[0] * ex, ky = (k[1] || k[0]) * ex;
      ESQUINAS.forEach(([a, b], j) => { const s = a ? q.a1 + .0005 : q.a0 - .0005, r = b ? q.b1 + .0005 : q.b0 - .0005, p = [0, 1, 2].map(e => c.o[e] + c.U[e] * s + c.V[e] * r), e = i * 4 + j, x = (a ? q.a1 : q.a0) / c.w, y = (b ? q.b1 : q.b0) / c.h; let g = suelo ? [p[0], -p[2]] : [p[0] * t[0] + p[2] * t[1], p[1]]; if (!!q.f?.g !== !!c.veta) g = [g[1], -g[0]]; g = [g[0] / kx, g[1] / ky]; pos.set(p, e * 3); nor.set(c.n, e * 3); if (hondo && c.hondo) { const h = c.hondo, k = Math.max(0, Math.min(1, ((p[0] - h.o[0]) * h.dentro[0] + (p[2] - h.o[1]) * h.dentro[1]) / h.F)), s = (1 - .38 * k) * (c.n[1] > .5 ? 1 : c.n[1] < -.5 ? .62 : .9 - .12 * Math.abs(c.n[0] * h.dentro[1] - c.n[2] * h.dentro[0])); col.fill(s, e * 3, e * 3 + 3); } u0.set(g, e * 2); u1.set([0, 1].map(w => L[z + w] + (L[z + 2 + w] - L[z + w]) * x + (L[z + 6 + w] - L[z + w]) * y), e * 2); });
      ind.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new X.BufferGeometry(); for (const [k, d, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', u0, 2], ['uv1', u1, 2]]) g.setAttribute(k, new X.BufferAttribute(d, w)); if (hondo) g.setAttribute('color', new X.BufferAttribute(col, 3)); g.setIndex(ind); const o = new X.Mesh(g, mat); o.frustumCulled = false; v.escena.add(o); return o;
  }
  function vestir(plan = v.plan) { // pone a cada superficie su acabado
    v.plan = plan; v.piezas = Acabados.piezas(plan, v.vol); for (const o of v.pieles) { v.escena.remove(o); o.geometry.dispose(); } const g = new Map(), usados = new Set();
    for (const q of v.piezas) if (q.f) { const k = q.f.m + (q.f.c || '') + (q.forma ? '|r' : '') + '|' + (v.vol.caras[q.i].hoja ?? (v.vol.caras[q.i].hondo ? 'h' : '')); if (!g.has(k)) g.set(k, []); g.get(k).push(q); }
    v.pieles = [...g].map(([, l]) => { const m = acabado(l[0].f, l[0].forma, !!v.vol.caras[l[0].i].hondo), e = (m.metalness > .5 || m.roughness < .2) && !v.escena.environment ? estudio() : null, o = malla(l, { uv: true, mat: m }); if (m.envMap !== e) { m.envMap = e; m.needsUpdate = true; } usados.add(m); o.receiveShadow = true; o.userData.hoja = v.vol.caras[l[0].i].hoja; return o; });
    for (const m of ponerHerrajes()) usados.add(m); colocarHojas();
    for (const [k, m] of v.acabados) if (!usados.has(m)) { v.acabados.delete(k); v.materiales.splice(v.materiales.indexOf(m), 1); m.dispose(); } // libera lo que ya no se ve
    const vivas = new Set([...v.acabados.values(), ...v.materiales].flatMap(m => m.userData.texturas || []).concat((plan.objetos || []).flatMap(o => Object.values(o.p || {}).flatMap(f => ['', '-n', '-r'].map(s => f.m + s))))); for (const [n, p] of v.texturas) if (!vivas.has(n)) { v.texturas.delete(n); p.then(t => t.dispose(), () => {}); }
    if (v.calculada) { v.faltaReflejo = true; seguir(); } Objetos3D.poner(plan); pinta();
  }
  /* ---------- tiradores y cristales ---------- */
  const ALARGADOS = ['barrita', 'barra32', 'barra80', 'pletina20', 'arco', 'perfil', 'cuero'], tumbar = g => { const gira = A => { const B = new Float32Array(A.length); for (let i = 0; i < A.length; i += 3) { B[i] = -A[i + 1]; B[i + 1] = A[i]; B[i + 2] = A[i + 2]; } return B; }; return { P: gira(g.P), N: gira(g.N), I: g.I }; }; // en los cajones van en horizontal
  function mallaTiradores(lista, mat) { // cada uno toma la luz del punto de la hoja donde se apoya
    const X = T(), P = [], N = [], C = [], A = [], B = [], I = [], de = [], L = v.malla.uv1;
    for (const t of lista) {
      let g = t.geo ? Cocina.pieza(t.geo) : Tiradores.crear(Acabados.tirador(v.plan, t)); if (!g) continue; if (t.tumbado && ALARGADOS.includes(Acabados.tirador(v.plan, t))) g = tumbar(g); const c = v.vol.caras[t.i], z = t.i * 8, alza = t.cat === 'asa' || c.frente ? Formas.dibujo(Acabados.forma(v.plan, c), c.w, c.h)?.alto || 0 : 0, q = [0, 1, 2].map(e => t.o[e] - c.o[e]), f = k => Math.max(.02, Math.min(.98, (q[0] * c[k][0] + q[1] * c[k][1] + q[2] * c[k][2]) / (k === 'U' ? c.w : c.h))), sx = f('U'), sy = f('V'), u = [0, 1].map(e => L[z + e] + (L[z + 2 + e] - L[z + e]) * sx + (L[z + 6 + e] - L[z + e]) * sy), b = P.length / 3, gira = t.d[2] * t.n[0] - t.d[0] * t.n[2] > 0;
      for (let i = 0; i < g.P.length; i += 3) { const [x, y, a] = [g.P[i], g.P[i + 1], g.P[i + 2] + alza], n = [0, 1, 2].map(e => t.d[e] * g.N[i] + (e === 1 ? g.N[i + 1] : 0) + t.n[e] * g.N[i + 2]), l = Math.max(.35, Math.min(1.6, 1 + .8 * n.reduce((s, x, e) => s + (x - c.n[e]) * LUZ[e], 0))); P.push(t.o[0] + t.d[0] * x + t.n[0] * a, t.o[1] + y, t.o[2] + t.d[2] * x + t.n[2] * a); N.push(...n); C.push(l, l, l); A.push(x, y); B.push(...u); }
      for (let i = 0; i < g.I.length; i += 3) { I.push(b + g.I[i], b + g.I[i + (gira ? 2 : 1)], b + g.I[i + (gira ? 1 : 2)]); de.push(t); }
    }
    if (!I.length) return null; const g = new X.BufferGeometry(); for (const [k, d, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', A, 2], ['uv1', B, 2]]) g.setAttribute(k, new X.BufferAttribute(new Float32Array(d), w)); g.setIndex(I); const o = new X.Mesh(g, mat); o.frustumCulled = false; o.userData.de = de; v.escena.add(o); return o;
  }
  function vidrio(tipo) { // material de un tipo de cristal; los que no son transparentes dejan ver lo de detrás desenfocado o deformado
    if (v.vidrios.has(tipo)) return v.vidrios.get(tipo); const X = T(), q = Cristales.de(tipo); let m;
    if (q.luz === 'tapa') m = new X.MeshStandardMaterial({ color: q.color, roughness: .1, side: X.DoubleSide });
    else if (q.id === 'claro' && !q.color) m = new X.MeshStandardMaterial({ color: '#dcebee', transparent: true, opacity: .13, roughness: .04, metalness: 0, side: X.DoubleSide, depthWrite: false });
    else {
      m = new X.MeshPhysicalMaterial({ color: q.color || '#f4f8f8', transmission: 1 - (q.blanco || 0), roughness: q.trama ? 1 : q.rugoso, ior: 1.3, thickness: q.trama ? .035 : 0, side: X.DoubleSide });
      if (q.trama) { const M = Cristales.mapas(q.id, q.media ? 128 : 256), t = (d, color) => { const x = new X.DataTexture(new Uint8Array(d.buffer), M.n, M.n); x.flipY = true; x.wrapS = X.RepeatWrapping; x.wrapT = q.media ? X.ClampToEdgeWrapping : X.RepeatWrapping; x.minFilter = X.LinearMipmapLinearFilter; x.magFilter = X.LinearFilter; x.generateMipmaps = true; x.anisotropy = 4; if (color) x.colorSpace = X.SRGBColorSpace; x.needsUpdate = true; return x; }; m.roughnessMap = m.transmissionMap = t(M.mate); if (M.normal) m.normalMap = t(M.normal); if (M.color) m.map = t(M.color, true); }
    } v.vidrios.set(tipo, m); return m;
  }
  function luna(o, U, w, h, tipo, el) { // un cristal; la trama va en metros, salvo las que ocupan toda la altura
    const X = T(), q = Cristales.de(tipo), g = new X.BufferGeometry(), e = [[0, 0], [1, 0], [1, 1], [0, 1]], k = q.mide || 1; g.setAttribute('position', new X.BufferAttribute(new Float32Array(e.flatMap(([a, b]) => [o[0] + U[0] * a * w, o[1] + b * h, o[2] + U[2] * a * w])), 3)); g.setAttribute('uv', new X.BufferAttribute(new Float32Array(e.flatMap(([a, b]) => q.media ? [a, b] : [a * w / k, b * h / k])), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const m = new X.Mesh(g, vidrio(tipo)); m.userData = { el, tipo, o, U, w, h }; v.escena.add(m); return m;
  }
  const horizontal = c => Math.abs(c.V[1]) > .5 ? { H: c.U, w: c.w, h: c.h } : { H: c.V, w: c.h, h: c.w }; // una cara vertical, medida a lo ancho y a lo alto
  function estudio() { // reflejo neutro para los metales mientras no hay luz calculada
    if (v.estudio) return v.estudio; const X = T(), w = 64, h = 32, d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const y = j / h, x = i / w, c = Math.round(y < .45 ? 95 + y * 60 : 150 + 70 * (y - .45) + (Math.abs(x * 4 % 1 - .5) < .17 && y > .5 && y < .78 ? 75 : 0)); d.set([c, c, c, 255], (j * w + i) * 4); } const t = new X.DataTexture(d, w, h); t.mapping = 303; t.colorSpace = X.SRGBColorSpace; t.minFilter = t.magFilter = X.LinearFilter; t.needsUpdate = true; return v.estudio = t;
  }
  function ponerHerrajes() {
    for (const o of [...v.herrajes, ...v.lunas, ...v.cristales]) { v.escena.remove(o); o.geometry.dispose(); } const g = new Map(), usados = new Set(); for (const t of v.vol.tiradores) { const f = Acabados.base(v.plan, t), k = f.m + (f.c || '') + '|' + (t.hoja ?? ''); if (!g.has(k)) g.set(k, [f, []]); g.get(k)[1].push(t); }
    v.herrajes = [...g.values()].map(([f, l]) => { const m = acabado(f, true); usados.add(m); const e = m.metalness > .5 && !v.escena.environment ? estudio() : null; if (m.envMap !== e) { m.envMap = e; m.needsUpdate = true; } const o = mallaTiradores(l, m); if (o) o.userData.hoja = l[0].hoja; return o; }).filter(Boolean);
    for (const o of v.leds) { v.escena.remove(o); o.geometry.dispose(); } v.leds = v.vol.luces.map(q => { const X = T(), g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array([[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([a, b]) => [0, 1, 2].map(e => q.o[e] + q.U[e] * q.w * a + q.V[e] * q.h * b))), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new X.Mesh(g, v.led ||= new X.MeshBasicMaterial({ color: '#fff1d6', side: X.DoubleSide })); v.escena.add(o); return o; });
    const E = v.vol.elementos, que = el => E.has(el) ? Acabados.cristal(v.plan, el, Acabados.clase(E.get(el))) : 'claro'; v.cristales = v.vol.vidrios.map(q => { const o = luna(q.o, q.U, q.w, q.h, que(q.el), q.el); if (q.hoja !== undefined) o.userData.hoja = q.hoja; return o; });
    v.lunas = v.vol.caras.flatMap(c => { if (!c.frente || c.lado !== 's+') return []; const id = Acabados.forma(v.plan, c); if (!Formas.acristalado(id)) return []; const { H, w, h } = horizontal(c); return Formas.huecos(id, w, h).map(q => luna([0, 1, 2].map(e => c.o[e] + H[e] * q.x0 + (e === 1 ? q.y0 : 0) - c.n[e] * .02), H, q.x1 - q.x0, q.y1 - q.y0, que(c.el), c.el)); });
    const vivos = new Set([...v.cristales, ...v.lunas].map(o => o.userData.tipo)); for (const [k, m] of v.vidrios) if (!vivos.has(k)) { v.vidrios.delete(k); for (const t of [m.map, m.normalMap, m.roughnessMap]) t?.dispose(); m.dispose(); } return usados;
  }
  /* ---------- puertas de armario que se abren ---------- */
  function giroHoja(j, abierta) { // cómo está colocada una hoja: matriz, o null si sigue cerrada
    const h = v.vol.hojas[j], a = abierta || v.abiertas.get(h.grupo || h.el); if (!a?.k) return null; const M = new v.camara.matrix.constructor();
    if (h.tipo === 'saca') { const d = (a.de + (a.a - a.de) * a.k) * h.d; return M.makeTranslation(h.fuera[0] * d, 0, h.fuera[1] * d); }
    if (h.tipo === 'cae' || h.tipo === 'sube') { const s = h.tipo === 'cae' ? 1 : -1, g = (a.de + (a.a - a.de) * a.k) * (s > 0 ? 1.5 : 1.75), c = Math.cos(g), k = Math.sin(g) * s, [dx, dz] = h.der, [fx, fz] = h.fuera, x = [dx, 0, dz], f = [fx, 0, fz], y2 = [k * fx, c, k * fz], f2 = [c * fx, -k, c * fz], m = [0, 1, 2].map(i => [0, 1, 2].map(j => x[i] * x[j] + y2[i] * (j === 1 ? 1 : 0) + f2[i] * f[j])), p = [h.pivote[0], h.y, h.pivote[1]], t = m.map((q, i) => p[i] - q[0] * p[0] - q[1] * p[1] - q[2] * p[2]); return M.set(...m[0], t[0], ...m[1], t[1], ...m[2], t[2], 0, 0, 0, 1); }
    if (h.corre) { const x = k => { const e = Math.round(k); return e === 1 && h.plano ? -h.l : e === 2 && !h.plano && h.i + 1 < h.n ? h.l : 0; }, d = x(a.de) + (x(a.a) - x(a.de)) * a.k; return d ? M.makeTranslation(h.der[0] * d, 0, h.der[1] * d) : null; }
    const g = (a.de + (a.a - a.de) * a.k) * 1.6, c = Math.cos(g), s = h.s * Math.sin(g), [dx, dz] = h.der, [fx, fz] = h.fuera, [px, pz] = h.pivote; if (Math.abs(g) < 1e-4) return null;
    // cada punto = pivote + x·der + y·fuera; der y fuera giran juntos
    const Rx = [c * dx + s * fx, c * dz + s * fz], Rf = [c * fx - s * dx, c * fz - s * dz], m = [Rx[0] * dx + Rf[0] * fx, Rx[0] * dz + Rf[0] * fz, Rx[1] * dx + Rf[1] * fx, Rx[1] * dz + Rf[1] * fz]; return M.set(m[0], 0, m[1], px - m[0] * px - m[1] * pz, 0, 1, 0, 0, m[2], 0, m[3], pz - m[2] * px - m[3] * pz, 0, 0, 0, 1);
  }
  function colocarHojas() { for (const o of [...v.pieles, ...v.herrajes, ...v.cristales, ...marcas]) { const j = o.userData.hoja; if (j === undefined) continue; const m = giroHoja(j); o.matrixAutoUpdate = false; m ? o.matrix.copy(m) : o.matrix.identity(); o.matrixWorldNeedsUpdate = true; } }
  function moverToques() { // lo que se toca y lo que da sombra acompaña a las hojas
    v.pos0 ||= v.malla.pos.slice(); const X = T(), p = new X.Vector3(), A = v.resto.geometry.attributes.position, m = v.vol.hojas.map((_, j) => giroHoja(j)); v.vol.caras.forEach((c, i) => { if (c.hoja === undefined) return; for (let k = i * 4; k < i * 4 + 4; k++) { p.fromArray(v.pos0, k * 3); if (m[c.hoja]) p.applyMatrix4(m[c.hoja]); p.toArray(A.array, k * 3); } }); A.needsUpdate = true; v.resto.geometry.boundsTree.refit(); v.renderer.shadowMap.needsUpdate = true;
  }
  const seAbre = el => v.vol.hojas.some(h => h.el === el || h.grupo === el), gruposDe = el => [...new Set(v.vol.hojas.filter(h => h.el === el).map(h => h.grupo || el))];
  function abrirPuertas(el, estado, ya) { // abatibles: 0 cerradas, 1 abiertas. Correderas: 0 cerradas, 1 y 2 a cada lado
    const h = v.vol.hojas.find(h => (h.grupo || h.el) === el), yo = v; if (!h) { const l = gruposDe(el), n = estado ?? (l.some(g => v.abiertas.get(g)?.a) ? 0 : 1); for (const g of l) abrirPuertas(g, n, ya); return; } const a = v.abiertas.get(el), antes = a ? a.a : 0, n = h.corre ? 3 : 2, q = { de: antes, a: estado ?? (antes + 1) % n, k: 0 }; if (q.de === q.a) return; v.abiertas.set(el, q); const fin = () => { q.k = 1; colocarHojas(); moverToques(); if (v.calculada) { v.faltaReflejo = true; seguir(); } pinta(); v.alAbrir?.(el, q.a); };
    if (ya || matchMedia('(prefers-reduced-motion:reduce)').matches) return fin(); const t0 = performance.now(), paso = t => { if (v !== yo || v.abiertas.get(el) !== q) return; const k = Math.min(1, (t - t0) / 650); if (k >= 1) return fin(); q.k = Math.max(1e-3, k * k * (3 - 2 * k)); colocarHojas(); pinta(); requestAnimationFrame(paso); }; requestAnimationFrame(paso);
  }
  const marcas = []; function marcarPiezas(elige) { // resalta tiradores y cristales
    for (const o of marcas.splice(0)) { v.escena.remove(o); o.geometry.dispose(); } if (!elige) return pinta(); marcar(); const X = T(), E = v.vol.elementos, g = new Map(); for (const t of v.vol.tiradores.filter(elige)) { if (!g.has(t.hoja)) g.set(t.hoja, []); g.get(t.hoja).push(t); } for (const [j, l] of g) { const a = mallaTiradores(l, v.tinta); if (a) { a.userData.hoja = j; marcas.push(a); } } colocarHojas();
    for (const o of [...v.cristales, ...v.lunas]) { const el = o.userData.el, q = E.get(el); if (!q || !elige({ el, cat: Acabados.clase(q) })) continue; const m = new X.Mesh(o.geometry.clone(), v.tintaLuna ||= Object.assign(v.tinta.clone(), { side: X.DoubleSide })); v.escena.add(m); marcas.push(m); } pinta();
  }
  function marcar(elige, punto) { // resalta lo que se va a pintar y, al dividir, la primera esquina
    if (marcas.length) marcarPiezas(); if (v.marca) { v.escena.remove(v.marca); v.marca.geometry.dispose(); v.marca = null; } const X = T(), l = elige ? v.piezas.filter(elige) : []; v.tinta ||= new X.MeshBasicMaterial({ color: '#f0a024', transparent: true, opacity: .42, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const sueltas = new Map(), fijas = l.filter(q => { const j = v.vol.caras[q.i].hoja; if (j === undefined) return true; if (!sueltas.has(j)) sueltas.set(j, []); sueltas.get(j).push(q); }); if (fijas.length) v.marca = malla(fijas, { mat: v.tinta }); for (const [j, p] of sueltas) { const o = malla(p, { mat: v.tinta }); o.userData.hoja = j; marcas.push(o); } colocarHojas();
    v.bola ||= (() => { const o = new X.Mesh(new X.SphereGeometry(.035, 16, 12), new X.MeshBasicMaterial({ color: '#e36a1d', toneMapped: false, depthTest: false })); o.renderOrder = 9; v.escena.add(o); return o; })(); v.bola.visible = !!punto; if (punto) v.bola.position.set(...punto); pinta();
  }

  function exponer(poco) { // como el ojo o una cámara, se adapta a la estancia
    const { renderer: r } = v; let e = 1.4;
    if (v.calculada) { const l = [...v.medias.values()].sort((a, b) => a - b), m = v.dentro ? v.medias.get(v.dentro) ?? l[l.length >> 1] : l[Math.floor(l.length * .6)]; e = Math.max(.4, Math.min(40, (v.dentro ? 1.6 : 1) * Math.pow(m || .2, -.77))); }
    v.exposicion = e; if (!poco) r.toneMappingExposure = e; else seguir(); revelar();
  }
  function revelar() { // cielo y lámparas se ajustan a la exposición del momento
    const { renderer: r, escena } = v, e = r.toneMappingExposure; v.cielo.visible = !!v.dentro; escena.background = v.liso; escena.backgroundIntensity = 1 / e; for (const l of v.focos) l.material.color.setRGB(1, .86, .66).multiplyScalar(v.ajustes.lamparas ? 14 / e : .5 / e); pinta();
  }
  function reflejos() { // lo que reflejan suelo, cristales y metal, visto desde la estancia
    const { CubeCamera, WebGLCubeRenderTarget, HalfFloatType, PMREMGenerator, LinearMipmapLinearFilter } = T(), { escena, renderer: r, vol, camara } = v; if (!v.calculada) return;
    const c = v.dentro ? camara.position : { x: (vol.caja[0] + vol.caja[2]) / 2, y: 6, z: (vol.caja[1] + vol.caja[3]) / 2 };
    const d = v.diana.visible; v.diana.visible = false;
    const b = new WebGLCubeRenderTarget(128, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }), k = new CubeCamera(.05, 80, b), t = r.toneMapping, a = escena.environment; k.position.set(c.x, v.dentro ? 1.2 : c.y, c.z);
    { const S = v.sala, l = v.dentro > 1 ? vol.caras.filter(q => q.reg === v.dentro && q.n[1] > .5 && Acabados.tipo(q) === 'suelo') : []; S.salaMin.value.set(1, 1, 1); S.salaMax.value.set(0, 0, 0); if (l.length) { const ps = l.flatMap(q => [q.o, [0, 1, 2].map(e => q.o[e] + q.U[e] * q.w + q.V[e] * q.h)]), x = ps.map(p => p[0]), z = ps.map(p => p[2]); S.salaMin.value.set(Math.min(...x), 0, Math.min(...z)); S.salaMax.value.set(Math.max(...x), vol.H, Math.max(...z)); S.salaOjo.value.copy(k.position); } }
    escena.environment = null; r.toneMapping = T().NoToneMapping; k.update(r, escena); r.toneMapping = t; const p = new PMREMGenerator(r), e = p.fromCubemap(b.texture); escena.environment = e.texture; for (const m of v.acabados.values()) if (m.envMap) { m.envMap = null; m.needsUpdate = true; } Objetos3D.trasLuz(); v.entorno?.dispose(); v.entorno = e; v.diana.visible = d; p.dispose(); b.dispose(); a?.dispose?.();
  }

  const vistaActual = () => VISTAS.find(q => q.id === v.ajustes.vista);
  const giroCielo = () => { const q = vistaActual(); return ((q ? q.solAz : 0) - v.ajustes.sol - v.ajustes.norte - v.ajustes.giro) * Math.PI / 180; };
  function luzExterior() { // cielo y sol de la vista elegida
    const q = vistaActual(), h = v.ajustes.altura, baja = Math.min(1, h / 25 + .25), w = 32, d = new Float32Array(w * 16 * 3);
    if (q) { const b = atob(q.cielo); for (let i = 0; i < d.length; i++) d[i] = (b.charCodeAt(i) / 255) ** 2 * 8; }
    else for (let j = 0; j < 16; j++) { const y = Math.cos((j + .5) / 16 * Math.PI), k = y > 0 ? y ** .55 : Math.min(1, -y * 3), [a, b] = y > 0 ? [[.95, .98, 1], [.34, .55, .95]] : [[.62, .62, .6], [.2, .19, .17]]; for (let i = 0; i < w; i++) for (let e = 0; e < 3; e++) d[(j * w + i) * 3 + e] = a[e] + (b[e] - a[e]) * k; }
    const s = q ? q.sol : [9, 7.6, 5.9]; return { cielo: { w, h: 16, d, giro: giroCielo() }, luzSol: h > 0 ? s.map(x => x * (q ? 1 : baja)) : [0, 0, 0], sol: dirSol().toArray() };
  }
  /* Reparte los puntos entre los núcleos del procesador y va reuniendo lo que calculan. Si el navegador no deja usar varios, trabaja en ratos cortos aquí mismo. */
  async function calcular({ pasadas, lado }, avisa) {
    const yo = v; prepararLuz(Math.min(lado, v.renderer.capabilities.maxTextureSize)); const L = v.luz, { vol, malla, N } = v, caras = v.piezas.flatMap(z => { const c = vol.caras[z.i]; if (c.hoja !== undefined) return []; if (!Formas.acristalado(z.forma)) return [z]; const tumbada = Math.abs(c.U[1]) > .5; return Formas.macizo(z.forma, tumbada ? c.h : c.w, tumbada ? c.w : c.h).map(k => tumbada ? { ...z, a0: k.y0, a1: k.y1, b0: k.x0, b1: k.x1 } : { ...z, a0: k.x0, a1: k.x1, b0: k.y0, b1: k.y1 }); }), lunas = [...v.cristales, ...v.lunas].map(o => o.userData).filter(o => Cristales.de(o.tipo).luz !== 'pasa'), M = Objetos3D.escena(), q = new Float32Array((caras.length + lunas.length) * 18 + M.q.length); caras.forEach((z, i) => { const c = vol.caras[z.i]; q.set([...c.o.map((x, e) => x + c.U[e] * z.a0 + c.V[e] * z.b0), ...c.U, ...c.V, ...c.n, ...(z.f ? colorMedio(z.f).map(x => Math.min(.9, x)) : COLOR[c.mat] || COLOR.pared), z.a1 - z.a0, z.b1 - z.b0, 0], i * 18); });
    lunas.forEach((o, i) => { const t = Cristales.de(o.tipo), c = t.color ? lineal(t.color) : [.86, .88, .87]; q.set([...o.o, ...o.U, 0, 1, 0, -o.U[2], 0, o.U[0], ...c.map(x => Math.min(.9, x)), o.w, o.h, t.luz === 'difunde' ? 1 : 0], (caras.length + i) * 18); });
    q.set(M.q, (caras.length + lunas.length) * 18); const lamp = v.ajustes.lamparas ? vol.estancias.filter(e => e.reg > 1 && !e.abierta && !M.regiones.has(e.reg)) : [], escena = { n: q.length / 18, q, tono: [1, .87, .72], lamparas: new Float32Array([...lamp.flatMap(e => [e.centro[0], vol.H - .12, e.centro[1], 1.5 * Math.max(.4, Math.min(2.2, e.area / 12))]), ...vol.luces.flatMap(q => [q.o[0] + q.U[0] * q.w / 2 + q.V[0] * .12, q.o[1] - .05, q.o[2] + q.U[2] * q.w / 2 + q.V[2] * .12, .07 * q.w]), ...M.luces]), ...luzExterior() };
    const lista = []; for (let i = 0; i < N * N; i++) if (malla.puntos[i * 4 + 3] < 50) lista.push(i); const NN = N * N, propios = lista.length, sumaM = new Float32Array(M.puntos.length); for (let i = 0; i < M.puntos.length / 4; i++) lista.push(NN + i);
    const puntos = new Float32Array(NN * 4 + M.puntos.length); puntos.set(malla.puntos); puntos.set(M.puntos, NN * 4); if (malla.cual.length) { // la cara de dentro de una puerta se ve al abrirla: su luz se calcula abierta
      const M = vol.hojas.map((h, j) => h.corre ? null : giroHoja(j, { de: 0, a: 1, k: 1 })), p = new (T().Vector3)(); for (let n = 0; n < propios; n++) { const i = lista[n], c = vol.caras[malla.cual[i]], m = c.hoja !== undefined && M[c.hoja], h = m && vol.hojas[c.hoja]; if (!m || (h.tipo === 'saca' ? c.frente : c.n[0] * h.fuera[0] + c.n[2] * h.fuera[1] > -.9)) continue; p.fromArray(puntos, i * 4).applyMatrix4(m).toArray(puntos, i * 4); p.fromArray(c.n).transformDirection(m); puntos[i * 4 + 3] = p.y > .5 ? 10 : p.y < -.5 ? 11 : Math.atan2(p.z, p.x); }
    }
    const K = Math.max(1, Math.min(Vista3D.nucleos || 16, (navigator.hardwareConcurrency || 4) - 1)), total = lista.length * pasadas, trozo = k => { const n = Math.ceil((lista.length - k) / K), p = new Float32Array(n * 4); for (let i = 0; i < n; i++) p.set(puntos.subarray(lista[k + i * K] * 4, lista[k + i * K] * 4 + 4), i * 4); return p; };
    v.parar = false; v.calculando = true; const t0 = performance.now(), hechos = new Float64Array(K), listos = new Uint8Array(K), obreros = []; let vistas = 0, proxima = 0, minimo = 0, solo = false;
    const recibe = (k, m) => { const n = Math.ceil((lista.length - k) / K), sobra = m.hechos - m.pasada * n; for (let i = 0; i < n; i++) { const j = lista[k + i * K], S = j < NN ? L.suma : sumaM, z = (j < NN ? j : j - NN) * 4; S[z] = m.suma[i * 3]; S[z + 1] = m.suma[i * 3 + 1]; S[z + 2] = m.suma[i * 3 + 2]; S[z + 3] = m.pasada + (i < sobra ? 1 : 0); } };
    const cuenta = () => { const h = hechos.reduce((a, b) => a + b, 0); minimo = Math.min(...hechos.map((x, k) => Math.floor(x / Math.ceil((lista.length - k) / K)))); avisa({ parte: Math.min(1, h / total), s: (performance.now() - t0) / 1000, pasada: minimo, pasadas, N, nucleos: solo ? 1 : K }); };
    const luce = () => { v.mostrando = true; Objetos3D.recoge(sumaM); v.mostrando = false; mostrarLuz(); }, toca = () => { const s = (performance.now() - t0) / 1000; return minimo > 0 && s > proxima; }, ensena = () => { L.vueltas = Math.max(1, minimo); luce(); vistas++; proxima = (performance.now() - t0) / 1000 + Math.min(40, 5 * 2 ** vistas); };
    const acabar = () => { v.calculada = false; v.sol.intensity = 2.4; v.ambiente.intensity = 2.5; for (const m of v.materiales) { m.lightMap = null; m.userData.conLuz = false; if (m.userData.hondo) m.vertexColors = true; m.needsUpdate = true; } v.redes = null; v.mallaObj = null; Objetos3D.poner(v.plan); exponer(); };
    try {
      let bien = false;
      try { // con trabajadores
        const u = URL.createObjectURL(new Blob(["'use strict';" + motorLuz + ';(' + trabajadorLuz + ')()'], { type: 'text/javascript' })); let faltan = K, dados = 0, pide = false, parado = false;
        await new Promise((ok, no) => {
          const limite = setTimeout(() => { if (!listos.some(Boolean)) no(new Error('sin trabajadores')); }, 6000), reloj = setInterval(() => { if (v !== yo) { clearInterval(reloj); clearTimeout(limite); return ok(); } if (v.parar && !parado) { parado = true; for (const w of obreros) w.postMessage({ para: true }); } }, 100);
          for (let k = 0; k < K; k++) {
            const w = new Worker(u); obreros.push(w); w.onerror = e => { clearInterval(reloj); clearTimeout(limite); no(new Error(e.message || 'trabajador')); };
            w.onmessage = ({ data: m }) => {
              if (v !== yo) return; if (m.listo) listos[k] = 1; if (m.hechos !== undefined) { hechos[k] = m.hechos; cuenta(); } if (m.suma) { recibe(k, m); if (m.fin && !w.fin) { w.fin = true; faltan--; } else dados++; }
              if (!faltan) { clearInterval(reloj); clearTimeout(limite); return ok(); } if (pide && dados >= pide) { pide = false; ensena(); } else if (!pide && !v.parar && faltan === K && toca()) { dados = 0; pide = K; for (const o of obreros) o.postMessage({ dame: true }); }
            };
            const p = trozo(k); w.postMessage({ escena, puntos: p, base: k * 7919, pasadas }, [p.buffer]);
          }
        }).finally(() => URL.revokeObjectURL(u)); bien = true;
      } catch (e) { console.warn('Luz en un solo núcleo:', e.message); if (listos.some(Boolean)) throw e; }
      if (!bien && v === yo) { // sin trabajadores
        solo = true; hechos.fill(0); const M = motorLuz().crear(escena), P = Array.from({ length: K }, (_, k) => M.parte(trozo(k), k * 7919)), da = () => P.forEach((p, k) => recibe(k, p));
        for (let n = 1; n <= pasadas && !v?.parar && v === yo; n++) for (let k = 0; k < K && !v?.parar && v === yo; k++) for (let f = false; !f && !v?.parar && v === yo;) { f = P[k].avanzar(24, n); hechos[k] = P[k].hechos; cuenta(); await new Promise(ok => setTimeout(ok)); if (v === yo && toca()) { da(); ensena(); } }
        if (v === yo) da();
      }
      if (v !== yo) return false; cuenta(); if (minimo < 1) { acabar(); return false; } L.vueltas = minimo; luce(); return true;
    } catch (e) { if (v === yo) acabar(); throw e; } finally { for (const w of obreros) w.terminate(); if (v === yo) v.calculando = false; }
  }

  /* ---------- escena y movimiento ---------- */
  let pedido = 0; const pinta = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; if (v) { v.renderer.render(v.escena, v.camara); v.alPintar?.(v); } }); };
  function abrir(caja, plan, ajustes) {
    cerrar(); const X = T(), { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Mesh, PlaneGeometry, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, TextureLoader } = X;
    const lona = document.createElement('canvas'); lona.setAttribute('aria-label', 'Vivienda en 3D'); lona.tabIndex = 0; caja.prepend(lona);
    // Un poco más de contraste y color que el revelado neutro de la biblioteca.
    const rev = 'color = AgXOutsetMatrix * color;', C = X.ShaderChunk; if (!C.tonemapping_pars_fragment.includes('viveza')) C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(rev, 'color = pow( max( color, 0. ), vec3( 1.18 ) ); float viveza = dot( color, vec3( .2126, .7152, .0722 ) ); color = viveza + 1.22 * ( color - viveza ); ' + rev);
    let r; try { r = new WebGLRenderer({ canvas: lona, antialias: true, preserveDrawingBuffer: true }); } catch { lona.remove(); throw new Error('Este dispositivo no puede mostrar gráficos en 3D.'); }
    const gl = r.getContext(), puede = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    const movil = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4, N = Vista3D.atlas || Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), movil ? 1024 : 2048);
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = X.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = X.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    const vol = Volumen.crear(plan), malla = mallar(vol, N), escena = new Scene(), camara = new PerspectiveCamera(50, 1, .05, 200);
    v = { caja, lona, renderer: r, vol, malla, N, puede, escena, camara, plan, pieles: [], materiales: [], acabados: new Map(), texturas: new Map(), dentro: 0, mando: [0, 0], teclas: new Set(), vel: [0, 0, 0], viaje: null, focos: [], cristales: [], lunas: [], herrajes: [], leds: [], abiertas: new Map(), vidrios: new Map(), ajustes: { sol: 215, altura: 38, norte: 0, giro: 0, vista: '', lamparas: true, techo: false, ...ajustes }, plana: new OrthographicCamera(-1, 1, 1, -1, 0, 1), escenaPlana: new Scene(), lamina: new Mesh(new PlaneGeometry(2, 2)) };
    v.lamina.frustumCulled = false; v.escenaPlana.add(v.lamina);
    const at = { position: new BufferAttribute(malla.pos, 3), normal: new BufferAttribute(malla.nor, 3), color: new BufferAttribute(malla.col.filter((_, i) => i % 4 < 3), 3), uv1: new BufferAttribute(malla.uv1, 2) };
    // Los reflejos se toman desde un punto; esto los corrige para cada punto de la estancia, como si rebotaran en sus paredes.
    v.sala = { salaMin: { value: new X.Vector3() }, salaMax: { value: new X.Vector3() }, salaOjo: { value: new X.Vector3() } };
    const gira = 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', reflejo = '#ifdef USE_ENVMAP\nuniform vec3 salaMin, salaMax, salaOjo;\n#endif\n' + X.ShaderChunk.envmap_physical_pars_fragment.replace(gira, gira + ' { vec3 sp = cameraPosition - vViewPosition * mat3( viewMatrix ); if ( all( greaterThan( sp, salaMin - .06 ) ) && all( lessThan( sp, salaMax + .06 ) ) ) { vec3 sd = reflectVec + vec3( 1e-5 ), sm = max( ( salaMin - sp ) / sd, ( salaMax - sp ) / sd ); reflectVec = normalize( sp + sd * max( 0., min( sm.x, min( sm.y, sm.z ) ) ) - salaOjo ); } }');
    const sinDoble = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, v.sala); s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', reflejo); s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\n#ifdef SONDA\nattribute vec3 sonda; varying vec3 vSonda;\n#endif').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef SONDA\nvSonda = sonda;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n#ifdef SONDA\nvarying vec3 vSonda;\n#endif').replace('#include <lights_fragment_maps>', X.ShaderChunk.lights_fragment_maps.replace('vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );', '#ifdef SONDA\nvec4 lightMapTexel = vec4( vSonda, 1. );\n#else\nvec4 lightMapTexel = texture2D( lightMap, vLightMapUv );\n#endif').replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '#ifndef USE_LIGHTMAP\niblIrradiance += getIBLIrradiance( geometryNormal );\n#endif')
      // La luz guardada es lisa: se inclina un poco con el relieve para que se noten juntas y vetas.
      .replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', 'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity * clamp( 1. + .8 * dot( normal - nonPerturbedNormal, normalize( ( viewMatrix * vec4( .35, .8, .45, 0. ) ).xyz ) ), .35, 1.7 );')); }; v.materiales.push(m); return m; }; v.preparar = sinDoble;
    const oculto = new MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // da sombra y recibe los toques; lo que se ve son las pieles
    const pieza = (indice, m) => { const g = new BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(indice); const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; escena.add(o); return o; };
    v.suelo = pieza(malla.partes.suelo, oculto); v.resto = pieza(malla.partes.resto, oculto); v.techo = pieza(malla.partes.techo, oculto); v.techo.castShadow = false;
    v.fijo = pieza(malla.partes.fijo, sinDoble(new MeshStandardMaterial({ vertexColors: true, roughness: .8 }))); v.fijo.castShadow = false;
    v.tapa = pieza(malla.partes.techo, new MeshBasicMaterial({ color: '#8d9599', side: X.BackSide })); v.tapa.visible = v.tapa.castShadow = v.tapa.receiveShadow = false;
    const disco = new X.CircleGeometry(.14, 28); for (const e of vol.estancias) if (e.reg > 1 && !e.abierta) { const o = new Mesh(disco, new MeshBasicMaterial({ color: '#fff' })); o.rotation.x = Math.PI / 2; o.position.set(e.centro[0], vol.H - .006, e.centro[1]); escena.add(o); v.focos.push(o); }
    for (const o of [v.suelo, v.resto]) { o.geometry.boundsTree = new X.MeshBVH(o.geometry); o.raycast = X.acceleratedRaycast; }
    v.diana = new Mesh(new X.RingGeometry(.13, .17, 40), new MeshBasicMaterial({ color: '#e39a1d', toneMapped: false, transparent: true, opacity: .9, depthWrite: false })); v.diana.rotation.x = -Math.PI / 2; v.diana.visible = false; escena.add(v.diana);
    v.ambiente = new HemisphereLight('#ffffff', '#e9e1d6', 2.5); v.sol = new DirectionalLight('#fff1dc', 2.4); escena.add(v.ambiente, v.sol, v.sol.target); v.sol.castShadow = true; v.sol.shadow.mapSize.set(2048, 2048); v.sol.shadow.bias = -.0004; v.sol.shadow.normalBias = .02; ponerSol(); vestir();
    v.liso = new X.Color('#e9edee').multiplyScalar(1.6); fondo(); controles(); fuera(); v.vigia = new ResizeObserver(medir); v.vigia.observe(caja); medir(); exponer();
    lona.addEventListener('webglcontextlost', e => { e.preventDefault(); if (v?.lona === lona) { v.parar = true; v.perdido?.(); } });
    return { estancias: vol.estancias.filter(e => e.reg > 1), supuestas: vol.supuestas, puede, vacio: vol.vacio };
  }
  function fondo() { // esfera con la vista elegida; siempre centrada en quien mira
    const { SphereGeometry, Mesh, ShaderMaterial, BackSide } = T(), o = v.cielo = new Mesh(new SphereGeometry(60, 48, 32), new ShaderMaterial({ side: BackSide, depthWrite: false, toneMapped: false, uniforms: { foto: { value: null }, hay: { value: 0 }, giro: { value: 0 }, fuerza: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D foto; uniform float hay, giro, fuerza; varying vec3 d; ${CIELO} void main(){ vec3 n=normalize(d); vec3 c=cielo(n); if(hay>.5){ vec2 uv=vec2(fract((atan(n.x,-n.z)+giro)/6.2831853),1.-acos(clamp(n.y,-1.,1.))/3.14159265); c=textureLod(foto,uv,0.).rgb*1.18; } gl_FragColor=vec4(c*fuerza,1.); #include <colorspace_fragment>\n }`.replace('; #include', ';\n#include') }));
    o.frustumCulled = false; o.renderOrder = -10; o.onBeforeRender = (r, e, c) => { const b = r.getRenderTarget(), u = o.material.uniforms.fuerza, k = b && !b.isWebGLCubeRenderTarget ? 1 / r.toneMappingExposure : 1; if (u.value !== k) { u.value = k; o.material.uniformsNeedUpdate = true; } o.position.setFromMatrixPosition(c.matrixWorld); o.updateMatrixWorld(); o.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, o.matrixWorld); }; v.escena.add(o); ponerVista();
  }
  const fotoVista = id => Vista3D.fotos?.[id] || 'lib/vistas/' + id + '.webp';
  function ponerVista() {
    const u = v.cielo.material.uniforms, q = vistaActual(), id = q?.id || '', yo = v; u.giro.value = giroCielo(); if (v.vistaPuesta === id) return pinta(); v.vistaPuesta = id; if (!q) { u.hay.value = 0; return pinta(); }
    const X = T(); new X.TextureLoader().load(fotoVista(id), t => { if (v !== yo || v.vistaPuesta !== id) return t.dispose(); t.colorSpace = X.SRGBColorSpace; t.wrapS = X.RepeatWrapping; t.generateMipmaps = false; t.minFilter = X.LinearFilter; u.foto.value?.dispose(); u.foto.value = t; u.hay.value = 1; if (v.calculada) v.faltaReflejo = true, seguir(); pinta(); }, undefined, () => { if (v === yo && v.vistaPuesta === id) { v.vistaPuesta = null; u.hay.value = 0; v.sinVista?.(); pinta(); } });
  }
  function ponerSol() { const c = v.vol.caja, x = (c[0] + c[2]) / 2, z = (c[1] + c[3]) / 2, R = Math.hypot(c[2] - c[0], c[3] - c[1]) / 2 + 2, d = dirSol(), k = v.sol.shadow.camera; v.sol.target.position.set(x, 0, z); v.sol.position.set(x, 0, z).addScaledVector(d, R * 2.5); k.left = k.bottom = -R; k.right = k.top = R; k.near = .1; k.far = R * 5; k.updateProjectionMatrix(); v.renderer.shadowMap.needsUpdate = true; }
  function medir() { if (!v) return; const w = v.caja.clientWidth, h = v.caja.clientHeight; if (!w || !h) return; v.renderer.setSize(w, h, false); v.camara.aspect = w / h; v.camara.updateProjectionMatrix(); if (!v.dentro && !v.movida) encuadre(); pinta(); }
  function encuadre() { // la distancia justa para que quepa entera, dejando sitio a los botones de abajo
    const { Vector3 } = T(), [x0, z0, x1, z1] = v.vol.caja, x = (x0 + x1) / 2, z = (z0 + z1) / 2, dir = new Vector3(.06, .95, .34).normalize(), c = v.camara, q = new Vector3();
    let m = null; c.updateProjectionMatrix();
    for (let t = -.1; t < .2; t += .02) for (let d = 4, zt = z + t * (z1 - z0); d < (m?.d || 90); d *= 1.03) { c.position.set(x, 0, zt).addScaledVector(dir, d); c.lookAt(x, 0, zt); c.updateMatrixWorld(); let bien = true; for (const a of [x0, x1]) for (const b of [z0, z1]) for (const y of [0, v.vol.H]) { q.set(a, y, b).project(c); if (Math.abs(q.x) > .94 || q.y > .94 || q.y < -.82 || q.z > 1) bien = false; } if (bien) { m = { d, zt }; break; } }
    m ||= { d: 90, zt: z }; v.orbita.target.set(x, 0, m.zt); c.position.set(x, 0, m.zt).addScaledVector(dir, m.d); v.orbita.update(); v.movida = false;
  }
  function fuera() { v.dentro = 0; v.viaje = null; v.vel.fill(0); v.faltaReflejo = false; v.movida = false; v.camara.fov = 45; v.camara.updateProjectionMatrix(); v.orbita.enabled = true; encuadre(); if (v.calculada) reflejos(); exponer(); v.cambio?.(0); }
  function mirar() { const c = v.camara, p = Math.cos(v.cabeceo); c.lookAt(c.position.x + Math.sin(v.rumbo) * p, c.position.y + Math.sin(v.cabeceo), c.position.z - Math.cos(v.rumbo) * p); pinta(); }
  const zona = (x, z) => v.vol.estancias.find(e => e.reg > 1 && e.reg === v.vol.region(x, z));
  function colocar(x, z) { // en los umbrales se mantiene la última estancia
    const e = zona(x, z), antes = v.dentro; v.camara.position.set(x, OJOS, z); if (e || !antes) v.dentro = e?.reg || 1; if (antes !== v.dentro) { if (v.calculada) { v.faltaReflejo = true; exponer(antes > 0); } else exponer(); v.cambio?.(v.dentro); }
  }
  function entrar(x, z, rumbo) {
    v.viaje = null; v.orbita.enabled = false; if (!v.dentro) { v.camara.fov = v.camara.aspect < 1 ? 80 : 62; v.camara.updateProjectionMatrix(); } if (rumbo !== undefined) { v.rumbo = rumbo; v.cabeceo = -.06; } colocar(x, z); mirar(); seguir();
  }
  /* Andar: la velocidad crece y frena poco a poco, y al rozar una pared se desliza por ella. */
  const PASO = 1.7, CUERPO = .2;
  function libre(x, z, dx, dz) { // ¿cabe una persona al avanzar? Se mira a la altura de la cadera y del pecho
    const { Raycaster, Vector3 } = T(), L = Math.hypot(dx, dz); if (L < 1e-6) return true; const u = new Vector3(dx / L, 0, dz / L), lado = [-u.z * CUERPO * .8, u.x * CUERPO * .8];
    for (const y of [.4, 1.2]) for (const k of [-1, 0, 1]) { const q = new Raycaster(new Vector3(x + lado[0] * k, y, z + lado[1] * k), u, 0, L + CUERPO); q.firstHitOnly = true; if (q.intersectObjects([v.resto, ...v.cristales], false).length) return false; } return true;
  }
  function empujar(dx, dz) { const c = v.camara.position; if (libre(c.x, c.z, dx, dz)) colocar(c.x + dx, c.z + dz); else { if (dx && libre(c.x, c.z, dx, 0)) colocar(c.x + dx, c.z); if (dz && libre(c.x, c.z, 0, dz)) colocar(c.x, c.z + dz); } }
  function viajar(x, z) { // se desliza hasta el punto tocado
    const c = v.camara.position, d = Math.hypot(x - c.x, z - c.z); if (d < .05) return; if (matchMedia('(prefers-reduced-motion:reduce)').matches) return entrar(x, z); v.viaje = { x0: c.x, z0: c.z, x, z, t: 0, dura: Math.max(.45, Math.min(2.2, d / 2.6)) }; seguir();
  }
  function seguir() { if (v && !v.marcha) { v.marcha = true; v.antes = performance.now(); requestAnimationFrame(tic); } }
  function tic(ahora) {
    if (!v) return; const dt = Math.min(.05, Math.max(0, (ahora - v.antes) / 1000)); v.antes = ahora; const m = v.mando, t = v.teclas, si = (...k) => k.some(x => t.has(x)) ? 1 : 0; let mueve = false;
    if (v.dentro) {
      const f = Math.max(-1, Math.min(1, si('w', 'arrowup') - si('s', 'arrowdown') - m[1])), l = Math.max(-1, Math.min(1, si('d') - si('a') + m[0])), g = si('arrowright', 'e') - si('arrowleft', 'q'), k = 1 - Math.exp(-dt * 9), rapido = si('shift') ? 1.8 : 1;
      if (f || l) v.viaje = null; v.vel[0] += (f * PASO * rapido - v.vel[0]) * k; v.vel[1] += (l * PASO * rapido - v.vel[1]) * k; v.vel[2] += (g * 1.9 - v.vel[2]) * k;
      if (Math.hypot(...v.vel) > .02) { mueve = true; const [a, b, c] = v.vel; v.rumbo += c * dt; const n = Math.sin(v.rumbo), o = Math.cos(v.rumbo); empujar((n * a + o * b) * dt, (-o * a + n * b) * dt); mirar(); } else v.vel.fill(0);
      if (f || l || g) mueve = true;
      if (v.viaje) { const q = v.viaje; q.t = Math.min(1, q.t + dt / q.dura); const e = q.t * q.t * (3 - 2 * q.t); colocar(q.x0 + (q.x - q.x0) * e, q.z0 + (q.z - q.z0) * e); mirar(); mueve = true; if (q.t >= 1) v.viaje = null; }
    }
    const R = v.renderer, falta = Math.log(v.exposicion / R.toneMappingExposure); if (Math.abs(falta) > .01) { R.toneMappingExposure *= Math.exp(falta * (1 - Math.exp(-dt * 4))); revelar(); mueve = true; }
    if (!mueve && v.faltaReflejo) { v.faltaReflejo = false; reflejos(); pinta(); }
    if (mueve) requestAnimationFrame(tic); else v.marcha = false;
  }
  function irA(id) { // entra por el lado desde el que se ve más estancia
    const e = v.vol.estancias.find(q => q.id === id); if (!e) return fuera(); const { Raycaster, Vector3 } = T(), rayo = new Raycaster(), largo = (x, z, a) => { rayo.set(new Vector3(x, 1.2, z), new Vector3(Math.sin(a), 0, -Math.cos(a))); return rayo.intersectObjects([v.resto, ...v.cristales], false)[0]?.distance ?? 12; }; let m = null;
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = Math.min(9, largo(...e.centro, a)); if (!m || d > m.d) m = { a, d }; } let k = Math.max(0, m.d - .45); while (k > .05 && v.vol.region(e.centro[0] + Math.sin(m.a) * k, e.centro[1] - Math.cos(m.a) * k) !== e.reg) k -= .1; k = Math.max(0, k); entrar(e.centro[0] + Math.sin(m.a) * k, e.centro[1] - Math.cos(m.a) * k, m.a + Math.PI); if (v.calculada) { v.faltaReflejo = false; reflejos(); exponer(); }
  }
  function controles() {
    const { OrbitControls, Raycaster, Vector2 } = T(), c = v.lona, o = v.orbita = new OrbitControls(v.camara, c); o.maxPolarAngle = 1.5; o.minDistance = 2; o.maxDistance = 90; o.addEventListener('change', pinta); o.addEventListener('start', () => { v.movida = true; });
    const dedos = new Map(); let ini = null, sep = 0, lleva = false; // lleva: se está arrastrando un objeto
    const tocar = e => { const b = c.getBoundingClientRect(), r = new Raycaster(); r.firstHitOnly = true; r.setFromCamera(new Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), v.camara); const h = r.intersectObjects([v.suelo, v.resto, ...(v.dentro ? [v.techo, ...v.cristales] : [])], false)[0]; const k = v.herrajes.length ? r.intersectObjects(v.herrajes, false).sort((a, b) => a.distance - b.distance)[0] : null; if (k && (!h || k.distance < h.distance + .02)) { const t = k.object.userData.de[k.faceIndex]; return [t.i, k.point.toArray(), { el: t.el, hoja: t.hoja, parte: t.geo ? t.cat : 'tirador' }]; }
      if (!h) return null; const P = h.point.toArray(); if (v.cristales.includes(h.object)) { const d = r.ray.direction, el = h.object.userData.el, i = el ? v.vol.caras.findIndex(k => k.el === el && k.lado && k.cat !== 'marco' && k.n[0] * d.x + k.n[2] * d.z < 0) : -1; return v.vol.elementos.has(el) ? [i, P, { el, parte: 'cristal' }] : null; }
      const i = Math.floor(h.face.a / 4), q = v.vol.caras[i], id = q.frente ? Acabados.forma(v.plan, q) : ''; if (Formas.acristalado(id)) { const { H, w, h: alto } = horizontal(q), x = P.reduce((s, p, e) => s + (p - q.o[e]) * H[e], 0), y = P[1] - q.o[1]; if (Formas.huecos(id, w, alto).some(z => x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1)) return [i, P, { el: q.el, parte: 'cristal' }]; } return [i, P]; };
    const punto = e => { const b = c.getBoundingClientRect(), r = new Raycaster(); r.firstHitOnly = true; r.setFromCamera(new Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), v.camara); const h = r.intersectObjects([v.suelo, v.resto, ...(v.dentro ? v.cristales : []), ...(v.tapa.visible ? [v.tapa] : [])], false)[0]; if (!h) return null; const n = h.face.normal, suelo = n.y > .5 && h.point.y < .05; return { suelo, x: h.point.x + (suelo ? 0 : n.x * Math.sign(-n.dot(r.ray.direction)) * .7), z: h.point.z + (suelo ? 0 : n.z * Math.sign(-n.dot(r.ray.direction)) * .7) }; };
    c.addEventListener('pointerdown', e => { c.focus({ preventScroll: true }); v.viaje = null; v.diana.visible = false; dedos.set(e.pointerId, [e.clientX, e.clientY]); ini = dedos.size === 1 ? [e.clientX, e.clientY, 0] : null; lleva = v.dentro && dedos.size === 1 && v.modoObj?.coge(e) || false; if (v.dentro) c.setPointerCapture(e.pointerId); if (dedos.size === 2) { const [a, b] = [...dedos.values()]; sep = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    c.addEventListener('touchend', e => { if ((v?.alTocar || v?.modoObj) && e.cancelable) e.preventDefault(); }, { passive: false }); // que el mismo toque no pulse el panel que se abre debajo
    c.addEventListener('pointermove', e => { const p = dedos.get(e.pointerId); if (!p) { if (v.dentro && !v.alTocar && !v.modoObj && e.pointerType === 'mouse') { const h = punto(e), d = v.diana; d.visible = !!h?.suelo; if (h) d.position.set(h.x, .012, h.z); c.style.cursor = h?.suelo ? 'pointer' : ''; pinta(); } return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (ini) ini[2] += Math.hypot(dx, dy); if (lleva && dedos.size === 1) { if (!ini || ini[2] >= 8) v.modoObj?.lleva(e); return; } if (!v.dentro) return;
      if (dedos.size === 2) { const [a, b] = [...dedos.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); zum(sep / s); sep = s; return; } const k = v.camara.fov / 57 / c.clientHeight * 1.1; v.rumbo -= dx * k; v.cabeceo = Math.max(-1.3, Math.min(1.3, v.cabeceo + dy * k)); mirar(); });
    const zum = k => { v.camara.fov = Math.max(25, Math.min(95, v.camara.fov * k)); v.camara.updateProjectionMatrix(); pinta(); };
    c.addEventListener('wheel', e => { if (v.dentro) { e.preventDefault(); zum(e.deltaY > 0 ? 1.06 : .94); } }, { passive: false });
    const sube = e => {
      dedos.delete(e.pointerId); const corto = e.type === 'pointerup' && ini && ini[2] < 8; ini = null; if (lleva) { lleva = false; if (!corto) return v.modoObj?.deja(e.type === 'pointerup'); } if (corto && v.modoObj) return v.modoObj.toca(e); if (corto && v.alTocar) { const q = tocar(e); if (q) v.alTocar(...q); return; } if (corto && v.dentro && v.vol.hojas.length) { const q = tocar(e), k = q && q[0] >= 0 && v.vol.caras[q[0]], j = q?.[2]?.hoja ?? k?.hoja, el = v.vol.hojas[j]?.grupo || q?.[2]?.el || k && (k.hoja !== undefined || k.cat === 'interior') && k.el; if (el && v.vol.elementos.get(el)?.tipo === 'cocina') { /* solo se abre el frente tocado */ } else if (el && seAbre(el)) return abrirPuertas(el); } const h = corto ? punto(e) : null; if (!h) return;
      if (!v.dentro) { const q = h.suelo && zona(h.x, h.z); if (q) irA(q.id); } else if (zona(h.x, h.z) || h.suelo) viajar(h.x, h.z);
    };
    c.addEventListener('pointerup', sube); c.addEventListener('pointercancel', sube); c.addEventListener('pointerleave', () => { if (v && v.diana.visible) { v.diana.visible = false; pinta(); } });
    const teclas = ['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'], baja = e => { if (!v?.dentro || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'escape') return fuera(); if (teclas.includes(k)) { v.teclas.add(k); if (k !== 'shift') e.preventDefault(); seguir(); } };
    v.oyentes = [['keydown', baja], ['keyup', e => v?.teclas.delete(e.key.toLowerCase())], ['blur', () => v?.teclas.clear()]]; for (const [n, f] of v.oyentes) addEventListener(n, f);
  }
  function ajustar(a) { Object.assign(v.ajustes, a); if ('techo' in a) { v.tapa.visible = a.techo; } if (['sol', 'altura', 'norte', 'giro', 'vista'].some(k => k in a)) { ponerSol(); ponerVista(); } exponer(); }
  function cerrar() {
    if (!v) return; Objetos3D.olvida(); const x = v; v = null; x.parar = true; for (const [n, f] of x.oyentes || []) removeEventListener(n, f); x.vigia?.disconnect(); x.orbita?.dispose(); for (const k of x.luz ? ['a', 'c', 'd', 'medida', 'puntos', 'ts', 'limpia', 'mide'] : []) x.luz[k].dispose();
    x.entorno?.dispose(); x.cielo?.material.uniforms.foto.value?.dispose(); for (const p of x.texturas.values()) p.then(t => t.dispose(), () => {}); x.escena.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); x.renderer.dispose(); x.renderer.forceContextLoss(); x.lona.remove();
  }
  return { pinta, estudio, iluminar, colorMedio, medidaDe, ponerAcabado, abrir, abrirPuertas, seAbre, situar: q => { entrar(q.x, q.z, q.rumbo); v.cabeceo = q.cabeceo; for (const [el, n] of q.abiertas || []) if (n && seAbre(el)) abrirPuertas(el, n, true); mirar(); if (v.calculada) reflejos(); }, get sitio() { return v?.dentro ? { x: v.camara.position.x, z: v.camara.position.z, rumbo: v.rumbo, cabeceo: v.cabeceo, abiertas: [...v.abiertas].map(([el, q]) => [el, q.a]) } : null; }, cerrar, calcular, vestir, marcar, marcarPiezas, irA, fuera, ajustar, mover: (x, y) => { if (v) { v.mando = [x, y]; seguir(); } }, ponerse: (x, z) => { if (v?.dentro && zona(x, z)) entrar(x, z); }, alPintar: f => { if (v) v.alPintar = f; }, parar: () => { if (v) v.parar = true; }, get estado() { return v; } };
})();
