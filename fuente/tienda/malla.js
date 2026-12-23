// Del archivo de una prenda a la superficie lista para la tarjeta gráfica. Corre en un hilo aparte
// para que la página nunca se trabe al cargarla; si el teléfono no deja, corre aquí mismo.
/* ── DEFLATE para los teléfonos que no lo traen (iPhone con iOS 15) ── */
function infla(d) {
  let i = 10, o = new Uint8Array(1 << 19), n = 0, bits = 0, cu = 0; const f = d[3]; if (f & 4) i += 2 + d[i] + d[i + 1] * 256; for (const m of [8, 16]) if (f & m) { while (d[i++]); } if (f & 2) i += 2;
  const lee = q => { while (cu < q) { bits |= d[i++] << cu; cu += 8; } const v = bits & (1 << q) - 1; bits >>>= q; cu -= q; return v; }, cabe = q => { if (n + q > o.length) { const x = new Uint8Array(Math.max(o.length * 2, n + q)); x.set(o); o = x; } };
  const arbol = ls => { const c = new Uint16Array(16), p = new Uint16Array(16), s = new Uint16Array(ls.length); for (const l of ls) c[l]++; c[0] = 0; for (let k = 1; k < 16; k++) p[k] = p[k - 1] + c[k - 1]; ls.forEach((l, k) => { if (l) s[p[l]++] = k; }); return { c, s }; };
  const saca = ({ c, s }) => { let v = 0, pri = 0, ix = 0; for (let l = 1; l < 16; l++) { v |= lee(1); const q = c[l]; if (v - q < pri) return s[ix + v - pri]; ix += q; pri = pri + q << 1; v <<= 1; } throw new Error('gzip'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  for (let fin = 0; !fin;) {
    fin = lee(1); const t = lee(2); if (t === 0) { bits = cu = 0; const l = d[i] | d[i + 1] << 8; i += 4; cabe(l); o.set(d.subarray(i, i + l), n); n += l; i += l; continue; }
    let A, B; if (t === 1) { A = arbol(Array.from({ length: 288 }, (_, k) => k < 144 ? 8 : k < 256 ? 9 : k < 280 ? 7 : 8)); B = arbol(new Array(30).fill(5)); } else {
      const h = lee(5) + 257, g = lee(5) + 1, m = lee(4) + 4, q = new Array(19).fill(0); for (let k = 0; k < m; k++) q[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][k]] = lee(3); const T = arbol(q), ls = []; while (ls.length < h + g) { const s = saca(T); if (s < 16) ls.push(s); else { const [v, r] = s === 16 ? [ls.at(-1), 3 + lee(2)] : s === 17 ? [0, 3 + lee(3)] : [0, 11 + lee(7)]; for (let k = 0; k < r; k++) ls.push(v); } } A = arbol(ls.slice(0, h)); B = arbol(ls.slice(h)); }
    for (;;) { const s = saca(A); if (s < 256) { cabe(1); o[n++] = s; } else if (s === 256) break; else { const l = LB[s - 257] + lee(LX[s - 257]), k = saca(B), a = DB[k] + lee(k < 2 ? 0 : (k >> 1) - 1); cabe(l); for (let j = 0; j < l; j++, n++) o[n] = o[n - a]; } }
  }
  return o.subarray(0, n);
}

/* ── El archivo ── */
async function malla(ruta) {
  const r = await fetch(ruta); if (!r.ok) throw new Error(`malla ${r.status}`);
  const b = typeof DecompressionStream === 'function' ? new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : infla(new Uint8Array(await r.arrayBuffer())), l = new DataView(b.buffer).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + l))); let p = 4 + l;
  for (const [nom, bits, f, c, delta] of cab.b) { // bytes altos y bajos por separado, diferencias en zigzag
    const n = f * c, o = new Int32Array(n), alto = p + n, s = 32 - bits;
    for (let j = 0; j < c; j++) { let a = 0; for (let i = 0; i < f; i++) { const k = j * f + i, q = bits === 8 ? b[p + k] : b[p + k] | b[alto + k] << 8, v = q & 1 ? -(q + 1) / 2 : q / 2; a = delta ? (a + v) << s >> s : v; o[i * c + j] = a; } }
    cab[nom] = o; p += n * bits / 8;
  }
  return cab;
}

