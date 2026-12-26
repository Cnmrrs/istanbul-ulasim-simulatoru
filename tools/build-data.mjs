// OSM + yükseklik verisini oyunun kullandığı tek pakete çevirir.
// Kullanım: node tools/build-data.mjs <ham-veri-klasörü>
import fs from 'fs'; import zlib from 'zlib'; import path from 'path'; import { PNG } from 'pngjs';
const RAW = process.argv[2]; if (!RAW) throw new Error('ham veri klasörü gerekli');
const J = f => JSON.parse(fs.readFileSync(path.join(RAW, f)));
const LAT0 = 41.03, LON0 = 29.0, KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 111050;
const proj = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const rail = J('rail.json'), bus = J('busgeo.json');
const nodes = new Map(), ways = new Map(), rels = new Map();
for (const src of [bus, rail]) for (const e of src.elements) {
  if (e.type === 'node') nodes.set(e.id, { p: proj(e.lat, e.lon), t: e.tags || {} });
  else if (e.type === 'way' && e.geometry) ways.set(e.id, { g: e.geometry.filter(Boolean).map(q => proj(q.lat, q.lon)), t: e.tags || {} });
  else if (e.type === 'relation') rels.set(e.id, e);
}
const isStop = r => /^stop/.test(r) || r === 'terminal', isPlat = r => /^platform/.test(r);

const touch = (p, w) => { const g = w.g, a = g[0], b = g[g.length - 1]; if (d(a, b) < .5) return Math.min(...g.map(q => d(q, p))); return Math.min(d(a, p), d(b, p)); };
function reorder(list) { // yanlış sıralanmış yolları bağlantıya göre dizer
  const L = list.filter(w => w.g.length > 1), out = []; if (L.length < 2) return L;
  let w = L.shift(); out.push(w); let end = touch(w.g[w.g.length - 1], L[0]) <= touch(w.g[0], L[0]) ? w.g[w.g.length - 1] : w.g[0];
  while (L.length) { let k = 0; if (touch(end, L[0]) > 5) { const j = L.slice(0, 60).findIndex(q => touch(end, q) < 1.5); if (j > 0) k = j; }
    w = L.splice(k, 1)[0]; out.push(w); const a = w.g[0], b = w.g[w.g.length - 1]; if (d(a, b) < .5) { const n = L[0]; end = n ? w.g.reduce((m, q) => touch(q, n) < touch(m, n) ? q : m, end) : end; } else end = d(end, a) <= d(end, b) ? b : a; }
  return out;
}
function chain(list, start) { // ilk duraktan başlayıp uç uca eklenen parçaları dizer
  const L = list.filter(w => w.g.length > 1), out = []; let end = start;
  while (L.length) { let k = 0, m = 1e9; L.forEach((w, i) => { const e = touch(end, w); if (e < m - .5) { m = e; k = i; } }); if (m > 400 && out.length) break;
    const w = L.splice(k, 1)[0], a = w.g[0], b = w.g[w.g.length - 1]; if (out.some(q => (d(q.g[0], a) < 1 && d(q.g.at(-1), b) < 1) || (d(q.g[0], b) < 1 && d(q.g.at(-1), a) < 1))) continue; out.push(w); end = d(end, a) <= d(end, b) ? b : a; }
  return out;
}
function stitch(list, start) { const A = stitch0(list); if (A.gaps && start) { const o = stitch0(reorder(list)); let best = o.gapSum < A.gapSum ? o : A; if (list.length < 40 && best.maxGap > 100) { const c = stitch0(chain(list, start), start); if (c.maxGap < best.maxGap) best = c; } return best; } return A; }
function stitch0(list, start) { // sıralı yolları tek çizgiye bağlar
  let out = [], seg = [], maxGap = 0, gaps = 0, gapSum = 0;
  for (let i = 0; i < list.length; i++) {
    let g = list[i].g; if (g.length < 2) continue;
    const next = list[i + 1]?.g, closed = d(g[0], g[g.length - 1]) < .5 && g.length > 3;
    if (closed && out.length) {
      const ring = g.slice(0, -1), end = out[out.length - 1];
      const near = p => ring.reduce((b, q, k) => d(q, p) < d(ring[b], p) ? k : b, 0);
      const a = near(end), z = next ? (ring.findIndex(q => Math.min(d(q, next[0]), d(q, next[next.length - 1])) < .5)) : a;
      g = []; let k = a; const zz = z < 0 ? a : z; do { g.push(ring[k]); if (k === zz) break; k = (k + 1) % ring.length; } while (g.length <= ring.length);
      if (g.length < 1) continue;
    } else if (!out.length && start) { if (d(start, g[g.length - 1]) < d(start, g[0])) g = [...g].reverse();
    } else if (!out.length) {
      if (next && Math.min(d(g[0], next[0]), d(g[0], next[next.length - 1])) < Math.min(d(g[g.length - 1], next[0]), d(g[g.length - 1], next[next.length - 1]))) g = [...g].reverse();
    } else { const e = out[out.length - 1]; if (d(e, g[g.length - 1]) < d(e, g[0])) g = [...g].reverse(); }
    if (out.length) { const gap = d(out[out.length - 1], g[0]); if (gap > 5) { gaps++; gapSum += gap; maxGap = Math.max(maxGap, gap); } }
    const t = list[i].t, ty = t.tunnel && t.tunnel !== 'no' ? 1 : t.bridge && t.bridge !== 'no' ? 2 : t.covered === 'yes' ? 1 : 0;
    for (const p of g) { if (out.length && d(out[out.length - 1], p) < .3) continue; out.push(p); seg.push(ty); }
  }
  return { pts: out, ty: seg, maxGap, gaps, gapSum };
}
const cum = p => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + d(p[i], p[i - 1])); return c; };
function project(p, pts, c, from) { // from'dan ileri en yakın nokta
  let best = 1e9, bs = 0;
  for (let i = 1; i < pts.length; i++) {
    if (c[i] < from) continue;
    const a = pts[i - 1], b = pts[i], L = c[i] - c[i - 1] || 1; let u = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L); u = Math.max(0, Math.min(1, u));
    const q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], e = d(p, q), s = c[i - 1] + u * L; if (s < from - 1) continue;
    if (e < best - 3 - Math.max(0, s - from) * .004) { best = e; bs = s; }
  } return [bs, best];
}
function locals(p, pts, c) { // hatta yakın geçişlerin yerel minimumları
  const o = []; let cur = null; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = c[i] - c[i - 1] || 1; const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L))); const e = Math.hypot(a[0] + (b[0] - a[0]) * u - p[0], a[1] + (b[1] - a[1]) * u - p[1]), s = c[i - 1] + u * L;
    if (e < 90) { if (!cur || s - cur[2] > 120) { cur = [s, e, s]; o.push(cur); } else { cur[2] = s; if (e < cur[0 + 1]) { cur[0] = s; cur[1] = e; } } } } return o; }
