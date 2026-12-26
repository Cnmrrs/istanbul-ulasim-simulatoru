// Hat geometrisi: gerçek güzergâhı yumuşatır, arazi üzerinde eğimi sınırlı bir profil çıkarır.
import { RoadEvents } from './events.js';
import { linePts, height, hash, LL, transfers, SPANS, deckY } from './data.js';
import { Busway } from './mbus.js';
import { hasYard, yardExt, makeYard, findWork } from './points.js';
const DS = 3, EXT = 260;
const BRIDGES = SPANS.map(b => [...LL(b[1], b[2]), b[5]]);

function gauss(a, sig) { // üç kutu geçişi ≈ gauss
  if (sig < .6) return a; const r = Math.max(1, Math.round(sig)), n = a.length; let s = a;
  for (let p = 0; p < 3; p++) { const o = new Float64Array(n); let acc = 0; const at = i => s[i < 0 ? 0 : i >= n ? n - 1 : i]; for (let i = -r; i <= r; i++) acc += at(i); for (let i = 0; i < n; i++) { o[i] = acc / (2 * r + 1); acc += at(i + r + 1) - at(i - r); } s = o; }
  return s;
}
function resample(px, pz, tag, ds) {
  const n = px.length; let L = 0; const c = new Float64Array(n); for (let i = 1; i < n; i++) c[i] = L += Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]);
  const m = Math.max(2, Math.round(L / ds) + 1), X = new Float64Array(m), Z = new Float64Array(m), T = new Float64Array(m); let k = 1;
  for (let i = 0; i < m; i++) { const s = L * i / (m - 1); while (k < n - 1 && c[k] < s) k++; const u = c[k] > c[k - 1] ? (s - c[k - 1]) / (c[k] - c[k - 1]) : 0; X[i] = px[k - 1] + (px[k] - px[k - 1]) * u; Z[i] = pz[k - 1] + (pz[k] - pz[k - 1]) * u; T[i] = tag ? tag[k - 1] + (tag[k] - tag[k - 1]) * u : s; }
  return { X, Z, T, L, ds: L / (m - 1) };
}