/* ── De la malla de control a la superficie suave (un nivel de Loop) ── */
// Un punto nuevo por arista (A-B, con O y S enfrente) y los viejos suavizados; las orillas solo siguen a su orilla.
function loop(N, K, X, A, B, O, S, C) {
  const nE = A.length, Y = new Float32Array((N + nE) * K), val = new Uint16Array(N), bor = new Uint16Array(N); for (let e = 0; e < nE; e++) { val[A[e]]++; val[B[e]]++; if (C[e] === 1) { bor[A[e]]++; bor[B[e]]++; } }
  const be = new Float32Array(N); for (let i = 0; i < N; i++) { const v = Math.max(3, val[i]); be[i] = (5 / 8 - (3 / 8 + Math.cos(2 * Math.PI / v) / 4) ** 2) / v; const f = bor[i] === 0 ? 1 - val[i] * be[i] : bor[i] === 2 ? .75 : 1; for (let k = 0; k < K; k++) Y[i * K + k] = X[i * K + k] * f; }
  for (let e = 0; e < nE; e++) {
    const a = A[e] * K, b = B[e] * K, n = (N + e) * K, solo = C[e] === 1, o = O[e] * K, s = S[e] * K; for (let k = 0; k < K; k++) Y[n + k] = solo ? (X[a + k] + X[b + k]) / 2 : .375 * (X[a + k] + X[b + k]) + .125 * (X[o + k] + X[s + k]);
    for (const [i, j] of [[A[e], B[e]], [B[e], A[e]]]) { const f = bor[i] === 0 ? be[i] : solo && bor[i] === 2 ? .125 : 0; if (f) for (let k = 0; k < K; k++) Y[i * K + k] += X[j * K + k] * f; }
  }
  return Y;
}
function suaviza(c) {
  const N = c.n, M = c.nm, K = 4 + 3 * M, nu = c.nu, nt = c.nt, X = new Float32Array(N * K), W = c.w, T = new Uint32Array(nt * 3);
  for (let i = 0; i < nt; i++) { const a = c.t[i * 3]; T[i * 3] = a; T[i * 3 + 1] = a + c.t[i * 3 + 1]; T[i * 3 + 2] = a + c.t[i * 3 + 2]; }
  for (let i = 0; i < N; i++) { for (let d = 0; d < 3; d++) X[i * K + d] = c.p[i * 3 + d] * c.q + c.cen[d]; for (let m = 0; m < M; m++) for (let d = 0; d < 3; d++) X[i * K + 4 + m * 3 + d] = c.m[i * M * 3 + m * 3 + d] * c.me[m]; }
  const cu = new Float32Array(N), tipo = new Uint8Array(nu); c.pz.forEach(([, a, b, g, r], z) => { for (let i = a; i < b; i++) { X[W[i] * K + 3] += g / 2; cu[W[i]]++; tipo[i] = r + z * 8; } }); for (let i = 0; i < N; i++) X[i * K + 3] /= cu[i] || 1;
  // aristas: unas en la tela cosida (sin costura no hay grieta) y otras en el patrón
  const mE = new Map(), mU = new Map(), eA = [], eB = [], eN = [], eO = [], eS = [], uA = [], uB = [], uE = [], uO = [], uS = [], uN = [], F = new Uint32Array(nt * 12);
  for (let t = 0; t < nt; t++) {
    const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], q = [];
    for (let j = 0; j < 3; j++) {
      const a = v[j], b = v[(j + 1) % 3], o = v[(j + 2) % 3], wa = W[a], wb = W[b], ke = Math.min(wa, wb) * N + Math.max(wa, wb), ku = Math.min(a, b) * nu + Math.max(a, b); let e = mE.get(ke); if (e === undefined) { e = eA.length; mE.set(ke, e); eA.push(wa); eB.push(wb); eN.push(0); eO.push(-1); eS.push(-1); }
      if (eN[e]++ === 0) eO[e] = W[o]; else eS[e] = W[o]; let u = mU.get(ku); if (u === undefined) { u = uA.length; mU.set(ku, u); uA.push(a); uB.push(b); uE.push(e); uO.push(-1); uS.push(-1); uN.push(0); } if (uN[u]++ === 0) uO[u] = o; else uS[u] = o; q.push(nu + u);
    }
    F.set([v[0], q[0], q[2], q[0], v[1], q[1], q[2], q[1], v[2], q[0], q[1], q[2]], t * 12);
  }
  const nE = eA.length, Y = loop(N, K, X, eA, eB, eO, eS, eN);
  const nV = nu + uA.length, w = new Uint32Array(nV), U = new Float32Array(nV * 4); for (let i = 0; i < nu; i++) { w[i] = W[i]; U[i * 4] = c.u[i * 2] / c.uq; U[i * 4 + 1] = c.u[i * 2 + 1] / c.uq; U[i * 4 + 3] = tipo[i]; }
  for (let j = 0; j < uA.length; j++) { const i = nu + j; w[i] = N + uE[j]; for (const d of [0, 1]) U[i * 4 + d] = (U[uA[j] * 4 + d] + U[uB[j] * 4 + d]) / 2; U[i * 4 + 3] = tipo[uA[j]]; }
  // normales de la tela en reposo y lo que cambian con cada modo de viento
  const nW = N + nE, normales = f => { const R = new Float32Array(nW * 3), P = new Float32Array(nW * 3); for (let i = 0; i < nW; i++) for (let d = 0; d < 3; d++) P[i * 3 + d] = Y[i * K + d] + (f < 0 ? 0 : Y[i * K + 4 + f * 3 + d]); for (let t = 0; t < F.length; t += 3) { const a = w[F[t]] * 3, b = w[F[t + 1]] * 3, g = w[F[t + 2]] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], X_ = P[g] - P[a], Y_ = P[g + 1] - P[a + 1], Z_ = P[g + 2] - P[a + 2], n0 = y * Z_ - z * Y_, n1 = z * X_ - x * Z_, n2 = x * Y_ - y * X_; for (const v of [a, b, g]) { R[v] += n0; R[v + 1] += n1; R[v + 2] += n2; } } for (let i = 0; i < nW; i++) { const l = Math.hypot(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]) || 1; for (let d = 0; d < 3; d++) R[i * 3 + d] /= l; } return R; };
  const n0 = normales(-1), dn = Array.from({ length: M }, (_, m) => normales(m));
  // el canto de la tela: donde el patrón termina sin costura, un borde redondo une la cara de afuera con la de adentro
  const cab = new Map(), fu = new Float32Array(nW * 3), lados = []; { const cuenta = new Map(); for (let t = 0; t < F.length; t += 3) for (let j = 0; j < 3; j++) { const a = F[t + j], b = F[t + (j + 1) % 3], k = Math.min(w[a], w[b]) * nW + Math.max(w[a], w[b]), v = cuenta.get(k); if (v) v[2]++; else cuenta.set(k, [a, b, 1]); } for (const [a, b, n] of cuenta.values()) if (n === 1) lados.push([a, b]); }
  for (const [a, b] of lados) { const A = w[a], B = w[b], d = [0, 1, 2].map(k => Y[B * K + k] - Y[A * K + k]), s = [0, 1, 2].map(k => n0[A * 3 + k] + n0[B * 3 + k]), f = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]]; for (const v of [A, B]) for (let k = 0; k < 3; k++) fu[v * 3 + k] += f[k]; }
  const AN = 5, orden = []; for (const l of lados) for (const v of l) if (!cab.has(v)) { cab.set(v, orden.length); orden.push(v); }
  const tu = c.tu || [], LA = 8, nL = tu.reduce((s, q) => s + q[0], 0), n0T = nV + orden.length * AN;
  const n = n0T + nL * LA, P = new Float32Array(n * 3), Q = new Int8Array(n * 4), Q0 = new Int8Array(n * 4), UU = new Float32Array(n * 4), D = new Int16Array(n * M * 4), DN = new Int8Array(n * M * 4), top = new Float32Array(M).fill(1e-3); for (let i = 0; i < nW; i++) for (let m = 0; m < M; m++) for (let d = 0; d < 3; d++) top[m] = Math.max(top[m], Math.abs(Y[i * K + 4 + m * 3 + d]));
  for (let i = 0; i < nL; i++) for (let m = 0; m < M; m++) for (let d = 0; d < 3; d++) top[m] = Math.max(top[m], Math.abs(c.l[i * 3 * (M + 1) + 3 + m * 3 + d] * c.q));
  const pon = (i, v, h, seno, coseno) => {
    const a = w[v], l = Math.hypot(fu[a * 3], fu[a * 3 + 1], fu[a * 3 + 2]) || 1, g = Y[a * K + 3]; for (let d = 0; d < 3; d++) { const nn = h ? n0[a * 3 + d] * coseno + fu[a * 3 + d] / l * seno : n0[a * 3 + d]; P[i * 3 + d] = Y[a * K + d]; Q[i * 4 + d] = Math.round(nn * 127); Q0[i * 4 + d] = Math.round(n0[a * 3 + d] * 127); }
    UU[i * 4] = U[v * 4] + (h ? seno * g : 0); UU[i * 4 + 1] = U[v * 4 + 1] + (h ? coseno * g : 0); UU[i * 4 + 2] = g; UU[i * 4 + 3] = U[v * 4 + 3]; for (let m = 0; m < M; m++) for (let d = 0; d < 3; d++) { D[(i * M + m) * 4 + d] = Math.round(Y[a * K + 4 + m * 3 + d] / top[m] * 32767); DN[(i * M + m) * 4 + d] = Math.round(Math.max(-1, Math.min(1, (dn[m][a * 3 + d] - n0[a * 3 + d]) / 2 * (h ? coseno : 1))) * 127); } // del lado del forro el cambio va al revés, así el canto no se despega con el viento
  };
  for (let i = 0; i < nV; i++) pon(i, i, 0); orden.forEach((v, j) => { for (let r = 0; r < AN; r++) { const an = Math.PI * r / (AN - 1); pon(nV + j * AN + r, v, 1, Math.sin(an), Math.cos(an)); } });
  const I = new Uint16Array(F.length + lados.length * (AN - 1) * 6); I.set(F); let k = F.length; for (const [a, b] of lados) { const x = nV + cab.get(a) * AN, y = nV + cab.get(b) * AN; for (let r = 0; r < AN - 1; r++) { I.set([y + r, x + r, x + r + 1, y + r, x + r + 1, y + r + 1], k); k += 6; } }
  // cordones: un tubo alrededor de su línea central, con marcos que no se tuercen
  const TI = []; { let i0 = 0; const S = 3 * (M + 1), pt = i => [0, 1, 2].map(d => c.l[i * S + d] * c.q + c.cen[d]), un = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pu = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const [cu_, tipo_, cierra, radios] of tu) {
      let N = null; for (let i = 0; i < cu_; i++) {
        const a = pt(i0 + (cierra ? (i + cu_ - 1) % cu_ : Math.max(0, i - 1))), b = pt(i0 + (cierra ? (i + 1) % cu_ : Math.min(cu_ - 1, i + 1))), o = pt(i0 + i); let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; t = Math.hypot(...t) < 1e-4 ? [0, 0, -1] : un(t); if (!N) N = Math.abs(t[1]) < .9 ? [0, -1, 0] : [1, 0, 0]; const k = pu(N, t); N = un([N[0] - k * t[0], N[1] - k * t[1], N[2] - k * t[2]]); const B = cr(t, N);
        for (let j = 0; j < LA; j++) { const f = 2 * Math.PI * j / LA, v = n0T + (i0 + i) * LA + j; for (let d = 0; d < 3; d++) { const nn = N[d] * Math.cos(f) + B[d] * Math.sin(f); P[v * 3 + d] = o[d] + nn * radios[i]; Q[v * 4 + d] = Math.round(nn * 127); } Q0[v * 4 + 1] = -127; UU[v * 4] = c.v[(i0 + i) * 2] / c.uq; UU[v * 4 + 1] = c.v[(i0 + i) * 2 + 1] / c.uq; UU[v * 4 + 3] = tipo_; for (let m = 0; m < M; m++) for (let d = 0; d < 3; d++) D[(v * M + m) * 4 + d] = Math.round(c.l[(i0 + i) * S + 3 + m * 3 + d] * c.q / top[m] * 32767); }
        if (i || cierra) { const p = n0T + (i0 + (i + cu_ - 1) % cu_) * LA, q = n0T + (i0 + i) * LA; for (let j = 0; j < LA; j++) { const s = (j + 1) % LA; TI.push(p + j, q + j, q + s, p + j, q + s, p + s); } }
      } i0 += cu_;
    } }
  const IF = new Uint16Array(I.length + TI.length); IF.set(I); IF.set(TI, I.length); if (n > 65535) throw new Error('demasiados vértices');
  // la figura de medio camino del armado: la tela a medio enrollar, cada pieza por su lado
  let H = null, HN = null, ht = 1; if (c.h) {
    const Z = loop(nu, 3, Float32Array.from(c.h, v => v * c.qh), uA, uB, uO, uS, uN), R = new Float32Array(nV * 3); for (const v of Z) ht = Math.max(ht, Math.abs(v)); H = new Int16Array(n * 4); HN = new Int8Array(n * 4);
    for (let t = 0; t < F.length; t += 3) { const a = F[t] * 3, b = F[t + 1] * 3, g = F[t + 2] * 3, x = Z[b] - Z[a], y = Z[b + 1] - Z[a + 1], z = Z[b + 2] - Z[a + 2], x1 = Z[g] - Z[a], y1 = Z[g + 1] - Z[a + 1], z1 = Z[g + 2] - Z[a + 2], n0 = y * z1 - z * y1, n1 = z * x1 - x * z1, n2 = x * y1 - y * x1; for (const v of [a, b, g]) { R[v] += n0; R[v + 1] += n1; R[v + 2] += n2; } }
    const copia = (i, v) => { const l = Math.hypot(R[v * 3], R[v * 3 + 1], R[v * 3 + 2]) || 1; for (let d = 0; d < 3; d++) { H[i * 4 + d] = Math.round(Z[v * 3 + d] / ht * 32767); HN[i * 4 + d] = Math.round(R[v * 3 + d] / l * 127); } }; for (let i = 0; i < nV; i++) copia(i, i); orden.forEach((v, j) => { for (let r = 0; r < AN; r++) copia(nV + j * AN + r, v); });
    // tendida, cada orilla mira hacia afuera de su propio patrón: va en el cuarto número, como ángulo
    const fp = new Float32Array(nV * 2); for (const [a, b] of lados) { const s = c.ar[U[a * 4 + 3] / 8 | 0][2], x = (U[b * 4] - U[a * 4]) * s, z = U[b * 4 + 1] - U[a * 4 + 1]; for (const v of [a, b]) { fp[v * 2] += z; fp[v * 2 + 1] -= x; } }
    orden.forEach((v, j) => { const an = Math.round(Math.atan2(fp[v * 2 + 1], fp[v * 2]) / Math.PI * 32767); for (let r = 0; r < AN; r++) H[(nV + j * AN + r) * 4 + 3] = an; });
  }
  let bajo = 1e9, alza = -1e9; for (let i = 2; i < n * 3; i += 3) { bajo = Math.min(bajo, P[i]); alza = Math.max(alza, P[i]); }
  return { P, Q, Q0, U: UU, D, DN, I: IF, nI: F.length, nC: IF.length - F.length, top, M, lim: [bajo, alza], ...(H && { H, HN, ht }) };
}