function align(cand) { // sırası artan en iyi durak dizisi
  const S = []; cand.forEach(([n, l], i) => l.forEach(q => S.push({ n, i, s: q[0], e: q[1] }))); let best = null; for (let a = 0; a < S.length; a++) { const A = S[a]; A.v = 150 - A.e; A.p = null; for (let b = a - 1; b >= 0; b--) { const B = S[b]; if (B.i >= A.i || B.s + 50 > A.s) continue; const v = B.v + 150 - A.e; if (v > A.v) { A.v = v; A.p = B; } } if (!best || A.v > best.v) best = A; }
  const o = []; while (best) { o.push([best.n, best.s]); best = best.p; } return o.reverse(); }
function rdp(pts, ty, tol) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  for (let i = 1; i < pts.length; i++) if (ty[i] !== ty[i - 1]) keep[i] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; const A = pts[a], B = pts[b], L = d(A, B);
    for (let i = a + 1; i < b; i++) { const e = L < .01 ? d(A, pts[i]) : Math.abs((B[0] - A[0]) * (A[1] - pts[i][1]) - (A[0] - pts[i][0]) * (B[1] - A[1])) / L; if (e > m) { m = e; k = i; } }
    if (k > 0 && m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } }
  const o = [], t = []; pts.forEach((p, i) => { if (keep[i]) { o.push(p); t.push(ty[i]); } }); return [o, t];
}
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const vint = v => { v = v < 0 ? -v * 2 - 1 : v * 2; let s = ''; do { const q = v % 32; v = Math.floor(v / 32); s += A64[q + (v ? 32 : 0)]; } while (v); return s; };
const enc = p => { let x = 0, z = 0, s = ''; for (const q of p) { const a = Math.round(q[0] * 2), b = Math.round(q[1] * 2); s += vint(a - x) + vint(b - z); x = a; z = b; } return s; };
const clean = n => n.replace('Kadıköy - İDO- Metro', 'Kadıköy İDO-Metro').replace('Avcılar Merkez-Üniversite Kampüsü', 'Avcılar Merkez').replace(/\s*\(.*?(metro|tramvay|istasyon).*?\)/i, '').replace(/\s+(İstasyonu|Metro İstasyonu|Durağı)$/i, '').replace(/^(M\d+[AB]?|T\d|F\d|B\d)\s*[-:]\s*/, '').trim();

