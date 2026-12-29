'use strict';
/* Vista en 3D. Dibuja los volúmenes de volumen.js y calcula la luz en el propio dispositivo:
   reparte todas las superficies en una imagen (atlas) y, en cada punto, sigue rayos de luz con la tarjeta gráfica. */
const Vista3D = (() => {
  const T = () => window.Tres;
  // Color de cada material, en valores lineales; el del suelo es la media de su textura.
  const COLOR = { suelo: [.33, .216, .125], terraza: [.42, .36, .3], techo: [.86, .85, .83], pared: [.82, .81, .785], exterior: [.62, .56, .49], corte: [.07, .085, .1], armario: [.78, .76, .72], puerta: [.76, .74, .7], pvc: [.82, .82, .81], aluminio: [.09, .095, .1], metal: [.45, .43, .4] };
  const MADERA = 1.7, OJOS = 1.6; // metros que mide la textura y altura de la vista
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
    const { caras } = vol, grupos = laminas(caras), d = atlas(grupos, N), n = caras.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), col = new Float32Array(n * 16), uv = new Float32Array(n * 8), uv1 = new Float32Array(n * 8), puntos = new Float32Array(N * N * 4), exacto = new Uint8Array(N * N), partes = { suelo: [], techo: [], resto: [] }, zonas = new Map(), ESQ = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 3; i < puntos.length; i += 4) puntos[i] = 100;
    for (const q of grupos) for (const i of q.caras) {
      const c = caras[i], k = COLOR[c.mat] || COLOR.pared, en = p => { const v = [0, 1, 2].map(e => p[e] - q.P[e]), s = (v[0] * q.A[0] + v[1] * q.A[1] + v[2] * q.A[2]) / q.w, u = (v[0] * q.B[0] + v[1] * q.B[1] + v[2] * q.B[2]) / q.h; return q.giro ? [u * (q.a - 1), s * (q.b - 1)] : [s * (q.a - 1), u * (q.b - 1)]; }; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      ESQ.forEach(([a, b], j) => { // medio milímetro de solape: sin él se ven puntos de luz en las juntas
        const p = [0, 1, 2].map(e => c.o[e] + c.U[e] * (a * c.w + (a - .5) * .001) + c.V[e] * (b * c.h + (b - .5) * .001)), t = i * 4 + j, [x, y] = en([0, 1, 2].map(e => c.o[e] + c.U[e] * a * c.w + c.V[e] * b * c.h));
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        pos.set(p, t * 3); nor.set(c.n, t * 3); col.set([...k, c.reg], t * 4); uv.set([p[0] / MADERA, p[2] / MADERA], t * 2); uv1.set([(q.x + .5 + x) / N, (q.y + .5 + y) / N], t * 2);
      });
      const g = c.mat === 'suelo' ? partes.suelo : c.mat === 'techo' ? partes.techo : partes.resto, t = i * 4; g.push(t, t + 1, t + 2, t, t + 2, t + 3);
      const w = c.n[1] > .5 ? 10 : c.n[1] < -.5 ? 11 : Math.atan2(c.n[2], c.n[0]), m = Math.min(.002, c.w * .2, c.h * .2), O = en(c.o), eu = en([0, 1, 2].map(e => c.o[e] + c.U[e] * c.w)), ev = en([0, 1, 2].map(e => c.o[e] + c.V[e] * c.h)), tumbada = Math.abs(eu[0] - O[0]) > Math.abs(eu[1] - O[1]), dx = x1 - x0 || 1, dy = y1 - y0 || 1, e = 1e-4;
      for (let y = Math.max(-1, Math.floor(y0 + e) - 1); y <= Math.min(q.b, Math.ceil(y1 - e) + 1); y++) for (let x = Math.max(-1, Math.floor(x0 + e) - 1); x <= Math.min(q.a, Math.ceil(x1 - e) + 1); x++) {
        const z = (q.y + y) * N + q.x + x, bien = x >= x0 - e && x <= x1 + e && y >= y0 - e && y <= y1 + e; if (exacto[z] || !bien && puntos[z * 4 + 3] < 50) continue; if (bien) exacto[z] = 1;
        let fx = Math.max(0, Math.min(1, (x - x0) / dx)), fy = Math.max(0, Math.min(1, (y - y0) / dy)); if ((tumbada ? eu : ev)[0] < O[0]) fx = 1 - fx; if ((tumbada ? ev : eu)[1] < O[1]) fy = 1 - fy;
        const s = m + (tumbada ? fx : fy) * (c.w - 2 * m), u = m + (tumbada ? fy : fx) * (c.h - 2 * m); for (let j = 0; j < 3; j++) puntos[z * 4 + j] = c.o[j] + c.U[j] * s + c.V[j] * u; puntos[z * 4 + 3] = w;
        if (bien && c.reg > 1 && (c.mat === 'suelo' || c.mat === 'pared') && (Math.random() < .05 || !zonas.has(c.reg))) { if (!zonas.has(c.reg)) zonas.set(c.reg, []); zonas.get(c.reg).push([q.x + x, q.y + y]); }
      }
    }
    return { pos, nor, col, uv, uv1, puntos, partes, zonas, densidad: d };
  }

  /* ---------- cálculo de luz ---------- */
  const VERT = 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }';
  const FRAG_LUZ = () => { const G = T().BVHShaderGLSL; return `precision highp float; precision highp int; precision highp sampler2D; precision highp isampler2D; precision highp usampler2D;
${G.common_functions}
${G.bvh_struct_definitions}
${G.bvh_ray_functions}
uniform BVH bvh; uniform sampler2D colores, puntos, antes; uniform int vuelta, nLamparas; uniform vec3 sol, luzSol; uniform vec4 lamparas[24]; uniform vec3 tono; out vec4 sale;
uvec4 s; void mezcla(){ s=s*1664525u+1013904223u; s.x+=s.y*s.w; s.y+=s.z*s.x; s.z+=s.x*s.y; s.w+=s.y*s.z; s^=s>>16u; s.x+=s.y*s.w; s.y+=s.z*s.x; s.z+=s.x*s.y; s.w+=s.y*s.z; }
vec4 azar(){ mezcla(); return vec4(s)/4294967296.; }
${CIELO}
vec3 normalDe(float w){ return w>10.5?vec3(0,-1,0):w>9.?vec3(0,1,0):vec3(cos(w),0.,sin(w)); }
bool corta(vec3 o,vec3 d,out uvec4 cara,out vec3 n,out vec3 b,out float t){ float l=1.; return bvhIntersectFirstHit(bvh,o,d,cara,n,b,l,t); }
bool tapado(vec3 o,vec3 d,float hasta){ uvec4 f; vec3 n,b; float t=1e9; return corta(o,d,f,n,b,t)&&t<hasta; }
vec3 directa(vec3 p,vec3 n){ // sol y una lámpara elegida según lo que aporta
  vec4 r=azar(); vec3 e=vec3(0.); float a=6.2831853*r.x, q=.014*sqrt(r.y); vec3 t=normalize(cross(sol,vec3(.31,.2,.93))), d=normalize(sol+q*(cos(a)*t+sin(a)*cross(sol,t)));
  float c=dot(n,d); if(c>0.&&luzSol.x>0.&&!tapado(p,d,1e8)) e+=luzSol*c;
  float total=0., peso=0.; int cual=-1;
  for(int i=0;i<nLamparas;i++){ vec3 l=lamparas[i].xyz-p; float k=dot(l,l), w=lamparas[i].w*max(0.,dot(n,l))/(max(k,.05)*sqrt(k)); if(w<=0.) continue; total+=w; if(r.z*total<w){ cual=i; peso=w; r.z=r.z*total/w; } else r.z=(r.z*total-w)/(total-w); }
  if(cual>=0){ vec4 z=azar(); vec3 l=lamparas[cual].xyz+(z.xyz-.5)*vec3(.24,.04,.24)-p; float k=length(l); if(!tapado(p,l/k,k-.01)) e+=tono*total; }
  return e/3.14159265; }
void main(){
  ivec2 xy=ivec2(gl_FragCoord.xy); vec4 pt=texelFetch(puntos,xy,0); vec4 previo=texelFetch(antes,xy,0); if(vuelta==0) previo=vec4(0.); if(pt.w>50.){ sale=vec4(0.); return; }
  s=uvec4(uint(xy.x),uint(xy.y),uint(vuelta),uint(xy.x*7+xy.y*13)); mezcla();
  vec3 n=normalDe(pt.w), p=pt.xyz+n*.0015, fuerza=vec3(1.), luz=vec3(0.);
  for(int b=0;b<7;b++){
    vec3 l=fuerza*directa(p,n); float g=max(l.r,max(l.g,l.b)); if(b>0&&g>2.) l*=2./g; luz+=l; vec4 r=azar(); float a=6.2831853*r.x, q=sqrt(r.y); vec3 t=normalize(abs(n.y)>.5?cross(n,vec3(1,0,0)):cross(n,vec3(0,1,0))), d=normalize(q*(cos(a)*t+sin(a)*cross(n,t))+sqrt(max(0.,1.-r.y))*n);
    uvec4 cara; vec3 m,bari; float dist=1e9; if(!corta(p,d,cara,m,bari,dist)){ luz+=fuerza*cielo(d); break; }
    fuerza*=textureSampleBarycoord(colores,bari,cara.xyz).rgb; if(b>2){ float k=min(.95,max(fuerza.r,max(fuerza.g,fuerza.b))); if(r.z>k) break; fuerza/=k; }
    n=dot(m,d)>0.?-m:m; p=p+d*dist+n*.0015; }
  if(any(isnan(luz))||any(isinf(luz))) luz=vec3(0.); float tope=max(luz.r,max(luz.g,luz.b)); if(tope>30.) luz*=30./tope;
  sale=previo+vec4(luz,1.); }`; };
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

  function prepararLuz() {
    const { MeshBVH, SAH, MeshBVHUniformStruct, FloatVertexAttributeTexture, BufferGeometry, BufferAttribute, DataTexture, WebGLRenderTarget, FloatType, HalfFloatType, RGBAFormat, NearestFilter, LinearFilter, Vector3 } = T(), { malla, N } = v;
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(malla.pos, 3)); g.setIndex(new BufferAttribute(new Uint32Array([...malla.partes.suelo, ...malla.partes.techo, ...malla.partes.resto]), 1));
    const color = new BufferAttribute(malla.col, 4), bvh = new MeshBVH(g, { maxLeafTris: 3, strategy: SAH }), U = new MeshBVHUniformStruct(); U.updateFrom(bvh); const colores = new FloatVertexAttributeTexture(); colores.updateFrom(color);
    const puntos = new DataTexture(malla.puntos, N, N, RGBAFormat, FloatType); puntos.needsUpdate = true;
    const lienzo = (tipo, f) => new WebGLRenderTarget(N, N, { type: tipo, format: RGBAFormat, minFilter: f, magFilter: f, depthBuffer: false, generateMipmaps: false });
    const zonas = [...malla.zonas], M = 64, sitios = new Float32Array(M * Math.max(1, zonas.length) * 4); zonas.forEach(([, l], j) => { for (let i = 0; i < M; i++) { const p = l[Math.floor(Math.random() * l.length)]; sitios.set([p[0], p[1], 1, 0], (j * M + i) * 4); } });
    const ts = new DataTexture(sitios, M, Math.max(1, zonas.length), RGBAFormat, FloatType); ts.needsUpdate = true;
    v.luz = { geo: g, U, colores, puntos, a: lienzo(FloatType, NearestFilter), b: lienzo(FloatType, NearestFilter), c: lienzo(HalfFloatType, LinearFilter), d: lienzo(HalfFloatType, LinearFilter), zonas, M, ts, medida: new WebGLRenderTarget(M, Math.max(1, zonas.length), { type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false }), vueltas: 0,
      calc: pantalla(FRAG_LUZ(), { bvh: { value: U }, colores: { value: colores }, puntos: { value: puntos }, antes: { value: null }, vuelta: { value: 0 }, nLamparas: { value: 0 }, lamparas: { value: Array.from({ length: 24 }, () => new (T().Vector4)()) }, tono: { value: new Vector3(1, .87, .72) }, sol: { value: new Vector3() }, luzSol: { value: new Vector3() } }),
      limpia: pantalla(FRAG_LIMPIA, { luz: { value: null }, puntos: { value: puntos }, paso: { value: 1 }, margen: { value: 1 }, tamano: { value: 1 / malla.densidad / .3 } }), mide: pantalla(FRAG_MIDE, { luz: { value: null }, sitios: { value: ts } }) };
  }
  const dirSol = () => { const a = v.ajustes.sol * Math.PI / 180, h = v.ajustes.altura * Math.PI / 180; return new (T().Vector3)(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)); };

  function mostrarLuz() { // limpia el grano, mide cada estancia y aplica el resultado
    const L = v.luz, n = L.vueltas; L.c.texture.channel = L.d.texture.channel = 1; let de = L.a.texture; const pasos = [1, 2, 4, 8]; let ida = L.c, vuelta = L.d;
    pasos.forEach((p, i) => { L.limpia.uniforms.luz.value = de; L.limpia.uniforms.paso.value = p; L.limpia.uniforms.margen.value = Math.max(.04, Math.min(2, 5 / Math.sqrt(n))) / (1 + i * .6); pasar(L.limpia, ida); de = ida.texture; [ida, vuelta] = [vuelta, ida]; });
    L.mide.uniforms.luz.value = de; pasar(L.mide, L.medida); const h = L.zonas.length; const z = new Float32Array(L.M * Math.max(1, h) * 4); v.renderer.readRenderTargetPixels(L.medida, 0, 0, L.M, Math.max(1, h), z);
    v.medias = new Map(L.zonas.map(([k], j) => { let t = 0; for (let i = 0; i < L.M; i++) { const q = (j * L.M + i) * 4; t += Math.log(1e-4 + z[q] * .3 + z[q + 1] * .59 + z[q + 2] * .11); } return [k, Math.exp(t / L.M)]; }));
    for (const m of v.materiales) { m.lightMap = de; m.lightMapIntensity = Math.PI; if (!m.userData.conLuz) { m.userData.conLuz = true; m.needsUpdate = true; } }
    v.calculada = true; v.sol.intensity = v.ambiente.intensity = 0; reflejos(); exponer();
  }
  function exponer(poco) { // como el ojo o una cámara, se adapta a la estancia
    const { renderer: r, escena } = v; let e = 1;
    if (v.calculada) { const l = [...v.medias.values()].sort((a, b) => a - b), m = v.dentro ? v.medias.get(v.dentro) ?? l[l.length >> 1] : l[Math.floor(l.length * .6)]; e = Math.max(.4, Math.min(40, (v.dentro ? 1.6 : 1) * Math.pow(m || .2, -.77))); }
    v.exposicion = e; if (!poco) r.toneMappingExposure = e; else seguir(); revelar();
  }
  function revelar() { // cielo y lámparas se ajustan a la exposición del momento
    const { renderer: r, escena } = v, e = r.toneMappingExposure; escena.background = v.dentro ? v.cieloCubo.texture : v.liso; escena.backgroundIntensity = !v.dentro ? 1 / e : v.calculada ? Math.min(1, 5 / e) : 1; for (const l of v.focos) l.material.color.setRGB(1, .86, .66).multiplyScalar(v.ajustes.lamparas ? 14 / e : .5 / e); pinta();
  }
  function reflejos() { // lo que reflejan suelo, cristales y metal, visto desde la estancia
    const { CubeCamera, WebGLCubeRenderTarget, HalfFloatType, PMREMGenerator, LinearMipmapLinearFilter } = T(), { escena, renderer: r, vol, camara } = v; if (!v.calculada) return;
    const c = v.dentro ? camara.position : { x: (vol.caja[0] + vol.caja[2]) / 2, y: 6, z: (vol.caja[1] + vol.caja[3]) / 2 };
    const d = v.diana.visible; v.diana.visible = false;
    const b = new WebGLCubeRenderTarget(128, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }), k = new CubeCamera(.05, 80, b), t = r.toneMapping, a = escena.environment; k.position.set(c.x, v.dentro ? 1.2 : c.y, c.z);
    escena.environment = null; r.toneMapping = T().NoToneMapping; k.update(r, escena); r.toneMapping = t; const p = new PMREMGenerator(r), e = p.fromCubemap(b.texture); escena.environment = e.texture; v.entorno?.dispose(); v.entorno = e; v.diana.visible = d; p.dispose(); b.dispose(); a?.dispose?.();
  }

  // Trabaja por franjas y espera a que la tarjeta gráfica termine cada una, para no bloquear el dispositivo.
  async function calcular(vueltas, avisa) {
    const { Vector3 } = T(), gl = v.renderer.getContext(), yo = v; if (!v.luz) prepararLuz(); const L = v.luz, U = L.calc.uniforms, { N } = v;
    U.sol.value.copy(dirSol()); const alto = v.ajustes.altura; U.luzSol.value.copy(alto > 0 ? new Vector3(1, .84, .66).multiplyScalar(9 * Math.min(1, alto / 25 + .25)) : new Vector3());
    const lamp = v.ajustes.lamparas ? v.vol.estancias.filter(e => e.reg > 1 && !e.abierta).slice(0, 24) : []; U.nLamparas.value = lamp.length; lamp.forEach((e, i) => U.lamparas.value[i].set(e.centro[0], v.vol.H - .12, e.centro[1], 1.5 * Math.max(.4, Math.min(2.2, e.area / 12))));
    L.vueltas = 0; v.parar = false; v.calculando = true; let franja = 32, ultimo = performance.now(); const t0 = ultimo; const siguiente = () => new Promise(ok => requestAnimationFrame(ok));
    try {
      while (L.vueltas < vueltas && !v?.parar && v === yo) {
        U.antes.value = L.a.texture; U.vuelta.value = L.vueltas;
        for (let y = 0; y < N && !v?.parar && v === yo;) {
          const h = Math.min(franja, N - y); L.b.scissorTest = true; L.b.scissor.set(0, y, N, h); const t = performance.now(); pasar(L.calc, L.b); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
          let q; do { await siguiente(); if (v !== yo) return false; q = gl.clientWaitSync(f, 0, 0); } while (q === gl.TIMEOUT_EXPIRED); gl.deleteSync(f); if (gl.isContextLost()) throw new Error('contexto');
          y += h; franja = Math.max(4, Math.min(N, Math.round(h * Math.max(.5, Math.min(2, 45 / (performance.now() - t))))));
        }
        if (v !== yo) return false; if (v.parar) break;
        [L.a, L.b] = [L.b, L.a]; L.vueltas++; const s = (performance.now() - t0) / 1000; avisa(L.vueltas, vueltas, s, N);
        if ([4, 16].includes(L.vueltas) || performance.now() - ultimo > 6000 && L.vueltas > 4) { ultimo = performance.now(); mostrarLuz(); }
      }
      if (v === yo && L.vueltas) { mostrarLuz(); return true; } return false;
    } finally { if (v === yo) v.calculando = false; }
  }

  /* ---------- escena y movimiento ---------- */
  let pedido = 0; const pinta = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; if (v) { v.renderer.render(v.escena, v.camara); v.alPintar?.(v); } }); };
  function abrir(caja, plan) {
    cerrar(); const X = T(), { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Mesh, PlaneGeometry, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, TextureLoader } = X;
    const lona = document.createElement('canvas'); lona.setAttribute('aria-label', 'Vivienda en 3D'); lona.tabIndex = 0; caja.prepend(lona);
    // Un poco más de contraste y color que el revelado neutro de la biblioteca.
    const rev = 'color = AgXOutsetMatrix * color;', C = X.ShaderChunk; if (!C.tonemapping_pars_fragment.includes('viveza')) C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(rev, 'color = pow( max( color, 0. ), vec3( 1.18 ) ); float viveza = dot( color, vec3( .2126, .7152, .0722 ) ); color = viveza + 1.22 * ( color - viveza ); ' + rev);
    let r; try { r = new WebGLRenderer({ canvas: lona, antialias: true, preserveDrawingBuffer: true }); } catch { lona.remove(); throw new Error('Este dispositivo no puede mostrar gráficos en 3D.'); }
    const gl = r.getContext(), puede = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    const movil = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) < 4, N = Vista3D.atlas || Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), movil ? 1024 : 2048);
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = X.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = X.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    const vol = Volumen.crear(plan), malla = mallar(vol, N), escena = new Scene(), camara = new PerspectiveCamera(50, 1, .05, 200);
    v = { caja, lona, renderer: r, vol, malla, N, puede, escena, camara, dentro: 0, mando: [0, 0], teclas: new Set(), vel: [0, 0, 0], viaje: null, focos: [], cristales: [], materiales: [], ajustes: { sol: 215, altura: 38, lamparas: true, techo: false }, plana: new OrthographicCamera(-1, 1, 1, -1, 0, 1), escenaPlana: new Scene(), lamina: new Mesh(new PlaneGeometry(2, 2)) };
    v.lamina.frustumCulled = false; v.escenaPlana.add(v.lamina);
    const at = { position: new BufferAttribute(malla.pos, 3), normal: new BufferAttribute(malla.nor, 3), color: new BufferAttribute(malla.col.filter((_, i) => i % 4 < 3), 3), uv: new BufferAttribute(malla.uv, 2), uv1: new BufferAttribute(malla.uv1, 2) };
    const sinDoble = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', X.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '#ifndef USE_LIGHTMAP\niblIrradiance += getIBLIrradiance( geometryNormal );\n#endif')); }; v.materiales.push(m); return m; };
    const pieza = (indice, m) => { const g = new BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(indice); const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; escena.add(o); return o; };
    v.suelo = pieza(malla.partes.suelo, sinDoble(new MeshStandardMaterial({ roughness: .42 })));
    new TextureLoader().load(Vista3D.madera || 'lib/madera.webp', t => { if (!v) return; t.colorSpace = X.SRGBColorSpace; t.wrapS = t.wrapT = X.RepeatWrapping; t.anisotropy = 8; v.suelo.material.map = t; v.suelo.material.needsUpdate = true; pinta(); }, undefined, () => { if (v) { v.suelo.material.color.setRGB(...COLOR.suelo); pinta(); } });
    v.resto = pieza(malla.partes.resto, sinDoble(new MeshStandardMaterial({ vertexColors: true, roughness: .8 }))); v.techo = pieza(malla.partes.techo, sinDoble(new MeshStandardMaterial({ vertexColors: true, roughness: .95 }))); v.techo.castShadow = false;
    v.tapa = pieza(malla.partes.techo, new MeshBasicMaterial({ color: '#8d9599', side: X.BackSide })); v.tapa.visible = v.tapa.castShadow = v.tapa.receiveShadow = false;
    const vidrio = new MeshStandardMaterial({ color: '#dcebee', transparent: true, opacity: .13, roughness: .04, metalness: 0, side: X.DoubleSide, depthWrite: false });
    for (const q of vol.vidrios) { const g = new BufferGeometry(), e = [[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([a, b]) => [q.o[0] + q.U[0] * a * q.w, q.o[1] + b * q.h, q.o[2] + q.U[2] * a * q.w]); g.setAttribute('position', new BufferAttribute(new Float32Array(e), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const o = new Mesh(g, vidrio); escena.add(o); v.cristales.push(o); }
    const disco = new X.CircleGeometry(.14, 28); for (const e of vol.estancias) if (e.reg > 1 && !e.abierta) { const o = new Mesh(disco, new MeshBasicMaterial({ color: '#fff' })); o.rotation.x = Math.PI / 2; o.position.set(e.centro[0], vol.H - .006, e.centro[1]); escena.add(o); v.focos.push(o); }
    for (const o of [v.suelo, v.resto]) { o.geometry.boundsTree = new X.MeshBVH(o.geometry); o.raycast = X.acceleratedRaycast; }
    v.diana = new Mesh(new X.RingGeometry(.13, .17, 40), new MeshBasicMaterial({ color: '#e39a1d', toneMapped: false, transparent: true, opacity: .9, depthWrite: false })); v.diana.rotation.x = -Math.PI / 2; v.diana.visible = false; escena.add(v.diana);
    v.ambiente = new HemisphereLight('#eef4ff', '#b9a790', 2.1); v.sol = new DirectionalLight('#fff1dc', 2.4); escena.add(v.ambiente, v.sol, v.sol.target); v.sol.castShadow = true; v.sol.shadow.mapSize.set(2048, 2048); v.sol.shadow.bias = -.0004; v.sol.shadow.normalBias = .02; ponerSol();
    v.liso = new X.Color('#e9edee').multiplyScalar(1.6); fondo(); controles(); fuera(); v.vigia = new ResizeObserver(medir); v.vigia.observe(caja); medir(); exponer();
    lona.addEventListener('webglcontextlost', e => { e.preventDefault(); if (v?.lona === lona) { v.parar = true; v.perdido?.(); } });
    return { estancias: vol.estancias.filter(e => e.reg > 1), supuestas: vol.supuestas, puede, vacio: vol.vacio };
  }
  function fondo() { // cielo sencillo, el mismo que ilumina
    const { PlaneGeometry, Mesh, ShaderMaterial, WebGLCubeRenderTarget, HalfFloatType, CubeCamera, Scene, BackSide } = T(); const b = new WebGLCubeRenderTarget(256, { type: HalfFloatType }), s = new Scene(), g = new PlaneGeometry(2, 2, 1, 1); g.dispose();
    const cubo = new Mesh(new (T().BoxGeometry)(10, 10, 10, 1, 1, 1), new ShaderMaterial({ side: BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; ${CIELO} void main(){ gl_FragColor=vec4(cielo(normalize(d)),1.); }` })); s.add(cubo); const t = v.renderer.toneMapping; v.renderer.toneMapping = T().NoToneMapping; new CubeCamera(.1, 20, b).update(v.renderer, s); v.renderer.toneMapping = t; v.escena.background = b.texture; v.cieloCubo = b;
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
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = Math.min(9, largo(...e.centro, a)); if (!m || d > m.d) m = { a, d }; } let k = Math.max(0, m.d - .45); while (k > .05 && v.vol.region(e.centro[0] + Math.sin(m.a) * k, e.centro[1] - Math.cos(m.a) * k) !== e.reg) k -= .1; k = Math.max(0, k); entrar(e.centro[0] + Math.sin(m.a) * k, e.centro[1] - Math.cos(m.a) * k, m.a + Math.PI);
  }
  function controles() {
    const { OrbitControls, Raycaster, Vector2 } = T(), c = v.lona, o = v.orbita = new OrbitControls(v.camara, c); o.maxPolarAngle = 1.5; o.minDistance = 2; o.maxDistance = 90; o.addEventListener('change', pinta); o.addEventListener('start', () => { v.movida = true; });
    const dedos = new Map(); let ini = null, sep = 0;
    const punto = e => { const b = c.getBoundingClientRect(), r = new Raycaster(); r.firstHitOnly = true; r.setFromCamera(new Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), v.camara); const h = r.intersectObjects([v.suelo, v.resto, ...(v.dentro ? v.cristales : []), ...(v.tapa.visible ? [v.tapa] : [])], false)[0]; if (!h) return null; const n = h.face.normal, suelo = n.y > .5 && h.point.y < .05; return { suelo, x: h.point.x + (suelo ? 0 : n.x * Math.sign(-n.dot(r.ray.direction)) * .7), z: h.point.z + (suelo ? 0 : n.z * Math.sign(-n.dot(r.ray.direction)) * .7) }; };
    c.addEventListener('pointerdown', e => { c.focus({ preventScroll: true }); v.viaje = null; v.diana.visible = false; dedos.set(e.pointerId, [e.clientX, e.clientY]); ini = dedos.size === 1 ? [e.clientX, e.clientY, 0] : null; if (v.dentro) c.setPointerCapture(e.pointerId); if (dedos.size === 2) { const [a, b] = [...dedos.values()]; sep = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    c.addEventListener('pointermove', e => { const p = dedos.get(e.pointerId); if (!p) { if (v.dentro && e.pointerType === 'mouse') { const h = punto(e), d = v.diana; d.visible = !!h?.suelo; if (h) d.position.set(h.x, .012, h.z); c.style.cursor = h?.suelo ? 'pointer' : ''; pinta(); } return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (ini) ini[2] += Math.hypot(dx, dy); if (!v.dentro) return;
      if (dedos.size === 2) { const [a, b] = [...dedos.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); zum(sep / s); sep = s; return; } const k = v.camara.fov / 57 / c.clientHeight * 1.1; v.rumbo -= dx * k; v.cabeceo = Math.max(-1.3, Math.min(1.3, v.cabeceo + dy * k)); mirar(); });
    const zum = k => { v.camara.fov = Math.max(25, Math.min(95, v.camara.fov * k)); v.camara.updateProjectionMatrix(); pinta(); };
    c.addEventListener('wheel', e => { if (v.dentro) { e.preventDefault(); zum(e.deltaY > 0 ? 1.06 : .94); } }, { passive: false });
    const sube = e => {
      dedos.delete(e.pointerId); const h = e.type === 'pointerup' && ini && ini[2] < 8 ? punto(e) : null; ini = null; if (!h) return;
      if (!v.dentro) { const q = h.suelo && zona(h.x, h.z); if (q) irA(q.id); } else if (zona(h.x, h.z) || h.suelo) viajar(h.x, h.z);
    };
    c.addEventListener('pointerup', sube); c.addEventListener('pointercancel', sube); c.addEventListener('pointerleave', () => { if (v && v.diana.visible) { v.diana.visible = false; pinta(); } });
    const teclas = ['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'], baja = e => { if (!v?.dentro || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'escape') return fuera(); if (teclas.includes(k)) { v.teclas.add(k); if (k !== 'shift') e.preventDefault(); seguir(); } };
    v.oyentes = [['keydown', baja], ['keyup', e => v?.teclas.delete(e.key.toLowerCase())], ['blur', () => v?.teclas.clear()]]; for (const [n, f] of v.oyentes) addEventListener(n, f);
  }
  function ajustar(a) { Object.assign(v.ajustes, a); if ('techo' in a) { v.tapa.visible = a.techo; } if ('sol' in a || 'altura' in a) ponerSol(); exponer(); }
  function cerrar() {
    if (!v) return; const x = v; v = null; x.parar = true; for (const [n, f] of x.oyentes || []) removeEventListener(n, f); x.vigia?.disconnect(); x.orbita?.dispose(); const L = x.luz; if (L) for (const k of ['a', 'b', 'c', 'd', 'medida', 'puntos', 'ts', 'colores', 'geo', 'calc', 'limpia', 'mide']) L[k].dispose(); L?.U.dispose();
    x.entorno?.dispose(); x.cieloCubo?.dispose(); x.escena.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); x.renderer.dispose(); x.renderer.forceContextLoss(); x.lona.remove();
  }
  return { abrir, cerrar, calcular, irA, fuera, ajustar, mover: (x, y) => { if (v) { v.mando = [x, y]; seguir(); } }, ponerse: (x, z) => { if (v?.dentro && zona(x, z)) entrar(x, z); }, alPintar: f => { if (v) v.alPintar = f; }, parar: () => { if (v) v.parar = true; }, get estado() { return v; } };
})();
