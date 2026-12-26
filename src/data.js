// Sıkıştırılmış hat ağı ve yükseklik verisini çözer.
import netB64 from '../data/net.json.gz';
import hgtB64 from '../data/height.bin.gz';
import yhtB64 from '../data/yht.json.gz'; // tools/build-yht.mjs üretir
import yhgB64 from '../data/yht-h.bin.gz';

const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const IDX = new Uint8Array(128); for (let i = 0; i < 64; i++) IDX[A64.charCodeAt(i)] = i;

async function gunzip(b64) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

export function decodePts(s) {
  const out = []; let i = 0, x = 0, z = 0;
  const rd = () => { let v = 0, m = 1, q; do { q = IDX[s.charCodeAt(i++)]; v += (q & 31) * m; m *= 32; } while (q & 32); return v & 1 ? -(v + 1) / 2 : v / 2; };
  while (i < s.length) { x += rd(); z += rd(); out.push([x / 2, z / 2]); }
  return out;
}

export const KINDS = {
  metro: 'Metro', marmaray: 'Marmaray', yht: 'YHT', tram: 'Tramvay', metrobus: 'Metrobüs',
  ferry: 'Vapur', funicular: 'Füniküler', aerial: 'Teleferik', bus: 'Otobüs',
};
export const org = { x: 0, z: 0 }; // sahne başlangıcı, bkz. Game.rebase
export const net = { lines: [], hm: null, H: null, dens: null, stations: new Map() };

export async function loadNet(progress) {
  const [a, b, a2, b2] = await Promise.all([gunzip(netB64), gunzip(hgtB64), gunzip(yhtB64), gunzip(yhgB64)]);
  progress?.(.4);
  const j = JSON.parse(new TextDecoder().decode(a));
  const y = JSON.parse(new TextDecoder().decode(a2)); net.lines = [...j.lines, ...y.lines]; net.far = farMap(y, b2); net.hm = j.hm; const { W, H } = j.hm, N = W * H, h = new Float32Array(N);
  for (let y = 0; y < H; y++) { let p = 0; for (let x = 0; x < W; x++) { const k = y * W + x; p = (p + b[k] + b[N + k] * 256) & 0xffff; h[k] = (p > 32767 ? p - 65536 : p) / 2; } }
  net.H = h;
  net.lines.forEach((l, i) => { l.i = i; l.id = l.r + '|' + l.t; l.xy = l.v.map(() => null); });
  // Kentsel yoğunluk: 819 hattın bütün duraklarının sayımı
  const D = 500, DW = Math.ceil((W * 80) / D), DH = Math.ceil((H * 80) / D), dens = new Float32Array(DW * DH);
  for (const l of net.lines) if (l.k !== 'ferry') for (const v of l.v) {
    const p = linePts(l, l.v.indexOf(v)); let i = 1, c = 0;
    for (let q = 0; q < v.d.length; q++) {
      while (i < p.length - 1 && c + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) < v.d[q]) { c += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); i++; }
      const gx = Math.floor((p[i][0] - j.hm.X0) / D), gz = Math.floor((p[i][1] - j.hm.Z0) / D);
      if (l.k !== 'yht' && gx >= 0 && gz >= 0 && gx < DW && gz < DH) dens[gz * DW + gx] += 1;
      if (l.k !== 'bus') { const nm = v.s[q]; if (!net.stations.has(nm)) net.stations.set(nm, []); const L = net.stations.get(nm); if (!L.some(e => e.l === l)) L.push({ l, x: p[i][0], z: p[i][1] }); }
    }
  }
  const sm = new Float32Array(DW * DH);
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { let s = 0, w = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= DW || Y >= DH) continue; const k = a || b ? .5 : 1; s += Math.min(12, dens[Y * DW + X]) * k; w += k; } sm[y * DW + x] = Math.min(1, s / w / 5); }
  net.dens = { g: sm, W: DW, H: DH, D };
  progress?.(.6);
}
export function linePts(l, d) { return l.xy[d] || (l.xy[d] = decodePts(l.v[d].p)); }