function route(id, kind) {
  const r = rels.get(id); if (!r) return null;
  const trk = r.members.filter(m => m.type === 'way' && !isPlat(m.role) && ways.has(m.ref)).map(m => ways.get(m.ref)).filter(w => !/platform/.test(w.t.railway || w.t.public_transport || ''));
  if (!trk.length) return null;
  const first = r.members.find(m => m.type === 'node' && nodes.has(m.ref)); const s = stitch(trk, first && nodes.get(first.ref).p); if (s.pts.length < 2) return null;
  let c = cum(s.pts), len = c[c.length - 1]; if (len < 150) return null;
  const nm = m => nodes.get(m.ref)?.t.name;
  const S = r.members.filter(m => m.type === 'node' && isStop(m.role)), P = r.members.filter(m => m.type === 'node' && isPlat(m.role));
  let mem = P.filter(nm).length > S.filter(nm).length ? P : S; if (!mem.filter(nm).length) mem = r.members.filter(m => m.type === 'node');
  const cand = []; let last = ''; for (const m of mem) { const n = nodes.get(m.ref); if (!n || !n.t.name) continue; const name = clean(n.t.name); if (name === last) continue; last = name; const c2 = locals(n.p, s.pts, c); if (c2.length) cand.push([name, c2]); }
  const stops = align(cand);
  return { id, pts: s.pts, ty: s.ty, len, stops, gaps: s.gaps, maxGap: s.maxGap, tags: r.tags };
}
const parse = n => { const m = (n || '').replace(/^[^:]*:\s*/, '').split(/\s*(?:→|=>|⇒|↔|–| - |->)\s*/); return [m[0]?.trim(), m[m.length - 1]?.trim()]; };
function finish(R, kind) {
  let { pts, ty, stops, len } = R; const [a, b] = parse(R.tags.name);
  const margin = kind === 'ferry' || kind === 'aerial' ? 0 : 1;
  if (stops.length < 2 || kind === 'aerial') { if (kind === 'bus' && stops.length < 2) return null; stops = [[R.tags.from || a || 'Başlangıç', 0], [R.tags.to || b || 'Son durak', len]]; }
  if (kind === 'ferry') { if (stops[0][1] > 200) stops.unshift([a, 0]); if (len - stops[stops.length - 1][1] > 200) stops.push([b, len]); stops[0][1] = 0; stops[stops.length - 1][1] = len; }
  [pts, ty] = rdp(pts, ty, kind === 'bus' ? 1.2 : kind === 'ferry' ? 4 : .25);
  const seg = []; let p = -1; ty.forEach((t, i) => { if (t !== p) { seg.push(i, t); p = t; } });
  return { n: stops[0][0] + ' → ' + stops[stops.length - 1][0], p: enc(pts), g: seg.length > 2 || seg[1] ? seg : undefined, s: stops.map(q => q[0]), d: stops.map(q => Math.round(q[1])), L: Math.round(len) };
}
const revR = R => { const [a, b] = parse(R.tags.name); return { ...R, pts: [...R.pts].reverse(), ty: [...R.ty].reverse(), stops: R.stops.map(q => [q[0], R.len - q[1]]).reverse(), tags: { ...R.tags, name: `${b} → ${a}` } }; };
const join = (A, B) => { const g = d(A.pts.at(-1), B.pts[0]); const off = A.len + g; return { ...A, pts: [...A.pts, ...B.pts], ty: [...A.ty, ...B.ty], len: off + B.len, stops: [...A.stops, ...B.stops.map(q => [q[0], q[1] + off]).filter(q => q[0] !== A.stops.at(-1)[0])], tags: { name: `${A.stops[0][0]} → ${B.stops.at(-1)[0]}` } }; };
function pair(ids, kind) { // iki yönü karşılaştırır, bozuk olanı sağlamın tersiyle değiştirir
  const R = ids.map(i => typeof i === 'object' ? i : route(i, kind)).filter(Boolean); if (R.length === 1) return [R[0], revR(R[0])];
  const score = r => r.gaps * 5 + Math.max(0, r.len / Math.min(R[0].len, R[1].len) - 1.06) * 40 + (Math.max(R[0].stops.length, R[1].stops.length) - r.stops.length); const [a, b] = R.map(score);
  if (a >= 2 && a > b) R[0] = revR(R[1]); else if (b >= 2 && b >= a) R[1] = revR(R[0]); return R; }