/* ── Costuras: un listón sobre el patrón para cada hilera ── */
function listones(c) {
  const v = []; let i0 = 0;
  for (const [ti, n] of c.cu) {
    const q = Array.from({ length: n }, (_, i) => [c.k[(i0 + i) * 2] / c.uq, c.k[(i0 + i) * 2 + 1] / c.uq]); i0 += n; if (ti === 3 || n < 2) continue; const r = [1.15, .3, .42, 0, .5, 1.5][ti]; let s = 0;
    for (let i = 0; i < n - 1; i++) { // cada tramo es un rectángulo; las puntas se abren a la bisectriz para no dejar huecos
      const a = q[i], b = q[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, nor = (p0, p1) => { const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1e-6; return [-(p1[1] - p0[1]) / l, (p1[0] - p0[0]) / l]; }, nn = nor(a, b), punta = (z) => { if (!z) return nn; const m = nor(...z), x = nn[0] + m[0], y = nn[1] + m[1], l = Math.hypot(x, y); if (l < .5) return nn; const k = 1 / Math.max(.5, (x * nn[0] + y * nn[1]) / l) / l; return [x * k, y * k]; }, na = punta(i && [q[i - 1], a]), nb = punta(i < n - 2 && [b, q[i + 2]]), e = (p, m, k, z) => [p[0] + m[0] * k * r, p[1] + m[1] * k * r, k * r, z, ti];
      const A = e(a, na, 1, s), B = e(a, na, -1, s), C = e(b, nb, 1, s + L), D = e(b, nb, -1, s + L); v.push(...A, ...B, ...C, ...C, ...B, ...D); s += L;
    }
  }
  return new Float32Array(v);
}

/** Lee una prenda y la deja lista: { c: encabezado, g: lo que se sube a la tarjeta }. */
export async function arma(ruta) {
  const c = await malla(ruta), g = suaviza(c), l = listones(c), { k, c: co, ...resto } = c, q = {}; for (const n of ['tipo', 'W', 'H', 'ce', 'nc', 'ma', 'mw', 'em', 'le', 'ld', 'lz', 'uq', 'pz', 'ar']) q[n] = resto[n];
  return { c: { ...q, c: Int16Array.from(co) }, g: { ...g, cos: l } };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({ data }) => {
  try { const r = await arma(data.ruta); self.postMessage({ id: data.id, ...r }, [...new Set([r.c.c, ...Object.values(r.g)].filter(ArrayBuffer.isView).map(v => v.buffer))]); } catch (e) { self.postMessage({ id: data.id, falla: String(e?.message || e) }); }
};
