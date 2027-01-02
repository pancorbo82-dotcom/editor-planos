'use strict';
/* Cálculo de la luz con el procesador, repartido entre sus núcleos. No usa la tarjeta gráfica: así va igual en cualquier equipo.
   Todo está dentro de una función para poder enviarla tal cual a los trabajadores. */
function motorLuz() {
  // escena: { n, q: 18 datos por cara (esquina, lado U, lado V, normal, color, medidas, 1 si es un cristal que difunde la luz), sol, luzSol, tono, lamparas: [x,y,z,fuerza…], cielo: { w, h, d } }
  function crear(E) {
    const n = E.n, q = E.q, orden = new Int32Array(n), cx = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { orden[i] = i; for (let e = 0; e < 3; e++) { const o = q[i * 18 + e], u = q[i * 18 + 3 + e] * q[i * 18 + 15], v = q[i * 18 + 6 + e] * q[i * 18 + 16], a = Math.min(o, o + u, o + v, o + u + v), b = Math.max(o, o + u, o + v, o + u + v); lo[i * 3 + e] = a - 1e-3; hi[i * 3 + e] = b + 1e-3; cx[i * 3 + e] = (a + b) / 2; } }
    /* Árbol de cajas: descarta de golpe todo lo que un rayo no puede tocar */
    const B = new Float32Array(Math.max(1, n * 2) * 6), I = new Int32Array(Math.max(1, n * 2) * 2); let nodos = 1; const pila = [[0, 0, n]], C = 12;
    while (pila.length) {
      const [k, a, b] = pila.pop(), A = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], K = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let i = a; i < b; i++) for (let e = 0, j = orden[i] * 3; e < 3; e++) { A[e] = Math.min(A[e], lo[j + e]); A[e + 3] = Math.max(A[e + 3], hi[j + e]); K[e] = Math.min(K[e], cx[j + e]); K[e + 3] = Math.max(K[e + 3], cx[j + e]); }
      B.set(A, k * 6); let mejor = b - a <= 2 ? -1 : (b - a), eje = -1, corte = 0; const sup = c => { const x = c[3] - c[0], y = c[4] - c[1], z = c[5] - c[2]; return x * y + y * z + z * x; }, S = sup(A) || 1e-9;
      if (b - a > 2) for (let e = 0; e < 3; e++) {
        const L = K[e + 3] - K[e]; if (L < 1e-5) continue; const g = Array.from({ length: C }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0]);
        for (let i = a; i < b; i++) { const j = orden[i] * 3, c = g[Math.min(C - 1, Math.floor((cx[j + e] - K[e]) / L * C))]; for (let t = 0; t < 3; t++) { c[t] = Math.min(c[t], lo[j + t]); c[t + 3] = Math.max(c[t + 3], hi[j + t]); } c[6]++; }
        const une = (x, y) => { for (let t = 0; t < 3; t++) { x[t] = Math.min(x[t], y[t]); x[t + 3] = Math.max(x[t + 3], y[t + 3]); } x[6] += y[6]; }, der = []; let d = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0]; for (let c = C - 1; c > 0; c--) { une(d, g[c]); der[c] = d[6] ? sup(d) * d[6] : 1e30; } let z = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0];
        for (let c = 1; c < C; c++) { une(z, g[c - 1]); if (!z[6]) continue; const coste = 1 + (sup(z) * z[6] + der[c]) / S; if (coste < mejor) { mejor = coste; eje = e; corte = K[e] + L * c / C; } }
      }
      let m = a; if (eje >= 0) { let j = b - 1; while (m <= j) { if (cx[orden[m] * 3 + eje] < corte) m++; else { const t = orden[m]; orden[m] = orden[j]; orden[j--] = t; } } }
      if (eje < 0 || m === a || m === b) { I[k * 2] = a; I[k * 2 + 1] = b - a; continue; }
      const h = nodos; nodos += 2; I[k * 2] = h; I[k * 2 + 1] = 0; pila.push([h, a, m], [h + 1, m, b]);
    }
    // Datos de las caras en el orden del árbol, para leerlos seguidos
    const Q = new Float32Array(n * 18); for (let i = 0; i < n; i++) Q.set(q.subarray(orden[i] * 18, orden[i] * 18 + 18), i * 18);
    const P = new Int32Array(64); let dist = 0;
    function rayo(ox, oy, oz, dx, dy, dz, max, basta) { // cara más cercana, o -1
      const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let t = max, cual = -1, p = 0; if (!n) return -1; P[p++] = 0;
      while (p) {
        const k = P[--p], b = k * 6; let a0 = (B[b] - ox) * ix, a1 = (B[b + 3] - ox) * ix; if (a0 > a1) { const s = a0; a0 = a1; a1 = s; } let c0 = (B[b + 1] - oy) * iy, c1 = (B[b + 4] - oy) * iy; if (c0 > c1) { const s = c0; c0 = c1; c1 = s; } if (c0 > a0) a0 = c0; if (c1 < a1) a1 = c1;
        c0 = (B[b + 2] - oz) * iz; c1 = (B[b + 5] - oz) * iz; if (c0 > c1) { const s = c0; c0 = c1; c1 = s; } if (c0 > a0) a0 = c0; if (c1 < a1) a1 = c1; if (a0 > a1 || a1 < 0 || a0 > t) continue;
        const h = I[k * 2], m = I[k * 2 + 1];
        if (m) { for (let i = h; i < h + m; i++) { const j = i * 18, nx = Q[j + 9], ny = Q[j + 10], nz = Q[j + 11], den = dx * nx + dy * ny + dz * nz; if (den > -1e-9 && den < 1e-9) continue; const ex = Q[j] - ox, ey = Q[j + 1] - oy, ez = Q[j + 2] - oz, s = (ex * nx + ey * ny + ez * nz) / den; if (s <= 1e-6 || s >= t) continue; const px = s * dx - ex, py = s * dy - ey, pz = s * dz - ez, u = px * Q[j + 3] + py * Q[j + 4] + pz * Q[j + 5]; if (u < -5e-4 || u > Q[j + 15] + 5e-4) continue; const v = px * Q[j + 6] + py * Q[j + 7] + pz * Q[j + 8]; if (v < -5e-4 || v > Q[j + 16] + 5e-4) continue; t = s; cual = i; if (basta) return i; } }
        else { const e = Math.abs(dx) > Math.abs(dy) ? (Math.abs(dx) > Math.abs(dz) ? 0 : 2) : (Math.abs(dy) > Math.abs(dz) ? 1 : 2), d = e === 0 ? dx : e === 1 ? dy : dz, uno = (B[h * 6 + e] + B[h * 6 + e + 3] < B[h * 6 + 6 + e] + B[h * 6 + 9 + e]) === d > 0; P[p++] = uno ? h + 1 : h; P[p++] = uno ? h : h + 1; }
      }
      dist = t; return cual;
    }
    const W = E.cielo.w, H = E.cielo.h, D = E.cielo.d, L = E.lamparas, nl = L.length / 4, [sx, sy, sz] = E.sol, [lr, lg, lb] = E.luzSol, [tr, tg, tb] = E.tono, pesos = new Float32Array(nl), giro = E.cielo.giro || 0;
    // base perpendicular al sol, para dar borde suave a sus sombras
    const sl = Math.hypot(sx, sz) || 1, ax = -sz / sl, az = sx / sl, bx = sy * az, by = sz * ax - sx * az, bz = -sy * ax;
    let S = 1; const azar = () => { S = (S + 0x6D2B79F5) | 0; let t = Math.imul(S ^ S >>> 15, 1 | S); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, PI = Math.PI, sal = new Float64Array(3);
    function luz(x, y, z, nx, ny, nz, semilla, pasada, r1, r2) { // un camino de luz que llega al punto
      S = semilla; let fr = 1, fg = 1, fb = 1, R = 0, G = 0, Z = 0;
      for (let b = 0; b < 7; b++) {
        const c = nx * sx + ny * sy + nz * sz; let dr = 0, dg = 0, db = 0;
        if (c > 0 && lr > 0) { const a = 2 * PI * azar(), k = .012 * Math.sqrt(azar()), u = Math.cos(a) * k, v = Math.sin(a) * k; if (rayo(x, y, z, sx + ax * u + bx * v, sy + by * v, sz + az * u + bz * v, 1e8, true) < 0) { dr = lr * c; dg = lg * c; db = lb * c; } }
        let total = 0; for (let i = 0; i < nl; i++) { const ex = L[i * 4] - x, ey = L[i * 4 + 1] - y, ez = L[i * 4 + 2] - z, k = ex * ex + ey * ey + ez * ez, m = nx * ex + ny * ey + nz * ez; total += pesos[i] = m > 0 ? L[i * 4 + 3] * m / (Math.max(k, .05) * Math.sqrt(k)) : 0; }
        if (total > 0) { let r = azar() * total, i = 0; while (i < nl - 1 && (r -= pesos[i]) > 0) i++; const ex = L[i * 4] + (azar() - .5) * .24 - x, ey = L[i * 4 + 1] + (azar() - .5) * .04 - y, ez = L[i * 4 + 2] + (azar() - .5) * .24 - z, k = Math.sqrt(ex * ex + ey * ey + ez * ez); if (rayo(x, y, z, ex / k, ey / k, ez / k, k - .01, true) < 0) { dr += tr * total; dg += tg * total; db += tb * total; } }
        dr *= fr / PI; dg *= fg / PI; db *= fb / PI; if (b) { const g = Math.max(dr, dg, db); if (g > 2) { dr *= 2 / g; dg *= 2 / g; db *= 2 / g; } } R += dr; G += dg; Z += db;
        const u1 = b ? azar() : r1, u2 = b ? azar() : r2, a = 2 * PI * u1, k = Math.sqrt(u2), w = Math.sqrt(1 - u2); let tx, ty, tz; if (ny > .5 || ny < -.5) { const l = Math.hypot(ny, nz); tx = 0; ty = nz / l; tz = -ny / l; } else { const l = Math.hypot(nx, nz); tx = -nz / l; ty = 0; tz = nx / l; }
        const vx = ny * tz - nz * ty, vy = nz * tx - nx * tz, vz = nx * ty - ny * tx, ca = Math.cos(a) * k, sa = Math.sin(a) * k, dx = ca * tx + sa * vx + w * nx, dy = ca * ty + sa * vy + w * ny, dz = ca * tz + sa * vz + w * nz, h = rayo(x, y, z, dx, dy, dz, 1e8, false);
        if (h < 0) { let e = (Math.atan2(dx, -dz) + giro) / (2 * PI); e -= Math.floor(e); const i = (Math.min(H - 1, Math.floor(Math.acos(Math.max(-1, Math.min(1, dy))) / PI * H)) * W + Math.min(W - 1, Math.floor(e * W))) * 3; R += fr * D[i]; G += fg * D[i + 1]; Z += fb * D[i + 2]; break; }
        const j = h * 18; fr *= Q[j + 12]; fg *= Q[j + 13]; fb *= Q[j + 14]; if (b > 1) { const s = Math.min(.95, Math.max(fr, fg, fb)); if (azar() > s) break; fr /= s; fg /= s; fb /= s; }
        nx = Q[j + 9]; ny = Q[j + 10]; nz = Q[j + 11]; if (nx * dx + ny * dy + nz * dz > 0) { nx = -nx; ny = -ny; nz = -nz; } if (Q[j + 17]) { nx = -nx; ny = -ny; nz = -nz; } x += dx * dist + nx * .0015; y += dy * dist + ny * .0015; z += dz * dist + nz * .0015;
      }
      sal[0] = R; sal[1] = G; sal[2] = Z; return sal;
    }
    /* Una parte de los puntos: p = [x,y,z,normal…]; suma acumula el color */
    function parte(p, base) {
      const m = p.length / 4, suma = new Float32Array(m * 3), azarFijo = i => { let t = Math.imul(i + base, 0x9E3779B1); t ^= t >>> 15; t = Math.imul(t, 0x85EBCA77); t ^= t >>> 13; return t >>> 0; }; let i = 0, pasada = 0;
      return { suma, puntos: m, get pasada() { return pasada; }, get hechos() { return pasada * m + i; }, avanzar(ms, hasta) {
        const fin = Date.now() + ms;
        while (pasada < hasta) {
          for (let z = Math.min(m, i + 128); i < z; i++) { const w = p[i * 4 + 3], f = azarFijo(i), nx = w > 9 ? 0 : Math.cos(w), ny = w > 10.5 ? -1 : w > 9 ? 1 : 0, nz = w > 9 ? 0 : Math.sin(w); let r1 = (f & 65535) / 65536 + pasada * .7548776662466927, r2 = (f >>> 16) / 65536 + pasada * .5698402909980532; r1 -= Math.floor(r1); r2 -= Math.floor(r2); const c = luz(p[i * 4] + nx * .0015, p[i * 4 + 1] + ny * .0015, p[i * 4 + 2] + nz * .0015, nx, ny, nz, Math.imul(f, 31) + Math.imul(pasada, 0x2545F491), pasada, r1, r2), g = Math.max(c[0], c[1], c[2]), k = g > 30 ? 30 / g : 1; if (g === g) { suma[i * 3] += c[0] * k; suma[i * 3 + 1] += c[1] * k; suma[i * 3 + 2] += c[2] * k; } }
          if (i >= m) { i = 0; pasada++; } if (Date.now() >= fin) break;
        }
        return pasada >= hasta;
      } };
    }
    return { rayo, parte, luz, distancia: () => dist };
  }
  return { crear };
}
/* Trabajador: calcula a ratos cortos para poder escuchar y avisar de su avance. */
function trabajadorLuz() {
  const M = motorLuz(); let P = null, hasta = 0, vivo = false; const canal = new MessageChannel(); canal.port1.onmessage = sigue;
  function sigue() { if (!P || !vivo) return; const fin = P.avanzar(120, hasta); postMessage({ hechos: P.hechos }); if (fin) { vivo = false; envia(true); } else canal.port2.postMessage(0); }
  function envia(fin) { const s = P.suma.slice(); postMessage({ suma: s, pasada: P.pasada, hechos: P.hechos, fin }, [s.buffer]); }
  onmessage = e => { const d = e.data; if (d.escena) { P = M.crear(d.escena).parte(d.puntos, d.base); hasta = d.pasadas; vivo = true; postMessage({ listo: true }); sigue(); } if (d.dame) envia(false); if (d.para) { vivo = false; envia(true); } };
}
if (typeof module !== 'undefined') module.exports = motorLuz();