const lines = []; const rep = [];
function add(kind, ref, title, color, op, ids, opt = {}) {
  if (kind !== 'bus' && kind !== 'ferry' && kind !== 'aerial' && !opt.one) ids = pair(ids, kind); const dirs = []; for (const id of ids) { const R = typeof id === 'object' ? id : route(id, kind); if (!R) { rep.push(`! ${ref} ${id} boş`); continue; } const f = finish(R, kind); if (!f) { continue; }
    if (kind !== 'bus') rep.push(`${kind} ${ref} ${f.n} ${(R.len / 1000).toFixed(1)}km durak:${f.s.length} boşluk:${R.gaps}/${R.maxGap.toFixed(0)}m yer:${R.ty.filter(x => x == 1).length}/${R.ty.filter(x => x == 2).length}/${R.ty.length}`); dirs.push(f); }
  if (!dirs.length) return; lines.push({ k: kind, r: ref, t: title || dirs[0].n.replace(' → ', ' – '), c: color, o: op, v: dirs, ...opt });
}
const M = 'Metro İstanbul', TC = 'TCDD Taşımacılık';
add('metro', 'M1A', '', '#ee3124', M, [305496, 7719077]); add('metro', 'M1B', '', '#ee3124', M, [4289712, 7719075]);
add('metro', 'M2', '', '#009944', M, [11341406, 7719074]); add('metro', 'M2', 'Sanayi – Seyrantepe', '#009944', M, [7719796, 7719795], { x: 'S' });
add('metro', 'M3', '', '#00a8e1', M, [4289797, 7719073]); add('metro', 'M4', '', '#e91e76', M, [2396287, 11341395]);
add('metro', 'M5', '', '#683064', M, [11344904, 11344905]); add('metro', 'M6', '', '#caa977', M, [7719781, 7719780]);
add('metro', 'M7', '', '#f89aba', M, [join(route(15085833), route(11799409)), join(route(11799410), route(15085834))]);
add('metro', 'M8', '', '#447abe', M, [14900216, 14900217]); add('metro', 'M9', '', '#f0e514', M, [4289800, 7719072]);
add('metro', 'M11', '', '#ab548f', TC, [15083964, 15083963]); add('metro', 'M12', '', '#cad300', M, [23131333, 23131334]);
add('marmaray', 'B1', 'Marmaray', '#2d5f8b', TC, [9987139, 9468040]); add('marmaray', 'B1', 'Marmaray: Ataköy – Pendik', '#2d5f8b', TC, [4289742, 4511012], { x: 'K' }); add('marmaray', 'B2', '', '#77787c', TC, [14039181, 16822093]);
add('tram', 'T1', '', '#004f7d', M, [2962729, 151819]); add('tram', 'T2', '', '#92aaa0', 'İETT', [4488483, 301617]);
add('tram', 'T3', 'Kadıköy – Moda', '#a86528', M, [2409338], { one: 1 }); add('tram', 'T4', '', '#f47e46', M, [7420265, 7420264]);
add('tram', 'T5', '', '#7c72b3', M, [12174616, 12174615]); add('tram', 'T6', '', '#e47a7b', TC, [19587363, 16400029]);
add('funicular', 'F1', '', '#7c7358', M, [300961, 13313678]); { const pts = [[-2180, 792], [-2181, 530], [-2183, 392], [-2184, 184]]; add('funicular', 'F2', 'Tünel: Karaköy – Beyoğlu', '#7c7358', 'İETT', [{ pts, ty: [1, 1, 1, 1], len: cum(pts).at(-1), stops: [['Karaköy', 0], ['Beyoğlu', 608]], gaps: 0, maxGap: 0, tags: { name: 'Karaköy → Beyoğlu' } }]); }
add('funicular', 'F3', '', '#7c7358', M, [9476599, 9488735]); add('funicular', 'F4', '', '#7c7358', M, [14738977, 14738978]);
for (const [ref, rid, wid, a, b] of [['TF1', 9696513, 280627255, 'Maçka', 'Taşkışla'], ['TF2', 20170893, 35384825, 'Eyüp', 'Piyer Loti']]) {
  const g = ways.get(wid).g, rev = [...g].reverse(), f = (p, x, y) => ({ id: wid, pts: p, ty: p.map(() => 0), len: cum(p).at(-1), stops: [], gaps: 0, maxGap: 0, tags: { name: `${x} → ${y}` } });
  add('aerial', ref, `${a} – ${b}`, '#68bcb0', M, [f(g, a, b), f(rev, b, a)]);
}
for (const [ref, ids] of Object.entries({ '34': [7399311, 2353630], '34AS': [7399563, 19063554], '34BZ': [18769049, 19026432], '34C': [18769050, 19063703], '34B': [18769051, 19026431], '34G': [14041331, 19021153], '34Z': [2786585, 19060016] })) add('metrobus', ref, '', '#c8a24a', 'İETT', ids);
// yükseklik haritası
const CELL = 80, X0 = -83500, X1 = 54500, Z0 = -35500, Z1 = 28500, W = Math.round((X1 - X0) / CELL) + 1, H = Math.round((Z1 - Z0) / CELL) + 1;
const tc = new Map(); const tile = (x, y) => { const k = x + '_' + y; if (!tc.has(k)) { const f = path.join(RAW, 'tiles', k + '.png'); tc.set(k, fs.existsSync(f) ? PNG.sync.read(fs.readFileSync(f)) : null); } return tc.get(k); };
const N = 4096 * 256, hgt = (x, z) => { const lon = x / KX + LON0, lat = LAT0 - z / KZ; const px = (lon + 180) / 360 * N, py = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N; const t = tile(Math.floor(px / 256), Math.floor(py / 256)); if (!t) return 0; const o = ((Math.floor(py) & 255) * 256 + (Math.floor(px) & 255)) * 4; return t.data[o] * 256 + t.data[o + 1] + t.data[o + 2] / 256 - 32768; };
const G = new Int16Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, w = 0; for (const a of [-20, 20]) for (const b of [-20, 20]) { const h = hgt(X0 + i * CELL + a, Z0 + j * CELL + b); s += Math.max(-6, h); if (h <= 0.2) w++; } G[j * W + i] = Math.round((w >= 2 ? Math.min(-1, s / 4) : Math.max(1, s / 4)) * 2); }
// vapurlar: iskele sırası Şehir Hatları tarifesinden, rota deniz üzerinde yol bulma ile
const PIER = { 'Eminönü': [41.0179, 28.9745], 'Karaköy': [41.0211, 28.9768], 'Kadıköy': [40.9928, 29.0225], 'Kabataş': [41.0332, 28.9935], 'Beşiktaş': [41.0404, 29.0066], 'Üsküdar': [41.0275, 29.0147], 'Ortaköy': [41.0472, 29.0257], 'Kuzguncuk': [41.0369, 29.0298], 'Beylerbeyi': [41.045, 29.0446], 'Çengelköy': [41.051, 29.0514], 'Bebek': [41.0763, 29.0445], 'Kandilli': [41.0746, 29.0582], 'Küçüksu': [41.0797, 29.0649], 'Anadolu Hisarı': [41.0832, 29.0666], 'Kanlıca': [41.1003, 29.0652], 'Emirgan': [41.103, 29.0562], 'İstinye': [41.1134, 29.059], 'Çubuklu': [41.1076, 29.0804], 'Paşabahçe': [41.1167, 29.0932], 'Beykoz': [41.1344, 29.0903], 'Büyükdere': [41.161, 29.0475], 'Sarıyer': [41.1663, 29.0576], 'Rumeli Kavağı': [41.1816, 29.0752], 'Anadolu Kavağı': [41.1734, 29.0879], 'Aşiyan': [41.0811, 29.0549], 'Kasımpaşa': [41.0303, 28.9661], 'Fener': [41.0309, 28.9526], 'Balat': [41.0348, 28.9493], 'Hasköy': [41.0406, 28.9491], 'Ayvansaray': [41.0408, 28.9449], 'Sütlüce': [41.0467, 28.9406], 'Eyüpsultan': [41.0473, 28.9378], 'Moda': [40.9789, 29.0252], 'Bostancı': [40.9516, 29.0943], 'Kınalıada': [40.9106, 29.0557], 'Burgazada': [40.8811, 29.0703], 'Heybeliada': [40.8769, 29.1018], 'Büyükada': [40.8761, 29.1278], 'Sedef Adası': [40.8545, 29.1405], 'Maltepe': [40.9182, 29.1284], 'Kartal': [40.8867, 29.1869], 'Pendik': [40.8746, 29.2364], 'Tuzla': [40.8148, 29.3018], 'Sirkeci': [41.0168, 28.9776], 'Harem': [41.0108, 29.0098], 'Yenikapı': [41.0022, 28.9571], 'Bakırköy': [40.973, 28.8779], 'Avcılar': [40.9711, 28.7179] };
const wet = (i, j) => i >= 0 && j >= 0 && i < W && j < H && G[j * W + i] < 0;
const shore = new Float32Array(W * H).fill(99); { let q = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!wet(i, j)) { shore[j * W + i] = 0; q.push(j * W + i); } for (let h = 0; h < q.length; h++) { const k = q[h], v = shore[k] + 1; if (v > 8) continue; const i = k % W, j = (k - i) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; if (shore[y * W + x] > v) { shore[y * W + x] = v; q.push(y * W + x); } } } }
const cost = k => shore[k] === 0 ? 60 : shore[k] < 2 ? 3 : shore[k] < 3 ? 1.6 : shore[k] < 5 ? 1.15 : 1;
function sail(A, B) { const g = p => [Math.round((p[0] - X0) / CELL), Math.round((p[1] - Z0) / CELL)]; const [ai, aj] = g(A), [bi, bj] = g(B), S = aj * W + ai, T = bj * W + bi; const D = new Map([[S, 0]]), prev = new Map(); const heap = [[0, S]];
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  const done = new Set(); while (heap.length) { const [, k] = pop(); if (k === T) break; if (done.has(k)) continue; done.add(k); const i = k % W, j = (k - i) / W; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const n = y * W + x, v = D.get(k) + Math.hypot(a, b) * cost(n); if (v < (D.get(n) ?? 1e9)) { D.set(n, v); prev.set(n, k); push([v + Math.hypot(x - bi, y - bj), n]); } } }
  let path = [T], k = T; while (k !== S) { k = prev.get(k); path.push(k); } path.reverse(); let P = path.map(k => [X0 + (k % W) * CELL, Z0 + Math.floor(k / W) * CELL]); P[0] = A; P[P.length - 1] = B;
  const at = p => { const [i, j] = g(p); return shore[j * W + i]; }; const clear = (a, b, m) => { const L = d(a, b), n = Math.ceil(L / 40); for (let i = 0; i <= n; i++) { const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; if (at(p) < Math.min(m, 1 + Math.min(i, n - i) * .4) && Math.min(i, n - i) > 3) return false; } return true; };
  const o = [P[0]]; let i = 0; while (i < P.length - 1) { let n = i + 1; for (let q = P.length - 1; q > i + 1; q--) if (clear(P[i], P[q], 3)) { n = q; break; } o.push(P[n]); i = n; }
  let c = o; for (let r = 0; r < 3; r++) { const n = [c[0]]; for (let q = 0; q < c.length - 1; q++) { const a = c[q], b = c[q + 1], L = d(a, b), f = Math.min(.25, 150 / L); if (q) n.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); if (q < c.length - 2) n.push([b[0] - (b[0] - a[0]) * f, b[1] - (b[1] - a[1]) * f]); } n.push(c[c.length - 1]); c = n; } return c; }