// İstanbul dışı: kaba ızgara ve YHT güzergâhı çevresinde iki kat ayrıntı farkı
function farMap(y, b) {
  const { g: G, n: N, lv } = y, T = b.length / 2, R = (o, len, w) => { const r = new Float32Array(len); let p = 0, row = 0; for (let i = 0; i < len; i++) { const d = b[o + i] + b[T + o + i] * 256; if (i % w === 0) { p = row = (row + d) & 0xffff; } else p = (p + d) & 0xffff; r[i] = p > 32767 ? p - 65536 : p; } return r; };
  const L = { G, N, g: R(0, G.w * G.h, G.w), lv: [] }; let o = G.w * G.h; for (const l of lv) { const B = l.c * N, w = Math.ceil((G.w - 1) * G.c / B) + 1, h = Math.ceil((G.h - 1) * G.c / B) + 1, ix = new Int32Array(w * h).fill(-1), n = l.b.length / 2, D = new Float32Array(n * N * N); for (let i = 0; i < n; i++) { const a = l.b[i * 2], c = l.b[i * 2 + 1]; if (a >= 0 && c >= 0 && a < w && c < h) ix[c * w + a] = i * N * N; const r = R(o, N * N, N); for (let q = 0; q < r.length; q++) D[i * N * N + q] = r[q] / l.u; o += N * N; } L.lv.push({ c: l.c, w, h, ix, D }); } return L;
}
function farH(x, z) {
  const { G, N, g, lv } = net.far; let u = Math.max(0, Math.min(G.w - 1.001, (x - G.x) / G.c)), v = Math.max(0, Math.min(G.h - 1.001, (z - G.z) / G.c)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.w + i, r = (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + G.w] * (1 - a) + g[k + G.w + 1] * a) * b;
  for (const l of lv) { u = (x - G.x) / l.c; v = (z - G.z) / l.c; if (u < 0 || v < 0) break; i = u | 0; j = v | 0; a = u - i; b = v - j; const nd = (p, q) => { const A = (p / N) | 0, C = (q / N) | 0; if (A >= l.w || C >= l.h) return 0; const e = l.ix[C * l.w + A]; return e < 0 ? 0 : l.D[e + (q % N) * N + p % N]; }; const p0 = l.ix[((j / N) | 0) * l.w + ((i / N) | 0)], p1 = l.ix[(((j + 1) / N) | 0) * l.w + (((i + 1) / N) | 0)]; if (p0 === undefined || p0 < 0 && !(p1 >= 0)) break; r += (nd(i, j) * (1 - a) + nd(i + 1, j) * a) * (1 - b) + (nd(i, j + 1) * (1 - a) + nd(i + 1, j + 1) * a) * b; }
  return r;
}
export function height(x, z) { // iki doğrusal yükseklik örneği (m), deniz < 0
  const { X0, Z0, W, H, CELL } = net.hm; let u = (x - X0) / CELL, v = (z - Z0) / CELL; const E = Math.max(-u, -v, u - W + 1.001, v - H + 1.001) * CELL; if (E > 1500) return farH(x, z); if (E > 0) { const w = E / 1500, y = heightIn(u, v); return y + (farH(x, z) - y) * w * w * (3 - 2 * w); } return heightIn(u, v);
}
function heightIn(u, v) { const { W, H } = net.hm;
  u = Math.max(0, Math.min(W - 1.001, u)); v = Math.max(0, Math.min(H - 1.001, v));
  const i = u | 0, j = v | 0, a = u - i, b = v - j, h = net.H, k = j * W + i;
  return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + W] * (1 - a) + h[k + W + 1] * a) * b;
}
// güzergâhtaki yerleşimler: enlem, boylam, yarıçap (m), yoğunluk
export const TOWN = [['Gebze', 40.8, 29.43, 6000, .7], ['Körfez', 40.77, 29.74, 4500, .5], ['İzmit', 40.768, 29.94, 7000, .75], ['Sapanca', 40.69, 30.27, 2500, .35], ['Adapazarı', 40.768, 30.4, 7000, .7], ['Geyve', 40.51, 30.29, 2200, .35], ['Bilecik', 40.143, 29.98, 2800, .4], ['Bozüyük', 39.905, 30.04, 3200, .45], ['Eskişehir', 39.777, 30.52, 8000, .8], ['Sivrihisar', 39.45, 31.54, 1800, .3], ['Polatlı', 39.584, 32.145, 3800, .5], ['Sincan', 39.965, 32.58, 6500, .75], ['Ankara', 39.93, 32.85, 14000, .95], ['Elmadağ', 39.92, 33.23, 2600, .35], ['Kırıkkale', 39.845, 33.51, 5000, .6], ['Yerköy', 39.638, 34.467, 2400, .35], ['Yozgat', 39.82, 34.808, 3500, .5], ['Sorgun', 39.81, 35.186, 2800, .4], ['Akdağmadeni', 39.665, 35.88, 2000, .3], ['Yıldızeli', 39.868, 36.6, 1800, .25], ['Sivas', 39.748, 37.015, 6500, .7], ['Konya', 37.872, 32.49, 10000, .85], ['Çumra', 37.573, 32.78, 2600, .35], ['Karaman', 37.18, 33.22, 4200, .55]].map(([n, a, b, r, d]) => [n, (b - 29) * Math.cos(41.03 * Math.PI / 180) * 111320, -(a - 41.03) * 111050, r, d]);
function farD(x, z) { let m = .02; for (const t of TOWN) { const e = Math.hypot(x - t[1], z - t[2]) / t[3]; if (e < 1.25) m = Math.max(m, t[4] * Math.min(1, (1.25 - e) * 1.7)); } return m; }
export function density(x, z) {
  const m = net.hm, E = Math.max(m.X0 - x, m.Z0 - z, x - m.X0 - m.W * m.CELL, z - m.Z0 - m.H * m.CELL); if (E > 0) { const f = farD(x, z); return E > 3000 ? f : densIn(x, z) * (1 - E / 3000) + f * E / 3000; } return densIn(x, z);
}
function densIn(x, z) {
  const { g, W, H, D } = net.dens, { X0, Z0 } = net.hm; let u = (x - X0) / D - .5, v = (z - Z0) / D - .5;
  u = Math.max(0, Math.min(W - 1.001, u)); v = Math.max(0, Math.min(H - 1.001, v)); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i;
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + W] * (1 - a) + g[k + W + 1] * a) * b;
}
export function transfers(line, name, x, z) { // yürüme mesafesindeki raylı/vapur aktarmaları
  const r = new Set();
  for (const L of net.stations.values()) for (const e of L) if (e.l !== line && e.l.r !== line.r && Math.hypot(e.x - x, e.z - z) < 280) r.add(e.l.k === 'metrobus' ? 'Metrobüs' : e.l.k === 'ferry' ? 'Vapur' : e.l.k === 'marmaray' ? (e.l.r === 'B1' ? 'Marmaray' : 'B2') : e.l.r);
  return [...r].slice(0, 5);
}
// Boğaz ekseninin doğusu Anadolu, batısı Avrupa yakası
const BOG = [[41.25, 29.12], [41.178, 29.081], [41.15, 29.068], [41.12, 29.083], [41.076, 29.05], [41.045, 29.033], [41.03, 29.01], [41.01, 28.995], [40.98, 29], [40.8, 28.95]];
export function side(x, z) { const la = 41.03 - z / 111050, lo = 29 + x / (Math.cos(41.03 * Math.PI / 180) * 111320); let i = 0; while (i < BOG.length - 2 && la < BOG[i + 1][0]) i++; const a = BOG[i], b = BOG[i + 1], f = Math.max(0, Math.min(1, (a[0] - la) / (a[0] - b[0]))); return lo > a[1] + (b[1] - a[1]) * f ? 'an' : 'av'; }
export const LL = (lat, lon) => [(lon - 29) * Math.cos(41.03 * Math.PI / 180) * 111320, -(lat - 41.03) * 111050];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// yabani zemin: 0 düz, 1 otluk; zemin resmi ile otlar aynı alanı kullanır
const vh = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); return (vh(i, j) * (1 - a) + vh(i + 1, j) * a) * (1 - b) + (vh(i, j + 1) * (1 - a) + vh(i + 1, j + 1) * a) * b; };
export const wild = (x, z) => vn(x / 27, z / 27) * .58 + vn(x / 9.5 + 40, z / 9.5) * .28 + vn(x / 3.4, z / 3.4 + 90) * .14;
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

// Boğaz köprüleri: ad, enlem, boylam, orta açıklık, kule boyu, tabla kotu, arka halat boyu
export const SPANS = [['15 Temmuz Şehitler Köprüsü', 41.0455, 29.0344, 1074, 165, 64, 250], ['Fatih Sultan Mehmet Köprüsü', 41.0913, 29.0612, 1090, 105, 64, 205], ['Yavuz Sultan Selim Köprüsü', 41.2031, 29.1118, 1408, 322, 64, 300]];
// tablanın kotu: ortada hafif kambur, kulelerden sonra yaklaşım rampası
export const deckY = (i, d) => { const h = SPANS[i][3] / 2, k = SPANS[i][5]; d = Math.abs(d); return d <= h ? k - 3 * (d / h) ** 2 : k - 3 - .045 * (d - h); };