export class Track {
  constructor(line, dir, sp) {
    this.line = line; this.dir = dir; this.sp = sp; const v = line.v[dir], raw = linePts(line, dir), kind = line.k;
    // uçları uzat ki tren peronun ötesine sığsın
    const ext = kind === 'aerial' ? 12 : kind === 'funicular' ? sp.train / 2 + 14 : EXT, n0 = raw.length;
    const e = (a, b) => { let L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / L * ext, a[1] + (a[1] - b[1]) / L * ext]; };
    const far = (i, st) => { let j = i; while (j + st >= 0 && j + st < n0 && Math.hypot(raw[j][0] - raw[i][0], raw[j][1] - raw[i][1]) < 25) j += st; return raw[j]; };
    const seg0 = v.g || [0, 0], tyK = k => { let q = 0; for (let w = 0; w < seg0.length; w += 2) if (seg0[w] <= k) q = seg0[w + 1]; return q; }, dirOf = (i, j) => { const p = far(i, j), L = Math.hypot(raw[i][0] - p[0], raw[i][1] - p[1]) || 1; return [(raw[i][0] - p[0]) / L, (raw[i][1] - p[1]) / L]; };
    const yE = hasYard(kind) && line.r !== 'T3' ? [yardExt(raw[0], dirOf(0, 1), sp, tyK(1) === 1, raw), yardExt(raw[n0 - 1], dirOf(n0 - 1, -1), sp, tyK(n0 - 1) === 1, raw)] : [null, null], P0 = yE[0] ? yE[0].pts.slice().reverse() : [e(raw[0], far(0, 1))], P1 = yE[1] ? yE[1].pts : [e(raw[n0 - 1], far(n0 - 1, -1))], ks = P0.length; const pts = [...P0, ...raw, ...P1], ext0 = P0.reduce((a, p, i) => { const q = pts[i + 1]; return a + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0);
    let a = resample(pts.map(p => p[0]), pts.map(p => p[1]), null, DS);
    // malzeme tipi (0 yüzey, 1 tünel, 2 köprü) düğümlerden örneklere
    const seg = v.g || [0, 0], cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const g = sp.smooth / DS; let sx = gauss(a.X, g / 1.7), sz = gauss(a.Z, g / 1.7); let ms = null; if (v.m) { /* yüksek hız kesiminde çizim pürüzü daha geniş aralıkta silinir */ const M = v.m, na = a.X.length, W = new Float64Array(na); let i = 1; ms = q => { while (i < cum.length - 1 && cum[i] < q) i++; const kk = Math.min(n0 - 1, Math.max(0, i - ks)); let t = M[1]; for (let w = 0; w < M.length && M[w] <= kk; w += 2) t = M[w + 1]; return t; }; for (let k = 0; k < na; k++) W[k] = ms(a.T[k]) > 150 ? 1 : 0; const w = gauss(W, 60), X2 = gauss(a.X, 24), Z2 = gauss(a.Z, 24); for (let k = 0; k < na; k++) { const u = Math.max(0, w[k] * 2 - 1); sx[k] += (X2[k] - sx[k]) * u; sz[k] += (Z2[k] - sz[k]) * u; } i = 1; } const b = resample(sx, sz, a.T, DS);
    const n = this.n = b.X.length; this.X = b.X; this.Z = b.Z; this.ds = b.ds; this.L = b.L;
    // durakları yeni parametreye taşı
    let q = 0; const map = s => { while (q < n - 1 && b.T[q] < s) q++; return q * b.ds; };
    this.stops = v.s.map((name, i) => ({ name, s: map(v.d[i] + ext0), i }));
    { const K = [], end = this.stops.length - 1; for (const s of this.stops) { s.raw = s.i; const p = K.at(-1); if (p && s.s - p.s < sp.plat * .8) { if (s.i === end && K.length > 1) K.pop(); else continue; } K.push(s); } this.stops = K; } this.stops.forEach((s, i) => s.i = i); this.yards = { start: yE[0] && makeYard(false, this.stops[0], yE[0].arc, sp), end: yE[1] && makeYard(true, this.stops.at(-1), yE[1].arc, sp) }; const Yd = [this.yards.start, this.yards.end].filter(Boolean);
    // tip dizisi
    const ty = new Uint8Array(n); { let i = 1; for (let k = 0; k < n; k++) { while (i < cum.length - 1 && cum[i] < b.T[k]) i++; const kk = Math.min(n0 - 1, Math.max(0, i - ks)); let t = 0; for (let w = 0; w < seg.length; w += 2) { if (seg[w] <= kk) t = seg[w + 1]; else break; } ty[k] = t; } }
    if (ms) { this.ms = new Float32Array(n); for (let k = 0; k < n; k++) this.ms[k] = ms(b.T[k]); } const G = new Float64Array(n); for (let i = 0; i < n; i++) G[i] = height(b.X[i], b.Z[i]); this.G = G; this._ty = ty;
    if (sp.road) for (let i = 0; i < n; i++) if (ty[i] === 1 && G[i] >= 0) ty[i] = 0;
    if (kind === 'ferry' || kind === 'aerial') ty.fill(3);
    else {
      for (let i = 0; i < n; i++) if (G[i] < -.5 && ty[i] !== 1) ty[i] = 2;
      const runs = (val, min, to) => { let i = 0; while (i < n) { let j = i; while (j < n && ty[j] === ty[i]) j++; if (ty[i] === val && (j - i) * b.ds < min && i > 0 && j < n) ty.fill(to ?? ty[i - 1], i, j); i = j; } };
      runs(1, 45, 0); runs(0, 70); runs(2, 24, 0); for (const y of Yd) { const a = Math.max(0, Math.floor(Math.min(y.a, y.st.s) / b.ds) - (y.end ? 0 : 9)), c = Math.min(n, Math.ceil(Math.max(y.b, y.st.s) / b.ds) + (y.end ? 9 : 0)), q = ty[Math.min(n - 1, Math.round(y.st.s / b.ds))]; ty.fill(q === 1 ? 1 : 0, y.end ? Math.round((y.st.s + sp.plat / 2 + 6) / b.ds) : 0, y.end ? n : Math.round((y.st.s - sp.plat / 2 - 6) / b.ds)); y.ty = q === 1 ? 1 : 0; }
    }
    // dikey profil
    const gs = gauss(G, 14), y = new Float64Array(n), line0 = hash(line.r);
    for (let i = 0; i < n; i++) { const s = i * b.ds; if (ty[i] === 1) y[i] = gs[i] < 1 ? (kind === 'marmaray' || kind === 'yht' ? -48 : -24) : gs[i] - sp.depth; else if (ty[i] === 2) y[i] = Math.max(gs[i] + (sp.road ? 3 : 7), 9); else y[i] = gs[i] + .4; }
    if (kind === 'yht') this.railProfile(y, G, gs);
    if (kind === 'ferry') y.fill(0);
    else if (kind === 'aerial') { const A = Math.max(gs[0], 2) + 7, B = Math.max(gs[n - 1], 2) + 7; let lift = 0; for (let i = 0; i < n; i++) { const u = i / (n - 1); lift = Math.max(lift, gs[i] + 9 - (A + (B - A) * u)); } for (let i = 0; i < n; i++) { const u = i / (n - 1); y[i] = A + (B - A) * u + Math.sin(u * Math.PI) * Math.max(4, lift) * Math.min(1, u * 8, (1 - u) * 8); } }
    else {
      if (kind !== 'yht') { let i = 0; while (i < n) { if (ty[i] !== 2) { i++; continue; } let j = i; while (j < n && ty[j] === 2) j++; const a0 = y[Math.max(0, i - 6)], b0 = y[Math.min(n - 1, j + 5)]; let peak = 0; for (let k = i; k < j; k++) for (const B of BRIDGES) if (Math.hypot(b.X[k] - B[0], b.Z[k] - B[1]) < 120) peak = B[2];
        for (let k = i; k < j; k++) { const u = (k - i) / (j - i || 1); const base = a0 + (b0 - a0) * u; y[k] = peak && G[k] < 25 ? peak : Math.max(G[k] < 0 ? 12 : gs[k] + 4, base); } i = j; } }
      if (kind === 'funicular') { const s0 = Math.round(this.stops[0].s / b.ds), s1 = Math.round(this.stops.at(-1).s / b.ds); const under = ty[n >> 1] === 1, A = gs[s0] - (under ? 9 : -5), B = gs[s1] - (under ? 9 : -6); const w = Math.round(sp.train * .62 / b.ds); for (let i = 0; i < n; i++) { const u = Math.max(0, Math.min(1, (i - s0 - w) / (s1 - s0 - 2 * w))); y[i] = A + (B - A) * u; } }
      const lim = sp.grade * b.ds; const U = Float64Array.from(y), Lo = Float64Array.from(y);
      const flat = new Uint8Array(n); if (kind !== 'bus') for (const s of this.stops) { const c = Math.round(s.s / b.ds), w = Math.round(sp.plat * .5 / b.ds); flat.fill(1, Math.max(0, c - w), c + w); } for (const y of Yd) flat.fill(1, Math.max(0, Math.floor(y.a / b.ds) - 3), Math.ceil(y.b / b.ds) + 3);
      const st = i => flat[i] ? lim * .16 : lim;
      for (let i = 1; i < n; i++) { U[i] = Math.min(U[i], U[i - 1] + st(i)); Lo[i] = Math.max(Lo[i], Lo[i - 1] - st(i)); } for (let i = n - 2; i >= 0; i--) { U[i] = Math.min(U[i], U[i + 1] + st(i)); Lo[i] = Math.max(Lo[i], Lo[i + 1] - st(i)); }
      for (let i = 0; i < n; i++) y[i] = (U[i] + Lo[i]) / 2;
    }
    this.Y = kind === 'ferry' || kind === 'aerial' ? y : gauss(y, kind === 'bus' ? 5 : kind === 'funicular' ? 4 : kind === 'yht' ? 40 : 9); this.ty = ty;
    if (kind === 'yht') this.railTypes(gs);
    else if (!['ferry', 'aerial', 'funicular'].includes(kind)) for (let i = 0; i < n; i++) if (ty[i] === 0 && this.Y[i] > gs[i] + 6 && !this.inYard(i * b.ds, 60)) ty[i] = 2; else if (ty[i] === 2 && G[i] >= 0 && this.Y[i] < gs[i] + 1.5) ty[i] = 0; else if (ty[i] === 1 && this.Y[i] > gs[i] - 3.5 && G[i] > 0 && !sp.road) this.Y[i] = Math.min(this.Y[i], gs[i] - 3.5);
    if (!['ferry', 'aerial', 'funicular', 'yht'].includes(kind)) { const lim = sp.grade * b.ds, Y = this.Y; for (let i = 1; i < n; i++) Y[i] = Math.min(Y[i], Y[i - 1] + lim); for (let i = n - 2; i >= 0; i--) Y[i] = Math.min(Y[i], Y[i + 1] + lim); this.Y = gauss(Y, 6); }
    if (sp.road) this.bridgeProfile(b, gs);
    // yön ve eğrilik
    const hx = new Float32Array(n), hz = new Float32Array(n), K = new Float32Array(n); for (let i = 0; i < n; i++) { const p = Math.max(0, i - 1), r = Math.min(n - 1, i + 1); let dx = b.X[r] - b.X[p], dz = b.Z[r] - b.Z[p]; const L = Math.hypot(dx, dz) || 1; hx[i] = dx / L; hz[i] = dz / L; }
    const w = Math.max(2, Math.round((kind === 'bus' ? 6 : kind === 'yht' ? 75 : 12) / b.ds)); for (let i = 0; i < n; i++) { const p = Math.max(0, i - w), r = Math.min(n - 1, i + w); K[i] = Math.asin(Math.max(-1, Math.min(1, hx[p] * hz[r] - hz[p] * hx[r]))) / ((r - p) * b.ds || 1); if (hx[p] * hx[r] + hz[p] * hz[r] < 0) K[i] = Math.sign(K[i] || 1) * .12; }
    this.hx = hx; this.hz = hz; this.K = K;
    // istasyon özellikleri
    this.stops.forEach((s, i) => {
      const k = this.ix(s.s), h = hash(s.name); s.ty = ty[k]; s.x = b.X[k]; s.z = b.Z[k]; s.center = s.s; s.front = Math.min(this.L - 6, s.s + sp.train / 2); if (kind === 'bus') s.front = s.s + 5; if (kind === 'ferry') s.front = s.s;
      s.a = s.center - sp.plat / 2; s.b = s.center + sp.plat / 2; if (kind === 'bus') { s.a = s.s - 12; s.b = s.s + 6; }
      s.hash = h; s.side = kind === 'metrobus' ? 1 : kind === 'bus' ? 1 : sp.tunnel === 'bore' && s.ty === 1 && kind !== 'tram' ? -1 : 1; s.tr = kind === 'bus' ? [] : transfers(line, s.name, s.x, s.z);
      s.pop = .35 + ((h >>> 8) % 100) / 100 * .5 + s.tr.length * .18;
    });
    if (kind === 'metrobus') this.mb = new Busway(this, s => { let q = 0; while (q < n - 1 && b.T[q] < s + ext0) q++; return q * b.ds; });
    this.limits(line0); this.hashGrid();
  }
  // YHT: tünel ve viyadükler iki ucu arasında düz geçilir, yarma ve dolguyla yumuşak bir boy kesit çıkar
  railProfile(y, G, gs) {
    const { ty, n, ds } = { ty: this._ty, n: G.length, ds: this.ds }; for (let i = 0; i < n;) { if (!ty[i]) { y[i] = gs[i] + .5; i++; continue; } let j = i, sea = false; while (j < n && ty[j] === ty[i]) { if (G[j] < 1) sea = true; j++; } if (!(sea && ty[i] === 1)) { const a = gs[Math.max(0, i - 4)] + .5, b = gs[Math.min(n - 1, j + 3)] + .5; for (let k = i; k < j; k++) { const u = (k - i + 1) / (j - i + 1); y[k] = a + (b - a) * u; if (ty[i] === 2) y[k] = Math.max(y[k], G[k] < 0 ? 9 : gs[k] + 5); } } i = j; }
    const s = gauss(y, 110); for (let i = 0; i < n; i++) y[i] = s[i];
  }
  railTypes(gs) { const { ty, Y, n, ds, G } = this; for (let i = 0; i < n; i++) { const h = Y[i] - gs[i]; if (G[i] < .5) { if (ty[i] !== 1) { ty[i] = 2; } continue; } if (ty[i] === 0 && h > 11) ty[i] = 2; else if (ty[i] === 0 && h < -22) ty[i] = 1; else if (ty[i] === 2 && h < 2.5) ty[i] = 0; else if (ty[i] === 1 && h > -7.5) ty[i] = h > 11 ? 2 : 0; }
    for (const [v, min] of [[1, 90], [2, 36], [0, 60]]) for (let i = 0; i < n;) { let j = i; while (j < n && ty[j] === ty[i]) j++; if (ty[i] === v && (j - i) * ds < min && i > 0 && j < n && G[i] >= .5) ty.fill(v ? 0 : ty[i - 1], i, j); i = j; }
    for (const s of this.stops) { const a = this.ix(s.s - this.sp.plat / 2 - 20), b = this.ix(s.s + this.sp.plat / 2 + 20), q = ty[this.ix(s.s)] === 2 ? 2 : 0; ty.fill(q, a, b + 1); } }
  ix(s) { return Math.max(0, Math.min(this.n - 1, Math.round(s / this.ds))); }
  // konum: s boyunca, yanal o (sağ +), yukarı u
  at(s, o = 0, u = 0, out = {}) {
    let f = s / this.ds; f = Math.max(0, Math.min(this.n - 1.0001, f)); const i = f | 0, t = f - i, a = this.X, b = this.Z, y = this.Y;
    let dx = this.hx[i] + (this.hx[i + 1] - this.hx[i]) * t, dz = this.hz[i] + (this.hz[i + 1] - this.hz[i]) * t; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    out.dx = dx; out.dz = dz; out.x = a[i] + (a[i + 1] - a[i]) * t - dz * o; out.z = b[i] + (b[i + 1] - b[i]) * t + dx * o; out.y = y[i] + (y[i + 1] - y[i]) * t + u; out.g = (y[i + 1] - y[i]) / this.ds; out.k = this.K[i]; return out;
  }
  limits() { // eğrilikten hız sınırı
    const { sp, n } = this, KK = gauss(this.K, (sp.kind === 'bus' ? 4 : sp.kind === 'tram' ? 6 : sp.kind === 'yht' ? 60 : 16) / this.ds), step = sp.vmax > 60 ? 10 : 5, V = new Float32Array(n), min = sp.kind === 'ferry' ? 12 : sp.kind === 'bus' ? 15 : 20;
    for (let i = 0; i < n; i++) { const v = Math.sqrt(sp.alat / Math.max(1e-5, Math.abs(KK[i]))) * 3.6; V[i] = Math.min(sp.vmax, Math.max(Math.min(min, sp.vmax), Math.floor(v / step) * step)); if (this.ms) { const m = Math.min(sp.vmax, this.ms[i]); V[i] = V[i] > m * .86 ? m : Math.max(V[i], Math.round(m * .06) * 10); } }
    if (sp.kind !== 'bus') for (const s of this.stops) { const a = this.ix(s.a - 10), b = this.ix(s.b); for (let i = a; i <= b; i++) V[i] = Math.min(V[i], sp.station); }
    const w = Math.round((sp.kind === 'bus' ? 15 : 45) / this.ds), M = Float32Array.from(V); // kısa dalgalanmaları birleştir
    for (let i = 0; i < n; i++) { let m = V[i]; for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k += 2) if (V[k] < m) m = V[k]; M[i] = m; }
    const minLen = (sp.kind === 'bus' ? 50 : sp.kind === 'tram' ? 90 : sp.vmax > 200 ? 900 : sp.vmax > 90 ? 420 : 240) / this.ds;
    for (let pass = 0; pass < 6; pass++) { let i = 0, ch = 0; while (i < n) { let j = i; while (j < n && M[j] === M[i]) j++; const l = i ? M[i - 1] : 0, r = j < n ? M[j] : 0; if (j - i < minLen && M[i] > Math.max(l, r) && Math.max(l, r) > 0) { M.fill(Math.max(l, r), i, j); ch = 1; } i = j; } if (!ch) break; }
    for (let i = 0; i < n;) { let j = i; while (j < n && M[j] === M[i]) j++; const l = i ? M[i - 1] : 0, r = j < n ? M[j] : 0; if (l && r && (j - i) * this.ds < 60 && Math.min(l, r) < M[i]) M.fill(Math.min(l, r), i, j); i = j; } // ara basamaklar
    for (const y of [this.yards.start, this.yards.end]) if (y) for (let i = y.end ? this.ix(y.sig - 25) : 0; i <= (y.end ? n - 1 : this.ix(y.b + 4)); i++) M[i] = Math.min(M[i], y.v);
    this.V = M; this.sign(); }
  sign() { const M = this.V, n = this.n; this.signs = []; for (let i = 1; i < n; i++) if (M[i] !== M[i - 1]) { this.signs.push({ s: i * this.ds, v: M[i], up: M[i] > M[i - 1] }); }
  }
  inYard(s, m = 0) { const { start: a, end: b } = this.yards; return a && s < a.b + m ? a : b && s > b.a - m ? b : null; }
  addWork(from, to, seed) { const w = this.work = findWork(this, from, to, seed); if (!w) return null; for (let i = this.ix(w.a - 45); i <= this.ix(w.b + 5); i++) this.V[i] = Math.min(this.V[i], w.v); this.sign(); return w; }
  // sefer boyunca yol olayları (kaza, arıza, bakım)
  addEvents(kind, from, to, seed, freq) { this.ev = new RoadEvents(this, kind, from, to, seed, freq); return this.ev; }
  limit(s) { return this.V[this.ix(s)]; }
  // Boğaz köprüsü: orta açıklıkta tabla kotu sabit, iki yanda en çok %4,5 eğimle araziye iner
  bridgeProfile(b, gs) {
    const Y = this.Y, ty = this.ty, n = Y.length, ds = b.ds; BRIDGES.forEach(([x, z], bi) => { let m = 150, k = -1; for (let i = 0; i < n; i++) { const e = Math.hypot(b.X[i] - x, b.Z[i] - z); if (e < m) { m = e; k = i; } } if (k < 0) return; const hs = SPANS[bi][3] / 2, w = Math.round(hs / ds); if (k < w || k + w >= n) return;
      for (let i = k - w; i <= k + w; i++) { Y[i] = deckY(bi, (i - k) * ds); ty[i] = 2; } const end = []; for (const d of [-1, 1]) { const e = k + d * w, y0 = Y[e]; let i = e + d, p = y0; for (; i >= 0 && i < n; i += d) { const L = .045 * ds, y = Math.max(p - L, Math.min(p + L, Y[i])); if (y === Y[i] && Math.abs(i - e) * ds > 900) break; p = Y[i] = y; } end.push(Math.max(0, Math.min(n - 1, i))); }
      const a = Math.max(0, end[0] - 25), c = Math.min(n - 1, end[1] + 25), G = gauss(Y, 9); for (let i = a; i <= c; i++) { const u = Math.min(1, Math.min(i - a, c - i) / 20); Y[i] += (G[i] - Y[i]) * u; }
      const near = Math.round(45 / ds); for (let i = a; i <= c; i++) { const h = Y[i] - gs[i]; ty[i] = Math.abs(i - k) <= w + near || h > 3 ? 2 : h < 1.5 ? 0 : ty[i] === 1 ? 0 : ty[i]; } for (let i = a; i <= c;) { let j = i; while (j <= c && ty[j] === ty[i]) j++; if ((j - i) * ds < 45 && i > a && j <= c) ty.fill(ty[i - 1], i, j); i = j; }
      let p = k, q = k; const M = Math.round((hs + 200) / ds); while (p > 0 && k - p < M && ty[p - 1] === 2) p--; while (q < n - 1 && q - k < M && ty[q + 1] === 2) q++; this.span = { i: bi, s0: k * ds, hs, a: p * ds, b: q * ds }; });
  }
  type(s) { return this.ty[this.ix(s)]; }
  hashGrid() { const g = this.grid = new Map(), C = 50; for (let i = 0; i < this.n; i += 2) { const k = Math.floor(this.X[i] / C) + ',' + Math.floor(this.Z[i] / C); let a = g.get(k); if (!a) g.set(k, a = []); a.push(i); } }
  near(x0, z0, x1, z1) { const C = 50, r = []; for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++) { const q = this.grid.get(a + ',' + b); if (q) r.push(...q); } return r; }
  stationAt(s, m = 0) { return this.stops.find(t => s >= t.a - m && s <= t.b + m); }
}