const SH = 'Şehir Hatları', FL = [[SH, 'Kadıköy>Kabataş'], [SH, 'Kadıköy>Karaköy>Eminönü'], [SH, 'Üsküdar>Karaköy>Eminönü'], [SH, 'Kadıköy>Beşiktaş'], [SH, 'Kadıköy>Karaköy>Beşiktaş'], [SH, 'Üsküdar>Karaköy>Kasımpaşa>Fener>Balat>Hasköy>Ayvansaray>Sütlüce>Eyüpsultan', 'Haliç Hattı: Üsküdar – Eyüpsultan'], [SH, 'Aşiyan>Anadolu Hisarı>Küçüksu'], [SH, 'Üsküdar>Aşiyan'], [SH, 'Beşiktaş>Kabataş>Karaköy>Kasımpaşa>Hasköy>Sütlüce>Eyüpsultan', 'Haliç Hattı: Beşiktaş – Eyüpsultan'], [SH, 'Bostancı>Moda>Karaköy>Kabataş'], [SH, 'Kadıköy>Kasımpaşa>Fener>Hasköy>Sütlüce>Eyüpsultan', 'Haliç Hattı: Kadıköy – Eyüpsultan'], [SH, 'Çengelköy>Kuzguncuk>Beşiktaş>Kabataş'],
  [SH, 'Eminönü>Kabataş>Beşiktaş>Ortaköy>Üsküdar>Kuzguncuk>Beylerbeyi>Çengelköy>Bebek>Kandilli>Küçüksu>Anadolu Hisarı>Kanlıca>Emirgan>İstinye>Çubuklu>Paşabahçe>Beykoz>Sarıyer', 'Boğaz Hattı: Eminönü – Sarıyer'], [SH, 'Anadolu Kavağı>Rumeli Kavağı>Sarıyer'], [SH, 'Kanlıca>Küçüksu>Beşiktaş>Kabataş'], [SH, 'Çengelköy>Bebek>Kandilli>Anadolu Hisarı>Kanlıca>Emirgan>İstinye'], [SH, 'Kadıköy>Beşiktaş>İstinye>Sarıyer'], [SH, 'Üsküdar>Beylerbeyi>Çengelköy>Anadolu Hisarı>Kanlıca>Çubuklu>Paşabahçe>Beykoz>Anadolu Kavağı'], [SH, 'Ortaköy>Üsküdar>Kadıköy'], [SH, 'Eminönü>Beşiktaş>Ortaköy>Bebek>Emirgan>İstinye>Büyükdere>Sarıyer>Rumeli Kavağı'], [SH, 'Küçüksu>İstinye'], [SH, 'Bebek>Anadolu Hisarı>Kanlıca>Emirgan'], [SH, 'Beykoz>Sarıyer'], [SH, 'Ortaköy>Beşiktaş>Eminönü'], [SH, 'İstinye>Çubuklu', 'İstinye – Çubuklu Arabalı Vapur'],
  [SH, 'Kabataş>Eminönü>Kadıköy>Kınalıada>Burgazada>Heybeliada>Büyükada>Bostancı', 'Adalar: Kabataş – Bostancı'], [SH, 'Beşiktaş>Kadıköy>Kınalıada>Burgazada>Heybeliada>Büyükada', 'Adalar: Beşiktaş – Büyükada'], [SH, 'Bostancı>Kınalıada>Burgazada>Heybeliada>Büyükada', 'Adalar Ring: Bostancı'], [SH, 'Büyükada>Sedef Adası'], [SH, 'Maltepe>Büyükada>Heybeliada>Burgazada>Kınalıada'], [SH, 'Tuzla>Pendik>Büyükada'],
  ['Dentur Avrasya', 'Kabataş>Üsküdar'], ['Dentur Avrasya', 'Beşiktaş>Üsküdar'], ['Turyol', 'Eminönü>Üsküdar'], ['Turyol', 'Eminönü>Karaköy>Kadıköy'], ['Prenstur', 'Kartal>Büyükada>Heybeliada'], ['Mavi Marmara', 'Bostancı>Büyükada>Heybeliada'], ['İDO', 'Sirkeci>Harem', 'Sirkeci – Harem Arabalı Vapur'], ['İDO', 'Avcılar>Bakırköy>Yenikapı>Kadıköy']];
const FC = { [SH]: '#1f6f8b', 'Dentur Avrasya': '#8a4fa3', Turyol: '#3b7d4f', Prenstur: '#b0632c', 'Mavi Marmara': '#2856a6', 'İDO': '#d6402b' };
for (const [op, st, title] of FL) { const N = st.split('>'); let pts = [], stops = []; for (let i = 0; i < N.length; i++) { const p = proj(...PIER[N[i]]); if (i) pts.push(...sail(pts[pts.length - 1], p).slice(1)); else pts.push(p); stops.push([N[i], cum(pts).at(-1)]); }
  const R = { pts, ty: pts.map(() => 0), len: cum(pts).at(-1), stops, gaps: 0, maxGap: 0, tags: { name: `${N[0]} → ${N.at(-1)}` } }; const c = cum(pts); let land = 0; for (let s = 200; s < R.len - 200; s += 40) { let i = c.findIndex(q => q > s); const u = (s - c[i - 1]) / (c[i] - c[i - 1]), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u; if (!wet(Math.round((x - X0) / CELL), Math.round((z - Z0) / CELL)) && !stops.some(q => Math.abs(q[1] - s) < 200)) land++; } if (land) rep.push('  kara teması ' + st + ' ' + land * 40 + 'm');
  add('ferry', '', title || (N.length > 2 ? N.join(' – ') : ''), FC[op], op, [R, revR(R)]); }
// otobüsler
const B = new Map(), skip = /^34(|AS|BZ|C|B|G|Z|A)$/;
for (const r of rels.values()) if (/^(bus|minibus|share_taxi)$/.test(r.tags.route) && !(skip.test(r.tags.ref || ''))) { const ref = r.tags.ref || (r.tags.name || '').slice(0, 24); if (!ref) continue; const k = ref + '|' + (r.tags.operator || ''); if (!B.has(k)) B.set(k, []); B.get(k).push(r); }
let bad = 0, nb = 0;
for (const [k, rs] of B) { const ids = []; for (const r of rs) { const R = route(r.id, 'bus'); if (!R || R.stops.length < 2 || R.len < 500 || R.maxGap > 400) { bad++; continue; } ids.push(R); nb++; }
  if (!ids.length) continue; ids.sort((a, b) => b.stops.length - a.stops.length); const op = rs[0].tags.operator || rs[0].tags.network || ''; const hav = /havaist|havabüs/i.test(op + rs[0].tags.name); const min = rs[0].tags.route !== 'bus' || /minib/i.test(op);
  add('bus', k.split('|')[0], '', hav ? '#3a6ea5' : min ? '#2f9fb0' : '#c43c2f', op.replace(/^IETT$/, 'İETT'), ids); }
lines.filter(l => l.k === 'bus').length; 
console.log(rep.join('\n')); console.log('hat:', lines.length, Object.entries(lines.reduce((o, l) => (o[l.k] = (o[l.k] || 0) + 1, o), {})), 'otobüs güzergâhı', nb, 'atlanan', bad);

const png = new PNG({ width: W, height: H }); for (let i = 0; i < W * H; i++) { const h = G[i] / 2, o = i * 4; png.data[o] = h < 0 ? 40 : 60 + h * .5; png.data[o + 1] = h < 0 ? 90 : 110 + h * .4; png.data[o + 2] = h < 0 ? 160 : 60 + h * .4; png.data[o + 3] = 255; } fs.writeFileSync(path.join(RAW, 'hm.png'), PNG.sync.write(png));
const lo = Buffer.alloc(W * H * 2); for (let j = 0; j < H; j++) { let p = 0; for (let i = 0; i < W; i++) { const v = G[j * W + i], q = (v - p) & 0xffff; p = v; lo[j * W + i] = q & 255; lo[W * H + j * W + i] = q >> 8; } }
const net = Buffer.from(JSON.stringify({ hm: { X0, Z0, W, H, CELL }, lines }));
fs.mkdirSync('data', { recursive: true });
const gz = b => zlib.gzipSync(b, { level: 9 }); const a = gz(net), b = gz(lo); fs.writeFileSync('data/net.json.gz', a); fs.writeFileSync('data/height.bin.gz', b); console.log('ağ', a.length, 'yükseklik', b.length, W, H);
